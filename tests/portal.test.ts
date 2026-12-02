import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Context } from '@netlify/functions';
import { validateArchiveUrl as validateFrontendArchive } from '../src/utils/archive';
import { validateArchiveUrl as validateBackendArchive } from '../netlify/functions/_lib/archive';
import { generateBaseUsername, resolveUniqueUsername } from '../src/utils/username';
import { runUniversalSearch } from '../src/utils/universalSearch';
import {
  parseInternetArchiveItemUrl,
  validateAndInspectInternetArchiveDocument,
} from '../netlify/functions/_lib/iaResourceValidation';
import { hashPassword, verifyPassword, signSession, verifySessionToken } from '../netlify/functions/_lib/crypto';
import { parseApiResponse } from '../src/utils/apiResponse';
import publicDataHandler from '../netlify/functions/public-data';
import authHandler from '../netlify/functions/auth';
import adminHandler from '../netlify/functions/admin';
import teacherHandler from '../netlify/functions/teacher';

const dummyCtx = {} as Context;
const dataDir = path.resolve(process.cwd(), 'data');
const backup: Record<string, string> = {};

function extractCookie(res: Response): string {
  const raw = res.headers.get('set-cookie') || '';
  return raw.split(';')[0];
}

describe('Internet Archive URL Validation', () => {
  it('accepts valid details and embed URLs and normalizes them', () => {
    const d = validateFrontendArchive('https://archive.org/details/ml-lecture-unit1');
    expect(d.valid).toBe(true);
    expect(d.archiveId).toBe('ml-lecture-unit1');
    expect(d.embedUrl).toBe('https://archive.org/embed/ml-lecture-unit1');

    const e = validateBackendArchive('https://www.archive.org/embed/deep_learning_02');
    expect(e.valid).toBe(true);
    expect(e.archiveId).toBe('deep_learning_02');
    expect(e.archiveUrl).toBe('https://archive.org/details/deep_learning_02');
  });

  it('rejects non-archive.org domains and invalid identifiers', () => {
    expect(validateFrontendArchive('https://youtube.com/watch?v=123').valid).toBe(false);
    expect(validateBackendArchive('https://evil.com/embed/test').valid).toBe(false);
    expect(validateBackendArchive('javascript:alert(1)').valid).toBe(false);
    expect(validateBackendArchive('https://archive.org/details/').valid).toBe(false);
  });
});

describe('Password Hashing & Session Tokens', () => {
  it('hashes and verifies PBKDF2 passwords safely', () => {
    const hash = hashPassword('SecurePass#2026');
    expect(hash.startsWith('pbkdf2$120000$')).toBe(true);
    expect(verifyPassword('SecurePass#2026', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies HMAC session tokens and rejects tampering', () => {
    const token = signSession({ id: 't1', username: 'prof1', name: 'Prof One', role: 'teacher', facultyId: 'faculty-001' });
    const parsed = verifySessionToken(token);
    expect(parsed?.role).toBe('teacher');
    expect(parsed?.facultyId).toBe('faculty-001');

    const tampered = token.slice(0, -3) + 'xxx';
    expect(verifySessionToken(tampered)).toBeNull();
  });
});

describe('Serverless API Endpoints & RBAC', () => {
  beforeAll(async () => {
    process.env.LOCAL_DATA_FALLBACK = 'true';
    for (const file of ['faculty.json', 'recordings.json', 'resources.json', 'users.json']) {
      backup[file] = await fs.readFile(path.join(dataDir, file), 'utf8');
    }
  });

  afterAll(async () => {
    for (const [file, content] of Object.entries(backup)) {
      await fs.writeFile(path.join(dataDir, file), content, 'utf8');
    }
  });

  it('GET /api/public-data returns 73 unique approved faculty, preserved leadership, and no secrets', async () => {
    const res = await publicDataHandler(new Request('http://localhost/api/public-data'), dummyCtx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.faculty.length).toBe(73);
    expect(body.faculty.filter((f: { department: string }) => f.department === 'CSE').length).toBe(29);
    expect(body.faculty.filter((f: { department: string }) => f.department === 'AIML').length).toBe(4);
    expect(body.faculty.filter((f: { department: string }) => f.department === 'CSE (AI & ML)').length).toBe(40);
    expect(new Set(body.faculty.map((f: { id: string }) => f.id)).size).toBe(73);
    expect(body.leadership[0].id).toBe('principal');
    expect(body.leadership.some((l: { id: string }) => l.id === 'hod')).toBe(true);
    expect(body.leadership.some((l: { id: string }) => l.id === 'dean-academics')).toBe(true);
    expect(body.users).toBeUndefined();
  });

  it('blocks unauthenticated access to admin and teacher endpoints', async () => {
    const adminRes = await adminHandler(new Request('http://localhost/api/admin'), dummyCtx);
    expect(adminRes.status).toBe(401);

    const teacherRes = await teacherHandler(new Request('http://localhost/api/teacher'), dummyCtx);
    expect(teacherRes.status).toBe(401);
  });

  it('supports full Admin -> Teacher -> Public flow with RBAC enforcement', async () => {
    // 1. Admin login
    const loginRes = await authHandler(
      new Request('http://localhost/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'admin1234', role: 'admin' }),
      }),
      dummyCtx
    );
    expect(loginRes.status).toBe(200);
    const adminCookie = extractCookie(loginRes);
    expect(adminCookie).toContain('cmr_portal_session=');

    // 1b. Admin dashboard loads via both /api/admin and /.netlify/functions/admin
    const adminDashDirect = await adminHandler(
      new Request('http://localhost/api/admin', { headers: { Cookie: adminCookie } }),
      dummyCtx
    );
    expect(adminDashDirect.status).toBe(200);
    const adminDashData = await adminDashDirect.json();
    expect(adminDashData.faculty.length).toBe(73);

    const adminDashRedirected = await adminHandler(
      new Request('http://localhost/.netlify/functions/admin', { headers: { Cookie: adminCookie } }),
      dummyCtx
    );
    expect(adminDashRedirected.status).toBe(200);
    const adminDashRedirectedData = await adminDashRedirected.json();
    expect(adminDashRedirectedData.faculty.length).toBe(73);

    // 2. Admin creates a teacher account for faculty-101 (GOPI SETTY RAMA DEVI NAGA)
    const createTeacherRes = await adminHandler(
      new Request('http://localhost/api/admin/teachers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          username: 'test_ramadevi',
          name: 'GOPI SETTY RAMA DEVI NAGA',
          email: 'ramadevi@cmrcet.ac.in',
          facultyId: 'faculty-101',
          password: 'TeacherPass#2026',
        }),
      }),
      dummyCtx
    );
    expect(createTeacherRes.status).toBe(200);

    // 3. Teacher logs in
    const tLoginRes = await authHandler(
      new Request('http://localhost/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'test_ramadevi', password: 'TeacherPass#2026', role: 'teacher' }),
      }),
      dummyCtx
    );
    expect(tLoginRes.status).toBe(200);
    const teacherCookie = extractCookie(tLoginRes);

    // 4. Teacher cannot access admin endpoint
    const forbiddenRes = await adminHandler(
      new Request('http://localhost/api/admin', { headers: { Cookie: teacherCookie } }),
      dummyCtx
    );
    expect(forbiddenRes.status).toBe(401);

    // 5. Teacher publishes an Internet Archive recording
    const pubRes = await teacherHandler(
      new Request('http://localhost/api/teacher/recordings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: teacherCookie },
        body: JSON.stringify({
          title: 'Deep Learning — Unit 1',
          subject: 'Deep Learning',
          unit: 'Unit 1',
          topic: 'Perceptrons & Backpropagation',
          recordingDate: '2026-11-28',
          archiveUrl: 'https://archive.org/details/samplelecture',
        }),
      }),
      dummyCtx
    );
    expect(pubRes.status).toBe(200);

    // 6. Public data now includes the published recording
    const pubDataRes = await publicDataHandler(new Request('http://localhost/api/public-data'), dummyCtx);
    const pubData = await pubDataRes.json();
    const publishedTestRec = pubData.recordings.find((r: { facultyId: string }) => r.facultyId === 'faculty-101');
    expect(publishedTestRec).toBeDefined();
    expect(publishedTestRec.embedUrl).toBe('https://archive.org/embed/samplelecture');
  });

  it('generates clean unique usernames and supports bulk creation + mandatory first-login password change', async () => {
    const taken = new Set<string>();
    const u1 = resolveUniqueUsername(generateBaseUsername('Dr. T. Bhaskar'), taken);
    const u2 = resolveUniqueUsername(generateBaseUsername('Dr. S. Kirubakaran'), taken);
    const u3 = resolveUniqueUsername(generateBaseUsername('Dr. T. Bhaskar'), taken);
    expect(u1).toBe('tbhaskar');
    expect(u2).toBe('skirubakaran');
    expect(u3).toBe('tbhaskar2');

    // Admin login
    const adminLoginRes = await authHandler(
      new Request('http://localhost/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'admin1234', role: 'admin' }),
      }),
      dummyCtx
    );
    const adminCookie = extractCookie(adminLoginRes);

    // Add two isolated test faculty profiles for bulk creation (restored by afterAll)
    await adminHandler(
      new Request('http://localhost/api/admin/faculty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ name: 'Dr. Test Bulk Alpha', designation: 'Assistant Professor' }),
      }),
      dummyCtx
    );
    await adminHandler(
      new Request('http://localhost/api/admin/faculty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ name: 'Dr. Test Bulk Beta', designation: 'Assistant Professor' }),
      }),
      dummyCtx
    );
    const adminListRes = await adminHandler(
      new Request('http://localhost/api/admin', { headers: { Cookie: adminCookie } }),
      dummyCtx
    );
    const adminListData = await adminListRes.json();
    const alphaFac = adminListData.faculty.find((f: { name: string }) => f.name === 'Dr. Test Bulk Alpha');
    const betaFac = adminListData.faculty.find((f: { name: string }) => f.name === 'Dr. Test Bulk Beta');

    // Bulk create for the two newly added test faculty profiles
    const bulkRes = await adminHandler(
      new Request('http://localhost/api/admin/teachers/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          facultyIds: [alphaFac.id, betaFac.id],
          temporaryPassword: 'TempPass#2026',
          autoGenerateUsernames: true,
        }),
      }),
      dummyCtx
    );
    expect(bulkRes.status).toBe(200);
    const bulkJson = await bulkRes.json();
    expect(bulkJson.created.length).toBe(2);
    expect(bulkJson.failed.length).toBe(0);
    expect(bulkJson.created[0].username).toBe('testbulkalpha');
    expect(JSON.stringify(bulkJson)).not.toContain('TempPass#2026');
    expect(JSON.stringify(bulkJson)).not.toContain('passwordHash');

    // Duplicate faculty prevention
    const dupRes = await adminHandler(
      new Request('http://localhost/api/admin/teachers/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          facultyIds: [alphaFac.id],
          temporaryPassword: 'TempPass#2026',
          autoGenerateUsernames: true,
        }),
      }),
      dummyCtx
    );
    const dupJson = await dupRes.json();
    expect(dupJson.created.length).toBe(0);
    expect(dupJson.failed.length).toBe(1);
    expect(dupJson.failed[0].reason).toContain('already exists');

    // Teacher logs in with temporary password -> mustChangePassword is true
    const tLoginRes = await authHandler(
      new Request('http://localhost/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'testbulkalpha', password: 'TempPass#2026', role: 'teacher' }),
      }),
      dummyCtx
    );
    expect(tLoginRes.status).toBe(200);
    const tLoginJson = await tLoginRes.json();
    expect(tLoginJson.user.mustChangePassword).toBe(true);
    const tempCookie = extractCookie(tLoginRes);

    // Teacher is blocked from /api/teacher and /api/admin/teachers/bulk
    const blockedDash = await teacherHandler(
      new Request('http://localhost/api/teacher', { headers: { Cookie: tempCookie } }),
      dummyCtx
    );
    expect(blockedDash.status).toBe(403);

    const blockedBulk = await adminHandler(
      new Request('http://localhost/api/admin/teachers/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: tempCookie },
        body: JSON.stringify({ facultyIds: ['faculty-004'], temporaryPassword: 'TempPass#2026' }),
      }),
      dummyCtx
    );
    expect(blockedBulk.status).toBe(401);

    // Teacher changes password -> session invalidated
    const changeRes = await authHandler(
      new Request('http://localhost/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: tempCookie },
        body: JSON.stringify({
          currentPassword: 'TempPass#2026',
          newPassword: 'NewSecurePassword#99',
          confirmPassword: 'NewSecurePassword#99',
        }),
      }),
      dummyCtx
    );
    expect(changeRes.status).toBe(200);
    expect(changeRes.headers.get('set-cookie')).toContain('Max-Age=0');

    // Login with new password -> mustChangePassword is false & dashboard is accessible
    const newLoginRes = await authHandler(
      new Request('http://localhost/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'testbulkalpha', password: 'NewSecurePassword#99', role: 'teacher' }),
      }),
      dummyCtx
    );
    expect(newLoginRes.status).toBe(200);
    const newLoginJson = await newLoginRes.json();
    expect(newLoginJson.user.mustChangePassword).toBe(false);
    const newCookie = extractCookie(newLoginRes);

    const dashOk = await teacherHandler(
      new Request('http://localhost/api/teacher', { headers: { Cookie: newCookie } }),
      dummyCtx
    );
    expect(dashOk.status).toBe(200);
    const dashData = await dashOk.json();
    expect(dashData.faculty.id).toBe(alphaFac.id);
  });
});

describe('Universal Academic Search System', () => {
  const sampleFaculty = [
    {
      id: 'faculty-007',
      order: 4,
      name: 'Ms.B.Sujani',
      designation: 'Assistant Professor',
      qualification: 'M.Tech',
      department: 'CSE',
      jntuId: '01150406-173248',
      subjects: ['Machine Learning', 'Deep Learning'],
      image: '/assets/faculty/faculty-007.jpeg',
      bio: 'Faculty in CSE',
      active: true,
    },
    {
      id: 'faculty-005',
      order: 6,
      name: 'ANIL KUMAR',
      designation: 'Assistant Professor',
      qualification: 'Ph.D',
      department: 'CSE',
      jntuId: '8963-150416-154650',
      subjects: ['Python Programming for AI'],
      image: '/assets/faculty/faculty-005.jpeg',
      bio: 'Faculty in CSE',
      active: true,
    },
    {
      id: 'faculty-inactive',
      order: 99,
      name: 'Removed Faculty Member',
      designation: 'Professor',
      qualification: '',
      department: 'CSE',
      jntuId: '',
      subjects: ['Machine Learning'],
      image: '',
      bio: '',
      active: false,
    },
  ];

  const sampleSubjects = [
    { id: 'subj-ml', code: 'CSM-ML', name: 'Machine Learning' },
    { id: 'subj-dl', code: 'CSM-DL', name: 'Deep Learning' },
    { id: 'subj-py', code: 'CSM-PY', name: 'Python Programming for AI' },
  ];

  const sampleRecordings = [
    {
      id: 'rec-1',
      facultyId: 'faculty-007',
      teacherUserId: 't-1',
      title: 'Supervised Learning Fundamentals',
      subject: 'Machine Learning',
      unit: 'Unit 1',
      topic: 'Linear Regression and Gradient Descent',
      recordingDate: '2026-11-01',
      archiveUrl: 'https://archive.org/details/rec1',
      archiveId: 'rec1',
      embedUrl: 'https://archive.org/embed/rec1',
      status: 'published' as const,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
    {
      id: 'rec-2',
      facultyId: 'faculty-007',
      teacherUserId: 't-1',
      title: 'Deep Learning Neural Architectures',
      subject: 'Deep Learning',
      unit: 'Unit 3',
      topic: 'Backpropagation and Activation Functions',
      recordingDate: '2026-11-10',
      archiveUrl: 'https://archive.org/details/rec2',
      archiveId: 'rec2',
      embedUrl: 'https://archive.org/embed/rec2',
      status: 'published' as const,
      createdAt: '2026-11-10T00:00:00Z',
      updatedAt: '2026-11-10T00:00:00Z',
    },
    {
      id: 'rec-3',
      facultyId: 'faculty-005',
      teacherUserId: 't-2',
      title: 'Python Basics Lecture',
      subject: 'Python Programming for AI',
      unit: 'Unit 1',
      topic: 'Introduction to Data Types and Loops',
      recordingDate: '2026-11-12',
      archiveUrl: 'https://archive.org/details/rec3',
      archiveId: 'rec3',
      embedUrl: 'https://archive.org/embed/rec3',
      status: 'published' as const,
      createdAt: '2026-11-12T00:00:00Z',
      updatedAt: '2026-11-12T00:00:00Z',
    },
    {
      id: 'rec-unpublished',
      facultyId: 'faculty-007',
      teacherUserId: 't-1',
      title: 'Secret Unpublished Draft',
      subject: 'Machine Learning',
      unit: 'Unit 5',
      topic: 'Unpublished Draft Topic',
      recordingDate: '2026-11-15',
      archiveUrl: 'https://archive.org/details/rec4',
      archiveId: 'rec4',
      embedUrl: 'https://archive.org/embed/rec4',
      status: 'archived' as const,
      createdAt: '2026-11-15T00:00:00Z',
      updatedAt: '2026-11-15T00:00:00Z',
    },
    {
      id: 'rec-removed-faculty',
      facultyId: 'faculty-999-removed',
      teacherUserId: 't-999',
      title: 'Orphaned Removed Faculty Lecture',
      subject: 'Machine Learning',
      unit: 'Unit 3',
      topic: 'Orphaned Topic',
      recordingDate: '2026-11-16',
      archiveUrl: 'https://archive.org/details/rec5',
      archiveId: 'rec5',
      embedUrl: 'https://archive.org/embed/rec5',
      status: 'published' as const,
      createdAt: '2026-11-16T00:00:00Z',
      updatedAt: '2026-11-16T00:00:00Z',
    },
  ];

  const dataset = { faculty: sampleFaculty, subjects: sampleSubjects, recordings: sampleRecordings };

  it('finds faculty profile and their published recordings across case/spacing variations', () => {
    const res = runUniversalSearch('  sUjAnI  ', dataset);
    expect(res.faculty.length).toBe(1);
    expect(res.faculty[0].item.id).toBe('faculty-007');
    expect(res.recordings.length).toBe(2); // rec-1 and rec-2 only (not rec-unpublished)
  });

  it('matches across subjects, titles, topic descriptions, units, and multi-keyword queries', () => {
    const ml = runUniversalSearch('Machine Learning', dataset);
    expect(ml.subjects.some(s => s.item.name === 'Machine Learning')).toBe(true);
    expect(ml.recordings.some(r => r.item.id === 'rec-1')).toBe(true);
    expect(ml.faculty.some(f => f.item.id === 'faculty-007')).toBe(true);

    const unit3 = runUniversalSearch('Unit 3', dataset);
    expect(unit3.recordings.map(r => r.item.id)).toEqual(['rec-2']);

    const topicOnly = runUniversalSearch('Backpropagation', dataset);
    expect(topicOnly.recordings.map(r => r.item.id)).toEqual(['rec-2']);

    const multiKeyword = runUniversalSearch('Python Introduction', dataset);
    expect(multiKeyword.recordings.map(r => r.item.id)).toEqual(['rec-3']);

    const anilPunct = runUniversalSearch('aNiL. kUmAr', dataset);
    expect(anilPunct.faculty.map(f => f.item.id)).toEqual(['faculty-005']);
    expect(anilPunct.recordings.map(r => r.item.id)).toEqual(['rec-3']);
  });

  it('never exposes unpublished recordings, removed faculty recordings, or invalid matches', () => {
    const unpub = runUniversalSearch('Secret Unpublished Draft', dataset);
    expect(unpub.totalCount).toBe(0);

    const removed = runUniversalSearch('Orphaned', dataset);
    expect(removed.totalCount).toBe(0);

    const invalid = runUniversalSearch('xyznonexistent999', dataset);
    expect(invalid.totalCount).toBe(0);
  });
});

describe('Study Materials Upload, Validation, Ownership & Search', () => {
  const smBackup: Record<string, string> = {};

  beforeAll(async () => {
    process.env.LOCAL_DATA_FALLBACK = 'true';
    for (const file of ['faculty.json', 'recordings.json', 'resources.json', 'users.json']) {
      smBackup[file] = await fs.readFile(path.join(dataDir, file), 'utf8');
    }
  });

  afterAll(async () => {
    for (const [file, content] of Object.entries(smBackup)) {
      await fs.writeFile(path.join(dataDir, file), content, 'utf8');
    }
  });

  it('validates Internet Archive /details/ URLs and rejects invalid hosts, protocols, and identifiers', () => {
    const ok1 = parseInternetArchiveItemUrl('https://archive.org/details/machine-learning-unit-1-notes');
    expect(ok1.valid).toBe(true);
    expect(ok1.identifier).toBe('machine-learning-unit-1-notes');

    const ok2 = parseInternetArchiveItemUrl('https://www.archive.org/details/ml_notes_2026');
    expect(ok2.valid).toBe(true);
    expect(ok2.identifier).toBe('ml_notes_2026');

    expect(parseInternetArchiveItemUrl('https://example.com/details/notes').valid).toBe(false);
    expect(parseInternetArchiveItemUrl('http://archive.org/details/notes').valid).toBe(false);
    expect(parseInternetArchiveItemUrl('https://archive.org/embed/notes').valid).toBe(false);
    expect(parseInternetArchiveItemUrl('not-a-url').valid).toBe(false);
    expect(parseInternetArchiveItemUrl('https://archive.org/details/a').valid).toBe(false);
  });

  it('handles IA 404, 403, 429, pending indexing, missing files, unsupported extensions, PDF/PPT/PPTX, and multi-file selection', async () => {
    const origFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async () => new Response('Not Found', { status: 404 })) as typeof fetch;
      expect((await validateAndInspectInternetArchiveDocument({ archiveUrl: 'https://archive.org/details/item-404' })).status).toBe(404);

      globalThis.fetch = (async () => new Response('Forbidden', { status: 403 })) as typeof fetch;
      expect((await validateAndInspectInternetArchiveDocument({ archiveUrl: 'https://archive.org/details/item-403' })).status).toBe(403);

      globalThis.fetch = (async () => new Response('Rate Limited', { status: 429 })) as typeof fetch;
      expect((await validateAndInspectInternetArchiveDocument({ archiveUrl: 'https://archive.org/details/item-429' })).status).toBe(429);

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ pending_tasks: true, files: [] }), { status: 200 })) as typeof fetch;
      const pendingRes = await validateAndInspectInternetArchiveDocument({ archiveUrl: 'https://archive.org/details/item-pending' });
      expect(pendingRes.status).toBe(202);
      expect(pendingRes.pending).toBe(true);

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ files: [{ name: 'readme.txt', format: 'Text', size: 100 }] }), { status: 200 })) as typeof fetch;
      expect((await validateAndInspectInternetArchiveDocument({ archiveUrl: 'https://archive.org/details/item-txt' })).status).toBe(400);

      for (const [fname, expectedType, mime] of [
        ['unit1.pdf', 'PDF', 'application/pdf'],
        ['slides.ppt', 'PPT', 'application/vnd.ms-powerpoint'],
        ['deck.pptx', 'PPTX', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
      ] as const) {
        globalThis.fetch = (async (input: RequestInfo | URL) => {
          const u = String(input);
          if (u.includes('/metadata/')) {
            return new Response(JSON.stringify({ files: [{ name: fname, size: 2048 }] }), { status: 200 });
          }
          return new Response('', { status: 200, headers: { 'Content-Type': mime } });
        }) as typeof fetch;
        const det = await validateAndInspectInternetArchiveDocument({ archiveUrl: 'https://archive.org/details/item-doc-ok' });
        expect(det.ok).toBe(true);
        expect(det.fileType).toBe(expectedType);
        expect(det.fileName).toBe(fname);
        if (expectedType === 'PDF') {
          expect(det.previewUrl).toBe(det.downloadUrl);
        } else {
          expect(det.previewUrl).toBeUndefined();
        }
      }

      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const u = String(input);
        if (u.includes('/metadata/')) {
          return new Response(
            JSON.stringify({
              files: [
                { name: 'notes.pdf', size: 1024 },
                { name: 'slides.pptx', size: 4096 },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response('', { status: 200, headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation' } });
      }) as typeof fetch;

      const multiRes = await validateAndInspectInternetArchiveDocument({ archiveUrl: 'https://archive.org/details/item-multi' });
      expect(multiRes.ok).toBe(false);
      expect(multiRes.status).toBe(409);
      expect(multiRes.requiresFileSelection).toBe(true);
      expect(multiRes.availableFiles?.length).toBe(2);

      const selectedRes = await validateAndInspectInternetArchiveDocument({
        archiveUrl: 'https://archive.org/details/item-multi',
        selectedFileName: 'slides.pptx',
      });
      expect(selectedRes.ok).toBe(true);
      expect(selectedRes.fileType).toBe('PPTX');
      expect(selectedRes.fileName).toBe('slides.pptx');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('enforces IA URL submission, duplicate prevention, teacher ownership, draft privacy, search, and admin moderation', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      if (u.includes('/metadata/')) {
        return new Response(
          JSON.stringify({ files: [{ name: 'ml-unit1.pdf', format: 'Text PDF', size: 20480 }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/download/')) {
        return new Response('', { status: 200, headers: { 'Content-Type': 'application/pdf' } });
      }
      return origFetch(input);
    }) as typeof fetch;

    try {
      const adminLogin = await authHandler(
        new Request('http://localhost/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin', password: 'admin1234', role: 'admin' }),
        }),
        dummyCtx
      );
      const adminCookie = extractCookie(adminLogin);

      await adminHandler(
        new Request('http://localhost/api/admin/faculty', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ name: 'Dr. Resource Owner', designation: 'Assistant Professor' }),
        }),
        dummyCtx
      );
      await adminHandler(
        new Request('http://localhost/api/admin/faculty', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ name: 'Dr. Other Teacher', designation: 'Assistant Professor' }),
        }),
        dummyCtx
      );

      const adminDataRes = await adminHandler(
        new Request('http://localhost/api/admin', { headers: { Cookie: adminCookie } }),
        dummyCtx
      );
      const adminData = await adminDataRes.json();
      const fac1 = adminData.faculty.find((f: { name: string }) => f.name === 'Dr. Resource Owner');
      const fac2 = adminData.faculty.find((f: { name: string }) => f.name === 'Dr. Other Teacher');

      await adminHandler(
        new Request('http://localhost/api/admin/teachers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({
            username: 'res_owner',
            name: 'Dr. Resource Owner',
            email: 'owner@cmrcet.ac.in',
            facultyId: fac1.id,
            password: 'Password#123',
          }),
        }),
        dummyCtx
      );
      await adminHandler(
        new Request('http://localhost/api/admin/teachers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({
            username: 'res_other',
            name: 'Dr. Other Teacher',
            email: 'other@cmrcet.ac.in',
            facultyId: fac2.id,
            password: 'Password#123',
          }),
        }),
        dummyCtx
      );

      const t1Login = await authHandler(
        new Request('http://localhost/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'res_owner', password: 'Password#123', role: 'teacher' }),
        }),
        dummyCtx
      );
      const t1Cookie = extractCookie(t1Login);

      const t2Login = await authHandler(
        new Request('http://localhost/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'res_other', password: 'Password#123', role: 'teacher' }),
        }),
        dummyCtx
      );
      const t2Cookie = extractCookie(t2Login);

      const submitRes = await teacherHandler(
        new Request('http://localhost/api/teacher/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'ML Unit 1 Notes',
            subject: 'Machine Learning',
            unit: 'Unit 1',
            topic: 'Supervised Learning',
            description: 'Lecture notes PDF',
            academicYear: '2026-2027',
            archiveUrl: 'https://archive.org/details/cmr-ml-unit1-notes-2026',
            facultyId: fac2.id,
          }),
        }),
        dummyCtx
      );
      expect(submitRes.status).toBe(200);
      const submitJson = await submitRes.json();
      expect(submitJson.resource.status).toBe('draft');
      expect(submitJson.resource.facultyId).toBe(fac1.id);
      const createdId = submitJson.resource.id;

      const pubDraftRes = await publicDataHandler(new Request('http://localhost/api/public-data'), dummyCtx);
      const pubDraftJson = await pubDraftRes.json();
      expect(pubDraftJson.resources.some((r: { id: string }) => r.id === createdId)).toBe(false);

      const dupRes = await teacherHandler(
        new Request('http://localhost/api/teacher/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'ML Unit 1 Notes',
            subject: 'Machine Learning',
            archiveUrl: 'https://archive.org/details/cmr-ml-unit1-notes-2026',
          }),
        }),
        dummyCtx
      );
      expect(dupRes.status).toBe(409);

      const forbiddenEdit = await teacherHandler(
        new Request(`http://localhost/api/teacher/resources/${createdId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: t2Cookie },
          body: JSON.stringify({ status: 'published' }),
        }),
        dummyCtx
      );
      expect(forbiddenEdit.status).toBe(403);

      // Metadata-only edit (Save Changes) keeps draft status and does not accidentally publish
      const metadataEditRes = await teacherHandler(
        new Request(`http://localhost/api/teacher/resources/${createdId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({ title: 'ML Unit 1 Notes (Updated)', description: 'Updated desc' }),
        }),
        dummyCtx
      );
      expect(metadataEditRes.status).toBe(200);
      const metadataEditJson = await metadataEditRes.json();
      expect(metadataEditJson.resource.status).toBe('draft');

      // Unavailable IA file prevents publication and keeps draft
      const savedOrigFetch = globalThis.fetch;
      globalThis.fetch = (async () => new Response('Not Found', { status: 404 })) as typeof fetch;
      const blockedPublish = await teacherHandler(
        new Request(`http://localhost/api/teacher/resources/${createdId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({ status: 'published' }),
        }),
        dummyCtx
      );
      expect(blockedPublish.status).toBe(404);
      globalThis.fetch = savedOrigFetch;

      const publishRes = await teacherHandler(
        new Request(`http://localhost/api/teacher/resources/${createdId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({ status: 'published' }),
        }),
        dummyCtx
      );
      expect(publishRes.status).toBe(200);
      const publishJson = await publishRes.json();
      expect(publishJson.resource.status).toBe('published');

      const pubRes = await publicDataHandler(new Request('http://localhost/api/public-data'), dummyCtx);
      const pubJson = await pubRes.json();
      const publishedItem = pubJson.resources.find((r: { id: string }) => r.id === createdId);
      expect(publishedItem).toBeTruthy();
      expect(publishedItem.facultyId).toBe(fac1.id);

      const searchOut = runUniversalSearch('Machine Learning', {
        faculty: pubJson.faculty,
        subjects: pubJson.subjects,
        recordings: pubJson.recordings,
        resources: pubJson.resources,
      });
      expect(searchOut.resources.some(r => r.item.id === createdId)).toBe(true);

      const unpubRes = await adminHandler(
        new Request(`http://localhost/api/admin/resources/${createdId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ status: 'draft' }),
        }),
        dummyCtx
      );
      expect(unpubRes.status).toBe(200);

      const pubAfterUnpub = await publicDataHandler(new Request('http://localhost/api/public-data'), dummyCtx);
      const pubAfterJson = await pubAfterUnpub.json();
      expect(pubAfterJson.resources.some((r: { id: string }) => r.id === createdId)).toBe(false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('parses HTML 502/503/504 gateway responses gracefully without JSON syntax errors', async () => {
    const html504 = new Response('<HTML><HEAD><TITLE>504 Gateway Timeout</TITLE></HEAD><BODY>Timeout</BODY></HTML>', {
      status: 504,
      headers: { 'Content-Type': 'text/html' },
    });
    const parsed504 = await parseApiResponse(html504);
    expect(parsed504.ok).toBe(false);
    expect(parsed504.isHtmlError).toBe(true);
    expect(parsed504.status).toBe(504);
  });
});
