'use strict'
const { getCoordinator, PACKAGES } = require('./coordination.cjs')
const { createRedirectService } = require('../lib/redirect-service')
const { startupOptions } = require('../lib/startup-options')
const { createLogger, debugEnabled } = require('../lib/logger')
const same = (a,b) => !!a && !!b && a.role===b.role && a.token===b.token && a.generation===b.generation
// Cooperative compatibility and continuity supply activation observations,
// verification and publication gates; the actual entry/host bridge is separate.
// A registration is not a recovery grant.
function createRRAdapter({host, selfIdentity,
  readHostEvidence, subscribeHost, verifyOwn, onRegistered, observeSelf, observePeer, makeService=createRedirectService,
  startup=startupOptions, sink=console, setTimer=setTimeout, clearTimer=clearTimeout,
  defer=queueMicrotask, now=Date.now, env=process.env}) {
  let api, token, lease, instance, unsubscribe, unsubscribeHost
  let loaded=false, activated=false, scheduled=false, stopping=false, constructing=false, started=false, terminalFault=false
  let registering=false, reconciling=false, loading=false, retiring=false, startingService=false
  let initSignal=false, disabledSignal=false, initFault=false, cleanupFault=false, attemptedConstruction=false, cleaned=false
  let status='NONE', lastNotice=null, lastEligibility=null
  const pendingTimers = new Set()
  const logger=createLogger({debug:debugEnabled(env),sink})
  function diagnostic(reason) { status=reason; if(reason===lastNotice || ['NONE','PEER_NOT_READY'].includes(reason)) return; lastNotice=reason
    try { sink.warn('[DMM Region Redirect] '+ ({PEER_PREFERRED:'ACCOUNT_MANAGER_RECOVERY_SUPPRESSED'}[reason] || 'COEXISTENCE_'+reason)) } catch (_) {} }
  function mainHost() { return host?.isMain===true && host.isSafeMode!==true }
  function registrationReady() {
    try { return loaded && mainHost() && typeof verifyOwn==='function' && verifyOwn()===true && loaded && mainHost() }
    catch (_) { return false }
  }
  function observations(snapshot) {
    if(!mainHost()) return {kind:'self-unverified'}
    const self=observeSelf()
    const peer=observePeer()
    if(self.kind!=='reviewed'||self.fingerprint!==selfIdentity.fingerprint||self.canonicalPath!==selfIdentity.canonicalPath||self.buildId!==selfIdentity.buildId||self.version!==selfIdentity.version) return {kind:'self-unverified'}
    let ev; try { ev=readHostEvidence({self,peer,snapshot}) } catch (_) { return {kind:'self-unverified'} }
    if (!ev || ev.selfLoadedFingerprint!==self.fingerprint || ev.mainRenderer!==true || !['activating','active','disabling'].includes(ev.selfState)) return {kind:'self-unverified'}
    const absent=peer.kind==='absent' && ev.peerState==='absent' && ev.peerLoadedFingerprint===null
    if(ev.selfState==='disabling') return {kind:'self-disabling',solo:absent && (!snapshot.records.AM||snapshot.records.AM.retired) && !snapshot.coexistenceSeen}
    if(absent) return {kind:'eligible',peer:'absent'}
    if (peer.kind!=='reviewed'||ev.peerIdentityFingerprint!==peer.fingerprint|| (ev.peerLoadedFingerprint!==null&&ev.peerLoadedFingerprint!==peer.fingerprint)) return {kind:'unverified'}
    const p=snapshot.records.AM
    if(p&&!p.retired&&(ev.peerLoadedFingerprint!==peer.fingerprint||p.canonicalPath!==peer.canonicalPath||p.version!==peer.version||p.buildId!==peer.buildId)) return {kind:'unverified'}
    if(peer.protocol===1&&ev.peerState==='preferred-eligible') return {kind:'preferred'}
    if(ev.peerState==='pending') return {kind:'waiting'}
    return {kind:'unverified'}
  }
  function policy(snapshot) { try { return observations(snapshot) } catch (_) { return {kind:'self-unverified'} } }
  const signature = p => JSON.stringify(p)
  function verifier(op, ctx) {
    if(op==='register') return registrationReady() ? {kind:'identity-verified'} : null
    if(op==='inactive') return !instance&&!constructing&&!lease&&!cleanupFault&&!attemptedConstruction ? {kind:'inactive'} : cleaned&&!instance&&!lease&&!cleanupFault ? {kind:'inactive'} : null
    if(op==='release') return !cleanupFault&& !instance ? {kind:attemptedConstruction?(cleaned?'cleaned':'invalid'):'never-created'} : null
    if(op==='initialized') return started&&initSignal&&!initFault&&!cleanupFault ? {kind:'initialized'} : null
    if(!loaded||stopping||cleanupFault||initFault) return null
    const p=policy(ctx.snapshot)
    if(p.kind!=='eligible') return null
    if(op==='start') lastEligibility=signature(p)
    return p
  }
  function schedule() { if(!loaded||scheduled) return; scheduled=true; defer(()=>{scheduled=false;if(loaded) reconcile()}) }
  function rawLog(code) {
    if(code==='SERVICE_ENABLED'&&startingService) initSignal=true
    if(code==='SERVICE_DISABLED'&&stopping) disabledSignal=true
    if(code==='SERVICE_INIT_FAILED') {initFault=true;schedule()}
    if(code==='WEBVIEW_DISCOVERY_FAILED') {cleanupFault=true;schedule()}
    logger(code)
  }
  function guardedTimer(cb,delay) {
    const captured=lease; let id
    id=setTimer(()=>{pendingTimers.delete(id)
      if(!loaded||stopping||cleanupFault||initFault||!same(captured,lease)){schedule();return}
      const p=policy(api.readSnapshot())
      if(p.kind==='self-disabling') {api.invalidate(captured,p.solo?'NONE':'RESTART_REQUIRED');schedule();return}
      if(!api.canDispatch(captured)){schedule();return}
      cb()
    },delay); pendingTimers.add(id);return id
  }
  function cancelTimer(id) { try {clearTimer(id);pendingTimers.delete(id)} catch(e) {cleanupFault=true;throw e} }
  function finalizeRetirement() {
    if(loaded||lease||!token||!api||loading||registering||reconciling||constructing||stopping||retiring) return
    retiring=true
    try {const record=api.readSnapshot().records.RR;if(record?.token===token&&!record.retired)api.retire(token)}
    finally {retiring=false}
  }
  function stopOwner(reason) {
    if(!lease||stopping||terminalFault) return
    stopping=true; const retiring=lease
    try {
      api.invalidate(retiring,reason==='NONE'?'NONE':reason==='UNVERIFIED'?'UNVERIFIED':'RESTART_REQUIRED')
      // Invalidated before any stop calls. Preserve reference if cleanup fails.
      for(const id of [...pendingTimers]) { try { cancelTimer(id) } catch (_) {} }
      if(instance) {
        disabledSignal=false
        try { instance.stop(); if(!disabledSignal) cleanupFault=true } catch (_) {cleanupFault=true}
        if(!cleanupFault) {instance=null;cleaned=true}
      } else if(attemptedConstruction&&!cleaned) cleanupFault=true
      if(cleanupFault||initFault) {
        terminalFault=true
        api.update(token,{phase:'uncertain',intent:'none',reason:cleanupFault?'CLEANUP_FAILED':'INIT_FAILED'})
        diagnostic(cleanupFault?'CLEANUP_FAILED':'INIT_FAILED');return
      }
      if(api.release(retiring)) {lease=null; if(reason!=='NONE') diagnostic(reason)}
      else {cleanupFault=true;terminalFault=true;api.update(token,{phase:'uncertain',intent:'none',reason:'CLEANUP_FAILED'});diagnostic('CLEANUP_FAILED')}
    } finally {stopping=false;finalizeRetirement()}
  }
  function construct() {
    const permit=api.markAttemptedStart(lease)
    if(!permit) {stopOwner('UNVERIFIED');finalizeRetirement();return}
    constructing=true
    try {
      const opts=permit.allowStartupOptions?startup(host,rawLog,now):{}
      // startupOptions can call host code; verify again before construction.
      const s=api.readSnapshot()
      if(!loaded||!same(s.owner,lease)||s.restartRequired||s.uncertain||s.records.RR?.phase!=='claiming'||signature(policy(s))!==lastEligibility) {constructing=false;stopOwner('UNVERIFIED');finalizeRetirement();return}
      attemptedConstruction=true
      instance=makeService({document:host.document,MutationObserver:host.MutationObserver,...opts,now,setTimer:guardedTimer,clearTimer:cancelTimer,log:rawLog})
      const postFactory=api.readSnapshot()
      if(!loaded||!same(postFactory.owner,lease)||postFactory.restartRequired||postFactory.uncertain||postFactory.records.RR?.phase!=='claiming'||signature(policy(postFactory))!==lastEligibility) { // factory constructed an unstarted instance: no reliable cleanup signal
        cleanupFault=true
      } else { startingService=true;try {instance.start();started=true} finally {startingService=false} }
    } catch (_) {initFault=true}
    finally {constructing=false}
    if(!loaded) {stopOwner('RESTART_REQUIRED');finalizeRetirement();return}
    if(initFault||cleanupFault||!initSignal) {initFault=true;stopOwner('INIT_FAILED');return}
    if(!api.update(token,{phase:'running'})) {stopOwner('UNVERIFIED');return}
    status='NONE'
  }
  function reconcile() {
    if(!loaded||!token||stopping||constructing||terminalFault||reconciling) return
    reconciling=true
    try {
      const s=api.readSnapshot(), p=policy(s)
      if(lease) {
        if(cleanupFault||initFault) stopOwner(cleanupFault?'CLEANUP_FAILED':'INIT_FAILED')
        else if(p.kind==='self-disabling') stopOwner(p.solo?'NONE':'RESTART_REQUIRED')
        else if(!api.canDispatch(lease)) stopOwner(p.kind==='preferred'?'RESTART_REQUIRED':'UNVERIFIED')
        return
      }
      if(s.restartRequired||s.uncertain) {diagnostic('RESTART_REQUIRED');return}
      if(p.kind==='self-disabling') return
      if(p.kind==='preferred') { if(api.update(token,{phase:'suppressed',intent:'yield',reason:'PEER_PREFERRED'})) diagnostic('PEER_PREFERRED');return }
      if(p.kind!=='eligible') {api.update(token,{phase:'waiting',intent:'none',reason:p.kind==='waiting'?'PEER_NOT_READY':'UNVERIFIED'});diagnostic(p.kind==='waiting'?'PEER_NOT_READY':'UNVERIFIED');return}
      if(s.records.RR.phase==='suppressed') api.update(token,{phase:'waiting',intent:'claim',reason:'NONE'})
      else api.update(token,{intent:'claim',reason:'NONE'})
      if(!loaded) return
      lease=api.tryClaim(token)
      if(lease) {if(loaded)construct();else stopOwner('UNVERIFIED')}else if(api.readSnapshot().restartRequired) diagnostic('RESTART_REQUIRED')
    } finally {reconciling=false;finalizeRetirement()}
  }
  function load() {
    if(activated) return false
    activated=true;loaded=true;loading=true
    try {
      if(!selfIdentity||[readHostEvidence,subscribeHost,onRegistered,observeSelf,observePeer].some(fn=>typeof fn!=='function')||!registrationReady()) {loaded=false;diagnostic('UNVERIFIED');return false}
      if(!loaded) return false
      api=getCoordinator(host)
      if(!api) {loaded=false;diagnostic('UNVERIFIED');return false}
      registering=true
      try {token=api.register({role:'RR',packageName:PACKAGES.RR,version:selfIdentity.version,canonicalPath:selfIdentity.canonicalPath,buildId:selfIdentity.buildId},verifier)} finally {registering=false}
      if(!loaded) return false
      if(!token){loaded=false;diagnostic('UNVERIFIED');return false}
      // Publication must succeed before any peer eligibility or service work.
      let published=false
      try {published=onRegistered(token)===true} catch (_) {}
      if(!published||!loaded){api.hold(token);diagnostic('UNVERIFIED');unload();return false}
      unsubscribe=api.subscribe(schedule)
      try {
        const off=subscribeHost(schedule)
        if(typeof off!=='function')throw Error('subscribe')
        // A subscription implementation may synchronously unload this activation.
        if(!loaded){off();return false}
        unsubscribeHost=off
      } catch (_) {api.hold(token);diagnostic('UNVERIFIED');unload();return false}
      reconcile();return loaded
    } finally {loading=false;finalizeRetirement()}
  }
  function unload() {
    if(!loaded) return
    loaded=false
    try {unsubscribe?.()} catch (_) {}
    try {unsubscribeHost?.()} catch (_) {}
    unsubscribe=unsubscribeHost=null
    if(stopping||registering||reconciling&&!lease) return
    if(constructing) { if(lease)api.invalidate(lease,'RESTART_REQUIRED');return }
    if(lease) {
      const s=api.readSnapshot(), p=policy(s)
      const solo=!s.coexistenceSeen&&!s.restartRequired&&!s.uncertain&&((p.kind==='eligible'&&p.peer==='absent')||(p.kind==='self-disabling'&&p.solo))
      stopOwner(solo?'NONE':'RESTART_REQUIRED')
    }
    finalizeRetirement()
  }
  return Object.freeze({load,unload,status:()=>status})
}
module.exports={createRRAdapter}
