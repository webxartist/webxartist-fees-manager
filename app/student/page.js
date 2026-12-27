'use client';
import { useState } from 'react';

// Public Student Portal: student enters Student ID + WhatsApp number and
// sees only their own course, fees and attendance summary.

const ADDRESS = 'Shop No. 1, Uzair Heights, B Wing, Shibli Nagar, Shil Road, Mumbra - 400612';
const inr = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-IN');
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '-');

export default function StudentPortalPage() {
  const [f, setF] = useState({ studentId: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [student, setStudent] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setStudent(null);
    if (!f.studentId.trim()) { setError('Please enter your Student ID.'); return; }
    if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''))) {
      setError('Please enter your valid 10-digit WhatsApp number.'); return;
    }
    setBusy(true);
    try {
      const r = await fetch('/api/student-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.ok) setError((j && j.error) || 'Something went wrong. Please try again.');
      else setStudent(j.student);
    } catch (err) {
      setError('Network problem. Please check your connection and try again.');
    }
    setBusy(false);
  };

  return (
    <div style={{ minHeight: '100dvh', padding: 'clamp(16px,4vw,40px) 14px calc(28px + env(safe-area-inset-bottom))' }}>
      <div style={{ maxWidth: 620, margin: '0 auto' }}>
        <div className="hero" style={{ textAlign: 'center' }}>
          <img src="/logo.jpg" alt="WebXArtist logo"
            style={{ width: 84, height: 84, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 12px', border: '3px solid #f5a400' }} />
          <h1>WebXArtist Institute</h1>
          <p style={{ margin: '0 auto' }}>Student Portal</p>
          <p style={{ margin: '8px auto 0', fontSize: 14, opacity: 0.85 }}>{ADDRESS}</p>
        </div>

        <div className="card" style={{ marginTop: 18, padding: 'clamp(18px,4vw,30px)' }}>
          {!student ? (
            <form onSubmit={submit} noValidate>
              <h2 style={{ marginTop: 0 }}>Check Your Fees &amp; Attendance</h2>
              <p className="sub">Enter your Student ID and the WhatsApp number given at admission.</p>
              <label htmlFor="sp-id">Student ID *</label>
              <input id="sp-id" required value={f.studentId} onChange={set('studentId')}
                placeholder="e.g. RG015" autoCapitalize="characters" maxLength={30} />
              <label htmlFor="sp-phone">WhatsApp Number *</label>
              <input id="sp-phone" required type="tel" inputMode="tel" autoComplete="tel"
                value={f.phone} onChange={set('phone')} placeholder="10-digit mobile number" maxLength={15} />
              {error && (
                <p role="alert" style={{
                  marginTop: 16, background: '#fde4e4', color: '#b00020', border: '1px solid #f3b8b8',
                  borderRadius: 12, padding: '12px 14px', fontSize: 14,
                }}>{error}</p>
              )}
              <button className="btn navy" type="submit" disabled={busy}
                style={{ width: '100%', minHeight: 54, marginTop: 22, fontSize: 16 }}>
                {busy ? 'Checking...' : 'View My Details'}
              </button>
              <p className="sub" style={{ textAlign: 'center', marginTop: 12 }}>
                Forgot your Student ID? Ask the institute on WhatsApp:{' '}
                <a href="https://wa.me/918169413149" target="_blank" rel="noreferrer"
                  style={{ color: '#0b3d91', fontWeight: 700, textDecoration: 'underline' }}>+91 81694 13149</a>
              </p>
            </form>
          ) : (
            <div>
              <h2 style={{ marginTop: 0 }}>Hello, {student.name}</h2>
              <p className="sub">
                {student.course}{student.batch ? ' · ' + student.batch + ' batch' : ''}
                {student.durationMonths ? ' · Duration: ' + student.durationMonths + (student.durationMonths === 1 ? ' month' : ' months') : ''}
                {' · '}{student.status}
              </p>
              <div className="cards" style={{ marginBottom: 0 }}>
                <div className="card"><div className="k">Total Fees</div><div className="v">{inr(student.totalFees)}</div></div>
                <div className="card"><div className="k">Paid</div><div className="v" style={{ color: '#0a7d42' }}>{inr(student.paid)}</div></div>
                <div className="card"><div className="k">Remaining</div>
                  <div className="v" style={{ color: student.remaining > 0 ? '#c62828' : '#0a7d42' }}>{inr(student.remaining)}</div>
                  <div className="s">{student.remaining > 0 ? 'Balance to pay' : student.advanceCredit > 0 ? 'Advance / credit ' + inr(student.advanceCredit) : 'Fully paid ✓'}</div></div>
                {student.currentBill && (
                  <div className="card"><div className="k">Current Bill</div>
                    <div className="v" style={{ color: '#c62828' }}>{inr(student.currentBill.totalPayable)}</div>
                    <div className="s">{student.currentBill.previousPending > 0
                      ? `Previous pending ${inr(student.currentBill.previousPending)} (${student.currentBill.previousMonths} ${student.currentBill.previousMonths === 1 ? 'month' : 'months'}) + Current month ${inr(student.currentBill.currentAmount)} = ${inr(student.currentBill.totalPayable)} payable`
                      : (student.currentBill.status === 'current' ? 'Current month · ' : student.currentBill.status === 'overdue' ? 'Overdue · ' : 'Due ') + fmtDate(student.currentBill.dueDate)}</div></div>
                )}
                <div className="card"><div className="k">Next Due</div>
                  <div className="v" style={{ fontSize: 'clamp(19px,4vw,24px)' }}>{student.nextDue ? fmtDate(student.nextDue.date) : '—'}</div>
                  <div className="s">{student.nextDue ? inr(student.nextDue.amount) : 'Nothing due'}</div></div>
                <div className="card"><div className="k">Attendance</div>
                  <div className="v">{student.attendancePercent == null ? '—' : student.attendancePercent + '%'}</div>
                  <div className="s">{student.attendanceMarkedDays ? student.attendanceMarkedDays + ' day(s) marked' : 'Not marked yet'}</div></div>
              </div>
              {student.courseProgress && (
                <div style={{ marginTop: 20 }}>
                  <div className="row between" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <h3 style={{ margin: 0 }}>📚 My Course Progress</h3>
                    <span className="pill paid">{student.courseProgress.pct}% completed</span>
                  </div>
                  <p className="sub" style={{ marginTop: 6 }}>{student.courseProgress.courseTitle} · {student.courseProgress.completed}/{student.courseProgress.total} topics completed · {student.courseProgress.remaining} remaining</p>
                  <div className="progress large" aria-label={`Course ${student.courseProgress.pct}% completed`} style={{ margin: '10px 0 14px' }}><i style={{ width: student.courseProgress.pct + '%' }} /></div>
                  {student.courseProgress.completedTopics.length > 0 && (
                    <><b style={{ color: '#0a7d42' }}>Completed ✓</b>
                    <ul style={{ margin: '6px 0 12px', paddingLeft: 20 }}>{student.courseProgress.completedTopics.map((t) => <li key={t} style={{ marginBottom: 4 }}>{t}</li>)}</ul></>
                  )}
                  {student.courseProgress.remainingTopics.length > 0 ? (
                    <><b>Remaining Topics</b>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>{student.courseProgress.remainingTopics.map((t) => <li key={t} style={{ marginBottom: 4 }}>{t}</li>)}</ul></>
                  ) : <p style={{ color: '#0a7d42', fontWeight: 700 }}>🎉 Course ke saare topics complete ho gaye!</p>}
                </div>
              )}
              <a className="btn navy" style={{ width: '100%', minHeight: 52, marginTop: 18 }}
                href="https://wa.me/918169413149" target="_blank" rel="noreferrer">
                Chat with Institute on WhatsApp
              </a>
              <button className="btn ghost" type="button" style={{ width: '100%', marginTop: 10 }}
                onClick={() => { setStudent(null); setF({ studentId: '', phone: '' }); setError(''); }}>
                Logout
              </button>
              <p className="sub" style={{ textAlign: 'center', marginTop: 10, fontSize: 13 }}>
                Ye sirf aapki apni details hain. Kaam ho jaye toh Logout kar dein.
              </p>
            </div>
          )}
        </div>
        <p className="sub" style={{ textAlign: 'center', marginTop: 18 }}>
          <b>WebXArtist Institute</b> · {ADDRESS}
        </p>
      </div>
    </div>
  );
}
