// Course / service catalogue: reusable structure for institute Courses now
// and agency Services later (kind: 'course' | 'service').
// Defaults are seeded in code; admin edits are stored in the ledger
// (data.courses) and override defaults by id. No salary/job guarantees.
export const DEFAULT_COURSES = [
  {
    id: 'course-360-digital-marketing', kind: 'course',
    theme: 'marketing', accent: '#f97316', accent2: '#db2777', accent3: '#7c3aed', icon: 'chart', eyebrow: 'Digital Marketing & Websites with Vibe Coding', fees: '',
    title: '360 Digital Marketing', category: '360 Digital Marketing',
    tagline: 'Digital Marketing & Websites with Vibe Coding — become a digital marketer and grow any business online.',
    duration: '6 months',
    overview: 'Complete practical training to promote a business on Google, Instagram, Facebook and WhatsApp — from creating content and running ads to getting real enquiries and sales.',
    whoFor: 'Students, job seekers, freelancers and business owners who want customers from online marketing.',
    topics: ['Digital marketing fundamentals and online business models', 'Social media marketing — Instagram, Facebook, reels and content planning', 'Meta Ads (Facebook & Instagram ads) — campaigns, targeting and budgets', 'Google Ads and Google Business Profile for local customers', 'SEO basics — ranking a website and Google profile in search', 'WhatsApp marketing and enquiry handling', 'Canva — posters, reels covers and social media creatives design', 'Content writing, captions and ad copy', 'Google Analytics and reading campaign reports', 'Freelancing and client handling — pricing, proposals and reporting', 'Vibe Coding — AI ke saath fast website banana', 'HTML — website ka structure banana', 'CSS — website design, colours aur layout', 'JavaScript — website mein interactive features', 'React — modern website components banana', 'Next.js — fast professional websites banana aur live karna'],
    tools: ['Meta Business Suite', 'Google Ads', 'Google Business Profile', 'Google Analytics', 'ChatGPT', 'Canva', 'Vibe Coding', 'HTML', 'CSS', 'JavaScript', 'React', 'Next.js'],
    future: ['Work as a digital marketer in a company or agency', 'Take freelance clients — shops, clinics, coaching classes and local businesses', 'Grow your own business with online enquiries', 'Build a personal brand and content page'],
    roles: ['Digital Marketer', 'Social Media Executive', 'Meta Ads / Google Ads Executive', 'SEO Executive', 'Freelance Marketer'],
  },
  {
    id: 'course-web-development', kind: 'course',
    theme: 'web', accent: '#06b6d4', accent2: '#2563eb', accent3: '#06183a', icon: 'code', eyebrow: 'Frontend • Full Stack • Live Projects', fees: '',
    title: 'Web Development (Frontend / Full Stack MERN)', category: 'Web Development',
    tagline: 'Become a Web Developer — build real websites and web apps.',
    duration: '3–6 months (Frontend 3 months, Full Stack MERN 6 months)',
    overview: 'Learn to design and build complete websites step by step — first the pages people see (frontend), then the full system behind them with login, database and payments (full stack).',
    whoFor: 'Students and job seekers who want a career in software, and freelancers who want to build websites for clients.',
    topics: ['HTML and CSS — page structure, styling and responsive design', 'JavaScript — logic, forms and interactive pages', 'Frontend projects — business websites, landing pages and portfolios', 'React and Next.js — modern web apps used by companies', 'Node.js and Express — server and APIs (Full Stack)', 'MongoDB — database for users, fees, orders and records (Full Stack)', 'Login systems, admin panels and payment integration basics', 'GitHub, hosting and deploying a live website on a domain', 'Real client-style projects from start to finish'],
    tools: ['HTML / CSS', 'JavaScript', 'React', 'Next.js', 'Node.js', 'MongoDB', 'GitHub', 'Vercel'],
    future: ['Work as a frontend or full stack web developer', 'Build websites for local businesses as a freelancer', 'Create your own web app or startup idea', 'Work remotely for clients in other cities and countries'],
    roles: ['Frontend Developer', 'Full Stack Developer (MERN)', 'Web Designer', 'Freelance Web Developer'],
  },
  {
    id: 'course-graphic-designing', kind: 'course',
    theme: 'design', accent: '#f5a400', accent2: '#ec4899', accent3: '#7c2d12', icon: 'palette', eyebrow: 'Posters • Logos • Branding', fees: '',
    title: 'Graphic Designing', category: 'Graphic Designing',
    tagline: 'Become a Graphic Designer — design posters, logos and social media creatives.',
    duration: '6 months',
    overview: 'Practical design training for print and social media — posters, banners, logos, visiting cards and Instagram creatives that businesses need every day.',
    whoFor: 'Creative students, job seekers and freelancers who want design work from shops, brands and social media pages.',
    topics: ['Basics MS Office — Word, Excel, PowerPoint aur computer basics pehle', 'Canva — posters, Instagram posts aur social media creatives design', 'Photoshop — photo editing, posters and social media creatives', 'Illustrator — logos, icons and vector design', 'AI Tools — AI se design ideas, images aur fast creative work', 'Design basics — colour, fonts, layout and alignment', 'Instagram post, reel cover and story design', 'Logo and brand identity design', 'Print-ready files for banners and signboards', 'Portfolio building and client work practice'],
    tools: ['MS Office', 'Canva', 'Photoshop', 'Illustrator', 'AI Tools'],
    future: ['Work as a graphic designer in an agency, print shop or company', 'Take freelance design orders from local businesses', 'Design for social media pages and brands', 'Start your own design or printing service'],
    roles: ['Graphic Designer', 'Social Media Designer', 'Print Designer', 'Freelance Designer'],
  },
  {
    id: 'course-core-concepts', kind: 'course',
    theme: 'computer', accent: '#22c55e', accent2: '#0ea5e9', accent3: '#064e3b', icon: 'monitor', eyebrow: 'Office • Internet • Computer Basics', fees: '',
    title: 'Core Concepts of Computer', category: 'Core Concepts of Computer',
    tagline: 'Computer ki strong neev — har job ke liye zaroori basic skills.',
    duration: '6 months',
    overview: 'Complete computer foundation course — from switching on a computer to office work, internet, documents and online forms, taught practically on computers.',
    whoFor: 'School and college students, beginners and job seekers who want confident computer skills for study and office work.',
    topics: ['MS Excel — tables, calculations, marksheets and bills', 'MS Word — letters, documents and formatting', 'MS PowerPoint — presentations and slides', 'Hardware / Software — computer parts, operating system aur software basics', 'Typing — English typing practice (Hindi basics ke saath)', 'Email & Internet — email banana, bhejna aur online forms', 'Canva — posters aur social media creatives design', 'Photoshop — photo editing aur poster design basics', 'Browsing — internet search, websites aur online kaam safely'],
    tools: ['MS Excel', 'MS Word', 'MS PowerPoint', 'Canva', 'Photoshop', 'Email & Internet', 'Web Browser', 'Typing Software'],
    future: ['Apply for office, data entry and computer operator jobs', 'Handle school/college projects and assignments confidently', 'Manage shop or office records on computer', 'Move to advanced courses — designing, marketing or web development'],
    roles: ['Computer Operator', 'Data Entry Operator', 'Office Assistant', 'Reception / Billing Assistant'],
  },
  {
    id: 'course-regular', kind: 'course',
    theme: 'regular', accent: '#8b5cf6', accent2: '#06b6d4', accent3: '#312e81', icon: 'book', eyebrow: 'School • College • Daily Practice', fees: '',
    title: 'Regular Course', category: 'Regular Students',
    tagline: 'Daily computer practice for school and college students.',
    duration: '3 months',
    overview: 'Regular computer classes for students — school/college computer topics with daily practical work on computers, so concepts become clear and marks improve.',
    whoFor: 'School and college students who want computer subject support with regular practice.',
    topics: ['School/college computer syllabus topics', 'Computer basics and practical lab work', 'MS Office basics — Word, Excel, PowerPoint', 'Typing and internet basics', 'Project and assignment help', 'Exam preparation and revision'],
    tools: ['MS Office', 'Internet', 'Typing Software'],
    future: ['Better marks in computer subject', 'Confident computer use for studies', 'Ready base for advanced courses like designing, marketing and web development'],
    roles: ['Student skill building', 'Foundation for advanced courses'],
  },
];

const cleanList = (v) => (Array.isArray(v) ? v : String(v || '').split('\n'))
  .map((x) => String(x).trim().replace(/^[-•*]\s*/, '')).filter(Boolean);

export const normalizeCourse = (c, fallback = {}) => ({
  id: String(c.id || fallback.id || '').trim(),
  kind: c.kind === 'service' ? 'service' : 'course',
  title: String(c.title || fallback.title || '').trim(),
  category: String(c.category || fallback.category || c.title || '').trim(),
  tagline: String(c.tagline || fallback.tagline || '').trim(),
  duration: String(c.duration || fallback.duration || '').trim(),
  fees: String(c.fees || fallback.fees || '').trim(),
  theme: String(c.theme || fallback.theme || 'web').trim(),
  accent: String(c.accent || fallback.accent || '#2563eb').trim(),
  accent2: String(c.accent2 || fallback.accent2 || '#06b6d4').trim(),
  accent3: String(c.accent3 || fallback.accent3 || '#06183a').trim(),
  icon: String(c.icon || fallback.icon || 'book').trim(),
  eyebrow: String(c.eyebrow || fallback.eyebrow || c.category || fallback.category || '').trim(),
  overview: String(c.overview || fallback.overview || '').trim(),
  whoFor: String(c.whoFor || fallback.whoFor || '').trim(),
  topics: cleanList(c.topics && c.topics.length ? c.topics : fallback.topics),
  tools: cleanList(c.tools && c.tools.length ? c.tools : fallback.tools),
  future: cleanList(c.future && c.future.length ? c.future : fallback.future),
  roles: cleanList(c.roles && c.roles.length ? c.roles : fallback.roles),
});

// 360 course: Canva in the course, and the website stack always at the
// BOTTOM (last) in this exact order — Vibe Coding, HTML, CSS, JavaScript,
// React, Next.js — as individual topics and tools. Strip removed
// platforms and guarantee this even when an older admin-edited copy
// (scrambled order, combined website topic, duplicates) is stored.
const CANVA_360_TOPIC = 'Canva — posters, reels covers and social media creatives design';
const BOTTOM_360_TOPICS = ['Vibe Coding — AI ke saath fast website banana', 'HTML — website ka structure banana', 'CSS — website design, colours aur layout', 'JavaScript — website mein interactive features', 'React — modern website components banana', 'Next.js — fast professional websites banana aur live karna'];
const BOTTOM_360_TOOLS = ['Vibe Coding', 'HTML', 'CSS', 'JavaScript', 'React', 'Next.js'];
const BOTTOM_360_MATCH = [/vibe coding/i, /\bhtml\b/i, /\bcss\b/i, /javascript|\bjs\b/i, /\breact\b/i, /next\.?js/i];
const sanitize360 = (c) => {
  if (!c || c.id !== 'course-360-digital-marketing') return c;
  const banned = /shopify|wordpress/i;
  const strip = (list) => (list || []).filter((x) => !banned.test(String(x)));
  const dedupe = (list) => { const seen = new Set(); return list.filter((x) => { const k = String(x).trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
  // Drop every existing stack item (wherever it sits, incl. the old
  // combined 'Website banana — HTML, CSS…' topic), keep the rest in
  // order, then append the canonical stack at the very bottom.
  const withBottom = (list, bottom) => {
    const rest = dedupe(strip(list)).filter((x) => !BOTTOM_360_MATCH.some((re) => re.test(String(x))));
    return [...rest, ...bottom];
  };
  const topicsWithBottom = (list) => {
    const out = withBottom(list, BOTTOM_360_TOPICS);
    if (!out.some((x) => /canva/i.test(String(x)))) out.splice(out.length - BOTTOM_360_TOPICS.length, 0, CANVA_360_TOPIC);
    return out;
  };
  const toolsWithBottom = (list) => {
    const out = withBottom(list, BOTTOM_360_TOOLS);
    if (!out.some((x) => /canva/i.test(String(x)))) out.splice(out.length - BOTTOM_360_TOOLS.length, 0, 'Canva');
    return out;
  };
  // Title stays '360 Digital Marketing'; eyebrow/tagline always carry the
  // current wording even if an older admin-edited copy is stored.
  return { ...c, title: DEFAULT_COURSES[0].title, category: DEFAULT_COURSES[0].category, eyebrow: DEFAULT_COURSES[0].eyebrow, tagline: DEFAULT_COURSES[0].tagline, overview: banned.test(c.overview || '') ? DEFAULT_COURSES[0].overview : c.overview, topics: topicsWithBottom(c.topics), tools: toolsWithBottom(c.tools), future: strip(c.future), roles: strip(c.roles) };
};

// Graphic Designing + CCC: required topic/tool order is guaranteed even
// when an older admin-edited copy is stored — required items first in
// order, no duplicates, extra edited items kept after them.
const dedupeList = (list) => { const seen = new Set(); return (list || []).filter((x) => { const k = String(x).trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
const orderRequired = (list, required) => {
  const items = dedupeList(list);
  const used = new Set(); const out = [];
  required.forEach((r) => {
    const key = r.split(' —')[0].trim().toLowerCase();
    const alias = key.includes('hardware') ? /hardware/ : key.includes('browsing') ? /browsing|internet, email/ : key.includes('basics ms office') ? /ms office|microsoft office/ : key.includes('ai tools') ? /ai tools|ai design/ : null;
    const hit = items.find((x) => !used.has(x) && (String(x).toLowerCase().includes(key) || (alias && alias.test(String(x).toLowerCase()))));
    out.push(hit || r); if (hit) used.add(hit);
  });
  items.forEach((x) => { if (!used.has(x)) out.push(x); });
  return dedupeList(out);
};
const GRAPHIC_TOPICS = ['Basics MS Office — Word, Excel, PowerPoint aur computer basics pehle', 'Canva — posters, Instagram posts aur social media creatives design', 'Photoshop — photo editing, posters and social media creatives', 'Illustrator — logos, icons and vector design', 'AI Tools — AI se design ideas, images aur fast creative work'];
const GRAPHIC_TOOLS = ['MS Office', 'Canva', 'Photoshop', 'Illustrator', 'AI Tools'];
const CCC_TOPICS = ['MS Excel — tables, calculations, marksheets and bills', 'MS Word — letters, documents and formatting', 'MS PowerPoint — presentations and slides', 'Hardware / Software — computer parts, operating system aur software basics', 'Typing — English typing practice (Hindi basics ke saath)', 'Email & Internet — email banana, bhejna aur online forms', 'Canva — posters aur social media creatives design', 'Photoshop — photo editing aur poster design basics', 'Browsing — internet search, websites aur online kaam safely'];
const CCC_TOOLS = ['MS Excel', 'MS Word', 'MS PowerPoint', 'Canva', 'Photoshop', 'Email & Internet', 'Web Browser'];
// Graphic Designing: CorelDRAW / Core Draw removed — strip it from
// topics/tools (and any other list) even in an older admin-edited
// stored copy, so it never shows on the card, tracking, admission
// preview, WhatsApp text or PDF card.
const CORELDRAW = /corel\s*draw|core\s*draw/i;
const stripCorelDraw = (list) => (list || []).filter((x) => !CORELDRAW.test(String(x)));
const sanitizeOrdered = (c) => {
  if (!c) return c;
  if (c.id === 'course-graphic-designing') {
    const d = DEFAULT_COURSES.find((x) => x.id === c.id);
    return { ...c, overview: CORELDRAW.test(c.overview || '') ? d.overview : c.overview, tagline: CORELDRAW.test(c.tagline || '') ? d.tagline : c.tagline, topics: orderRequired(stripCorelDraw(c.topics), GRAPHIC_TOPICS), tools: orderRequired(stripCorelDraw(c.tools), GRAPHIC_TOOLS), future: stripCorelDraw(c.future), roles: stripCorelDraw(c.roles) };
  }
  if (c.id === 'course-core-concepts') return { ...c, topics: orderRequired(c.topics, CCC_TOPICS), tools: orderRequired(c.tools, CCC_TOOLS) };
  return { ...c, topics: dedupeList(c.topics), tools: dedupeList(c.tools) };
};

// Stored (edited) courses override defaults by id; custom courses are added.
export const coursesOf = (data) => {
  const stored = data && Array.isArray(data.courses) ? data.courses : [];
  const byId = new Map(stored.filter((c) => c && c.id).map((c) => [c.id, c]));
  const out = DEFAULT_COURSES.map((d) => sanitizeOrdered(sanitize360(normalizeCourse(byId.get(d.id) || d, d))));
  stored.forEach((c) => {
    if (c && c.id && !DEFAULT_COURSES.some((d) => d.id === c.id) && String(c.title || '').trim()) {
      out.push(sanitizeOrdered(normalizeCourse(c)));
    }
  });
  return out;
};

export const courseForCategory = (courses, category) => {
  const list = Array.isArray(courses) ? courses : DEFAULT_COURSES;
  const key = String(category || '').trim().toLowerCase();
  if (!key) return null;
  return list.find((c) => c.category.toLowerCase() === key || c.title.toLowerCase() === key)
    || list.find((c) => key.includes(c.category.toLowerCase()) || c.category.toLowerCase().includes(key))
    || null;
};
