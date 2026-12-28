// Ads Leads (Google Ads + Meta Ads) for Institute & Agency: pure logic.
export const ADS_SOURCES = ['Google Ads', 'Meta Ads'];
export const ADS_STATUSES = ['New', 'Contacted', 'Interested', 'Admission/Client', 'Not Interested'];
export const ADS_SECTIONS = ['institute', 'agency'];

export const normPhone = (p) => String(p || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
export const normSource = (s) => /meta|facebook|instagram/i.test(String(s || '')) ? 'Meta Ads' : 'Google Ads';
export const normSection = (s) => /agency|client|business/i.test(String(s || '')) ? 'agency' : 'institute';
export const isOpenAdsLead = (l) => l && l.status !== 'Admission/Client' && l.status !== 'Not Interested';

const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);

export function normalizeAdsLead(raw, defaults = {}) {
  const r = raw || {};
  const section = normSection(r.section || defaults.section);
  return {
    id: r.id || defaults.id || Date.now(),
    section,
    name: clean(r.name || r.full_name || r.fullName, 100),
    phone: normPhone(r.phone || r.phone_number || r.whatsapp || r.mobile),
    email: clean(r.email, 120),
    courseService: clean(r.courseService || r.course || r.service || r.interest || defaults.courseService, 120),
    source: normSource(r.source || defaults.source),
    campaign: clean(r.campaign || r.campaign_name || defaults.campaign, 160),
    ad: clean(r.ad || r.ad_name || r.adgroup || r.ad_group || defaults.ad, 160),
    date: clean(r.date || r.createdAt || defaults.date, 20),
    status: ADS_STATUSES.includes(r.status) ? r.status : 'New',
    followUpDate: clean(r.followUpDate || r.follow_up_date || defaults.followUpDate, 20),
    note: clean(r.note || r.notes || r.message, 600),
    externalId: clean(r.externalId || r.lead_id || r.leadId, 120),
    convertedId: r.convertedId || null,
    convertedTo: clean(r.convertedTo, 40),
  };
}

export const adsLeadsOf = (leads, section, source) => (Array.isArray(leads) ? leads : [])
  .filter((l) => (!section || normSection(l.section) === section) && (!source || source === 'All' || normSource(l.source) === source));

export function adsCounts(leads, section, today) {
  const mine = adsLeadsOf(leads, section);
  const by = (src) => mine.filter((l) => normSource(l.source) === src);
  return {
    total: mine.length,
    google: by('Google Ads').length,
    meta: by('Meta Ads').length,
    newGoogle: by('Google Ads').filter((l) => l.status === 'New').length,
    newMeta: by('Meta Ads').filter((l) => l.status === 'New').length,
    followUpDue: mine.filter((l) => isOpenAdsLead(l) && l.followUpDate && today && l.followUpDate <= today).length,
    converted: mine.filter((l) => l.status === 'Admission/Client').length,
  };
}

// Minimal CSV parser (quoted fields, commas/newlines inside quotes).
export function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim())) rows.push(row);
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  const key = (h) => ({
    full_name: 'name', name: 'name', lead_name: 'name',
    phone_number: 'phone', phone: 'phone', whatsapp: 'phone', whatsapp_number: 'phone', mobile: 'phone', contact: 'phone',
    email: 'email', course: 'courseService', service: 'courseService', interest: 'courseService', course_service: 'courseService',
    source: 'source', platform: 'source', campaign: 'campaign', campaign_name: 'campaign',
    ad: 'ad', ad_name: 'ad', ad_group: 'ad', adgroup: 'ad',
    date: 'date', created_time: 'date', created_at: 'date', status: 'status',
    follow_up: 'followUpDate', follow_up_date: 'followUpDate', followup: 'followUpDate',
    note: 'note', notes: 'note', message: 'note', section: 'section', lead_id: 'externalId', id: 'externalId',
  }[h] || h);
  return rows.slice(1).map((r) => {
    const o = {};
    head.forEach((h, i) => { o[key(h)] = (r[i] || '').trim(); });
    if (o.date && o.date.includes('T')) o.date = o.date.slice(0, 10);
    return o;
  });
}

export function mergeImportedAdsLeads(existing, incoming, defaults = {}) {
  const cur = Array.isArray(existing) ? existing : [];
  const seen = new Set(cur.map((l) => l.externalId
    ? `ext|${l.externalId}`
    : `${normSection(l.section)}|${normSource(l.source)}|${normPhone(l.phone) || String(l.name || '').toLowerCase()}|${String(l.campaign || '').toLowerCase()}`));
  const added = []; let skipped = 0;
  (Array.isArray(incoming) ? incoming : []).forEach((raw, i) => {
    const lead = normalizeAdsLead(raw, { ...defaults, id: Date.now() + i });
    if (!lead.name && !lead.phone) { skipped++; return; }
    const k = lead.externalId ? `ext|${lead.externalId}`
      : `${lead.section}|${lead.source}|${lead.phone || lead.name.toLowerCase()}|${lead.campaign.toLowerCase()}`;
    if (seen.has(k)) { skipped++; return; }
    seen.add(k); added.push(lead);
  });
  return { leads: [...cur, ...added], added: added.length, skipped };
}

export function adsWaLink(lead) {
  const num = normPhone(lead && lead.phone);
  const isAgency = normSection(lead && lead.section) === 'agency';
  const msg = isAgency
    ? `Hello ${lead.name || 'sir'}, this is Khan Zahid from WebXArtist. Thank you for your enquiry about ${lead.courseService || 'our services'}. Please let me know a good time today to share complete details. Thank you!`
    : `Hello ${lead.name || ''}, this is WebXArtist Institute, Mumbra. Thank you for your enquiry about ${lead.courseService || 'our courses'}. Please let me know a good time today to share complete course, batch and fees details. Thank you!`;
  return `https://wa.me/${num ? '91' + num : ''}?text=${encodeURIComponent(msg)}`;
}

const inferStudentCategory = (course) => {
  const c = String(course || '').toLowerCase();
  if (/graphic|photoshop|illustrator|design/.test(c)) return 'Graphic Designing';
  if (/core|ccc|computer|tally/.test(c)) return 'Core Concepts of Computer';
  if (/web|mern|front|back|development/.test(c)) return 'Web Development';
  if (/regular/.test(c)) return 'Regular Students';
  return '360 Digital Marketing';
};

export function adsLeadToEnquiry(lead, id, today) {
  return {
    id, name: lead.name, phone: normPhone(lead.phone),
    course: lead.courseService || '', category: inferStudentCategory(lead.courseService),
    courseName: lead.courseService || '', batch: '', address: '', aadharNumber: '',
    date: today || lead.date || '', status: 'New', source: lead.source,
    followUpDate: lead.followUpDate || today || '',
    note: [lead.campaign && `Campaign: ${lead.campaign}`, lead.ad && `Ad: ${lead.ad}`, lead.note].filter(Boolean).join('\n'),
    adsLeadId: lead.id,
  };
}

export function adsLeadToStudent(lead, id, today) {
  return {
    id, kind: 'student', name: lead.name, phone: normPhone(lead.phone),
    course: lead.courseService || '', category: inferStudentCategory(lead.courseService),
    batch: '', address: '', status: 'Active', startDate: today || '',
    sourceAdsLeadId: lead.id,
  };
}

export function adsLeadToAgencyLead(lead, id, today) {
  return {
    id, name: lead.name, phone: normPhone(lead.phone), category: 'Other', area: '', address: '',
    service: lead.courseService || 'Website', status: 'New',
    followUpDate: lead.followUpDate || today || '',
    note: [`${lead.source} lead`, lead.campaign && `Campaign: ${lead.campaign}`, lead.ad && `Ad: ${lead.ad}`, lead.note].filter(Boolean).join('\n'),
    source: lead.source, createdAt: today || '', adsLeadId: lead.id,
  };
}

export function adsLeadToClient(lead, id, today) {
  const svc = String(lead.courseService || 'Website');
  const category = /social/.test(svc.toLowerCase()) ? 'Social Media Creatives'
    : /graphic/.test(svc.toLowerCase()) ? 'Graphic Designing'
    : /ads|seo|marketing|google|meta/.test(svc.toLowerCase()) ? '360 Digital Marketing'
    : 'Web Development';
  return {
    id, kind: 'client', name: lead.name, phone: normPhone(lead.phone),
    course: svc, category, batch: '', address: '', status: 'Active',
    billingType: 'One-Time', startDate: today || '', sourceAdsLeadId: lead.id,
  };
}

// Parse webhook payloads: generic JSON, Google Lead Form (user_column_data),
// Meta Lead Ads (field_data / entry[].changes[].value).
export function parseAdsWebhook(body, defaults = {}) {
  const b = body && typeof body === 'object' ? body : {};
  let raw = { ...b };
  // Meta entry/changes wrapper
  const changeVal = b.entry && b.entry[0] && b.entry[0].changes && b.entry[0].changes[0] && b.entry[0].changes[0].value;
  if (changeVal && typeof changeVal === 'object') raw = { ...changeVal, ...raw };
  const fields = {};
  const collect = (arr) => (Array.isArray(arr) ? arr : []).forEach((f) => {
    if (!f) return;
    const k = String(f.column_id || f.name || f.key || '').toLowerCase();
    const v = f.string_value || (Array.isArray(f.values) ? f.values[0] : f.value) || '';
    if (k) fields[k] = String(v);
  });
  collect(b.user_column_data); collect(raw.field_data); collect(b.field_data);
  const pick = (...keys) => { for (const k of keys) if (fields[k]) return fields[k]; return ''; };
  const merged = {
    ...raw,
    name: raw.name || raw.full_name || pick('full_name', 'name', 'first_name'),
    phone: raw.phone || raw.phone_number || pick('phone_number', 'phone', 'whatsapp_number', 'mobile_number'),
    email: raw.email || pick('email'),
    courseService: raw.courseService || raw.course || raw.service || pick('course', 'service', 'interest', 'which_course_are_you_interested_in'),
    campaign: raw.campaign || raw.campaign_name || (b.campaign_name) || '',
    ad: raw.ad || raw.ad_name || raw.adgroup_name || '',
    externalId: raw.externalId || raw.lead_id || raw.leadgen_id || (changeVal && changeVal.leadgen_id) || '',
    date: defaults.date || '',
    followUpDate: defaults.date || '',
  };
  return normalizeAdsLead(merged, defaults);
}
