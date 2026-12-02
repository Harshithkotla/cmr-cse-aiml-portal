import type { Context } from '@netlify/functions';
import { getSessionFromRequest } from './_lib/crypto';
import { readRepoJson, updateRepoJson } from './_lib/github';
import type { FacultyMember, ClassRecording, StudyMaterial } from '../../src/types/portal';
import { validateArchiveUrl } from './_lib/archive';
import { validateAndInspectInternetArchiveDocument } from './_lib/iaResourceValidation';
import crypto from 'node:crypto';

const inFlightResourceSubmissions = new Set<string>();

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
      const [faculty, recordings, resources] = await Promise.all([
        readRepoJson<FacultyMember[]>('faculty.json'),
        readRepoJson<ClassRecording[]>('recordings.json'),
        readRepoJson<StudyMaterial[]>('resources.json').catch(() => ({ data: [] as StudyMaterial[] })),
      ]);
      const myFaculty = faculty.data.find(f => f.id === session.facultyId);
      if (!myFaculty) return json({ error: 'Faculty profile not linked' }, 404);
      const myRecordings = recordings.data.filter(r => r.facultyId === session.facultyId && r.teacherUserId === session.id);
      const myResources = resources.data.filter(r => r.facultyId === session.facultyId && r.teacherUserId === session.id);
      return json({
        faculty: myFaculty,
        recordings: myRecordings,
        resources: myResources,
      });
    }

    // --- RECORDINGS routes ---
    if (segments[2] === 'recordings') {
      const recId = segments[3];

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

      if (method === 'PUT' && recId) {
        let body: Partial<ClassRecording>;
        try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

        const result = await updateRepoJson<ClassRecording[]>('recordings.json', current => {
          const idx = current.findIndex(r => r.id === recId);
          if (idx === -1) throw new Error('Recording not found');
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

    // --- STUDY MATERIALS (RESOURCES) routes ---
    if (segments[2] === 'resources') {
      const resourceId = segments[3];

      // POST /api/teacher/resources — validate IA item URL, verify document file, and save as draft
      if (method === 'POST' && !resourceId) {
        let body: {
          title?: string;
          subject?: string;
          unit?: string;
          topic?: string;
          description?: string;
          academicYear?: string;
          archiveUrl?: string;
          selectedFileName?: string;
        };
        try { body = await req.json(); } catch { return json({ error: 'Invalid submission payload' }, 400); }

        if (!body.title?.trim() || !body.subject?.trim()) {
          return json({ error: 'Document title and subject are required.' }, 400);
        }
        if (!body.archiveUrl?.trim()) {
          return json({ error: 'Internet Archive item URL is required.' }, 400);
        }

        const validation = await validateAndInspectInternetArchiveDocument({
          archiveUrl: body.archiveUrl,
          selectedFileName: body.selectedFileName,
        });

        if (!validation.ok || !validation.identifier || !validation.archiveUrl || !validation.downloadUrl || !validation.fileName || !validation.fileType) {
          return json(
            {
              error: validation.error ?? 'Unable to verify Internet Archive document.',
              requiresFileSelection: validation.requiresFileSelection,
              availableFiles: validation.availableFiles,
              pending: validation.pending,
            },
            validation.status
          );
        }

        const lockKey = `${session.facultyId}:${validation.identifier}:${validation.fileName.toLowerCase()}`;
        if (inFlightResourceSubmissions.has(lockKey)) {
          return json(
            { error: 'This study material is already being verified and saved. Please wait.' },
            409
          );
        }

        inFlightResourceSubmissions.add(lockKey);
        try {
          const [facultyRead, resourcesRead] = await Promise.all([
            readRepoJson<FacultyMember[]>('faculty.json', { timeoutMs: 3000 }).catch(() => ({ data: [] as FacultyMember[] })),
            readRepoJson<StudyMaterial[]>('resources.json', { timeoutMs: 3000 }).catch(() => undefined),
          ]);

          const existingList = resourcesRead?.data ?? [];
          const duplicate = existingList.find(
            r =>
              r.archiveIdentifier === validation.identifier &&
              r.fileName.toLowerCase() === validation.fileName!.toLowerCase()
          );

          if (duplicate) {
            if (duplicate.teacherUserId === session.id && duplicate.facultyId === session.facultyId) {
              return json(
                {
                  error: 'This study material has already been added to your portal.',
                  duplicateResource: duplicate,
                },
                409
              );
            }
            return json(
              { error: 'This Internet Archive document has already been submitted in the portal.' },
              409
            );
          }

          const myFaculty = facultyRead.data.find(f => f.id === session.facultyId);
          const now = new Date().toISOString();
          const newItem: StudyMaterial = {
            id: `resource-${crypto.randomUUID()}`,
            facultyId: session.facultyId!,
            teacherUserId: session.id,
            facultyName: myFaculty?.name || session.name || session.username,
            department: myFaculty?.department,
            title: sanitize(body.title, 300),
            subject: sanitize(body.subject, 200),
            unit: sanitize(body.unit, 100),
            topic: sanitize(body.topic, 300),
            description: sanitize(body.description, 1000),
            fileType: validation.fileType,
            fileName: validation.fileName,
            fileSizeBytes: validation.fileSizeBytes ?? 0,
            archiveIdentifier: validation.identifier,
            archiveUrl: validation.archiveUrl,
            downloadUrl: validation.downloadUrl,
            ...(validation.previewUrl ? { previewUrl: validation.previewUrl } : {}),
            status: 'draft',
            academicYear: sanitize(body.academicYear, 50) || '2026-2027',
            createdAt: now,
            updatedAt: now,
          };

          const result = await updateRepoJson<StudyMaterial[]>(
            'resources.json',
            current => {
              if (
                current.some(
                  r =>
                    r.archiveIdentifier === validation.identifier &&
                    r.fileName.toLowerCase() === validation.fileName!.toLowerCase()
                )
              ) {
                throw new Error('Duplicate study material submission.');
              }
              return [...current, newItem];
            },
            `Add study material from Internet Archive: ${newItem.title}`,
            { initialRead: resourcesRead }
          );

          return json({ ok: true, resource: newItem, source: result.source });
        } finally {
          inFlightResourceSubmissions.delete(lockKey);
        }
      }

      // PUT /api/teacher/resources/:id — edit metadata or publish/unpublish own resource
      if (method === 'PUT' && resourceId) {
        let body: Partial<StudyMaterial>;
        try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

        let verifiedDownloadUrl: string | undefined;
        let verifiedPreviewUrl: string | undefined;
        if (body.status === 'published') {
          const currentResources = await readRepoJson<StudyMaterial[]>('resources.json').catch(() => ({ data: [] as StudyMaterial[] }));
          const existing = currentResources.data.find(r => r.id === resourceId);
          if (!existing) {
            return json({ error: 'Study material not found' }, 404);
          }
          if (existing.teacherUserId !== session.id || existing.facultyId !== session.facultyId) {
            return json({ error: 'Not authorized to edit this study material' }, 403);
          }
          const verification = await validateAndInspectInternetArchiveDocument({
            archiveUrl: existing.archiveUrl,
            selectedFileName: existing.fileName,
          });
          if (!verification.ok || !verification.downloadUrl) {
            return json(
              {
                error:
                  verification.error ||
                  'Your Internet Archive item is still processing. Please wait a few minutes and try verification again.',
                pending: verification.pending,
              },
              verification.status === 202 ? 409 : verification.status
            );
          }
          verifiedDownloadUrl = verification.downloadUrl;
          verifiedPreviewUrl = verification.previewUrl;
        }

        let updatedResource: StudyMaterial | undefined;
        const result = await updateRepoJson<StudyMaterial[]>('resources.json', current => {
          const idx = current.findIndex(r => r.id === resourceId);
          if (idx === -1) throw new Error('Study material not found');
          if (current[idx].teacherUserId !== session.id || current[idx].facultyId !== session.facultyId) {
            throw new Error('Not authorized to edit this study material');
          }

          const updated = { ...current[idx], updatedAt: new Date().toISOString() };
          if (body.title !== undefined && body.title.trim()) updated.title = sanitize(body.title, 300);
          if (body.subject !== undefined && body.subject.trim()) updated.subject = sanitize(body.subject, 200);
          if (body.unit !== undefined) updated.unit = sanitize(body.unit, 100);
          if (body.topic !== undefined) updated.topic = sanitize(body.topic, 300);
          if (body.description !== undefined) updated.description = sanitize(body.description, 1000);
          if (body.academicYear !== undefined) updated.academicYear = sanitize(body.academicYear, 50);
          if (body.status === 'published' || body.status === 'draft') updated.status = body.status;
          if (verifiedDownloadUrl) updated.downloadUrl = verifiedDownloadUrl;
          if (verifiedPreviewUrl) updated.previewUrl = verifiedPreviewUrl;

          updatedResource = updated;
          const next = [...current];
          next[idx] = updated;
          return next;
        }, `Edit study material: ${resourceId}`);

        return json({ ok: true, resource: updatedResource, source: result.source });
      }

      // DELETE /api/teacher/resources/:id — delete own resource
      if (method === 'DELETE' && resourceId) {
        const result = await updateRepoJson<StudyMaterial[]>('resources.json', current => {
          const item = current.find(r => r.id === resourceId);
          if (!item) throw new Error('Study material not found');
          if (item.teacherUserId !== session.id || item.facultyId !== session.facultyId) {
            throw new Error('Not authorized to delete this study material');
          }
          return current.filter(r => r.id !== resourceId);
        }, `Delete study material: ${resourceId}`);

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
