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

// --- Edit / Delete Invoice + Correct Total Fees --------------------------

// Split a total into monthly instalments: round monthly amount, last
// instalment adjusts so the sum is EXACTLY the total.
// 9000/6 -> 1500x6. 10000/3 -> 3333,3333,3334. 9500/6 -> 1583x5,1585.
export function splitInstalments(total, months) {
  const t = Math.round(Number(total) || 0);
  const m = Math.min(60, Math.max(1, Math.round(Number(months) || 1)));
  if (t <= 0) return Array.from({ length: m }, () => 0);
  if (m === 1) return [t];
  let monthly = Math.round(t / m);
  // Keep every instalment positive and the last one positive too.
  if (monthly < 1) monthly = 1;
  if (monthly * (m - 1) >= t) monthly = Math.max(1, Math.floor(t / m));
  const list = Array.from({ length: m - 1 }, () => monthly);
  list.push(t - monthly * (m - 1));
  return list;
}

const baseTitle = (title) =>
  String(title || '').replace(/(\s*\(\d+\s*\/\s*\d+\))+\s*$/, '').trim();

// Correct Total Fees: regenerate ONE person's instalment schedule evenly
// over `months`, first instalment on admission/start date, then monthly
// same date. Existing invoice ids/numbers are reused (extra instalments
// get fresh ids/numbers from counters, surplus ones are removed).
// Payments are PRESERVED: any payment pointing at a removed invoice is
// re-pointed at the first remaining invoice, and the waterfall pool then
// reallocates the same total paid across the new schedule.
// Returns { invoices, payments, counters } — full replacement arrays.
export function regenerateSchedule({ person, invoices, payments, total, months, counters, today }) {
  const allInv = Array.isArray(invoices) ? invoices : [];
  const allPay = Array.isArray(payments) ? payments : [];
  const m = Math.min(60, Math.max(1, Math.round(Number(months) || 1)));
  const amounts = splitInstalments(total, m);
  const mine = allInv.filter((i) => i.personId === person.id).sort(byDueThenId);
  const others = allInv.filter((i) => i.personId !== person.id);
  const start = isValidISODate(person.startDate) ? person.startDate
    : (mine.length && isValidISODate(mine[0].due) ? mine[0].due : (isValidISODate(today) ? today : todayIST()));
  const base = baseTitle(mine.length ? mine[0].title : '')
    || ((person.course || 'Course') + ' Fees');
  const nextCounters = { ...(counters || {}) };
  let nextInvId = Math.max(Number(nextCounters.invoice) || 1,
    allInv.reduce((mx, i) => Math.max(mx, Number(i.id) || 0), 0) + 1);
  let nextInvNo = Math.max(Number(nextCounters.invNo) || 1, 1);
  const fresh = amounts.map((amount, i) => {
    const old = mine[i];
    const title = m > 1 ? `${base} (${i + 1}/${m})` : base;
    if (old) return { ...old, title, amount, due: addMonthsISO(start, i) };
    const inv = {
      id: nextInvId++, personId: person.id,
      number: 'WXA-INV-' + String(nextInvNo++).padStart(4, '0'),
      title, amount, issued: isValidISODate(today) ? today : todayIST(),
      due: addMonthsISO(start, i),
    };
    return inv;
  });
  nextCounters.invoice = nextInvId;
  nextCounters.invNo = nextInvNo;
  const keptIds = new Set(fresh.map((i) => i.id));
  const removedIds = new Set(mine.filter((i) => !keptIds.has(i.id)).map((i) => i.id));
  const firstId = fresh.length ? fresh[0].id : null;
  const nextPayments = allPay
    .filter((pay) => !(removedIds.has(pay.invoiceId) && firstId == null))
    .map((pay) => (removedIds.has(pay.invoiceId) ? { ...pay, invoiceId: firstId } : pay));
  return { invoices: [...others, ...fresh], payments: nextPayments, counters: nextCounters };
}

// Delete ONE invoice. Payments recorded against it are preserved by
// re-pointing them at the person's earliest remaining invoice (waterfall
// pool keeps total paid unchanged). If it was the person's only invoice,
// its payments are removed with it (nothing left to allocate against).
export function deleteInvoiceFromLedger(invoices, payments, invId) {
  const allInv = Array.isArray(invoices) ? invoices : [];
  const allPay = Array.isArray(payments) ? payments : [];
  const target = allInv.find((i) => i.id === invId);
  if (!target) return { invoices: allInv, payments: allPay };
  const remaining = allInv.filter((i) => i.id !== invId);
  const fallback = remaining.filter((i) => i.personId === target.personId).sort(byDueThenId)[0];
  const nextPayments = fallback
    ? allPay.map((pay) => (pay.invoiceId === invId ? { ...pay, invoiceId: fallback.id } : pay))
    : allPay.filter((pay) => pay.invoiceId !== invId);
  return { invoices: remaining, payments: nextPayments };
}

// Instalment count summary for one person: how many instalments total,
// how many are fully paid (balance 0 after waterfall), how many remain.
// A part-paid instalment counts as remaining, not paid.
export function instalmentSummary(invoices, payments) {
  const list = Array.isArray(invoices) ? invoices : [];
  const alloc = allocatePayments(list, payments);
  const paid = list.filter((i) => balanceOf(i, alloc) <= 0).length;
  return { total: list.length, paid, remaining: list.length - paid };
}

// Edit Instalments panel sync: total <-> number of instalments <-> monthly
// amount. Changing monthly sets total = monthly x count; changing total or
// count sets monthly = round(total / count) (last instalment adjusts in
// splitInstalments so the schedule sum stays exactly the total).
export function instalmentPlan({ total, count, monthly, changed }) {
  const m = Math.min(60, Math.max(1, Math.round(Number(count) || 1)));
  if (changed === 'monthly') {
    const mo = Math.max(0, Math.round(Number(monthly) || 0));
    return { total: mo * m, count: m, monthly: mo };
  }
  const t = Math.max(0, Math.round(Number(total) || 0));
  return { total: t, count: m, monthly: t > 0 ? Math.round(t / m) : 0 };
}
