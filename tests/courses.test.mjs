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
console.log(`\n${n}/${n} course tests passed`);
