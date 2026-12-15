import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

// Configure isolated temp database and test environment BEFORE importing app modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-api-test-'));
const tempDbPath = path.join(tempDir, 'test-skillbridge.db');
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = tempDbPath;
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');

const { default: createApp } = await import('../app.js');
const { default: UserModel } = await import('../models/userModel.js');
const { closeDatabase } = await import('../db/connection.js');
const { ROLES } = await import('../utils/authConfig.js');

let server;
let baseUrl;

function createSessionClient() {
  let cookieHeader = '';

  return {
    async request(method, urlPath, body = undefined, extraHeaders = {}) {
      const headers = { ...extraHeaders };
      if (cookieHeader) {
        headers.Cookie = cookieHeader;
      }
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });

      const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      if (setCookie.length > 0) {
        const tokenCookie = setCookie.find((c) => c.startsWith('token='));
        if (tokenCookie) {
          const val = tokenCookie.split(';')[0];
          cookieHeader = val === 'token=' ? '' : val;
        }
      }

      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : await res.text();
      return { status: res.status, data, headers: res.headers };
    },
    clearCookie() {
      cookieHeader = '';
    }
  };
}

test.before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  closeDatabase();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('Multi-role authentication, authorization, privacy, and dashboard API suite', async (t) => {
  const studentA = createSessionClient();
  const studentB = createSessionClient();
  const adminClient = createSessionClient();
  const mentorAClient = createSessionClient();
  const recruiterClient = createSessionClient();
  const officerClient = createSessionClient();
  const anonClient = createSessionClient();

  let studentAId;
  let studentBId;
  let mentorAId;
  let officerId;
  let inst1Id;
  let inst2Id;
  let deptCsId;
  let deptItId;

  await t.test('1. Health endpoint works', async () => {
    const res = await anonClient.request('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
  });

  await t.test('2. Unauthenticated requests to protected endpoints return 401', async () => {
    const endpoints = [
      ['GET', '/api/auth/me'],
      ['GET', '/api/student/dashboard-data'],
      ['GET', '/api/admin/overview'],
      ['GET', '/api/mentor/overview'],
      ['GET', '/api/recruiter/candidates'],
      ['GET', '/api/placement/overview']
    ];
    for (const [method, ep] of endpoints) {
      const res = await anonClient.request(method, ep);
      assert.equal(res.status, 401, `${method} ${ep} must return 401 when unauthenticated`);
    }

    const tampered = await anonClient.request('GET', '/api/auth/me', undefined, {
      Authorization: 'Bearer invalid.jwt.token'
    });
    assert.equal(tampered.status, 401);
  });

  await t.test('3. Public registration defaults to STUDENT and blocks privileged role self-assignment', async () => {
    for (const forbiddenRole of ['ADMIN', 'MENTOR', 'RECRUITER', 'PLACEMENT_OFFICER']) {
      const attempt = await anonClient.request('POST', '/api/auth/register', {
        name: 'Attacker',
        email: `attacker_${forbiddenRole.toLowerCase()}@example.com`,
        password: 'password123',
        role: forbiddenRole
      });
      assert.equal(attempt.status, 403, `Public registration with role=${forbiddenRole} must be rejected`);
    }

    const regA = await studentA.request('POST', '/api/auth/register', {
      name: 'Alice Student',
      email: 'alice@college.edu',
      password: 'password123',
      confirmPassword: 'password123'
    });
    assert.equal(regA.status, 201);
    assert.match(regA.headers.get('content-type'), /application\/json/i);
    assert.equal(regA.data.user.role, 'STUDENT');
    assert.equal(regA.data.user.password_hash, undefined, 'password_hash must never be exposed');
    studentAId = regA.data.user.id;

    const regB = await studentB.request('POST', '/api/auth/register', {
      name: 'Bob Student',
      email: 'bob@othercollege.edu',
      password: 'password123',
      confirmPassword: 'password123'
    });
    assert.equal(regB.status, 201);
    assert.equal(regB.data.user.role, 'STUDENT');
    studentBId = regB.data.user.id;

    // Duplicate email rejected
    const dup = await anonClient.request('POST', '/api/auth/register', {
      name: 'Alice Clone',
      email: 'alice@college.edu',
      password: 'password123'
    });
    assert.equal(dup.status, 409);
    assert.match(dup.headers.get('content-type'), /application\/json/i);
    assert.match(dup.data.message, /already exists/i);

    const invalid = await anonClient.request('POST', '/api/auth/register', {
      name: 'A',
      email: 'invalid@example.com',
      password: 'password123'
    });
    assert.equal(invalid.status, 400);
    assert.match(invalid.headers.get('content-type'), /application\/json/i);
    assert.match(invalid.data.message, /at least 2 characters/i);

    const malformed = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name":'
    });
    assert.equal(malformed.status, 400);
    assert.match(malformed.headers.get('content-type'), /application\/json/i);
    assert.match((await malformed.json()).message, /invalid JSON/i);
  });

  await t.test('4. Student login, session persistence (/me), logout, and student dashboard persistence work', async () => {
    const me = await studentA.request('GET', '/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'alice@college.edu');
    assert.equal(me.data.user.role, 'STUDENT');
    assert.equal(me.data.user.password_hash, undefined);

    // Save skills & roadmap progress
    const saveSkills = await studentA.request('PUT', '/api/student/skills', {
      skills: [
        { id: 'javascript', level: 'advanced' },
        { id: 'react', level: 'intermediate' },
        { id: 'html', level: 'advanced' },
        { id: 'css', level: 'intermediate' }
      ]
    });
    assert.equal(saveSkills.status, 200);
    assert.equal(saveSkills.data.skills.length, 4);
    assert.ok(saveSkills.data.profile.readinessScore > 10);

    const toggleRoadmap = await studentA.request('POST', '/api/student/roadmap/toggle', {
      itemId: 'fe-html-semantics',
      careerId: 'frontend-developer'
    });
    assert.equal(toggleRoadmap.status, 200);
    assert.ok(toggleRoadmap.data.roadmapProgress.includes('fe-html-semantics'));

    // Logout & re-login
    const logout = await studentA.request('POST', '/api/auth/logout');
    assert.equal(logout.status, 200);

    const meAfterLogout = await studentA.request('GET', '/api/auth/me');
    assert.equal(meAfterLogout.status, 401);

    const relogin = await studentA.request('POST', '/api/auth/login', {
      email: 'alice@college.edu',
      password: 'password123'
    });
    assert.equal(relogin.status, 200);
    assert.equal(relogin.data.user.role, 'STUDENT');
  });

  await t.test('5. Unauthorized dashboard & admin endpoint access is blocked for STUDENT', async () => {
    const adminOverview = await studentA.request('GET', '/api/admin/overview');
    assert.equal(adminOverview.status, 403);

    const roleAttempt = await studentA.request('PATCH', `/api/admin/users/${studentAId}/role`, {
      role: 'ADMIN'
    });
    assert.equal(roleAttempt.status, 403);

    const mentorAttempt = await studentA.request('GET', '/api/mentor/overview');
    assert.equal(mentorAttempt.status, 403);

    const recruiterAttempt = await studentA.request('GET', '/api/recruiter/candidates');
    assert.equal(recruiterAttempt.status, 403);

    const placementAttempt = await studentA.request('GET', '/api/placement/overview');
    assert.equal(placementAttempt.status, 403);
  });

  await t.test('6. Admin exclusive operations: institutions, users, role assignment, deactivation, invitations, mentor assignment', async () => {
    // Bootstrap first admin directly via model (same mechanism as CLI create-admin script)
    const adminHash = await bcrypt.hash('adminSecret123', 10);
    UserModel.create({
      name: 'Platform Admin',
      email: 'admin@skillbridge.test',
      password_hash: adminHash,
      role: ROLES.ADMIN
    });

    const adminLogin = await adminClient.request('POST', '/api/auth/login', {
      email: 'admin@skillbridge.test',
      password: 'adminSecret123'
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'ADMIN');

    // Create two institutions and departments
    const i1 = await adminClient.request('POST', '/api/admin/institutions', {
      name: 'National Institute of Tech',
      code: 'NIT',
      location: 'Bengaluru'
    });
    assert.equal(i1.status, 201);
    inst1Id = i1.data.institution.id;

    const i2 = await adminClient.request('POST', '/api/admin/institutions', {
      name: 'Metro Engineering College',
      code: 'MEC',
      location: 'Pune'
    });
    assert.equal(i2.status, 201);
    inst2Id = i2.data.institution.id;

    const d1 = await adminClient.request('POST', `/api/admin/institutions/${inst1Id}/departments`, {
      name: 'Computer Science',
      code: 'CSE'
    });
    assert.equal(d1.status, 201);
    deptCsId = d1.data.department.id;

    const d2 = await adminClient.request('POST', `/api/admin/institutions/${inst2Id}/departments`, {
      name: 'Information Technology',
      code: 'IT'
    });
    assert.equal(d2.status, 201);
    deptItId = d2.data.department.id;

    // Assign institutions to students
    await adminClient.request('PATCH', `/api/admin/users/${studentAId}/role`, {
      role: 'STUDENT',
      institutionId: inst1Id,
      departmentId: deptCsId
    });
    await adminClient.request('PATCH', `/api/admin/users/${studentBId}/role`, {
      role: 'STUDENT',
      institutionId: inst2Id,
      departmentId: deptItId
    });

    // Admin creates Mentor, Recruiter, Placement Officer
    const mentorRes = await adminClient.request('POST', '/api/admin/users', {
      name: 'Maya Mentor',
      email: 'mentor@skillbridge.test',
      password: 'password123',
      role: 'MENTOR'
    });
    assert.equal(mentorRes.status, 201);
    mentorAId = mentorRes.data.user.id;

    // Create Recruiter via secure invitation workflow
    const inviteRes = await adminClient.request('POST', '/api/admin/invitations', {
      email: 'recruiter@techcorp.test',
      role: 'RECRUITER'
    });
    assert.equal(inviteRes.status, 201);
    assert.ok(inviteRes.data.inviteToken);

    const recruiterReg = await recruiterClient.request('POST', '/api/auth/register', {
      name: 'Rex Recruiter',
      email: 'recruiter@techcorp.test',
      password: 'password123',
      inviteToken: inviteRes.data.inviteToken
    });
    assert.equal(recruiterReg.status, 201);
    assert.equal(recruiterReg.data.user.role, 'RECRUITER');

    // Create Placement Officer for Institution 1
    const officerRes = await adminClient.request('POST', '/api/admin/users', {
      name: 'Priya Officer',
      email: 'officer@nit.edu',
      password: 'password123',
      role: 'PLACEMENT_OFFICER',
      institutionId: inst1Id
    });
    assert.equal(officerRes.status, 201);
    officerId = officerRes.data.user.id;

    // Assign Student A to Mentor A (Student B is NOT assigned to Mentor A)
    const assignRes = await adminClient.request('POST', '/api/admin/assignments', {
      mentorId: mentorAId,
      studentId: studentAId,
      notes: 'Frontend cohort'
    });
    assert.equal(assignRes.status, 201);

    // Admin overview returns real counts and no password_hash
    const overview = await adminClient.request('GET', '/api/admin/overview');
    assert.equal(overview.status, 200);
    assert.equal(overview.data.stats.totalUsers, 6);
    assert.equal(overview.data.stats.byRole.STUDENT, 2);
    assert.equal(overview.data.stats.byRole.MENTOR, 1);
    assert.equal(overview.data.stats.byRole.RECRUITER, 1);
    assert.equal(overview.data.stats.byRole.PLACEMENT_OFFICER, 1);
    assert.equal(overview.data.stats.byRole.ADMIN, 1);
    overview.data.recentRegistrations.forEach((u) => {
      assert.equal(u.password_hash, undefined);
    });

    // Deactivate & reactivate Student B -> verify login & active session rejected while deactivated
    const bLogin = await studentB.request('POST', '/api/auth/login', {
      email: 'bob@othercollege.edu',
      password: 'password123'
    });
    assert.equal(bLogin.status, 200);

    const deact = await adminClient.request('PATCH', `/api/admin/users/${studentBId}/status`, {
      isActive: false
    });
    assert.equal(deact.status, 200);
    assert.equal(deact.data.user.is_active, false);

    const bMeDeactivated = await studentB.request('GET', '/api/auth/me');
    assert.equal(bMeDeactivated.status, 403);

    const bLoginDeactivated = await studentB.request('POST', '/api/auth/login', {
      email: 'bob@othercollege.edu',
      password: 'password123'
    });
    assert.equal(bLoginDeactivated.status, 403);

    // Reactivate Student B
    const react = await adminClient.request('PATCH', `/api/admin/users/${studentBId}/status`, {
      isActive: true
    });
    assert.equal(react.status, 200);
  });

  await t.test('7. Mentor access restrictions & feedback workflow', async () => {
    const login = await mentorAClient.request('POST', '/api/auth/login', {
      email: 'mentor@skillbridge.test',
      password: 'password123'
    });
    assert.equal(login.status, 200);

    const overview = await mentorAClient.request('GET', '/api/mentor/overview');
    assert.equal(overview.status, 200);
    assert.equal(overview.data.stats.totalAssignedStudents, 1);
    assert.equal(overview.data.students[0].id, studentAId);

    // Allowed: assigned student detail & feedback
    const detailA = await mentorAClient.request('GET', `/api/mentor/students/${studentAId}`);
    assert.equal(detailA.status, 200);
    assert.equal(detailA.data.student.id, studentAId);

    const fb = await mentorAClient.request('POST', `/api/mentor/students/${studentAId}/feedback`, {
      category: 'SKILL_GAP',
      rating: 4,
      feedbackText: 'Great React foundation; focus on Git workflows next.',
      reviewStatus: 'REVIEWED'
    });
    assert.equal(fb.status, 201);

    // Student A sees mentor feedback on their dashboard data
    const studentData = await studentA.request('GET', '/api/student/dashboard-data');
    assert.equal(studentData.status, 200);
    assert.equal(studentData.data.mentorFeedback.length, 1);

    // Forbidden: unassigned student B
    const detailB = await mentorAClient.request('GET', `/api/mentor/students/${studentBId}`);
    assert.equal(detailB.status, 403);

    const fbB = await mentorAClient.request('POST', `/api/mentor/students/${studentBId}/feedback`, {
      feedbackText: 'Should be blocked'
    });
    assert.equal(fbB.status, 403);
  });

  await t.test('8. Recruiter candidate privacy & shortlisting', async () => {
    // Neither student has consented yet
    const initialDir = await recruiterClient.request('GET', '/api/recruiter/candidates');
    assert.equal(initialDir.status, 200);
    assert.equal(initialDir.data.candidates.length, 0);

    // Student A opts in to share profile with recruiters; Student B stays private
    const consentRes = await studentA.request('PUT', '/api/student/profile', {
      shareWithRecruiters: true
    });
    assert.equal(consentRes.status, 200);
    assert.equal(consentRes.data.profile.shareWithRecruiters, true);

    const dir = await recruiterClient.request('GET', '/api/recruiter/candidates');
    assert.equal(dir.status, 200);
    assert.equal(dir.data.candidates.length, 1);
    assert.equal(dir.data.candidates[0].id, studentAId);

    // Direct access to non-consented Student B is blocked
    const hiddenDetail = await recruiterClient.request('GET', `/api/recruiter/candidates/${studentBId}`);
    assert.equal(hiddenDetail.status, 403);

    const hiddenShortlist = await recruiterClient.request('POST', '/api/recruiter/shortlist', {
      studentId: studentBId
    });
    assert.equal(hiddenShortlist.status, 403);

    // Shortlist consented Student A
    const shortlistA = await recruiterClient.request('POST', '/api/recruiter/shortlist', {
      studentId: studentAId,
      status: 'INTERVIEWING',
      targetRole: 'Frontend Developer',
      notes: 'Strong React & JS skills'
    });
    assert.equal(shortlistA.status, 200);

    const shortlisted = await recruiterClient.request('GET', '/api/recruiter/shortlist');
    assert.equal(shortlisted.status, 200);
    assert.equal(shortlisted.data.candidates.length, 1);
    assert.equal(shortlisted.data.candidates[0].shortlistStatus, 'INTERVIEWING');
  });

  await t.test('9. Placement officer institutional scoping and CSV export', async () => {
    const login = await officerClient.request('POST', '/api/auth/login', {
      email: 'officer@nit.edu',
      password: 'password123'
    });
    assert.equal(login.status, 200);

    const overview = await officerClient.request('GET', '/api/placement/overview');
    assert.equal(overview.status, 200);
    assert.equal(overview.data.hasInstitution, true);
    assert.equal(overview.data.stats.totalStudents, 1);
    assert.equal(overview.data.students[0].id, studentAId);

    // Forbidden: Student B belongs to inst2Id, not inst1Id
    const otherDetail = await officerClient.request('GET', `/api/placement/students/${studentBId}`);
    assert.equal(otherDetail.status, 403);

    const otherUpdate = await officerClient.request('PATCH', `/api/placement/students/${studentBId}`, {
      preparationStatus: 'PLACEMENT_READY'
    });
    assert.equal(otherUpdate.status, 403);

    // Allowed: Update Student A placement record & export CSV
    const updateA = await officerClient.request('PATCH', `/api/placement/students/${studentAId}`, {
      preparationStatus: 'PLACEMENT_READY',
      trainingRequired: false,
      aptitudeScore: 88,
      mockInterviewScore: 91,
      remarks: 'Ready for campus interviews'
    });
    assert.equal(updateA.status, 200);
    assert.equal(updateA.data.student.preparationStatus, 'PLACEMENT_READY');

    const csvRes = await officerClient.request('GET', '/api/placement/export');
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.data.includes('Alice Student'));
    assert.ok(!csvRes.data.includes('Bob Student'), 'CSV export must never leak other institutions');
  });
});
