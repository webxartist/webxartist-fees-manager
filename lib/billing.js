// Shared billing logic — single source of truth for admin app + student
// portal. Pure functions, unit-tested in tests/billing.test.mjs.
//
// Rules (Zahid, 23 + 26 + 27 Dec 2026) — MONTHLY basis, never daily:
// - First instalment on admission date, then same date every month.
// - Overdue is decided by MONTH only: an instalment due in a PREVIOUS
//   month with balance > 0 (after waterfall) is Previous Pending /
//   Overdue. An instalment due in the CURRENT month is Current Month
//   payable — never overdue, even if its due date has passed within
//   this month. Future month = upcoming. No 'days overdue' anywhere;
//   pending is shown as a count of months.
// - Merged current bill = Previous months pending + Current month =
//   Total payable. When the month changes, last month's current bill
//   automatically becomes previous pending. Underlying instalment
//   records stay untouched for accounting.

export const isValidISODate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

export const todayIST = (now = new Date()) =>
  now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// Add whole months keeping day-of-month, clamped to month end
// (31 Jan + 1 = 28/29 Feb, never 3 Mar). Pure maths, no TZ day-shift.
export const addMonthsISO = (iso, months) => {
  if (!isValidISODate(iso)) return iso || '';
  const [y, m, d] = iso.split('-').map(Number);
  const total = y * 12 + (m - 1) + Number(months || 0);
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  const nd = Math.min(d, lastDay);
  return ny + '-' + String(nm).padStart(2, '0') + '-' + String(nd).padStart(2, '0');
};

const byDueThenId = (a, b) =>
  String(isValidISODate(a.due) ? a.due : '9999-12-31')
    .localeCompare(String(isValidISODate(b.due) ? b.due : '9999-12-31')) || (a.id || 0) - (b.id || 0);

// Waterfall: pool each person's payments, apply oldest instalment first.
// Returns { [invoiceId]: allocatedAmount } clamped 0..invoice amount.
export function allocatePayments(invoices, payments) {
  const map = {};
  const byPerson = new Map();
  (invoices || []).forEach((inv) => {
    if (!byPerson.has(inv.personId)) byPerson.set(inv.personId, []);
    byPerson.get(inv.personId).push(inv);
  });
  byPerson.forEach((invs) => {
    const sorted = [...invs].sort(byDueThenId);
    const ids = new Set(sorted.map((i) => i.id));
    let pool = (payments || [])
      .filter((pay) => ids.has(pay.invoiceId))
      .reduce((s, pay) => s + Math.max(0, Number(pay.amount || 0)), 0);
    sorted.forEach((inv) => {
      const amt = Math.max(0, Number(inv.amount || 0));
      const allocated = Math.max(0, Math.min(amt, pool));
      map[inv.id] = allocated;
      pool -= allocated;
    });
  });
  return map;
}

export const balanceOf = (inv, alloc) =>
  Math.max(0, Number((inv && inv.amount) || 0) - Number((alloc && alloc[inv.id]) || 0));

export const monthOf = (iso) => (isValidISODate(iso) ? iso.slice(0, 7) : '');

// paid | overdue (previous month) | current (this month) | unpaid (future / no valid date)
export function invoiceStatus(inv, balance, today) {
  if (!(Number(balance) > 0)) return 'paid';
  if (!isValidISODate(inv && inv.due) || !isValidISODate(today)) return 'unpaid';
  const dueMonth = monthOf(inv.due);
  const curMonth = monthOf(today);
  if (dueMonth < curMonth) return 'overdue';
  if (dueMonth === curMonth) return 'current';
  return 'unpaid';
}

const distinctMonths = (list) => new Set(list.map((i) => monthOf(i.due)).filter(Boolean)).size;

// unpaid: [{...invoice, balance}] with balance > 0 (any order).
// Monthly merged bill: previous months pending + current month.
export function currentBill(unpaid, today) {
  const list = (unpaid || [])
    .filter((i) => i && Number(i.balance) > 0)
    .sort(byDueThenId);
  const empty = {
    status: 'clear', previousAmount: 0, previousMonths: 0,
    currentAmount: 0, currentMonths: 0, currentDue: '', currentInvoices: [],
    totalPayable: 0, payableMonths: 0, overdueAmount: 0, overdueMonths: 0,
    totalOutstanding: 0, remainingMonths: 0, oldestDue: '',
  };
  if (!list.length) return empty;
  const totalOutstanding = list.reduce((s, i) => s + Number(i.balance), 0);
  const dated = list.filter((i) => isValidISODate(i.due));
  const undated = list.filter((i) => !isValidISODate(i.due));
  const curMonth = monthOf(today);
  const previous = dated.filter((i) => monthOf(i.due) < curMonth);
  const current = dated.filter((i) => monthOf(i.due) === curMonth);
  const future = dated.filter((i) => monthOf(i.due) > curMonth);

  let currentGroup; let prevGroup; let status;
  if (previous.length || current.length) {
    prevGroup = previous;
    currentGroup = current;
    status = previous.length ? 'overdue' : 'current';
  } else if (future.length) {
    const nextMonth = monthOf(future[0].due);
    currentGroup = future.filter((i) => monthOf(i.due) === nextMonth);
    prevGroup = [];
    status = 'upcoming';
  } else {
    currentGroup = undated;
    prevGroup = [];
    status = 'unpaid';
  }
  const previousAmount = prevGroup.reduce((s, i) => s + Number(i.balance), 0);
  const currentAmount = currentGroup.reduce((s, i) => s + Number(i.balance), 0);
  return {
    status,
    previousAmount,
    previousMonths: distinctMonths(prevGroup),
    currentAmount,
    currentMonths: distinctMonths(currentGroup) || (currentGroup.length ? 1 : 0),
    currentDue: currentGroup.length && isValidISODate(currentGroup[0].due) ? currentGroup[0].due : '',
    currentInvoices: currentGroup,
    totalPayable: previousAmount + currentAmount,
    payableMonths: distinctMonths([...prevGroup, ...currentGroup]) || (prevGroup.length + currentGroup.length ? 1 : 0),
    overdueAmount: previousAmount,
    overdueMonths: distinctMonths(prevGroup),
    totalOutstanding,
    remainingMonths: distinctMonths(dated) + (undated.length ? 1 : 0),
    oldestDue: dated.length ? dated[0].due : '',
  };
}
