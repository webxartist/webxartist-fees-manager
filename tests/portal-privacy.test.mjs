import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
const page=fs.readFileSync('app/student/page.js','utf8');
const api=fs.readFileSync('app/api/student-portal/route.js','utf8');
test('no check another student option',()=>{assert.ok(!/another student/i.test(page)); assert.ok(/Logout/.test(page));});
test('no student list/search/switch UI',()=>{assert.ok(!/student list|search student|switch student/i.test(page));});
test('api returns only own student object',()=>{assert.ok(/student: \{/.test(api)); assert.ok(!/people:|students:/.test(api)); assert.ok(/personId === student\.id/.test(api));});
test('api requires id+phone same record',()=>{assert.ok(/phoneMatches\(p, phone\) && idMatches\(p, studentId\)/.test(api));});
