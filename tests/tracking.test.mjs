import assert from 'node:assert';
import { coursesOf } from '../lib/courses.js';
import { courseForStudent, trackingProgress, toggleTopic, addCustomTopic } from '../lib/tracking.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };
const courses = coursesOf({});

// Course matching per category / course text
ok(courseForStudent({ kind: 'student', category: '360 Digital Marketing' }, courses).id === 'course-360-digital-marketing', '360 by category');
ok(courseForStudent({ kind: 'student', category: 'Web Development' }, courses).id === 'course-web-development', 'web by category');
ok(courseForStudent({ kind: 'student', category: 'Graphic Designing' }, courses).id === 'course-graphic-designing', 'graphic by category');
ok(courseForStudent({ kind: 'student', category: 'Core Concepts of Computer' }, courses).id === 'course-core-concepts', 'ccc by category');
ok(courseForStudent({ kind: 'student', category: 'Regular Students' }, courses).id === 'course-regular', 'regular by category');
ok(courseForStudent({ kind: 'student', course: 'Full Stack (MERN Stack)' }, courses).id === 'course-web-development', 'web by course text');
ok(courseForStudent({ kind: 'student', course: 'CCC - Evening' }, courses).id === 'course-core-concepts', 'ccc by course text');
ok(courseForStudent({ kind: 'client', category: 'Web Development' }, courses) === null, 'client has no tracking');

// Progress maths
const ccc = courses.find((c) => c.id === 'course-core-concepts');
let p = { kind: 'student', category: 'Core Concepts of Computer', completedTopics: [ccc.topics[0], ccc.topics[1]] };
let prog = trackingProgress(p, courses);
ok(prog.total === ccc.topics.length && prog.completed === 2 && prog.remaining === prog.total - 2, 'completed/total count');
ok(prog.pct === Math.round((2 / prog.total) * 100), 'pct');
ok(prog.completedTopics.length === 2 && prog.remainingTopics.length === prog.remaining, 'completed/remaining lists');
ok(trackingProgress({ kind: 'student', category: 'Graphic Designing' }, courses).pct === 0, 'fresh student 0%');
const allDone = { kind: 'student', category: 'Regular Students', completedTopics: courses.find((c) => c.id === 'course-regular').topics };
ok(trackingProgress(allDone, courses).pct === 100, 'all done 100%');
// Orphan completed topic (course edited) does not inflate count
ok(trackingProgress({ ...p, completedTopics: [...p.completedTopics, 'Old removed topic'] }, courses).completed === 2, 'orphan ignored');

// Toggle tick/untick persists as person fields
p = { ...p, ...toggleTopic(p, ccc.topics[2]) };
ok(trackingProgress(p, courses).completed === 3, 'tick adds');
p = { ...p, ...toggleTopic(p, ccc.topics[2]) };
ok(trackingProgress(p, courses).completed === 2, 'untick removes');
p = { ...p, ...toggleTopic(p, ccc.topics[0].toUpperCase()) };
ok(trackingProgress(p, courses).completed === 1, 'toggle case-insensitive');

// Custom topics
p = { ...p, ...addCustomTopic(p, courses, 'Extra: Portfolio review') };
prog = trackingProgress(p, courses);
ok(prog.total === ccc.topics.length + 1 && prog.topics[prog.topics.length - 1].custom === true, 'custom topic appended');
p = { ...p, ...addCustomTopic(p, courses, 'extra: portfolio review') };
ok(trackingProgress(p, courses).total === ccc.topics.length + 1, 'duplicate custom ignored');
p = { ...p, ...addCustomTopic(p, courses, ccc.topics[0]) };
ok(trackingProgress(p, courses).total === ccc.topics.length + 1, 'course topic not duplicated as custom');
p = { ...p, ...toggleTopic(p, 'Extra: Portfolio review') };
ok(trackingProgress(p, courses).completedTopics.includes('Extra: Portfolio review'), 'custom topic can complete');

console.log(`tracking tests ${n}/${n} pass`);
