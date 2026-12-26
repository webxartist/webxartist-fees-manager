// Shared billing logic — single source of truth for admin app + student
// portal. Pure functions, unit-tested in tests/billing.test.mjs.
//
// Rules (Zahid, 23 + 26 Dec 2026):
// - First instalment on admission date, then same date every month.
// - Overdue ONLY when due date < today (IST) and balance > 0 after
//   waterfall allocation. Due today is "due today", never overdue.
//   Future instalments and fully/partly covered instalments are never
//   overdue. Invalid/missing due dates are never overdue.
// - New month: previous pending bill ADDS into the current bill.
//   Current bill = latest instalment group already due (or next upcoming
//   if none due yet); previous pending = unpaid instalments due before
//   it. Total payable now = previous pending + current month amount.
//   Underlying instalment records stay untouched for accounting.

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

// paid | overdue | due-today | unpaid (upcoming / no valid date)
export function invoiceStatus(inv, balance, today) {
  if (!(Number(balance) > 0)) return 'paid';
  if (!isValidISODate(inv && inv.due) || !isValidISODate(today)) return 'unpaid';
  if (inv.due < today) return 'overdue';
  if (inv.due === today) return 'due-today';
  return 'unpaid';
}

// unpaid: [{...invoice, balance}] with balance > 0 (any order).
// Returns merged current bill presentation.
export function currentBill(unpaid, today) {
  const list = (unpaid || [])
    .filter((i) => i && Number(i.balance) > 0)
    .sort(byDueThenId);
  const empty = {
    status: 'clear', previousAmount: 0, previousMonths: 0,
    currentAmount: 0, currentMonths: 0, currentDue: '', currentInvoices: [],
    totalPayable: 0, payableMonths: 0, overdueAmount: 0, overdueMonths: 0,
    dueTodayAmount: 0, totalOutstanding: 0, remainingMonths: 0, oldestDue: '',
  };
  if (!list.length) return empty;
  const totalOutstanding = list.reduce((s, i) => s + Number(i.balance), 0);
  const dated = list.filter((i) => isValidISODate(i.due));
  const undated = list.filter((i) => !isValidISODate(i.due));
  const overdue = dated.filter((i) => i.due < today);
  const dueToday = dated.filter((i) => i.due === today);
  const dueNow = dated.filter((i) => i.due <= today);

  let currentGroup; let previous; let status;
  if (dueNow.length) {
    const currentDue = dueNow[dueNow.length - 1].due;
    currentGroup = dueNow.filter((i) => i.due === currentDue);
    previous = dueNow.filter((i) => i.due < currentDue);
    status = overdue.length ? 'overdue' : 'due-today';
  } else if (dated.length) {
    const currentDue = dated[0].due;
    currentGroup = dated.filter((i) => i.due === currentDue);
    previous = [];
    status = 'upcoming';
  } else {
    currentGroup = undated;
    previous = [];
    status = 'unpaid';
  }
  const previousAmount = previous.reduce((s, i) => s + Number(i.balance), 0);
  const currentAmount = currentGroup.reduce((s, i) => s + Number(i.balance), 0);
  return {
    status,
    previousAmount,
    previousMonths: previous.length,
    currentAmount,
    currentMonths: currentGroup.length,
    currentDue: currentGroup.length && isValidISODate(currentGroup[0].due) ? currentGroup[0].due : '',
    currentInvoices: currentGroup,
    totalPayable: previousAmount + currentAmount,
    payableMonths: previous.length + currentGroup.length,
    overdueAmount: overdue.reduce((s, i) => s + Number(i.balance), 0),
    overdueMonths: overdue.length,
    dueTodayAmount: dueToday.reduce((s, i) => s + Number(i.balance), 0),
    totalOutstanding,
    remainingMonths: list.length,
    oldestDue: dated.length ? dated[0].due : '',
  };
}
