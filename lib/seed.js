export const SEED = {
  people: [
    { id: 1, kind: 'student', name: 'Ameen Khan', phone: '', course: 'Web Development', batch: 'Morning', address: 'Shibli Nagar, Mumbra', startDate: '2026-12-22' },
  ],
  invoices: [
    { id: 1, personId: 1, number: 'WXA-INV-0001', title: 'Web Development Course Fees (6 Months) (1/5)', amount: 5000, issued: '2026-12-22', due: '2026-12-22' },
    { id: 2, personId: 1, number: 'WXA-INV-0002', title: 'Web Development Course Fees (6 Months) (2/5)', amount: 5000, issued: '2026-12-22', due: '2027-01-22' },
    { id: 3, personId: 1, number: 'WXA-INV-0003', title: 'Web Development Course Fees (6 Months) (3/5)', amount: 5000, issued: '2026-12-22', due: '2027-02-22' },
    { id: 4, personId: 1, number: 'WXA-INV-0004', title: 'Web Development Course Fees (6 Months) (4/5)', amount: 5000, issued: '2026-12-22', due: '2027-03-22' },
    { id: 5, personId: 1, number: 'WXA-INV-0005', title: 'Web Development Course Fees (6 Months) (5/5)', amount: 5000, issued: '2026-12-22', due: '2027-04-22' },
  ],
  payments: [
    { id: 1, invoiceId: 1, receipt: 'WXA-RCT-0001', amount: 5000, date: '2026-12-22', method: 'Admission payment' },
  ],
  enquiries: [],
  expenses: [],
  attendance: [],
  certificates: [],
  projects: [],
  quotations: [],
  reports: [],
  settings: { upiId: '', googleReviewLink: '', terms: 'Please pay each instalment by its due date. Thank you!' },
  counters: { person: 2, invoice: 6, payment: 2, invNo: 6, rctNo: 2, certNo: 1, qtNo: 1 },
};
