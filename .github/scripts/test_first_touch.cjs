const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync(process.argv[2]||'index.html','utf8');
function fn(name){
  const re=new RegExp('^( *)((?:async )?function '+name+'\\([^\\n]*)','m'),m=re.exec(source);assert(m,name);
  const end=source.indexOf('\n'+m[1]+'}',m.index);assert(end>m.index,name+' end');
  return source.slice(m.index,end+m[1].length+2);
}
const results=[];function pass(name){results.push({name,result:'PASS_SOURCE_MODEL'});}
const identity=(cycle=1,stamp='old',quantity=1,editedAt='',editId='')=>JSON.stringify(['ADMIN_DASHBOARD','ORDERS','ADMIN','uidA',0,'2026-12-03','ALL','A',cycle,1,1,'PENDING','PRODUCTION_WAITING',stamp,'PICKUP',quantity,editedAt,editId]);
function guard(){
  const button={dataset:{action:'complete-order',orderId:'A',completionFeedbackKey:identity()},isConnected:true,disabled:false};
  const container={scrollTop:70,isConnected:true};let released=button,dispatches=0;
  const c={Math,Number,String,Date,Set,document:{elementFromPoint:()=>released},observeTabletRuntime:()=>{},getCompletionScrollGuardButton:x=>x,getOrderById:()=>({}),getProductionCompletionFeedbackKey:()=>identity(),getCompletionScrollContainer:()=>container};
  vm.createContext(c);vm.runInContext('const COMPLETION_SCROLL_GUARD_DISTANCE=10;let completionBlockedClick=null,completionScrollGesture=null;'+['completionActionKey','getCompletionScrollTop','getCompletionGestureScrollContainer','completionGestureMoved','rememberCompletionBlockedClick','finishCompletionGesture','startCompletionPointerGesture'].map(fn).join('\n'),c);
  const gesture={button,action:'complete-order',orderId:'A',feedbackKey:c.completionActionKey(identity()),startX:10,startY:10,startScrollTop:70,scrollContainer:container,moved:false};
  return {c,gesture,button,container,release:x=>{released=x;},run:(x=10,y=10)=>c.completionGestureMoved(gesture,x,y),dispatches:()=>dispatches,replacement:(id='A')=>({dataset:{action:'complete-order',orderId:id},disabled:false,click:()=>dispatches++})};
}
let h=guard();assert.equal(h.run(),false);pass('stationary same business target accepted');
h=guard();h.container.scrollTop=71;assert.equal(h.run(),true);pass('unattributed scroll still blocked');
h=guard();assert.equal(h.run(10,21),true);pass('actual finger movement blocked');
h=guard();h.release(h.replacement());h.button.isConnected=false;assert.equal(h.run(),false);h.c.finishCompletionGesture(h.gesture,false);assert.equal(h.dispatches(),1);pass('same owner/order/cycle/stage replacement dispatches once');
h=guard();h.release(h.replacement('B'));assert.equal(h.run(),true);h.c.finishCompletionGesture(h.gesture,true);assert.equal(h.dispatches(),0);pass('different order never dispatched');
h=guard();h.c.getProductionCompletionFeedbackKey=()=>identity(2);assert.equal(h.run(),true);pass('changed cycle rejected');
h=guard();h.c.getProductionCompletionFeedbackKey=()=>identity(1,'new');assert.equal(h.run(),false);pass('timestamp-only receive preserves same action');
h=guard();h.c.getProductionCompletionFeedbackKey=()=>identity(1,'new',2);assert.equal(h.run(),true);pass('changed quantity remains a different business target');
h=guard();h.c.getProductionCompletionFeedbackKey=()=>identity(1,'new',1,'edited','operation-new');assert.equal(h.run(),true);h.c.finishCompletionGesture(h.gesture,true);assert.equal(h.dispatches(),0);pass('edited replacement needs a fresh deliberate completion touch');
h=guard();h.c.getProductionCompletionFeedbackKey=()=>identity(1,'new',1,'edited','operation-new');h.c.startCompletionPointerGesture({target:h.button,button:0,isPrimary:true});const displayedGesture=vm.runInContext('completionScrollGesture',h.c);h.release(h.replacement());h.button.isConnected=false;assert.equal(h.c.completionGestureMoved(displayedGesture,10,10),true);pass('gesture starts from displayed content, not an unseen deferred model edit');
h=guard();h.c.getProductionCompletionFeedbackKey=()=> '';assert.equal(h.run(),true);pass('revoked or changed owner rejected');
h=guard();h.c.startCompletionPointerGesture({target:h.button,button:2,isPrimary:true});assert.equal(vm.runInContext('completionScrollGesture',h.c),null);h.c.startCompletionPointerGesture({target:h.button,button:0,isPrimary:true});assert(vm.runInContext('completionScrollGesture',h.c));pass('secondary mouse activation cannot synthesize completion; primary remains valid');
async function controls(){
  let settings={isOrderSuspended:false,isDeliveryPaused:false},saved=[],messages=[],pendingResolvers=[];
  const s={sysSettings:settings,appRole:'ADMIN',userCouponHistoryGeneration:1};
  const c={Map,Promise,Object,String,JSON,Error,state:s,window:{firebaseAuthUser:{uid:'A',isAnonymous:false},HaetsalCloudStore:{waitForOrderSave:async()=>{}}},isFirebaseAdminVerified:()=>true,isFirebaseManagerVerified:()=>true,orderMenuCatalogReceiveError:false,navigator:{onLine:true},requestAnimationFrame:f=>f(),setTimeout:f=>f(),refreshOperationalControlFeedback:()=>{},showMessage:m=>messages.push(m),render:()=>{},mergeSysSettingsWithMenuCatalogProtection:(a,b)=>({...a,...b}),saveData:async opts=>{saved.push(opts.operationalControlTarget);return new Promise(resolve=>pendingResolvers.push(resolve));}};
  vm.createContext(c);vm.runInContext('const operationalControlPending=new Map();let operationalControlSaveTail=Promise.resolve();'+fn('operationalControlOwner')+fn('renderOperationalControl')+fn('updateOperationalControlSettings'),c);
  c.renderAfterRemoteOrderSync=()=>{};
  const first=c.updateOperationalControlSettings({isOrderSuspended:true});
  c.updateOperationalControlSettings({isOrderSuspended:false});
  const other=c.updateOperationalControlSettings({isDeliveryPaused:true});
  await new Promise(setImmediate);assert.deepEqual(JSON.parse(JSON.stringify(saved)),[{field:'isOrderSuspended',value:true}]);assert.equal(s.sysSettings.isOrderSuspended,false);
  pendingResolvers.shift()({actualAggregateWriteCompleted:true,operationalControlSettings:{isOrderSuspended:true,isDeliveryPaused:false}});await first;await new Promise(setImmediate);
  assert.deepEqual(JSON.parse(JSON.stringify(saved)),[{field:'isOrderSuspended',value:true},{field:'isDeliveryPaused',value:true}]);
  pendingResolvers.shift()({actualAggregateWriteCompleted:true,operationalControlSettings:{isOrderSuspended:true,isDeliveryPaused:true}});await other;
  assert.equal(s.sysSettings.isOrderSuspended,true);assert.equal(s.sysSettings.isDeliveryPaused,true);pass('pending repeat blocked; independent explicit targets serialize without optimistic flip');
  const resume=c.updateOperationalControlSettings({isOrderSuspended:false});await new Promise(setImmediate);assert.deepEqual(JSON.parse(JSON.stringify(saved[2])),{field:'isOrderSuspended',value:false});pendingResolvers.shift()({actualAggregateWriteCompleted:true,operationalControlSettings:{isOrderSuspended:false,isDeliveryPaused:true}});await resume;pass('confirmed pause permits next deliberate resume');
  c.navigator.onLine=false;await c.updateOperationalControlSettings({isOrderSuspended:true});assert.equal(saved.length,3);assert(messages.length);pass('offline error shown without issuing a write');
  c.navigator.onLine=true;const switched=c.updateOperationalControlSettings({isOrderSuspended:true});c.window.firebaseAuthUser={uid:'B',isAnonymous:false};
  const blocked=c.renderOperationalControl('isOrderSuspended','toggle-order-suspended','주문접수');assert(blocked.includes('이전 계정 저장 확인 중'));assert(blocked.includes('disabled'));c.updateOperationalControlSettings({isOrderSuspended:true});assert(messages.at(-1).includes('이전 계정'));
  await switched;assert.equal(saved.length,3);assert(!c.renderOperationalControl('isOrderSuspended','toggle-order-suspended','주문접수').includes('disabled'));pass('account switch shows previous pending blocker and cancels unissued intent');
  c.saveData=async()=>{throw new Error('permission-denied');};await c.updateOperationalControlSettings({isDeliveryPaused:false});assert(messages.at(-1).includes('permission-denied'));assert.equal(s.sysSettings.isDeliveryPaused,true);pass('permission failure is visible and cannot optimistically flip controls');
}
async function readiness(){
  const start=source.indexOf('window.HaetsalCloudStore = (function(){'),end=source.indexOf('\n})();',start)+6;assert(start>=0&&end>start);const c={window:{},console};vm.createContext(c);vm.runInContext(source.slice(start,end),c);
  const api=c.window.HaetsalCloudStore;await assert.rejects(api.saveOrderDataWithResult(null,{operationalControlTarget:{field:'isOrderSuspended',value:true}}),/저장 준비/);
  api.saveOrderData({users:[]});const issued=[];api.registerSaveHandler(async(key,value,options)=>{if(options.verifyOnly)return {reason:'no-pending-write'};issued.push({key,value,options});return {actualAggregateWriteCompleted:true};});await new Promise(setImmediate);
  assert.equal(issued.length,1);assert.equal(issued[0].options.operationalControlTarget,undefined);assert.deepEqual(JSON.parse(JSON.stringify(issued[0].value)),{users:[]});pass('unready operating intent never queues or replays; ordinary pending backup behavior retained');
}
async function originalReceiptSettings(){
  const receipt={clientWriteId:'original'},server={clientWriteId:'original',data:{sysSettings:{isOrderSuspended:true,isDeliveryPaused:false,operationalControlUpdatedAt:'2026-12-03T12:00:00.000Z'}}};let reads=0;
  const c={readPendingOrderBackup:async()=>receipt,isConnectionStopped:()=>false,getDocFromServer:async()=>{reads++;return {exists:()=>true,metadata:{fromCache:false,hasPendingWrites:false},data:()=>server};},doc:()=>({}),db:{},getPayloadData:p=>p.data,finishOrderBackupReceipt:async()=>({actualAggregateWriteCompleted:true,writeProof:{clientWriteId:'original'}})};vm.createContext(c);vm.runInContext(fn('verifyPendingOrderBackup'),c);
  const result=await c.verifyPendingOrderBackup();assert.equal(reads,1);assert.equal(result.writeProof.clientWriteId,'original');assert.equal(result.operationalControlSettings.isOrderSuspended,true);pass('original-ID server confirmation returns its operating state without another write');
}
async function serverMerge(){
  let data={sysSettings:{isOrderSuspended:false,isDeliveryPaused:false,menuNames:['preserve']},orders:[{id:'A'}],users:[{coupons:9}]},last;
  const user={uid:'A',isAnonymous:false},c={Date,Math,Object,Error,FieldPath:class{constructor(...segments){this.segments=segments;}},auth:{currentUser:user},window:{HaetsalAdminAuth:{isVerified:()=>true}},db:{},getPayloadData:p=>p.data,buildPayload:d=>({data:d,clientWriteId:'new'}),runTransaction:async(_db,callback)=>callback({get:async()=>({exists:()=>true,data:()=>({data})}),set:(_r,p)=>{last=p;data=p.data;}}),setDoc:async(_ref,payload,options)=>{const stored={data};for(const field of options.mergeFields){let to=stored,from=payload;for(const key of field.segments.slice(0,-1)){to=to[key]||(to[key]={});from=from[key];}to[field.segments.at(-1)]=from[field.segments.at(-1)];}data=stored.data;}};
  vm.createContext(c);vm.runInContext(fn('writeOrderAggregateWithOperationalControl'),c);
  const write=(target,payload={data:null,clientWriteId:'original'})=>c.writeOrderAggregateWithOperationalControl({},payload,target,user);
  await write({field:'isOrderSuspended',value:true});await write({field:'isDeliveryPaused',value:true});
  assert.equal(data.sysSettings.isOrderSuspended,true);assert.equal(data.sysSettings.isDeliveryPaused,true);assert.equal(last.clientWriteId,'original');assert.equal(data.users[0].coupons,9);assert.equal(data.orders[0].id,'A');pass('transaction merges both controls and preserves business data/original receipt ID');
  await write(null,{data:{...data,sysSettings:{isOrderSuspended:false,isDeliveryPaused:false,menuNames:['updated'],'literal.key':'literal value'}},clientWriteId:'backup'});assert.equal(data.sysSettings.isOrderSuspended,true);assert.equal(data.sysSettings.isDeliveryPaused,true);assert.equal(data.sysSettings['literal.key'],'literal value');assert.deepEqual(data.sysSettings.menuNames,['updated']);pass('ordinary backup field mask preserves controls and literal setting keys');
  c.window.HaetsalAdminAuth.isVerified=()=>false;await assert.rejects(write({field:'isOrderSuspended',value:false}),/권한/);pass('revoked control permission rejects');
}
async function transactionFailure(){
  let rejected=0,registered;
  let sdkAttempts=0;const user={uid:'A'},c={Date,Math,Object,String,Error,Promise,console,auth:{currentUser:user},db:{},window:{HaetsalCloudStore:{registerSaveHandler:f=>registered=f}},cloudDocRefs:{order:{}},getPayloadData:p=>p.data,buildPayload:d=>({data:d}),runTransaction:async(_db,_callback,options)=>{assert.equal(options.maxAttempts,1);sdkAttempts++;if(sdkAttempts>5)throw Error('unbounded retry');throw Object.assign(new Error('exhausted conflict'),{code:'aborted'});},readPendingOrderBackup:async()=>null,createOrderBackupReceipt:async()=>({clientWriteId:'original'}),updateOrderBackupJournal:async action=>{assert.equal(action,'reject');rejected++;return {confirmed:false};},finishOrderBackupReceipt:async()=>{throw Error('must not ACK failed write');},verifyPendingOrderBackup:async()=>{throw Error('must not verify known failure');}};
  vm.createContext(c);vm.runInContext(fn('writeOrderAggregateWithOperationalControl')+fn('isUncertainWriteError'),c);
  const start=source.indexOf('    if(window.HaetsalCloudStore && window.HaetsalCloudStore.registerSaveHandler){');
  const end=source.indexOf('\n    let orderCloudApplyGeneration',start);assert(start>0&&end>start);vm.runInContext(source.slice(start,end),c);
  for(const options of [{operationalControlTarget:{field:'isOrderSuspended',value:true}}]){
    const error=await registered('order',{orders:[]},options).then(()=>null,e=>e);
    assert.equal(error.code,'aborted');assert.equal(error.transactionNotCommitted,true);assert.equal(c.isUncertainWriteError(error),false);
  }
  assert.equal(rejected,1);assert.equal(sdkAttempts,5);assert.equal(c.isUncertainWriteError({code:'unavailable'}),true);pass('single SDK attempts bound definite-conflict retries; uncertainty cannot be hidden by SDK retries');
  c.window.HaetsalAdminAuth={isVerified:()=>true};
  c.runTransaction=async (_db,callback)=>callback({get:async()=>{throw Object.assign(new Error('read unavailable'),{code:'unavailable'});}});
  for(const options of [{operationalControlTarget:{field:'isOrderSuspended',value:true}}]){
    const error=await registered('order',{orders:[]},options).then(()=>null,e=>e);assert.equal(error.transactionNotCommitted,true);assert.equal(c.isUncertainWriteError(error),false);
  }
  assert.equal(rejected,2);pass('operating read failure before any proposal rejects receipt and permits next intent');
  let preconditionAttempts=0,committed;
  c.runTransaction=async (_db,callback,options)=>{assert.equal(options.maxAttempts,1);preconditionAttempts++;const result=await callback({get:async()=>({exists:()=>true,data:()=>({data:{sysSettings:{isOrderSuspended:true,isDeliveryPaused:false}}})}),set:(_ref,payload)=>{committed=payload;}});if(preconditionAttempts===1)throw Object.assign(new Error('stored version does not match required base version'),{code:'failed-precondition'});return result;};
  const merged=await c.writeOrderAggregateWithOperationalControl({}, {clientWriteId:'same-original',data:null},{field:'isDeliveryPaused',value:true},user);assert.equal(preconditionAttempts,2);assert.equal(committed.clientWriteId,'same-original');assert.equal(merged.operationalControlSettings.isOrderSuspended,true);assert.equal(merged.operationalControlSettings.isDeliveryPaused,true);pass('single-attempt commit precondition conflict rereads both controls with the same original receipt');
  preconditionAttempts=0;c.runTransaction=async(_db,callback)=>{preconditionAttempts++;return callback({get:async()=>({exists:()=>false}),set:()=>{throw Error('must not propose missing settings');}});};await assert.rejects(c.writeOrderAggregateWithOperationalControl({}, {clientWriteId:'same-original'}, {field:'isDeliveryPaused',value:true},user),/기존 영업 설정/);assert.equal(preconditionAttempts,1);pass('callback precondition failure before proposal is not retried');
  c.runTransaction=async (_db,callback)=>{await callback({get:async()=>({exists:()=>true,data:()=>({data:{sysSettings:{}}})}),set:()=>{}});throw Object.assign(new Error('ACK unavailable'),{code:'unavailable'});};
  c.verifyPendingOrderBackup=async()=>({skipped:true,resultUnknown:true,actualAggregateWriteCompleted:false});
  const unknown=await registered('order',{orders:[]},{operationalControlTarget:{field:'isOrderSuspended',value:true}});assert.equal(unknown.resultUnknown,true);assert.equal(rejected,2);pass('failure after an operating proposal retains original receipt and verifies original ID');
}
async function ordinaryBackupQueue(){
  let registered,proposals=0,rejected=0,acked=0,release,settled=false;
  const c={Date,Math,Object,String,Error,Promise,console,FieldPath:class{constructor(...segments){this.segments=segments;}},auth:{currentUser:{uid:'A'}},db:{},window:{HaetsalCloudStore:{registerSaveHandler:f=>registered=f}},cloudDocRefs:{order:{}},buildPayload:data=>({data,clientWriteId:'discarded',clientWriteAt:'time'}),readPendingOrderBackup:async()=>null,createOrderBackupReceipt:async()=>({clientWriteId:'original'}),updateOrderBackupJournal:async()=>{rejected++;},finishOrderBackupReceipt:async receipt=>{acked++;return {actualAggregateWriteCompleted:true,writeProof:{clientWriteId:receipt.clientWriteId}};},runTransaction:()=>{throw Error('ordinary backup must retain setDoc queue');},setDoc:(_ref,payload,options)=>{proposals++;assert.equal(payload.clientWriteId,'original');assert(!options.mergeFields.some(f=>f.segments.includes('isOrderSuspended')));return new Promise(resolve=>release=resolve);}};
  vm.createContext(c);vm.runInContext(fn('writeOrderAggregateWithOperationalControl'),c);const start=source.indexOf('    if(window.HaetsalCloudStore && window.HaetsalCloudStore.registerSaveHandler){'),end=source.indexOf('\n    let orderCloudApplyGeneration',start);vm.runInContext(source.slice(start,end),c);
  const task=registered('order',{orders:[],sysSettings:{isOrderSuspended:false,isDeliveryPaused:false,warningTime:15}},{attemptId:'ordinary'}).then(result=>{settled=true;return result;});await new Promise(setImmediate);assert.equal(proposals,1);assert.equal(settled,false);assert.equal(rejected,0);assert.equal(acked,0);release();const result=await task;assert.equal(proposals,1);assert.equal(result.writeProof.clientWriteId,'original');assert.equal(acked,1);pass('ordinary SDK queue keeps original pending receipt until one confirmed setDoc, without a transaction read');
}
(async()=>{await controls();await readiness();await originalReceiptSettings();await serverMerge();await transactionFailure();await ordinaryBackupQueue();console.log(JSON.stringify({scope:'actual source functions with synthetic dependencies, not SDK/device evidence',tests:results.length,results},null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
