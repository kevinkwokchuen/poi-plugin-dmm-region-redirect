'use strict'
// Actual AM source, frozen coordinator/engine and common witness/client.
// Account modules, host, guest and IPC are controlled; TypeScript is not Babel.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const { EventEmitter } = require('node:events'), Module = require('node:module'), { spawnSync } = require('node:child_process')
const { performance } = require('node:perf_hooks')
const mixedAM = process.argv[3]?.startsWith('old-AM-')
const mixedRR = process.argv[3]?.startsWith('old-RR-')
const mixed = mixedAM || mixedRR
const source = (mixedAM ? process.env.SIMPLE_OLD_AM : process.env.SIMPLE_AM) || path.resolve(__dirname,'../AM')
const rrSource = (mixedRR ? process.env.SIMPLE_OLD_RR : process.env.SIMPLE_RR) || path.resolve(__dirname,'../RR')
const AM = 'poi-plugin-dmm-account-manager', RR = 'poi-plugin-dmm-region-redirect'
const GAME = 'https://play.games.dmm.com/game/kancolle', DENIAL = 'https://special.dmm.com/not-available-in-your-region/'
const tick = () => new Promise(r=>setImmediate(r)), sleep = ms=>new Promise(r=>setTimeout(r,ms))
const scenarios = ['AM-first','RR-first','old-AM-AM-first','old-AM-RR-first','old-RR-AM-first','old-RR-RR-first']
if (process.argv[2] !== '--case') {
  const {test} = require('node:test')
  for(const name of scenarios) test(name,()=>{
    const r=spawnSync(process.execPath,[__filename,'--case',name],{encoding:'utf8',timeout:15000,env:process.env})
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr)
    console.log(r.stdout.trim())
  })
} else run(process.argv[3]).catch(e=>{console.error(e);process.exitCode=1})
async function run(name) {
 const dir=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'simple-entry-'))
 const normal=path.join(dir,'normal'), extra=path.join(dir,'extra'), pkg=path.join(normal,'node_modules',AM), entryFile=path.join(pkg,'index.es')
 fs.mkdirSync(path.join(extra,'node_modules'),{recursive:true});fs.mkdirSync(path.dirname(pkg),{recursive:true});fs.cpSync(source,pkg,{recursive:true})
 const version=require(path.join(source,'package.json')).version, row={id:AM,packageName:AM,pluginPath:pkg,version,dmmRegionRedirectCoexistence:1,isInstalled:true,enabled:true}
 const peerPath=path.join(extra,'node_modules',RR),peerRow={id:RR,packageName:RR,pluginPath:peerPath,version:require(path.join(rrSource,'package.json')).version,dmmAccountManagerCoexistence:1,isInstalled:true,enabled:false}
 fs.cpSync(rrSource,peerPath,{recursive:true});peerRow.enabled=true
 for(let i=0;i<50;i++){const n='poi-plugin-fixture-'+i,p=path.join(normal,'node_modules',n);fs.mkdirSync(p);fs.writeFileSync(path.join(p,'package.json'),JSON.stringify({name:n,version:'1.0.0'}))}
 class View extends EventEmitter {url='about:blank';isConnected=true;loads=[];addEventListener(n,f){this.on(n,f)}removeEventListener(n,f){this.off(n,f)}getWebContentsId(){return 1}getURL(){return this.url}isLoading(){return false}loadURL(u){this.loads.push(u);return Promise.resolve()}navigate(denied){this.emit('did-start-navigation',{url:GAME,isMainFrame:true});this.url=denied?DENIAL:GAME;if(denied)this.emit('did-redirect-navigation',{url:DENIAL,isMainFrame:true});this.emit('did-navigate',{url:this.url,isMainFrame:true});this.emit('dom-ready')}}
 const view=new View(),config=new EventEmitter(),subs=new Set(),requests=[],retirements=[];let enabled=true,rrEnabled=true,autofill=false,rows=[],hook=null,entry
 const counts={created:0,destroyed:0,reads:0,subscriptions:0,ends:0,auto:[]}
 const host={isMain:name!=='non-main',isSafeMode:name==='safe-mode',PLUGIN_PATH:normal,PLUGIN_EXTRA_PATH:extra,config,performance:{now:()=>1000},document:{documentElement:{},querySelectorAll:()=>[view]},MutationObserver:class{observe(){}disconnect(){}},getStore:k=>k==='plugins'?rows:k==='config.poi.misc.homepage'?GAME:undefined}
 global.window=host
 const store={getState:()=>({plugins:rows}),subscribe(fn){subs.add(fn);if(hook){const f=hook;hook=null;f()}return()=>subs.delete(fn)}}
 const publish=v=>{rows=v;for(const fn of [...subs])fn()};const enable=v=>{enabled=v;config.emit('config.set',`plugin.${AM}.enable`)}
 config.get=(k,d)=>k===`plugin.${AM}.enable`?enabled:k===`plugin.${RR}.enable`?rrEnabled:d
 class Auto {constructor(){counts.created++}setEnabled(v){counts.auto.push(v)}destroy(){counts.destroyed++}publishLastFilled(){}cancelFill(){}clearLastFilled(){}restoreLastFilled(){}refreshReadiness(){}}
 function subscription(){counts.subscriptions++;return()=>counts.subscriptions--}
 const mods={react:{},'react-i18next':{withTranslation:()=>x=>x},'./views/auto-login-service':Auto,'./views/account-panel':()=>{},'views/create-store':{store},'./views/credential-storage':{PLUGIN_KEY:AM,readCredentials:async()=>{counts.reads++},storageErrorCode:()=> 'TEST',isAutofillEnabled:()=>autofill,endSessionMode(){counts.ends++},subscribeStorageMode:subscription,subscribeAccountChanges:subscription}}
 const ipcMain=new EventEmitter(),contents=new EventEmitter(),channel='poi-plugin-dmm:coexistence:simple-witness:1';contents.mainFrame={detached:false};contents.isDestroyed=()=>false;global.mainWindow={webContents:contents,isDestroyed:()=>false}
 const coord=()=>require(path.join(pkg,'coexistence/coordination.cjs')).getCoordinator(host),snap=()=>coord().readSnapshot(),owner=()=>snap().owner?.role??null
 const electron={ipcMain,ipcRenderer:{sendSync(c,m){assert.equal(c,channel);const e={sender:contents,senderFrame:contents.mainFrame};ipcMain.emit(c,e,m);requests.push({op:m.op,activation:m.activation,token:m.token,ok:e.returnValue?.ok});if(m.op==='retire')retirements.push(e.returnValue?.ok);return e.returnValue}}}
 const oldLoad=Module._load, oldES=require.extensions['.es'],ts=require('typescript')
 Module._load=function(id,parent){if(id==='electron')return electron;if(id==='@electron/remote')return {require:f=>require(f)};if(id==='views/create-store'||(parent?.filename===entryFile && Object.hasOwn(mods,id)))return mods[id];return oldLoad.apply(this,arguments)}
 require.extensions['.es']=(m,f)=>{const out=ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:'index.jsx',reportDiagnostics:true,compilerOptions:{allowJs:true,jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}});assert.deepEqual(out.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);m._compile(out.outputText,f)}
 try {
  const am=require(entryFile), rr=require(path.join(peerPath,'index.js'))
  const first=name.endsWith('AM-first')?am:rr,second=first===am?rr:am
  const start=performance.now();first.pluginDidLoad();await tick();assert.equal(owner(),null);assert.equal(view.eventNames().length,0)
  second.pluginDidLoad();await tick();await tick();const readyMs=performance.now()-start
  if(mixed) {
   assert.equal(owner(),null); assert.equal(snap().dispatchValid,false);
   publish([row,peerRow]); await tick(); view.navigate(false); view.navigate(true); await sleep(350);
   assert.equal(owner(),null); assert.equal(snap().dispatchValid,false); assert.deepEqual(view.loads,[]);
   am.pluginWillUnload();rr.pluginWillUnload();await tick();assert.equal(subs.size,0);assert.equal(config.eventNames().length,0);assert.equal(view.eventNames().length,0);assert.equal(counts.subscriptions,0);assert.equal(counts.created,counts.destroyed);
   console.log(JSON.stringify({name,versions:[version,peerRow.version],dispatches:0,owner:null,cleanSubscriptions:true}));return
  }
  assert.equal(owner(),'AM');assert.equal(snap().records.RR.phase,'suppressed');assert.equal(snap().records.AM.phase,'running')
  assert.equal(requests.filter(x=>x.op==='publish'&&x.ok).length,2)
  assert.equal(ipcMain.listenerCount(channel),1)
  let ops=0;const originals=new Map();for(const k of ['openSync','lstatSync','realpathSync','opendirSync','readFileSync']){originals.set(k,fs[k]);fs[k]=function(f,...a){if(typeof f==='string'&&f.startsWith(dir+path.sep))ops++;return originals.get(k).call(this,f,...a)}}
  try {
   publish([row,peerRow]);await tick();for(let i=0;i<100;i++){for(const fn of [...subs])fn();config.emit('config.set','unrelated')}
   publish([{...row},{...peerRow}]);await tick();view.navigate(false);view.navigate(true);await sleep(550);assert.deepEqual(view.loads,[GAME]);assert.equal(ops,0)
   // Supported policy: disabling either member stops AM without RR takeover.
   if(name==='AM-first') enable(false);else {rrEnabled=false;config.emit('config.set',`plugin.${RR}.enable`)}
   await tick();view.navigate(false);view.navigate(true);await sleep(350);assert.deepEqual(view.loads,[GAME]);assert.equal(owner(),null);assert.equal(snap().restartRequired,true);assert.equal(ops,0)
  } finally {for(const [k,v] of originals)fs[k]=v}
  am.pluginWillUnload();rr.pluginWillUnload();await tick();assert.equal(subs.size,0);assert.equal(config.eventNames().length,0);assert.equal(view.eventNames().length,0);assert.equal(counts.subscriptions,0);assert.equal(counts.created,counts.destroyed)
  console.log(JSON.stringify({name,readyMs,runtimeFilesystemCalls:ops,dispatches:view.loads.length,suppression:true,disabledRole:name==='AM-first'?'AM':'RR',afterDisableOwner:owner(),restartRequired:snap().restartRequired,cleanSubscriptions:true}))
 } finally {Module._load=oldLoad;require.extensions['.es']=oldES;fs.rmSync(dir,{recursive:true,force:true})}
}
