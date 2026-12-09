'use strict'
// Cooperative loaded version, not current disk metadata.
const RECOVERY_VERSION = '1.2.0'
let recoveryFrame = null

// Retain the exact frame through synchronous host callbacks and late handles.
function holdRecovery(frame) {
  if (frame.holdReported || !frame.continuity) return
  frame.holdReported = true
  try { frame.continuity.hold() } catch (_) {}
}

function closeRecovery(frame) {
  if (!frame || frame.closed) return
  frame.cancelled = true
  if (frame.closing) return
  frame.closing = true
  try {
    if (frame.pendingOff) {
      const off = frame.pendingOff
      frame.pendingOff = null
      off()
    }
    if (frame.adapter && !frame.stopCalled) {
      frame.stopCalled = true
      try { frame.adapter.unload() } catch (_) { frame.stopFailed = true; holdRecovery(frame) }
    }
    if (frame.opening) return
    // Only retire the exact stopped coordinator record after all recovery
    // subscriptions and adapter cleanup. Uncertain cleanup holds the session.
    if (frame.continuity && frame.adapter && !frame.stopFailed && !frame.holdReported) {
      try {
        if (frame.continuity.retire(frame.coordinator.readSnapshot(), true) !== true) holdRecovery(frame)
      } catch (_) { holdRecovery(frame) }
    } else holdRecovery(frame)
    frame.closed = true
    if (recoveryFrame === frame) recoveryFrame = null
  } finally { frame.closing = false }
}

function pluginDidLoad() {
  if (recoveryFrame || typeof window === 'undefined' || window.isMain !== true || window.isSafeMode === true) return
  const frame = { opening: true, cancelled: false, closing: false, closed: false,
    stopCalled: false, stopFailed: false, holdReported: false, continuity: null,
    coordinator: null, adapter: null, pendingOff: null, waiting: false }
  recoveryFrame = frame
  const current = () => recoveryFrame === frame && !frame.cancelled
  const fail = () => { frame.cancelled = true; console.warn('[DMM Region Redirect] SERVICE_INIT_FAILED') }
  try {
    const C = require('./coexistence/compatibility.cjs')
    const installation = C.prepare({ host: window, role: 'RR', root: __dirname, version: RECOVERY_VERSION })
    if (!installation || !current()) { frame.cancelled = true; return }
    const { store } = require('views/create-store')
    const readPlugins = () => store.getState().plugins
    const readEnabled = name => window.config.get(`plugin.${name}.enable`, true)
    // The same filtered host subscription serves pending publication or the
    // running adapter. Pending subscriptions are disposed before startup.
    const subscribe = callback => {
      let unsubscribe = null
      const registered = []
      const changed = path => {
        if (path === 'plugin' || path === 'plugin.poi-plugin-dmm-account-manager' || path === 'plugin.poi-plugin-dmm-region-redirect' ||
            path === 'plugin.poi-plugin-dmm-account-manager.enable' || path === 'plugin.poi-plugin-dmm-region-redirect.enable') callback()
      }
      const cleanup = () => {
        let failed = false
        for (const event of registered) {
          try { window.config.removeListener(event, changed) } catch (_) { failed = true }
        }
        try { unsubscribe?.() } catch (_) { failed = true }
        if (failed) {
          frame.stopFailed = true
          holdRecovery(frame)
          console.warn('[DMM Region Redirect] INTEGRATION_CLEANUP_FAILED')
        }
      }
      try {
        let previous = readPlugins()
        unsubscribe = store.subscribe(() => {
          const next = readPlugins()
          if (next !== previous) { previous = next; callback() }
        })
        if (typeof unsubscribe !== 'function') throw Error('Invalid subscription')
        for (const event of ['config.set', 'config.delete']) {
          registered.push(event)
          window.config.addListener(event, changed)
        }
      } catch (error) { frame.stopFailed = true; holdRecovery(frame); cleanup(); throw error }
      return cleanup
    }
    // SIMPLE-01: manual enable invokes pluginDidLoad before config and Redux
    // publication. Wait for matching positive publication if either is still
    // disabled. Cold startup with true config and no row remains supported.
    function readiness() {
      if (!current() || window.isMain !== true || window.isSafeMode === true) return 'invalid'
      const enabled = readEnabled(C.RR)
      const row = C.inspectRows(readPlugins(), installation.self, 'RR')
      if (![true,false].includes(enabled) || row.kind === 'unverified') return 'invalid'
      if (enabled === true && (row.enabled === true || (!frame.waiting && row.kind === 'missing'))) return 'ready'
      return 'pending'
    }
    function activate() {
      if (!current() || frame.adapter || frame.stopFailed) return
      const ready = readiness()
      if (ready === 'invalid') { frame.cancelled = true; return }
      if (ready !== 'ready') return
      if (frame.pendingOff) {
        const off = frame.pendingOff
        frame.pendingOff = null
        off()
      }
      if (!current() || frame.stopFailed || readiness() !== 'ready') { frame.cancelled = true; return }
      const W = require('./coexistence/witness-client.cjs')
      if (!current()) return
      frame.continuity = W.begin({ host: window, installation })
      if (!frame.continuity || !current()) { frame.cancelled = true; return }
      const { getCoordinator } = require('./coexistence/coordination.cjs')
      frame.coordinator = getCoordinator(window)
      if (!frame.coordinator || !current()) { frame.cancelled = true; return }
      const { createRRAdapter } = require('./coexistence/adapter.cjs')
      if (!current()) return
      const hostView = C.monitor({host:window,role:'RR',self:installation.self,peer:installation.peer,readPlugins,readEnabled})
      hostView.note()
      if (!current()) return
      frame.adapter = createRRAdapter({
        host: window, selfIdentity: installation.self,
        observeSelf: installation.observeSelf, observePeer: installation.observePeer,
        verifyOwn: () => frame.continuity.check(),
        onRegistered: token => frame.continuity.publish(token),
        readHostEvidence({self, peer, snapshot}) {
          // A cooperative version label, not an authenticated byte fingerprint.
          // Check current continuity and host evidence even on the cleanup path.
          if (recoveryFrame !== frame || !frame.continuity.check() || !hostView.check()) return null
          const enabled = readEnabled(C.RR)
          const own = C.inspectRows(readPlugins(), self, 'RR')
          if (![true,false].includes(enabled) || own.kind === 'unverified' ||
              (enabled === true && own.kind === 'matched' && own.enabled !== true)) return null
          const base = {mainRenderer:true, selfLoadedFingerprint:self.fingerprint,
            selfState: frame.cancelled || enabled === false ? 'disabling' : own.kind === 'matched' ? 'active' : 'activating'}
          const record = snapshot.records.AM
          if (peer.kind === 'absent' && (!record || record.retired))
            return {...base, peerState:'absent', peerLoadedFingerprint:null}
          if (peer.kind !== 'reviewed') return null
          if (!record || record.retired) return {...base, peerState:'pending', peerIdentityFingerprint:peer.fingerprint, peerLoadedFingerprint:null}
          if (!C.matchesRecord(record, peer)) return null
          return {...base, peerState:'preferred-eligible', peerIdentityFingerprint:peer.fingerprint, peerLoadedFingerprint:peer.fingerprint}
        },
        subscribeHost: callback => {
          const off = subscribe(() => { hostView.note(); callback() })
          hostView.note()
          return off
        }
      })
      if (current() && frame.adapter.load() !== true) frame.cancelled = true
    }
    const ready = readiness()
    if (ready === 'invalid') { frame.cancelled = true; return }
    if (ready === 'pending') {
      frame.waiting = true
      frame.pendingOff = subscribe(() => {
        if (!current() || frame.opening) return
        frame.opening = true
        try { activate() } catch (_) { fail() }
        finally {
          frame.opening = false
          if (!current() || frame.stopFailed) closeRecovery(frame)
        }
      })
    }
    // Recheck after subscription registration, including synchronous callbacks.
    activate()
  } catch (_) { fail() }
  finally {
    frame.opening = false
    if (!current() || frame.stopFailed || (!frame.adapter && !frame.pendingOff)) closeRecovery(frame)
  }
}

function pluginWillUnload() { closeRecovery(recoveryFrame) }
module.exports = { pluginDidLoad, pluginWillUnload }
