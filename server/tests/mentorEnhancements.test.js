import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-mentor-test-'));
const tempDbPath = path.join(tempDir, 'mentor-test.db');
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
    async request(method, urlPath, body = undefined) {
      const headers = {};
      if (cookieHeader) headers.Cookie = cookieHeader;
      if (body !== undefined) headers['Content-Type'] = 'application/json';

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
      return { status: res.status, data };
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

test('Mentor dashboard enhancements: cohort trends, prioritization, feedback edit, and active-assignment enforcement', async () => {
  const adminClient = createSessionClient();
  const mentorAClient = createSessionClient();
  const mentorBClient = createSessionClient();
  const student1Client = createSessionClient();
  const student2Client = createSessionClient();

  // Bootstrap Admin
  const adminHash = await bcrypt.hash('adminPass123', 10);
  UserModel.create({
    name: 'Admin',
    email: 'admin@mentor-test.local',
    password_hash: adminHash,
    role: ROLES.ADMIN
  });
  await adminClient.request('POST', '/api/auth/login', {
    email: 'admin@mentor-test.local',
    password: 'adminPass123'
  });

  // Create two mentors and two students
  const mARes = await adminClient.request('POST', '/api/admin/users', {
    name: 'Mentor Alpha',
    email: 'mentora@test.local',
    password: 'password123',
    role: 'MENTOR'
  });
  const mBRes = await adminClient.request('POST', '/api/admin/users', {
    name: 'Mentor Beta',
    email: 'mentorb@test.local',
    password: 'password123',
    role: 'MENTOR'
  });
  const s1Res = await student1Client.request('POST', '/api/auth/register', {
    name: 'Student One',
    email: 's1@test.local',
    password: 'password123'
  });
  const s2Res = await student2Client.request('POST', '/api/auth/register', {
    name: 'Student Two',
    email: 's2@test.local',
    password: 'password123'
  });

  const mentorAId = mARes.data.user.id;
  const student1Id = s1Res.data.user.id;
  const student2Id = s2Res.data.user.id;

  // Assign both students to Mentor Alpha
  const asg1 = await adminClient.request('POST', '/api/admin/assignments', {
    mentorId: mentorAId,
    studentId: student1Id
  });
  const asg2 = await adminClient.request('POST', '/api/admin/assignments', {
    mentorId: mentorAId,
    studentId: student2Id
  });
  assert.equal(asg1.status, 201);
  assert.equal(asg2.status, 201);

  // Student 1 saves two assessments and completes a roadmap item; Student 2 has lower readiness
  await student1Client.request('PUT', '/api/student/skills', {
    skills: [{ id: 'html', level: 'beginner' }]
  });
  await student1Client.request('PUT', '/api/student/skills', {
    skills: [
      { id: 'html', level: 'advanced' },
      { id: 'css', level: 'advanced' },
      { id: 'javascript', level: 'advanced' },
      { id: 'react', level: 'intermediate' }
    ]
  });
  await student1Client.request('POST', '/api/student/roadmap/toggle', {
    itemId: 'fe-html-semantics',
    careerId: 'frontend-developer'
  });

  await student2Client.request('PUT', '/api/student/skills', {
    skills: [{ id: 'html', level: 'beginner' }]
  });

  // Mentor Alpha logs in
  await mentorAClient.request('POST', '/api/auth/login', {
    email: 'mentora@test.local',
    password: 'password123'
  });
  await mentorBClient.request('POST', '/api/auth/login', {
    email: 'mentorb@test.local',
    password: 'password123'
  });

  // 1. Overview includes cohort trends, roadmap trends, prioritization, and roadmap completion stats
  const ov = await mentorAClient.request('GET', '/api/mentor/overview');
  assert.equal(ov.status, 200);
  assert.equal(ov.data.stats.totalAssignedStudents, 2);
  assert.equal(ov.data.stats.pendingReviewsCount, 2);
  assert.ok(ov.data.stats.highPriorityReviewsCount >= 1);
  assert.ok(Array.isArray(ov.data.cohortTrends) && ov.data.cohortTrends.length >= 1);
  assert.ok(Array.isArray(ov.data.roadmapTrends) && ov.data.roadmapTrends.length >= 1);

  const s2Overview = ov.data.students.find((s) => s.id === student2Id);
  const s1Overview = ov.data.students.find((s) => s.id === student1Id);
  assert.ok(s2Overview.reviewPriorityScore >= s1Overview.reviewPriorityScore, 'Lower readiness pending student should have >= priority');
  assert.ok(s1Overview.roadmapCompletedCount === 1);

  // 2. Detailed student view returns roadmapSummary and chronological assessmentTrend
  const detail1 = await mentorAClient.request('GET', `/api/mentor/students/${student1Id}`);
  assert.equal(detail1.status, 200);
  assert.equal(detail1.data.roadmapSummary.completedCount, 1);
  assert.ok(detail1.data.roadmapSummary.completionPct > 0);
  assert.equal(detail1.data.assessmentTrend.length, 2);
  assert.ok(detail1.data.assessmentTrend[1].readinessScore >= detail1.data.assessmentTrend[0].readinessScore);

  // 3. Add feedback then list & edit feedback
  const fbCreate = await mentorAClient.request('POST', `/api/mentor/students/${student1Id}/feedback`, {
    category: 'ROADMAP',
    rating: 3,
    reviewStatus: 'NEEDS_REVISION',
    feedbackText: 'Please complete the CSS Flexbox milestone next.'
  });
  assert.equal(fbCreate.status, 201);
  const feedbackId = fbCreate.data.feedback.id;

  const fbList = await mentorAClient.request('GET', '/api/mentor/feedback?reviewStatus=NEEDS_REVISION');
  assert.equal(fbList.status, 200);
  assert.equal(fbList.data.feedbackHistory.length, 1);
  assert.equal(fbList.data.feedbackHistory[0].id, feedbackId);

  // Edit feedback & update reviewStatus to REVIEWED
  const fbEdit = await mentorAClient.request('PATCH', `/api/mentor/feedback/${feedbackId}`, {
    category: 'SKILL_GAP',
    rating: 5,
    reviewStatus: 'REVIEWED',
    feedbackText: 'Updated: Great progress across React and core JS!'
  });
  assert.equal(fbEdit.status, 200);
  assert.equal(fbEdit.data.feedback.review_status, 'REVIEWED');
  assert.equal(fbEdit.data.feedback.rating, 5);
  assert.equal(fbEdit.data.feedback.category, 'SKILL_GAP');

  // Validation error on invalid reviewStatus
  const badEdit = await mentorAClient.request('PATCH', `/api/mentor/feedback/${feedbackId}`, {
    reviewStatus: 'INVALID_STATUS'
  });
  assert.equal(badEdit.status, 400);

  // 4. Security checks: Mentor Beta & Student 1 cannot view or edit Mentor Alpha's feedback
  const otherMentorEdit = await mentorBClient.request('PATCH', `/api/mentor/feedback/${feedbackId}`, {
    feedbackText: 'Tampering attempt'
  });
  assert.equal(otherMentorEdit.status, 403);

  const studentFeedbackList = await student1Client.request('GET', '/api/mentor/feedback');
  assert.equal(studentFeedbackList.status, 403);

  const studentFeedbackEdit = await student1Client.request('PATCH', `/api/mentor/feedback/${feedbackId}`, {
    reviewStatus: 'REVIEWED'
  });
  assert.equal(studentFeedbackEdit.status, 403);

  // 5. Active assignment enforcement: deactivating assignment revokes mentor access & feedback edit
  const removeAsg = await adminClient.request('DELETE', `/api/admin/assignments/${asg1.data.assignment.id}`);
  assert.equal(removeAsg.status, 200);

  const detailAfterUnassign = await mentorAClient.request('GET', `/api/mentor/students/${student1Id}`);
  assert.equal(detailAfterUnassign.status, 403);

  const editAfterUnassign = await mentorAClient.request('PATCH', `/api/mentor/feedback/${feedbackId}`, {
    feedbackText: 'Should be blocked after unassignment'
  });
  assert.equal(editAfterUnassign.status, 403);

  const ovAfterUnassign = await mentorAClient.request('GET', '/api/mentor/overview');
  assert.equal(ovAfterUnassign.status, 200);
  assert.equal(ovAfterUnassign.data.stats.totalAssignedStudents, 1);
  assert.equal(ovAfterUnassign.data.students[0].id, student2Id);

  const fbListAfterUnassign = await mentorAClient.request('GET', '/api/mentor/feedback');
  assert.equal(fbListAfterUnassign.status, 200);
  assert.equal(fbListAfterUnassign.data.feedbackHistory.length, 0);
});
