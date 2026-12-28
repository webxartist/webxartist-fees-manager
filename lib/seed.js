// Empty starting ledger. No test/sample people, invoices or payments:
// a fresh install starts clean and real data is added by the admin.
export const SEED = {
  people: [],
  invoices: [],
  payments: [],
  enquiries: [],
  leads: [],
  adsLeads: [],
  expenses: [],
  attendance: [],
  certificates: [],
  projects: [],
  quotations: [],
  reports: [],
  courses: [], // empty = default course catalogue; admin edits stored here
  settings: { upiId: '', googleReviewLink: '', terms: 'Please pay each instalment by its due date. Thank you!' },
  counters: { person: 1, invoice: 1, payment: 1, invNo: 1, rctNo: 1, certNo: 1, qtNo: 1 },
};
