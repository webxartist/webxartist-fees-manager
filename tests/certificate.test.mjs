import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DEFAULT_COURSES } from '../lib/courses.js';
import {
  CERTIFICATE_INSTITUTE_CODE, certificateAreas, certificateBody,
  certificateFileName, certificatePeriodLabel, normalizeCertificate, qrMatrix,
} from '../lib/certificate.js';
import { buildCertificatePdf } from '../lib/pdf.js';

const business = { name: 'WebXArtist Institute & Agency', address: 'Shop No. 1, Uzair Heights, B Wing, Shibli Nagar, Shil Road, Mumbra - 400612', phone: '+91 81694 13149', website: 'www.webxartist.com' };
const logoDataUrl = 'data:image/jpeg;base64,' + readFileSync(new URL('../public/logo.jpg', import.meta.url)).toString('base64');

assert.equal(certificatePeriodLabel('2025-12-10', '2026-01-15'), 'December-2025 to January-2026');
assert.equal(certificatePeriodLabel('2026-01-02', '2026-01-28'), 'January-2026');
assert.ok(qrMatrix('https://fees.webxartist.com/student?cert=WXA-CERT-0001').length >= 21);

for (const course of DEFAULT_COURSES) {
  const areas = certificateAreas(course);
  assert.ok(areas.topics.length >= 6, course.title + ' topics');
  assert.ok(areas.tools.length >= 3, course.title + ' tools');
  assert.ok(!/corel\s*draw|core\s*draw|shopify|wordpress/i.test([...areas.topics, ...areas.tools].join(' ')), course.title + ' banned tool');

  const cert = normalizeCertificate({
    number: 'WXA-CERT-0001', name: 'Sample Student', courseId: course.id,
    course: course.title, duration: '6 Months',
    periodStart: '2026-01-10', periodEnd: '2026-07-10', date: '2026-07-10',
    aadharNumber: 'SHOULD-NOT-APPEAR', aadhar: 'SHOULD-NOT-APPEAR',
  }, course);
  assert.equal(cert.instituteCode, CERTIFICATE_INSTITUTE_CODE);
  assert.ok(!JSON.stringify(cert).includes('SHOULD-NOT-APPEAR'), 'personal ID leaked');
  assert.ok(!('aadharNumber' in cert) && !('aadhar' in cert));
  const body = certificateBody(cert);
  assert.ok(body.includes('6-Month ' + course.title + (/course$/i.test(course.title) ? '' : ' Course') + ' at WebXArtist Institute'), body);
  assert.ok(!body.includes('Course Course'), body);
  assert.ok(body.includes('Period from January-2026 to July-2026'), body);
  assert.equal(certificateFileName(cert), 'WebXArtist-Certificate-Sample-Student-WXA-CERT-0001.pdf');

  const { blob, fileName } = await buildCertificatePdf({ business, cert, course, logoDataUrl });
  const buf = Buffer.from(await blob.arrayBuffer());
  assert.equal(buf.subarray(0, 5).toString(), '%PDF-', course.title);
  assert.ok(buf.length > 20000, course.title + ' size ' + buf.length);
  assert.equal(fileName, certificateFileName(cert));
  const text = buf.toString('latin1');
  const pages = (text.match(/\/Type \/Page[^s]/g) || []).length;
  assert.equal(pages, 1, course.title + ' must be one page, got ' + pages);
  assert.ok(!text.includes('SHOULD-NOT-APPEAR'), course.title + ' personal ID in PDF');
  assert.ok(text.includes('AlexBrush'), course.title + ' script font embedded');
  console.log(course.title, buf.length, fileName);
}

// Bottom-spacing regression: Director label, signature and QR must sit
// clear of the inner gold border (PDF border bottom edge y=198mm;
// preview footer elements lifted well above the sheet bottom).
const pdfSrc = readFileSync(new URL('../lib/pdf.js', import.meta.url), 'utf8');
const directorY = Number(pdfSrc.match(/pdf\.text\('Director', 66, ([\d.]+)/)[1]);
assert.ok(directorY <= 188, 'Director baseline too close to border: ' + directorY);
const qrY = Number(pdfSrc.match(/const qs = 23, qx = 250, qy = ([\d.]+)/)[1]);
assert.ok(qrY + 23 <= 188, 'QR bottom too close to border: ' + (qrY + 23));
assert.ok(!pdfSrc.includes('[198, 195]'), 'signature baseline on border');
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
for (const sel of ['.cert-director{', '.cert-qr-wrap{']) {
  const rule = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
  const m = rule.match(/bottom:(\d+)%/);
  assert.ok(m && Number(m[1]) >= 10, sel + ' bottom lift missing: ' + rule);
}
assert.ok(css.includes('container-type:inline-size'), 'cert sheet container scaling');
console.log('certificate bottom-spacing regression pass');

console.log('certificate tests pass');
