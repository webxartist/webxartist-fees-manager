'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SEED } from '../lib/seed';
import { normalizeAadhar, isValidAadhar, formatAadhar, maskAadhar, hasAadhar, aadharBadge, missingAadharCount } from '../lib/aadhar';
import { coursesOf, normalizeCourse } from '../lib/courses';
import { servicesOf, normalizeService } from '../lib/services';
import { trackingProgress, toggleTopic, addCustomTopic, courseForStudent } from '../lib/tracking';
import { normalizeCertificate, certificateBody, shortCourseDuration, qrMatrix } from '../lib/certificate';
import CourseCard from './course-card';
import { ADS_SOURCES, ADS_STATUSES, adsCounts, adsLeadsOf, adsWaLink, mergeImportedAdsLeads, parseCsv, adsLeadToEnquiry, adsLeadToStudent, adsLeadToAgencyLead, adsLeadToClient, isOpenAdsLead, normSource } from '../lib/ads-leads';
import { LEAD_STATUSES, LEAD_CATEGORIES, LEAD_SERVICES, leadWaLink, leadFollowUpsDue, mergeImportedLeads, leadToClient, isOpenLead } from '../lib/leads';
import { allocatePayments, balanceOf as balanceOfAlloc, currentBill, invoiceStatus, isValidISODate, addMonthsISO, splitInstalments, regenerateSchedule, deleteInvoiceFromLedger, instalmentSummary, instalmentPlan } from '../lib/billing';

const BUSINESS = {
  name: 'WebXArtist Institute & Agency',
  address: 'Shop No. 1, Uzair Heights, B Wing, Shibli Nagar, Shil Road, Mumbra - 400612',
  phone: '+91 81694 13149',
  website: 'www.webxartist.com',
};


const upiPayLink = (upiId, amount) => upiId
  ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('WebXArtist')}${amount > 0 ? '&am=' + Number(amount).toFixed(2) : ''}&cu=INR`
  : '';
const copyText = async (text) => {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) {}
    document.body.removeChild(ta);
    return ok;
  }
};
const inr = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-IN');
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '-');
const todayISO = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const DEFAULT_CATEGORIES = ['Web Development', '360 Digital Marketing', 'Core Concepts of Computer', 'Graphic Designing'];
const DEFAULT_CLIENT_CATEGORIES = ['Web Development', '360 Digital Marketing', 'Graphic Designing', 'Social Media Creatives'];
const inferClientCategory = (person) => {
  if (!person || person.kind !== 'client') return '';
  if (person.category) return person.category;
  const course = (person.course || '').toLowerCase();
  if (/social media|creatives|reels|posts/.test(course)) return 'Social Media Creatives';
  if (/graphic|photoshop|illustrator|designing|logo|banner/.test(course)) return 'Graphic Designing';
  if (/digital marketing|seo|meta ads|google ads|ads/.test(course)) return '360 Digital Marketing';
  if (/web|website|development/.test(course)) return 'Web Development';
  return person.course || 'Web Development';
};
const billingType = (person) => (person && person.billingType === 'Monthly' ? 'Monthly' : 'One-Time');
const clientCategoriesOf = (data) => {
  const seen = new Set(); const out = [];
  const add = (name) => { const n = String(name || '').trim(); if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); out.push(n); } };
  DEFAULT_CLIENT_CATEGORIES.forEach(add);
  (Array.isArray(data.clientCategories) ? data.clientCategories : []).forEach(add);
  (data.people || []).filter((x) => x.kind === 'client').forEach((x) => add(inferClientCategory(x)));
  return out;
};
const inferCategory = (person) => {
  if (!person || person.kind === 'client') return '';
  if (person.category) return person.category;
  const course = (person.course || '').toLowerCase();
  if (/full stack|mern|front.?end|back.?end|web development|website/.test(course)) return 'Web Development';
  if (/digital marketing|seo|meta ads|google ads|social media/.test(course)) return '360 Digital Marketing';
  if (/core concepts|computer fundamentals|ccc|computer basics/.test(course)) return 'Core Concepts of Computer';
  if (/graphic|photoshop|illustrator|coreldraw|designing/.test(course)) return 'Graphic Designing';
  return person.course || 'Web Development';
};
const studentStatus = (person) => (person && person.status === 'Completed' ? 'Completed' : 'Active');
const durationMonths = (person) => {
  const n = Math.round(Number(person && person.durationMonths));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const durationLabel = (person) => {
  const n = durationMonths(person);
  return n ? `Duration: ${n} ${n === 1 ? 'month' : 'months'}` : '';
};
const instalmentLabel = (st) => st && st.instalments
  ? `Instalments: ${st.instalments.total} total · ${st.instalments.paid} paid · ${st.instalments.remaining} remaining` : '';
const courseProgressLabel = (prog) => prog && prog.total > 0
  ? `Course progress: ${prog.pct}% · ${prog.completed}/${prog.total} topics completed` : '';
const categoriesOf = (data) => {
  const seen = new Set(); const out = [];
  const add = (name) => { const n = String(name || '').trim(); if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); out.push(n); } };
  DEFAULT_CATEGORIES.forEach(add);
  (Array.isArray(data.categories) ? data.categories : []).forEach(add);
  (data.people || []).filter((x) => x.kind !== 'client').forEach((x) => add(inferCategory(x)));
  return out;
};

export default function Home() {
  const [data, setData] = useState(SEED);
  const [tab, setTab] = useState('dashboard');
  const [section, setSection] = useState(null); // null = chooser, 'institute' | 'agency'
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [doc, setDoc] = useState(null);
  const [profileId, setProfileId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedClientCategory, setSelectedClientCategory] = useState(null);
  const [certPreset, setCertPreset] = useState(null);
  // In-app confirmation modal (replaces window.confirm, which browser
  // automation auto-cancels). askConfirm(message, action) shows the same
  // wording with Delete / Cancel buttons; action runs only on Delete.
  const [confirmBox, setConfirmBox] = useState(null);
  const askConfirm = (message, action) => setConfirmBox({ message, action });

  const [mode, setMode] = useState('sample');
  const [authed, setAuthed] = useState(null); // null = checking, false = login screen, true = app
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const loaded = useRef(false);
  const knownEnquiryIds = useRef([]);
  const knownAdsLeadIds = useRef([]);
  const loadState = () => fetch('/api/state').then((r) => {
    if (r.status === 401) { setAuthed(false); return null; }
    return r.json();
  }).then((j) => {
    if (j && j.data) {
      const d = j.data;
      const arr = (v) => (Array.isArray(v) ? v : []);
      knownEnquiryIds.current = arr(d.enquiries).map((e) => e.id);
      knownAdsLeadIds.current = arr(d.adsLeads).map((e) => e.id);
      setData({ ...d, people: arr(d.people), invoices: arr(d.invoices), payments: arr(d.payments),
        enquiries: arr(d.enquiries), expenses: arr(d.expenses), attendance: arr(d.attendance),
        certificates: arr(d.certificates), courses: arr(d.courses), services: arr(d.services), projects: arr(d.projects), quotations: arr(d.quotations), reports: arr(d.reports), leads: arr(d.leads), adsLeads: arr(d.adsLeads),
        settings: { upiId: '', googleReviewLink: '', terms: '', ...(d.settings || {}) },
        counters: { person: 1, invoice: 1, payment: 1, invNo: 1, rctNo: 1, certNo: 1, qtNo: 1, ...(d.counters || {}) } });
      setMode(j.mode || 'sample'); setAuthed(true);
    } else if (j) { setAuthed(false); }
    loaded.current = true;
  }).catch(() => { loaded.current = true; setAuthed(false); setLoginError('Could not load data. Please check internet and login again.'); });
  useEffect(() => { loadState(); }, []);
  const doLogin = async (e) => {
    e.preventDefault();
    setLoginBusy(true); setLoginError('');
    try {
      const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(loginForm) });
      if (!r.ok) { setLoginError('Wrong username or password.'); setLoginBusy(false); return; }
      setLoginForm({ username: '', password: '' });
      loaded.current = false;
      await loadState();
    } catch (err) { setLoginError('Login failed. Please try again.'); }
    setLoginBusy(false);
  };
  const doLogout = async () => {
    try { await fetch('/api/logout', { method: 'POST' }); } catch (e) {}
    loaded.current = false;
    setSection(null); setTab('dashboard'); setProfileId(null); setDoc(null);
    setAuthed(false);
  };
  useEffect(() => {
    if (!loaded.current || !authed) return;
    try { localStorage.setItem('webxartist-fees-v1', JSON.stringify(data)); } catch (e) {}
    const t = setTimeout(() => {
      fetch('/api/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, knownEnquiryIds: knownEnquiryIds.current, knownAdsLeadIds: knownAdsLeadIds.current }) })
        .then((r) => { if (r.ok) { knownEnquiryIds.current = (Array.isArray(data.enquiries) ? data.enquiries : []).map((e) => e.id); knownAdsLeadIds.current = (Array.isArray(data.adsLeads) ? data.adsLeads : []).map((e) => e.id); } })
        .catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [data]);

  const person = (id) => data.people.find((p) => p.id === id) || {};
  // Payment allocation waterfall (single source of truth for ALL balances):
  // a person's payments are pooled and applied to their invoices oldest
  // first (due date, then id). Excess paid on an early instalment
  // automatically covers the next instalments, so no invoice balance is
  // ever negative and dashboard / category / profile / Collect Now /
  // invoice list / WhatsApp / CSV all show the same net numbers.
  // paidOf(invId) = amount allocated to that invoice (0..invoice amount).
  const allocByInvoice = allocatePayments(data.invoices, data.payments);
  const paidOf = (invId) => allocByInvoice[invId] || 0;
  const balanceOfInv = (inv) => balanceOfAlloc(inv, allocByInvoice);
  // Monthly basis: overdue = due in a previous month + balance > 0 (lib/billing).
  const statusOf = (inv) => invoiceStatus(inv, balanceOfInv(inv), todayISO());
  const billOf = (pid) => currentBill(
    data.invoices.filter((i) => i.personId === pid)
      .map((i) => ({ ...i, balance: balanceOfInv(i) })), todayISO());

  const personStats = (pid) => {
    const invs = data.invoices.filter((i) => i.personId === pid).sort((a, b) => String(isValidISODate(a.due) ? a.due : '9999-12-31').localeCompare(String(isValidISODate(b.due) ? b.due : '9999-12-31')) || a.id - b.id);
    const total = invs.reduce((s, i) => s + Number(i.amount || 0), 0);
    const payments = data.payments.filter((pay) => invs.some((i) => i.id === pay.invoiceId)).sort((a, b) => b.id - a.id);
    const paid = payments.reduce((s, pay) => s + Number(pay.amount || 0), 0);
    const remaining = Math.max(0, total - paid);
    const credit = Math.max(0, paid - total);
    const next = invs.find((i) => balanceOfInv(i) > 0) || null;
    return { invs, total, paid, remaining, credit, advance: credit, next, nextBalance: next ? balanceOfInv(next) : 0, bill: billOf(pid), payments, instalments: instalmentSummary(invs, payments), pct: total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0 };
  };
  const trackingOf = (p) => (p && p.kind !== 'client' ? trackingProgress(p, coursesOf(data)) : null);
  const toggleStudentTopic = (pid, topic) => setData((d) => ({ ...d, people: d.people.map((x) => x.id === pid ? { ...x, ...toggleTopic(x, topic) } : x) }));
  const addStudentTopic = (pid, topic) => setData((d) => ({ ...d, people: d.people.map((x) => x.id === pid ? { ...x, ...addCustomTopic(x, coursesOf(d), topic) } : x) }));
  const openProfile = (pid) => { setProfileId(pid); setDoc(null); setMenuOpen(false); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); };

  const stats = useMemo(() => {
    let instDue = 0, agencyDue = 0, collected = 0;
    const overduePeople = new Set();
    const month = todayISO().slice(0, 7);
    data.invoices.forEach((inv) => {
      const bal = balanceOfInv(inv);
      if (bal > 0) {
        if (person(inv.personId).kind === 'client') agencyDue += bal; else instDue += bal;
        if (isValidISODate(inv.due) && inv.due.slice(0,7) < month) overduePeople.add(inv.personId);
      }
    });
    let instCollected = 0, agencyCollected = 0;
    const invPerson = {};
    data.invoices.forEach((inv) => { invPerson[inv.id] = inv.personId; });
    data.payments.forEach((p) => {
      if (p.date && p.date.slice(0, 7) === month && p.date <= todayISO()) {
        collected += Number(p.amount || 0);
        if (person(invPerson[p.invoiceId]).kind === 'client') agencyCollected += Number(p.amount || 0); else instCollected += Number(p.amount || 0);
      }
    });
    const monthExpenses = (Array.isArray(data.expenses) ? data.expenses : []).filter((e) => e.date && e.date.slice(0, 7) === month);
    const sumExp = (cats) => monthExpenses.filter((e) => cats.includes(e.category)).reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const expenses = monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const instExpenses = sumExp(['Institute', 'Other']);
    const agencyExpenses = sumExp(['Agency', 'Other']);
    const overdueInst = [...overduePeople].filter((id) => person(id).kind !== 'client').length;
    const overdueAgency = [...overduePeople].filter((id) => person(id).kind === 'client').length;
    return { instDue, agencyDue, total: instDue + agencyDue, collected, instCollected, agencyCollected, expenses, instExpenses, agencyExpenses, net: collected - expenses, instNet: instCollected - instExpenses, agencyNet: agencyCollected - agencyExpenses, overdue: overduePeople.size, overdueInst, overdueAgency };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Collect Now: ONE row per person. Old unpaid months never get their own
  // row/reminder — they merge into that person's single current row, which
  // shows how many months are pending, the pending amount and the total
  // outstanding. Sorted by each person's oldest unpaid due date.
  const collectNow = (() => {
    const ids = [...new Set(data.invoices.filter((inv) => balanceOfInv(inv) > 0).map((inv) => inv.personId))];
    return ids.map((personId) => {
      const unpaid = data.invoices.filter((inv) => inv.personId === personId && balanceOfInv(inv) > 0)
        .sort((a, b) => String(isValidISODate(a.due) ? a.due : '9999-12-31').localeCompare(String(isValidISODate(b.due) ? b.due : '9999-12-31')) || a.id - b.id);
      const bill = billOf(personId);
      const dueNow = bill.status === 'overdue' || bill.status === 'current';
      return {
        personId, bill, oldest: unpaid[0],
        pendingMonths: dueNow ? bill.payableMonths : 0,
        pendingAmount: dueNow ? bill.totalPayable : 0,
        nextAmount: bill.currentAmount,
        totalOutstanding: bill.totalOutstanding,
        remainingMonths: bill.remainingMonths,
      };
    }).sort((a, b) => String(a.bill.oldestDue || a.bill.currentDue || '9999-12-31').localeCompare(String(b.bill.oldestDue || b.bill.currentDue || '9999-12-31')));
  })();

  function waLink(inv) {
    const p = person(inv.personId);
    const st = personStats(inv.personId);
    const totalRemaining = Math.max(0, st.remaining);
    const unpaid = st.invs.filter((i) => balanceOfInv(i) > 0);
    const isClient = p.kind === 'client';
    const monthlyBilling = !isClient || billingType(p) === 'Monthly';
    const bill = st.bill;
    const next = unpaid[0] || inv;

    // Remaining months: number of unpaid instalments if the fees were split
    // into instalments, otherwise estimate from the admission/start date
    // assuming the student's course duration (6 months if not set),
    // counted from the next due date to course end.
    let months = 1;
    if (unpaid.length > 1) {
      months = bill.remainingMonths || unpaid.length;
    } else if (p.startDate && next.due) {
      const start = new Date(p.startDate + 'T00:00:00');
      const end = new Date(start);
      end.setMonth(end.getMonth() + (durationMonths(p) || 6));
      const due = new Date(next.due + 'T00:00:00');
      months = Math.max(1, Math.round((end - due) / (30.44 * 24 * 60 * 60 * 1000)));
    }
    // Monthly amount: the usual instalment amount when fees are split into
    // instalments (so a part-paid instalment does not skew it), otherwise
    // the remaining total divided by the remaining months.
    let monthlyAmount = Math.round(totalRemaining / months);
    if (st.invs.length > 1) {
      const counts = {};
      st.invs.forEach((i) => { counts[i.amount] = (counts[i.amount] || 0) + 1; });
      monthlyAmount = Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]);
    }

    const lines = [
      `Hello ${p.name},`,
      'This is WebXArtist Institute & Agency.',
    ];
    if (p.startDate) lines.push(`${isClient ? 'Start Date' : 'Admission Date'}: ${fmtDate(p.startDate)}`);
    lines.push(`${isClient ? 'Service' : 'Course'}: ${p.course || inv.title}`);
    if (!isClient && durationMonths(p)) lines.push(`Course Duration: ${durationMonths(p)} ${durationMonths(p) === 1 ? 'month' : 'months'}`);
    if (isClient) lines.push(`Billing: ${billingType(p)}`);
    // Merged current bill: previous pending + current month = total
    // payable now. Future instalments stay in Total Outstanding only.
    if (bill.previousAmount > 0) {
      lines.push(`Previous Pending: ${inr(bill.previousAmount)} (${bill.previousMonths} ${bill.previousMonths === 1 ? 'month' : 'months'})`);
      lines.push(`Current Month: ${inr(bill.currentAmount)}`);
      lines.push(`Total Payable Now: ${inr(bill.totalPayable)}`);
    } else if (bill.status === 'overdue' || bill.status === 'current') {
      lines.push(`${bill.status === 'current' ? 'Current Month' : 'Payment Pending'}: ${inr(bill.totalPayable)}`);
    } else {
      lines.push(`Due Amount: ${inr(bill.currentAmount || balanceOfInv(next))}`);
    }
    lines.push(`Total Outstanding: ${inr(totalRemaining)}`);
    if (monthlyBilling) {
      lines.push(`Monthly Amount: ${inr(monthlyAmount)}`);
      lines.push(`Remaining: ${months} ${months === 1 ? 'month' : 'months'}`);
    }
    if (bill.currentDue) lines.push(`Due Date: ${fmtDate(bill.currentDue)}`);
    if (data.settings.upiId) {
      lines.push(`Pay via UPI: ${data.settings.upiId}`);
      lines.push(`UPI Payment Link: ${upiPayLink(data.settings.upiId, bill.totalPayable > 0 ? bill.totalPayable : balanceOfInv(next))}`);
    }
    lines.push(bill.status === 'overdue' ? 'Please clear the pending payment at the earliest. Thank you!' : 'Please pay this month. Thank you!');
    const msg = lines.join('\n');
    const num = (p.phone || '').replace(/\D/g, '');
    return `https://wa.me/${num ? (num.length === 10 ? '91' + num : num) : ''}?text=${encodeURIComponent(msg)}`;
  }

  function askForReview(p) {
    const link = (data.settings && data.settings.googleReviewLink || '').trim();
    if (!link) {
      window.alert('Google Review Link is not added yet. Please add it in Settings first, then use Ask for Review.');
      setProfileId(null); setTab('settings');
      return;
    }
    const num = (p.phone || '').replace(/\D/g, '');
    const msg = p.kind === 'client'
      ? `Hello ${p.name},\nThank you for choosing WebXArtist. We hope you are happy with our work.\nPlease take a minute to share your experience with a Google review:\n${link}\nYour review helps us grow. Thank you!`
      : `Hello ${p.name},\nThank you for learning with WebXArtist Institute. We hope you had a great experience.\nPlease take a minute to share your experience with a Google review:\n${link}\nYour review helps other students find us. Thank you!`;
    window.open(`https://wa.me/${num ? (num.length === 10 ? '91' + num : num) : ''}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  function exportCSV() {
    const rows = [['Invoice', 'Name', 'Type', 'Category', 'Student Status', 'Course Duration (months)', 'Aadhar Number', 'Title', 'Amount', 'Paid (allocated)', 'Balance', 'Advance/Credit', 'Due Date', 'Status']];
    const creditShown = new Set();
    data.invoices.filter((inv) => !section || (section === 'agency') === (person(inv.personId).kind === 'client')).forEach((inv) => {
      const p = person(inv.personId);
      const credit = creditShown.has(inv.personId) ? 0 : personStats(inv.personId).credit;
      creditShown.add(inv.personId);
      rows.push([inv.number, p.name || '', p.kind || '', p.kind === 'client' ? inferClientCategory(p) + ' / ' + billingType(p) : inferCategory(p), studentStatus(p), p.kind === 'client' ? '' : (durationMonths(p) || ''), p.kind === 'client' ? '' : (hasAadhar(p) ? formatAadhar(p.aadharNumber) : ''), inv.title, inv.amount, paidOf(inv.id), balanceOfInv(inv), credit, inv.due, statusOf(inv)]);
    });
    data.people.filter((x) => x.kind !== 'client' && !data.invoices.some((inv) => inv.personId === x.id) && (!section || section !== 'agency')).forEach((x) => {
      rows.push(['', x.name || '', x.kind || 'student', inferCategory(x), studentStatus(x), durationMonths(x) || '', hasAadhar(x) ? formatAadhar(x.aadharNumber) : '', 'No invoice yet', 0, 0, 0, 0, '', '']);
    });
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'webxartist-' + (section || 'fees') + '-export.csv';
    a.click();
  }

  const isAgency = section === 'agency';
  const sectionKind = isAgency ? 'client' : 'student';
  const TAB_ICONS = { dashboard: '▦', students: '👥', clients: '💼', enquiries: '✉️', projects: '🗂️', quotations: '🧾', reports: '📊', leads: '🎯', adsLeads: '📣', expenses: '💸', attendance: '✅', certificates: '🎓', courses: '📚', services: '🚀', invoices: '📄', payments: '💳', settings: '⚙️' };
  const tabs = !section ? [] : isAgency
    ? [['dashboard', 'Dashboard'], ['adsLeads', 'Ads Leads'], ['leads', 'Leads'], ['clients', 'Clients'], ['services', 'Services'], ['projects', 'Projects'], ['quotations', 'Quotations'], ['reports', 'Reports'], ['expenses', 'Expenses'], ['invoices', 'Invoices'], ['payments', 'Payments'], ['settings', 'Settings']]
    : [['dashboard', 'Dashboard'], ['students', 'Students'], ['enquiries', 'Enquiries'], ['adsLeads', 'Ads Leads'], ['courses', 'Courses'], ['expenses', 'Expenses'], ['attendance', 'Attendance'], ['certificates', 'Certificates'], ['invoices', 'Invoices'], ['payments', 'Payments'], ['settings', 'Settings']];
  // iOS bottom tab bar (mobile): Dashboard, Students/Clients,
  // Enquiries/Projects, More. Everything else lives in the More sheet;
  // desktop sidebar shows all tabs.
  const primaryTabs = tabs.slice(0, 3);
  const moreTabs = tabs.slice(3);
  const goTab = (k) => { setTab(k); setMenuOpen(false); setDoc(null); setProfileId(null); setSelectedCategory(null); setSelectedClientCategory(null); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); };
  const inSection = (pid) => (person(pid).kind === 'client') === isAgency;
  const sectionCollectNow = collectNow.filter((row) => inSection(row.personId));
  const sectionInvoices = data.invoices.filter((inv) => inSection(inv.personId));
  const sectionPayments = data.payments.filter((pay) => { const inv = data.invoices.find((i) => i.id === pay.invoiceId); return inv && inSection(inv.personId); });
  // Delete ONE payment/receipt (e.g. duplicate or wrong entry). Only that
  // payment is removed; all totals/balances recalc automatically because
  // payments are pooled per person and applied waterfall-style to invoices.
  const deletePayment = (pay, name) => {
    askConfirm(`Delete payment of ${name}?\n\nReceipt: ${pay.receipt}\nAmount: ${inr(pay.amount)}\nDate: ${fmtDate(pay.date)}\n\nOnly this payment will be removed. Balance will update automatically.`,
      () => setData((d) => ({ ...d, payments: d.payments.filter((x) => x.id !== pay.id) })));
  };
  // Delete ONE invoice (wrong/duplicate bill). Payments recorded against
  // it are preserved: they move to the person's earliest remaining invoice
  // and the waterfall pool keeps total paid unchanged. Only if it is the
  // person's only invoice do its payments go with it (warned in confirm).
  const deleteInvoice = (inv) => {
    const name = person(inv.personId).name || '';
    const noun = person(inv.personId).kind === 'client' ? 'invoice' : 'instalment';
    const pays = data.payments.filter((x) => x.invoiceId === inv.id);
    const paidAmt = pays.reduce((sum, x) => sum + Number(x.amount || 0), 0);
    const hasOther = data.invoices.some((i) => i.personId === inv.personId && i.id !== inv.id);
    const payNote = !pays.length ? ''
      : hasOther ? `\n\n${pays.length} payment(s) of ${inr(paidAmt)} recorded against it will move to the next invoice — total paid will not change.`
      : `\n\nWARNING: ${pays.length} payment(s) of ${inr(paidAmt)} recorded against it will also be deleted, as this is the only invoice.`;
    askConfirm(`Delete ${noun} of ${name}?\n\nInvoice: ${inv.number}\nTitle: ${inv.title}\nAmount: ${inr(inv.amount)}\nDue Date: ${fmtDate(inv.due)}${payNote}\n\nBalance will update automatically.`,
      () => setData((d) => ({ ...d, ...deleteInvoiceFromLedger(d.invoices, d.payments, inv.id) })));
  };
  const openSection = (sec) => { setSection(sec); setTab('dashboard'); setMenuOpen(false); setDoc(null); setProfileId(null); setSelectedCategory(null); setSelectedClientCategory(null); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); };
  const goHome = () => { setSection(null); setTab('dashboard'); setMenuOpen(false); setDoc(null); setProfileId(null); setSelectedCategory(null); setSelectedClientCategory(null); };
  const studentsCount = data.people.filter((x) => x.kind !== 'client').length;
  const clientsCount = data.people.filter((x) => x.kind === 'client').length;
  const monthlyClients = data.people.filter((x) => x.kind === 'client' && billingType(x) === 'Monthly').length;

  if (authed === null) {
    return (
      <main className="wrap" style={{ maxWidth: 420, margin: '12vh auto', textAlign: 'center' }}>
        <img src="/logo.jpg" alt="WebXArtist logo" style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover' }} />
        <h1 style={{ marginTop: 16 }}>WebXArtist</h1>
        <p>Fees &amp; Invoice Manager</p>
        <p>Loading...</p>
      </main>
    );
  }
  if (!authed) {
    return (
      <main className="wrap" style={{ maxWidth: 420, margin: '8vh auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img src="/logo.jpg" alt="WebXArtist logo" style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover' }} />
          <h1 style={{ marginTop: 12 }}>WebXArtist</h1>
          <p>Fees &amp; Invoice Manager</p>
          <p style={{ color: '#64748b', fontSize: 14 }}>{BUSINESS.address}</p>
        </div>
        <form onSubmit={doLogin} className="card" style={{ display: 'grid', gap: 14 }}>
          <label>Username
            <input value={loginForm.username} onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })} autoComplete="username" required style={{ width: '100%', minHeight: 48, fontSize: 16, marginTop: 6 }} />
          </label>
          <label>Password
            <input type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} autoComplete="current-password" required style={{ width: '100%', minHeight: 48, fontSize: 16, marginTop: 6 }} />
          </label>
          {loginError && <p style={{ color: '#b00020', margin: 0 }}>{loginError}</p>}
          <button className="btn navy" type="submit" disabled={loginBusy} style={{ minHeight: 50 }}>{loginBusy ? 'Logging in...' : 'Login'}</button>
        </form>
      </main>
    );
  }

  return (
    <div className={'app-shell' + (section ? '' : ' no-section')}>
      {section && (
        <aside className="sidebar no-print" aria-label="Main navigation">
          <div className="sidebar-brand">
            <img src="/logo.jpg" alt="WebXArtist logo" />
            <div><b>WebXArtist</b><span>{isAgency ? 'Agency' : 'Institute'} · Fees Manager</span></div>
          </div>
          <div className="segmented" role="group" aria-label="Switch section">
            <button type="button" className={!isAgency ? 'active' : ''} onClick={() => openSection('institute')}>Institute</button>
            <button type="button" className={isAgency ? 'active' : ''} onClick={() => openSection('agency')}>Agency</button>
          </div>
          <nav className="sidebar-nav">
            {tabs.map(([k, label]) => (
              <button key={k} type="button" className={tab === k && !profileId && !doc ? 'active' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => goTab(k)}>
                <span className="nav-icon" aria-hidden="true">{TAB_ICONS[k]}</span>{label}
              </button>
            ))}
          </nav>
          <div className="sidebar-foot">
            <button type="button" onClick={goHome}>⌂ Home / Switch</button>
            <button type="button" onClick={doLogout}>Logout</button>
          </div>
        </aside>
      )}
      <div className="app-main">
      <header className="topbar">
        <img src="/logo.jpg" alt="WebXArtist logo" />
        <div className="brand"><b>WebXArtist{section ? (isAgency ? ' Agency' : ' Institute') : ''}</b><span>Fees &amp; Invoice Manager</span></div>
        {section && (
          <div className="segmented topbar-segmented" role="group" aria-label="Switch section">
            <button type="button" className={!isAgency ? 'active' : ''} onClick={() => openSection('institute')}>Institute</button>
            <button type="button" className={isAgency ? 'active' : ''} onClick={() => openSection('agency')}>Agency</button>
          </div>
        )}
      </header>

      <main className="wrap">
        {!section ? (
          <>
            <section className="hero rounded-3xl shadow-xl">
              <h1>WebXArtist Institute &amp; Agency</h1>
              <p>Choose a section to open its dashboard. Institute and Agency accounts stay separate.</p>
            </section>
            <div className="chooser-grid">
              <button type="button" className="chooser-card" onClick={() => openSection('institute')}>
                <span className="chooser-icon" aria-hidden="true">🎓</span>
                <span className="chooser-title">Institute</span>
                <span className="chooser-sub">Students, fees, attendance and admission enquiries</span>
                <span className="chooser-meta">{studentsCount} student(s) · Fees due {inr(stats.instDue)}</span>
                <span className="btn navy">Open Institute Dashboard</span>
              </button>
              <button type="button" className="chooser-card" onClick={() => openSection('agency')}>
                <span className="chooser-icon" aria-hidden="true">💼</span>
                <span className="chooser-title">Agency</span>
                <span className="chooser-sub">Clients, monthly and one-time payments, agency expenses</span>
                <span className="chooser-meta">{clientsCount} client(s) ({monthlyClients} monthly) · Dues {inr(stats.agencyDue)}</span>
                <span className="btn navy">Open Agency Dashboard</span>
              </button>
            </div>
            <div className="note"><b>Database:</b> {mode === 'mongodb' ? 'Connected to MongoDB Atlas (free tier) — data is saved in the cloud.' : 'Sample mode — connect free MongoDB Atlas (set MONGODB_URI) to save data in the cloud on every device.'}</div>
          </>
        ) : doc && doc.type === 'certificate' ? (
          <CertificateDocument cert={doc.cert} back={() => setDoc(null)} />
        ) : doc && doc.type === 'quotation' ? (
          <QuotationDocument quote={doc.quote} back={() => setDoc(null)} />
        ) : doc && doc.type === 'report' ? (
          <ReportDocument report={doc.report} back={() => setDoc(null)} />
        ) : doc ? (
          <Document doc={doc} data={data} person={person} paidOf={paidOf} statusOf={statusOf} bill={billOf(doc.inv.personId)} back={() => setDoc(null)} />
        ) : profileId && person(profileId).id ? (
          <PersonProfile p={person(profileId)} st={personStats(profileId)} tracking={trackingOf(person(profileId))} onToggleTopic={(topic) => toggleStudentTopic(profileId, topic)} onAddTopic={(topic) => addStudentTopic(profileId, topic)} paidOf={paidOf} statusOf={statusOf} waLink={waLink}
            back={() => setProfileId(null)}
            onInvoice={() => setModal({ type: 'invoice', personId: profileId })}
            onPay={(inv) => setModal({ type: 'payment', inv })}
            onDoc={(inv) => setDoc({ type: 'invoice', inv })}
            onReceipt={(pay, inv) => setDoc({ type: 'receipt', pay, inv })}
            onDeletePayment={(pay) => deletePayment(pay, person(profileId).name)}
            onEditInvoice={(inv) => setModal({ type: 'editInvoice', inv, personName: person(profileId).name })}
            onDeleteInvoice={deleteInvoice}
            onEditInstalments={() => setModal({ type: 'editInstalments', personId: profileId })}
            onEditPayment={(pay) => setModal({ type: 'editPayment', pay, personName: person(profileId).name })}
            onEdit={() => setModal({ type: 'editPerson', personId: profileId })}
            onCertificate={() => { setCertPreset(person(profileId)); setProfileId(null); setTab('certificates'); }}
            upiId={data.settings.upiId || ''}
            onAskReview={() => askForReview(person(profileId))}
            onToggleStatus={() => setData((d) => ({ ...d, people: d.people.map((x) => x.id === profileId ? { ...x, category: x.kind === 'client' ? inferClientCategory(x) : inferCategory(x), status: studentStatus(x) === 'Completed' ? 'Active' : 'Completed' } : x) }))} />
        ) : tab === 'dashboard' ? (
          <>
            <section className="hero rounded-3xl shadow-xl">
              <h1>WebXArtist {isAgency ? 'Agency' : 'Institute'}</h1>
              <p>{isAgency ? 'Clients, monthly and one-time payments, invoices and reminders.' : 'Student fees, attendance, admission enquiries, receipts and reminders.'}</p>
            </section>
            <TodaySummary isAgency={isAgency} collectNow={sectionCollectNow} data={data}
              onOpen={(t) => { setTab(t); setProfileId(null); setDoc(null); }} />
            <div className="cards grid gap-4">
              <div className="card"><div className="k">{isAgency ? 'Agency Dues' : 'Institute Fees Due'}</div><div className="v">{inr(isAgency ? stats.agencyDue : stats.instDue)}</div><div className="s">{isAgency ? 'Client invoice balance' : 'Student fees balance'}</div></div>
              <div className="card"><div className="k">{isAgency ? 'Clients' : 'Students'}</div><div className="v">{isAgency ? clientsCount : studentsCount}</div><div className="s">{isAgency ? monthlyClients + ' monthly · ' + (clientsCount - monthlyClients) + ' one-time' : data.people.filter((x) => x.kind !== 'client' && studentStatus(x) === 'Active').length + ' active · ' + missingAadharCount(data.people) + ' Aadhar missing'}</div></div>
              <div className="card"><div className="k">Collected This Month</div><div className="v">{inr(isAgency ? stats.agencyCollected : stats.instCollected)}</div><div className="s">{isAgency ? stats.overdueAgency : stats.overdueInst} {isAgency ? 'client(s)' : 'student(s)'} with pending payment</div></div>
              <div className="card"><div className="k">Expenses This Month</div><div className="v">{inr(isAgency ? stats.agencyExpenses : stats.instExpenses)}</div><div className="s">{isAgency ? 'Agency' : 'Institute'} + Other expenses</div></div>
              <div className="card"><div className="k">Collection - Expenses</div><div className={'v ' + ((isAgency ? stats.agencyNet : stats.instNet) >= 0 ? 'green' : 'red')}>{inr(isAgency ? stats.agencyNet : stats.instNet)}</div><div className="s">This month balance</div></div>
            </div>
            <div className="row no-print">
              {isAgency
                ? <button className="btn navy" onClick={() => setModal({ type: 'person', kind: 'client' })}>+ Add Client</button>
                : <button className="btn" onClick={() => setModal({ type: 'person', kind: 'student' })}>+ Add Student</button>}
              <button className="btn ghost" onClick={() => setModal({ type: 'invoice' })}>+ New Invoice</button>
              <button className="btn ghost" onClick={exportCSV}>Export CSV (Excel)</button>
              <button className="btn ghost" onClick={goHome}>⌂ Switch Section</button>
            </div>
            <h2>Collect Now</h2>
            <CollectNowTable list={sectionCollectNow} person={person} waLink={waLink} onProfile={openProfile} trackingOf={trackingOf}
              onPay={(inv) => setModal({ type: 'payment', inv })} empty="Nothing due. All payments are clear." />
            <div className="note"><b>Database:</b> {mode === 'mongodb' ? 'Connected to MongoDB Atlas (free tier) — data is saved in the cloud.' : 'Sample mode — connect free MongoDB Atlas (set MONGODB_URI) to save data in the cloud on every device.'} Use Export CSV regularly as backup.</div>
          </>
        ) : tab === 'students' || tab === 'clients' ? (
          <PeopleList kind={tab === 'students' ? 'student' : 'client'} data={data} personStats={personStats} onProfile={openProfile}
            selectedCategory={tab === 'students' ? selectedCategory : selectedClientCategory} setSelectedCategory={tab === 'students' ? setSelectedCategory : setSelectedClientCategory}
            onAddCategory={() => setModal({ type: 'category', kind: tab === 'students' ? 'student' : 'client' })}
            onAdd={(category) => setModal({ type: 'person', kind: tab === 'students' ? 'student' : 'client', category })}
            onInvoice={(p) => setModal({ type: 'invoice', personId: p.id })} />
        ) : tab === 'invoices' ? (
          <>
            <div className="row between">
              <h2 style={{ margin: 0 }}>Invoices</h2>
              <button className="btn" onClick={() => setModal({ type: 'invoice' })}>+ New Invoice</button>
            </div>
            <div style={{ height: 14 }} />
            <InvoiceTable list={[...sectionInvoices].sort((a, b) => b.id - a.id)} person={person} paidOf={paidOf} statusOf={statusOf} waLink={waLink} onProfile={openProfile}
              onPay={(inv) => setModal({ type: 'payment', inv })} onDoc={(inv) => setDoc({ type: 'invoice', inv })} billOf={billOf} empty="No invoices yet."
              onEdit={(inv) => setModal({ type: 'editInvoice', inv, personName: person(inv.personId).name })} onDelete={deleteInvoice} />
          </>
        ) : tab === 'payments' ? (
          <>
            <h2>Payments &amp; Receipts</h2>
            {sectionPayments.length === 0 ? <p>No payments recorded yet.</p> : (
              <div className="table-wrap"><table className="table"><thead><tr><th>Receipt</th><th>Name</th><th>Amount</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>{[...sectionPayments].sort((a, b) => b.id - a.id).map((p) => {
                  const inv = data.invoices.find((i) => i.id === p.invoiceId) || {};
                  return (<tr key={p.id}><td data-label="Receipt"><b>{p.receipt}</b></td><td data-label="Name"><span><button type="button" className="name-link" onClick={() => openProfile(inv.personId)}>{person(inv.personId).name}</button><span className="sub" style={{ display: 'block' }}>{inv.title}</span></span></td>
                    <td data-label="Amount"><b>{inr(p.amount)}</b></td><td data-label="Date">{fmtDate(p.date)}</td>
                    <td data-label="Actions" className="cell-actions"><div className="actions"><button className="btn small ghost" onClick={() => setDoc({ type: 'receipt', pay: p, inv })}>View Receipt</button><button className="btn small ghost" onClick={() => setModal({ type: 'editPayment', pay: p, personName: person(inv.personId).name })}>Edit</button><button className="btn small ghost red" onClick={() => deletePayment(p, person(inv.personId).name)}>Delete</button></div></td></tr>);
                })}</tbody></table></div>
            )}
          </>
        ) : tab === 'enquiries' ? (
          <Enquiries data={data} setData={setData} askConfirm={askConfirm} onAdd={() => setModal({ type: 'enquiry' })}
            onConvert={(e) => setModal({
              type: 'person', kind: 'student', enquiryId: e.id,
              preset: {
                name: e.name || '', phone: e.phone || '',
                category: e.category || (categoriesOf(data).includes(inferCategory({ kind: 'student', course: e.course })) ? inferCategory({ kind: 'student', course: e.course }) : ''),
                course: e.courseName || e.course || '',
                batch: e.batch || '', address: e.address || '', aadharNumber: e.aadharNumber || '',
              },
            })} />
        ) : tab === 'courses' ? (
          <Courses data={data} setData={setData} askConfirm={askConfirm} />
        ) : tab === 'services' ? (
          <Services data={data} setData={setData} askConfirm={askConfirm} />
        ) : tab === 'adsLeads' ? (
          <AdsLeads data={data} setData={setData} askConfirm={askConfirm} section={section} />
        ) : tab === 'leads' ? (
          <Leads data={data} setData={setData} askConfirm={askConfirm} />
        ) : tab === 'projects' ? (
          <Projects data={data} setData={setData} askConfirm={askConfirm} />
        ) : tab === 'quotations' ? (
          <Quotations data={data} setData={setData} askConfirm={askConfirm} onPrint={(quote) => setDoc({ type: 'quotation', quote })} />
        ) : tab === 'reports' ? (
          <Reports data={data} setData={setData} askConfirm={askConfirm} onPrint={(report) => setDoc({ type: 'report', report })} />
        ) : tab === 'certificates' ? (
          <Certificates data={data} setData={setData} askConfirm={askConfirm} preset={certPreset} clearPreset={() => setCertPreset(null)}
            onPrint={(cert) => setDoc({ type: 'certificate', cert })} />
        ) : tab === 'expenses' ? (
          <Expenses data={data} setData={setData} askConfirm={askConfirm} scope={isAgency ? 'Agency' : 'Institute'} onAdd={() => setModal({ type: 'expense' })} />
        ) : tab === 'attendance' ? (
          <Attendance data={data} setData={setData} />
        ) : (
          <Settings data={data} setData={setData} />
        )}
      </main>

      <footer>
        <img src="/logo.jpg" alt="WebXArtist logo" />
        <b>WebXArtist Institute &amp; Agency</b> · {BUSINESS.address} · {BUSINESS.phone} · {BUSINESS.website}
        <div style={{ marginTop: 6 }}>Website by WebXArtist</div>
      </footer>
      </div>

      {section && (
        <nav className="tabbar no-print" aria-label="Main navigation">
          {primaryTabs.map(([k, label]) => (
            <button key={k} type="button" className={tab === k && !profileId && !doc ? 'active' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => goTab(k)}>
              <span className="tab-icon" aria-hidden="true">{TAB_ICONS[k]}</span>
              <span>{label}</span>
            </button>
          ))}
          <button type="button" className={moreTabs.some(([k]) => k === tab) || menuOpen ? 'active' : ''} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <span className="tab-icon" aria-hidden="true">•••</span>
            <span>More</span>
          </button>
        </nav>
      )}

      {section && menuOpen && (
        <div className="sheet-bg no-print" onClick={() => setMenuOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="More options" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grabber" aria-hidden="true" />
            <h3>More</h3>
            <div className="ios-list">
              {moreTabs.map(([k, label]) => (
                <button key={k} type="button" className={tab === k ? 'active' : ''} onClick={() => goTab(k)}>
                  <span className="nav-icon" aria-hidden="true">{TAB_ICONS[k]}</span>{label}<span className="chev" aria-hidden="true">›</span>
                </button>
              ))}
            </div>
            <div className="ios-list">
              <button type="button" onClick={goHome}><span className="nav-icon" aria-hidden="true">⌂</span>Home / Switch Section<span className="chev" aria-hidden="true">›</span></button>
              <button type="button" className="danger" onClick={doLogout}><span className="nav-icon" aria-hidden="true">⏻</span>Logout</button>
            </div>
            <button type="button" className="btn ghost sheet-close" onClick={() => setMenuOpen(false)}>Close</button>
          </div>
        </div>
      )}

      {modal && (
        <div className="modal-bg" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            {modal.type === 'category' && <CategoryForm kind={modal.kind} close={() => setModal(null)} save={(name) => {
              if (modal.kind === 'client') {
                setData((d) => ({ ...d, clientCategories: clientCategoriesOf(d).some((c) => c.toLowerCase() === name.toLowerCase()) ? (Array.isArray(d.clientCategories) ? d.clientCategories : []) : [...(Array.isArray(d.clientCategories) ? d.clientCategories : []), name] }));
                setSelectedClientCategory(name);
              } else {
                setData((d) => ({ ...d, categories: categoriesOf(d).some((c) => c.toLowerCase() === name.toLowerCase()) ? (Array.isArray(d.categories) ? d.categories : []) : [...(Array.isArray(d.categories) ? d.categories : []), name] }));
                setSelectedCategory(name);
              }
              setModal(null);
            }} />}
            {modal.type === 'person' && <PersonForm kind={modal.kind} preset={modal.preset} categories={modal.kind === 'client' ? clientCategoriesOf(data) : categoriesOf(data)} presetCategory={modal.category || (modal.kind === 'client' ? selectedClientCategory : selectedCategory)} close={() => setModal(null)} save={(p) => {
              setData((d) => {
                const newPerson = { ...p, id: d.counters.person };
                delete newPerson.totalFees;
                // Student with Total Fees + Number of Instalments chosen in
                // the form: auto-create the monthly schedule from the
                // admission date (round split, last adjusts). Clients and
                // students without fees entered get no schedule here.
                const sched = modal.kind === 'student' && p.totalFees > 0 && p.instalmentCount > 0
                  ? regenerateSchedule({ person: newPerson, invoices: d.invoices, payments: d.payments, total: p.totalFees, months: p.instalmentCount, counters: d.counters, today: todayISO() })
                  : null;
                return {
                ...d,
                people: [...d.people, newPerson],
                invoices: sched ? sched.invoices : d.invoices,
                payments: sched ? sched.payments : d.payments,
                counters: { ...(sched ? sched.counters : d.counters), person: d.counters.person + 1 },
                // Converting an enquiry to a student marks that enquiry done
                // and records which student record it became, so the enquiry
                // shows "Enrolled" and cannot be converted twice.
                enquiries: modal.enquiryId
                  ? (Array.isArray(d.enquiries) ? d.enquiries : []).map((x) => x.id === modal.enquiryId ? { ...x, status: 'Admission Done', convertedStudentId: d.counters.person } : x)
                  : d.enquiries,
                };
              });
              setModal(null);
            }} />}
            {modal.type === 'editPerson' && person(modal.personId).id && <PersonForm kind={person(modal.personId).kind === 'client' ? 'client' : 'student'} initial={person(modal.personId)} initialStats={personStats(modal.personId)} categories={person(modal.personId).kind === 'client' ? clientCategoriesOf(data) : categoriesOf(data)} close={() => setModal(null)} save={(edited) => {
              // Profile fields update always. For a student, if Total Fees
              // or Number of Instalments changed, the schedule regenerates
              // monthly from the admission date and payments are preserved
              // (waterfall reallocates). Unchanged = schedule untouched, so
              // custom invoice amounts/dates survive a normal profile edit.
              // Clients (Monthly/One-Time) are never touched here.
              setData((d) => {
                const cur = d.people.find((x) => x.id === modal.personId) || {};
                const updated = { ...cur, name: edited.name, phone: edited.phone, studentId: edited.studentId, aadharNumber: cur.kind === 'client' ? cur.aadharNumber : (edited.aadharNumber || ''), course: edited.course, category: edited.category, batch: edited.batch, address: edited.address, status: edited.status, startDate: edited.startDate || cur.startDate, ...(cur.kind === 'client' ? { billingType: edited.billingType } : { durationMonths: edited.durationMonths || undefined, instalmentCount: edited.instalmentCount || cur.instalmentCount }) };
                const curInvs = d.invoices.filter((i) => i.personId === modal.personId);
                const curTotal = curInvs.reduce((sum, i) => sum + Number(i.amount || 0), 0);
                const feesChanged = cur.kind !== 'client' && edited.totalFees > 0 && edited.instalmentCount > 0
                  && (edited.totalFees !== curTotal || edited.instalmentCount !== curInvs.length);
                const sched = feesChanged
                  ? regenerateSchedule({ person: updated, invoices: d.invoices, payments: d.payments, total: edited.totalFees, months: edited.instalmentCount, counters: d.counters, today: todayISO() })
                  : null;
                return { ...d,
                  people: d.people.map((x) => x.id === modal.personId ? updated : x),
                  invoices: sched ? sched.invoices : d.invoices,
                  payments: sched ? sched.payments : d.payments,
                  counters: sched ? sched.counters : d.counters };
              });
              if (person(modal.personId).kind === 'client') setSelectedClientCategory(edited.category); else setSelectedCategory(edited.category);
              setModal(null);
            }} />}
            {modal.type === 'invoice' && <InvoiceForm data={{ ...data, people: modal.personId ? data.people : data.people.filter((x) => (x.kind === 'client') === isAgency) }} presetPerson={modal.personId} close={() => setModal(null)} save={(inv, count) => {
              setData((d) => {
                const per = Math.round(inv.amount / count);
                const list = [];
                for (let i = 0; i < count; i++) {
                  list.push({
                    id: d.counters.invoice + i, personId: inv.personId,
                    number: 'WXA-INV-' + String(d.counters.invNo + i).padStart(4, '0'),
                    title: count > 1 ? `${inv.title} (${i + 1}/${count})` : inv.title,
                    amount: i === count - 1 ? inv.amount - per * (count - 1) : per,
                    issued: todayISO(), due: addMonthsISO(inv.due, i),
                  });
                }
                return { ...d, invoices: [...d.invoices, ...list], counters: { ...d.counters, invoice: d.counters.invoice + count, invNo: d.counters.invNo + count } };
              });
              setModal(null); if (!profileId) setTab('invoices');
            }} />}
            {modal.type === 'enquiry' && <EnquiryForm close={() => setModal(null)} save={(enq) => {
              setData((d) => ({ ...d, enquiries: [...(Array.isArray(d.enquiries) ? d.enquiries : []), { ...enq, id: Date.now() }] }));
              setModal(null);
            }} />}
            {modal.type === 'expense' && <ExpenseForm presetCategory={isAgency ? 'Agency' : 'Institute'} close={() => setModal(null)} save={(exp) => {
              setData((d) => ({ ...d, expenses: [...(Array.isArray(d.expenses) ? d.expenses : []), { ...exp, id: Date.now() }] }));
              setModal(null);
            }} />}
            {modal.type === 'payment' && <PaymentForm inv={modal.inv} person={person(modal.inv.personId)} balance={personStats(modal.inv.personId).remaining} close={() => setModal(null)} save={(amt, method) => {
              setData((d) => ({
                ...d,
                payments: [...d.payments, { id: d.counters.payment, invoiceId: modal.inv.id, receipt: 'WXA-RCT-' + String(d.counters.rctNo).padStart(4, '0'), amount: amt, date: todayISO(), method }],
                counters: { ...d.counters, payment: d.counters.payment + 1, rctNo: d.counters.rctNo + 1 },
              }));
              setModal(null); if (!profileId) setTab('payments');
            }} />}
            {modal.type === 'editPayment' && <EditPaymentForm pay={modal.pay} personName={modal.personName} close={() => setModal(null)} save={(amt, date, method) => {
              setData((d) => ({ ...d, payments: d.payments.map((x) => x.id === modal.pay.id ? { ...x, amount: amt, date, method } : x) }));
              setModal(null);
            }} />}
            {modal.type === 'editInvoice' && <EditInvoiceForm inv={modal.inv} personName={modal.personName} isStudent={person(modal.inv.personId).kind !== 'client'} close={() => setModal(null)} save={(title, amt, due) => {
              setData((d) => ({ ...d, invoices: d.invoices.map((x) => x.id === modal.inv.id ? { ...x, title, amount: amt, due } : x) }));
              setModal(null);
            }} />}
            {modal.type === 'editInstalments' && person(modal.personId).id && <EditInstalmentsForm p={person(modal.personId)} st={personStats(modal.personId)} close={() => setModal(null)} save={(total, months) => {
              setData((d) => {
                const per = d.people.find((x) => x.id === modal.personId) || {};
                const out = regenerateSchedule({ person: per, invoices: d.invoices, payments: d.payments, total, months, counters: d.counters, today: todayISO() });
                return { ...d, invoices: out.invoices, payments: out.payments, counters: out.counters,
                  people: d.people.map((x) => x.id === modal.personId && x.kind !== 'client' ? { ...x, instalmentCount: months } : x) };
              });
              setModal(null);
            }} />}
          </div>
        </div>
      )}

      {confirmBox && (
        <div className="modal-bg" style={{ zIndex: 200 }} onClick={() => setConfirmBox(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <p style={{ whiteSpace: 'pre-line', marginTop: 0, lineHeight: 1.55 }}>{confirmBox.message}</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button className="btn ghost" onClick={() => setConfirmBox(null)}>Cancel</button>
              <button className="btn" style={{ background: '#c62828', borderColor: '#c62828', color: '#fff' }}
                onClick={() => { const action = confirmBox.action; setConfirmBox(null); if (action) action(); }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


const ENQUIRY_STATUSES = ['New', 'Follow-up', 'Admission Done', 'Not Interested'];
const EXPENSE_CATEGORIES = ['Institute', 'Agency', 'Other'];

const ADMISSION_FORM_LINK = 'https://fees.webxartist.com/admission';

function Enquiries({ data, setData, onAdd, onConvert, askConfirm }) {
  const [filter, setFilter] = useState('All');
  const [copied, setCopied] = useState(false);
  const today = todayISO();
  const copyAdmissionLink = async () => {
    await copyText(ADMISSION_FORM_LINK);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const shareAdmissionLink = 'https://wa.me/?text=' + encodeURIComponent(
    `Hello, this is WebXArtist Institute, Mumbra.\nFor admission enquiry, please fill this short online form:\n${ADMISSION_FORM_LINK}\nOur team will contact you on WhatsApp with complete course, batch and fees details. Thank you!`
  );
  const all = Array.isArray(data.enquiries) ? data.enquiries : [];
  const active = (e) => e.status !== 'Admission Done' && e.status !== 'Not Interested';
  const update = (id, patch) => setData((d) => ({
    ...d, enquiries: (d.enquiries || []).map((x) => x.id === id ? { ...x, ...patch } : x),
  }));
  // Changing status to "Admission Done" must actually enroll the student:
  // open the Convert to Student form (prefilled) instead of only changing
  // the label. Status is NOT changed here — saving the form sets
  // "Admission Done" + convertedStudentId; cancelling leaves the previous
  // status untouched, so no enquiry can look admitted without a student
  // record behind it.
  const changeStatus = (e, status) => {
    if (status === 'Admission Done' && !e.convertedStudentId && onConvert) {
      onConvert(e);
      return;
    }
    update(e.id, { status });
  };
  const wa = (e) => {
    const num = (e.phone || '').replace(/\D/g, '');
    const msg = `Hello ${e.name},\nThis is WebXArtist Institute, Mumbra.\nYou enquired about ${e.course || 'our courses'}. Seats are limited in the upcoming batch.\nPlease let us know a good time today to share complete course, batch and fees details. Thank you!`;
    return `https://wa.me/${num ? (num.length === 10 ? '91' + num : num) : ''}?text=${encodeURIComponent(msg)}`;
  };
  const byFollowUp = (a, b) => (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999') || b.id - a.id;
  const groups = [
    ['🔴 Follow-up Overdue', all.filter((e) => active(e) && e.followUpDate && e.followUpDate < today).sort(byFollowUp)],
    ['🟠 Follow-up Today', all.filter((e) => active(e) && e.followUpDate === today).sort(byFollowUp)],
    ['🟢 Upcoming Follow-ups', all.filter((e) => active(e) && e.followUpDate && e.followUpDate > today).sort(byFollowUp)],
    ['No Follow-up Date Set', all.filter((e) => active(e) && !e.followUpDate).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id)],
    ['Closed (Admission Done / Not Interested)', all.filter((e) => !active(e)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id)],
  ];
  const filtered = [...all]
    .filter((e) => filter === 'All' || e.status === filter)
    .sort(byFollowUp);

  const table = (list) => (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Name</th><th>Course Interested</th><th>Enquiry Date</th><th>Status</th><th>Follow-up</th><th>Note</th><th>Actions</th></tr></thead>
      <tbody>{list.map((e) => (
        <tr key={e.id}>
          <td data-label="Name"><span><b>{e.name}</b>{e.phone && <span className="sub" style={{ display: 'block' }}>{e.phone}</span>}{e.source && <span className="pill unpaid" style={{ marginTop: 6 }}>{e.source}</span>}{<span className={'pill ' + (hasAadhar(e) ? 'paid' : 'overdue')} style={{ marginTop: 6, marginLeft: e.source ? 6 : 0 }}>{aadharBadge(e)}</span>}{e.convertedStudentId ? <span className="pill paid" style={{ marginTop: 6, marginLeft: e.source ? 6 : 0 }}>Enrolled ✓</span> : e.status === 'Admission Done' ? <span className="pill overdue" style={{ marginTop: 6, marginLeft: e.source ? 6 : 0 }}>Not Enrolled Yet</span> : null}</span></td>
          <td data-label="Course">{e.course || '-'}</td>
          <td data-label="Enquiry Date">{fmtDate(e.date)}</td>
          <td data-label="Status">
            <select aria-label={`Status for ${e.name}`} value={e.status} style={{ minHeight: 44, width: 'auto', maxWidth: '100%' }}
              onChange={(ev) => changeStatus(e, ev.target.value)}>
              {ENQUIRY_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </td>
          <td data-label="Follow-up">
            <input type="date" aria-label={`Next follow-up date for ${e.name}`} value={e.followUpDate || ''}
              style={{ minHeight: 44, width: 'auto', maxWidth: '100%' }}
              onChange={(ev) => update(e.id, { followUpDate: ev.target.value })} />
            {e.lastContacted && <span className="sub" style={{ display: 'block', marginTop: 4 }}>Last contacted: {fmtDate(e.lastContacted)}</span>}
          </td>
          <td data-label="Note" style={{ whiteSpace: 'pre-line' }}>{e.note || '-'}</td>
          <td data-label="Actions" className="cell-actions"><div className="actions">
            {e.phone && <a className="btn small navy" href={wa(e)} target="_blank" rel="noreferrer">WhatsApp Follow-up</a>}
            {active(e) && <button className="btn small ghost" onClick={() => update(e.id, { lastContacted: today, followUpDate: '', status: e.status === 'New' ? 'Follow-up' : e.status })}>Mark Contacted</button>}
            {onConvert && !e.convertedStudentId && <button className="btn small" onClick={() => onConvert(e)}>Convert to Student</button>}
            <button className="btn small ghost" onClick={() => askConfirm(`Delete enquiry of ${e.name}?`, () => setData((d) => ({ ...d, enquiries: (d.enquiries || []).filter((x) => x.id !== e.id) })))}>Delete</button>
          </div></td>
        </tr>
      ))}</tbody>
    </table></div>
  );

  return (
    <>
      <div className="row between">
        <h2 style={{ margin: 0 }}>Enquiries &amp; Follow-ups</h2>
        <div className="actions">
          <button className="btn ghost" type="button" onClick={copyAdmissionLink}>
            {copied ? 'Link Copied ✓' : 'Copy Admission Form Link'}
          </button>
          <a className="btn navy" href={shareAdmissionLink} target="_blank" rel="noreferrer">Share on WhatsApp</a>
          <button className="btn" onClick={onAdd}>+ Add Enquiry</button>
        </div>
      </div>
      <p className="sub" style={{ marginTop: 8 }}>
        Online Admission Form: <b>{ADMISSION_FORM_LINK}</b> — students fill this link and their enquiry appears here automatically.
        Set a follow-up date for every enquiry so no admission is missed.
      </p>
      <div className="filter-row">
        {['All', ...ENQUIRY_STATUSES].map((st) => (
          <button key={st} type="button" className={'filter-btn' + (filter === st ? ' active' : '')} onClick={() => setFilter(st)}>
            {st} ({st === 'All' ? all.length : all.filter((e) => e.status === st).length})
          </button>
        ))}
      </div>
      {all.length === 0 ? <p style={{ color: '#64748b', marginTop: 16 }}>No enquiries yet. Share the admission form link or add the first enquiry.</p>
        : filter !== 'All' ? <div style={{ marginTop: 16 }}>{filtered.length ? table(filtered) : <p style={{ color: '#64748b' }}>No enquiries with status {filter}.</p>}</div>
        : groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
          <div key={title}>
            <h2>{title} ({list.length})</h2>
            {table(list)}
          </div>
        ))}
    </>
  );
}

function EnquiryForm({ save, close }) {
  const [f, setF] = useState({ name: '', phone: '', aadharNumber: '', course: '', date: todayISO(), status: 'New', note: '', followUpDate: todayISO() });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!f.name.trim()) return; const aad = normalizeAadhar(f.aadharNumber); if (aad && !isValidAadhar(aad)) { window.alert('Please enter a valid 12-digit Aadhar number, or leave it blank.'); return; } save({ ...f, name: f.name.trim(), aadharNumber: aad }); }}>
      <h3>Add Enquiry</h3>
      <label>Full Name *</label><input required autoFocus value={f.name} onChange={set('name')} placeholder="Student / parent name" />
      <label>WhatsApp Number</label><input type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile number" />
      <label>Aadhar Number</label><input inputMode="numeric" autoComplete="off" value={formatAadhar(f.aadharNumber)} onChange={(e) => setF({ ...f, aadharNumber: normalizeAadhar(e.target.value) })} placeholder="XXXX XXXX XXXX (12 digits)" maxLength={14} />
      <label>Course Interested</label><input value={f.course} onChange={set('course')} placeholder="e.g. 360 Digital Marketing" />
      <div className="grid2">
        <div><label>Date</label><input type="date" required value={f.date} onChange={set('date')} /></div>
        <div><label>Status</label><select value={f.status} onChange={set('status')}>{ENQUIRY_STATUSES.filter((s) => s !== 'Admission Done').map((s) => <option key={s} value={s}>{s}</option>)}</select><span className="sub" style={{ display: 'block', marginTop: 4 }}>Admission ke liye enquiry par Convert to Student use karein.</span></div>
      </div>
      <label>Next Follow-up Date</label><input type="date" value={f.followUpDate} onChange={set('followUpDate')} />
      <label>Note</label><textarea rows="3" value={f.note} onChange={set('note')} placeholder="Anything to remember for follow-up" />
      <div className="form-actions">
        <button className="btn" type="submit">Save Enquiry</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function Expenses({ data, setData, onAdd, scope, askConfirm }) {
  const month = todayISO().slice(0, 7);
  const scopeCats = scope ? [scope, 'Other'] : EXPENSE_CATEGORIES;
  const all = [...(Array.isArray(data.expenses) ? data.expenses : [])].filter((e) => scopeCats.includes(e.category)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id);
  const monthList = all.filter((e) => e.date && e.date.slice(0, 7) === month);
  const monthTotal = monthList.reduce((s, e) => s + Number(e.amount || 0), 0);
  const invPerson = {}; data.invoices.forEach((inv) => { invPerson[inv.id] = inv.personId; });
  const collected = data.payments.filter((p) => p.date && p.date.slice(0, 7) === month && p.date <= todayISO() && (!scope || ((data.people.find((x) => x.id === invPerson[p.invoiceId]) || {}).kind === 'client') === (scope === 'Agency'))).reduce((s, p) => s + Number(p.amount || 0), 0);
  return (
    <>
      <div className="row between">
        <h2 style={{ margin: 0 }}>{scope ? scope + ' ' : ''}Expenses</h2>
        <button className="btn" onClick={onAdd}>+ Add Expense</button>
      </div>
      <div className="cards grid gap-4">
        <div className="card"><div className="k">Expenses This Month</div><div className="v">{inr(monthTotal)}</div><div className="s">{monthList.length} expense(s)</div></div>
        {scopeCats.map((c) => (
          <div className="card" key={c}><div className="k">{c} This Month</div><div className="v">{inr(monthList.filter((e) => e.category === c).reduce((s, e) => s + Number(e.amount || 0), 0))}</div><div className="s">{c} expenses</div></div>
        ))}
        <div className="card"><div className="k">Collection - Expenses</div><div className={'v ' + (collected - monthTotal >= 0 ? 'green' : 'red')}>{inr(collected - monthTotal)}</div><div className="s">Collected {inr(collected)} this month</div></div>
      </div>
      {all.length === 0 ? <p style={{ color: '#64748b' }}>No expenses yet. Add the first expense.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Title</th><th>Category</th><th>Amount</th><th>Date</th><th>Actions</th></tr></thead>
          <tbody>{all.map((e) => (
            <tr key={e.id}>
              <td data-label="Title"><b>{e.title}</b></td>
              <td data-label="Category"><span className="tag">{e.category}</span></td>
              <td data-label="Amount"><b>{inr(e.amount)}</b></td>
              <td data-label="Date">{fmtDate(e.date)}</td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                <button className="btn small ghost" onClick={() => askConfirm(`Delete expense "${e.title}"?`, () => setData((d) => ({ ...d, expenses: (d.expenses || []).filter((x) => x.id !== e.id) })))}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

function ExpenseForm({ save, close, presetCategory }) {
  const [f, setF] = useState({ title: '', amount: '', date: todayISO(), category: presetCategory || 'Institute' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (f.title.trim() && Number(f.amount) > 0) save({ ...f, title: f.title.trim(), amount: Number(f.amount) }); }}>
      <h3>Add Expense</h3>
      <label>Title *</label><input required autoFocus value={f.title} onChange={set('title')} placeholder="e.g. Shop rent, Ads, Stationery" />
      <div className="grid2">
        <div><label>Amount (Rs.) *</label><input required type="number" inputMode="numeric" min="1" value={f.amount} onChange={set('amount')} /></div>
        <div><label>Date</label><input type="date" required value={f.date} onChange={set('date')} /></div>
      </div>
      <label>Category</label>
      <select value={f.category} onChange={set('category')}>{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
      <div className="form-actions">
        <button className="btn" type="submit">Save Expense</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function Attendance({ data, setData }) {
  const [date, setDate] = useState(todayISO());
  const students = data.people.filter((p) => p.kind !== 'client' && studentStatus(p) === 'Active')
    .sort((a, b) => a.name.localeCompare(b.name));
  const day = (Array.isArray(data.attendance) ? data.attendance : []).find((a) => a.date === date);
  const records = (day && day.records) || {};
  const present = students.filter((p) => records[p.id] === 'P').length;
  const absent = students.filter((p) => records[p.id] === 'A').length;
  const setRecord = (personId, value) => setData((d) => {
    const all = Array.isArray(d.attendance) ? d.attendance : [];
    const existing = all.find((a) => a.date === date);
    const nextRecords = { ...((existing && existing.records) || {}), [personId]: value };
    return { ...d, attendance: existing ? all.map((a) => a.date === date ? { ...a, records: nextRecords } : a) : [...all, { date, records: nextRecords }] };
  });
  const absentWa = (p) => {
    const num = (p.phone || '').replace(/\D/g, '');
    const msg = `Hello,\nThis is WebXArtist Institute.\n${p.name} was absent today (${fmtDate(date)}) from ${p.course || inferCategory(p)} class.\nPlease let us know the reason. Thank you!`;
    return `https://wa.me/${num ? (num.length === 10 ? '91' + num : num) : ''}?text=${encodeURIComponent(msg)}`;
  };
  const markAll = (value) => setData((d) => {
    const all = Array.isArray(d.attendance) ? d.attendance : [];
    const existing = all.find((a) => a.date === date);
    const nextRecords = { ...((existing && existing.records) || {}) };
    students.forEach((p) => { nextRecords[p.id] = value; });
    return { ...d, attendance: all.some((a) => a.date === date) ? all.map((a) => a.date === date ? { ...a, records: nextRecords } : a) : [...all, { date, records: nextRecords }] };
  });
  return (
    <>
      <div className="row between">
        <h2 style={{ margin: 0 }}>Attendance</h2>
        <div className="row">
          <button className="btn small ghost" onClick={() => markAll('P')}>Mark All Present</button>
          <button className="btn small ghost" onClick={() => markAll('A')}>Mark All Absent</button>
        </div>
      </div>
      <div className="cards grid gap-4">
        <div className="card"><label style={{ marginTop: 0 }}>Date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="card"><div className="k">Present</div><div className="v green">{present}</div><div className="s">of {students.length} active students</div></div>
        <div className="card"><div className="k">Absent</div><div className="v red">{absent}</div><div className="s">{fmtDate(date)}</div></div>
        <div className="card"><div className="k">Not Marked</div><div className="v">{students.length - present - absent}</div><div className="s">Tap Present or Absent to save</div></div>
      </div>
      {students.length === 0 ? <p style={{ color: '#64748b' }}>No active students yet.</p> : (
        <div className="attendance-list">
          {students.map((p) => (
            <div className="attendance-row" key={p.id}>
              <div className="profile-head">
                <div className="avatar">{initials(p.name)}</div>
                <div className="profile-title">
                  <h3>{p.name}</h3>
                  <div className="sub">{inferCategory(p)}{p.course ? ' · ' + p.course : ''}{p.batch ? ' · ' + p.batch : ''}</div>
                </div>
              </div>
              <div className="attendance-toggle" role="group" aria-label={`Attendance for ${p.name}`}>
                <button type="button" className={'att-btn present' + (records[p.id] === 'P' ? ' active' : '')} aria-pressed={records[p.id] === 'P'} onClick={() => setRecord(p.id, 'P')}>Present</button>
                <button type="button" className={'att-btn absent' + (records[p.id] === 'A' ? ' active' : '')} aria-pressed={records[p.id] === 'A'} onClick={() => setRecord(p.id, 'A')}>Absent</button>
                {records[p.id] === 'A' && (p.phone
                  ? <a className="btn small navy att-wa" href={absentWa(p)} target="_blank" rel="noreferrer">WhatsApp Parent</a>
                  : <span className="sub att-wa">No WhatsApp number saved</span>)}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="note">Attendance saves automatically for the selected date when you tap Present or Absent. For an absent student, tap WhatsApp Parent to send the absent message to the saved number.</div>
    </>
  );
}

// Dashboard Collect Now: exactly one row per person. Previous unpaid months
// are merged into this single row (pending months + pending amount + total
// outstanding) instead of appearing as separate monthly reminders. The
// WhatsApp reminder already carries the same merged pending-months format,
// and Collect applies to the oldest unpaid instalment first.
function CollectNowTable({ list, person, waLink, onPay, empty, onProfile, trackingOf }) {
  if (!list.length) return <p style={{ color: '#64748b' }}>{empty}</p>;
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Name</th><th>Current Bill (Previous + Current)</th><th>Total Outstanding</th><th>Due Date</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        {list.map((row) => {
          const p = person(row.personId);
          const bill = row.bill || {};
          const isPending = row.pendingMonths > 0;
          const isClient = p.kind === 'client';
          const unit = isClient && billingType(p) !== 'Monthly' ? 'invoice' : 'month';
          return (
            <tr key={row.personId}>
              <td data-label="Name"><span>{onProfile ? <button type="button" className="name-link" onClick={() => onProfile(p.id)}>{p.name}</button> : p.name}<span className="sub" style={{ display: 'block' }}>{isClient ? 'Agency Client' : 'Institute Student'}{p.course ? ' · ' + p.course : ''}</span>{!isClient && trackingOf && trackingOf(p) && trackingOf(p).total > 0 && <span className="sub" style={{ display: 'block', fontWeight: 700, color: '#0b3d91' }}>📚 Course {trackingOf(p).pct}% · {trackingOf(p).completed}/{trackingOf(p).total} topics</span>}</span></td>
              <td data-label="Current Bill">{bill.previousAmount > 0
                ? <span><b>{inr(bill.totalPayable)} payable now</b><span className="sub" style={{ display: 'block' }}>Previous pending {inr(bill.previousAmount)} ({bill.previousMonths} {unit}{bill.previousMonths === 1 ? '' : 's'}) + Current {unit} {inr(bill.currentAmount)} = {inr(bill.totalPayable)}</span></span>
                : isPending
                ? <span><b>{inr(bill.totalPayable)} payable now</b><span className="sub" style={{ display: 'block' }}>{bill.status === 'current' ? 'Current month' : 'Current ' + unit + ' pending'}</span></span>
                : <span><b>{inr(row.nextAmount)}</b><span className="sub" style={{ display: 'block' }}>next {unit} due</span></span>}</td>
              <td data-label="Total Outstanding"><span><b>{inr(row.totalOutstanding)}</b><span className="sub" style={{ display: 'block' }}>{row.remainingMonths} {unit}{row.remainingMonths === 1 ? '' : 's'} remaining</span></span></td>
              <td data-label="Due Date">{fmtDate(bill.currentDue || row.oldest.due)}</td>
              <td data-label="Status"><span className={'pill ' + (bill.status === 'overdue' ? 'overdue' : bill.status === 'current' ? 'current' : 'unpaid')}>{bill.status === 'current' ? 'current month' : bill.status === 'overdue' ? 'previous pending' : 'upcoming'}</span></td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                {onProfile && <button className="btn small ghost" onClick={() => onProfile(p.id)}>Profile</button>}
                <button className="btn small" onClick={() => onPay(row.oldest)}>Collect</button>
                <a className="btn small navy" href={waLink(row.oldest)} target="_blank" rel="noreferrer">WhatsApp Reminder</a>
              </div></td>
            </tr>
          );
        })}
      </tbody>
    </table></div>
  );
}

function InvoiceTable({ list, person, paidOf, statusOf, waLink, onPay, onDoc, empty, onProfile, billOf, onEdit, onDelete }) {
  if (!list.length) return <p style={{ color: '#64748b' }}>{empty}</p>;
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Invoice</th><th>Name</th><th>Due Date</th><th>Balance</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        {list.map((inv) => {
          const p = person(inv.personId);
          const bal = Math.max(0, inv.amount - paidOf(inv.id));
          const st = statusOf(inv);
          const bill = billOf ? billOf(inv.personId) : null;
          const isCurrentBill = bill && bal > 0 && bill.currentInvoices.some((i) => i.id === inv.id);
          return (
            <tr key={inv.id}>
              <td data-label="Invoice"><span><b>{inv.number}</b><span className="sub" style={{ display: 'block' }}>{inv.title}</span>{isCurrentBill && bill.previousAmount > 0 && <span className="sub" style={{ display: 'block', fontWeight: 700, color: '#c62828' }}>Current bill: Previous {inr(bill.previousAmount)} + Current {inr(bill.currentAmount)} = {inr(bill.totalPayable)} payable</span>}</span></td>
              <td data-label="Name"><span>{onProfile ? <button type="button" className="name-link" onClick={() => onProfile(p.id)}>{p.name}</button> : p.name}<span className="sub" style={{ display: 'block' }}>{p.kind === 'client' ? 'Agency Client' : 'Institute Student'}</span></span></td>
              <td data-label="Due Date">{fmtDate(inv.due)}</td>
              <td data-label="Balance"><span><b>{inr(bal)}</b><span className="sub" style={{ display: 'block' }}>of {inr(inv.amount)}</span></span></td>
              <td data-label="Status"><span className={'pill ' + st}>{st === 'current' ? 'current month' : st === 'overdue' ? 'previous pending' : st}</span></td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                <button className="btn small ghost" onClick={() => onDoc(inv)}>Invoice</button>
                {bal > 0 && <button className="btn small" onClick={() => onPay(inv)}>Collect</button>}
                {bal > 0 && <a className="btn small navy" href={waLink(inv)} target="_blank" rel="noreferrer">WhatsApp Reminder</a>}
                {onEdit && <button className="btn small ghost" onClick={() => onEdit(inv)}>✏️ {p.kind === 'client' ? 'Edit Invoice' : 'Edit Instalment'}</button>}
                {onDelete && <button className="btn small ghost red" onClick={() => onDelete(inv)}>{p.kind === 'client' ? 'Delete Invoice' : 'Delete Instalment'}</button>}
              </div></td>
            </tr>
          );
        })}
      </tbody>
    </table></div>
  );
}

const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

function PeopleList({ kind, data, personStats, onAdd, onInvoice, onProfile, selectedCategory, setSelectedCategory, onAddCategory }) {
  const [filter, setFilter] = useState('All');
  const isStudent = kind === 'student';
  const all = data.people.filter((p) => p.kind === kind);

  if (!selectedCategory) {
    const cats = isStudent ? categoriesOf(data) : clientCategoriesOf(data);
    const totalActive = all.filter((p) => studentStatus(p) === 'Active').length;
    const totalCompleted = all.length - totalActive;
    return (
      <>
        <div className="row between">
          <h2 style={{ margin: 0 }}>{isStudent ? 'Students' : 'Clients'} by Category</h2>
          <div className="actions">
            <button className="btn ghost" onClick={onAddCategory}>+ Add Category</button>
            <button className="btn" onClick={() => onAdd()}>+ Add {isStudent ? 'Student' : 'Client'}</button>
          </div>
        </div>
        {!isStudent && <p className="sub" style={{ marginTop: 8 }}>{all.length} client(s) · {all.filter((p) => billingType(p) === 'Monthly').length} monthly · {all.filter((p) => billingType(p) === 'One-Time').length} one-time · {totalActive} active · {totalCompleted} completed. Tap a category to see only its clients.</p>}
        {isStudent && <p className="sub" style={{ marginTop: 8 }}>{all.length} student(s) · {totalActive} active · {totalCompleted} completed · <b style={{ color: missingAadharCount(all) ? '#c62828' : '#0a7d42' }}>{missingAadharCount(all)} Aadhar missing</b>. Tap a category to see only its students.</p>}
        <div style={{ height: 14 }} />
        <div className="category-grid">
          {cats.map((cat) => {
            const list = all.filter((p) => (isStudent ? inferCategory(p) : inferClientCategory(p)).toLowerCase() === cat.toLowerCase());
            const active = list.filter((p) => studentStatus(p) === 'Active').length;
            const completed = list.length - active;
            const outstanding = list.reduce((sum, p) => sum + Math.max(0, personStats(p.id).remaining), 0);
            return (
              <article className="category-card" key={cat} onClick={() => { setSelectedCategory(cat); setFilter('All'); }} role="button" tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedCategory(cat); setFilter('All'); } }}
                aria-label={`Open ${cat} ${isStudent ? 'students' : 'clients'}`}>
                <div className="profile-head">
                  <div className="avatar" aria-hidden="true">{initials(cat)}</div>
                  <div className="profile-title"><h3>{cat}</h3><div className="sub">{list.length} {isStudent ? 'student(s)' : 'client(s)'}</div></div>
                  <span className="chev" aria-hidden="true">›</span>
                </div>
                <div className="money-row">
                  {isStudent ? <><div><span>Students</span><b>{list.length}</b></div><div><span>Active</span><b className="green">{active}</b></div><div><span>Completed</span><b>{completed}</b></div></> : <><div><span>Clients</span><b>{list.length}</b></div><div><span>Monthly</span><b className="green">{list.filter((p) => billingType(p) === 'Monthly').length}</b></div><div><span>One-Time</span><b>{list.filter((p) => billingType(p) === 'One-Time').length}</b></div></>}
                </div>
                {!isStudent && <div className="row between"><span className="sub">Active / Completed</span><b>{active} / {completed}</b></div>}
                <div className="row between"><span className="sub">Total outstanding</span><b className={outstanding > 0 ? 'red' : 'green'}>{inr(outstanding)}</b></div>
              </article>
            );
          })}
        </div>
      </>
    );
  }

  const inCategory = all.filter((p) => (isStudent ? inferCategory(p) : inferClientCategory(p)).toLowerCase() === selectedCategory.toLowerCase());
  const list = filter === 'All' ? inCategory : filter === 'Aadhar Missing' ? inCategory.filter((p) => !hasAadhar(p)) : (filter === 'Monthly' || filter === 'One-Time') ? inCategory.filter((p) => billingType(p) === filter) : inCategory.filter((p) => studentStatus(p) === filter);
  const counts = { All: inCategory.length, Monthly: inCategory.filter((p) => billingType(p) === 'Monthly').length, 'One-Time': inCategory.filter((p) => billingType(p) === 'One-Time').length, Active: inCategory.filter((p) => studentStatus(p) === 'Active').length, Completed: inCategory.filter((p) => studentStatus(p) === 'Completed').length, 'Aadhar Missing': missingAadharCount(inCategory) };
  return (
    <>
      {(
        <div className="row between" style={{ marginBottom: 14 }}>
          <button className="btn ghost" onClick={() => setSelectedCategory(null)}>← Back to Categories</button>
          <button className="btn ghost" onClick={onAddCategory}>+ Add Category</button>
        </div>
      )}
      <div className="row between">
        <h2 style={{ margin: 0 }}>{selectedCategory}</h2>
        <button className="btn" onClick={() => onAdd(selectedCategory)}>+ Add {isStudent ? 'Student' : 'Client'}</button>
      </div>
      <p className="sub" style={{ marginTop: 8 }}>{isStudent ? `${counts.All} student(s) in this category · ${counts.Active} active · ${counts.Completed} completed. ` : `${counts.All} client(s) in this category · ${counts.Monthly} monthly · ${counts['One-Time']} one-time · ${counts.Active} active · ${counts.Completed} completed. `}Tap any profile to see only that {isStudent ? "student's" : "client's"} fees, instalments and payments.</p>
      {(
        <div className="filter-row" role="group" aria-label="Filter by type and status">
          {(isStudent ? ['All', 'Active', 'Completed', 'Aadhar Missing'] : ['All', 'Monthly', 'One-Time', 'Active', 'Completed']).map((f) => (
            <button key={f} type="button" className={'filter-btn' + (filter === f ? ' active' : '')} onClick={() => setFilter(f)}>{f} ({counts[f]})</button>
          ))}
        </div>
      )}
      <div style={{ height: 14 }} />
      {list.length === 0 ? <p style={{ color: '#64748b' }}>{`No ${filter === 'All' ? '' : filter.toLowerCase() + ' '}${isStudent ? 'students' : 'clients'} in ${selectedCategory} yet.`}</p> : (
        <div className="profile-grid">
          {list.map((p) => {
            const st = personStats(p.id);
            return (
              <article className="profile-card" key={p.id} onClick={() => onProfile(p.id)} role="button" tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onProfile(p.id); } }}
                aria-label={`Open profile of ${p.name}`}>
                <div className="profile-head">
                  <div className="avatar" aria-hidden="true">{initials(p.name)}</div>
                  <div className="profile-title">
                    <h3>{p.name}</h3>
                    <div className="sub">{p.course || (isStudent ? 'Student' : 'Client')}{p.batch ? ' · ' + p.batch + ' batch' : ''}{isStudent && durationLabel(p) ? ' · ' + durationLabel(p) : ''}</div>
                    {(p.address || p.phone) && <div className="sub">{p.address || ''}{p.phone ? ' · ' + p.phone : ''}</div>}
                  </div>
                  <span className="chev" aria-hidden="true">›</span>
                </div>
                {<div className="tag-row"><span className="tag">{isStudent ? inferCategory(p) : inferClientCategory(p)}</span>{!isStudent && <span className="tag">{billingType(p)}</span>}<span className={'pill ' + (studentStatus(p) === 'Completed' ? 'completed' : 'active-status')}>{studentStatus(p)}</span>{isStudent && <span className={'pill ' + (hasAadhar(p) ? 'paid' : 'overdue')}>{aadharBadge(p)}</span>}</div>}
                <div className="money-row">
                  <div><span>Total</span><b>{inr(st.total)}</b></div>
                  <div><span>Paid</span><b className="green">{inr(st.paid)}</b></div>
                  <div><span>Remaining</span><b className={st.remaining > 0 ? 'red' : 'green'}>{inr(st.remaining)}</b></div>
                </div>
                {isStudent && st.instalments.total > 0 && <div className="sub" style={{ marginTop: 8, fontWeight: 600 }}>{instalmentLabel(st)}</div>}
                {isStudent && (() => { const prog = trackingProgress(p, coursesOf(data)); return prog.total > 0 ? <div style={{ marginTop: 8 }}><div className="row between"><span className="sub" style={{ fontWeight: 700 }}>📚 Course progress</span><b style={{ color: '#0b3d91' }}>{prog.pct}%</b></div><div className="progress" aria-label={`Course ${prog.pct}% completed`} style={{ marginTop: 4 }}><i style={{ width: prog.pct + '%' }} /></div><div className="sub" style={{ marginTop: 4 }}>{prog.completed}/{prog.total} topics completed · {prog.remaining} remaining</div></div> : null; })()}
                <div className="progress" aria-label={`${st.pct}% paid`}><i style={{ width: st.pct + '%' }} /></div>
                <div className="row between profile-foot">
                  <span className="sub">{st.pct}% paid{st.credit > 0 ? ' · Advance ' + inr(st.credit) : st.bill && st.bill.totalPayable > 0 ? ` · Current bill ${inr(st.bill.totalPayable)}${st.bill.previousAmount > 0 ? ' (incl. previous pending)' : ''} · ${fmtDate(st.bill.currentDue)}` : st.total > 0 ? ' · Fully paid ✓' : ' · No invoice yet'}</span>
                  <button className="btn small navy" onClick={(e) => { e.stopPropagation(); onInvoice(p); }}>+ New Invoice</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

function PersonProfile({ p, st, tracking, onToggleTopic, onAddTopic, paidOf, statusOf, waLink, back, onInvoice, onPay, onDoc, onReceipt, onDeletePayment, onEditPayment, onToggleStatus, onEdit, onCertificate, upiId, onAskReview, onEditInvoice, onDeleteInvoice, onEditInstalments }) {
  const isStudent = p.kind !== 'client';
  const [showAadhar, setShowAadhar] = useState(false);
  const [newTopic, setNewTopic] = useState('');
  return (
    <>
      <div className="row between no-print">
        <button className="btn ghost" onClick={back}>← Back to {isStudent ? 'Students' : 'Clients'}</button>
        <div className="actions">
          {<button className="btn ghost" onClick={onToggleStatus}>{studentStatus(p) === 'Completed' ? 'Mark Active Again' : 'Mark Completed'}</button>}
          {isStudent && onCertificate && <button className="btn ghost" onClick={onCertificate}>🎓 Certificate</button>}
          {onAskReview && p.phone && <button className="btn ghost" onClick={onAskReview}>⭐ Ask for Review</button>}
          {upiId && st.remaining > 0 && <CopyUpiButton upiId={upiId} amount={st.remaining} />}
          {isStudent && onEditInstalments && <button className="btn navy" onClick={onEditInstalments}>✏️ Edit Instalments</button>}
          <button className="btn navy" onClick={onEdit}>Edit Profile</button>
          <button className="btn" onClick={onInvoice}>+ New Invoice</button>
        </div>
      </div>
      <section className="profile-hero">
        <div className="avatar big" aria-hidden="true">{initials(p.name)}</div>
        <div className="profile-hero-info">
          <div className="k">{isStudent ? 'Institute Student' : 'Agency Client'}</div>
          <h1>{p.name}</h1>
          <p>{p.course || (isStudent ? 'Student' : 'Client')}{p.batch ? ' · ' + p.batch + ' batch' : ''}{isStudent && durationLabel(p) ? ' · ' + durationLabel(p) : ''}</p>
          <p className="hero-sub">{[p.studentId ? 'Student ID: ' + p.studentId : '', p.address, p.phone, p.startDate ? 'Started ' + fmtDate(p.startDate) : ''].filter(Boolean).join(' · ')}</p>
          {<div className="tag-row hero-tags"><span className="tag light">{isStudent ? inferCategory(p) : inferClientCategory(p)}</span>{!isStudent && <span className="tag light">{billingType(p)}</span>}<span className={'pill ' + (studentStatus(p) === 'Completed' ? 'completed' : 'active-status')}>{studentStatus(p)}</span>{isStudent && <span className={'pill ' + (hasAadhar(p) ? 'paid' : 'overdue')}>{aadharBadge(p)}</span>}</div>}
          {isStudent && (
            <p className="hero-sub" style={{ marginTop: 8 }}>
              Aadhar Number: <b>{hasAadhar(p) ? (showAadhar ? formatAadhar(p.aadharNumber) : maskAadhar(p.aadharNumber)) : 'Not added yet — Edit Profile se add karo'}</b>
              {hasAadhar(p) && <button type="button" className="btn small ghost" style={{ marginLeft: 10 }} onClick={() => setShowAadhar(!showAadhar)}>{showAadhar ? 'Hide' : 'Show'}</button>}
            </p>
          )}
        </div>
      </section>
      <div className="cards">
        <div className="card"><div className="k">Total {isStudent ? 'Fees' : 'Billed'}</div><div className="v">{inr(st.total)}</div><div className="s">{isStudent && st.instalments.total > 0 ? instalmentLabel(st) : st.invs.length + ' invoice(s)'}</div></div>
        <div className="card"><div className="k">Paid</div><div className="v green">{inr(st.paid)}</div><div className="s">{st.pct}% of total</div></div>
        <div className="card"><div className="k">Remaining</div><div className={'v ' + (st.remaining > 0 ? 'red' : 'green')}>{inr(st.remaining)}</div><div className="s">{st.remaining > 0 ? 'Balance to collect' : st.credit > 0 ? 'Advance / credit ' + inr(st.credit) : 'Fully paid ✓'}</div></div>
        <div className="card"><div className="k">Current Bill</div><div className="v" style={{ fontSize: 'clamp(19px,4vw,24px)' }}>{st.bill && st.bill.totalPayable > 0 ? inr(st.bill.totalPayable) : '—'}</div><div className="s">{st.bill && st.bill.previousAmount > 0 ? `Previous pending ${inr(st.bill.previousAmount)} + Current month ${inr(st.bill.currentAmount)} = ${inr(st.bill.totalPayable)} payable` : st.bill && st.bill.currentDue ? (st.bill.status === 'current' ? 'Current month · ' : st.bill.status === 'overdue' ? 'Overdue · ' : 'Due ') + fmtDate(st.bill.currentDue) : 'Nothing due'}</div></div>
      </div>
      <div className="progress-wrap">
        <div className="row between"><b>Payment progress</b><span>{st.pct}% paid</span></div>
        <div className="progress large"><i style={{ width: st.pct + '%' }} /></div>
      </div>
      {isStudent && tracking && tracking.total > 0 && (
        <>
          <div className="row between" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ margin: 0 }}>📚 Course Tracking — {tracking.courseTitle}</h2>
            <span className="pill paid">{tracking.pct}% completed</span>
          </div>
          <p className="sub" style={{ marginTop: 6 }}>{courseProgressLabel(tracking)} · {tracking.remaining} topic(s) remaining. Jo topic padha diya, uspar tick kar do — progress student portal par bhi dikhega.</p>
          <div className="progress large" aria-label={`Course ${tracking.pct}% completed`} style={{ margin: '10px 0 14px' }}><i style={{ width: tracking.pct + '%' }} /></div>
          <div className="ios-list" style={{ marginBottom: 14 }}>
            {tracking.topics.map((t) => (
              <label key={t.title} className="course-topic-row" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 14px', cursor: 'pointer', minHeight: 48 }}>
                <input type="checkbox" checked={t.done} onChange={() => onToggleTopic && onToggleTopic(t.title)} style={{ width: 22, height: 22, marginTop: 1, flexShrink: 0 }} aria-label={`Mark completed: ${t.title}`} />
                <span style={{ textDecoration: t.done ? 'line-through' : 'none', color: t.done ? '#64748b' : 'inherit', fontWeight: t.done ? 400 : 600 }}>{t.title}{t.custom && <span className="tag" style={{ marginLeft: 8 }}>Custom</span>}{t.done && <span className="pill paid" style={{ marginLeft: 8 }}>Completed ✓</span>}</span>
              </label>
            ))}
          </div>
          <form className="row no-print" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 20 }} onSubmit={(e) => { e.preventDefault(); if (newTopic.trim() && onAddTopic) { onAddTopic(newTopic.trim()); setNewTopic(''); } }}>
            <input value={newTopic} onChange={(e) => setNewTopic(e.target.value)} placeholder="Add custom topic for this student" style={{ flex: '1 1 240px', minHeight: 48, fontSize: 16 }} maxLength={160} />
            <button className="btn navy" type="submit" disabled={!newTopic.trim()}>+ Add Topic</button>
          </form>
        </>
      )}
      <div className="row between no-print" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ margin: 0 }}>{isStudent ? 'Instalment Schedule' : 'Invoice Schedule'}{isStudent && st.instalments.total > 0 ? ' — ' + instalmentLabel(st) : ''}</h2>
        {isStudent && onEditInstalments && <button className="btn navy" onClick={onEditInstalments}>✏️ Edit Instalments</button>}
      </div>
      {isStudent && <p className="sub" style={{ marginTop: 6 }}>Total fees, instalments ki tadaad ya monthly amount badalna ho toh <b>Edit Instalments</b> dabao. Sirf ek instalment ka amount/date badalna ho toh usi row mein <b>✏️ Edit Instalment</b> dabao.</p>}
      <div style={{ height: 10 }} />
      {st.invs.length === 0 ? <p style={{ color: '#64748b' }}>No {isStudent ? 'instalments' : 'invoices'} yet for {p.name}. {isStudent ? 'Use ✏️ Edit Instalments to set total fees and number of instalments, or + New Invoice.' : 'Use + New Invoice to add fees.'}</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Invoice</th><th>Due Date</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{st.invs.map((inv) => {
            const paid = paidOf(inv.id); const bal = Math.max(0, inv.amount - paid); const status = statusOf(inv);
            return (
              <tr key={inv.id}>
                <td data-label="Invoice"><span><b>{inv.number}</b><span className="sub" style={{ display: 'block' }}>{inv.title}</span></span></td>
                <td data-label="Due Date">{fmtDate(inv.due)}</td>
                <td data-label="Amount">{inr(inv.amount)}</td>
                <td data-label="Paid"><b className="green">{inr(paid)}</b></td>
                <td data-label="Balance"><b className={bal > 0 ? 'red' : 'green'}>{inr(bal)}</b></td>
                <td data-label="Status"><span className={'pill ' + status}>{status === 'current' ? 'current month' : status === 'overdue' ? 'previous pending' : status}</span></td>
                <td data-label="Actions" className="cell-actions"><div className="actions">
                  <button className="btn small ghost" onClick={() => onDoc(inv)}>Invoice</button>
                  {bal > 0 && <button className="btn small" onClick={() => onPay(inv)}>Collect</button>}
                  {bal > 0 && <a className="btn small navy" href={waLink(inv)} target="_blank" rel="noreferrer">WhatsApp</a>}
                  {onEditInvoice && <button className="btn small ghost" onClick={() => onEditInvoice(inv)}>✏️ {isStudent ? 'Edit Instalment' : 'Edit Invoice'}</button>}
                  {onDeleteInvoice && <button className="btn small ghost red" onClick={() => onDeleteInvoice(inv)}>{isStudent ? 'Delete Instalment' : 'Delete Invoice'}</button>}
                </div></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      <h2>Payment History</h2>
      {st.payments.length === 0 ? <p style={{ color: '#64748b' }}>No payments recorded yet for {p.name}.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Receipt</th><th>For</th><th>Amount</th><th>Date</th><th>Method</th><th>Actions</th></tr></thead>
          <tbody>{st.payments.map((pay) => {
            const inv = st.invs.find((i) => i.id === pay.invoiceId) || {};
            return (
              <tr key={pay.id}>
                <td data-label="Receipt"><b>{pay.receipt}</b></td>
                <td data-label="For"><span>{inv.number}<span className="sub" style={{ display: 'block' }}>{inv.title}</span></span></td>
                <td data-label="Amount"><b>{inr(pay.amount)}</b></td>
                <td data-label="Date">{fmtDate(pay.date)}</td>
                <td data-label="Method">{pay.method || '—'}</td>
                <td data-label="Actions" className="cell-actions"><div className="actions"><button className="btn small ghost" onClick={() => onReceipt(pay, inv)}>View Receipt</button>{onEditPayment && <button className="btn small ghost" onClick={() => onEditPayment(pay)}>Edit</button>}{onDeletePayment && <button className="btn small ghost red" onClick={() => onDeletePayment(pay)}>Delete</button>}</div></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}

function CategoryForm({ save, close, kind }) {
  const [name, setName] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) save(name.trim()); }}>
      <h3>Add New Category</h3>
      <p className="sub" style={{ marginTop: 6 }}>The new category will appear on the {kind === 'client' ? 'Clients' : 'Students'} page. You can then add {kind === 'client' ? 'clients' : 'students'} into it.</p>
      <label>Category Name *</label><input required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'client' ? 'e.g. SEO Services' : 'e.g. Video Editing'} />
      <div className="form-actions">
        <button className="btn" type="submit">Add Category</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function PersonForm({ kind, save, close, categories = DEFAULT_CATEGORIES, presetCategory, initial, preset, initialStats }) {
  const editing = Boolean(initial && initial.id);
  const initialCategory = editing ? (kind === 'client' ? inferClientCategory(initial) : inferCategory(initial)) : '';
  const presetCat = !editing && preset && preset.category ? preset.category : '';
  const extraCategory = initialCategory || presetCat;
  const categoryOptions = extraCategory && !categories.some((c) => c.toLowerCase() === extraCategory.toLowerCase()) ? [extraCategory, ...categories] : categories;
  const [f, setF] = useState(editing ? {
    kind, name: initial.name || '', phone: initial.phone || '', studentId: initial.studentId || '', aadharNumber: initial.aadharNumber || '', course: initial.course || '',
    durationMonths: durationMonths(initial) || '', batch: initial.batch || '', address: initial.address || '',
    totalFees: initialStats && initialStats.total > 0 ? initialStats.total : '',
    instalmentCount: initial.instalmentCount || (initialStats && initialStats.invs.length) || '',
    startDate: initial.startDate || todayISO(), category: initialCategory || categories[0] || 'Web Development',
    status: studentStatus(initial), billingType: billingType(initial),
  } : {
    kind,
    name: (preset && preset.name) || '', phone: (preset && preset.phone) || '', studentId: '', aadharNumber: (preset && preset.aadharNumber) || '',
    course: (preset && preset.course) || '', durationMonths: '', totalFees: (preset && preset.totalFees) || '', instalmentCount: (preset && preset.instalmentCount) || '',
    batch: (preset && preset.batch) || '', address: (preset && preset.address) || '',
    startDate: todayISO(),
    category: presetCat || presetCategory || categories[0] || 'Web Development',
    status: 'Active', billingType: 'One-Time',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const feeTotal = Math.round(Number(f.totalFees) || 0);
  const feeCount = Math.min(60, Math.max(0, Math.round(Number(f.instalmentCount) || 0)));
  const feeSplit = kind === 'student' && feeTotal > 0 && feeCount >= 1 ? splitInstalments(feeTotal, feeCount) : [];
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!f.name.trim()) return; const aad = normalizeAadhar(f.aadharNumber); if (kind === 'student' && aad && !isValidAadhar(aad)) { window.alert('Please enter a valid 12-digit Aadhar number (XXXX XXXX XXXX), or leave it blank.'); return; } const payload = { ...f, name: f.name.trim(), phone: (f.phone || '').trim(), studentId: (f.studentId || '').trim(), aadharNumber: kind === 'student' ? aad : '', course: (f.course || '').trim(), batch: (f.batch || '').trim(), address: (f.address || '').trim() }; if (kind === 'student') { const n = Math.round(Number(f.durationMonths)); if (Number.isFinite(n) && n > 0) payload.durationMonths = n; else delete payload.durationMonths; const tf = Math.round(Number(f.totalFees)); const ic = Math.min(60, Math.round(Number(f.instalmentCount))); if (tf > 0 && !(ic >= 1)) { window.alert('Please enter Number of Instalments (e.g. 2, 3, 5 or 6) for the total fees.'); return; } if (ic >= 1 && !(tf > 0)) { window.alert('Please enter Total Fees for the instalments.'); return; } payload.totalFees = tf > 0 ? tf : 0; if (ic >= 1) payload.instalmentCount = ic; else delete payload.instalmentCount; } else { delete payload.durationMonths; delete payload.totalFees; delete payload.instalmentCount; } save(payload); }}>
      <h3>{editing ? 'Edit' : 'Add'} {kind === 'student' ? 'Student' : 'Client'}{editing ? ' Profile' : ''}</h3>
      <label>Full Name *</label><input required value={f.name} onChange={set('name')} placeholder="e.g. Student Name" />
      <label>WhatsApp Number</label><input type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile number" />
      {<><label>{kind === 'student' ? 'Category' : 'Service Category'} *</label><select value={f.category} onChange={set('category')} required>{categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}</select></>}
      {kind === 'client' && <><label>Billing Type *</label><select value={f.billingType} onChange={set('billingType')} required><option>One-Time</option><option>Monthly</option></select></>}
      <label>{kind === 'student' ? 'Course Name' : 'Service'}</label><input value={f.course} onChange={set('course')} placeholder={kind === 'student' ? 'e.g. Full Stack (MERN Stack)' : 'e.g. Website Design'} />
      {<><label>Status</label><select value={f.status} onChange={set('status')}><option>Active</option><option>Completed</option></select></>}
      {kind === 'student' && <><label>Course Duration (months)</label><input type="number" inputMode="numeric" min="1" max="60" step="1" value={f.durationMonths} onChange={set('durationMonths')} placeholder="e.g. 6" /></>}
      {kind === 'student' && (
        <>
          <div className="grid2">
            <div><label>Total Fees (Rs.)</label><input type="number" inputMode="numeric" min="1" step="1" value={f.totalFees} onChange={set('totalFees')} placeholder="e.g. 15000" /></div>
            <div><label>Number of Instalments</label><input type="number" inputMode="numeric" min="1" max="60" step="1" value={f.instalmentCount} onChange={set('instalmentCount')} placeholder="e.g. 2, 3, 5 or 6" /></div>
          </div>
          {feeSplit.length > 0
            ? <p className="sub" style={{ marginTop: 6 }}>{feeCount} instalment{feeCount === 1 ? '' : 's'}: {feeSplit.map((a, i) => `${inr(a)} (${fmtDate(addMonthsISO(f.startDate || todayISO(), i))})`).join(' · ')} — admission date se monthly.{editing ? ' Total ya instalments badalne par schedule dobara banegi, payments safe rahenge.' : ' Save karte hi schedule ban jayegi.'}</p>
            : <p className="sub" style={{ marginTop: 6 }}>Har student ke instalments alag ho sakte hain — kisi ke 2, kisi ke 3, 5 ya 6. Total Fees + Number of Instalments bharo, schedule admission date se monthly ban jayegi.</p>}
        </>
      )}
      <><label>{kind === 'student' ? 'Batch' : 'Group / Batch'}</label><input value={f.batch} onChange={set('batch')} placeholder={kind === 'student' ? 'Morning / Evening' : 'e.g. Monthly Clients'} /></>
      {kind === 'student' && <><label>Student ID (for Student Portal login)</label><input value={f.studentId} onChange={set('studentId')} placeholder="e.g. WD004" /></>}
      {kind === 'student' && <><label>Aadhar Number</label><input inputMode="numeric" autoComplete="off" value={formatAadhar(f.aadharNumber)} onChange={(e) => setF({ ...f, aadharNumber: normalizeAadhar(e.target.value) })} placeholder="XXXX XXXX XXXX (12 digits)" maxLength={14} /><span className="sub" style={{ display: 'block', marginTop: 4 }}>Har student ka Aadhar number admission par zaroor lo. Ye sirf admin ko dikhega — invoice, receipt, WhatsApp ya student portal par nahi jayega.</span></>}
      <label>{kind === 'student' ? 'Admission Date' : 'Start Date'}</label><input type="date" value={f.startDate} onChange={set('startDate')} />
      <label>Address</label><input value={f.address} onChange={set('address')} placeholder="Area, Mumbra" />
      <div className="form-actions">
        <button className="btn" type="submit">{editing ? 'Save Changes' : 'Save'}</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function InvoiceForm({ data, presetPerson, save, close }) {
  const firstPerson = data.people.find((x) => x.id === presetPerson) || data.people[0];
  const [f, setF] = useState({ personId: (firstPerson && firstPerson.id) || '', title: '', amount: '', due: (firstPerson && isValidISODate(firstPerson.startDate) ? firstPerson.startDate : todayISO()), count: 1 });
  const set = (k) => (e) => {
    if (k === 'personId') {
      const p = data.people.find((x) => x.id === Number(e.target.value));
      setF({ ...f, personId: e.target.value, due: p && isValidISODate(p.startDate) ? p.startDate : f.due });
    } else setF({ ...f, [k]: e.target.value });
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); const amt = Math.round(Number(f.amount)); if (!f.personId || !(amt > 0) || !f.due) return; save({ personId: Number(f.personId), title: f.title.trim(), amount: amt, due: f.due }, Math.min(60, Math.max(1, Math.round(Number(f.count) || 1)))); }}>
      <h3>New Invoice / Fee Bill</h3>
      <label>Student / Client</label>
      <select value={f.personId} onChange={set('personId')} required>
        {data.people.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.kind === 'client' ? 'Client' : 'Student'})</option>)}
      </select>
      <label>Title *</label><input required value={f.title} onChange={set('title')} placeholder="e.g. Web Development Course Fees" />
      <div className="grid2">
        <div><label>Total Amount (Rs.) *</label><input required type="number" inputMode="numeric" min="1" value={f.amount} onChange={set('amount')} /></div>
        <div><label>Monthly Instalments</label><input type="number" inputMode="numeric" min="1" max="24" value={f.count} onChange={set('count')} /></div>
      </div>
      <label>First Due Date (admission date — instalments monthly same date)</label><input type="date" value={f.due} onChange={set('due')} required />
      <div className="form-actions">
        <button className="btn" type="submit">Create Invoice</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function PaymentForm({ inv, person, balance, save, close }) {
  const [amt, setAmt] = useState(balance);
  const [method, setMethod] = useState('Cash');
  return (
    <form onSubmit={(e) => { e.preventDefault(); const a = Math.round(Number(amt)); if (!(a > 0) || a > balance) { window.alert('Amount must be between Rs. 1 and the balance ' + inr(balance) + '. Overpayment is not allowed.'); return; } save(a, method); }}>
      <h3>Collect Payment</h3>
      <p style={{ color: '#64748b', marginTop: 6 }}>{person.name} · {inv.number} · Total balance {inr(balance)} (extra amount next instalments mein adjust ho jayega)</p>
      <label>Amount (Rs.) *</label><input required type="number" inputMode="numeric" min="1" max={balance} value={amt} onChange={(e) => setAmt(e.target.value)} />
      <label>Method</label>
      <select value={method} onChange={(e) => setMethod(e.target.value)}>
        <option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option><option>Other</option>
      </select>
      <div className="form-actions">
        <button className="btn" type="submit">Record &amp; Make Receipt</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function EditPaymentForm({ pay, personName, save, close }) {
  const [amt, setAmt] = useState(pay.amount);
  const [date, setDate] = useState(pay.date || todayISO());
  const [method, setMethod] = useState(pay.method || 'Cash');
  return (
    <form onSubmit={(e) => { e.preventDefault(); const a = Math.round(Number(amt)); if (!(a > 0)) { window.alert('Amount must be at least Rs. 1.'); return; } if (!date) { window.alert('Please select the payment date.'); return; } save(a, date, method); }}>
      <h3>Edit Payment</h3>
      <p style={{ color: '#64748b', marginTop: 6 }}>{personName} · {pay.receipt} · Balance will update automatically.</p>
      <label>Amount (Rs.) *</label><input required type="number" inputMode="numeric" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} />
      <label>Payment Date *</label><input required type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <label>Method</label>
      <select value={method} onChange={(e) => setMethod(e.target.value)}>
        <option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option><option>Other</option>
      </select>
      <div className="form-actions">
        <button className="btn" type="submit">Save Changes</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

// Edit ONE instalment (student) / invoice (client): amount + due date.
// Payments stay untouched; balance/status recalculate via waterfall.
function EditInvoiceForm({ inv, personName, isStudent, save, close }) {
  const noun = isStudent ? 'Instalment' : 'Invoice';
  const [title, setTitle] = useState(inv.title || '');
  const [amt, setAmt] = useState(inv.amount);
  const [due, setDue] = useState(inv.due || todayISO());
  return (
    <form onSubmit={(e) => { e.preventDefault(); const a = Math.round(Number(amt)); if (!title.trim()) { window.alert('Please enter the ' + noun.toLowerCase() + ' title.'); return; } if (!(a > 0)) { window.alert('Amount must be at least Rs. 1.'); return; } if (!isValidISODate(due)) { window.alert('Please select a valid due date.'); return; } save(title.trim(), a, due); }}>
      <h3>✏️ Edit {noun}</h3>
      <p style={{ color: '#64748b', marginTop: 6 }}>{personName} · {inv.number} · Sirf ye {noun.toLowerCase()} badlegi — amount aur due date. Balance aur status khud update ho jayenge, payments waise ke waise rahenge.</p>
      <label>{noun} Amount (Rs.) *</label><input required autoFocus type="number" inputMode="numeric" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="e.g. 1500" />
      <label>Due Date *</label><input required type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      <label>Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Course Fees (1/6)" />
      <div className="form-actions">
        <button className="btn" type="submit">Save {noun}</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

// Edit Instalments (student profile): total fees + number of instalments +
// monthly amount, teeno ek dusre se sync. Monthly badlo toh total =
// monthly x count; total/count badlo toh monthly = total / count (last
// instalment adjust, sum exact). Save par poori schedule admission date se
// monthly regenerate hoti hai; payments preserve, waterfall reallocates.
function EditInstalmentsForm({ p, st, save, close }) {
  const initCount = p.instalmentCount || st.invs.length || durationMonths(p) || 6;
  const [total, setTotal] = useState(st.total || '');
  const [months, setMonths] = useState(initCount);
  const [monthly, setMonthly] = useState(st.total > 0 ? instalmentPlan({ total: st.total, count: initCount, changed: 'total' }).monthly : '');
  const t = Math.round(Number(total) || 0);
  const m = Math.min(60, Math.max(1, Math.round(Number(months) || 1)));
  const amounts = t > 0 ? splitInstalments(t, m) : [];
  const start = isValidISODate(p.startDate) ? p.startDate : (st.invs.length && isValidISODate(st.invs[0].due) ? st.invs[0].due : todayISO());
  const remaining = Math.max(0, t - st.paid);
  const onTotal = (v) => { setTotal(v); const plan = instalmentPlan({ total: v, count: months, changed: 'total' }); setMonthly(plan.monthly || ''); };
  const onMonths = (v) => { setMonths(v); const plan = instalmentPlan({ total, count: v, changed: 'count' }); setMonthly(plan.monthly || ''); };
  const onMonthly = (v) => { setMonthly(v); const plan = instalmentPlan({ count: months, monthly: v, changed: 'monthly' }); setTotal(plan.total || ''); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!(t > 0)) { window.alert('Please enter total fees (ya monthly amount).'); return; } save(t, m); }}>
      <h3>✏️ Edit Instalments</h3>
      <p style={{ color: '#64748b', marginTop: 6 }}>{p.name} · Abhi total {inr(st.total)} · {instalmentLabel(st)} · Paid {inr(st.paid)} · Remaining {inr(st.remaining)}</p>
      <div className="grid2">
        <div><label>Total Fees (Rs.) *</label><input required type="number" inputMode="numeric" min="1" value={total} onChange={(e) => onTotal(e.target.value)} placeholder="e.g. 9000" /></div>
        <div><label>Number of Instalments *</label><input required type="number" inputMode="numeric" min="1" max="60" value={months} onChange={(e) => onMonths(e.target.value)} placeholder="e.g. 2, 3, 5 or 6" /></div>
      </div>
      <label>Monthly Amount (Rs.)</label>
      <input type="number" inputMode="numeric" min="1" value={monthly} onChange={(e) => onMonthly(e.target.value)} placeholder="e.g. 1500" />
      <p className="sub" style={{ marginTop: 6 }}>Monthly amount badalne par total khud ban jayega (monthly × instalments). Total ya instalments badalne par monthly khud calculate hoga.</p>
      {t > 0 && (
        <div className="note" style={{ marginTop: 12 }}>
          <b>Preview — nayi schedule:</b> {amounts.map((a, i) => `${inr(a)} (${fmtDate(addMonthsISO(start, i))})`).join(' · ')}
          <br />Total {inr(t)} · {m} instalment{m === 1 ? '' : 's'} · Paid {inr(st.paid)} (preserve rahega) · <b>Remaining {inr(remaining)}</b>
          {st.paid > t && <><br />Paid total se zyada hai — {inr(st.paid - t)} advance/credit dikhega.</>}
        </div>
      )}
      <p className="sub" style={{ marginTop: 10 }}>Save karne par purani schedule nayi schedule se badal jayegi (invoice numbers wahi rahenge, admission date se monthly). Saare payments safe rahenge aur nayi schedule par adjust ho jayenge.</p>
      <div className="form-actions">
        <button className="btn" type="submit">Save Instalments</button>
        <button className="btn ghost" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function Settings({ data, setData }) {
  const [upi, setUpi] = useState(data.settings.upiId || '');
  const [reviewLink, setReviewLink] = useState(data.settings.googleReviewLink || '');
  const [terms, setTerms] = useState(data.settings.terms || '');
  const [saved, setSaved] = useState(false);
  return (
    <>
      <h2>Settings</h2>
      <div className="card settings-card">
        <p><b>{BUSINESS.name}</b><br />{BUSINESS.address}<br />{BUSINESS.phone} · {BUSINESS.website}</p>
        <label>UPI ID (shown on invoices &amp; WhatsApp reminders, with UPI payment link)</label>
        <input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="yourname@upi" />
        {!upi.trim() && <p className="sub" style={{ marginTop: 6 }}>UPI ID is empty right now. Add your UPI ID here and every invoice and WhatsApp reminder will automatically carry a tap-to-pay UPI link.</p>}
        <label>Google Review Link (for Ask for Review button)</label>
        <input value={reviewLink} onChange={(e) => setReviewLink(e.target.value)} placeholder="Paste your Google review link here" />
        {!reviewLink.trim() && <p className="sub" style={{ marginTop: 6 }}>Add your Google Business Profile review link here. Then the Ask for Review button on any student/client profile sends a ready WhatsApp message with this link.</p>}
        <label>Payment Terms</label>
        <textarea rows="3" value={terms} onChange={(e) => setTerms(e.target.value)} />
        <div className="form-actions">
          <button className="btn" onClick={() => { setData((d) => ({ ...d, settings: { ...d.settings, upiId: upi.trim(), googleReviewLink: reviewLink.trim(), terms } })); setSaved(true); }}>Save Settings</button>
          {saved && <span style={{ color: '#0a7d42', fontWeight: 700 }}>Saved ✓</span>}
        </div>
        <div className="note">
          <b>Public links:</b> Online Admission Form — https://fees.webxartist.com/admission ·
          Student Portal — https://fees.webxartist.com/student
        </div>
        <div className="note">Database: MongoDB Atlas free tier. Set MONGODB_URI in Vercel (Settings, Environment Variables) and redeploy. Until then the app runs in sample mode. Export CSV from the Dashboard regularly as backup.</div>
      </div>
    </>
  );
}

function Document({ doc, data, person, paidOf, statusOf, bill, back }) {
  const isReceipt = doc.type === 'receipt';
  const inv = doc.inv;
  const p = person(inv.personId);
  const paid = paidOf(inv.id);
  const bal = Math.max(0, inv.amount - paid);
  const [pdfBusy, setPdfBusy] = useState('');
  const [pdfMsg, setPdfMsg] = useState('');
  const docTitle = isReceipt ? 'RECEIPT' : 'INVOICE';
  const docNumber = isReceipt ? doc.pay.receipt : inv.number;
  const fileName = `${isReceipt ? 'Receipt' : 'Invoice'}-${docNumber}-${(p.name || 'WebXArtist').replace(/[^a-zA-Z0-9]+/g, '-')}.pdf`;
  const pdfRows = () => {
    const rows = [
      { label: p.kind === 'client' ? 'Client' : 'Student', value: p.name, bold: true },
    ];
    if (p.address) rows.push({ label: 'Address', value: p.address });
    if (p.course) rows.push({ label: p.kind === 'client' ? 'Service' : 'Course', value: `${p.course}${p.batch ? ' · ' + p.batch + ' batch' : ''}${p.kind !== 'client' && durationLabel(p) ? ' · ' + durationLabel(p) : ''}` });
    rows.push({ label: 'Category / Status', value: `${p.kind === 'client' ? inferClientCategory(p) + ' · ' + billingType(p) : inferCategory(p)} · ${studentStatus(p)}` });
    rows.push({ label: 'Details', value: inv.title });
    rows.push({ label: 'Invoice No.', value: inv.number });
    rows.push({ label: 'Due Date', value: fmtDate(inv.due) });
    rows.push({ label: 'Total Amount', value: inr(inv.amount) });
    if (isReceipt) rows.push({ label: 'Amount Received', value: `${inr(doc.pay.amount)} on ${fmtDate(doc.pay.date)} (${doc.pay.method})`, bold: true });
    rows.push({ label: 'Paid So Far', value: inr(paid) });
    rows.push({ label: 'Balance Payable', value: inr(bal), bold: true });
    if (!isReceipt && bill && bill.previousAmount > 0) {
      rows.push({ label: 'Previous Pending', value: `${inr(bill.previousAmount)} (${bill.previousMonths} ${bill.previousMonths === 1 ? 'month' : 'months'})` });
      rows.push({ label: 'Current Month', value: inr(bill.currentAmount) });
    }
    if (!isReceipt && bill && bill.totalPayable > 0) rows.push({ label: 'Total Payable Now', value: inr(bill.totalPayable), bold: true });
    if (!isReceipt) rows.push({ label: 'Status', value: statusOf(inv) === 'current' ? 'current month' : statusOf(inv) === 'overdue' ? 'previous pending' : statusOf(inv) });
    if (data.settings.upiId && bal > 0) rows.push({ label: 'Pay via UPI', value: data.settings.upiId });
    return rows;
  };
  const makePdf = async () => {
    const { buildDocumentPdf } = await import('../lib/pdf');
    return buildDocumentPdf({ business: BUSINESS, title: docTitle, number: docNumber, rows: pdfRows(), terms: data.settings.terms, fileName });
  };
  const onDownloadPdf = async () => {
    setPdfBusy('download'); setPdfMsg('');
    try {
      const { downloadPdf } = await import('../lib/pdf');
      const { blob } = await makePdf();
      downloadPdf(blob, fileName);
      setPdfMsg('PDF save ho gaya ✓ Files/Downloads mein dekho.');
    } catch (e) { setPdfMsg('PDF nahi bana, Print wala option try karo.'); }
    setPdfBusy('');
  };
  const onSharePdf = async () => {
    setPdfBusy('share'); setPdfMsg('');
    try {
      const { sharePdf } = await import('../lib/pdf');
      const { blob } = await makePdf();
      const text = `${docTitle} ${docNumber} - ${p.name}, ${BUSINESS.name}. ${isReceipt ? 'Amount received: ' + inr(doc.pay.amount) : 'Total payable: ' + inr(bill && bill.totalPayable > 0 ? bill.totalPayable : bal)}`;
      const result = await sharePdf(blob, fileName, `${docTitle} ${docNumber}`, text);
      setPdfMsg(result === 'shared' ? 'Share ho gaya ✓' : result === 'cancelled' ? '' : 'Share option is phone par nahi hai, PDF download kar diya hai — wahan se bhej do.');
    } catch (e) { setPdfMsg('Share nahi hua, Download PDF try karo.'); }
    setPdfBusy('');
  };
  const waNum = (p.phone || '').replace(/\D/g, '');
  const waText = `Hello ${p.name},\nThis is ${BUSINESS.name}.\n${isReceipt ? `Receipt ${docNumber}: ${inr(doc.pay.amount)} received on ${fmtDate(doc.pay.date)}. Balance payable: ${inr(bal)}.` : `Invoice ${inv.number}: ${inv.title}. Total payable now: ${inr(bill && bill.totalPayable > 0 ? bill.totalPayable : bal)}. Due date: ${fmtDate(inv.due)}.`}\nPDF main alag se bhej raha hoon. Thank you!`;
  const waLink = `https://wa.me/${waNum ? (waNum.length === 10 ? '91' + waNum : waNum) : ''}?text=${encodeURIComponent(waText)}`;
  return (
    <>
      <div className="row no-print" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        <button className="btn ghost" onClick={back}>← Back</button>
        <button className="btn navy" disabled={!!pdfBusy} onClick={onDownloadPdf}>{pdfBusy === 'download' ? 'PDF ban raha hai…' : '⬇ Download PDF'}</button>
        <button className="btn" disabled={!!pdfBusy} onClick={onSharePdf}>{pdfBusy === 'share' ? 'Share khul raha hai…' : 'Share PDF'}</button>
        <a className="btn" href={waLink} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        <button className="btn ghost" onClick={() => window.print()}>Print</button>
        {data.settings.upiId && bal > 0 && <CopyUpiButton upiId={data.settings.upiId} amount={bill && bill.totalPayable > 0 ? bill.totalPayable : bal} />}
      </div>
      {pdfMsg && <p className="note no-print" style={{ marginBottom: 16 }}>{pdfMsg}</p>}
      <div className="doc">
        <div className="doc-head">
          <div className="doc-brand"><img src="/logo.jpg" alt="WebXArtist logo" />
            <div><b>{BUSINESS.name}</b>
              <div className="sub">{BUSINESS.address}<br />{BUSINESS.phone} · {BUSINESS.website}</div></div>
          </div>
          <div className="doc-title">
            <div className="big">{isReceipt ? 'RECEIPT' : 'INVOICE'}</div>
            <div>{isReceipt ? doc.pay.receipt : inv.number}</div>
          </div>
        </div>
        <div className="doc-body">
          <table><tbody>
            <tr><td><b>{p.kind === 'client' ? 'Client' : 'Student'}</b></td><td>{p.name}</td></tr>
            {p.address && <tr><td><b>Address</b></td><td>{p.address}</td></tr>}
            {p.course && <tr><td><b>{p.kind === 'client' ? 'Service' : 'Course'}</b></td><td>{p.course}{p.batch ? ' · ' + p.batch + ' batch' : ''}{p.kind !== 'client' && durationLabel(p) ? ' · ' + durationLabel(p) : ''}</td></tr>}
            {<tr><td><b>Category / Status</b></td><td>{p.kind === 'client' ? inferClientCategory(p) + ' · ' + billingType(p) : inferCategory(p)} · {studentStatus(p)}</td></tr>}
            <tr><td><b>Details</b></td><td>{inv.title}</td></tr>
            <tr><td><b>Invoice No.</b></td><td>{inv.number}</td></tr>
            <tr><td><b>Due Date</b></td><td>{fmtDate(inv.due)}</td></tr>
            <tr><td><b>Total Amount</b></td><td>{inr(inv.amount)}</td></tr>
            {isReceipt && <tr><td><b>Amount Received</b></td><td><b>{inr(doc.pay.amount)}</b> on {fmtDate(doc.pay.date)} ({doc.pay.method})</td></tr>}
            <tr><td><b>Paid So Far</b></td><td>{inr(paid)}</td></tr>
            <tr><td><b>Balance Payable</b></td><td><b>{inr(bal)}</b></td></tr>
            {!isReceipt && bill && bill.previousAmount > 0 && <tr><td><b>Previous Pending</b></td><td>{inr(bill.previousAmount)} ({bill.previousMonths} {bill.previousMonths === 1 ? 'month' : 'months'})</td></tr>}
            {!isReceipt && bill && bill.previousAmount > 0 && <tr><td><b>Current Month</b></td><td>{inr(bill.currentAmount)}</td></tr>}
            {!isReceipt && bill && bill.totalPayable > 0 && <tr><td><b>Total Payable Now</b></td><td><b>{inr(bill.totalPayable)}</b>{bill.previousAmount > 0 ? ` (Previous ${inr(bill.previousAmount)} + Current ${inr(bill.currentAmount)})` : ''}</td></tr>}
            {!isReceipt && <tr><td><b>Status</b></td><td><span className={'pill ' + statusOf(inv)}>{statusOf(inv) === 'current' ? 'current month' : statusOf(inv) === 'overdue' ? 'previous pending' : statusOf(inv)}</span></td></tr>}
            {data.settings.upiId && bal > 0 && <tr><td><b>Pay via UPI</b></td><td>{data.settings.upiId}<br /><a href={upiPayLink(data.settings.upiId, bill && bill.totalPayable > 0 ? bill.totalPayable : bal)} style={{ color: '#0b3d91', fontWeight: 700, textDecoration: 'underline' }}>Tap to pay {inr(bill && bill.totalPayable > 0 ? bill.totalPayable : bal)} via UPI</a></td></tr>}
          </tbody></table>
          <p style={{ marginTop: 18, color: '#64748b' }}>{data.settings.terms}</p>
          <p style={{ marginTop: 26 }}><b>{BUSINESS.name}</b><br /><span style={{ color: '#64748b' }}>Website by WebXArtist</span></p>
        </div>
      </div>
    </>
  );
}

// ---------- Certificate Generator (Institute) ----------
// Course catalogue (institute). Same structure will be reused for agency
// Services later (kind: 'service'). Admin edits save to data.courses and
// override the seeded defaults; admission form reads /api/courses.
function Courses({ data, setData, askConfirm }) {
  const courses = coursesOf(data);
  const [editing, setEditing] = useState(null); // course object or 'new'
  const [shared, setShared] = useState('');
  const [pdfBusy, setPdfBusy] = useState('');
  const [pdfMsg, setPdfMsg] = useState('');
  const coursePdf = async (course, mode) => {
    setPdfBusy(course.id + mode); setPdfMsg('');
    try {
      const pdfLib = await import('../lib/pdf');
      const { blob, fileName } = await pdfLib.buildCourseCardPdf({ business: BUSINESS, course });
      if (mode === 'share') {
        const r = await pdfLib.sharePdf(blob, fileName, course.title + ' — WebXArtist Institute', course.title + ' course card — WebXArtist Institute, Mumbra. Admission: https://fees.webxartist.com/admission');
        setPdfMsg(r === 'shared' ? 'PDF card share ho gaya ✓' : r === 'cancelled' ? '' : 'Share support nahi hai — PDF card download ho gaya, wahan se WhatsApp par bhej do.');
      } else { pdfLib.downloadPdf(blob, fileName); setPdfMsg('PDF card download ho gaya ✓'); }
    } catch (e) { setPdfMsg('PDF card nahi bana, dobara try karo.'); }
    setPdfBusy('');
  };
  const saveCourse = (course) => {
    const clean = normalizeCourse(course);
    setData((d) => {
      const existing = coursesOf(d);
      const next = existing.some((c) => c.id === clean.id)
        ? existing.map((c) => (c.id === clean.id ? clean : c))
        : [...existing, clean];
      return { ...d, courses: next };
    });
    setEditing(null);
  };
  const shareCourse = async (course) => {
    const text = `WebXArtist Institute, Mumbra\n${course.title} (${course.duration}${course.fees ? ', Fees: ' + course.fees : ''})\n${course.tagline}\n\nWhat you will learn:\n${course.topics.map((t) => '- ' + t).join('\n')}\n\nAfter this course you can: ${course.future.join('; ')}.\n\nAdmission enquiry form: https://fees.webxartist.com/admission\nCall/WhatsApp: +91 81694 13149`;
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    setShared(course.id); setTimeout(() => setShared(''), 2500);
  };
  return (
    <>
      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Courses</h2>
        <button className="btn" onClick={() => setEditing({ id: 'course-' + Date.now(), kind: 'course', title: '', category: '', tagline: '', duration: '', fees: '', overview: '', whoFor: '', topics: [], tools: [], future: [], roles: [] })}>+ Add Course</button>
      </div>
      <p className="sub">Har course ki poori detail — kya sikhaya jayega, duration, aur seekh kar future mein kya kar sakte hain. Admission par student ko ye detail dikhao ya WhatsApp par bhejo. Edit karne par admission form par bhi updated detail dikhegi.</p>
      {pdfMsg && <p className="sub" style={{ color: '#047857', fontWeight: 700 }}>{pdfMsg}</p>}
      <div className="course-grid-wrap">
        {courses.map((course) => {
          return (
            <CourseCard key={course.id} course={course} actions={(
              <>
                <button className="btn small" disabled={!!pdfBusy} onClick={() => coursePdf(course, 'share')}>{pdfBusy === course.id + 'share' ? 'PDF ban raha hai…' : 'Share PDF Card'}</button>
                <button className="btn small ghost" disabled={!!pdfBusy} onClick={() => coursePdf(course, 'download')}>{pdfBusy === course.id + 'download' ? 'PDF ban raha hai…' : 'Download PDF Card'}</button>
                <button className="btn small ghost" onClick={() => shareCourse(course)}>{shared === course.id ? 'Opening WhatsApp…' : 'WhatsApp Text'}</button>
                <button className="btn small ghost" onClick={() => setEditing(course)}>✏️ Edit</button>
              </>
            )} />
          );
        })}
      </div>
      {editing && <CourseForm initial={editing} close={() => setEditing(null)} save={saveCourse} />}
    </>
  );
}


// Agency Services catalogue — same stylish card as institute Courses.
// 360 Digital Marketing monthly package for ALL types of business.
// Stored in data.services; price blank = "Enquiry par confirm".
function Services({ data, setData, askConfirm }) {
  const services = servicesOf(data);
  const [editing, setEditing] = useState(null);
  const [shared, setShared] = useState('');
  const [pdfBusy, setPdfBusy] = useState('');
  const [pdfMsg, setPdfMsg] = useState('');
  const servicePdf = async (service, mode) => {
    setPdfBusy(service.id + mode); setPdfMsg('');
    try {
      const pdfLib = await import('../lib/pdf');
      const { blob, fileName } = await pdfLib.buildCourseCardPdf({ business: BUSINESS, course: service });
      if (mode === 'share') {
        const r = await pdfLib.sharePdf(blob, fileName, service.title + ' — WebXArtist Agency', service.title + ' monthly package — WebXArtist Agency, Mumbra. Website: https://www.webxartist.com');
        setPdfMsg(r === 'shared' ? 'PDF card share ho gaya ✓' : r === 'cancelled' ? '' : 'Share support nahi hai — PDF card download ho gaya, wahan se WhatsApp par bhej do.');
      } else { pdfLib.downloadPdf(blob, fileName); setPdfMsg('PDF card download ho gaya ✓'); }
    } catch (e) { setPdfMsg('PDF card nahi bana, dobara try karo.'); }
    setPdfBusy('');
  };
  const saveService = (service) => {
    const clean = normalizeService(service);
    setData((d) => {
      const existing = servicesOf(d);
      const next = existing.some((x) => x.id === clean.id)
        ? existing.map((x) => (x.id === clean.id ? clean : x))
        : [...existing, clean];
      return { ...d, services: next };
    });
    setEditing(null);
  };
  const shareService = async (service) => {
    const text = `Hello, thank you for your enquiry.\n\nWebXArtist Agency — ${service.title} (${service.duration}${service.fees ? ', Price: ' + service.fees : ''})\n${service.tagline}\n\nWhat is included:\n${service.topics.map((t) => '- ' + t).join('\n')}\n\nThis package is for all types of business. Please let us know a suitable time to discuss.\nCall/WhatsApp: +91 81694 13149\nWebsite: www.webxartist.com`;
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    setShared(service.id); setTimeout(() => setShared(''), 2500);
  };
  return (
    <>
      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Services</h2>
        <button className="btn" onClick={() => setEditing({ id: 'service-' + Date.now(), kind: 'service', title: '', category: '', tagline: '', duration: 'Monthly Package', fees: '', overview: '', whoFor: '', topics: [], tools: [], future: [], roles: [] })}>+ Add Service</button>
      </div>
      <p className="sub">Agency ka complete monthly package — har type ke business ke liye. Client ko ye card dikhao, PDF WhatsApp par bhejo, ya price confirm karke Edit se card par daal do.</p>
      {pdfMsg && <p className="sub" style={{ color: '#047857', fontWeight: 700 }}>{pdfMsg}</p>}
      <div className="course-grid-wrap">
        {services.map((service) => (
          <CourseCard key={service.id} course={service} actions={(
            <>
              <button className="btn small" disabled={!!pdfBusy} onClick={() => servicePdf(service, 'share')}>{pdfBusy === service.id + 'share' ? 'PDF ban raha hai…' : 'Share PDF Card'}</button>
              <button className="btn small ghost" disabled={!!pdfBusy} onClick={() => servicePdf(service, 'download')}>{pdfBusy === service.id + 'download' ? 'PDF ban raha hai…' : 'Download PDF Card'}</button>
              <button className="btn small ghost" onClick={() => shareService(service)}>{shared === service.id ? 'Opening WhatsApp…' : 'WhatsApp Text'}</button>
              <button className="btn small ghost" onClick={() => setEditing(service)}>✏️ Edit</button>
            </>
          )} />
        ))}
      </div>
      {editing && <CourseForm initial={editing} close={() => setEditing(null)} save={saveService} />}
    </>
  );
}

function CourseForm({ initial, close, save }) {
  const [f, setF] = useState({
    ...initial,
    topics: (initial.topics || []).join('\n'), tools: (initial.tools || []).join('\n'),
    future: (initial.future || []).join('\n'), roles: (initial.roles || []).join('\n'),
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const isService = initial.kind === 'service';
  const submit = (e) => {
    e.preventDefault();
    if (!f.title.trim()) { alert(isService ? 'Service title is required.' : 'Course title is required.'); return; }
    save({ ...f, category: f.category.trim() || f.title.trim() });
  };
  return (
    <div className="modal-bg" onClick={close}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit} style={{ maxHeight: '92dvh', overflowY: 'auto' }}>
        <h3>{isService ? (initial.title ? 'Edit Service' : 'Add Service') : (initial.title ? 'Edit Course' : 'Add Course')}</h3>
        <label>{isService ? 'Service Title *' : 'Course Title *'}<input value={f.title} onChange={set('title')} required placeholder="e.g. 360 Digital Marketing" /></label>
        <label>{isService ? 'Category' : 'Category (student category se match)'}<input value={f.category} onChange={set('category')} placeholder="e.g. 360 Digital Marketing" /></label>
        <label>Tagline<input value={f.tagline} onChange={set('tagline')} placeholder="Become a Digital Marketer" /></label>
        <label>{isService ? 'Package Type' : 'Duration'}<input value={f.duration} onChange={set('duration')} placeholder="e.g. 6 months" /></label>
        <label>{isService ? 'Price (card par dikhegi, khaali chhodo toh "Enquiry par confirm")' : 'Fees (card par dikhegi, khaali chhodo toh "Admission par confirm")'}<input value={f.fees || ''} onChange={set('fees')} placeholder="e.g. Rs. 25,000" /></label>
        <label>Overview<textarea rows="3" value={f.overview} onChange={set('overview')} /></label>
        <label>{isService ? 'For whom (kis business ke liye)' : 'Who can join'}<textarea rows="2" value={f.whoFor} onChange={set('whoFor')} /></label>
        <label>{isService ? 'What is included (ek line = ek point)' : 'What you will learn (ek line = ek topic)'}<textarea rows="8" value={f.topics} onChange={set('topics')} /></label>
        <label>{isService ? 'Platforms & tools (ek line = ek tool)' : 'Tools (ek line = ek tool)'}<textarea rows="4" value={f.tools} onChange={set('tools')} /></label>
        <label>{isService ? 'Benefits for your business (ek line = ek point)' : 'After this course, you can (ek line = ek point)'}<textarea rows="5" value={f.future} onChange={set('future')} /></label>
        <label>{isService ? 'Business types (ek line = ek type)' : 'Career roles (ek line = ek role)'}<textarea rows="4" value={f.roles} onChange={set('roles')} /></label>
        <div className="row" style={{ marginTop: 16 }}>
          <button type="submit" className="btn navy">{isService ? 'Save Service' : 'Save Course'}</button>
          <button type="button" className="btn ghost" onClick={close}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

function Certificates({ data, setData, preset, clearPreset, onPrint, askConfirm }) {
  const students = data.people.filter((x) => x.kind !== 'client');
  const courses = coursesOf(data);
  const issued = [...(Array.isArray(data.certificates) ? data.certificates : [])].sort((a, b) => b.id - a.id);
  const nextNo = (data.counters && data.counters.certNo) || (issued.length + 1);
  const [pdfBusy, setPdfBusy] = useState('');
  const [pdfMsg, setPdfMsg] = useState('');
  const courseById = (id) => courses.find((c) => c.id === id) || courses[0];
  const enrich = (cert) => {
    const course = courses.find((c) => c.id === cert.courseId)
      || courses.find((c) => c.title === cert.course || c.category === cert.course)
      || courseForStudent({ course: cert.course, category: cert.course }, courses)
      || courses[0];
    return normalizeCertificate(cert, course);
  };
  const fromStudent = (p) => {
    const course = (p && courseForStudent(p, courses)) || courses[0];
    const today = todayISO();
    return {
      studentId: p ? p.id : '', name: p ? (p.name || '') : '',
      courseId: course ? course.id : '', course: course ? course.title : '',
      duration: p && durationMonths(p)
        ? durationMonths(p) + (durationMonths(p) === 1 ? ' Month' : ' Months')
        : shortCourseDuration(course),
      periodStart: p && isValidISODate(p.startDate) ? p.startDate : today,
      periodEnd: today, date: today,
    };
  };
  const [f, setF] = useState(() => fromStudent(preset));
  useEffect(() => { if (preset) { setF(fromStudent(preset)); clearPreset(); } }, [preset]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pickStudent = (e) => {
    const p = students.find((x) => x.id === Number(e.target.value));
    setF(p ? fromStudent(p) : { ...fromStudent(null), date: f.date, periodEnd: f.periodEnd });
  };
  const pickCourse = (e) => {
    const course = courseById(e.target.value);
    setF({ ...f, courseId: course.id, course: course.title, duration: shortCourseDuration(course) || f.duration });
  };
  const previewCourse = courseById(f.courseId);
  const preview = normalizeCertificate({
    number: 'WXA-CERT-' + String(nextNo).padStart(4, '0'),
    studentId: f.studentId || null,
    name: f.name.trim() || 'Student Name',
    courseId: f.courseId, course: f.course.trim() || (previewCourse && previewCourse.title),
    duration: f.duration.trim(), periodStart: f.periodStart,
    periodEnd: f.periodEnd, date: f.date || todayISO(),
  }, previewCourse);
  const certPdf = async (cert, mode) => {
    const full = enrich(cert);
    setPdfBusy(full.number + mode); setPdfMsg('');
    try {
      const pdfLib = await import('../lib/pdf');
      const { blob, fileName } = await pdfLib.buildCertificatePdf({ business: BUSINESS, cert: full, course: courseById(full.courseId) });
      if (mode === 'share') {
        const r = await pdfLib.sharePdf(blob, fileName, 'Certificate — ' + full.name, full.name + ' — ' + full.course + ' certificate, WebXArtist Institute. Student Portal: ' + full.verifyUrl);
        setPdfMsg(r === 'shared' ? 'Certificate PDF share ho gaya ✓' : r === 'cancelled' ? '' : 'Share support nahi hai — certificate PDF download ho gaya, wahan se WhatsApp par bhej do.');
      } else { pdfLib.downloadPdf(blob, fileName); setPdfMsg('Certificate PDF download ho gaya ✓'); }
    } catch (e) { setPdfMsg('Certificate PDF nahi bana, dobara try karo.'); }
    setPdfBusy('');
  };
  const generate = (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.course.trim()) return;
    const cert = { ...preview, id: Date.now() };
    setData((d) => ({
      ...d,
      certificates: [...(Array.isArray(d.certificates) ? d.certificates : []), cert],
      counters: { ...d.counters, certNo: ((d.counters && d.counters.certNo) || (issued.length + 1)) + 1 },
    }));
    onPrint(cert);
  };
  return (
    <>
      <div className="row between">
        <h2 style={{ margin: 0 }}>Certificate Generator</h2>
      </div>
      <p className="sub" style={{ marginTop: 8 }}>
        Student select karo — course, duration aur period admission date se auto aa jayega.
        Certificate par course ke topics/tools course-wise aayenge. Sab fields edit kar sakte ho.
      </p>
      {pdfMsg && <p className="sub" style={{ color: '#047857', fontWeight: 700 }}>{pdfMsg}</p>}
      <form className="card" style={{ marginTop: 16 }} onSubmit={generate}>
        <label>Select Student (or Manual Entry)</label>
        <select value={f.studentId} onChange={pickStudent}>
          <option value="">Manual entry (non-listed student)</option>
          {students.map((p) => <option key={p.id} value={p.id}>{p.name}{p.course ? ' — ' + p.course : ''}</option>)}
        </select>
        <div className="grid2">
          <div><label>Student Full Name *</label><input required value={f.name} onChange={set('name')} placeholder="Student ka poora naam" /></div>
          <div><label>Course *</label>
            <select required value={f.courseId} onChange={pickCourse}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div><label>Course Duration</label><input value={f.duration} onChange={set('duration')} placeholder="e.g. 6 Months" /></div>
          <div><label>Completion Date *</label><input type="date" required value={f.date} onChange={set('date')} /></div>
          <div><label>Period From (Admission Date)</label><input type="date" value={f.periodStart} onChange={set('periodStart')} /></div>
          <div><label>Period To</label><input type="date" value={f.periodEnd} onChange={set('periodEnd')} /></div>
        </div>
        <div className="form-actions">
          <button className="btn navy" type="submit">Generate Certificate ({preview.number})</button>
          <button className="btn ghost" type="button" disabled={!!pdfBusy} onClick={() => certPdf(preview, 'download')}>Download PDF</button>
          <button className="btn ghost" type="button" disabled={!!pdfBusy} onClick={() => certPdf(preview, 'share')}>Share PDF</button>
        </div>
      </form>

      <h2>Preview</h2>
      <CertificateView cert={preview} />

      <h2>Issued Certificates ({issued.length})</h2>
      {issued.length === 0 ? <p style={{ color: '#64748b' }}>No certificates issued yet.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Certificate ID</th><th>Student</th><th>Course</th><th>Duration</th><th>Date</th><th>Actions</th></tr></thead>
          <tbody>{issued.map((c) => (
            <tr key={c.id}>
              <td data-label="Certificate ID"><b>{c.number}</b></td>
              <td data-label="Student">{c.name}</td>
              <td data-label="Course">{c.course}</td>
              <td data-label="Duration">{c.duration || '-'}</td>
              <td data-label="Date">{fmtDate(c.date)}</td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                <button className="btn small navy" onClick={() => onPrint(enrich(c))}>View</button>
                <button className="btn small ghost" disabled={!!pdfBusy} onClick={() => certPdf(c, 'download')}>Download PDF</button>
                <button className="btn small ghost" disabled={!!pdfBusy} onClick={() => certPdf(c, 'share')}>Share PDF</button>
                <button className="btn small ghost" onClick={() => askConfirm(`Delete certificate ${c.number} of ${c.name}?`, () => setData((d) => ({ ...d, certificates: (d.certificates || []).filter((x) => x.id !== c.id) })))}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

function CertificateDocument({ cert, back }) {
  const [pdfBusy, setPdfBusy] = useState('');
  const [pdfMsg, setPdfMsg] = useState('');
  const full = normalizeCertificate(cert, null);
  const certPdf = async (mode) => {
    setPdfBusy(mode); setPdfMsg('');
    try {
      const pdfLib = await import('../lib/pdf');
      const { blob, fileName } = await pdfLib.buildCertificatePdf({ business: BUSINESS, cert: full });
      if (mode === 'share') {
        const r = await pdfLib.sharePdf(blob, fileName, 'Certificate — ' + full.name, full.name + ' — ' + full.course + ' certificate, WebXArtist Institute. Student Portal: ' + full.verifyUrl);
        setPdfMsg(r === 'shared' ? 'Certificate PDF share ho gaya ✓' : r === 'cancelled' ? '' : 'Share support nahi hai — certificate PDF download ho gaya, wahan se WhatsApp par bhej do.');
      } else { pdfLib.downloadPdf(blob, fileName); setPdfMsg('Certificate PDF download ho gaya ✓'); }
    } catch (e) { setPdfMsg('Certificate PDF nahi bana, dobara try karo.'); }
    setPdfBusy('');
  };
  return (
    <>
      <div className="row no-print" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <button className="btn ghost" onClick={back}>← Back</button>
        <button className="btn navy" disabled={!!pdfBusy} onClick={() => certPdf('download')}>Download PDF</button>
        <button className="btn ghost" disabled={!!pdfBusy} onClick={() => certPdf('share')}>Share PDF</button>
        <button className="btn ghost" onClick={() => window.print()}>Print</button>
        <span className="sub">Print mein Landscape, A4 aur Background graphics on rakho.</span>
      </div>
      {pdfMsg && <p className="sub no-print" style={{ color: '#047857', fontWeight: 700 }}>{pdfMsg}</p>}
      <CertificateView cert={full} />
    </>
  );
}

function CertificateQr({ url }) {
  const matrix = qrMatrix(url);
  if (!matrix.length) return null;
  const n = matrix.length;
  return (
    <svg className="cert-qr" viewBox={`0 0 ${n} ${n}`} role="img" aria-label="Student Portal QR code">
      <rect width={n} height={n} fill="#fff" />
      {matrix.map((row, r) => row.map((dark, col) => dark
        ? <rect key={r + '-' + col} x={col} y={r} width="1.02" height="1.02" fill="#000" /> : null))}
    </svg>
  );
}

function CertificateView({ cert }) {
  const c = normalizeCertificate(cert, null);
  const topics = c.topics || [];
  const cols = topics.length > 20 ? 3 : 2;
  const rows = Math.ceil(topics.length / cols) || 0;
  const columns = Array.from({ length: cols }, (_, i) => topics.slice(i * rows, (i + 1) * rows));
  return (
    <div className="cert-sheet">
      <span className="cert-corner tl" aria-hidden="true" /><span className="cert-corner tr" aria-hidden="true" />
      <span className="cert-corner bl" aria-hidden="true" /><span className="cert-corner br" aria-hidden="true" />
      <div className="cert-inner">
        <img className="cert-logo" src="/logo.jpg" alt="WebXArtist logo" />
        <div className="cert-title">CERTIFICATE</div>
        <div className="cert-subtitle">OF ACHIEVEMENT</div>
        <div className="cert-diamonds" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <div className="cert-presented"><span /><p>THIS CERTIFICATE IS PROUDLY PRESENTED TO</p><span /></div>
        <div className="cert-name-row">
          <i className="cert-gold-diamond" aria-hidden="true" />
          <div className="cert-name">{c.name || 'Student Name'}</div>
          <i className="cert-gold-diamond" aria-hidden="true" />
        </div>
        {c.number && <div className="cert-number">{c.number}</div>}
        <p className="cert-body">{certificateBody(c)}</p>
        <div className={'cert-areas cols-' + cols}>
          {columns.map((col, i) => (
            <ul key={i}>{col.map((t) => <li key={t}><i aria-hidden="true" />{t}</li>)}</ul>
          ))}
        </div>
        {c.tools && c.tools.length > 0 && <p className="cert-tools">Tools: {c.tools.join(', ')}</p>}
        <div className="cert-foot">
          <div className="cert-director">
            <div className="cert-director-name">Mr. Zahid Khan</div>
            <div className="cert-director-line" />
            <div className="cert-director-role">Director</div>
          </div>
          <div className="cert-code">{c.instituteCode}</div>
          <div className="cert-ornament" aria-hidden="true"><i /><i /><i /></div>
          <div className="cert-signature" aria-hidden="true">
            <svg viewBox="0 0 120 78" className="cert-signature-svg">
              <path d="M18 16 L34 6 L62 3" fill="none" stroke="#191919" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M62 3 L46 30 L28 56 L12 74" fill="none" stroke="#191919" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M12 74 L38 66 L70 63" fill="none" stroke="#191919" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M40 42 L56 54 L72 58" fill="none" stroke="#191919" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>Khan.</span>
          </div>
          <div className="cert-qr-wrap">
            <CertificateQr url={c.verifyUrl} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Shared small pieces ----------
function CopyUpiButton({ upiId, amount }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn ghost" onClick={async () => {
      await copyText(upiPayLink(upiId, amount));
      setCopied(true); setTimeout(() => setCopied(false), 2500);
    }}>{copied ? 'UPI Link Copied ✓' : 'Copy UPI Link'}</button>
  );
}

function TodaySummary({ isAgency, collectNow, data, onOpen }) {
  const today = todayISO();
  const duePeople = collectNow.filter((r) => r.pendingMonths > 0);
  const dueAmount = duePeople.reduce((s, r) => s + r.pendingAmount, 0);
  const followUps = (Array.isArray(data.enquiries) ? data.enquiries : [])
    .filter((e) => e.followUpDate && e.followUpDate <= today && e.status !== 'Admission Done' && e.status !== 'Not Interested');
  const leadFollowUps = leadFollowUpsDue(data.leads, today);
  const ads = adsCounts(data.adsLeads, isAgency ? 'agency' : 'institute', today);
  const projects = (Array.isArray(data.projects) ? data.projects : [])
    .filter((pr) => pr.status !== 'Completed' && pr.deadline && pr.deadline <= today);
  return (
    <div className="card" style={{ marginTop: 18, borderLeft: '6px solid #f5a400' }}>
      <div className="k" style={{ fontSize: 13, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '.04em' }}>Today</div>
      <div className="row" style={{ marginTop: 8, gap: 18 }}>
        <span><b style={{ color: duePeople.length ? '#c62828' : '#0a7d42' }}>{duePeople.length}</b> {isAgency ? 'client(s)' : 'student(s)'} payment pending this month · <b>{inr(dueAmount)}</b></span>
        {!isAgency && <button type="button" className="name-link" onClick={() => onOpen('students')}>
          <b style={{ color: missingAadharCount(data.people) ? '#c62828' : '#0a7d42' }}>{missingAadharCount(data.people)}</b> student(s) Aadhar missing
        </button>}
        {!isAgency && <button type="button" className="name-link" onClick={() => onOpen('enquiries')}>
          <b style={{ color: followUps.length ? '#c62828' : '#0a7d42' }}>{followUps.length}</b> enquiry follow-up(s) due today/overdue
        </button>}
        {isAgency && <button type="button" className="name-link" onClick={() => onOpen('leads')}>
          <b style={{ color: leadFollowUps.length ? '#c62828' : '#0a7d42' }}>{leadFollowUps.length}</b> lead follow-up(s) due today/overdue
        </button>}
        <button type="button" className="name-link" onClick={() => onOpen('adsLeads')}>
          📣 Google Ads <b>{ads.google}</b> ({ads.newGoogle} new) · Meta Ads <b>{ads.meta}</b> ({ads.newMeta} new) · <b style={{ color: ads.followUpDue ? '#c62828' : '#0a7d42' }}>{ads.followUpDue}</b> ads follow-up(s) due
        </button>
        {isAgency && <button type="button" className="name-link" onClick={() => onOpen('projects')}>
          <b style={{ color: projects.length ? '#c62828' : '#0a7d42' }}>{projects.length}</b> project(s) due/overdue
        </button>}
      </div>
    </div>
  );
}


// ---------- Ads Leads (Google Ads + Meta Ads, Institute & Agency) ----------
function AdsLeads({ data, setData, askConfirm, section }) {
  const isAgency = section === 'agency';
  const today = todayISO();
  const all = adsLeadsOf(data.adsLeads, section);
  const counts = adsCounts(data.adsLeads, section, today);
  const [sourceTab, setSourceTab] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const empty = { name: '', phone: '', email: '', courseService: '', source: 'Google Ads', campaign: '', ad: '', date: today, status: 'New', followUpDate: today, note: '' };
  const [f, setF] = useState(empty);
  const [editId, setEditId] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const patch = (id, p) => setData((d) => ({ ...d, adsLeads: (d.adsLeads || []).map((x) => x.id === id ? { ...x, ...p } : x) }));
  const save = (e) => {
    e.preventDefault();
    if (!f.name.trim() && !f.phone.trim()) return;
    const rec = { ...f, name: f.name.trim(), phone: f.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''), section };
    if (editId) patch(editId, rec);
    else setData((d) => ({ ...d, adsLeads: [...(Array.isArray(d.adsLeads) ? d.adsLeads : []), { ...rec, id: Date.now() }] }));
    setF(empty); setEditId(null); setMsg('Ads lead save ho gaya.');
  };
  const convert = (lead, to) => {
    if (lead.convertedId) { setMsg(lead.name + ' already convert ho chuka hai (' + (lead.convertedTo || '') + ').'); return; }
    setData((d) => {
      let next = { ...d };
      let convertedId = null;
      if (to === 'Enquiry') { const rec = adsLeadToEnquiry(lead, Date.now(), today); convertedId = rec.id; next.enquiries = [...(d.enquiries || []), rec]; }
      else if (to === 'Student') { const rec = adsLeadToStudent(lead, d.counters.person, today); convertedId = rec.id; next.people = [...d.people, rec]; next.counters = { ...d.counters, person: d.counters.person + 1 }; }
      else if (to === 'Lead') { const rec = adsLeadToAgencyLead(lead, Date.now(), today); convertedId = rec.id; next.leads = [...(d.leads || []), rec]; }
      else if (to === 'Client') { const rec = adsLeadToClient(lead, d.counters.person, today); convertedId = rec.id; next.people = [...d.people, rec]; next.counters = { ...d.counters, person: d.counters.person + 1 }; }
      next.adsLeads = (d.adsLeads || []).map((x) => x.id === lead.id ? { ...x, status: 'Admission/Client', convertedId, convertedTo: to } : x);
      return next;
    });
    setMsg(lead.name + ' -> ' + to + ' convert ho gaya.');
  };
  const importFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      let incoming;
      if (/\.csv$/i.test(file.name) || !/^\s*[[{]/.test(text)) incoming = parseCsv(text);
      else { const j = JSON.parse(text); incoming = Array.isArray(j) ? j : (j.adsLeads || j.leads || []); }
      let result;
      setData((d) => {
        result = mergeImportedAdsLeads(d.adsLeads, incoming, { section, source: sourceTab === 'All' ? 'Google Ads' : sourceTab, date: today, followUpDate: today });
        return { ...d, adsLeads: result.leads };
      });
      setTimeout(() => setMsg(result ? `${result.added} ads lead(s) add ho gaye, ${result.skipped} duplicate/skip.` : 'Import ho gaya.'), 50);
    } catch (err) { setMsg('Import fail — sahi CSV/JSON file select karo.'); }
  };
  const list = all.filter((l) =>
    (sourceTab === 'All' || normSource(l.source) === sourceTab) &&
    (statusFilter === 'All' || (statusFilter === 'Follow-up Due' ? isOpenAdsLead(l) && l.followUpDate && l.followUpDate <= today : l.status === statusFilter)) &&
    (!search || `${l.name} ${l.phone} ${l.courseService} ${l.campaign} ${l.ad}`.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => (a.status === 'Not Interested') - (b.status === 'Not Interested') || String(a.followUpDate || '9999').localeCompare(String(b.followUpDate || '9999')) || b.id - a.id);
  const pill = (l) => l.status === 'Admission/Client' ? 'paid' : l.status === 'Not Interested' ? 'completed' : (l.followUpDate && l.followUpDate <= today && isOpenAdsLead(l)) ? 'overdue' : 'unpaid';
  return (
    <>
      <h2 style={{ marginTop: 0 }}>📣 {isAgency ? 'Agency' : 'Institute'} Ads Leads ({all.length})</h2>
      <p className="sub">Google Ads aur Meta Ads se aayi leads yahan track karo — campaign, ad, status aur follow-up ke saath. {isAgency ? 'Client bane toh Lead/Client mein convert karo.' : 'Admission ho toh Enquiry/Student mein convert karo.'}</p>
      <div className="cards grid gap-4">
        <div className="card"><div className="k">🔵 Google Ads Leads</div><div className="v">{counts.google}</div><div className="s">{counts.newGoogle} new</div></div>
        <div className="card"><div className="k">🟣 Meta Ads Leads</div><div className="v">{counts.meta}</div><div className="s">{counts.newMeta} new</div></div>
        <div className="card"><div className="k">Follow-up Due</div><div className="v">{counts.followUpDue}</div><div className="s">Aaj / overdue</div></div>
        <div className="card"><div className="k">{isAgency ? 'Client Bane' : 'Admission Hue'}</div><div className="v">{counts.converted}</div><div className="s">Ads se convert</div></div>
      </div>
      {msg && <div className="card" style={{ borderLeft: '6px solid #0a7d42' }}>{msg}</div>}
      <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
        {[['All', `All Ads Leads (${counts.total})`], ['Google Ads', `🔵 Google Ads (${counts.google})`], ['Meta Ads', `🟣 Meta Ads (${counts.meta})`]].map(([k, label]) => (
          <button key={k} type="button" className={'btn small' + (sourceTab === k ? '' : ' ghost')} onClick={() => setSourceTab(k)}>{label}</button>
        ))}
      </div>
      <form className="card" style={{ marginTop: 16 }} onSubmit={save}>
        <h3 style={{ marginTop: 0 }}>{editId ? 'Edit Ads Lead' : 'Add Ads Lead'}</h3>
        <div className="grid2">
          <div><label>Name *</label><input value={f.name} onChange={set('name')} placeholder="Lead ka naam" /></div>
          <div><label>WhatsApp / Phone</label><input value={f.phone} onChange={set('phone')} placeholder="10 digit number" inputMode="tel" /></div>
          <div><label>{isAgency ? 'Service Interest' : 'Course Interest'}</label><input value={f.courseService} onChange={set('courseService')} placeholder={isAgency ? 'e.g. Website, Google Ads' : 'e.g. 360 Digital Marketing'} /></div>
          <div><label>Source</label><select value={f.source} onChange={set('source')}>{ADS_SOURCES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label>Campaign</label><input value={f.campaign} onChange={set('campaign')} placeholder="Campaign name" /></div>
          <div><label>Ad / Ad Group</label><input value={f.ad} onChange={set('ad')} placeholder="Ad name" /></div>
          <div><label>Lead Date</label><input type="date" value={f.date} onChange={set('date')} /></div>
          <div><label>Status</label><select value={f.status} onChange={set('status')}>{ADS_STATUSES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label>Follow-up Date</label><input type="date" value={f.followUpDate} onChange={set('followUpDate')} /></div>
          <div><label>Email (optional)</label><input value={f.email} onChange={set('email')} placeholder="Email" inputMode="email" /></div>
        </div>
        <label>Note</label>
        <textarea rows="2" value={f.note} onChange={set('note')} placeholder="Baat kya hui, budget, next step..." />
        <div className="form-actions">
          <button className="btn" type="submit">{editId ? 'Save Changes' : 'Add Ads Lead'}</button>
          {editId && <button className="btn ghost" type="button" onClick={() => { setEditId(null); setF(empty); }}>Cancel Edit</button>}
          <label className="btn ghost" style={{ cursor: 'pointer' }}>Import CSV / JSON
            <input type="file" accept=".csv,.json,text/csv,application/json" onChange={importFile} style={{ display: 'none' }} /></label>
        </div>
        <p className="sub" style={{ marginTop: 10 }}>Automatic capture: Google/Meta lead form webhook <b>/api/ads-lead?section={section}&amp;source={sourceTab === 'Meta Ads' ? 'meta' : 'google'}</b> par lead bhejega (secret Vercel setting mein hai). CSV columns: name, phone, course/service, source, campaign, ad, date, status, follow_up_date, note.</p>
      </form>
      <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
        {['All', ...ADS_STATUSES, 'Follow-up Due'].map((st) => (
          <button key={st} type="button" className={'btn small' + (statusFilter === st ? '' : ' ghost')} onClick={() => setStatusFilter(st)}>
            {st} ({st === 'All' ? adsLeadsOf(all, null, sourceTab).length : st === 'Follow-up Due' ? adsLeadsOf(all, null, sourceTab).filter((l) => isOpenAdsLead(l) && l.followUpDate && l.followUpDate <= today).length : adsLeadsOf(all, null, sourceTab).filter((l) => l.status === st).length})
          </button>
        ))}
      </div>
      <div style={{ marginTop: 12 }}><label>Search</label><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, number, course/service, campaign..." /></div>
      {list.length === 0 ? <p style={{ color: '#64748b', marginTop: 16 }}>Is tab mein koi ads lead nahi hai. Upar se add karo ya CSV/JSON import karo.</p> : (
        <div className="table-wrap" style={{ marginTop: 16 }}><table className="table">
          <thead><tr><th>Lead</th><th>Source / Campaign</th><th>{isAgency ? 'Service' : 'Course'}</th><th>Status</th><th>Follow-up</th><th>Note</th><th>Actions</th></tr></thead>
          <tbody>{list.map((l) => (
            <tr key={l.id}>
              <td data-label="Lead"><b>{l.name || '-'}</b>{l.phone && <span className="sub" style={{ display: 'block' }}>{l.phone}</span>}<span className="sub" style={{ display: 'block' }}>{fmtDate(l.date)}</span></td>
              <td data-label="Source / Campaign"><span className="pill unpaid">{normSource(l.source) === 'Meta Ads' ? '🟣 Meta Ads' : '🔵 Google Ads'}</span>
                {l.campaign && <span className="sub" style={{ display: 'block', marginTop: 4 }}>{l.campaign}</span>}
                {l.ad && <span className="sub" style={{ display: 'block' }}>{l.ad}</span>}</td>
              <td data-label={isAgency ? 'Service' : 'Course'}>{l.courseService || '-'}</td>
              <td data-label="Status"><span className={'pill ' + pill(l)}>{l.status}</span>
                <select value={l.status} onChange={(e) => patch(l.id, { status: e.target.value })} style={{ marginTop: 6 }}>
                  {ADS_STATUSES.map((st) => <option key={st}>{st}</option>)}
                </select></td>
              <td data-label="Follow-up">
                <input type="date" value={l.followUpDate || ''} onChange={(e) => patch(l.id, { followUpDate: e.target.value })} />
                {l.followUpDate && <span className="sub" style={{ display: 'block' }}>{fmtDate(l.followUpDate)}</span>}
              </td>
              <td data-label="Note" style={{ whiteSpace: 'pre-line' }}>{l.note || '-'}</td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                {l.phone && <a className="btn small" href={adsWaLink(l)} target="_blank" rel="noreferrer" onClick={() => { if (l.status === 'New') patch(l.id, { status: 'Contacted' }); }}>WhatsApp</a>}
                {l.convertedId ? <span className="pill paid">{l.convertedTo} ✓</span> : isAgency ? (<>
                  <button className="btn small ghost" onClick={() => convert(l, 'Lead')}>Convert to Lead</button>
                  <button className="btn small ghost" onClick={() => convert(l, 'Client')}>Convert to Client</button>
                </>) : (<>
                  <button className="btn small ghost" onClick={() => convert(l, 'Enquiry')}>Convert to Enquiry</button>
                  <button className="btn small ghost" onClick={() => convert(l, 'Student')}>Convert to Student</button>
                </>)}
                <button className="btn small ghost" onClick={() => { setEditId(l.id); setF({ name: l.name || '', phone: l.phone || '', email: l.email || '', courseService: l.courseService || '', source: normSource(l.source), campaign: l.campaign || '', ad: l.ad || '', date: l.date || today, status: l.status || 'New', followUpDate: l.followUpDate || today, note: l.note || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                <button className="btn small ghost" onClick={() => askConfirm(`Delete ads lead ${l.name}?`, () => setData((d) => ({ ...d, adsLeads: (d.adsLeads || []).filter((x) => x.id !== l.id) })))}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

// ---------- Agency: Leads ----------
function Leads({ data, setData, askConfirm }) {
  const all = Array.isArray(data.leads) ? data.leads : [];
  const today = todayISO();
  const [filter, setFilter] = useState('All');
  const [catFilter, setCatFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const empty = { name: '', phone: '', category: 'Salon', area: '', address: '', service: 'Website', status: 'New', followUpDate: today, note: '' };
  const [f, setF] = useState(empty);
  const [editId, setEditId] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const patch = (id, p) => setData((d) => ({ ...d, leads: (d.leads || []).map((x) => x.id === id ? { ...x, ...p } : x) }));
  const save = (e) => {
    e.preventDefault();
    if (!f.name.trim()) return;
    const rec = { ...f, name: f.name.trim(), phone: f.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '') };
    if (editId) patch(editId, rec);
    else setData((d) => ({ ...d, leads: [...(Array.isArray(d.leads) ? d.leads : []), { ...rec, id: Date.now(), source: 'Manual', createdAt: today }] }));
    setF(empty); setEditId(null);
  };
  const convert = (lead) => {
    if (lead.convertedClientId) { setMsg(lead.name + ' already client hai.'); return; }
    setData((d) => {
      const client = leadToClient(lead, d.counters.person, today);
      return { ...d, people: [...d.people, client],
        counters: { ...d.counters, person: d.counters.person + 1 },
        leads: (d.leads || []).map((x) => x.id === lead.id ? { ...x, status: 'Client', convertedClientId: client.id } : x) };
    });
    setMsg(lead.name + ' client ban gaya — Clients section mein hai. Invoice wahan se banao.');
  };
  const importFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const incoming = JSON.parse(await file.text());
      let result;
      setData((d) => { result = mergeImportedLeads(d.leads, Array.isArray(incoming) ? incoming : incoming.leads, today); return { ...d, leads: result.leads }; });
      setTimeout(() => setMsg(result ? `${result.added} lead(s) add ho gaye, ${result.skipped} duplicate/skip.` : 'Import ho gaya.'), 50);
    } catch (err) { setMsg('Import fail — sahi JSON file select karo.'); }
  };
  const counts = { All: all.length };
  LEAD_STATUSES.forEach((st) => { counts[st] = all.filter((l) => l.status === st).length; });
  counts['Follow-up Due'] = leadFollowUpsDue(all, today).length;
  const cats = ['All', ...new Set(all.map((l) => l.category).filter(Boolean))];
  const list = all.filter((l) =>
    (filter === 'All' || (filter === 'Follow-up Due' ? isOpenLead(l) && l.followUpDate && l.followUpDate <= today : l.status === filter)) &&
    (catFilter === 'All' || l.category === catFilter) &&
    (!search || `${l.name} ${l.area} ${l.phone} ${l.category}`.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => (a.status === 'Not Interested') - (b.status === 'Not Interested') || String(a.followUpDate || '9999').localeCompare(String(b.followUpDate || '9999')));
  const pill = (l) => l.status === 'Client' ? 'paid' : l.status === 'Not Interested' ? 'completed' : (l.followUpDate && l.followUpDate <= today && isOpenLead(l)) ? 'overdue' : 'unpaid';
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Agency Leads ({all.length})</h2>
      <p className="sub">Businesses jinko website / ads chahiye. WhatsApp pitch bhejo, status badlo, follow-up date rakho. Client bane toh Convert karo. Din ke 10–15 message se zyada nahi.</p>
      {msg && <div className="card" style={{ borderLeft: '6px solid #0a7d42' }}>{msg}</div>}
      <form className="card" onSubmit={save}>
        <h3 style={{ marginTop: 0 }}>{editId ? 'Edit Lead' : 'Add Lead'}</h3>
        <div className="grid2">
          <div><label>Business Name *</label><input required value={f.name} onChange={set('name')} placeholder="e.g. Havglow Salon" /></div>
          <div><label>WhatsApp Number</label><input value={f.phone} onChange={set('phone')} placeholder="10 digit number" inputMode="tel" /></div>
          <div><label>Category</label><select value={f.category} onChange={set('category')}>{LEAD_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label>Area / City</label><input value={f.area} onChange={set('area')} placeholder="e.g. Vashi, Navi Mumbai" /></div>
          <div><label>Service Interest</label><select value={f.service} onChange={set('service')}>{LEAD_SERVICES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label>Status</label><select value={f.status} onChange={set('status')}>{LEAD_STATUSES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label>Follow-up Date</label><input type="date" value={f.followUpDate} onChange={set('followUpDate')} /></div>
          <div><label>Address</label><input value={f.address} onChange={set('address')} placeholder="Shop address" /></div>
        </div>
        <label>Note</label>
        <textarea rows="2" value={f.note} onChange={set('note')} placeholder="Website nahi hai, reply kya aaya, demo bheja, etc." />
        <div className="form-actions">
          <button className="btn" type="submit">{editId ? 'Save Changes' : 'Add Lead'}</button>
          {editId && <button className="btn ghost" type="button" onClick={() => { setEditId(null); setF(empty); }}>Cancel Edit</button>}
          <label className="btn ghost" style={{ cursor: 'pointer' }}>Import Leads JSON
            <input type="file" accept=".json,application/json" onChange={importFile} style={{ display: 'none' }} /></label>
        </div>
      </form>
      <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
        {['All', ...LEAD_STATUSES, 'Follow-up Due'].map((st) => (
          <button key={st} type="button" className={'btn small' + (filter === st ? '' : ' ghost')} onClick={() => setFilter(st)}>{st} ({counts[st] || 0})</button>
        ))}
      </div>
      <div className="grid2" style={{ marginTop: 12 }}>
        <div><label>Category Filter</label><select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label>Search</label><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, area, number..." /></div>
      </div>
      {list.length === 0 ? <p style={{ color: '#64748b', marginTop: 16 }}>Is filter mein koi lead nahi hai.</p> : (
        <div className="table-wrap" style={{ marginTop: 16 }}><table className="table">
          <thead><tr><th>Business</th><th>Category / Area</th><th>Service</th><th>Status</th><th>Follow-up</th><th>Note</th><th>Actions</th></tr></thead>
          <tbody>{list.map((l) => (
            <tr key={l.id}>
              <td data-label="Business"><b>{l.name}</b>{l.phone && <span className="sub" style={{ display: 'block' }}>{l.phone}</span>}</td>
              <td data-label="Category / Area">{l.category}<span className="sub" style={{ display: 'block' }}>{l.area}</span></td>
              <td data-label="Service">{l.service}</td>
              <td data-label="Status"><span className={'pill ' + pill(l)}>{l.status}</span>
                <select value={l.status} onChange={(e) => patch(l.id, { status: e.target.value })} style={{ marginTop: 6 }}>
                  {LEAD_STATUSES.map((st) => <option key={st}>{st}</option>)}
                </select></td>
              <td data-label="Follow-up">
                <input type="date" value={l.followUpDate || ''} onChange={(e) => patch(l.id, { followUpDate: e.target.value })} />
                {l.followUpDate && <span className="sub" style={{ display: 'block' }}>{fmtDate(l.followUpDate)}</span>}
              </td>
              <td data-label="Note" style={{ whiteSpace: 'pre-line' }}>{l.note || '-'}</td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                {l.phone && <a className="btn small" href={leadWaLink(l)} target="_blank" rel="noreferrer" onClick={() => { if (l.status === 'New') patch(l.id, { status: 'Message Sent' }); }}>WhatsApp Pitch</a>}
                {!l.convertedClientId && l.status !== 'Not Interested' && <button className="btn small ghost" onClick={() => convert(l)}>Convert to Client</button>}
                {l.convertedClientId && <span className="pill paid">Client ✓</span>}
                <button className="btn small ghost" onClick={() => { setEditId(l.id); setF({ name: l.name || '', phone: l.phone || '', category: l.category || 'Other', area: l.area || '', address: l.address || '', service: l.service || 'Website', status: l.status || 'New', followUpDate: l.followUpDate || today, note: l.note || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                <button className="btn small ghost" onClick={() => askConfirm(`Delete lead ${l.name}?`, () => setData((d) => ({ ...d, leads: (d.leads || []).filter((x) => x.id !== l.id) })))}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

// ---------- Agency: Client Project Tracker ----------
const PROJECT_STATUSES = ['Not Started', 'In Progress', 'Waiting Client', 'Completed'];

function Projects({ data, setData, askConfirm }) {
  const clients = data.people.filter((x) => x.kind === 'client');
  const list = [...(Array.isArray(data.projects) ? data.projects : [])]
    .sort((a, b) => (a.status === 'Completed') - (b.status === 'Completed') || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  const empty = { clientId: '', clientName: '', service: '', startDate: todayISO(), deadline: '', status: 'Not Started', progress: 0, notes: '' };
  const [f, setF] = useState(empty);
  const [editId, setEditId] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const today = todayISO();
  const in3 = new Date(); in3.setDate(in3.getDate() + 3);
  const in3ISO = in3.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const save = (e) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === Number(f.clientId));
    const rec = {
      clientId: client ? client.id : null,
      clientName: client ? client.name : f.clientName.trim(),
      service: f.service.trim(), startDate: f.startDate, deadline: f.deadline,
      status: f.status, progress: Math.min(100, Math.max(0, Number(f.progress) || 0)),
      notes: f.notes.trim(),
    };
    if (!rec.clientName || !rec.service) return;
    if (editId) {
      setData((d) => ({ ...d, projects: (d.projects || []).map((x) => x.id === editId ? { ...x, ...rec } : x) }));
    } else {
      setData((d) => ({ ...d, projects: [...(Array.isArray(d.projects) ? d.projects : []), { ...rec, id: Date.now() }] }));
    }
    setF(empty); setEditId(null);
  };
  const deadlinePill = (pr) => {
    if (pr.status === 'Completed') return <span className="pill paid">Completed</span>;
    if (!pr.deadline) return <span className="pill unpaid">No deadline</span>;
    if (pr.deadline < today) return <span className="pill overdue">Overdue · {fmtDate(pr.deadline)}</span>;
    if (pr.deadline === today) return <span className="pill overdue">Due Today</span>;
    if (pr.deadline <= in3ISO) return <span className="pill unpaid">Due Soon · {fmtDate(pr.deadline)}</span>;
    return <span className="pill active-status">{fmtDate(pr.deadline)}</span>;
  };
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Client Projects</h2>
      <form className="card" onSubmit={save}>
        <h3 style={{ marginTop: 0 }}>{editId ? 'Edit Project' : 'Add Project'}</h3>
        <div className="grid2">
          <div><label>Client</label>
            <select value={f.clientId} onChange={set('clientId')}>
              <option value="">New / other business (type name below)</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label>Business Name (if not in client list)</label>
            <input value={f.clientName} onChange={set('clientName')} placeholder="e.g. NaaZ Achievers Point" disabled={Boolean(f.clientId)} /></div>
          <div><label>Service / Work *</label><input required value={f.service} onChange={set('service')} placeholder="e.g. Website Design" /></div>
          <div><label>Status</label>
            <select value={f.status} onChange={set('status')}>{PROJECT_STATUSES.map((st) => <option key={st}>{st}</option>)}</select></div>
          <div><label>Start Date</label><input type="date" value={f.startDate} onChange={set('startDate')} /></div>
          <div><label>Deadline</label><input type="date" value={f.deadline} onChange={set('deadline')} /></div>
          <div><label>Progress (%)</label><input type="number" min="0" max="100" value={f.progress} onChange={set('progress')} /></div>
        </div>
        <label>Notes</label>
        <textarea rows="2" value={f.notes} onChange={set('notes')} placeholder="What is pending, what client has to send, etc." />
        <div className="form-actions">
          <button className="btn" type="submit">{editId ? 'Save Changes' : 'Add Project'}</button>
          {editId && <button className="btn ghost" type="button" onClick={() => { setEditId(null); setF(empty); }}>Cancel Edit</button>}
        </div>
      </form>

      <h2>All Projects ({list.length})</h2>
      {list.length === 0 ? <p style={{ color: '#64748b' }}>No projects yet. Add the first client project above.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Client</th><th>Service</th><th>Status</th><th>Progress</th><th>Deadline</th><th>Notes</th><th>Actions</th></tr></thead>
          <tbody>{list.map((pr) => (
            <tr key={pr.id}>
              <td data-label="Client"><b>{pr.clientName}</b>{pr.startDate && <span className="sub" style={{ display: 'block' }}>Started {fmtDate(pr.startDate)}</span>}</td>
              <td data-label="Service">{pr.service}</td>
              <td data-label="Status">{pr.status}</td>
              <td data-label="Progress">
                <div className="progress" style={{ minWidth: 90 }}><i style={{ width: (pr.progress || 0) + '%' }} /></div>
                <span className="sub">{pr.progress || 0}%</span>
              </td>
              <td data-label="Deadline">{deadlinePill(pr)}</td>
              <td data-label="Notes" style={{ whiteSpace: 'pre-line' }}>{pr.notes || '-'}</td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                <button className="btn small ghost" onClick={() => { setEditId(pr.id); setF({ clientId: pr.clientId || '', clientName: pr.clientName || '', service: pr.service || '', startDate: pr.startDate || todayISO(), deadline: pr.deadline || '', status: pr.status || 'Not Started', progress: pr.progress || 0, notes: pr.notes || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                <button className="btn small ghost" onClick={() => askConfirm(`Delete project of ${pr.clientName}?`, () => setData((d) => ({ ...d, projects: (d.projects || []).filter((x) => x.id !== pr.id) })))}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

// ---------- Agency: Quotation / Proposal Generator ----------
const QUOTE_PACKAGES = {
  standard: {
    label: 'Standard Website — Rs. 14,999 one-time', amount: 14999,
    items: ['Professional website design (mobile friendly)', 'Course / service pages', 'WhatsApp enquiry button', 'Google visibility setup', 'One year support'],
  },
  premium: {
    label: 'Premium Website with Admin Panel — Rs. 24,999 one-time', amount: 24999,
    items: ['Everything in Standard Website', 'Admin panel to manage complete website', 'Manage courses / services anytime', 'Manage enquiries and student/client details', 'One year support'],
  },
  custom: { label: 'Custom Package', amount: 0, items: [''] },
};

function Quotations({ data, setData, onPrint, askConfirm }) {
  const issued = [...(Array.isArray(data.quotations) ? data.quotations : [])].sort((a, b) => b.id - a.id);
  const nextNo = (data.counters && data.counters.qtNo) || (issued.length + 1);
  const [f, setF] = useState({ business: '', phone: '', pkg: 'standard', amount: 14999, items: QUOTE_PACKAGES.standard.items.join('\n'), validityDays: 7, note: 'Domain and hosting charges are separate at actual cost.' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pickPackage = (e) => {
    const pkg = e.target.value;
    setF({ ...f, pkg, amount: QUOTE_PACKAGES[pkg].amount, items: QUOTE_PACKAGES[pkg].items.join('\n') });
  };
  const generate = (e) => {
    e.preventDefault();
    if (!f.business.trim() || !(Number(f.amount) > 0)) return;
    const quote = {
      id: Date.now(),
      number: 'WXA-QT-' + String(nextNo).padStart(4, '0'),
      business: f.business.trim(), phone: f.phone.trim(),
      packageLabel: QUOTE_PACKAGES[f.pkg].label,
      amount: Number(f.amount),
      items: f.items.split('\n').map((x) => x.trim()).filter(Boolean),
      validityDays: Math.max(1, Number(f.validityDays) || 7),
      note: f.note.trim(), date: todayISO(),
    };
    setData((d) => ({
      ...d,
      quotations: [...(Array.isArray(d.quotations) ? d.quotations : []), quote],
      counters: { ...d.counters, qtNo: ((d.counters && d.counters.qtNo) || (issued.length + 1)) + 1 },
    }));
    onPrint(quote);
  };
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Quotation / Proposal Generator</h2>
      <form className="card" onSubmit={generate}>
        <div className="grid2">
          <div><label>Client / Business Name *</label><input required value={f.business} onChange={set('business')} placeholder="e.g. NaaZ Achievers Point" /></div>
          <div><label>Client WhatsApp Number</label><input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile number" /></div>
          <div><label>Package *</label>
            <select value={f.pkg} onChange={pickPackage}>
              {Object.entries(QUOTE_PACKAGES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select></div>
          <div><label>Total Amount (Rs.) *</label><input required type="number" min="1" value={f.amount} onChange={set('amount')} /></div>
          <div><label>Validity (days)</label><input type="number" min="1" max="90" value={f.validityDays} onChange={set('validityDays')} /></div>
        </div>
        <label>Included Items (one per line)</label>
        <textarea rows="6" value={f.items} onChange={set('items')} />
        <label>Note</label>
        <input value={f.note} onChange={set('note')} />
        <div className="form-actions">
          <button className="btn navy" type="submit">Generate Quotation (WXA-QT-{String(nextNo).padStart(4, '0')})</button>
        </div>
      </form>

      <h2>Issued Quotations ({issued.length})</h2>
      {issued.length === 0 ? <p style={{ color: '#64748b' }}>No quotations yet.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Quotation No.</th><th>Business</th><th>Package</th><th>Amount</th><th>Date</th><th>Actions</th></tr></thead>
          <tbody>{issued.map((q) => (
            <tr key={q.id}>
              <td data-label="Quotation No."><b>{q.number}</b></td>
              <td data-label="Business">{q.business}</td>
              <td data-label="Package">{q.packageLabel}</td>
              <td data-label="Amount"><b>{inr(q.amount)}</b></td>
              <td data-label="Date">{fmtDate(q.date)}</td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                <button className="btn small navy" onClick={() => onPrint(q)}>View / Print</button>
                <button className="btn small ghost" onClick={() => askConfirm(`Delete quotation ${q.number}?`, () => setData((d) => ({ ...d, quotations: (d.quotations || []).filter((x) => x.id !== q.id) })))}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

function QuotationDocument({ quote, back }) {
  const validTill = new Date(quote.date + 'T00:00:00');
  validTill.setDate(validTill.getDate() + (quote.validityDays || 7));
  const waText = `Hello, this is WebXArtist.\nPlease find your quotation ${quote.number} for ${quote.business}.\nPackage: ${quote.packageLabel}\nTotal: ${inr(quote.amount)} (one-time)\nValid till: ${validTill.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}\nPlease let us know if you would like to proceed. Thank you!`;
  const num = (quote.phone || '').replace(/\D/g, '');
  return (
    <>
      <div className="row no-print" style={{ marginBottom: 16 }}>
        <button className="btn ghost" onClick={back}>← Back</button>
        <button className="btn navy" onClick={() => window.print()}>Print / Save PDF</button>
        <a className="btn" target="_blank" rel="noreferrer"
          href={`https://wa.me/${num ? (num.length === 10 ? '91' + num : num) : ''}?text=${encodeURIComponent(waText)}`}>
          Share on WhatsApp
        </a>
      </div>
      <div className="doc">
        <div className="doc-head">
          <div className="doc-brand"><img src="/logo.jpg" alt="WebXArtist logo" />
            <div><b>WebXArtist Institute &amp; Agency</b>
              <div className="sub">{BUSINESS.address}<br />{BUSINESS.phone} · {BUSINESS.website}</div></div>
          </div>
          <div className="doc-title">
            <div className="big">QUOTATION</div>
            <div>{quote.number}</div>
          </div>
        </div>
        <div className="doc-body">
          <table><tbody>
            <tr><td><b>Prepared For</b></td><td>{quote.business}{quote.phone ? ' · ' + quote.phone : ''}</td></tr>
            <tr><td><b>Date</b></td><td>{fmtDate(quote.date)}</td></tr>
            <tr><td><b>Valid Till</b></td><td>{validTill.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} ({quote.validityDays} days)</td></tr>
            <tr><td><b>Package</b></td><td>{quote.packageLabel}</td></tr>
          </tbody></table>
          <h3 style={{ margin: '20px 0 8px', color: '#06183a' }}>What Is Included</h3>
          <ul style={{ marginLeft: 20, lineHeight: 1.9 }}>
            {(quote.items || []).map((item, i) => <li key={i}>{item}</li>)}
          </ul>
          <table style={{ marginTop: 18 }}><tbody>
            <tr><td><b>Total Amount</b></td><td><b style={{ fontSize: 20, color: '#06183a' }}>{inr(quote.amount)}</b> one-time</td></tr>
          </tbody></table>
          {quote.note && <p style={{ marginTop: 14, color: '#64748b' }}>{quote.note}</p>}
          <p style={{ marginTop: 26 }}><b>WebXArtist Institute &amp; Agency</b><br />
            <span style={{ color: '#64748b' }}>{BUSINESS.address} · {BUSINESS.phone}</span></p>
        </div>
      </div>
    </>
  );
}

// ---------- Agency: Monthly Client Report ----------
function Reports({ data, setData, onPrint, askConfirm }) {
  const clients = data.people.filter((x) => x.kind === 'client');
  const issued = [...(Array.isArray(data.reports) ? data.reports : [])].sort((a, b) => b.id - a.id);
  const [f, setF] = useState({
    clientId: '', clientName: '', month: todayISO().slice(0, 7),
    calls: '', whatsappEnquiries: '', googleViews: '', reviewsAdded: '', workDone: '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const generate = (e) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === Number(f.clientId));
    const report = {
      id: Date.now(),
      clientId: client ? client.id : null,
      clientName: client ? client.name : f.clientName.trim(),
      phone: client ? (client.phone || '') : '',
      month: f.month,
      calls: Math.max(0, Math.round(Number(f.calls) || 0)),
      whatsappEnquiries: Math.max(0, Math.round(Number(f.whatsappEnquiries) || 0)),
      googleViews: Math.max(0, Math.round(Number(f.googleViews) || 0)),
      reviewsAdded: Math.max(0, Math.round(Number(f.reviewsAdded) || 0)),
      workDone: f.workDone.trim(),
      date: todayISO(),
    };
    if (!report.clientName || !report.month) return;
    setData((d) => ({ ...d, reports: [...(Array.isArray(d.reports) ? d.reports : []), report] }));
    onPrint(report);
  };
  const monthLabel = (m) => m ? new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '-';
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Monthly Client Report</h2>
      <form className="card" onSubmit={generate}>
        <div className="grid2">
          <div><label>Client</label>
            <select value={f.clientId} onChange={set('clientId')}>
              <option value="">Other business (type name below)</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label>Business Name (if not in client list)</label>
            <input value={f.clientName} onChange={set('clientName')} placeholder="Business name" disabled={Boolean(f.clientId)} /></div>
          <div><label>Report Month *</label><input type="month" required value={f.month} onChange={set('month')} /></div>
          <div><label>Calls Received</label><input type="number" min="0" value={f.calls} onChange={set('calls')} placeholder="0" /></div>
          <div><label>WhatsApp Enquiries</label><input type="number" min="0" value={f.whatsappEnquiries} onChange={set('whatsappEnquiries')} placeholder="0" /></div>
          <div><label>Google Profile Views</label><input type="number" min="0" value={f.googleViews} onChange={set('googleViews')} placeholder="0" /></div>
          <div><label>New Google Reviews</label><input type="number" min="0" value={f.reviewsAdded} onChange={set('reviewsAdded')} placeholder="0" /></div>
        </div>
        <label>Work Done This Month</label>
        <textarea rows="4" value={f.workDone} onChange={set('workDone')}
          placeholder="One work per line, e.g. 12 social media posts published" />
        <div className="form-actions">
          <button className="btn navy" type="submit">Generate Report</button>
        </div>
      </form>

      <h2>Saved Reports ({issued.length})</h2>
      {issued.length === 0 ? <p style={{ color: '#64748b' }}>No reports yet.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Client</th><th>Month</th><th>Calls</th><th>WhatsApp</th><th>Google Views</th><th>Reviews</th><th>Actions</th></tr></thead>
          <tbody>{issued.map((r) => (
            <tr key={r.id}>
              <td data-label="Client"><b>{r.clientName}</b></td>
              <td data-label="Month">{monthLabel(r.month)}</td>
              <td data-label="Calls">{r.calls}</td>
              <td data-label="WhatsApp">{r.whatsappEnquiries}</td>
              <td data-label="Google Views">{r.googleViews}</td>
              <td data-label="Reviews">{r.reviewsAdded}</td>
              <td data-label="Actions" className="cell-actions"><div className="actions">
                <button className="btn small navy" onClick={() => onPrint(r)}>View / Print</button>
                <button className="btn small ghost" onClick={() => askConfirm(`Delete report of ${r.clientName}?`, () => setData((d) => ({ ...d, reports: (d.reports || []).filter((x) => x.id !== r.id) })))}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

function ReportDocument({ report, back }) {
  const monthLabel = report.month
    ? new Date(report.month + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '-';
  const waText = `Hello, this is WebXArtist.\nYour monthly report for ${monthLabel} is ready.\nCalls received: ${report.calls}\nWhatsApp enquiries: ${report.whatsappEnquiries}\nGoogle profile views: ${report.googleViews}\nNew Google reviews: ${report.reviewsAdded}\nThank you for growing with WebXArtist.`;
  const num = (report.phone || '').replace(/\D/g, '');
  const metric = (label, value) => (
    <div className="card" style={{ textAlign: 'center' }}>
      <div className="k">{label}</div>
      <div className="v">{Number(value || 0).toLocaleString('en-IN')}</div>
    </div>
  );
  return (
    <>
      <div className="row no-print" style={{ marginBottom: 16 }}>
        <button className="btn ghost" onClick={back}>← Back</button>
        <button className="btn navy" onClick={() => window.print()}>Print / Save PDF</button>
        <a className="btn" target="_blank" rel="noreferrer"
          href={`https://wa.me/${num ? (num.length === 10 ? '91' + num : num) : ''}?text=${encodeURIComponent(waText)}`}>
          WhatsApp Summary
        </a>
      </div>
      <div className="doc">
        <div className="doc-head">
          <div className="doc-brand"><img src="/logo.jpg" alt="WebXArtist logo" />
            <div><b>WebXArtist Institute &amp; Agency</b>
              <div className="sub">{BUSINESS.address}<br />{BUSINESS.phone} · {BUSINESS.website}</div></div>
          </div>
          <div className="doc-title">
            <div className="big">MONTHLY REPORT</div>
            <div>{monthLabel}</div>
          </div>
        </div>
        <div className="doc-body">
          <p style={{ fontSize: 17 }}>Report for <b>{report.clientName}</b> · {monthLabel}</p>
          <div className="cards">
            {metric('Calls Received', report.calls)}
            {metric('WhatsApp Enquiries', report.whatsappEnquiries)}
            {metric('Google Profile Views', report.googleViews)}
            {metric('New Google Reviews', report.reviewsAdded)}
          </div>
          {report.workDone && (
            <>
              <h3 style={{ margin: '8px 0', color: '#06183a' }}>Work Done This Month</h3>
              <ul style={{ marginLeft: 20, lineHeight: 1.9 }}>
                {report.workDone.split('\n').map((x) => x.trim()).filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </>
          )}
          <p style={{ marginTop: 22, color: '#475569' }}>
            Thank you for growing with WebXArtist. We will continue working to bring you more calls, enquiries and customers next month.
          </p>
          <p style={{ marginTop: 20 }}><b>WebXArtist Institute &amp; Agency</b><br />
            <span style={{ color: '#64748b' }}>{BUSINESS.address} · {BUSINESS.phone}</span></p>
        </div>
      </div>
    </>
  );
}
