// Agency Leads: pure logic (status, pitch, follow-up, convert, import).
export const LEAD_STATUSES = ['New', 'Message Sent', 'Reply', 'Demo', 'Client', 'Not Interested'];
export const LEAD_CATEGORIES = ['Salon', 'Dental Clinic', 'Clinic', 'Medical / Pharmacy', 'Coaching', 'Gym', 'Restaurant', 'Real Estate', 'Other'];
export const LEAD_SERVICES = ['Website', 'Google Ads', 'Meta Ads', 'SEO / Google Profile', 'Social Media', '360 Digital Marketing', 'Graphic Designing'];

export const normPhone = (p) => String(p || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
export const isOpenLead = (l) => l && l.status !== 'Client' && l.status !== 'Not Interested';
export const leadFollowUpsDue = (leads, today) => (Array.isArray(leads) ? leads : [])
  .filter((l) => isOpenLead(l) && l.followUpDate && l.followUpDate <= today)
  .sort((a, b) => String(a.followUpDate).localeCompare(String(b.followUpDate)));

export function leadPitch(lead) {
  const name = (lead && lead.name) || 'your business';
  const cat = String((lead && lead.category) || '').toLowerCase();
  const service = (lead && lead.service) || 'Website';
  if (/dental|clinic|doctor/.test(cat))
    return `Hello Doctor, this is Khan Zahid from WebXArtist, Mumbra. I noticed ${name} does not have a proper website. We can build a professional website with treatments, timings and WhatsApp appointment booking, so patients searching on Google can reach you directly. Shall I make a free demo website for you first?`;
  if (/salon|beauty|spa/.test(cat))
    return `Hello, this is Khan Zahid from WebXArtist, Mumbra. I noticed ${name} does not have a proper website. We can build a professional website with services, offers and WhatsApp appointment booking, so customers searching on Google can book directly. Shall I make a free demo website for you first?`;
  if (/medical|pharmacy|chemist/.test(cat))
    return `Hello, this is Khan Zahid from WebXArtist, Mumbra. I noticed ${name} does not have a proper website. We can build a professional website with medicine enquiry and WhatsApp ordering, so nearby customers searching on Google can contact you directly. Shall I make a free demo website for you first?`;
  if (/coaching|classes|institute/.test(cat))
    return `Hello, this is Khan Zahid from WebXArtist, Mumbra. I noticed ${name} does not have a proper website. We can build a professional website with courses and WhatsApp admission enquiry, so students searching on Google can contact you directly. Shall I make a free demo website for you first?`;
  if (/gym|fitness/.test(cat))
    return `Hello, this is Khan Zahid from WebXArtist, Mumbra. I noticed ${name} does not have a proper website. We can build a professional website with plans and WhatsApp free-trial enquiry, so customers searching on Google can contact you directly. Shall I make a free demo website for you first?`;
  return `Hello, this is Khan Zahid from WebXArtist, Mumbra. We help businesses grow online with ${service} and digital marketing, so customers searching on Google can contact you directly on WhatsApp. Shall I make a free demo for ${name} first?`;
}

export const leadWaLink = (lead) => {
  const num = normPhone(lead && lead.phone);
  return `https://wa.me/${num ? '91' + num : ''}?text=${encodeURIComponent(leadPitch(lead))}`;
};

// Validate + dedupe imported leads against existing (by phone, else name+area).
export function mergeImportedLeads(existing, incoming, today) {
  const cur = Array.isArray(existing) ? existing : [];
  const seen = new Set(cur.map((l) => normPhone(l.phone) || `${String(l.name||'').toLowerCase()}|${String(l.area||'').toLowerCase()}`));
  const added = []; let skipped = 0;
  (Array.isArray(incoming) ? incoming : []).forEach((raw, i) => {
    const name = String((raw && raw.name) || '').trim();
    if (!name) { skipped++; return; }
    const key = normPhone(raw.phone) || `${name.toLowerCase()}|${String(raw.area || '').toLowerCase()}`;
    if (seen.has(key)) { skipped++; return; }
    seen.add(key);
    added.push({
      id: Date.now() + i, name, phone: normPhone(raw.phone),
      category: String(raw.category || 'Other'), area: String(raw.area || ''),
      address: String(raw.address || ''), service: String(raw.service || 'Website'),
      status: LEAD_STATUSES.includes(raw.status) ? raw.status : 'New',
      followUpDate: raw.followUpDate || today || '', note: String(raw.note || ''),
      source: String(raw.source || 'Import'), createdAt: today || '',
    });
  });
  return { leads: [...cur, ...added], added: added.length, skipped };
}

// Convert lead -> client person record (no invoices; fees added later).
export function leadToClient(lead, id, today) {
  const svc = String(lead.service || 'Website');
  const category = /social/.test(svc.toLowerCase()) ? 'Social Media Creatives'
    : /graphic/.test(svc.toLowerCase()) ? 'Graphic Designing'
    : /ads|seo|marketing|google|meta/.test(svc.toLowerCase()) ? '360 Digital Marketing'
    : 'Web Development';
  return {
    id, kind: 'client', name: lead.name, phone: normPhone(lead.phone),
    course: svc, category, batch: lead.area || '', address: lead.address || lead.area || '',
    status: 'Active', billingType: 'One-Time', startDate: today || '',
    sourceLeadId: lead.id,
  };
}
