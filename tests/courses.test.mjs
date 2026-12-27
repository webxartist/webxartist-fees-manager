import assert from 'node:assert';
import { DEFAULT_COURSES, coursesOf, courseForCategory, normalizeCourse } from '../lib/courses.js';
let n=0; const t=(name,fn)=>{fn();n++;console.log('ok',name)};
t('5 default courses with topics/future/roles/duration',()=>{
  assert.equal(DEFAULT_COURSES.length,5);
  for(const c of DEFAULT_COURSES){assert.ok(c.title&&c.duration&&c.topics.length>=5&&c.future.length>=2&&c.roles.length>=1&&c.tools.length>=2,c.id)}
});
t('titles cover required courses',()=>{
  const titles=DEFAULT_COURSES.map(c=>c.title).join('|');
  for(const k of ['360 Digital Marketing','Web Development','Graphic Designing','Core Concepts of Computer','Regular']) assert.ok(titles.includes(k),k);
});
t('no salary guarantee wording',()=>{
  const all=JSON.stringify(DEFAULT_COURSES).toLowerCase();
  for(const bad of ['guaranteed salary','salary guarantee','100% job','guaranteed job','lakh per month']) assert.ok(!all.includes(bad),bad);
});
t('empty ledger uses defaults',()=>assert.equal(coursesOf({}).length,5));
t('edited course overrides default by id',()=>{
  const edited={...DEFAULT_COURSES[0],duration:'4 months',topics:['New topic']};
  const out=coursesOf({courses:[edited]});
  assert.equal(out[0].duration,'4 months'); assert.ok(out[0].topics.includes('New topic'));
  assert.equal(out.length,5);
});
t('custom course added, blank ignored',()=>{
  const out=coursesOf({courses:[{id:'course-x',title:'Video Editing',duration:'3 months'},{id:'course-y',title:''}]});
  assert.equal(out.length,6); assert.equal(out[5].title,'Video Editing');
});
t('category lookup incl Regular Students',()=>{
  assert.equal(courseForCategory(DEFAULT_COURSES,'Regular Students').id,'course-regular');
  assert.equal(courseForCategory(DEFAULT_COURSES,'360 Digital Marketing').id,'course-360-digital-marketing');
  assert.equal(courseForCategory(DEFAULT_COURSES,''),null);
});
t('normalize splits lines and strips bullets',()=>{
  const c=normalizeCourse({id:'x',title:'T',topics:'- A\n• B\n\nC',tools:['Canva']});
  assert.deepEqual(c.topics,['A','B','C']);
});
t('every default course has card theme/icon/eyebrow',()=>{
  for(const c of DEFAULT_COURSES){assert.ok(c.theme&&c.accent&&c.accent2&&c.accent3&&c.icon&&c.eyebrow,c.id)}
  assert.equal(new Set(DEFAULT_COURSES.map(c=>c.theme)).size,5);
});
t('fees + theme survive edit override, blank fees stays blank',()=>{
  const edited={...DEFAULT_COURSES[0],fees:'Rs. 25,000'};
  const out=coursesOf({courses:[edited]});
  assert.equal(out[0].fees,'Rs. 25,000'); assert.equal(out[0].theme,'marketing');
  assert.equal(out[1].fees,'');
});
t('360 has Canva/Vibe Coding/website stack, no Shopify/WordPress even in stored copy',()=>{
  const old={...DEFAULT_COURSES[0],topics:['WordPress and Shopify website basics'],tools:['WordPress','Shopify'],overview:'Learn WordPress'};
  const c=coursesOf({courses:[old]})[0];
  const all=JSON.stringify(c).toLowerCase();
  assert.ok(!all.includes('shopify')&&!all.includes('wordpress'));
  for(const k of ['Canva','Vibe Coding','HTML','CSS','JavaScript','React','Next.js']) assert.ok(c.tools.includes(k),k);
  assert.ok(c.topics.some(x=>x.includes('Vibe Coding')));
});
t('graphic order MS Office,Canva,Photoshop,Illustrator,AI then others; stored copy safeguarded no dup',()=>{
  const g=coursesOf({}).find(c=>c.id==='course-graphic-designing');
  assert.deepEqual(g.tools.slice(0,5),['MS Office','Canva','Photoshop','Illustrator','AI Tools']);
  for(const [i,k] of ['Basics MS Office','Canva','Photoshop','Illustrator','AI Tools'].entries()) assert.ok(g.topics[i].includes(k),g.topics[i]);
  const old={...g,topics:['Photoshop old','Canva old','Photoshop old'],tools:['Photoshop','Canva','Photoshop']};
  const out=coursesOf({courses:[old]}).find(c=>c.id===g.id);
  assert.ok(out.topics[0].includes('MS Office')); assert.ok(out.topics[1].includes('Canva')); assert.ok(out.topics[2].includes('Photoshop'));
  assert.equal(new Set(out.topics.map(x=>x.toLowerCase())).size,out.topics.length);
  assert.equal(new Set(out.tools.map(x=>x.toLowerCase())).size,out.tools.length);
});
t('CCC order Excel Word PowerPoint Hardware Typing Email Canva Photoshop Browsing; stored safeguarded',()=>{
  const c=coursesOf({}).find(x=>x.id==='course-core-concepts');
  const keys=['MS Excel','MS Word','MS PowerPoint','Hardware','Typing','Email & Internet','Canva','Photoshop','Browsing'];
  keys.forEach((k,i)=>assert.ok(c.topics[i].includes(k),c.topics[i]));
  assert.deepEqual(c.tools.slice(0,7),['MS Excel','MS Word','MS PowerPoint','Canva','Photoshop','Email & Internet','Web Browser']);
  const old={...c,topics:['Typing practice','MS Word docs','MS Word docs'],tools:['MS Word','MS Word']};
  const out=coursesOf({courses:[old]}).find(x=>x.id===c.id);
  keys.forEach((k,i)=>assert.ok(out.topics[i].toLowerCase().includes(k.toLowerCase().split(' /')[0]),out.topics[i]));
  assert.equal(new Set(out.topics.map(x=>x.toLowerCase())).size,out.topics.length);
});
t('360 title stays, eyebrow/tagline vibe coding wording even in stored copy',()=>{
  const phrase='Digital Marketing & Websites with Vibe Coding';
  const old={...DEFAULT_COURSES[0],title:'Old Name',eyebrow:'Growth Ads',tagline:'Old tagline'};
  const c=coursesOf({courses:[old]})[0];
  assert.equal(c.title,'360 Digital Marketing');
  assert.equal(c.eyebrow,phrase);
  assert.ok(c.tagline.includes(phrase),c.tagline);
});
t('360 bottom topics/tools are Vibe Coding,HTML,CSS,JavaScript,React,Next.js in order; stored copy safeguarded',()=>{
  const bottom=['Vibe Coding','HTML','CSS','JavaScript','React','Next.js'];
  const check=(c)=>{
    assert.deepEqual(c.topics.slice(-6).map(x=>x.split(' —')[0]),bottom);
    assert.deepEqual(c.tools.slice(-6),bottom);
    assert.ok(c.topics.some(x=>x.includes('Canva')));
    assert.ok(c.tools.includes('Canva'));
    assert.equal(new Set(c.topics.map(x=>x.toLowerCase())).size,c.topics.length);
    assert.equal(new Set(c.tools.map(x=>x.toLowerCase())).size,c.tools.length);
  };
  check(coursesOf({})[0]);
  check(DEFAULT_COURSES[0]);
  // Older stored copy: stack scrambled at top, combined website topic,
  // duplicates, extra topic after the stack, banned platforms.
  const old={...DEFAULT_COURSES[0],
    topics:['Next.js pehle','Website banana — HTML, CSS, JavaScript, React aur Next.js ke saath','Vibe Coding — AI ke saath fast website banana','Meta Ads basics','WordPress website','Extra admin topic','Meta Ads basics'],
    tools:['Next.js','React','Shopify','Meta Business Suite','HTML','Next.js']};
  const c=coursesOf({courses:[old]})[0];
  check(c);
  const all=JSON.stringify(c).toLowerCase();
  assert.ok(!all.includes('shopify')&&!all.includes('wordpress'));
  assert.ok(c.topics.indexOf('Extra admin topic')<c.topics.length-6);
  assert.ok(c.topics.indexOf('Meta Ads basics')<c.topics.length-6);
});
t('graphic designing has no CorelDRAW/Core Draw in topics/tools, stored copy stripped',()=>{
  const banned=/corel\s*draw|core\s*draw/i;
  const check=(c)=>{assert.ok(!banned.test(JSON.stringify(c)),JSON.stringify(c.topics));assert.deepEqual(c.tools.slice(0,5),['MS Office','Canva','Photoshop','Illustrator','AI Tools'])};
  check(coursesOf({}).find(c=>c.id==='course-graphic-designing'));
  check(DEFAULT_COURSES.find(c=>c.id==='course-graphic-designing'));
  const old={...DEFAULT_COURSES.find(c=>c.id==='course-graphic-designing'),
    topics:['CorelDRAW — banners and print design','Core Draw basics','Canva design','Extra topic'],
    tools:['CorelDRAW','Core Draw','Canva','Photoshop'],
    overview:'Learn CorelDRAW print design',future:['CorelDRAW print shop work','Agency designer']};
  const out=coursesOf({courses:[old]}).find(c=>c.id==='course-graphic-designing');
  check(out);
  assert.ok(out.topics.includes('Extra topic'));
});
console.log(`\n${n}/${n} course tests passed`);
