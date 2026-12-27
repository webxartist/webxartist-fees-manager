'use client';
import { useState } from 'react';

// Premium "memory-card" style course card, shared by the admin Courses
// page and the public admission-form preview so both look identical.
// Hero art is a local CSS/SVG illustration (gradient + icon + mini UI
// mock) — no external/expiring image links, works offline.

function HeroArt({ course }) {
  const icon = course.icon || 'book';
  const common = {
    fill: 'none', stroke: 'currentColor', strokeWidth: 2.4,
    strokeLinecap: 'round', strokeLinejoin: 'round',
  };
  const paths = {
    chart: (<><path {...common} d="M6 42V24M18 42V14M30 42V28M42 42V8" /><path {...common} d="M4 20l14-9 12 7L44 6" /><path {...common} d="M36 5h9v9" /></>),
    code: (<><path {...common} d="M17 14L6 25l11 11M33 14l11 11-11 11M29 8l-8 34" /></>),
    palette: (<><circle {...common} cx="25" cy="25" r="18" /><circle cx="17" cy="19" r="3.2" fill="currentColor" /><circle cx="29" cy="15" r="3.2" fill="currentColor" /><circle cx="35" cy="26" r="3.2" fill="currentColor" /><path {...common} d="M25 43c-3-5 2-8 6-8h5" /></>),
    monitor: (<><rect {...common} x="6" y="9" width="38" height="27" rx="4" /><path {...common} d="M18 44h14M25 36v8M13 20h14M13 27h9" /><circle cx="36" cy="24" r="4" fill="currentColor" /></>),
    book: (<><path {...common} d="M25 12c-4-4-10-5-17-4v32c7-1 13 0 17 4 4-4 10-5 17-4V8c-7-1-13 0-17 4z" /><path {...common} d="M25 12v32" /></>),
  };
  return (
    <div className="course-hero" aria-hidden="true">
      <span className="course-orb orb-a" /><span className="course-orb orb-b" />
      <span className="course-grid" />
      <div className="course-mock">
        <div className="course-mock-bar"><i /><i /><i /></div>
        <div className="course-mock-lines"><i style={{ width: '72%' }} /><i style={{ width: '48%' }} /><i style={{ width: '60%' }} /></div>
        <div className="course-mock-bars"><i style={{ height: '38%' }} /><i style={{ height: '62%' }} /><i style={{ height: '48%' }} /><i style={{ height: '88%' }} /></div>
      </div>
      <div className="course-icon-tile">
        <svg viewBox="0 0 50 50" role="img" aria-label="">{paths[icon] || paths.book}</svg>
      </div>
      <span className="course-hero-badge">{course.category || 'WebXArtist Institute'}</span>
    </div>
  );
}

function DetailBlock({ title, items, accent }) {
  if (!items || !items.length) return null;
  return (
    <div className="course-detail-block">
      <h4><span style={{ background: accent }} />{title}</h4>
      <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

export function CourseDetails({ course }) {
  return (
    <div className="course-details">
      {course.overview && <p className="course-overview">{course.overview}</p>}
      {course.whoFor && <p className="course-who"><b>Who can join:</b> {course.whoFor}</p>}
      <DetailBlock title="What you will learn" items={course.topics} accent={course.accent} />
      {course.tools && course.tools.length > 0 && (
        <div className="course-detail-block">
          <h4><span style={{ background: course.accent2 }} />Tools you will use</h4>
          <div className="course-chip-row">{course.tools.map((t) => <span key={t} className="course-tool-chip">{t}</span>)}</div>
        </div>
      )}
      <DetailBlock title="After this course, you can" items={course.future} accent={course.accent2} />
      {course.roles && course.roles.length > 0 && (
        <div className="course-detail-block">
          <h4><span style={{ background: course.accent3 }} />Career roles</h4>
          <div className="course-chip-row">{course.roles.map((r) => <span key={r} className="course-role-chip">{r}</span>)}</div>
        </div>
      )}
    </div>
  );
}

// actions: extra buttons (WhatsApp / Edit) rendered next to View Details.
export default function CourseCard({ course, students = 0, actions = null, compact = false }) {
  const [open, setOpen] = useState(false);
  const preview = (course.topics || []).slice(0, 3);
  const style = {
    '--course-a': course.accent || '#2563eb',
    '--course-b': course.accent2 || '#06b6d4',
    '--course-c': course.accent3 || '#06183a',
  };
  return (
    <article className={'course-card' + (compact ? ' compact' : '') + (open ? ' open' : '')} style={style}>
      <HeroArt course={course} />
      <div className="course-body">
        <p className="course-eyebrow">{course.eyebrow || course.category}</p>
        <h3>{course.title}</h3>
        {course.tagline && <p className="course-tagline">{course.tagline}</p>}
        <div className="course-meta-row">
          {course.duration && <span className="course-meta-chip">◷ {course.duration}</span>}
          <span className="course-meta-chip fees">{course.fees ? `Fees: ${course.fees}` : 'Fees: Admission par confirm'}</span>
          {students > 0 && <span className="course-meta-chip">{students} student{students === 1 ? '' : 's'}</span>}
        </div>
        {preview.length > 0 && (
          <ul className="course-preview">
            {preview.map((t) => <li key={t}><span>✓</span>{t}</li>)}
          </ul>
        )}
        {open && <CourseDetails course={course} />}
        <div className="course-actions">
          <button type="button" className="btn small course-view-btn" aria-expanded={open}
            onClick={() => setOpen(!open)}>
            {open ? 'Hide Details ↑' : 'View Details ↓'}
          </button>
          {actions}
        </div>
      </div>
    </article>
  );
}
