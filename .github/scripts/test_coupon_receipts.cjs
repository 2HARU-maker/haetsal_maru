const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8').replace(/\r\n/g,'\n');
function fn(name){const start=source.search(new RegExp('^    (?:async )?function '+name+'\\(','m'));const end=source.indexOf('\n    }',start)+6;assert(start>=0&&end>start,name);return source.slice(start,end);}
let checks=0;const test=(name,f)=>Promise.resolve().then(f).then(()=>{checks++;console.log('PASS '+name);});
function setup(){
 const store=new Map(),users=[{id:'A',name:'동명',coupons:1000,couponBalanceVersion:0},{id:'B',name:'동명',coupons:1000,couponBalanceVersion:0}],receipts=new Map(),messages=[];
 let seq=0,session=0,applyCalls=0,writeTargets=[],lost=false,readsFail=false;
 const state={selectedUserIds:['A','B'],couponAmount:'30',couponAction:'CHARGE',couponReason:'재료비 후원',customReason:'',logs:[],couponHistory:[],showCouponModal:true};
 const c=vm.createContext({console:{error:()=>{}},state,window:{localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>{store.set(k,v);c.window.localStorage[k]=v;},removeItem:k=>{store.delete(k);delete c.window.localStorage[k];}},confirm:()=>true},render:()=>{},showMessage:m=>messages.push(m),getCouponAmountValue:()=>30,getUserById:id=>users.find(u=>u.id===id),prepareCouponBalanceMutation:async u=>({currentCoupons:u.coupons,expectedVersion:u.couponBalanceVersion}),uid:()=> 'original-'+(++seq),getCurrentActorLabel:()=> '합성 관리자',normalizeCouponHistoryRecord:r=>r,ORDER_APP_VERSION:'synthetic',mergeCouponHistoryRecords:(a,b)=>Array.from(new Map([...(a||[]),...(b||[])].map(r=>[r.id,r])).values()),applyAuthoritativeSharedCouponData:()=>{},markImportantFullBackupPending:()=>{},saveData:()=>{},escapeHtml:v=>v});
 for(const name of ['getCouponBalanceVersion','applyAuthoritativeCouponUser','getPendingCouponGrantKey','readPendingCouponGrants','readPendingCouponGrant','pendingGrantUserIds','ensureNewCouponGrantTargetsAvailable','confirmHeldCouponGrantRows','serializeCouponGrantIntent','refreshPendingCouponGrant','writePendingCouponGrant','openCouponGrantModal','applyCouponGrantResult','handleBulkCouponChange'])vm.runInContext(fn(name),c);
 c.window.HaetsalCouponBalanceGuard={getOwnerId:()=> 'verified-admin',getSessionKey:()=> 'verified-admin:'+session,readMutationResults:async(ms,rs)=>{if(readsFail)throw Error('read unavailable');return{users:JSON.parse(JSON.stringify(users)),saved:rs.filter(r=>receipts.has(r.id)).map(r=>receipts.get(r.id)),missingUserIds:ms.filter((m,i)=>!receipts.has(rs[i].id)).map(m=>m.userId)};},applyMutationsWithEvents:async(ms,rs)=>{applyCalls++;writeTargets.push(JSON.parse(JSON.stringify(ms.map(m=>m.userId))));for(let i=0;i<ms.length;i++){if(receipts.has(rs[i].id))continue;const u=users.find(u=>u.id===ms[i].userId);const before=u.coupons;u.coupons+=rs[i].delta;u.couponBalanceVersion++;receipts.set(rs[i].id,{...rs[i],beforeCoupons:before,remainingCoupons:u.coupons});}if(lost){lost=false;readsFail=true;throw Error('ack lost after atomic commit');}return {users:JSON.parse(JSON.stringify(users)),saved:rs};}};
 c.openCouponGrantModal();
 c.window.HaetsalCouponBalanceGuard.validateMutationsWithEvents=(ms)=>{assert(ms.every(m=>Number.isSafeInteger(m.expectedCoupons)&&Number.isSafeInteger(m.nextCoupons)));};
 return{c,state,store,users,receipts,messages,calls:()=>applyCalls,targets:()=>writeTargets,lose:()=>lost=true,release:()=>readsFail=false,change:()=>session++,hold:()=>{const guard=c.window.HaetsalCouponBalanceGuard,original=guard.readMutationResults;let release;guard.readMutationResults=async(...args)=>{guard.readMutationResults=original;const result=await original(...args);await new Promise(r=>release=r);return result;};return()=>release&&release();}};
}
(async()=>{
 await test('unknown ACK survives fresh app state and original receipts prevent second payout',async()=>{const t=setup();t.lose();await t.c.handleBulkCouponChange();assert.equal(t.calls(),1);assert(t.store.size);assert.deepEqual(t.users.map(u=>u.coupons),[1030,1030]);const oldIDs=[...t.receipts.keys()];t.state.selectedUserIds=['B'];t.state.couponAmount='99';t.state.logs=[];t.state.couponHistory=[];t.release();await t.c.handleBulkCouponChange();assert.equal(t.calls(),1);assert.equal(t.store.size,0);assert.deepEqual([...t.receipts.keys()],oldIDs);assert.equal(t.state.couponHistory.length,2);assert.equal(t.state.logs.length,2);});
 await test('partial receipts pay only missing ID and preserve same-name recipient identity',async()=>{const t=setup();t.lose();await t.c.handleBulkCouponChange();const ids=[...t.receipts.keys()];t.receipts.delete(ids[1]);t.users[1].coupons=1005;t.users[1].couponBalanceVersion=2;t.release();await t.c.handleBulkCouponChange();assert.deepEqual(t.targets(),[['A','B'],['B']]);assert.deepEqual(t.users.map(u=>u.coupons),[1030,1035]);assert.equal(t.receipts.size,2);assert.equal(t.receipts.get(ids[1]).beforeCoupons,1005);});
 await test('failed receipt lookup writes nothing and retains pending intent',async()=>{const t=setup();t.lose();await t.c.handleBulkCouponChange();const calls=t.calls();await t.c.handleBulkCouponChange();assert.equal(t.calls(),calls);assert(t.store.size);assert(t.messages.at(-1).includes('모두 확인하지 못했습니다'));});
 await test('local WAL failure stops before server apply',async()=>{const t=setup();t.c.window.localStorage.setItem=()=>{throw Error('storage blocked');};await t.c.handleBulkCouponChange();assert.equal(t.calls(),0);assert.deepEqual(t.users.map(u=>u.coupons),[1000,1000]);});
 await test('rapid repeat is locked while the first request is awaiting a receipt',async()=>{const t=setup(),release=t.hold();const first=t.c.handleBulkCouponChange();for(let i=0;i<8;i++)await Promise.resolve();assert(t.state.bulkCouponChangeInFlight);await t.c.handleBulkCouponChange();assert.equal(t.calls(),0);release();await first;assert.equal(t.calls(),1);});
 await test('ABA auth generation ignores late original response and keeps recoverable WAL',async()=>{const t=setup(),release=t.hold();const first=t.c.handleBulkCouponChange();for(let i=0;i<8;i++)await Promise.resolve();t.change();release();await first;assert.equal(t.calls(),0);assert(t.store.size);assert.equal(t.state.couponHistory.length,0);});
 await test('old wallet ACK cannot lower a newer wallet version',()=>{const t=setup();t.users[0].couponBalanceVersion=4;t.c.applyAuthoritativeCouponUser(t.users[0],{id:'A',coupons:300,couponBalanceVersion:3});assert.equal(t.users[0].coupons,1000);assert.equal(t.users[0].couponBalanceVersion,4);});
 await test('two tabs retain separate immutable requests and clear only the confirmed request',async()=>{const t=setup();t.lose();await t.c.handleBulkCouponChange();const original=JSON.parse([...t.store.values()][0]),other=JSON.parse(JSON.stringify(original));other.id='coupon_log_z-second';other.rows.forEach((row,i)=>{row.log.id='z-second-'+i;row.history.id='coupon_log_'+row.log.id;row.history.sourceLogId=row.log.id;row.mutation.operationId='other-'+i;});other.id=other.rows[0].history.id;t.c.writePendingCouponGrant(other);assert.equal(t.store.size,2);const changed=JSON.parse(JSON.stringify(original));changed.rows[0].history.remainingCoupons++;assert.throws(()=>t.c.writePendingCouponGrant(changed),/변경/);t.release();await t.c.handleBulkCouponChange();assert.equal(t.store.size,1);assert.equal(JSON.parse([...t.store.values()][0]).id,other.id);});
 await test('450 recipients are rejected before confirmation, WAL, or server writes',async()=>{const t=setup();t.state.selectedUserIds=Array.from({length:450},(_,i)=>'id-'+i);await t.c.handleBulkCouponChange();assert.equal(t.store.size,0);assert.equal(t.calls(),0);assert(t.messages.at(-1).includes('449'));});
 await test('stale recovery window keeps the original ID after another tab clears its WAL',async()=>{
  const t=setup();t.lose();await t.c.handleBulkCouponChange();t.release();
  t.c.openCouponGrantModal();const staleContext=t.state.couponModalContext;
  await t.c.handleBulkCouponChange();assert.equal(t.store.size,0);assert.equal(t.calls(),1);
  t.state.couponModalContext=staleContext;t.state.showCouponModal=true;
  await t.c.handleBulkCouponChange();assert.equal(t.calls(),1);assert.equal(t.receipts.size,2);assert.deepEqual(t.users.map(u=>u.coupons),[1030,1030]);
 });
 await test('new window refuses a pending request that appeared in another tab',async()=>{
  const t=setup(),fresh=t.state.couponModalContext;t.lose();await t.c.handleBulkCouponChange();
  t.state.couponModalContext={...fresh,pending:null};t.release();await t.c.handleBulkCouponChange();
  assert.equal(t.calls(),1);assert(t.store.size);assert(t.messages.at(-1).includes('다른 창'));
 });
 await test('invalid complete record is rejected before WAL so a corrected amount remains usable',async()=>{
  const t=setup();t.c.window.HaetsalCouponBalanceGuard.validateMutationsWithEvents=()=>{throw Error('invalid synthetic record');};
  await t.c.handleBulkCouponChange();assert.equal(t.store.size,0);assert.equal(t.calls(),0);
  t.c.window.HaetsalCouponBalanceGuard.validateMutationsWithEvents=()=>{};await t.c.handleBulkCouponChange();assert.equal(t.calls(),1);
 });
 await test('explicit committed data mismatch remains blocked across reopen without extra payout',async()=>{
  const t=setup(),guard=t.c.window.HaetsalCouponBalanceGuard,apply=guard.applyMutationsWithEvents;
  guard.applyMutationsWithEvents=async(...args)=>{const r=await apply(...args);return{...r,ok:false,commitConfirmed:true,commitStatus:'COMMIT_CONFIRMED_BUT_DATA_MISMATCH',saved:[]};};
  await t.c.handleBulkCouponChange();assert.equal(t.calls(),1);assert(t.store.size);assert.equal(JSON.parse([...t.store.values()][0]).integrityIssue,true);
  t.c.openCouponGrantModal();await t.c.handleBulkCouponChange();assert.equal(t.calls(),1);assert(t.store.size);assert(t.messages.at(-1).includes('잔액 불일치'));
 });
 await test('stale context honors an integrity issue saved by another tab',async()=>{
  const t=setup();t.lose();await t.c.handleBulkCouponChange();t.release();const old=JSON.parse(JSON.stringify(t.state.couponModalContext));
  const issue={...old.pending,integrityIssue:true};t.c.writePendingCouponGrant(issue);t.state.couponModalContext=old;
  await t.c.handleBulkCouponChange();assert.equal(t.calls(),1);assert(t.store.size);assert(t.messages.at(-1).includes('잔액 불일치'));
 });
 await test('integrity issue arriving during a lookup prevents an absent-target apply',async()=>{
  const t=setup(),release=t.hold(),first=t.c.handleBulkCouponChange();for(let i=0;i<12;i++)await Promise.resolve();
  t.c.writePendingCouponGrant({...t.state.couponModalContext.pending,integrityIssue:true});release();await first;
  assert.equal(t.calls(),0);assert(t.store.size);assert(t.messages.at(-1).includes('잔액 불일치'));
 });
 await test('held A does not displace B or prevent a fresh sponsorship payment',async()=>{
  const t=setup(),guard=t.c.window.HaetsalCouponBalanceGuard,apply=guard.applyMutationsWithEvents;
  guard.applyMutationsWithEvents=async(...args)=>({...await apply(...args),commitStatus:'COMMIT_CONFIRMED_BUT_DATA_MISMATCH',saved:[]});
  t.state.selectedUserIds=['A'];t.c.openCouponGrantModal();await t.c.handleBulkCouponChange();
  const pendingKey=[...t.store.keys()][0],originalReceipt=[...t.receipts.keys()][0];
  assert.equal(t.users[0].coupons,1030);
  guard.applyMutationsWithEvents=apply;
  t.state.selectedUserIds=['A','B'];t.state.couponReason='기타';t.state.customReason='우유후원';
  t.c.openCouponGrantModal();
  assert.deepEqual([...t.state.selectedUserIds],['B']);
  assert.deepEqual([...t.state.couponModalContext.heldIds],['A']);
  await t.c.handleBulkCouponChange();
  assert.deepEqual(t.targets(),[['A'],['B']]);assert.deepEqual(t.users.map(u=>u.coupons),[1030,1030]);
  assert.equal(t.receipts.size,2);assert.equal(t.receipts.get(originalReceipt).reason,'재료비 후원');
  assert.equal([...t.receipts.values()].find(row=>row.userId==='B').reason,'우유후원');
  assert(t.store.has(pendingKey));assert.equal(t.store.size,1);
 });
 await test('checking a held receipt never grants again and releases only individually proven recipients',async()=>{
  const t=setup(),guard=t.c.window.HaetsalCouponBalanceGuard,apply=guard.applyMutationsWithEvents;
  guard.applyMutationsWithEvents=async(...args)=>({...await apply(...args),commitStatus:'COMMIT_CONFIRMED_BUT_DATA_MISMATCH',saved:[]});
  await t.c.handleBulkCouponChange();
  const read=guard.readMutationResults;
  guard.readMutationResults=async(...args)=>{
    const result=await read(...args);
    const saved=result.saved.map(row=>({...row,serverVerified:true}));
    const current=result.users.map(user=>({...user,couponsUpdatedAt:saved.find(row=>row.userId===user.id).timestamp}));
    current[1].coupons=999;
    return {...result,saved,users:current};
  };
  const key=[...t.store.keys()][0],original=JSON.parse(t.store.get(key));
  t.c.openCouponGrantModal(original.id);await t.c.handleBulkCouponChange();
  const checked=JSON.parse(t.store.get(key));assert.deepEqual(checked.verifiedGrantUserIds,['A']);
  assert.deepEqual(checked.rows,original.rows);assert.equal(t.calls(),1);assert.equal(t.receipts.size,2);
  t.state.selectedUserIds=['A'];t.c.openCouponGrantModal();assert.equal(t.state.couponModalContext.pending,null);
  guard.readMutationResults=async(...args)=>{
    const result=await read(...args);
    const saved=result.saved.map(row=>({...row,serverVerified:true}));
    const users=result.users.map(user=>{const receipt=saved.find(row=>row.userId===user.id);return {...user,coupons:receipt.remainingCoupons,couponsUpdatedAt:receipt.timestamp};});
    return {...result,saved,users};
  };
  t.c.openCouponGrantModal(original.id);await t.c.handleBulkCouponChange();
  assert.equal(t.store.size,0);assert.equal(t.calls(),1);assert.equal(t.receipts.size,2);
 });
 await test('legacy held receipt closes read-only after a later wallet while ambiguous wallets stay held',()=>{
  const t=setup();
  const record={id:'receipt',timestamp:'2026-12-10T01:10:00Z',remainingCoupons:1030,serverVerified:true};
  const row={history:{id:'receipt'},mutation:{userId:'A',expectedVersion:4}};
  const later={id:'A',couponBalanceVersion:8,coupons:1028,couponsUpdatedAt:'2026-12-10T01:12:00Z'};
  const held={integrityIssue:true,rows:[row]};
  const result={saved:[record],users:[later]};
  assert.deepEqual([...t.c.confirmHeldCouponGrantRows(held,result).verifiedGrantUserIds],['A']);
  assert.equal(later.coupons,1028);
  later.couponsUpdatedAt=record.timestamp;
  assert.equal(t.c.confirmHeldCouponGrantRows(held,result).verifiedGrantUserIds.length,0);
  later.couponsUpdatedAt='2026-12-10T01:12:00Z';later.couponBalanceVersion=4;
  assert.equal(t.c.confirmHeldCouponGrantRows(held,result).verifiedGrantUserIds.length,0);
  later.couponBalanceVersion=8;
  held.committedGrantWallets=[{id:'A',version:7,at:record.timestamp,coupons:1030}];
  assert.deepEqual([...t.c.confirmHeldCouponGrantRows(held,result).verifiedGrantUserIds],['A']);
  later.couponBalanceVersion=7;assert.equal(t.c.confirmHeldCouponGrantRows(held,result).verifiedGrantUserIds.length,0);
 });
 await test('newer shared wallet survives an older order user mirror without changing legacy local protection',()=>{
  const c=vm.createContext({OMIT_COUPON_FIELDS_FLAG:'synthetic-omit',str:v=>String(v||''),num:v=>Number(v||0),toSharedUser:v=>({...v}),normalizeSharedUserPreservingCouponPresence:v=>({...v}),findMatchingUser:(list,u)=>list.find(v=>v.id===u.id),normalizePersonalTumblers:v=>v||[]});
  for(const n of ['getCouponMode','hasOwnRecordField','copyCouponFields','applyCouponFields','timestampMs','shouldApplyProfileRecord','preserveOrderDefaultLocationsFromLocal','preserveCouponFieldsFromSource']){const a=source.indexOf('  function '+n+'('),b=source.indexOf('\n  }',a)+4;assert(a>=0&&b>a,n);vm.runInContext(source.slice(a,b),c);}
  const merge=(remote,local)=>c.preserveOrderDefaultLocationsFromLocal([remote],[local],{couponMode:'preserve-local'})[0];
  const local={id:'A',coupons:1000,couponBalanceVersion:0,defaultLocation:'원래 장소',personalTumblers:[{id:'cup-A'}]};
  const fresh=merge({id:'A',coupons:1030,couponBalanceVersion:1,couponsUpdatedAt:'2026-12-09T12:20:11Z'},local);
  assert.equal(fresh.coupons,1030);assert.equal(fresh.couponBalanceVersion,1);assert.equal(fresh.defaultLocation,'원래 장소');assert.equal(fresh.personalTumblers[0].id,'cup-A');
  assert.equal(merge({id:'A',coupons:1000,couponBalanceVersion:0},fresh).coupons,1030);
  assert.equal(merge({id:'A',coupons:900,couponBalanceVersion:0},local).coupons,1000);
  assert.equal(c.preserveCouponFieldsFromSource([fresh],[local],{preserveNewerTarget:true})[0].coupons,1030);
  assert.equal(c.preserveCouponFieldsFromSource([local],[{...local,coupons:900}],{preserveNewerTarget:true})[0].coupons,900);
 });
 console.log('PASS coupon receipt recovery: '+checks+' isolated product cases; SDK/browser separately required');
})().catch(e=>{console.error(e);process.exitCode=1;});
