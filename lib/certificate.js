// Certificate content helpers. The design follows the institute's
// reference certificate; the wording is generated course-wise from the
// selected catalogue course. Personal ID numbers are never copied into
// a certificate record or rendered on the certificate.
import qrcode from 'qrcode-generator';

export const CERTIFICATE_INSTITUTE_CODE = 'MH-33-0636128';
export const CERTIFICATE_PORTAL_URL = 'https://fees.webxartist.com/student';

const clean = (v) => String(v == null ? '' : v).trim();
const cleanList = (list) => {
  const seen = new Set(); const out = [];
  (Array.isArray(list) ? list : []).forEach((x) => {
    const t = clean(x);
    if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); }
  });
  return out;
};

export const certificateVerifyUrl = (number) => {
  const n = clean(number);
  return n ? `${CERTIFICATE_PORTAL_URL}?cert=${encodeURIComponent(n)}` : CERTIFICATE_PORTAL_URL;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

export const monthYearLabel = (iso) => {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(clean(iso));
  if (!m) return clean(iso);
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${month}-${m[1]}` : clean(iso);
};

export const certificatePeriodLabel = (start, end) => {
  const from = monthYearLabel(start);
  const to = monthYearLabel(end);
  if (from && to) return from === to ? from : `${from} to ${to}`;
  return from || to || '';
};

// "6 Months" -> "6-Month"; free text such as "1.5 Months" works too.
// Longer catalogue wording ("3-6 months (Frontend...)") is shortened to
// the part before the bracket so the sentence stays clean; the field is
// editable in the generator either way.
export const certificateDurationLabel = (duration) => {
  const raw = clean(duration).replace(/\s*\([^)]*\)\s*$/, '');
  const m = /^(\d+(?:\.\d+)?)\s*-?\s*months?$/i.exec(raw);
  if (m) return `${m[1]}-Month`;
  const y = /^(\d+(?:\.\d+)?)\s*-?\s*years?$/i.exec(raw);
  if (y) return `${y[1]}-Year`;
  return raw;
};

export const shortCourseDuration = (course) => {
  const raw = clean(course && course.duration).replace(/\s*\([^)]*\)\s*$/, '');
  return raw ? raw.replace(/\bmonths\b/i, 'Months').replace(/\bmonth\b/i, 'Month') : '';
};

// Bullet areas for the certificate: the course topics (short title
// before the dash) plus the tools line. This keeps even the 16-topic
// 360 course readable on one landscape page.
export const certificateAreas = (course) => {
  const topics = cleanList(course && course.topics).map((t) => {
    const short = t.split(/\s+[—–-]\s+/)[0].trim();
    return short || t;
  });
  return { topics: cleanList(topics), tools: cleanList(course && course.tools) };
};

export const certificateBody = (cert) => {
  const name = clean(cert && cert.name) || 'Student Name';
  const course = clean(cert && cert.course) || 'Course Name';
  const duration = certificateDurationLabel(cert && cert.duration);
  const period = certificatePeriodLabel(cert && cert.periodStart, cert && cert.periodEnd);
  const courseLabel = /course$/i.test(course) ? course : `${course} Course`;
  const first = `${name} has successfully completed ${duration ? `a ${duration} ` : 'the '}${courseLabel} at WebXArtist Institute.`;
  const second = `During the course, the student gained knowledge and hands-on skills in the following areas${period ? `. Period from ${period}` : ''}:`;
  return `${first} ${second}`;
};

// Build the stored/rendered certificate object. Only whitelisted fields
// are kept, so Aadhar or any other personal ID can never leak onto it.
export const normalizeCertificate = (input, course) => {
  const c = input || {};
  const areas = certificateAreas(course);
  const topics = cleanList(c.topics && c.topics.length ? c.topics : areas.topics);
  const tools = cleanList(c.tools && c.tools.length ? c.tools : areas.tools);
  const number = clean(c.number);
  return {
    id: c.id || null,
    number,
    studentId: c.studentId || null,
    name: clean(c.name),
    courseId: clean(c.courseId || (course && course.id)),
    course: clean(c.course || (course && course.title)),
    duration: clean(c.duration),
    periodStart: clean(c.periodStart),
    periodEnd: clean(c.periodEnd || c.date),
    date: clean(c.date || c.periodEnd),
    topics,
    tools,
    instituteCode: CERTIFICATE_INSTITUTE_CODE,
    verifyUrl: certificateVerifyUrl(number),
  };
};

export const certificateFileName = (cert) => 'WebXArtist-Certificate-'
  + (clean(cert && cert.name) || 'Student').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
  + (clean(cert && cert.number) ? '-' + clean(cert.number) : '') + '.pdf';

// Real, scannable QR matrix for the student-portal / certificate link.
export const qrMatrix = (text) => {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(String(text || CERTIFICATE_PORTAL_URL));
    qr.make();
    const n = qr.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, col) => qr.isDark(r, col)));
  } catch (e) { return []; }
};
