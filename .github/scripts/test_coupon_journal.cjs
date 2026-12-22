'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(process.argv[2]||'index.html','utf8');
function extract(name){
 const start=source.search(new RegExp('^    (?:async )?function '+name+'\\(','m'));
 assert(start>=0,name);
 return source.slice(start,source.indexOf('\n    }',start)+6);
}
const state={users:[{id:'u',name:'sample'}],orders:[],logs:[],couponHistory:[],userCouponCloudRecordsByUserId:{},couponRecalcLatestByUserId:{u:{timelineById:{grant:{after:99,before:94}}}},appRole:'ADMIN',historyUserId:'u'};
const c=vm.createContext({state,window:{},Date,Intl,console:{warn(){}},ORDER_COUPON_HISTORY_PROTECTION_VERSION:1,
 ORDER_SEOUL_DATE_TIME_FORMATTER:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}),
 getOrderTotalQuantity:o=>o.quantity,getOrderCouponCost:o=>o.cost,getOrderStatusLabel:o=>o.status,getNormalizedOrderStatus:o=>o.status,
 getEmergencyCompactHistoryOrdersForDisplay:()=>[],ownHistoryPageState:null});
for(const n of ('hasMatchingProtectedOrderEvent hasDefiniteCouponHistoryEventMatch getCombinedHistory renderCouponJournal renderCouponJournalRow getOwnHistoryVisibleRows hydrateUserCouponHistorySources').split(' '))vm.runInContext(extract(n),c);
const x={id:'grant',type:'COUPON_CHARGE',userId:'u',timestamp:'2026-12-18T02:30:00Z',amount:5,delta:5,beforeCoupons:12,remainingCoupons:17,reason:'후원 <x>',changedBy:'privileged'};
const order={id:'order',quantity:5,cost:5,userId:'u',orderNumber:7,timestamp:'2026-12-18T02:01:00Z',status:'CANCELLED',cancelledAt:'2026-12-18T03:00:00Z'};
const use={...x,id:'use',orderId:order.id,type:'COUPON_ORDER_USE',timestamp:order.timestamp,delta:-5,beforeCoupons:17,remainingCoupons:12};
const refund={...x,id:'refund',orderId:order.id,type:'COUPON_ORDER_REFUND',timestamp:order.cancelledAt,beforeCoupons:17,remainingCoupons:22};
const journal=()=>c.getCombinedHistory('u',undefined,true,true);
const display=(rows,admin,page={loadedAt:1})=>c.renderCouponJournal(rows,rows.length,page,admin);
function test(){
 state.orders=[order];state.couponHistory=[use,refund,x,{...x,userId:'other',id:'another'}];
 const rows=journal();
 assert.deepEqual(Array.from(rows,r=>r.id),['refund','grant','use']);
 for(const admin of [false,true]){
  const html=display(rows,admin);
  assert.equal(html.includes('privileged'),admin);
  assert(!html.includes('99장')&&!html.includes('<x>'));
  assert(html.includes('후원 &lt;x&gt;'));
  assert.deepEqual([...html.matchAll(/거래 후 잔여 (\d+)장/g)].map(m=>m[1]),['22','17','12']);
  assert(html.includes('2026.12.18 오후 12:00'));
  assert(html.includes(admin?'open-admin-history-order-detail':'open-own-history-detail'));
  for(const page of [{loading:true},{error:'unavailable'},{partial:true,loadedAt:2}]){
   const msg=display([],admin,page);assert(!msg.includes('기록이 없습니다'));assert(msg.includes(page.loading?'확인하고':'다시 불러오기'));
  }
  assert(display([],admin).includes('기록이 없습니다'));
 }
 state.orders=[];state.couponHistory=[{...x,type:'COUPON_DEDUCT'}];
 for(const admin of [true,false]){const html=display(journal(),admin);assert(html.includes('확인 필요')&&!html.includes('거래 후 잔여'))}
 state.orders=[order];state.couponHistory=[];
 assert(!display(journal(),false).includes('거래 후 잔여'));
 state.orders=[];state.couponHistory=Array.from({length:26},(_,i)=>({...x,id:'e'+i,timestamp:new Date(Date.parse(x.timestamp)+i*60000).toISOString()}));
 const many=journal();assert.equal(many.length,26);
 for(const size of [5,15,25,35]){
  state.ownHistoryVisibleCount=size;
  const own=c.getOwnHistoryVisibleRows(many,'u'),admin=many.slice(0,size);
  assert.equal(own.length,Math.min(size,26));
  for(const [rows,isAdmin] of [[own,false],[admin,true]]){
   const html=c.renderCouponJournal(rows,26,{loadedAt:1},isAdmin);
   assert.equal(html.includes('10건 더보기'),size<26);
  }
 }
}
for(const n of 'getCouponHistoryOrdersForUser mergeOrdersByIdForCouponHistory getUserCouponArchivedOrders getOrderHistoryTimeInfo getHistoryTimeInfo isHistoryTimestampString normalizeHistoryDateOnly getCouponHistoryLogsForUser mergeLogsByIdForCouponHistory getUserCouponArchivedLogs buildCouponLedgerDisplayRecords addCouponLedgerDisplayRecord normalizeHistoryRemainingCoupons normalizeCouponHistoryRecord normalizeCouponHistoryType getCouponHistoryOriginalTimestamp inspectCouponHistoryDeltaInvariant hasCouponHistoryNumericValue getCouponHistoryExpectedDeltaDirection normalizeCouponRestoreSummaryNumber getCouponHistoryDownloadEventKey getCouponHistoryEventIdentityKey shouldReplaceCouponHistoryMergeRecord getUserCouponCloudRecords mergeCouponHistoryRecords buildCouponHistoryFromLegacyLogs getCouponHistoryRecordKey getCouponHistoryLinkedIdentifier compareCouponHistoryRecordsByTimeDesc getCouponHistorySortTime buildCouponHistoryFromAuditLogs getCouponHistorySourcePriority compareCombinedHistoryItemsByTimeDesc getCombinedHistoryItemTime toOrderDate getDateString getOrderSeoulDateTimeParts formatDateTime getCouponLedgerBalanceCheckLabel getCouponHistoryEffectiveDelta getCouponHistoryCanonicalDelta formatCouponLedgerDelta escapeHtml formatCouponLedgerBalance getCouponLedgerPublicReasonText getHistoryItemAnchorKey getHistoryTextColor getHistoryBadgeClass getCouponLedgerTypeLabel getCouponLedgerDisplayType getHistoryBadgeLabel getCouponLedgerSourceLabel getCouponLedgerSourceKind getOwnHistoryPage getCouponHistorySourcePriority getCouponEventCloudStore'.split(' '))vm.runInContext(extract(n),c);
test();
state.orders=[order];
state.logs=[{id:'audit',action:'ORDER_EDITED',orderEditOperationId:'edit-one',orderId:'order',userId:'u',timestamp:x.timestamp,diffCouponCost:2}];
const edit={...x,id:'edit',orderId:'order',type:'COUPON_ORDER_EDIT',sourceLogId:'edit-one',amount:2,delta:-2,beforeCoupons:17,remainingCoupons:15};
state.couponHistory=[use,refund,edit,{...edit,id:'distinct',sourceLogId:'edit-two'}];
assert.equal(journal().filter(r=>r.type==='COUPON_ORDER_EDIT').length,2);
for(const admin of [false,true]){
 const keys=[...display(journal(),admin).matchAll(/data-journal-key="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(keys.length,4);assert.equal(new Set(keys).size,4);
}
state.logs=[];state.orders=[];
state.couponHistory=[{...x,beforeCoupons:8,remainingCoupons:13},{...x,userId:'other'}];
state.userCouponCloudRecordsByUserId.u=[x];
assert.equal(journal()[0].remainingCoupons,17);
state.couponHistory=[{...x,id:'edit',orderId:'order',type:'COUPON_ORDER_EDIT',amount:2,delta:-2,beforeCoupons:17,remainingCoupons:15}];
for(const admin of [true,false])assert(display(journal(),admin).includes('-2장'));
state.couponHistory=[];
state.userCouponCloudRecordsByUserId={};
let rendered=0,calls=[];
Object.assign(c,{getOrderById:()=>null, getUserById:()=>state.users[0],normalizeCouponIdentityText:String,
 ORDER_USER_COUPON_HISTORY_CACHE_MS:300000,ORDER_USER_COUPON_HISTORY_FORCE_CACHE_MS:5000,
 renderCouponHistoryPreservingViewport:()=>rendered++,requestOrderScrollRestore:()=>{},
 ORDER_EMERGENCY_CLEANUP_MIN_DATE:'2026-01-01',getTodayString:()=>'2026-12-22',
 loadArchivedCouponLogs:async()=>[],updateCouponIdentityWarning(){},getOrdersForStatsAndHistory:()=>[]});
const load=(options={})=>c.hydrateUserCouponHistorySources('u',{backfill:false,paginate:true,renderAfter:true,...options});
async function readPages(){
 let error=false;
 c.window.HaetsalCouponEventCloud={readPage:async args=>{
  calls.push(args);if(error)throw Error('network');
  return args.cursor?{records:[use],hasMore:false}:{records:[x],nextCursor:'cursor',hasMore:true};
 }};
 assert.equal(await load(),true);assert.equal(calls.length,1);assert(calls[0].serverOnly);
 assert.equal(await load(),true);assert.equal(calls.length,1);
 error=true;assert.equal(await load({nextPage:true}),false);
 assert.equal(journal().length,1);assert(state.userCouponHistoryPageStateByUserId.u.failedAppend);
 assert(rendered>=4);
 error=false;assert.equal(await load({nextPage:true,force:true}),true);
 assert.equal(calls[2].cursor,'cursor');assert.equal(journal().length,2);
 assert(!state.userCouponHistoryPageStateByUserId.u.error);
 assert.equal(state.userCouponHistoryPageStateByUserId.u.covered,2);
 await load({force:true});
 const pageReader=c.window.HaetsalCouponEventCloud.readPage;
 c.window.HaetsalCouponEventCloud.readPage=async()=>({records:[],partial:true,hasMore:true,nextCursor:'wrong'});
 assert.equal(await load({nextPage:true}),false);
 assert(state.userCouponHistoryPageStateByUserId.u.failedAppend);
 assert.equal(state.userCouponHistoryPageStateByUserId.u.nextCursor,'cursor');
 c.window.HaetsalCouponEventCloud.readPage=async()=>({records:[{...x,type:'UNKNOWN'}],hasMore:false});
 assert.equal(await load({nextPage:true,force:true}),false);
 assert.equal(state.userCouponHistoryPageStateByUserId.u.nextCursor,'cursor');
 c.window.HaetsalCouponEventCloud.readPage=pageReader;
 assert.equal(await load({nextPage:true,force:true}),true);
 assert.equal(calls.at(-1).cursor,'cursor');
 assert(!state.userCouponHistoryPageStateByUserId.u.error);
 c.window.HaetsalCouponEventCloud.readPage=async()=>{state.historyUserId='other';return {records:[refund]}};
 assert.equal(await load({force:true}),false);assert.equal(journal().length,2);
 console.log('PASS shared history, KST, privacy, refund, edit, conflict, paging, retry, account switch');
}
readPages().catch(e=>{console.error(e);process.exitCode=1});
