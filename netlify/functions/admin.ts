import type { Context } from '@netlify/functions';
import { getSessionFromRequest } from './_lib/crypto';
import { readRepoJson, updateRepoJson, uploadFacultyImageToRepo } from './_lib/github';
import type { FacultyMember, ClassRecording, TeacherAccount, StudyMaterial } from '../../src/types/portal';
import { hashPassword } from './_lib/crypto';
import { generateBaseUsername, resolveUniqueUsername } from './_lib/username';
import crypto from 'node:crypto';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

function requireAdmin(req: Request): Response | null {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'admin') {
    return json({ error: 'Unauthorized' }, 401);
  }
  return null;
}

function sanitizeText(s: unknown, maxLen = 500): string {
  return String(s ?? '').trim().slice(0, maxLen);
}

export default async function handler(req: Request, _ctx: Context): Promise<Response> {
  const auth = requireAdmin(req);
  if (auth) return auth;

  const url = new URL(req.url);
  const method = req.method.toUpperCase();
  const rawSegments = url.pathname.split('/').filter(Boolean);
  const segments =
    rawSegments[0] === '.netlify' && rawSegments[1] === 'functions'
      ? ['api', ...rawSegments.slice(2)]
      : rawSegments;

  try {
    // GET /api/admin — load full admin data
    if (method === 'GET' && segments.length === 2) {
      const [faculty, recordings, resources, users] = await Promise.all([
        readRepoJson<FacultyMember[]>('faculty.json'),
        readRepoJson<ClassRecording[]>('recordings.json'),
        readRepoJson<StudyMaterial[]>('resources.json').catch(() => ({ data: [] as StudyMaterial[] })),
        readRepoJson<(TeacherAccount & { passwordHash?: string })[]>('users.json'),
      ]);
      return json({
        faculty: faculty.data,
        recordings: recordings.data,
        resources: resources.data,
        teachers: users.data.map(({ passwordHash: _, ...rest }) => rest),
      });
    }

  // --- FACULTY routes ---
  if (segments[2] === 'faculty') {
    const facultyId = segments[3];

    // POST /api/admin/faculty — add faculty
    if (method === 'POST' && !facultyId) {
      let body: Partial<FacultyMember> & { imageBase64?: string };
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }
      if (!body.name?.trim()) return json({ error: 'Name is required' }, 400);

      const result = await updateRepoJson<FacultyMember[]>('faculty.json', async current => {
        const maxOrder = current.length > 0 ? Math.max(...current.map(f => f.order ?? 0)) : 0;
        const id = `faculty-${String(current.length + 1).padStart(3, '0')}-${Date.now()}`;
        let image = '';
        if (body.imageBase64) {
          try { image = await uploadFacultyImageToRepo(id, body.imageBase64); } catch { /* skip */ }
        }
        const newFaculty: FacultyMember = {
          id,
          order: maxOrder + 1,
          name: sanitizeText(body.name, 120),
          designation: sanitizeText(body.designation, 120),
          qualification: sanitizeText(body.qualification, 200),
          department: 'CSE (Artificial Intelligence & Machine Learning)',
          jntuId: sanitizeText(body.jntuId, 50),
          subjects: Array.isArray(body.subjects) ? body.subjects.map(s => sanitizeText(s, 100)) : [],
          image,
          bio: sanitizeText(body.bio, 1000) || `${body.name} serves in the Department of CSE (AI & ML) at CMR College of Engineering & Technology.`,
          active: true,
        };
        return [...current, newFaculty];
      }, `Add faculty: ${body.name}`);

      return json({ ok: true, source: result.source });
    }

    // PUT /api/admin/faculty/:id — edit faculty
    if (method === 'PUT' && facultyId) {
      let body: Partial<FacultyMember> & { imageBase64?: string };
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

      const result = await updateRepoJson<FacultyMember[]>('faculty.json', async current => {
        const idx = current.findIndex(f => f.id === facultyId);
        if (idx === -1) throw new Error('Faculty not found');
        let image = current[idx].image;
        if (body.imageBase64) {
          try { image = await uploadFacultyImageToRepo(facultyId, body.imageBase64); } catch { /* keep existing */ }
        }
        const updated = { ...current[idx] };
        if (body.name !== undefined) updated.name = sanitizeText(body.name, 120);
        if (body.designation !== undefined) updated.designation = sanitizeText(body.designation, 120);
        if (body.qualification !== undefined) updated.qualification = sanitizeText(body.qualification, 200);
        if (body.jntuId !== undefined) updated.jntuId = sanitizeText(body.jntuId, 50);
        if (body.bio !== undefined) updated.bio = sanitizeText(body.bio, 1000);
        if (Array.isArray(body.subjects)) updated.subjects = body.subjects.map(s => sanitizeText(s, 100));
        if (body.active !== undefined) updated.active = Boolean(body.active);
        updated.image = image;
        const next = [...current];
        next[idx] = updated;
        return next;
      }, `Edit faculty: ${facultyId}`);

      return json({ ok: true, source: result.source });
    }

    // POST /api/admin/faculty/reorder — reorder faculty hierarchy
    if (method === 'POST' && facultyId === 'reorder') {
      let body: { orderedIds?: string[] };
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }
      if (!Array.isArray(body.orderedIds)) return json({ error: 'orderedIds array required' }, 400);

      const orderMap = new Map(body.orderedIds.map((id, idx) => [id, idx + 1]));
      const result = await updateRepoJson<FacultyMember[]>('faculty.json', current => {
        const next = current.map(f => ({
          ...f,
          order: orderMap.get(f.id) ?? f.order,
        }));
        next.sort((a, b) => a.order - b.order);
        return next;
      }, 'Reorder faculty hierarchy');

      return json({ ok: true, source: result.source });
    }

    // DELETE /api/admin/faculty/:id
    if (method === 'DELETE' && facultyId) {
      const deleteRecordings = url.searchParams.get('deleteRecordings') === 'true';
      const result = await updateRepoJson<FacultyMember[]>(
        'faculty.json',
        current => current.filter(f => f.id !== facultyId),
        `Delete faculty: ${facultyId}`
      );
      if (deleteRecordings) {
        await updateRepoJson<ClassRecording[]>(
          'recordings.json',
          current => current.filter(r => r.facultyId !== facultyId),
          `Delete recordings for removed faculty: ${facultyId}`
        );
      }
      return json({ ok: true, source: result.source });
    }
  }

  // --- TEACHER routes ---
  if (segments[2] === 'teachers') {
    const teacherId = segments[3];

    // POST /api/admin/teachers/bulk — bulk create teacher accounts
    if (method === 'POST' && teacherId === 'bulk') {
      let body: {
        facultyIds?: string[];
        temporaryPassword?: string;
        autoGenerateUsernames?: boolean;
        usernames?: Record<string, string>;
      };
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

      const facultyIds = Array.isArray(body.facultyIds)
        ? [...new Set(body.facultyIds.map(id => String(id).trim()).filter(Boolean))]
        : [];
      const temporaryPassword = String(body.temporaryPassword ?? '');
      const autoGenerate = body.autoGenerateUsernames !== false;

      if (facultyIds.length === 0) {
        return json({ error: 'Select at least one faculty member.' }, 400);
      }
      if (temporaryPassword.length < 8) {
        return json({ error: 'Temporary password must be at least 8 characters.' }, 400);
      }

      const { data: allFaculty } = await readRepoJson<FacultyMember[]>('faculty.json');
      const facultyMap = new Map(allFaculty.map(f => [f.id, f]));

      const created: { id: string; username: string; name: string; facultyId: string }[] = [];
      const failed: { facultyId: string; name?: string; reason: string }[] = [];

      const result = await updateRepoJson<(TeacherAccount & { passwordHash?: string })[]>(
        'users.json',
        current => {
          const existingFacultyIds = new Set(current.map(u => u.facultyId));
          const takenUsernames = new Set(current.map(u => u.username.toLowerCase()));
          const next = [...current];
          const now = new Date().toISOString();

          for (const fid of facultyIds) {
            const fac = facultyMap.get(fid);
            if (!fac) {
              failed.push({ facultyId: fid, reason: 'Faculty profile not found' });
              continue;
            }
            if (existingFacultyIds.has(fid)) {
              failed.push({ facultyId: fid, name: fac.name, reason: 'Account already exists for this faculty profile' });
              continue;
            }

            let username = '';
            if (autoGenerate) {
              const base = generateBaseUsername(fac.name);
              username = resolveUniqueUsername(base, takenUsernames);
            } else {
              const rawCustom = String(body.usernames?.[fid] ?? '').trim().toLowerCase();
              const cleanCustom = rawCustom.replace(/[^a-z0-9._-]/g, '');
              if (!cleanCustom || cleanCustom.length < 3) {
                failed.push({ facultyId: fid, name: fac.name, reason: 'Invalid username (min 3 characters)' });
                continue;
              }
              if (takenUsernames.has(cleanCustom)) {
                failed.push({ facultyId: fid, name: fac.name, reason: `Username "${cleanCustom}" is already taken` });
                continue;
              }
              takenUsernames.add(cleanCustom);
              username = cleanCustom;
            }

            const id = `teacher-${crypto.randomUUID()}`;
            const account: TeacherAccount & { passwordHash: string } = {
              id,
              username,
              name: fac.name,
              email: '',
              facultyId: fid,
              active: true,
              mustChangePassword: true,
              createdAt: now,
              updatedAt: now,
              passwordHash: hashPassword(temporaryPassword),
            };
            next.push(account);
            existingFacultyIds.add(fid);
            created.push({ id, username, name: fac.name, facultyId: fid });
          }

          return next;
        },
        `Bulk create ${facultyIds.length} teacher account(s)`
      );

      return json({ ok: true, created, failed, source: result.source });
    }

    // POST /api/admin/teachers — create
    if (method === 'POST' && !teacherId) {
      let body: { username: string; name: string; email: string; facultyId: string; password: string };
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }
      if (!body.username?.trim() || !body.facultyId || !body.password || body.password.length < 8) {
        return json({ error: 'username, facultyId and password (min 8 chars) are required' }, 400);
      }

      const result = await updateRepoJson<(TeacherAccount & { passwordHash?: string })[]>('users.json', current => {
        if (current.some(u => u.username === body.username.trim())) {
          throw new Error('Username already exists');
        }
        const account: TeacherAccount & { passwordHash: string } = {
          id: `teacher-${crypto.randomUUID()}`,
          username: body.username.trim(),
          name: sanitizeText(body.name, 120) || body.username.trim(),
          email: sanitizeText(body.email, 200),
          facultyId: body.facultyId,
          active: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          passwordHash: hashPassword(body.password),
        };
        return [...current, account];
      }, `Create teacher: ${body.username}`);

      return json({ ok: true, source: result.source });
    }

    // PUT /api/admin/teachers/:id — update
    if (method === 'PUT' && teacherId) {
      let body: Partial<{ username: string; name: string; email: string; facultyId: string; password: string; active: boolean }>;
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

      const result = await updateRepoJson<(TeacherAccount & { passwordHash?: string })[]>('users.json', current => {
        const idx = current.findIndex(u => u.id === teacherId);
        if (idx === -1) throw new Error('Teacher not found');
        const updated = { ...current[idx], updatedAt: new Date().toISOString() };
        if (body.name !== undefined) updated.name = sanitizeText(body.name, 120);
        if (body.email !== undefined) updated.email = sanitizeText(body.email, 200);
        if (body.facultyId !== undefined) updated.facultyId = body.facultyId;
        if (body.active !== undefined) updated.active = Boolean(body.active);
        if (body.password && body.password.length >= 8) updated.passwordHash = hashPassword(body.password);
        const next = [...current];
        next[idx] = updated;
        return next;
      }, `Update teacher: ${teacherId}`);

      return json({ ok: true, source: result.source });
    }
  }

  // --- RECORDINGS routes ---
  if (segments[2] === 'recordings') {
    const recId = segments[3];

    // DELETE /api/admin/recordings/:id
    if (method === 'DELETE' && recId) {
      const result = await updateRepoJson<ClassRecording[]>(
        'recordings.json',
        current => current.filter(r => r.id !== recId),
        `Admin delete recording: ${recId}`
      );
      return json({ ok: true, source: result.source });
    }
  }

  // --- STUDY MATERIALS (RESOURCES) routes ---
  if (segments[2] === 'resources') {
    const resId = segments[3];

    if (method === 'PUT' && resId) {
      let body: Partial<StudyMaterial>;
      try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

      const result = await updateRepoJson<StudyMaterial[]>('resources.json', current => {
        const idx = current.findIndex(r => r.id === resId);
        if (idx === -1) throw new Error('Study material not found');
        const updated = { ...current[idx], updatedAt: new Date().toISOString() };
        if (body.title !== undefined && body.title.trim()) updated.title = sanitizeText(body.title, 300);
        if (body.subject !== undefined && body.subject.trim()) updated.subject = sanitizeText(body.subject, 200);
        if (body.unit !== undefined) updated.unit = sanitizeText(body.unit, 100);
        if (body.topic !== undefined) updated.topic = sanitizeText(body.topic, 300);
        if (body.description !== undefined) updated.description = sanitizeText(body.description, 1000);
        if (body.academicYear !== undefined) updated.academicYear = sanitizeText(body.academicYear, 50);
        if (body.status === 'published' || body.status === 'draft') updated.status = body.status;
        const next = [...current];
        next[idx] = updated;
        return next;
      }, `Admin update study material: ${resId}`);

      return json({ ok: true, source: result.source });
    }

    if (method === 'DELETE' && resId) {
      const result = await updateRepoJson<StudyMaterial[]>(
        'resources.json',
        current => current.filter(r => r.id !== resId),
        `Admin delete study material: ${resId}`
      );
      return json({ ok: true, source: result.source });
    }
  }

    return json({ error: 'Not found' }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Admin operation failed';
    console.error(`[admin] ${method} ${url.pathname} failed:`, message);
    return json({ error: message }, 500);
  }
}

export const config = { path: ['/api/admin', '/api/admin/*'] };
