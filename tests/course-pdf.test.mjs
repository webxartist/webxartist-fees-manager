import assert from 'node:assert';
import { buildCourseCardPdf, coursePdfFileName } from '../lib/pdf.js';
import { DEFAULT_COURSES } from '../lib/courses.js';
import { DEFAULT_SERVICES } from '../lib/services.js';
const business={name:'WebXArtist Institute & Agency',address:'Shop No. 1, Uzair Heights, B Wing, Shibli Nagar, Shil Road, Mumbra - 400612',phone:'+91 81694 13149',website:'www.webxartist.com'};
// Agency service cards share this layout: the long 360 card renders at a
// compact scale, which used to let the chips overlap the eyebrow line
// ("WEBSITES • MAINTENANCE • SEO • AEO • GEO") — keep it one page.
const longCard={...DEFAULT_SERVICES[0],id:'test-long',
  tagline:'Complete monthly package — hum aapke business ki poori online presence handle karte hain, website se lekar ads tak sab kuch ek hi jagah.',
  eyebrow:'Websites • Website Maintenance • SEO • AEO • GEO • Google Business Profile • Social Media • Meta Ads • Google Ads'};
for(const course of [...DEFAULT_COURSES,...DEFAULT_SERVICES,longCard]){
  const {blob,fileName}=await buildCourseCardPdf({business,course});
  const buf=Buffer.from(await blob.arrayBuffer());
  assert.equal(buf.subarray(0,5).toString(),'%PDF-',course.title);
  assert.ok(buf.length>3000,course.title+' size '+buf.length);
  assert.equal(fileName,coursePdfFileName(course));
  const pages=(buf.toString('latin1').match(/\/Type \/Page[^s]/g)||[]).length;
  assert.equal(pages,1,course.title+' must fit one page, got '+pages);
  console.log(course.title,buf.length,fileName);
}
console.log('course-pdf tests pass');
