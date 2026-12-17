const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const input=process.argv[2]||'index.html',html=fs.readFileSync(input,"utf8"),start=html.indexOf("  const app = initializeApp(firebaseConfig);"),end=html.indexOf('</script>',start);
assert(start>=0&&end>start);
// Only the product module after SDK imports/config. No network or credential APIs are provided.
function fixture(){
/* begin */
const mock=window.fixture={writes:[],reads:{doc:0,list:0},listens:[],events:[],rows:[],source:'fake-local',time:()=>performance.now(),peak:0,peakConfirm:0,network:true};
const mark=kind=>{mock.events.push([kind,Math.round(performance.now())]);};
Object.defineProperty(navigator,'onLine',{get:()=>mock.network,configurable:true});
const role=location.search.slice(1),testUser={uid:'synthetic-'+role,isAnonymous:false,getIdToken:async()=>'s-token',getIdTokenResult:async()=>({token:'s-token',claims:{manager:true,admin:role==='ADMIN'}})};
const initializeApp=x=>x,initializeAuth=()=>({currentUser:testUser}),getIdToken=()=>testUser.getIdToken(),getIdTokenResult=()=>testUser.getIdTokenResult(),getAuth=()=>auth;
const getFirestore=()=>({path:''}),browserSessionPersistence={},setPersistence=async()=>{},onIdTokenChanged=(a,f)=>{queueMicrotask(()=>f(a.currentUser));return()=>{};};
const doc=(base,...p)=>({path:[base.path,...p].join('/'),id:p.at(-1)}),collection=doc,where=(...a)=>['where',...a],orderBy=(...a)=>['order',...a],limit=n=>['limit',n],startAt=x=>['start',x],startAfter=x=>['after',x],documentId=()=>'id',query=(base,...c)=>({...base,c:[...(base.c||[]),...c]});
const browserDoc=r=>({ref:r,id:r.id,exists:()=>false,data:()=>undefined,metadata:{fromCache:false,hasPendingWrites:false}});
const getDoc=async r=>{mock.reads.doc++;return browserDoc(r);},getDocFromServer=getDoc;
const writes=n=>async()=>{mock.writes.push(n);throw Error('unexpected write: '+n);};
const setDoc=writes('setDoc'),writeBatch=writes('batch'),runTransaction=writes('transaction'),signInAnonymously=writes('login'),signInWithEmailAndPassword=writes('loginPw'),signOut=writes('signOut'),serverTimestamp=()=>new Date().toISOString(),FieldPath=class {};
const snap=(rows=[],fromCache=false,hasPendingWrites=false)=>{
 const metadata={fromCache,hasPendingWrites},docs=rows.map(order=>({id:'live_order_'+order.id,exists:()=>true,metadata,data:()=>({data:{isOpen:true,order}})}));
 return {metadata,size:docs.length,empty:!docs.length,docs,forEach:fn=>docs.forEach(fn),docChanges:()=>docs.map(doc=>({type:'added',doc}))};
};
const getDocs=async()=>{mock.reads.list++;return snap()},getDocsFromServer=q=>q.c?.some(x=>x[2]==='in') ? new Promise((resolve,reject)=>mock.guard(q,resolve,reject)) : getDocs(q);
mock.guardCalls=[];
mock.guard=(q,next,err)=>{
 const ids=q.c.find(x=>x[2]==='in')[3];
 mock.guardCalls.push(ids);
 if(mock.handler && mock.handler(ids,next,err))return;
 next(snap());
};
mock.active=key=>mock.listens.filter(l=>l.active&&l.key===key);
mock.emit=(key,s)=>{for(const l of mock.active(key))l.next(s)};
mock.lose=(p=true)=>{mark('cache');mock.emit('live',snap([],true,p));};
mock.confirm=()=>mock.emit('live',snap(mock.rows));
mock.aux=()=>mock.emit('shared_people_auth',browserDoc({id:'shared_people_auth'}));
mock.drop=()=>{mock.network=false;for(const l of mock.active('live')){l.active=false;l.err({code:'unavailable'})}};
mock.add=(n=27)=>{const o={id:'synthetic'+n,seq:n,businessDate:window.OrderModule.getCurrentBusinessDateKey(),userId:'synthetic-guest',userName:'모의',items:[{menuName:'아메리카노',quantity:2,temp:'ICE',cupType:'DISPOSABLE'}],menuName:'아메리카노',workStage:'PRODUCTION_WAITING',status:'PENDING',type:'PICKUP',deliveryType:'PICKUP',createdAt:new Date().toISOString(),productionCycle:1,stageRevision:1,statusRevision:1};mock.rows.push(o)};
const onSnapshot=(r,opts,next,err)=>{
 const key=r.c?.some(x=>x[1]==='data.isOpen')?(r.c.some(x=>x[0]==='start')?'check':'live'):(r.id||'other');
 const l={key,active:true,next,err,ref:r};mock.listens.push(l);mark(key);
 mock.peak=Math.max(mock.peak,mock.active('live').length);
 mock.peakConfirm=Math.max(mock.peakConfirm,mock.active('check').length);
 queueMicrotask(()=>{if(l.active){
 if(r.c?.some(x=>x[2]==='in'))return mock.guard(r,next,err);
 if(key==='check'&&mock.hold){l.next(snap([],true,true));return}
 l.next(key==='live'||key==='check'?snap(mock.rows):r.c?snap():browserDoc(r))}});
 return ()=>{if(l.active)mark('stop:'+key);l.active=false};
};
const firebaseConfig={projectId:'demo-haetsalmaru-v1'};
/* end */
}
const code=fixture.toString().split('/* begin */')[1].split('/* end */')[0]+html.slice(start,end);
assert(!/firebaseapp\.com|gstatic\.com/.test(code));
console.log('Offline synthetic module',crypto.createHash('sha256').update(html).digest('hex'));
function create(role){
 const errs=[],records=[],authority=[],timers=new Map(),listeners=new Map();
 let now=1800000000000,serial=0;
 class Clock extends Date {constructor(...a){super(...(a.length?a:[now]));} static now(){return now;}}
 const tick=async ms=>{
   const end=now+ms;
   for(let i=0;i<2000;i++){
     await new Promise(setImmediate);
     const next=[...timers].filter(x=>x[1].at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
     if(!next){now=end;return;}
     timers.delete(next[0]);now=next[1].at;next[1].f();
   }
   assert.fail('unbounded retries');
 };
 const el=()=>({style:{},classList:{contains:c=>c==='active'},addEventListener(){},setAttribute(){},append(){},prepend(){}});
 const storage=()=>{let m=new Map;return{setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)||null,removeItem:k=>m.delete(k)};};
 const take=rows=>{for(const v of rows){let r=v.order||v;records.push([r.seq,r.items[0].menuName,r.items[0].quantity,r.workStage,Math.round(performance.now())]);}return{count:rows.length};};
 const state={appRole:role,currentView:role+'_DASHBOARD',dashboardTab:'ORDERS',orders:[]};
 const add=(k,f)=>{if(!listeners.has(k))listeners.set(k,[]);listeners.get(k).push(f);};
 const fire=k=>listeners.get(k)?.forEach(f=>f({type:k}));
 const document={hidden:false,visibilityState:'visible',body:el(),getElementById:el,createElement:el,addEventListener:add};
 const c={document,location:{search:'?'+role},URLSearchParams,navigator:{onLine:true,userAgent:'test'},localStorage:storage(),sessionStorage:storage(),performance,crypto:crypto.webcrypto,TextEncoder,Intl,Date:Clock,Event,Promise,Map,Set,console:{warn(){},info(){},log(){},error:(...a)=>{errs.push(a.map(s=>String(s)).join('').slice(0,138))}},queueMicrotask,
  setTimeout:(f,t=0)=>{timers.set(++serial,{f,at:now+t});return serial},clearTimeout:n=>timers.delete(n),
  setInterval:()=>assert.fail('unexpected polling'),clearInterval(){},
  addEventListener:add,dispatchEvent:e=>fire(e.type),
  HaetsalOperatorSession:{getRole:()=>role},HaetsalRuntimeGuard:{isStopped:()=>false,canWrite:()=>true,applyRuntimePolicy:()=>({checked:true,blocked:false}),registerRealtimeUnsubscribe:f=>f},
  HaetsalCloudStore:{registerSaveHandler(){},getSyncStatus:()=>({phase:'received'}),reconcileOrderSave:async()=>false,subscribeSyncStatus(){},markAllConnectionErrors(){},applyRemote(){}},
  OrderModule:{state,bindProfileStore(save,generation){assert.equal(typeof save,"function");assert.equal(typeof generation,"function");},canAcceptCloudOrder:()=>true,isOrderForBusinessDate:(o,k)=>o.businessDate===k,getProductionQueueOrderIds:()=>[],getCurrentBusinessDateKey:()=>'2026-12-15',setCurrentDayLiveOrderAuthority:(date,ids,complete,opts)=>{authority.push([date,ids,complete,opts?.status]);return false},finishCurrentDayLiveOrderSnapshot:take},
  HaetsalOrderLiveQueue:{receiveLiveOrderDocs:take,receiveSupersededLiveOrderDocs:take,prepareRemoteLifecycleScroll(){}}};
 c.window=c;vm.createContext(c);vm.runInContext(code,c,{timeout:3000});
 return {c,m:c.fixture,records,authority,errs,fire,tick,
   proof:()=>c.HaetsalRealtimeScope.getLiveOrderSnapshot(),
   state:()=>c.HaetsalConnection.getState(), has:n=>records.some(r=>r[0]===n)};
}
const cases=[];
async function verify(name,run){
  const p=create(cases.length%2?'ADMIN':'MANAGER');
  await p.tick(0);
  assert.equal(p.state().state,'ready');
  assert(p.proof()?.ready);
  p.m.events.length=0;
  try{
    await run(p,p.m);
    assert.equal(p.m.peak,1);
    assert(p.m.peakConfirm<=1);
    assert.deepEqual(Array.from(p.m.writes),[]);
    assert.equal(p.m.active('check').length,0);
    assert.equal(p.m.listens.filter(x=>x.active&&x.ref.c?.some(q=>q[2]==='in')).length,0);
    cases.push({name,ok:true});
  }catch(e){
    console.error(name,e.stack);
    cases.push({name,ok:false});process.exitCode=1;
  }
}
let finished=false;
process.once('beforeExit',()=>{if(!finished)process.exitCode=1;});
(async()=>{
  async function userOrder(p,m){
    m.add(61);
    const mod=p.c.OrderModule;
    mod.state.appRole='GUEST';mod.state.currentView='ORDER_MAIN';
    mod.getCurrentUserActiveOrderIds=()=>['synthetic61'];
    p.c.HaetsalRealtimeScope.sync();await p.tick(0);
    const key='live_order_synthetic61';
    assert.equal(m.active(key).length,1);
    const send=stage=>{
      const order={...m.rows[0],workStage:stage};
      m.emit(key,{metadata:{fromCache:false,hasPendingWrites:false},exists:()=>true,data:()=>({data:{order}})});
    };
    m.handler=()=>true;
    send('PRODUCTION_WAITING');await p.tick(12500);
    assert(!p.has(61));assert.equal(m.guardCalls.length,2);
    m.handler=null;
    return send;
  }
  await verify('user guard timeout self-recovers without new data',async(p,m)=>{
    await userOrder(p,m);await p.tick(3000);
    assert(p.has(61));assert.equal(m.guardCalls.length,4);
  });
  await verify('user gets only newest same-revision response after guard timeout',async(p,m)=>{
    const send=await userOrder(p,m);
    send('DELIVERY_WAITING');await p.tick(0);
    assert(p.has(61));await p.tick(9000);
    assert.deepEqual(p.records.map(r=>r[3]),['DELIVERY_WAITING']);
  });
  await verify('user proof deferred offline resumes on clean server signal',async(p,m)=>{
    await userOrder(p,m);m.network=false;await p.tick(3000);
    assert.equal(m.guardCalls.length,2);assert(!p.has(61));
    m.network=true;m.aux();await p.tick(100);
    assert(p.has(61));assert.equal(m.guardCalls.length,4);
  });
  await verify('user listener release cancels pending proof',async(p,m)=>{
    await userOrder(p,m);p.c.OrderModule.getCurrentUserActiveOrderIds=()=>[];
    p.c.HaetsalRealtimeScope.sync();await p.tick(20000);
    assert.equal(m.guardCalls.length,2);assert(!p.has(61));
  });
  await verify('failed guard retried with no new order',async(p,m)=>{
    let failed=false;
    m.handler=(ids,next,error)=>{
      if(failed)return false;
      failed=true;error({code:'unavailable'});return true;
    };
    m.add(41);m.confirm();await p.tick(100);
    assert(!p.has(41));assert(!p.proof().ready);
    await p.tick(1100);assert(p.has(41));assert(p.proof().ready);
    assert.equal(m.guardCalls.length,3);
  });
  await verify('repair a whole failed pair after the first retry',async(p,m)=>{
    m.handler=(ids,next,err)=>{err({code:'unavailable'});return true;};
    m.add(42);m.confirm();await p.tick(1000);
    assert(!p.has(42));assert(!p.proof().ready);
    assert(p.state().scopes.some(([k,v])=>k==='live-order-query' && v==='live-order-guard-unverified'));
    m.handler=null;await p.tick(3900);
    assert(p.has(42));assert(p.proof().ready);assert.equal(p.state().scopes.length,0);
    const calls=m.guardCalls.length;await p.tick(90000);assert.equal(m.guardCalls.length,calls);
  });
  await verify('delayed guard on 51 cannot hold 52',async(p,m)=>{
    let resume;
    m.handler=(ids,next)=>{
      if(ids[0]!=='closed_guard_synthetic51')return false;
      resume=()=>next({size:0,docs:[],metadata:{fromCache:false,hasPendingWrites:false}});return true;
    };
    m.add(51);m.confirm();await p.tick(5);
    m.add(52);m.confirm();await p.tick(55);
    assert(p.has(52));assert(!p.has(51));assert(!p.proof().ready);
    resume();await p.tick(10);assert(p.has(51));assert(p.proof().ready);
  });
  await verify('timeout releases obsolete guard callbacks',async(p,m)=>{
    let late;
    m.handler=(ids,next)=>{if(late)return false;late=next;return true};
    m.add(59);m.confirm();await p.tick(6401);
    assert(p.has(59));assert(p.proof().ready);
    const taken=p.records.length;
    late({docs:[],size:0,metadata:{fromCache:false,hasPendingWrites:false}});
    await p.tick(1);assert.equal(p.records.length,taken);
  });
  await verify('cached or pending proof cannot admit an order',async(p,m)=>{
    m.handler=(ids,next)=>{next({docs:[],size:0,metadata:{fromCache:true,hasPendingWrites:false}});
      next({docs:[],size:0,metadata:{fromCache:false,hasPendingWrites:true}});return true};
    m.add(60);m.confirm();await p.tick(200);assert(!p.has(60));
    p.c.HaetsalRealtimeScope.stopAll();await p.tick(20000);assert(!p.has(60));
  });
  await verify('offline beyond stall alarm and missing online event',async(p,m)=>{
    m.add(61);m.network=false;p.fire('offline');m.lose(false);await p.tick(17200);
    assert.equal(m.active('live').length,1);assert(!p.has(61));
    m.network=true;m.aux();m.aux();await p.tick(80);
    assert(p.has(61));assert(p.proof().ready);assert.equal(m.active('live').length,1);
  });
  await verify('offline without metadata change rechecks once',async(p,m)=>{
    m.network=false;p.fire('offline');m.add(62);m.network=true;p.fire('online');
    await p.tick(20);assert(p.has(62));assert.equal(m.events.filter(x=>x[0]==='check').length,1);
    assert.equal(m.events.filter(x=>x[0]==='stop:live').length,0);
  });
  await verify('rearm order data and tumbler on a healthy live event',async(p,m)=>{
    m.network=false;p.fire('offline');
    for(const key of ['order_data','tumbler_data'])for(const l of m.active(key)){l.active=false;l.err({code:'unavailable'});}
    m.network=true;m.add(65);m.confirm();await p.tick(20);
    for(const key of ['order_data','tumbler_data'])assert.equal(m.active(key).length,1);
    assert.equal(p.state().scopes.length,0);
  });
  await verify('stuck auxiliary cache needs positive proof, healthy feed stays attached',async(p,m)=>{
    m.emit('tumbler_data',{metadata:{fromCache:true,hasPendingWrites:false}});
    await p.tick(16000);assert.equal(m.events.filter(x=>x[0]==='tumbler_data').length,0);
    m.add(75);m.confirm();await p.tick(1800);
    assert.equal(m.events.filter(x=>x[0]==='tumbler_data').length,1);
    assert.equal(m.active('tumbler_data').length,1);assert(p.has(75));
  });
  await verify('permission failure does not loop',async(p,m)=>{
    m.handler=(ids,next,err)=>{err({code:'permission-denied'});return true};
    m.add(90);m.confirm();await p.tick(120000);assert(!p.has(90));assert(!p.proof().ready);
    assert(m.guardCalls.length<=2);
  });
  await verify('persistent failure is bounded without marking the list current',async(p,m)=>{
    m.handler=(ids,next,err)=>{err({code:'unavailable'});return true};
    m.add(91);m.confirm();await p.tick(120000);
    assert(!p.has(91));assert(!p.proof().ready);
    const count=m.guardCalls.length;assert(count<=12,'server reads '+count);
    await p.tick(90000);assert.equal(m.guardCalls.length,count);
  });
  await verify('large burst is split and live data stays independent',async(p,m)=>{
    for(let i=1;i<=94;i++)m.add(i);
    m.confirm();await p.tick(20);assert.equal(p.records.length,94);
    assert.equal(m.guardCalls.length,8);assert(m.guardCalls.every(ids=>ids.length<=30));
    assert(p.proof().ready);assert.equal(m.active('live').length,1);
  });
  finished=true;
  console.log(JSON.stringify({tests:cases.length,failed:cases.filter(x=>!x.ok).map(x=>x.name)}));
})().catch(e=>{console.error(e);process.exitCode=1;});
