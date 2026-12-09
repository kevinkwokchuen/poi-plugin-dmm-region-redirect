'use strict'
// Reconciles the applicable fault-injection controls from entry-admission.test.cjs.
// Actual entrypoint and compatibility monitor; mocked adapter/continuity, no native IPC.
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm')
const {EventEmitter}=require('node:events'), C=require('../coexistence/compatibility.cjs')
const filename=path.resolve(__dirname,'../index.js'), source=fs.readFileSync(filename,'utf8')
const id=role=>Object.freeze({kind:'reviewed',role,packageName:C.ROLES[role].name,version:C.ROLES[role].version,canonicalPath:path.resolve('/fixture',role),buildId:role,fingerprint:role,protocol:1})
const row=(role,i,enabled=true)=>({id:C.ROLES[role].name,packageName:C.ROLES[role].name,version:i.version,pluginPath:i.canonicalPath,[C.ROLES[role].marker]:1,isInstalled:true,enabled})
function fixture({paired=false,at,fail,retirement=true}={}){
 const self=id('RR'),peer=paired?id('AM'):{kind:'absent'},config=new EventEmitter(),subs=new Set(),values=new Map(),events=[]
 let state={plugins:[]},entry,opts,off,stops=0,removeFault=false,addFault=false,unloaded=false
 const remove=config.removeListener.bind(config),add=config.addListener.bind(config)
 config.get=(k,d)=>values.has(k)?values.get(k):d
 config.removeListener=(e,f)=>{if(removeFault&&e==='config.delete')throw Error('remove');return remove(e,f)}
 config.addListener=(e,f)=>{add(e,f);if(addFault&&e==='config.delete')throw Error('add');return config}
 const store={getState:()=>state,subscribe(f){subs.add(f);return ()=>subs.delete(f)}}
 const host={isMain:true,config}
 const reach=p=>{events.push(p);if(p===at){entry.pluginWillUnload();entry.pluginDidLoad()}if(p===fail)throw Error(p)}
 const compatibility={...C,prepare(){reach('prepare');return {self,peer,configurationKey:'fixture',observeSelf:()=>self,observePeer:()=>peer}}}
 const continuity={check:()=>true,publish:()=>true,retire(){reach('retire');return retirement},hold(){reach('hold');return false}}
 const adapters={createRRAdapter(o){opts=o;reach('create');return {load(){reach('load');if(unloaded)return false;off=opts.subscribeHost(()=>events.push('changed'));return true},unload(){stops++;unloaded=true;reach('unload');off?.()}}}}
 const coordinator={getCoordinator(){reach('coordinator');return {readSnapshot:()=>({records:{RR:{phase:'stopped',retired:true,token:'rr'}},owner:null})}}}
 const req=n=>{if(n==='./coexistence/compatibility.cjs')return compatibility;if(n==='views/create-store')return {store};if(n==='./coexistence/witness-client.cjs'){reach('witness-require');return {begin(){reach('begin');return continuity}}}if(n==='./coexistence/coordination.cjs')return coordinator;if(n==='./coexistence/adapter.cjs')return adapters;throw Error('Unexpected dependency '+n)}
 const mod={exports:{}};vm.compileFunction(source,['require','module','exports','__dirname','window','console'],{filename})(req,mod,mod.exports,path.dirname(filename),host,{warn(){}});entry=mod.exports
 const snap=am=>({records:{AM:am}})
 return {host,entry,self,peer,events,subs,stops:()=>stops,enable(name,v){values.set(`plugin.${name}.enable`,v);config.emit('config.set',`plugin.${name}.enable`)},publish(rows){state={plugins:rows};for(const f of [...subs])f()},unrelated(){state={...state,unrelated:true};for(const f of [...subs])f()},evidence(record=null){return opts.readHostEvidence({self,peer,snapshot:snap(record)})},failAdd(){addFault=true},failRemove(){removeFault=true}}
}
test('entry gate and filtered Redux/config notifications',()=>{
 for(const patch of [{isMain:false},{isSafeMode:true}]){const f=fixture();Object.assign(f.host,patch);f.entry.pluginDidLoad();assert.deepEqual(f.events,[])}
 const f=fixture();f.entry.pluginDidLoad();f.entry.pluginDidLoad();f.unrelated();f.host.config.emit('config.set','unrelated');f.host.config.emit('config.delete','plugin');f.host.config.emit('config.set',`plugin.${C.AM}.enable`);f.publish([]);f.entry.pluginWillUnload();f.publish([])
 assert.deepEqual(f.events,['prepare','witness-require','begin','coordinator','create','load','changed','changed','changed','unload','retire']);assert.equal(f.subs.size,0);assert.equal(f.host.config.eventNames().length,0)
})
test('entry host evidence: activation/disable ordering and sticky observable invalidation',()=>{
 const f=fixture();f.entry.pluginDidLoad();assert.equal(f.evidence().selfState,'activating');f.publish([row('RR',f.self)]);assert.equal(f.evidence().selfState,'active');f.enable(C.RR,false);f.publish([row('RR',f.self,false)]);assert.equal(f.evidence().selfState,'disabling');f.enable(C.RR,true);assert.equal(f.evidence(),null);f.publish([row('RR',f.self)]);assert.equal(f.evidence(),null);f.entry.pluginWillUnload()
 for(const patch of [{isBroken:true},{isUpdating:true},{isUninstalling:true},{needRollback:true},{linkedPlugin:true},{pluginPath:'/other'},{version:'other'}]){const g=fixture();g.entry.pluginDidLoad();g.publish([{...row('RR',g.self),...patch}]);assert.equal(g.evidence(),null);g.publish([row('RR',g.self)]);assert.equal(g.evidence(),null);g.entry.pluginWillUnload()}
 for(const foreign of ['duplicate','unexpected-peer']){const g=fixture();g.entry.pluginDidLoad();g.publish([row('RR',g.self),foreign==='duplicate'?row('RR',g.self):row('AM',id('AM'))]);assert.equal(g.evidence(),null);g.entry.pluginWillUnload()}
})
test('entry host evidence: paired pending, published, wrong registration and disabled peer',()=>{
 const f=fixture({paired:true});f.entry.pluginDidLoad();const record={...f.peer,token:'am'};assert.equal(f.evidence().peerState,'pending');assert.equal(f.evidence(record).peerState,'preferred-eligible');assert.equal(f.evidence({...record,buildId:'wrong'}),null);f.enable(C.AM,false);assert.equal(f.evidence(record),null);f.enable(C.AM,true);f.publish([row('AM',f.peer)]);assert.equal(f.evidence(record),null);f.entry.pluginWillUnload()
 const g=fixture({paired:true});g.entry.pluginDidLoad();g.publish([row('AM',g.peer,false)]);assert.equal(g.evidence(),null);g.entry.pluginWillUnload()
})
test('reentrant unload during prepare/require/begin/coordinator/create/load retains exact frame',()=>{
 for(const at of ['prepare','witness-require','begin','coordinator','create','load']){const f=fixture({at});f.entry.pluginDidLoad();assert.equal(f.events.filter(x=>x==='prepare').length,1,at);assert.equal(f.subs.size,0,at);if(at==='begin'||at==='coordinator')assert.ok(f.events.includes('hold'),at);if(at==='create'||at==='load'){assert.equal(f.stops(),1,at);assert.ok(f.events.indexOf('retire')>f.events.indexOf('unload'),at)}else assert.equal(f.stops(),0,at)}
})
test('entry failure: start/stop, denied retirement, subscription add/remove uncertainty',()=>{
 for(const options of [{fail:'load'},{fail:'unload'},{retirement:false}]){const f=fixture(options);f.entry.pluginDidLoad();f.entry.pluginWillUnload();assert.equal(f.stops(),1);if(options.fail==='unload'){assert.ok(f.events.includes('hold'));assert.ok(!f.events.includes('retire'))}else{assert.ok(f.events.includes('retire'));if(options.retirement===false)assert.ok(f.events.includes('hold'))}}
 const f=fixture();f.failAdd();f.entry.pluginDidLoad();assert.ok(f.events.includes('hold'));assert.equal(f.subs.size,0);assert.equal(f.host.config.eventNames().length,0);assert.ok(!f.events.includes('retire'))
 const g=fixture();g.entry.pluginDidLoad();g.failRemove();g.entry.pluginWillUnload();assert.ok(g.events.includes('hold'));assert.ok(!g.events.includes('retire'));assert.equal(g.subs.size,0)
})
