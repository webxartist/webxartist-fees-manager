import assert from 'node:assert';
import { normalizeAadhar, isValidAadhar, formatAadhar, maskAadhar, hasAadhar, aadharBadge, missingAadharCount } from '../lib/aadhar.js';

let n = 0;
const eq = (a, b) => { assert.deepStrictEqual(a, b); n++; };

// normalize: spaces/dashes stripped, digits only, capped at 12
eq(normalizeAadhar('2345 6789 0123'), '234567890123');
eq(normalizeAadhar('2345-6789-0123'), '234567890123');
eq(normalizeAadhar(''), '');
eq(normalizeAadhar(null), '');
eq(normalizeAadhar('2345678901239999'), '234567890123');

// validation: exactly 12 digits
eq(isValidAadhar('234567890123'), true);
eq(isValidAadhar('2345 6789 0123'), true);
eq(isValidAadhar('23456789012'), false);   // 11 digits
eq(isValidAadhar('2345678901234'), false); // 13 digits (normalize caps -> still valid digits? no: raw check)
eq(isValidAadhar(''), false);
eq(isValidAadhar('abcd efgh ijkl'), false);

// format XXXX XXXX XXXX (also partial while typing)
eq(formatAadhar('234567890123'), '2345 6789 0123');
eq(formatAadhar('23456'), '2345 6');
eq(formatAadhar(''), '');

// mask: only last 4 visible
eq(maskAadhar('234567890123'), 'XXXX XXXX 0123');
eq(maskAadhar('123'), '');
eq(maskAadhar(''), '');

// badge / missing count: existing students without Aadhar = Missing, clients ignored
eq(hasAadhar({ kind: 'student', aadharNumber: '234567890123' }), true);
eq(hasAadhar({ kind: 'student' }), false);
eq(hasAadhar({ kind: 'student', aadharNumber: '12345' }), false);
eq(aadharBadge({ aadharNumber: '234567890123' }), 'Aadhar: Added');
eq(aadharBadge({}), 'Aadhar: Missing');
eq(missingAadharCount([
  { kind: 'student', aadharNumber: '234567890123' },
  { kind: 'student' },
  { kind: 'student', aadharNumber: '' },
  { kind: 'client' },
]), 2);
eq(missingAadharCount([]), 0);
eq(missingAadharCount(null), 0);

console.log(`aadhar tests: ${n} passed`);
