import type { Context } from '@netlify/functions';
import { getSessionFromRequest } from './_lib/crypto';
import { readRepoJson, updateRepoJson } from './_lib/github';
import type { FacultyMember, ClassRecording, TeacherAccount } from '../../src/types/portal';
import { validateArchiveUrl } from './_lib/archive';
import crypto from 'node:crypto';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

function sanitize(s: unknown, maxLen = 500): string {
  return String(s ?? '').trim().slice(0, maxLen);
}

export default async function handler(req: Request, _ctx: Context): Promise<Response> {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'teacher') {
    return json({ error: 'Unauthorized' }, 401);
  }
  if (session.mustChangePassword) {
    return json({ error: 'Password change required before accessing teacher dashboard.', code: 'MUST_CHANGE_PASSWORD' }, 403);
  }

  const url = new URL(req.url);
  const rawSegments = url.pathname.split('/').filter(Boolean);
  const segments =
    rawSegments[0] === '.netlify' && rawSegments[1] === 'functions'
      ? ['api', ...rawSegments.slice(2)]
      : rawSegments;
  const method = req.method.toUpperCase();

  try {
    // GET /api/teacher — dashboard
    if (method === 'GET' && segments.length === 2) {
      const [faculty, recordings] = await Promise.all([
        readRepoJson<FacultyMember[]>('faculty.json'),
        readRepoJson<ClassRecording[]>('recordings.json'),
      ]);
      const myFaculty = faculty.data.find(f => f.id === session.facultyId);
      if (!myFaculty) return json({ error: 'Faculty profile not linked' }, 404);
      const myRecordings = recordings.data.filter(r => r.facultyId === session.facultyId && r.teacherUserId === session.id);
      return json({ faculty: myFaculty, recordings: myRecordings });
    }

  // --- RECORDINGS routes ---
  if (segments[2] === 'recordings') {
    const recId = segments[3];

    // POST /api/teacher/recordings
    if (method === 'POST' && !recId) {
      let body: Partial<ClassRecording>;
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

      if (!body.title?.trim() || !body.subject?.trim() || !body.archiveUrl) {
        return json({ error: 'title, subject and archiveUrl are required' }, 400);
      }

      const validated = validateArchiveUrl(body.archiveUrl);
      if (!validated.valid) return json({ error: validated.error ?? 'Invalid archive URL' }, 400);

      const result = await updateRepoJson<ClassRecording[]>('recordings.json', current => {
        const newRec: ClassRecording = {
          id: `rec-${crypto.randomUUID()}`,
          facultyId: session.facultyId!,
          teacherUserId: session.id,
          title: sanitize(body.title, 300),
          subject: sanitize(body.subject, 200),
          unit: sanitize(body.unit, 100),
          topic: sanitize(body.topic, 300),
          academicYear: sanitize(body.academicYear, 50),
          recordingDate: sanitize(body.recordingDate, 20),
          archiveUrl: validated.archiveUrl,
          archiveId: validated.archiveId,
          embedUrl: validated.embedUrl,
          status: 'published',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return [...current, newRec];
      }, `Publish recording: ${body.title}`);

      return json({ ok: true, source: result.source });
    }

    // PUT /api/teacher/recordings/:id
    if (method === 'PUT' && recId) {
      let body: Partial<ClassRecording>;
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

      const result = await updateRepoJson<ClassRecording[]>('recordings.json', current => {
        const idx = current.findIndex(r => r.id === recId);
        if (idx === -1) throw new Error('Recording not found');
        // Ownership check — teachers can only edit their own recordings
        if (current[idx].teacherUserId !== session.id) throw new Error('Not authorized to edit this recording');

        const updated = { ...current[idx], updatedAt: new Date().toISOString() };
        if (body.title) updated.title = sanitize(body.title, 300);
        if (body.subject) updated.subject = sanitize(body.subject, 200);
        if (body.unit !== undefined) updated.unit = sanitize(body.unit, 100);
        if (body.topic !== undefined) updated.topic = sanitize(body.topic, 300);
        if (body.academicYear !== undefined) updated.academicYear = sanitize(body.academicYear, 50);
        if (body.recordingDate !== undefined) updated.recordingDate = sanitize(body.recordingDate, 20);

        if (body.archiveUrl) {
          const v = validateArchiveUrl(body.archiveUrl);
          if (!v.valid) throw new Error(v.error ?? 'Invalid archive URL');
          updated.archiveUrl = v.archiveUrl;
          updated.archiveId = v.archiveId;
          updated.embedUrl = v.embedUrl;
        }

        const next = [...current];
        next[idx] = updated;
        return next;
      }, `Edit recording: ${recId}`);

      return json({ ok: true, source: result.source });
    }

    // DELETE /api/teacher/recordings/:id
    if (method === 'DELETE' && recId) {
      const result = await updateRepoJson<ClassRecording[]>('recordings.json', current => {
        const rec = current.find(r => r.id === recId);
        if (!rec) throw new Error('Recording not found');
        if (rec.teacherUserId !== session.id) throw new Error('Not authorized to delete this recording');
        return current.filter(r => r.id !== recId);
      }, `Delete recording: ${recId}`);

      return json({ ok: true, source: result.source });
    }
  }

    return json({ error: 'Not found' }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Teacher operation failed';
    console.error(`[teacher] ${method} ${url.pathname} failed:`, message);
    return json({ error: message }, 500);
  }
}

export const config = { path: ['/api/teacher', '/api/teacher/*'] };
