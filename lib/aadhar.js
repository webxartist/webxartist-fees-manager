// Aadhar number helpers (pure, testable). Stored as 12 digits only,
// displayed grouped XXXX XXXX XXXX, masked XXXX XXXX 1234 by default.
// Privacy: Aadhar is admin-only — never put it on invoice/receipt PDF,
// WhatsApp messages, or the student portal.

export function normalizeAadhar(v) {
  return String(v == null ? '' : v).replace(/\D/g, '').slice(0, 12);
}

export function isValidAadhar(v) {
  const raw = String(v == null ? '' : v);
  return /^\d{12}$/.test(raw.replace(/[\s-]/g, ''));
}

export function formatAadhar(v) {
  const d = normalizeAadhar(v);
  return d.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function maskAadhar(v) {
  const d = normalizeAadhar(v);
  if (d.length !== 12) return '';
  return 'XXXX XXXX ' + d.slice(8);
}

export function hasAadhar(person) {
  return Boolean(person && isValidAadhar(person.aadharNumber));
}

export function aadharBadge(person) {
  return hasAadhar(person) ? 'Aadhar: Added' : 'Aadhar: Missing';
}

export function missingAadharCount(people) {
  return (Array.isArray(people) ? people : [])
    .filter((p) => p && p.kind !== 'client' && !hasAadhar(p)).length;
}
