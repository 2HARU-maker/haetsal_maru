const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8').replace(/\r\n/g, '\n');
function extract(name) {
  const start = source.search(new RegExp('    (?:async )?function ' + name + '\\('));
  const end = source.indexOf('\n    }', start) + 6;
  assert(start >= 0 && end > start, 'Missing product function ' + name);
  return source.slice(start, end);
}
let passed = 0;
const state = {couponAmount: '30', selectedUserIds:['one'], couponAction:'CHARGE', couponReason:'재료비 후원', customReason:'', bulkCouponChangeInFlight:false};
state.couponModalContext={ownerKey:'synthetic-owner',sessionKey:'synthetic-session',pending:null};
const controls = {input:{value:'30', setCustomValidity(value){this.error=value;}, reportValidity(){this.reported=true;}}, confirm:{disabled:false}};
const context = vm.createContext({state, modalRoot:{querySelector: selector => selector === '#couponAmount' ? controls.input : controls.confirm}, window:{confirm:()=>false}, showMessage:()=>{throw Error('Unexpected validation message');}});
Object.assign(context,{getPendingCouponGrantKey:()=> 'synthetic-owner',readPendingCouponGrants:()=>[],writePendingCouponGrant:()=>{},applyCouponGrantResult:(result,rows)=>{for(const serverUser of result.users||[]){const user=context.getUserById(serverUser.id);if(user)context.applyAuthoritativeCouponUser(user,serverUser);}for(const row of rows){if((result.saved||[]).some(v=>v.id===row.history.id)&&!state.logs.some(log=>log.id===row.log.id))state.logs.push(row.log);}state.couponHistory=context.mergeCouponHistoryRecords(state.couponHistory,result.saved||[]);}});
context.refreshPendingCouponGrant=c=>c.pending;
context.window.HaetsalCouponBalanceGuard={getSessionKey:()=> 'synthetic-session'};
context.window.localStorage={removeItem:()=>{}};
for(const name of ['ensureNewCouponGrantTargetsAvailable','pendingGrantUserIds','getCouponAmountValue','updateCouponAmountControls','stepCouponAmount','handleBulkCouponChange']) vm.runInContext(extract(name), context);
function test(name, check){check(); passed++;}
test('typed 30 and minus plus retain 29 then 30 without replacing input', () => {
  assert.equal(context.getCouponAmountValue(),30);
  context.stepCouponAmount(-1);assert.equal(state.couponAmount,'29');assert.equal(controls.input.value,'29');
  context.stepCouponAmount(1);assert.equal(state.couponAmount,'30');assert.equal(controls.input.value,'30');
});
for(const value of ['', ' ', '0', '-1', '1.5', '1e2', 'NaN', 'Infinity', '9007199254740992']) {
  test('invalid amount stays invalid: '+JSON.stringify(value), () => {
    state.couponAmount=value;assert.equal(context.getCouponAmountValue(),null);
    context.updateCouponAmountControls();assert.equal(controls.confirm.disabled,true);assert(controls.input.error);
    context.stepCouponAmount(1);assert.equal(state.couponAmount,value);
  });
}
test('minimum one and safe integer upper boundary cannot overflow through buttons', () => {
  state.couponAmount='1';context.stepCouponAmount(-1);assert.equal(state.couponAmount,'1');
  state.couponAmount=String(Number.MAX_SAFE_INTEGER);context.stepCouponAmount(1);assert.equal(state.couponAmount,String(Number.MAX_SAFE_INTEGER));
});
test('valid amount clears error and in-flight confirmation stays disabled', () => {
  state.couponAmount='30';context.updateCouponAmountControls();assert.equal(controls.confirm.disabled,false);assert.equal(controls.input.error,'');
  state.bulkCouponChangeInFlight=true;context.updateCouponAmountControls();assert.equal(controls.confirm.disabled,true);state.bulkCouponChangeInFlight=false;
});
const rows=[{dataset:{userId:'one'},checked:false},{dataset:{userId:'two'},checked:false}],all={},label={};
context.app={querySelector:selector=>selector==='#adminUsersTableWrap'?{}:selector==='#selectAllUsers'?all:label,querySelectorAll:()=>rows};
vm.runInContext(extract('updateAdminUserSelection'), context);
test('one row updates check state, mixed select-all, count, and keeps other row object', () => {
  const unchanged=rows[1];context.updateAdminUserSelection(rows[0]);assert(rows[0].checked);assert.equal(rows[1],unchanged);assert.equal(rows[1].checked,false);assert.equal(all.checked,false);assert.equal(all.indeterminate,true);assert.equal(label.textContent,'선택 1명');
});
test('select all and empty selection update existing controls', () => {
  state.selectedUserIds=['one','two'];context.updateAdminUserSelection();assert(rows.every(row=>row.checked));assert(all.checked);assert.equal(all.indeterminate,false);
  state.selectedUserIds=[];context.updateAdminUserSelection();assert(rows.every(row=>!row.checked));assert.equal(all.checked,false);assert.equal(all.indeterminate,false);assert.equal(label.textContent,'선택 0명');
});
(async()=>{
  state.selectedUserIds=['one'];let confirmations=0;context.window.confirm=()=>{confirmations++;return false;};
  for(const value of ['', '-1', '1.5', 'NaN']){state.couponAmount=value;await context.handleBulkCouponChange();assert.equal(confirmations,0);passed++;}
  state.couponAmount='30';await context.handleBulkCouponChange();assert.equal(confirmations,1);passed++;
  const user={id:'one',name:'합성 사용자',coupons:20};let commitCalls=0,backupCalls=0,release;
  state.logs=[];state.couponHistory=[];
  Object.assign(context,{
    render:()=>{},captureAdminCouponChangeSnapshot:()=>({}),getUserById:()=>user,
    getCouponBalanceVersion:()=>3,
    prepareCouponBalanceMutation:async()=>({currentCoupons:20,expectedVersion:3}),uid:()=> 'synthetic-confirm-once',
    getCurrentActorLabel:()=> '관리자',normalizeCouponHistoryRecord:record=>record,ORDER_APP_VERSION:'synthetic',
    applyAuthoritativeCouponUser:(target,value)=>Object.assign(target,value),mergeCouponHistoryRecords:(existing,records)=>Array.from(new Map(existing.concat(records).map(row=>[row.id,row])).values()),
    applyAuthoritativeSharedCouponData:()=>{},markImportantFullBackupPending:()=>{},saveData:()=>{backupCalls++;},
    showMessage:()=>{},restoreAdminCouponChangeSnapshot:()=>{throw Error('Unexpected rollback');}
  });
  context.window.confirm=()=>{confirmations++;return true;};
  context.window.HaetsalCouponBalanceGuard.validateMutationsWithEvents=()=>{};
  context.window.HaetsalCouponBalanceGuard={validateMutationsWithEvents:()=>{},readUser:()=>{},applyMutationsWithEvents:async(mutations,records)=>{
    commitCalls++;assert.equal(mutations.length,1);assert.equal(mutations[0].userId,'one');assert.equal(mutations[0].nextCoupons,50);assert.equal(records[0].amount,30);
    await new Promise(resolve=>{release=resolve;});return{ok:true,commitConfirmed:true,commitStatus:'COMMIT_CONFIRMED',users:[{...user,coupons:50}],saved:records};
  },getSessionKey:()=> 'synthetic-session',readMutationResults:async()=>commitCalls ? {users:[{...user,coupons:50}],saved:[{id:'coupon_log_synthetic-confirm-once',userId:'one'}],missingUserIds:[]} : {users:[user],saved:[],missingUserIds:['one']}};
  const first=context.handleBulkCouponChange();await Promise.resolve();assert.equal(state.bulkCouponChangeInFlight,true);
  for(let i=0;i<10&&!release;i++)await Promise.resolve();
  await context.handleBulkCouponChange();assert.equal(confirmations,2);assert.equal(commitCalls,1);passed++;
  release();await first;assert.equal(user.coupons,50);assert.equal(state.logs.length,1);assert.equal(state.couponHistory.length,1);assert.equal(backupCalls,1);assert.equal(state.bulkCouponChangeInFlight,false);passed++;
  console.log('PASS coupon grant controls: '+passed+' checks; isolated product functions, no SDK/UI claim');
})().catch(error=>{console.error(error);process.exitCode=1;});
