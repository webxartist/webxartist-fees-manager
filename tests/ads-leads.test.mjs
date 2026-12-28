import assert from 'node:assert';
import fs from 'node:fs';
import { ADS_SOURCES, ADS_STATUSES, normalizeAdsLead, adsCounts, parseCsv, mergeImportedAdsLeads, adsWaLink, adsLeadToEnquiry, adsLeadToStudent, adsLeadToAgencyLead, adsLeadToClient, parseAdsWebhook } from '../lib/ads-leads.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

ok(ADS_SOURCES.join() === 'Google Ads,Meta Ads', 'sources');
ok(ADS_STATUSES.join() === 'New,Contacted,Interested,Admission/Client,Not Interested', 'statuses');
const g = normalizeAdsLead({ name: 'A', phone: '+91 98765 43210', course: '360', source: 'google' }, { section: 'institute', date: '2026-12-28' });
ok(g.section === 'institute' && g.source === 'Google Ads' && g.phone === '9876543210' && g.status === 'New', 'normalize google institute');
const m = normalizeAdsLead({ name: 'B', phone: '9876543211', service: 'Website', source: 'facebook' }, { section: 'agency' });
ok(m.section === 'agency' && m.source === 'Meta Ads' && m.courseService === 'Website', 'normalize meta agency');

const counts = adsCounts([g, m, { ...g, id: 3, source: 'Meta Ads', status: 'Interested', followUpDate: '2026-12-28' }, { ...m, id: 4, status: 'Admission/Client' }], 'institute', '2026-12-28');
ok(counts.total === 2 && counts.google === 1 && counts.meta === 1 && counts.newGoogle === 1 && counts.followUpDue === 1, 'counts by source institute only');
ok(adsCounts([g, m], 'agency', '2026-12-28').total === 1, 'counts agency separate');

const csv = 'name,phone,course,source,campaign,ad,date,note\n"Test, One",9876543212,360 Digital Marketing,Google Ads,"Camp, A",Ad 1,2026-12-28,"hello ""hi"""\nTwo,9876543213,Graphic Designing,Meta Ads,Camp B,Ad 2,2026-12-28,';
const rows = parseCsv(csv);
ok(rows.length === 2 && rows[0].name === 'Test, One' && rows[0].campaign === 'Camp, A' && rows[0].note === 'hello "hi"', 'csv quoted parse');
const imp = mergeImportedAdsLeads([], rows, { section: 'institute', date: '2026-12-28', followUpDate: '2026-12-28' });
ok(imp.added === 2 && imp.leads[1].source === 'Meta Ads', 'csv import');
const imp2 = mergeImportedAdsLeads(imp.leads, rows, { section: 'institute' });
ok(imp2.added === 0 && imp2.skipped === 2, 'import dedupe');
const impAgency = mergeImportedAdsLeads(imp.leads, rows, { section: 'agency' });
ok(impAgency.added === 2, 'same phone allowed other section');

ok(adsWaLink(g).startsWith('https://wa.me/919876543210?text=') && decodeURIComponent(adsWaLink(g)).includes('WebXArtist Institute'), 'wa institute');
ok(decodeURIComponent(adsWaLink(m)).includes('Khan Zahid from WebXArtist'), 'wa agency');

const enq = adsLeadToEnquiry({ ...g, campaign: 'C1', ad: 'A1' }, 50, '2026-12-28');
ok(enq.source === 'Google Ads' && enq.category === '360 Digital Marketing' && enq.note.includes('Campaign: C1') && enq.adsLeadId === g.id, 'convert enquiry');
const stu = adsLeadToStudent(g, 51, '2026-12-28');
ok(stu.kind === 'student' && stu.status === 'Active' && stu.sourceAdsLeadId === g.id, 'convert student');
const lead = adsLeadToAgencyLead(m, 52, '2026-12-28');
ok(lead.status === 'New' && lead.source === 'Meta Ads' && lead.service === 'Website', 'convert agency lead');
const cli = adsLeadToClient({ ...m, courseService: 'Google Ads' }, 53, '2026-12-28');
ok(cli.kind === 'client' && cli.category === '360 Digital Marketing' && cli.billingType === 'One-Time', 'convert client');

const googleHook = parseAdsWebhook({ lead_id: 'g123', campaign_name: 'Institute Camp', user_column_data: [
  { column_id: 'full_name', string_value: 'Hook User' },
  { column_id: 'phone_number', string_value: '+919876543214' },
  { column_id: 'course', string_value: 'Graphic Designing' },
] }, { section: 'institute', source: 'google', date: '2026-12-28' });
ok(googleHook.name === 'Hook User' && googleHook.phone === '9876543214' && googleHook.campaign === 'Institute Camp' && googleHook.externalId === 'g123', 'google webhook parse');
const metaHook = parseAdsWebhook({ field_data: [
  { name: 'full_name', values: ['Meta User'] },
  { name: 'phone_number', values: ['9876543215'] },
  { name: 'service', values: ['Website'] },
], ad_name: 'Ad X' }, { section: 'agency', source: 'meta', date: '2026-12-28' });
ok(metaHook.name === 'Meta User' && metaHook.source === 'Meta Ads' && metaHook.section === 'agency' && metaHook.ad === 'Ad X', 'meta webhook parse');
const generic = parseAdsWebhook({ name: 'Gen', phone: '9876543216', service: 'SEO' }, { section: 'agency', source: 'google', date: '2026-12-28' });
ok(generic.courseService === 'SEO' && generic.followUpDate === '2026-12-28', 'generic webhook');

const route = fs.readFileSync(new URL('../app/api/ads-lead/route.js', import.meta.url), 'utf8');
ok(route.includes('ADS_LEAD_WEBHOOK_SECRET') && route.includes('x-webhook-secret') && route.includes('google_key'), 'webhook secret check');
ok(route.includes("'data.adsLeads'") && route.includes('hub.challenge'), 'webhook atomic push + meta verify');
const page = fs.readFileSync(new URL('../app/page.js', import.meta.url), 'utf8');
ok(page.includes("'adsLeads', 'Ads Leads'") && page.includes('Google Ads Leads') && page.includes('Meta Ads Leads'), 'nav + tabs both sections');
ok(page.includes('Convert to Enquiry') && page.includes('Convert to Student') && page.includes('Convert to Lead') && page.includes('Convert to Client'), 'convert buttons');
ok(page.includes('Import CSV / JSON') && page.includes('adsLeads: arr(d.adsLeads)'), 'import + persist load');
console.log(`ads-leads tests: ${n} passed`);
