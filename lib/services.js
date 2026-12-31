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
  {
    id: 'service-business-website', kind: 'service',
    theme: 'agency', accent: '#06b6d4', accent2: '#2563eb', accent3: '#06183a', icon: 'code',
    eyebrow: 'Website • WhatsApp Enquiry • Google Ready', fees: '',
    title: 'Business Website Package', category: 'Website Package — All Businesses',
    tagline: 'Professional business website — customer ko trust mile aur seedha enquiry aaye.',
    duration: 'One-Time Package',
    overview: 'Aapke business ke liye fast, mobile-friendly professional website — services, photos, location aur ek-tap call/WhatsApp enquiry ke saath. Domain/hosting actual cost par alag hota hai, enquiry par confirm hoga.',
    whoFor: 'Har type ka business — shop, salon, clinic/doctor, coaching/classes, restaurant/cafe, gym, boutique, real estate, construction, medical/pharmacy, local services aur startup.',
    topics: [
      'Professional Website Design — aapke business ke hisaab se clean, premium look',
      'Mobile Friendly — phone, tablet aur computer sab par perfect chalegi',
      'Services / Products Pages — kya offer karte ho, saaf-saaf dikhega',
      'WhatsApp Enquiry Button — customer ek tap mein message karega',
      'Call Button + Google Map — customer seedha call kare ya shop par aaye',
      'Photo Gallery — shop, kaam aur team ki photos professional style mein',
      'Enquiry Form — naam, number aur requirement seedha aap tak',
      'Google Ready Setup — search mein dikhne ke liye basic SEO setup',
      'Fast Loading — website jaldi khulegi, customer rukega nahi',
      'Support & Guidance — launch ke baad bhi hum saath hain',
    ],
    tools: ['Websites', 'WhatsApp Business', 'Google Business Profile', 'SEO • AEO • GEO', 'Google Analytics', 'AI Tools'],
    future: [
      'Online trust aur pehchaan — customer ko business professional lagega',
      'Zyada calls aur WhatsApp enquiries seedha website se',
      'Google par search karne wale customer ko aapka business milega',
      '24x7 online dukaan — sote hue bhi enquiry aa sakti hai',
    ],
    roles: ['Shops & Showrooms', 'Salons & Clinics', 'Coaching & Classes', 'Restaurants & Cafes', 'Gyms & Boutiques', 'Real Estate & Construction', 'Medical & Pharmacy', 'Local Services & Startups'],
  },
  {
    id: 'service-ecommerce', kind: 'service',
    theme: 'agency', accent: '#f59e0b', accent2: '#db2777', accent3: '#3b0764', icon: 'chart',
    eyebrow: 'Online Store • Orders • Payments', fees: '',
    title: 'E-Commerce Package', category: 'Online Store Package — All Businesses',
    tagline: 'Apni online dukaan — products dikhao, order lo, payment online pao.',
    duration: 'One-Time Package',
    overview: 'Complete online store jahan customer product dekhe, cart mein daale aur order kare — payment aur WhatsApp order support ke saath. Domain/hosting aur payment gateway charges actual cost par alag hote hain.',
    whoFor: 'Har type ka business jo product bechta hai — boutique, fashion, electronics, grocery, pharmacy, cosmetics, gifts, home products, local brands aur startups.',
    topics: [
      'Online Store Design — professional dukaan jaisa premium look',
      'Product Pages — photo, price, size/colour options ke saath',
      'Categories & Search — customer ko product jaldi milega',
      'Cart & Checkout — asaan order process, kam steps mein',
      'Online Payment Setup — UPI, card aur net banking options',
      'WhatsApp Order Support — order par seedha chat aur confirmation',
      'Offers & Coupons — discount code aur sale banner setup',
      'Order Management — orders dekhna aur manage karna asaan',
      'Mobile Friendly Store — zyada order phone se aate hain, isliye perfect',
      'Google Ready Setup — search mein products dikhne ka basic setup',
    ],
    tools: ['Websites', 'WhatsApp Business', 'UPI Payments', 'Google Business Profile', 'Meta Ads', 'Google Ads', 'AI Tools'],
    future: [
      'Shop band hone ke baad bhi online order aayenge',
      'Sirf Mumbra nahi, door ke customer tak product pahunchega',
      'WhatsApp par photo bhejne ki jhanjhat khatam — link share karo',
      'Brand ki pehchaan aur customer ka bharosa badhega',
    ],
    roles: ['Boutiques & Fashion', 'Shops & Showrooms', 'Medical & Pharmacy', 'Grocery & Daily Needs', 'Cosmetics & Beauty', 'Electronics', 'Local Brands', 'Startups'],
  },
  {
    id: 'service-seo-aeo-geo-gmb', kind: 'service',
    theme: 'agency', accent: '#22c55e', accent2: '#0ea5e9', accent3: '#052e2b', icon: 'monitor',
    eyebrow: 'SEO • AEO • GEO • Google Business Profile', fees: '',
    title: 'SEO + AEO + GEO + GMB Package', category: 'Monthly Package — All Businesses',
    tagline: 'Google aur AI search dono mein aapka business upar dikhe.',
    duration: 'Monthly Package',
    overview: 'Jab customer Google ya AI (ChatGPT, Google AI) par search kare, aapka business dikhe aur recommend ho. Google Business Profile (Maps) complete care ke saath, taaki calls, direction aur enquiries badhein.',
    whoFor: 'Har type ka business — shop, salon, clinic/doctor, coaching/classes, restaurant/cafe, gym, boutique, real estate, construction, medical/pharmacy, local services aur startup.',
    topics: [
      'SEO — Google search mein business upar dikhe, zyada clicks aur calls',
      'AEO — AI answers (ChatGPT, Google AI) mein business recommend ho',
      'GEO — har area/location search mein visibility badhe',
      'Google Business Profile Setup — sahi category, services, timing, photos',
      'Maps Ranking Care — "near me" search mein aage dikhne ki koshish',
      'Reviews Care — reviews ka reply aur naye reviews ke liye guidance',
      'Google Posts — offers aur updates regular profile par',
      'Keyword Research — customer kya search karta hai, usi par kaam',
      'Website SEO Fixes — title, content aur speed ki basic sudhaar',
      'Monthly Report — ranking, calls aur growth ki clear report',
    ],
    tools: ['SEO • AEO • GEO', 'Google Business Profile', 'Google Search Console', 'Google Analytics', 'Websites', 'AI Tools'],
    future: [
      '"Near me" search mein customer ko sabse pehle aap dikhoge',
      'AI se poochhne wale customer ko bhi aapka naam milega',
      'Ads ke bina bhi regular calls aur enquiries ka rasta banega',
      'Competitor se aage — online pehchaan aur trust dono badhenge',
    ],
    roles: ['Shops & Showrooms', 'Salons & Clinics', 'Coaching & Classes', 'Restaurants & Cafes', 'Gyms & Boutiques', 'Real Estate & Construction', 'Medical & Pharmacy', 'Local Services & Startups'],
  },
  {
    id: 'service-social-media', kind: 'service',
    theme: 'agency', accent: '#ec4899', accent2: '#7c3aed', accent3: '#2e1065', icon: 'palette',
    eyebrow: 'Instagram • Facebook • Reels • Posters', fees: '',
    title: 'Social Media Package', category: 'Monthly Package — All Businesses',
    tagline: 'Instagram-Facebook par regular posts, reels aur posters — bina roz ki tension.',
    duration: 'Monthly Package',
    overview: 'Aapke business ki social media presence hum handle karte hain — professional posters, reels, captions aur regular posting, taaki followers badhein aur enquiry aaye. Ad budget (boost/ads ka paisa) package se alag hota hai.',
    whoFor: 'Har type ka business — shop, salon, clinic/doctor, coaching/classes, restaurant/cafe, gym, boutique, real estate, construction, medical/pharmacy, local services aur startup.',
    topics: [
      'Instagram + Facebook Handling — profile professional aur updated',
      'Professional Posters — offers, services aur festival posts design',
      'Reels Editing — hook wale short videos jo log dekhein aur share karein',
      'Captions & Hashtags — sahi words jo reach aur enquiry laayein',
      'Content Calendar — poore month ka plan pehle se ready',
      'Story Updates — daily/regular stories se customer juda rahe',
      'Profile Optimization — bio, highlights aur contact setup sahi',
      'Comment/DM Guidance — enquiry ko customer banane mein madad',
      'Festival & Offer Campaigns — season ke hisaab se special posts',
      'Monthly Report — reach, followers aur enquiry ki clear report',
    ],
    tools: ['Instagram', 'Facebook', 'Canva', 'Meta Ads', 'WhatsApp Business', 'AI Tools'],
    future: [
      'Roz dikhne se customer ke dimaag mein aapka naam rahega',
      'Followers aur reach badhegi — naye customer tak pahunch',
      'Reels share hongi toh free mein zyada logon tak business jayega',
      'DM aur WhatsApp par seedhi enquiry aayegi',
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
