// Agency Services catalogue — same card structure as institute Courses
// (kind: 'service'), stored separately in the ledger (data.services) so
// agency cards never appear on the admission form / certificate list.
// Defaults are seeded in code; admin edits override defaults by id.
// No price is invented: blank fees shows "Price: Enquiry par confirm".
import { normalizeCourse } from './courses.js';

export const DEFAULT_SERVICES = [
  {
    id: 'service-360-digital-marketing', kind: 'service',
    theme: 'agency', accent: '#f97316', accent2: '#2563eb', accent3: '#06183a', icon: 'chart',
    eyebrow: 'Websites • Maintenance • SEO • AEO • GEO', fees: '',
    title: '360 Digital Marketing', category: 'Monthly Package — All Businesses',
    tagline: 'Complete monthly package — hum aapke business ki poori online presence handle karte hain.',
    duration: 'Monthly Package',
    overview: 'Ek hi monthly package mein website, Google, social media aur ads — taaki customer jahan bhi search kare, aapka business dikhe aur call/WhatsApp enquiry aaye. Ad budget (Google/Meta par lagne wala paisa) package se alag hota hai.',
    whoFor: 'Har type ka business — shop, salon, clinic/doctor, coaching/classes, restaurant/cafe, gym, boutique, real estate, construction, medical/pharmacy, local services aur startup. Chhota business ho ya bada, package sabke liye hai.',
    topics: [
      'Websites — professional business website, WhatsApp enquiry button ke saath',
      'Website Maintenance — updates, content changes aur website ki complete care',
      'SEO — Google search mein business upar dikhe, zyada calls aur enquiries',
      'AEO — AI answers (ChatGPT, Google AI) mein aapka business recommend ho',
      'GEO — har area/location search mein business ki visibility badhe',
      'Google Business Profile / Maps — profile setup, photos, posts aur reviews care',
      'Social Media — Instagram/Facebook posts, reels aur posters regular',
      'Meta Ads — Facebook/Instagram ads se enquiry aur customers',
      'Google Ads — search karne wale customer ko seedha aapka business dikhe',
      'Content & Design — posters, creatives aur captions professional style mein',
      'WhatsApp Enquiry Setup — customer ek tap mein message kar sake',
      'Monthly Report & Support — har month kaam aur result ki clear report',
    ],
    tools: ['Websites', 'SEO • AEO • GEO', 'Google Business Profile', 'Google Ads', 'Meta Ads', 'Instagram', 'Facebook', 'WhatsApp Business', 'Canva', 'AI Tools', 'Google Analytics'],
    future: [
      'Zyada calls aur WhatsApp enquiries — customer seedha aap tak pahunche',
      'Google aur AI search dono mein business dikhe — online trust aur pehchaan bane',
      'Regular online presence bina roz ke jhanjhat — sab hum handle karte hain',
      'Website hamesha updated aur professional — customer ko bharosa mile',
    ],
    roles: ['Shops & Showrooms', 'Salons & Clinics', 'Coaching & Classes', 'Restaurants & Cafes', 'Gyms & Boutiques', 'Real Estate & Construction', 'Medical & Pharmacy', 'Local Services & Startups'],
  },
];

const CORE_TOPICS = DEFAULT_SERVICES[0].topics.slice(0, 5);
const CORE_MATCH = [/^websites\b/i, /website maintenance/i, /^seo\b/i, /^aeo\b/i, /^geo\b/i];

// 360 service: Websites, Website Maintenance and SEO/AEO/GEO always stay
// at the TOP in this order, even if an older admin-edited copy is stored.
const sanitize360Service = (c) => {
  if (!c || c.id !== 'service-360-digital-marketing') return c;
  const seen = new Set();
  const rest = (c.topics || []).filter((x) => {
    const k = String(x).trim().toLowerCase();
    if (!k || seen.has(k) || CORE_MATCH.some((re) => re.test(String(x).trim()))) return false;
    seen.add(k); return true;
  });
  const tools = [...(c.tools || [])];
  if (!tools.some((x) => /seo/i.test(String(x)))) tools.splice(1, 0, 'SEO • AEO • GEO');
  if (!tools.some((x) => /^websites$/i.test(String(x).trim()))) tools.unshift('Websites');
  return {
    ...c,
    title: DEFAULT_SERVICES[0].title,
    category: DEFAULT_SERVICES[0].category,
    eyebrow: DEFAULT_SERVICES[0].eyebrow,
    topics: [...CORE_TOPICS, ...rest],
    tools: [...new Set(tools)],
  };
};

export const normalizeService = (s, fallback = {}) =>
  sanitize360Service({ ...normalizeCourse(s, fallback), kind: 'service' });

// Stored (edited) services override defaults by id; custom services added.
export const servicesOf = (data) => {
  const stored = data && Array.isArray(data.services) ? data.services : [];
  const byId = new Map(stored.filter((s) => s && s.id).map((s) => [s.id, s]));
  const out = DEFAULT_SERVICES.map((d) => normalizeService(byId.get(d.id) || d, d));
  stored.forEach((s) => {
    if (s && s.id && !DEFAULT_SERVICES.some((d) => d.id === s.id) && String(s.title || '').trim()) {
      out.push(normalizeService(s));
    }
  });
  return out;
};
