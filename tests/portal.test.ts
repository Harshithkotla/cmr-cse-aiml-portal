import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Context } from '@netlify/functions';
import { validateArchiveUrl as validateFrontendArchive } from '../src/utils/archive';
import { validateArchiveUrl as validateBackendArchive } from '../netlify/functions/_lib/archive';
import { generateBaseUsername, resolveUniqueUsername } from '../src/utils/username';
import { runUniversalSearch } from '../src/utils/universalSearch';
import { validateDocumentUpload, generateArchiveIdentifier } from '../netlify/functions/_lib/fileValidation';
import { hashPassword, verifyPassword, signSession, verifySessionToken, signRecoveryToken } from '../netlify/functions/_lib/crypto';
import { parseApiResponse } from '../src/utils/apiResponse';
import {
  getNextPollDelayMs,
  classifyRecoveryResponse,
  savePersistedRecovery,
  loadPersistedRecovery,
  clearPersistedRecovery,
} from '../src/utils/uploadRecovery';
import crypto from 'node:crypto';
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

  it('validates PDF, PPT, and PPTX magic bytes, MIME types, and size limits', () => {
    const pdfValid = validateDocumentUpload({
      fileName: 'Unit1_Notes.pdf',
      mimeType: 'application/pdf',
      fileBase64: Buffer.from('%PDF-1.4\n%sample').toString('base64'),
    });
    expect(pdfValid.valid).toBe(true);
    expect(pdfValid.fileType).toBe('PDF');

    const pptValid = validateDocumentUpload({
      fileName: 'Slides.ppt',
      mimeType: 'application/vnd.ms-powerpoint',
      fileBase64: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00]).toString('base64'),
    });
    expect(pptValid.valid).toBe(true);
    expect(pptValid.fileType).toBe('PPT');

    const pptxValid = validateDocumentUpload({
      fileName: 'Deck.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      fileBase64: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]).toString('base64'),
    });
    expect(pptxValid.valid).toBe(true);
    expect(pptxValid.fileType).toBe('PPTX');

    // Reject invalid extension & spoofed PDF magic
    expect(
      validateDocumentUpload({
        fileName: 'malware.exe',
        mimeType: 'application/octet-stream',
        fileBase64: Buffer.from('MZtest').toString('base64'),
      }).valid
    ).toBe(false);

    expect(
      validateDocumentUpload({
        fileName: 'fake.pdf',
        mimeType: 'application/pdf',
        fileBase64: Buffer.from('NOT_A_PDF').toString('base64'),
      }).valid
    ).toBe(false);

    // Reject oversized file (> 4 MB)
    const oversized = Buffer.alloc(4 * 1024 * 1024 + 10, 0x25);
    oversized.write('%PDF-', 0, 'ascii');
    expect(
      validateDocumentUpload({
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        fileBase64: oversized.toString('base64'),
      }).valid
    ).toBe(false);
  });

  it('generates unique Internet Archive identifiers and searches published study materials safely', () => {
    const taken = new Set<string>(['cmr-aiml-ml-unit-1-notes-2026-aaaaaa']);
    const id1 = generateArchiveIdentifier({
      subject: 'Machine Learning',
      unit: 'Unit 1',
      title: 'Notes',
      academicYear: '2026-2027',
      existingIdentifiers: taken,
    });
    expect(id1.startsWith('cmr-aiml-')).toBe(true);
    expect(taken.has(id1)).toBe(false);

    const searchOut = runUniversalSearch('Machine Learning', {
      faculty: [
        {
          id: 'faculty-007',
          order: 4,
          name: 'Ms.B.Sujani',
          designation: 'Assistant Professor',
          qualification: '',
          department: 'CSE',
          jntuId: '',
          subjects: [],
          image: '',
          bio: '',
          active: true,
        },
      ],
      subjects: [{ id: 'subj-ml', code: 'CSM-ML', name: 'Machine Learning' }],
      recordings: [],
      resources: [
        {
          id: 'res-pub',
          facultyId: 'faculty-007',
          teacherUserId: 't-1',
          title: 'Machine Learning Unit 1 Notes',
          subject: 'Machine Learning',
          unit: 'Unit 1',
          topic: 'Supervised Learning',
          description: 'PDF study notes',
          fileType: 'PDF',
          fileName: 'notes.pdf',
          fileSizeBytes: 1024,
          archiveIdentifier: 'cmr-aiml-ml-unit1-2026',
          archiveUrl: 'https://archive.org/details/cmr-aiml-ml-unit1-2026',
          downloadUrl: 'https://archive.org/download/cmr-aiml-ml-unit1-2026/notes.pdf',
          status: 'published',
          createdAt: '2026-11-30T00:00:00Z',
          updatedAt: '2026-11-30T00:00:00Z',
        },
        {
          id: 'res-draft',
          facultyId: 'faculty-007',
          teacherUserId: 't-1',
          title: 'Machine Learning Secret Draft',
          subject: 'Machine Learning',
          unit: 'Unit 2',
          topic: 'Draft',
          description: 'Draft',
          fileType: 'PPTX',
          fileName: 'draft.pptx',
          fileSizeBytes: 1024,
          archiveIdentifier: 'cmr-aiml-draft',
          archiveUrl: 'https://archive.org/details/cmr-aiml-draft',
          downloadUrl: 'https://archive.org/download/cmr-aiml-draft/draft.pptx',
          status: 'draft',
          createdAt: '2026-11-30T00:00:00Z',
          updatedAt: '2026-11-30T00:00:00Z',
        },
      ],
    });
    expect(searchOut.resources.length).toBe(1);
    expect(searchOut.resources[0].item.id).toBe('res-pub');
  });

  it('enforces IA upload flow, recovery, teacher ownership, and admin moderation', async () => {
    process.env.ARCHIVE_S3_ACCESS_KEY = 'test-access';
    process.env.ARCHIVE_S3_SECRET_KEY = 'test-secret';

    let iaDownloadReady = true;
    let s3UploadCount = 0;
    let simulateS3Timeout = false;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.startsWith('https://s3.us.archive.org/')) {
        if (simulateS3Timeout) {
          const err = new Error('The operation was aborted due to timeout');
          err.name = 'TimeoutError';
          throw err;
        }
        s3UploadCount++;
        return new Response('', { status: 200 });
      }
      if (urlStr.startsWith('https://archive.org/metadata/')) {
        if (urlStr.includes('missing-file-test')) {
          return new Response(JSON.stringify({}), { status: 404 });
        }
        const testPdfBuf = Buffer.from('%PDF-1.4\n%test');
        return new Response(
          JSON.stringify({
            is_dark: false,
            pending_tasks: !iaDownloadReady,
            metadata: { creator: 'Dr. Resource Owner' },
            files: [
              { name: 'ai-unit1.pdf', size: String(testPdfBuf.length) },
              { name: 'timeout-test.pdf', size: String(testPdfBuf.length) },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (urlStr.startsWith('https://archive.org/download/')) {
        if (!iaDownloadReady) {
          return new Response('<html>Item not available</html>', {
            status: 404,
            headers: { 'Content-Type': 'text/html' },
          });
        }
        return new Response('', {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }
      return origFetch(input);
    }) as typeof fetch;

    try {
      // Admin creates two teachers for faculty-101 and faculty-102? Wait: use isolated faculty via admin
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

      // Teacher 1 uploads a valid PDF
      const uploadRes = await teacherHandler(
        new Request('http://localhost/api/teacher/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'AI Unit 1 PDF',
            subject: 'Artificial Intelligence',
            unit: 'Unit 1',
            topic: 'Search Algorithms',
            description: 'Intro notes',
            academicYear: '2026-2027',
            status: 'published',
            fileName: 'ai-unit1.pdf',
            mimeType: 'application/pdf',
            fileBase64: Buffer.from('%PDF-1.4\n%test').toString('base64'),
          }),
        }),
        dummyCtx
      );
      expect(uploadRes.status).toBe(200);
      const uploadJson = await uploadRes.json();
      const createdId = uploadJson.resource.id;

      // Teacher 2 cannot modify or delete Teacher 1's resource
      const forbiddenEdit = await teacherHandler(
        new Request(`http://localhost/api/teacher/resources/${createdId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: t2Cookie },
          body: JSON.stringify({ title: 'Hijacked' }),
        }),
        dummyCtx
      );
      expect(forbiddenEdit.status).toBe(500);

      // Public data exposes the published resource
      const pubRes = await publicDataHandler(new Request('http://localhost/api/public-data'), dummyCtx);
      const pubJson = await pubRes.json();
      expect(pubJson.resources.some((r: { id: string }) => r.id === createdId)).toBe(true);

      // Admin unpublishes the resource -> public data no longer exposes it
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

      // Processing-delay test: when IA download is not ready yet, upload is saved as draft (not published)
      iaDownloadReady = false;
      const delayedUploadRes = await teacherHandler(
        new Request('http://localhost/api/teacher/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Delayed PDF',
            subject: 'Artificial Intelligence',
            unit: 'Unit 2',
            status: 'published',
            fileName: 'ai-unit1.pdf',
            mimeType: 'application/pdf',
            fileBase64: Buffer.from('%PDF-1.4\n%test').toString('base64'),
          }),
        }),
        dummyCtx
      );
      expect(delayedUploadRes.status).toBe(200);
      const delayedJson = await delayedUploadRes.json();
      expect(delayedJson.processingPending).toBe(true);
      expect(delayedJson.resource.status).toBe('draft');

      // Attempting to publish while IA is still processing returns 409
      const publishWhilePending = await teacherHandler(
        new Request(`http://localhost/api/teacher/resources/${delayedJson.resource.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({ status: 'published' }),
        }),
        dummyCtx
      );
      expect(publishWhilePending.status).toBe(409);

      // Once IA finishes processing, publishing succeeds
      iaDownloadReady = true;
      const publishAfterReady = await teacherHandler(
        new Request(`http://localhost/api/teacher/resources/${delayedJson.resource.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({ status: 'published' }),
        }),
        dummyCtx
      );
      expect(publishAfterReady.status).toBe(200);

      // Recovery path saves metadata without performing another S3 upload
      const s3BeforeRecover = s3UploadCount;
      const t1DashRes = await teacherHandler(
        new Request('http://localhost/api/teacher', { headers: { Cookie: t1Cookie } }),
        dummyCtx
      );
      const t1Dash = await t1DashRes.json();
      const t1UserId = t1Dash.resources?.[0]?.teacherUserId;
      const validRecoveryToken = signRecoveryToken({
        teacherUserId: t1UserId,
        facultyId: fac1.id,
        archiveIdentifier: 'cmr-aiml-recovered-test-2026',
        fileName: 'ai-unit1.pdf',
        fileSizeBytes: Buffer.from('%PDF-1.4\n%test').length,
      });

      const recoverRes = await teacherHandler(
        new Request('http://localhost/api/teacher/resources/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Recovered Guide',
            subject: 'Artificial Intelligence',
            unit: 'Unit 1',
            fileType: 'PDF',
            fileName: 'ai-unit1.pdf',
            fileSizeBytes: Buffer.from('%PDF-1.4\n%test').length,
            archiveIdentifier: 'cmr-aiml-recovered-test-2026',
            archiveUrl: 'https://archive.org/details/cmr-aiml-recovered-test-2026',
            downloadUrl: 'https://archive.org/download/cmr-aiml-recovered-test-2026/ai-unit1.pdf',
            recoveryToken: validRecoveryToken,
            status: 'published',
          }),
        }),
        dummyCtx
      );
      expect(recoverRes.status).toBe(200);
      expect(s3UploadCount).toBe(s3BeforeRecover);

      // Duplicate submission prevention: same title + subject + fileName + size returns 409 without S3 upload
      const dupRes = await teacherHandler(
        new Request('http://localhost/api/teacher/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'AI Unit 1 PDF',
            subject: 'Artificial Intelligence',
            status: 'published',
            fileName: 'ai-unit1.pdf',
            mimeType: 'application/pdf',
            fileBase64: Buffer.from('%PDF-1.4\n%test').toString('base64'),
          }),
        }),
        dummyCtx
      );
      expect(dupRes.status).toBe(409);
      expect(s3UploadCount).toBe(s3BeforeRecover);

      // S3 timeout returns bounded 504 JSON error rather than hanging
      simulateS3Timeout = true;
      const timeoutRes = await teacherHandler(
        new Request('http://localhost/api/teacher/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Timeout Test PDF',
            subject: 'Artificial Intelligence',
            status: 'published',
            fileName: 'timeout-test.pdf',
            mimeType: 'application/pdf',
            fileBase64: Buffer.from('%PDF-1.4\n%test').toString('base64'),
          }),
        }),
        dummyCtx
      );
      expect(timeoutRes.status).toBe(504);
      const timeoutJson = await timeoutRes.json();
      expect(timeoutJson.error).toMatch(/timed out/i);
      expect(timeoutJson.s3Timeout).toBe(true);
      expect(timeoutJson.recovery?.archiveIdentifier).toBeTruthy();
      expect(timeoutJson.recovery?.fileMd5).toBeTruthy();
      simulateS3Timeout = false;

      // Recover after S3 timeout without performing another S3 PUT
      const s3BeforeTimeoutRecover = s3UploadCount;
      const recoverAfterTimeout = await teacherHandler(
        new Request('http://localhost/api/teacher/resources/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Timeout Test PDF',
            subject: 'Artificial Intelligence',
            status: 'published',
            ...timeoutJson.recovery,
          }),
        }),
        dummyCtx
      );
      expect(recoverAfterTimeout.status).toBe(200);
      expect(s3UploadCount).toBe(s3BeforeTimeoutRecover);

      // Duplicate recovery is prevented (409)
      const dupRecover = await teacherHandler(
        new Request('http://localhost/api/teacher/resources/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Timeout Test PDF',
            subject: 'Artificial Intelligence',
            status: 'published',
            ...timeoutJson.recovery,
          }),
        }),
        dummyCtx
      );
      expect(dupRecover.status).toBe(409);

      // Another teacher cannot recover Dr. Resource Owner's IA upload even with t1's recoveryToken (403)
      const otherRecover = await teacherHandler(
        new Request('http://localhost/api/teacher/resources/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t2Cookie },
          body: JSON.stringify({
            title: 'Hijacked Recovery',
            subject: 'Artificial Intelligence',
            status: 'published',
            ...timeoutJson.recovery,
          }),
        }),
        dummyCtx
      );
      expect(otherRecover.status).toBe(403);

      // Missing recoveryToken or tampered archiveIdentifier is rejected (403)
      const missingTokenRecover = await teacherHandler(
        new Request('http://localhost/api/teacher/resources/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Missing Token',
            subject: 'Artificial Intelligence',
            status: 'published',
            archiveIdentifier: 'cmr-aiml-other-check-2026',
            archiveUrl: 'https://archive.org/details/cmr-aiml-other-check-2026',
            downloadUrl: 'https://archive.org/download/cmr-aiml-other-check-2026/ai-unit1.pdf',
            fileName: 'ai-unit1.pdf',
            fileType: 'PDF',
            fileSizeBytes: 14,
          }),
        }),
        dummyCtx
      );
      expect(missingTokenRecover.status).toBe(403);

      // Recovering an item still being indexed on IA returns 202 pending without saving broken metadata
      const missingToken = signRecoveryToken({
        teacherUserId: t1UserId,
        facultyId: fac1.id,
        archiveIdentifier: 'cmr-aiml-missing-file-test-2026',
        fileName: 'missing.pdf',
        fileSizeBytes: 14,
      });
      const missingRecover = await teacherHandler(
        new Request('http://localhost/api/teacher/resources/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Missing IA File',
            subject: 'Artificial Intelligence',
            status: 'published',
            archiveIdentifier: 'cmr-aiml-missing-file-test-2026',
            archiveUrl: 'https://archive.org/details/cmr-aiml-missing-file-test-2026',
            downloadUrl: 'https://archive.org/download/cmr-aiml-missing-file-test-2026/missing.pdf',
            fileName: 'missing.pdf',
            fileType: 'PDF',
            fileSizeBytes: 14,
            recoveryToken: missingToken,
          }),
        }),
        dummyCtx
      );
      expect(missingRecover.status).toBe(202);
      const missingJson = await missingRecover.json();
      expect(missingJson.status).toBe('pending');
      expect(missingJson.stage).toBe('archive_processing');

      // Expired recovery token is rejected with 403
      const expiredPayload = Buffer.from(
        JSON.stringify({
          purpose: 'ia-recovery',
          teacherUserId: t1UserId,
          facultyId: fac1.id,
          archiveIdentifier: 'cmr-aiml-expired-2026',
          fileName: 'ai-unit1.pdf',
          fileSizeBytes: 14,
          exp: Math.floor(Date.now() / 1000) - 60,
        }),
        'utf8'
      ).toString('base64url');
      const expiredSig = crypto
        .createHmac('sha256', 'cmr-local-dev-only-secret-change-in-prod')
        .update(`recovery:${expiredPayload}`)
        .digest('base64url');
      const expiredRecover = await teacherHandler(
        new Request('http://localhost/api/teacher/resources/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
          body: JSON.stringify({
            title: 'Expired Token',
            subject: 'Artificial Intelligence',
            status: 'published',
            archiveIdentifier: 'cmr-aiml-expired-2026',
            archiveUrl: 'https://archive.org/details/cmr-aiml-expired-2026',
            downloadUrl: 'https://archive.org/download/cmr-aiml-expired-2026/ai-unit1.pdf',
            fileName: 'ai-unit1.pdf',
            fileType: 'PDF',
            fileSizeBytes: 14,
            recoveryToken: `${expiredPayload}.${expiredSig}`,
          }),
        }),
        dummyCtx
      );
      expect(expiredRecover.status).toBe(403);

      // Concurrent duplicate submission prevention: only one S3 upload proceeds, second gets 409
      const s3BeforeConcurrent = s3UploadCount;
      const makeConcurrentReq = () =>
        teacherHandler(
          new Request('http://localhost/api/teacher/resources', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: t1Cookie },
            body: JSON.stringify({
              title: 'Concurrent Guard PDF',
              subject: 'Artificial Intelligence',
              status: 'published',
              fileName: 'ai-unit1.pdf',
              mimeType: 'application/pdf',
              fileBase64: Buffer.from('%PDF-1.4\n%test').toString('base64'),
            }),
          }),
          dummyCtx
        );
      const [c1, c2] = await Promise.all([makeConcurrentReq(), makeConcurrentReq()]);
      const statuses = [c1.status, c2.status].sort();
      expect(statuses).toEqual([200, 409]);
      expect(s3UploadCount).toBe(s3BeforeConcurrent + 1);
    } finally {
      globalThis.fetch = origFetch;
      delete process.env.ARCHIVE_S3_ACCESS_KEY;
      delete process.env.ARCHIVE_S3_SECRET_KEY;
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
    expect(parsed504.errorMessage).toMatch(/504/);
    expect(parsed504.errorMessage).toMatch(/Internet Archive/i);

    const html502 = new Response('<html><body>Bad Gateway</body></html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' },
    });
    const parsed502 = await parseApiResponse(html502);
    expect(parsed502.ok).toBe(false);
    expect(parsed502.isHtmlError).toBe(true);
    expect(parsed502.errorMessage).toMatch(/502/);
  });

  it('computes polling backoff schedule, classifies recovery states, and persists reload recovery safely', () => {
    expect(getNextPollDelayMs(0)).toBe(5000);
    expect(getNextPollDelayMs(1)).toBe(8000);
    expect(getNextPollDelayMs(2)).toBe(12000);
    expect(getNextPollDelayMs(3)).toBe(15000);
    expect(getNextPollDelayMs(10)).toBe(15000);

    expect(
      classifyRecoveryResponse({
        ok: false,
        status: 202,
        data: { success: false, status: 'pending', message: 'Still indexing' },
        isHtmlError: false,
      }).kind
    ).toBe('pending');

    expect(
      classifyRecoveryResponse({
        ok: true,
        status: 200,
        data: { success: true, status: 'saved', processingPending: true },
        isHtmlError: false,
      })
    ).toMatchObject({ kind: 'saved', processingPending: true });

    expect(
      classifyRecoveryResponse({
        ok: false,
        status: 409,
        data: { error: 'Already exists' },
        isHtmlError: false,
      }).kind
    ).toBe('already_saved');

    expect(
      classifyRecoveryResponse({
        ok: false,
        status: 403,
        data: { error: 'Unauthorized' },
        isHtmlError: false,
      }).kind
    ).toBe('fatal_error');

    // sessionStorage reload recovery roundtrip (no credentials stored)
    const store = new Map<string, string>();
    (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
      key: () => null,
      length: 0,
    };

    savePersistedRecovery({
      title: 'ML Notes',
      subject: 'Machine Learning',
      unit: 'Unit 1',
      topic: 'Intro',
      description: 'Notes',
      academicYear: '2026-2027',
      targetStatus: 'published',
      startedAt: Date.now(),
      recovery: {
        archiveIdentifier: 'cmr-aiml-ml-unit1-2026-abc123',
        archiveUrl: 'https://archive.org/details/cmr-aiml-ml-unit1-2026-abc123',
        downloadUrl: 'https://archive.org/download/cmr-aiml-ml-unit1-2026-abc123/notes.pdf',
        fileName: 'notes.pdf',
        fileType: 'PDF',
        fileSizeBytes: 1024,
        recoveryToken: 'signed-token',
      },
    });
    const loaded = loadPersistedRecovery();
    expect(loaded?.recovery.archiveIdentifier).toBe('cmr-aiml-ml-unit1-2026-abc123');
    clearPersistedRecovery();
    expect(loadPersistedRecovery()).toBeNull();
  });
});
