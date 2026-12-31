import assert from 'node:assert';
import { DEFAULT_SERVICES, servicesOf, normalizeService } from '../lib/services.js';
let n=0; const t=(name,fn)=>{fn();n++;console.log('ok',name)};
t('one default 360 monthly package service, all businesses',()=>{
  assert.equal(DEFAULT_SERVICES.length,5);
  const s=DEFAULT_SERVICES[0];
  assert.equal(s.kind,'service'); assert.equal(s.title,'360 Digital Marketing');
  assert.ok(s.duration.includes('Monthly')); assert.ok(/all businesses/i.test(s.category));
  assert.ok(/har type ka business/i.test(s.whoFor));
  for(const k of ['shop','salon','clinic','coaching','restaurant','real estate','construction']) assert.ok(s.whoFor.toLowerCase().includes(k),k);
});
t('Websites, Maintenance, SEO, AEO, GEO are first topics in order',()=>{
  const s=servicesOf({})[0];
  assert.ok(s.topics[0].startsWith('Websites')); assert.ok(s.topics[1].startsWith('Website Maintenance'));
  assert.ok(s.topics[2].startsWith('SEO')); assert.ok(s.topics[3].startsWith('AEO')); assert.ok(s.topics[4].startsWith('GEO'));
  for(const k of ['Google Business','Social Media','Meta Ads','Google Ads','WhatsApp','Monthly Report']) assert.ok(s.topics.some(x=>x.includes(k)),k);
  assert.ok(s.tools.includes('SEO • AEO • GEO')); assert.ok(s.tools.includes('Websites'));
});
t('no invented price, ad budget separate note',()=>{
  const s=DEFAULT_SERVICES[0];
  assert.equal(s.fees,''); assert.ok(/ad budget/i.test(s.overview)&&/alag/i.test(s.overview));
});
t('edited service overrides, core topics stay on top, price editable',()=>{
  const edited={...DEFAULT_SERVICES[0],fees:'Rs. 14,999/month',topics:['Random point','SEO old']};
  const s=servicesOf({services:[edited]})[0];
  assert.equal(s.fees,'Rs. 14,999/month');
  assert.ok(s.topics[0].startsWith('Websites')); assert.ok(s.topics[2].startsWith('SEO —'));
  assert.ok(s.topics.includes('Random point')); assert.equal(servicesOf({services:[edited]}).length,5);
});
t('custom service added, blank ignored, kind forced service',()=>{
  const out=servicesOf({services:[{id:'service-x',title:'Website Only',kind:'course'},{id:'service-y',title:''}]});
  assert.equal(out.length,6); assert.equal(out[5].title,'Website Only'); assert.equal(out[5].kind,'service');
  assert.equal(normalizeService({id:'z',title:'T'}).kind,'service');
});
t('four new package cards, all business, no invented price',()=>{
  const titles=DEFAULT_SERVICES.map(x=>x.title);
  for(const k of ['Business Website Package','E-Commerce Package','SEO + AEO + GEO + GMB Package','Social Media Package']) assert.ok(titles.includes(k),k);
  for(const x of DEFAULT_SERVICES){ assert.equal(x.fees,'',x.title); assert.equal(x.kind,'service'); assert.ok(/all businesses/i.test(x.category),x.title); assert.ok(x.topics.length>=8,x.title); assert.ok(x.tools.length>=4,x.title); }
  const seo=DEFAULT_SERVICES.find(x=>x.title.startsWith('SEO'));
  for(const k of ['SEO','AEO','GEO','Google Business']) assert.ok(seo.topics.some(y=>y.includes(k)),k);
  const sm=DEFAULT_SERVICES.find(x=>x.title.startsWith('Social'));
  for(const k of ['Instagram','Facebook','Reels','Posters']) assert.ok(sm.topics.some(y=>y.includes(k)),k);
  assert.equal(servicesOf({}).length,5);
});
console.log(n+' services tests passed');
