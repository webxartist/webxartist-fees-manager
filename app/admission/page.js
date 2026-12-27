'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_COURSES, courseForCategory } from '../../lib/courses';

// Public Online Admission Form for WebXArtist Institute.
// No login: anyone with the link can submit an admission enquiry.
// Submissions land in the admin Enquiries list via POST /api/admission.

const CATEGORIES = [
  'Web Development',
  '360 Digital Marketing',
  'Graphic Designing',
  'Core Concepts of Computer',
  'Regular Students',
];
const ADDRESS = 'Shop No. 1, Uzair Heights, B Wing, Shibli Nagar, Shil Road, Mumbra - 400612';
const INSTITUTE_WHATSAPP = '918169413149';

export default function AdmissionPage() {
  const [f, setF] = useState({
    name: '', phone: '', aadharNumber: '', category: '', course: '', batch: '', address: '', note: '', website: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [courses, setCourses] = useState(DEFAULT_COURSES);
  const [showDetail, setShowDetail] = useState(false);
  // Admin-edited course details (public catalogue only); defaults if offline.
  useEffect(() => {
    fetch('/api/courses').then((r) => r.json()).then((j) => {
      if (j && Array.isArray(j.courses) && j.courses.length) setCourses(j.courses);
    }).catch(() => {});
  }, []);
  const selectedCourse = courseForCategory(courses, f.category);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const name = f.name.trim();
    const phone = f.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (name.length < 2) { setError('Please enter the student full name.'); return; }
    if (!/^[6-9]\d{9}$/.test(phone)) { setError('Please enter a valid 10-digit WhatsApp number.'); return; }
    if (!f.category) { setError('Please select a course category.'); return; }
    const aadharNumber = f.aadharNumber.replace(/\D/g, '');
    if (aadharNumber && !/^\d{12}$/.test(aadharNumber)) { setError('Please enter a valid 12-digit Aadhar number, or leave it blank.'); return; }
    setBusy(true);
    try {
      const r = await fetch('/api/admission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, name, phone, aadharNumber }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.ok) {
        setError((j && j.error) || 'Something went wrong. Please try again or contact us on WhatsApp.');
        setBusy(false);
        return;
      }
      setDone(true);
    } catch (err) {
      setError('Network problem. Please check your connection and try again.');
    }
    setBusy(false);
  };

  const waMsg = encodeURIComponent(
    `Hello, I just filled the Online Admission Form for WebXArtist Institute.\nName: ${f.name.trim()}\nCourse: ${f.category}${f.course.trim() ? ' - ' + f.course.trim() : ''}\nPlease share the admission details. Thank you!`
  );

  return (
    <div style={{ minHeight: '100dvh', padding: 'clamp(16px,4vw,40px) 14px calc(28px + env(safe-area-inset-bottom))' }}>
      <div style={{ maxWidth: 620, margin: '0 auto' }}>
        <div className="hero" style={{ textAlign: 'center' }}>
          <img src="/logo.jpg" alt="WebXArtist logo"
            style={{ width: 84, height: 84, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 12px', border: '3px solid #f5a400' }} />
          <h1>WebXArtist Institute</h1>
          <p style={{ margin: '0 auto' }}>Online Admission Form</p>
          <p style={{ margin: '8px auto 0', fontSize: 14, opacity: 0.85 }}>{ADDRESS}</p>
        </div>

        <div className="card" style={{ marginTop: 18, padding: 'clamp(18px,4vw,30px)' }}>
          {done ? (
            <div style={{ textAlign: 'center', padding: '10px 0' }}>
              <div aria-hidden="true" style={{
                width: 68, height: 68, borderRadius: '50%', margin: '0 auto 14px',
                background: '#e3f6ec', color: '#0a7d42', fontSize: 34, fontWeight: 800,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>✓</div>
              <h2 style={{ margin: '0 0 8px' }}>Thank You, {f.name.trim().split(/\s+/)[0]}!</h2>
              <p style={{ color: '#475569' }}>
                Your admission enquiry for <b>{f.category}</b> has been received.
                WebXArtist Institute will contact you on your WhatsApp number shortly
                with complete course, batch and fees details.
              </p>
              <a className="btn navy" style={{ marginTop: 20, width: '100%', minHeight: 52 }}
                href={`https://wa.me/${INSTITUTE_WHATSAPP}?text=${waMsg}`} target="_blank" rel="noreferrer">
                Chat with Institute on WhatsApp
              </a>
              <p className="sub" style={{ marginTop: 14 }}>{ADDRESS}</p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <h2 style={{ marginTop: 0 }}>Admission Enquiry</h2>
              <p className="sub">Fill this short form. Our team will contact you on WhatsApp with course, batch and fees details.</p>

              <label htmlFor="adm-name">Student Full Name *</label>
              <input id="adm-name" required autoComplete="name" value={f.name} onChange={set('name')}
                placeholder="e.g. Mohammad Ahmad" maxLength={80} />

              <label htmlFor="adm-phone">WhatsApp Number *</label>
              <input id="adm-phone" required type="tel" inputMode="tel" autoComplete="tel"
                value={f.phone} onChange={set('phone')} placeholder="10-digit mobile number" maxLength={15} />

              <label htmlFor="adm-aadhar">Aadhar Number</label>
              <input id="adm-aadhar" inputMode="numeric" autoComplete="off"
                value={f.aadharNumber.replace(/\D/g, '').slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ')}
                onChange={(e) => setF({ ...f, aadharNumber: e.target.value.replace(/\D/g, '').slice(0, 12) })}
                placeholder="XXXX XXXX XXXX (12 digits)" maxLength={14} />
              <p className="sub" style={{ marginTop: 4 }}>Admission ke liye Aadhar number chahiye. Ye sirf institute ke record ke liye hai.</p>

              <label htmlFor="adm-category">Course Category *</label>
              <select id="adm-category" required value={f.category} onChange={set('category')}>
                <option value="">Select a course category</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>

              {selectedCourse && (
                <div style={{ marginTop: 14, background: '#eef4ff', border: '1px solid #c7dbff', borderRadius: 14, padding: '14px 16px' }}>
                  <b>{selectedCourse.title}</b>
                  <div className="sub" style={{ marginTop: 2 }}>{selectedCourse.tagline} · Duration: {selectedCourse.duration}</div>
                  <button type="button" className="btn small ghost" style={{ marginTop: 10 }}
                    onClick={() => setShowDetail(!showDetail)}>
                    {showDetail ? 'Hide Course Details' : 'View Course Details — kya sikhaya jayega?'}
                  </button>
                  {showDetail && (
                    <div style={{ marginTop: 12, color: '#334155', lineHeight: 1.6, fontSize: 15 }}>
                      <p style={{ marginTop: 0 }}>{selectedCourse.overview}</p>
                      <b>What you will learn</b>
                      <ul style={{ margin: '6px 0 12px', paddingLeft: 20 }}>
                        {selectedCourse.topics.map((t) => <li key={t}>{t}</li>)}
                      </ul>
                      <b>Tools:</b> {selectedCourse.tools.join(', ')}
                      <div style={{ marginTop: 12 }}><b>After this course, you can</b>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                          {selectedCourse.future.map((t) => <li key={t}>{t}</li>)}
                        </ul>
                      </div>
                      <p style={{ marginBottom: 0 }}><b>Career roles:</b> {selectedCourse.roles.join(' · ')}</p>
                    </div>
                  )}
                </div>
              )}

              <label htmlFor="adm-course">Course Name</label>
              <input id="adm-course" value={f.course} onChange={set('course')}
                placeholder="e.g. Full Stack Web Development" maxLength={100} />

              <label htmlFor="adm-batch">Preferred Batch / Time</label>
              <input id="adm-batch" value={f.batch} onChange={set('batch')}
                placeholder="e.g. Morning / Evening" maxLength={60} />

              <label htmlFor="adm-address">Address</label>
              <input id="adm-address" autoComplete="street-address" value={f.address} onChange={set('address')}
                placeholder="Area, Mumbra" maxLength={160} />

              <label htmlFor="adm-note">Note</label>
              <textarea id="adm-note" rows="3" value={f.note} onChange={set('note')}
                placeholder="Any question for us? (optional)" maxLength={400} />

              {/* Honeypot: hidden from people, bots fill it and get silently dropped. */}
              <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
                <label htmlFor="adm-website">Website</label>
                <input id="adm-website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} />
              </div>

              {error && (
                <p role="alert" style={{
                  marginTop: 16, background: '#fde4e4', color: '#b00020', border: '1px solid #f3b8b8',
                  borderRadius: 12, padding: '12px 14px', fontSize: 14,
                }}>{error}</p>
              )}

              <button className="btn navy" type="submit" disabled={busy}
                style={{ width: '100%', minHeight: 54, marginTop: 22, fontSize: 16 }}>
                {busy ? 'Submitting...' : 'Submit Admission Enquiry'}
              </button>
              <p className="sub" style={{ textAlign: 'center', marginTop: 12 }}>
                Prefer to talk directly?{' '}
                <a href={`https://wa.me/${INSTITUTE_WHATSAPP}`} target="_blank" rel="noreferrer"
                  style={{ color: '#0b3d91', fontWeight: 700, textDecoration: 'underline' }}>
                  WhatsApp +91 81694 13149
                </a>
              </p>
            </form>
          )}
        </div>

        <p className="sub" style={{ textAlign: 'center', marginTop: 18 }}>
          <b>WebXArtist Institute</b> · {ADDRESS}
        </p>
      </div>
    </div>
  );
}
