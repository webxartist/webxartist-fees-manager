import assert from 'node:assert';
import { addMonthsISO, allocatePayments, balanceOf, currentBill, deleteInvoiceFromLedger, invoiceStatus, isValidISODate, regenerateSchedule, splitInstalments, instalmentSummary, instalmentPlan } from '../lib/billing.js';
let n=0; const eq=(a,b,m)=>{assert.deepStrictEqual(a,b,m);n++;};
const inv=(id,due,amount,personId=1)=>({id,personId,due,amount});
const unpaid=(list,alloc)=>list.map(i=>({...i,balance:balanceOf(i,alloc)})).filter(i=>i.balance>0);

// dates / instalment schedule from admission date
eq(addMonthsISO('2026-09-19',1),'2026-10-19');
eq(addMonthsISO('2026-01-31',1),'2026-02-28');
eq(addMonthsISO('2026-10-31',4),'2027-02-28');
eq(isValidISODate('2026-02-30'),false); eq(isValidISODate('19-09-2026'),false); eq(isValidISODate(''),false);

// Sagar: 1500 + 2000x4, paid 1500, today 26 Dec 2026
const sagar=[inv(1,'2026-09-19',1500),inv(2,'2026-10-19',2000),inv(3,'2026-11-19',2000),inv(4,'2026-12-19',2000),inv(5,'2027-01-19',2000)];
let alloc=allocatePayments(sagar,[{invoiceId:1,amount:1500}]);
eq(unpaid(sagar,alloc).map(i=>i.balance),[2000,2000,2000,2000]);
eq(invoiceStatus(sagar[0],0,'2026-12-26'),'paid');           // paid never overdue
eq(invoiceStatus(sagar[1],2000,'2026-12-26'),'overdue');
eq(invoiceStatus(sagar[4],2000,'2026-12-26'),'unpaid');      // future never overdue
let bill=currentBill(unpaid(sagar,alloc),'2026-12-26');
eq([bill.previousAmount,bill.previousMonths,bill.currentAmount,bill.totalPayable,bill.totalOutstanding,bill.status],
   [4000,2,2000,6000,8000,'overdue']);                        // Oct+Nov previous, Dec current
eq(bill.currentDue,'2026-12-19');

// MONTHLY basis: due date passed WITHIN current month = current, NOT overdue
const dueToday=[inv(1,'2026-11-26',1000),inv(2,'2026-12-26',1000),inv(3,'2027-01-26',1000)];
alloc=allocatePayments(dueToday,[]);
eq(invoiceStatus(dueToday[1],1000,'2026-12-27'),'current');   // 26 Dec due, 27 Dec today: still current month
eq(invoiceStatus(dueToday[1],1000,'2026-12-01'),'current');   // whole month is current
eq(invoiceStatus(dueToday[1],1000,'2027-01-01'),'overdue');   // month changed -> previous pending
bill=currentBill(unpaid(dueToday,alloc),'2026-12-27');
eq([bill.previousAmount,bill.currentAmount,bill.totalPayable,bill.overdueMonths,bill.status],[1000,1000,2000,1,'overdue']);
const onlyToday=currentBill(unpaid([dueToday[1]],{}),'2026-12-27');
eq([onlyToday.status,onlyToday.overdueMonths,onlyToday.totalPayable],['current',0,1000]);
// month rollover: Dec current becomes previous pending in Jan, Jan becomes current
bill=currentBill(unpaid(dueToday,alloc),'2027-01-15');
eq([bill.previousAmount,bill.previousMonths,bill.currentAmount,bill.totalPayable,bill.status],[2000,2,1000,3000,'overdue']);
// Sagar live case 27 Dec: Sep 83 + Oct 1583 + Nov 1583 previous, Dec 1583 current
const sagarLive=[inv(1,'2026-09-19',1583),inv(2,'2026-10-19',1583),inv(3,'2026-11-19',1583),inv(4,'2026-12-19',1583),inv(5,'2027-01-19',1583),inv(6,'2027-02-19',1585)];
alloc=allocatePayments(sagarLive,[{invoiceId:1,amount:1500}]);
bill=currentBill(unpaid(sagarLive,alloc),'2026-12-27');
eq([bill.previousAmount,bill.previousMonths,bill.currentAmount,bill.totalPayable,bill.totalOutstanding],
   [3249,3,1583,4832,8000]);
eq(invoiceStatus(sagarLive[3],1583,'2026-12-27'),'current');
eq(invoiceStatus(sagarLive[2],1583,'2026-12-27'),'overdue');

// upcoming only
bill=currentBill(unpaid([inv(1,'2027-01-10',500)],{}),'2026-12-26');
eq([bill.status,bill.previousAmount,bill.currentAmount,bill.totalPayable],['upcoming',0,500,500]);

// waterfall: excess on first covers next; part-paid previous merges correctly
const wf=[inv(1,'2026-10-01',1583),inv(2,'2026-11-01',1583),inv(3,'2026-12-01',1583)];
alloc=allocatePayments(wf,[{invoiceId:1,amount:3000}]);
eq(unpaid(wf,alloc).map(i=>i.balance),[166,1583]);
eq(invoiceStatus(wf[0],0,'2026-12-26'),'paid');
bill=currentBill(unpaid(wf,alloc),'2026-12-26');
eq([bill.previousAmount,bill.currentAmount,bill.totalPayable],[166,1583,1749]);

// payment attached to later invoice still fills oldest first
alloc=allocatePayments(wf,[{invoiceId:3,amount:1583}]);
eq(unpaid(wf,alloc).map(i=>i.id),[2,3]);

// invalid / missing due never overdue, still payable as current
eq(invoiceStatus({due:''},500,'2026-12-26'),'unpaid');
eq(invoiceStatus({due:'2026-13-01'},500,'2026-12-26'),'unpaid');
bill=currentBill([{id:9,due:'',amount:500,balance:500}],'2026-12-26');
eq([bill.status,bill.totalPayable],['unpaid',500]);

// clear / fully paid
eq(currentBill([],'2026-12-26').status,'clear');
eq(currentBill([{id:1,due:'2026-01-01',amount:500,balance:0}],'2026-12-26').totalPayable,0);

// same due-date group = one current month
bill=currentBill(unpaid([inv(1,'2026-11-01',700),inv(2,'2026-12-01',300),inv(3,'2026-12-01',400)],{}),'2026-12-26');
eq([bill.previousAmount,bill.currentAmount,bill.currentMonths,bill.totalPayable],[700,700,1,1400]); // same month = 1 month

// Ahsaaz-type old dates: all previous months, no current month instalment
bill=currentBill(unpaid([inv(1,'2026-01-10',500),inv(2,'2026-02-10',500),inv(3,'2026-03-10',500)],{}),'2026-12-26');
eq([bill.previousAmount,bill.currentAmount,bill.totalPayable,bill.overdueMonths,bill.status],[1500,0,1500,3,'overdue']);


// --- splitInstalments: round monthly, last adjusts, sum exact ---
eq(splitInstalments(9000,6),[1500,1500,1500,1500,1500,1500]);       // Sagar correct total
eq(splitInstalments(9500,6),[1583,1583,1583,1583,1583,1585]);
eq(splitInstalments(10000,3),[3333,3333,3334]);
eq(splitInstalments(25000,6),[4167,4167,4167,4167,4167,4165]);
eq(splitInstalments(1200,1),[1200]);
eq(splitInstalments(100,7).reduce((a,b)=>a+b,0),100);
eq(splitInstalments(24999,12).reduce((a,b)=>a+b,0),24999);

// --- Correct Total Fees: Sagar 9500 -> 9000, 6 months, paid 1500 preserved ---
const sagarPerson={id:1,name:'Sagar Kanaujiya',course:'Core Concepts of Computer',startDate:'2026-09-19',durationMonths:6};
const sagarInv=[1,2,3,4,5,6].map(i=>({id:i,personId:1,number:'WXA-INV-'+String(51+i).padStart(4,'0'),
  title:'Core Concepts of Computer Fees ('+i+'/6)',amount:i<6?1583:1585,issued:'2026-09-19',due:addMonthsISO('2026-09-19',i-1)}));
const otherInv=[{id:99,personId:2,number:'WXA-INV-0099',title:'Other',amount:5000,due:'2026-12-01'}];
const sagarPay=[{id:1,invoiceId:1,receipt:'WXA-RCT-0030',amount:1500,date:'2026-09-19',method:'Cash'}];
let out=regenerateSchedule({person:sagarPerson,invoices:[...sagarInv,...otherInv],payments:sagarPay,
  total:9000,months:6,counters:{invoice:100,invNo:100},today:'2026-12-27'});
let mine=out.invoices.filter(i=>i.personId===1).sort((a,b)=>a.due.localeCompare(b.due));
eq(mine.map(i=>i.amount),[1500,1500,1500,1500,1500,1500]);           // 6 x 1500
eq(mine.map(i=>i.due),['2026-09-19','2026-10-19','2026-11-19','2026-12-19','2027-01-19','2027-02-19']);
eq(mine.map(i=>i.number),sagarInv.map(i=>i.number));                 // invoice numbers reused
eq(mine.map(i=>i.title),[1,2,3,4,5,6].map(i=>'Core Concepts of Computer Fees ('+i+'/6)'));
eq(out.invoices.filter(i=>i.personId===2).length,1);                 // other student untouched
eq(out.payments,sagarPay);                                           // payment preserved as-is
alloc=allocatePayments(mine,out.payments);
eq(unpaid(mine,alloc).map(i=>i.balance),[1500,1500,1500,1500,1500]); // remaining 7500
bill=currentBill(unpaid(mine,alloc),'2026-12-27');
eq([bill.previousAmount,bill.previousMonths,bill.currentAmount,bill.totalPayable,bill.totalOutstanding],
   [3000,2,1500,4500,7500]);                                         // Oct+Nov previous, Dec current

// regenerate fewer months: surplus invoice removed, its payment re-pointed, paid preserved
out=regenerateSchedule({person:sagarPerson,invoices:sagarInv,
  payments:[{id:1,invoiceId:6,amount:1500,date:'2026-09-19'}],
  total:9000,months:3,counters:{invoice:100,invNo:100},today:'2026-12-27'});
mine=out.invoices.filter(i=>i.personId===1);
eq(mine.map(i=>i.amount),[3000,3000,3000]);
eq(out.payments[0].invoiceId,mine[0].id);                            // payment moved, not lost
alloc=allocatePayments(mine,out.payments);
eq(unpaid(mine,alloc).map(i=>i.balance),[1500,3000,3000]);           // paid 1500 still counted

// regenerate more months than existing: fresh ids/numbers from counters
out=regenerateSchedule({person:{id:5,course:'Web Development',startDate:'2026-12-13'},
  invoices:[{id:7,personId:5,number:'WXA-INV-0007',title:'Web Development Fees',amount:15000,due:'2026-12-13'}],
  payments:[],total:15000,months:3,counters:{invoice:50,invNo:50},today:'2026-12-27'});
mine=out.invoices.filter(i=>i.personId===5).sort((a,b)=>a.due.localeCompare(b.due));
eq(mine.map(i=>i.amount),[5000,5000,5000]);
eq(mine.map(i=>i.number),['WXA-INV-0007','WXA-INV-0050','WXA-INV-0051']);
eq([out.counters.invoice,out.counters.invNo],[52,52]);
eq(mine.map(i=>i.title),['Web Development Fees (1/3)','Web Development Fees (2/3)','Web Development Fees (3/3)']);

// regenerate with no invoices yet (Shahzad-type Rs.0 record)
out=regenerateSchedule({person:{id:9,course:'Core Concepts of Computer',startDate:'2026-12-23'},
  invoices:[],payments:[],total:9000,months:6,counters:{invoice:1,invNo:1},today:'2026-12-27'});
eq(out.invoices.map(i=>i.amount),[1500,1500,1500,1500,1500,1500]);
eq(out.invoices[0].due,'2026-12-23');

// --- Delete Invoice: payments preserved via re-pointing ---
let del=deleteInvoiceFromLedger(sagarInv,sagarPay,1);                // delete paid 1st invoice
eq(del.invoices.length,5);
eq(del.payments.length,1); eq(del.payments[0].invoiceId,2);          // moved to next invoice
alloc=allocatePayments(del.invoices,del.payments);
eq(unpaid(del.invoices,alloc).reduce((s,i)=>s+i.balance,0),9500-1583-1500); // total paid unchanged
del=deleteInvoiceFromLedger(sagarInv,sagarPay,6);                    // delete unpaid invoice
eq([del.invoices.length,del.payments.length,del.payments[0].invoiceId],[5,1,1]);
del=deleteInvoiceFromLedger([sagarInv[0]],sagarPay,1);               // only invoice: payments go too
eq([del.invoices.length,del.payments.length],[0,0]);
del=deleteInvoiceFromLedger(sagarInv,sagarPay,12345);                // unknown id: no-op
eq([del.invoices.length,del.payments.length],[6,1]);

// --- Instalment count control: different counts per student ---
// Add Student auto-schedule (regenerateSchedule on a brand-new person, no invoices)
for (const [total,count,expected] of [[10000,2,[5000,5000]],[15000,3,[5000,5000,5000]],[12000,5,[2400,2400,2400,2400,2400]],[9000,6,[1500,1500,1500,1500,1500,1500]],[10000,3,[3333,3333,3334]]]) {
  const o=regenerateSchedule({person:{id:20,course:'Web Development',startDate:'2026-12-27'},invoices:[],payments:[],total,months:count,counters:{invoice:1,invNo:1},today:'2026-12-27'});
  eq(o.invoices.map(i=>i.amount),expected);
  eq(o.invoices.map(i=>i.due),expected.map((_,i)=>addMonthsISO('2026-12-27',i))); // monthly from admission
  eq(instalmentSummary(o.invoices,[]),{total:count,paid:0,remaining:count});
}
// Edit instalment count 6 -> 3, same total, payments preserved
out=regenerateSchedule({person:sagarPerson,invoices:sagarInv,payments:sagarPay,total:9000,months:3,counters:{invoice:100,invNo:100},today:'2026-12-27'});
mine=out.invoices.filter(i=>i.personId===1);
eq(mine.map(i=>i.amount),[3000,3000,3000]);
eq(instalmentSummary(mine,out.payments),{total:3,paid:0,remaining:3}); // 1500 part-paid first -> still remaining
alloc=allocatePayments(mine,out.payments);
eq(unpaid(mine,alloc).reduce((a,i)=>a+i.balance,0),7500);              // paid preserved
// summary: fully paid instalments count, part-paid does not
eq(instalmentSummary(sagarInv,sagarPay),{total:6,paid:0,remaining:6}); // 1500 of 1583 = part
out=regenerateSchedule({person:sagarPerson,invoices:sagarInv,payments:sagarPay,total:9000,months:6,counters:{invoice:100,invNo:100},today:'2026-12-27'});
eq(instalmentSummary(out.invoices.filter(i=>i.personId===1),out.payments),{total:6,paid:1,remaining:5});
eq(instalmentSummary([],[]),{total:0,paid:0,remaining:0});
eq(instalmentSummary(sagarInv,[{invoiceId:1,amount:99999}]),{total:6,paid:6,remaining:0}); // overpay covers all

// --- Edit Instalments panel: total / count / monthly sync ---
eq(instalmentPlan({total:9000,count:6,changed:'total'}),{total:9000,count:6,monthly:1500});
eq(instalmentPlan({total:9000,count:3,changed:'count'}),{total:9000,count:3,monthly:3000});
eq(instalmentPlan({count:5,monthly:2000,changed:'monthly'}),{total:10000,count:5,monthly:2000});
eq(instalmentPlan({count:2,monthly:7500,changed:'monthly'}),{total:15000,count:2,monthly:7500});
eq(instalmentPlan({total:10000,count:3,changed:'total'}),{total:10000,count:3,monthly:3333});
eq(splitInstalments(10000,3),[3333,3333,3334]); // last adjusts, sum exact
eq(instalmentPlan({total:0,count:6,changed:'total'}),{total:0,count:6,monthly:0});

console.log(`billing tests: ${n} passed`);
