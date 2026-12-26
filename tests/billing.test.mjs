import assert from 'node:assert';
import { addMonthsISO, allocatePayments, balanceOf, currentBill, invoiceStatus, isValidISODate } from '../lib/billing.js';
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

console.log(`billing tests: ${n} passed`);
