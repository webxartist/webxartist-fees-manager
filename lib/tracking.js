// Student course tracking: each student's topics come from their course
// (360 / Web / Graphic / CCC / Regular) plus any custom topics the admin
// added for that student. Completion is stored per student in the ledger
// (person.completedTopics = [topic titles], person.customTopics = [...]).

const norm = (v) => String(v || '').trim().toLowerCase();
const cleanTopics = (list) => {
  const seen = new Set(); const out = [];
  (Array.isArray(list) ? list : []).forEach((x) => {
    const t = String(x || '').trim();
    if (t && !seen.has(norm(t))) { seen.add(norm(t)); out.push(t); }
  });
  return out;
};

// Which catalogue course a student belongs to. Category wins; otherwise
// infer from the free-text course name (same rules as the admin UI).
export const courseForStudent = (person, courses) => {
  const list = Array.isArray(courses) ? courses : [];
  if (!person || person.kind === 'client' || !list.length) return null;
  const byText = (text) => {
    const key = norm(text);
    if (!key) return null;
    return list.find((c) => norm(c.category) === key || norm(c.title) === key)
      || list.find((c) => key.includes(norm(c.category)) || norm(c.category).includes(key))
      || null;
  };
  const fromCategory = byText(person.category);
  if (fromCategory) return fromCategory;
  const course = norm(person.course);
  if (/full stack|mern|front.?end|back.?end|web development|website|web wizard/.test(course)) return byText('Web Development');
  if (/360|digital marketing|seo|meta ads|google ads|social media/.test(course)) return byText('360 Digital Marketing');
  if (/core concepts|computer fundamentals|\bccc\b|computer basics|basic computer/.test(course)) return byText('Core Concepts of Computer');
  if (/graphic|photoshop|illustrator|coreldraw|designing/.test(course)) return byText('Graphic Designing');
  if (/regular/.test(course)) return byText('Regular Students');
  return byText(person.course);
};

// Full tracking state for one student: topics with done flags + progress.
export const trackingProgress = (person, courses) => {
  const course = courseForStudent(person, courses);
  const courseTopics = course ? cleanTopics(course.topics) : [];
  const customTopics = cleanTopics(person && person.customTopics)
    .filter((t) => !courseTopics.some((x) => norm(x) === norm(t)));
  const doneSet = new Set(cleanTopics(person && person.completedTopics).map(norm));
  const topics = [
    ...courseTopics.map((title) => ({ title, custom: false, done: doneSet.has(norm(title)) })),
    ...customTopics.map((title) => ({ title, custom: true, done: doneSet.has(norm(title)) })),
  ];
  const completed = topics.filter((t) => t.done).length;
  const total = topics.length;
  return {
    courseId: course ? course.id : '',
    courseTitle: course ? course.title : '',
    category: course ? course.category : '',
    topics,
    total,
    completed,
    remaining: total - completed,
    pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    completedTopics: topics.filter((t) => t.done).map((t) => t.title),
    remainingTopics: topics.filter((t) => !t.done).map((t) => t.title),
  };
};

// Tick/untick one topic. Returns the person fields to save.
export const toggleTopic = (person, topic) => {
  const title = String(topic || '').trim();
  const current = cleanTopics(person && person.completedTopics);
  if (!title) return { completedTopics: current };
  const exists = current.some((x) => norm(x) === norm(title));
  return {
    completedTopics: exists
      ? current.filter((x) => norm(x) !== norm(title))
      : [...current, title],
  };
};

// Add a custom topic for this student only (ignored if already present
// in the course topics or custom list). Returns fields to save.
export const addCustomTopic = (person, courses, topic) => {
  const title = String(topic || '').trim();
  const current = cleanTopics(person && person.customTopics);
  if (!title) return { customTopics: current };
  const progress = trackingProgress(person, courses);
  if (progress.topics.some((t) => norm(t.title) === norm(title))) return { customTopics: current };
  return { customTopics: [...current, title] };
};
