import type { Context } from '@netlify/functions';
import { getSessionFromRequest, signRecoveryToken, verifyRecoveryToken } from './_lib/crypto';
import { readRepoJson, updateRepoJson } from './_lib/github';
import type { FacultyMember, ClassRecording, StudyMaterial, ResourceFileType } from '../../src/types/portal';
import { validateArchiveUrl } from './_lib/archive';
import { validateDocumentUpload, generateArchiveIdentifier } from './_lib/fileValidation';
import {
  uploadDocumentToInternetArchive,
  isInternetArchiveUploadConfigured,
  verifyInternetArchiveItemAvailability,
} from './_lib/iaUpload';
import crypto from 'node:crypto';

const inFlightResourceUploads = new Set<string>();
const UPLOAD_OVERALL_BUDGET_MS = 8500;
const GITHUB_WRITE_RESERVE_MS = 2200;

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
        iaConfigured: isInternetArchiveUploadConfigured(),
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

      // POST /api/teacher/resources/recover — verify cryptographic recoveryToken & IA item, then save metadata without repeating S3 PUT
      if (method === 'POST' && resourceId === 'recover') {
        let body: Partial<StudyMaterial> & { fileMd5?: string; recoveryToken?: string };
        try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

        if (!body.title?.trim() || !body.subject?.trim() || !body.archiveIdentifier || !body.archiveUrl || !body.downloadUrl) {
          return json({ error: 'Missing required recovery metadata.' }, 400);
        }
        if (!String(body.archiveUrl).startsWith('https://archive.org/details/') || !String(body.downloadUrl).startsWith('https://archive.org/download/')) {
          return json({ error: 'Only trusted archive.org URLs are permitted.' }, 400);
        }

        const identifier = sanitize(body.archiveIdentifier, 150);
        const expectedFileName = sanitize(body.fileName, 200) || String(body.downloadUrl).split('/').pop() || 'document.pdf';

        const tokenPayload = verifyRecoveryToken(body.recoveryToken);
        if (
          !tokenPayload ||
          tokenPayload.teacherUserId !== session.id ||
          tokenPayload.facultyId !== session.facultyId ||
          tokenPayload.archiveIdentifier !== identifier ||
          tokenPayload.fileName.toLowerCase() !== expectedFileName.toLowerCase()
        ) {
          return json(
            {
              error:
                'Invalid, expired, or unauthorized recovery token. Recovery is strictly bound to the authenticated teacher who initiated the upload.',
            },
            403
          );
        }

        const now = new Date().toISOString();
        const requestedStatus = body.status === 'draft' ? 'draft' : 'published';
        const fileType: ResourceFileType = body.fileType === 'PPT' || body.fileType === 'PPTX' ? body.fileType : 'PDF';
        const verification = await verifyInternetArchiveItemAvailability({
          identifier,
          expectedFileName: tokenPayload.fileName,
          expectedSizeBytes: tokenPayload.fileSizeBytes || undefined,
          expectedMd5: tokenPayload.fileMd5,
          timeoutMs: 4500,
        });
        if (verification.isDark) {
          return json({ error: verification.reason || 'Internet Archive item is unavailable.' }, 422);
        }
        if (!verification.fileExists) {
          return json(
            {
              success: false,
              status: 'pending',
              stage: 'archive_processing',
              fileExists: false,
              pendingProcessing: true,
              message:
                'Internet Archive is still processing your document. We are checking automatically.',
            },
            202
          );
        }

        if (verification.creator) {
          const iaCreator = verification.creator.trim().toLowerCase();
          const teacherName = (session.name || '').trim().toLowerCase();
          const teacherUser = (session.username || '').trim().toLowerCase();
          if (iaCreator && iaCreator !== teacherName && iaCreator !== teacherUser) {
            return json({ error: 'Not authorized to recover another teacher\'s Internet Archive upload.' }, 403);
          }
        }

        const status = requestedStatus === 'published' && !verification.available ? 'draft' : requestedStatus;
        const resolvedDownloadUrl = verification.downloadUrl || String(body.downloadUrl);

        let recoveredItem: StudyMaterial | undefined;
        let duplicateResource: StudyMaterial | undefined;
        const result = await updateRepoJson<StudyMaterial[]>('resources.json', current => {
          const existingDup = current.find(r => r.archiveIdentifier === identifier);
          if (existingDup) {
            duplicateResource = existingDup;
            return current;
          }
          const item: StudyMaterial = {
            id: `resource-${crypto.randomUUID()}`,
            facultyId: session.facultyId!,
            teacherUserId: session.id,
            title: sanitize(body.title, 300),
            subject: sanitize(body.subject, 200),
            unit: sanitize(body.unit, 100),
            topic: sanitize(body.topic, 300),
            description: sanitize(body.description, 1000),
            fileType,
            fileName: verification.resolvedFileName || tokenPayload.fileName,
            fileSizeBytes: tokenPayload.fileSizeBytes || 0,
            archiveIdentifier: identifier,
            archiveUrl: String(body.archiveUrl),
            downloadUrl: resolvedDownloadUrl,
            status,
            academicYear: sanitize(body.academicYear, 50),
            createdAt: now,
            updatedAt: now,
          };
          recoveredItem = item;
          return [...current, item];
        }, `Recover study material metadata: ${body.title}`);

        if (duplicateResource) {
          return json(
            {
              error: 'A study material with this Internet Archive identifier already exists.',
              duplicateResource,
            },
            409
          );
        }

        return json({
          ok: true,
          success: true,
          status: 'saved',
          source: result.source,
          resource: recoveredItem,
          fileExists: true,
          verifiedAvailable: verification.available,
          processingPending: requestedStatus === 'published' && status === 'draft',
          message:
            status === 'draft'
              ? 'Your study material is ready! It has been saved as a draft.'
              : 'Your study material has been verified and published.',
        });
      }

      // POST /api/teacher/resources — validate file, upload to Internet Archive, persist to GitHub
      if (method === 'POST' && !resourceId) {
        let body: {
          title?: string;
          subject?: string;
          unit?: string;
          topic?: string;
          description?: string;
          academicYear?: string;
          status?: 'published' | 'draft';
          fileName?: string;
          mimeType?: string;
          fileBase64?: string;
        };
        try { body = await req.json(); } catch { return json({ error: 'Invalid upload payload' }, 400); }

        if (!body.title?.trim() || !body.subject?.trim()) {
          return json({ error: 'Document title and subject are required.' }, 400);
        }

        const validatedFile = validateDocumentUpload({
          fileName: body.fileName ?? '',
          mimeType: body.mimeType ?? '',
          fileBase64: body.fileBase64 ?? '',
        });
        if (!validatedFile.valid || !validatedFile.buffer || !validatedFile.fileType || !validatedFile.safeFileName || !validatedFile.mimeType) {
          return json({ error: validatedFile.error ?? 'Invalid document file.' }, 400);
        }

        if (!isInternetArchiveUploadConfigured()) {
          return json(
            {
              error:
                'Internet Archive S3 upload credentials are not configured on the server. Set ARCHIVE_S3_ACCESS_KEY and ARCHIVE_S3_SECRET_KEY in Netlify environment variables.',
              code: 'IA_NOT_CONFIGURED',
            },
            503
          );
        }

        const requestId = crypto.randomUUID().slice(0, 8);
        const reqStartMs = Date.now();
        const deadlineMs = reqStartMs + UPLOAD_OVERALL_BUDGET_MS;

        let initialResourcesRead: { data: StudyMaterial[]; sha?: string; source: 'github' | 'local' } | undefined;
        try {
          initialResourcesRead = await readRepoJson<StudyMaterial[]>('resources.json', { timeoutMs: 1800 });
          console.info(
            `[teacher][upload][${requestId}] stage=github_read status=ok durationMs=${Date.now() - reqStartMs} count=${initialResourcesRead.data.length}`
          );
        } catch (readErr) {
          console.warn(
            `[teacher][upload][${requestId}] stage=github_read status=error durationMs=${Date.now() - reqStartMs} msg=${readErr instanceof Error ? readErr.message.slice(0, 120) : 'unknown'}`
          );
          initialResourcesRead = undefined;
        }
        const existingResourcesList = initialResourcesRead?.data ?? [];

        const normalizedTitle = sanitize(body.title, 300).toLowerCase();
        const normalizedSubject = sanitize(body.subject, 200).toLowerCase();
        const duplicate = existingResourcesList.find(
          r =>
            r.facultyId === session.facultyId &&
            r.title.trim().toLowerCase() === normalizedTitle &&
            r.subject.trim().toLowerCase() === normalizedSubject &&
            r.fileName.toLowerCase() === validatedFile.safeFileName!.toLowerCase() &&
            r.fileSizeBytes === validatedFile.buffer!.length
        );
        if (duplicate) {
          return json(
            {
              error:
                'This study material has already been uploaded. Please check your Study Materials list to verify and publish it instead of uploading a duplicate.',
              duplicateResource: duplicate,
            },
            409
          );
        }

        const uploadLockKey = `${session.facultyId}:${normalizedTitle}:${normalizedSubject}:${validatedFile.safeFileName.toLowerCase()}:${validatedFile.buffer.length}`;
        if (inFlightResourceUploads.has(uploadLockKey)) {
          return json(
            {
              error:
                'An upload for this exact study material is already in progress. Please wait for it to finish before submitting again.',
            },
            409
          );
        }

        const remainingBeforeS3 = deadlineMs - Date.now() - GITHUB_WRITE_RESERVE_MS;
        if (remainingBeforeS3 < 1500) {
          return json(
            {
              error: 'GitHub metadata lookup took too long, leaving insufficient time for upload. Please retry.',
            },
            504
          );
        }

        inFlightResourceUploads.add(uploadLockKey);
        try {
          const existingIdentifiers = new Set(existingResourcesList.map(r => r.archiveIdentifier));

          const identifier = generateArchiveIdentifier({
            subject: body.subject,
            unit: body.unit ?? '',
            title: body.title,
            academicYear: body.academicYear,
            existingIdentifiers,
          });

          const fileMd5 = crypto.createHash('md5').update(validatedFile.buffer).digest('hex');
          const normalizedSafeName = validatedFile.safeFileName.toLowerCase();
          const recoveryToken = signRecoveryToken({
            teacherUserId: session.id,
            facultyId: session.facultyId!,
            archiveIdentifier: identifier,
            fileName: normalizedSafeName,
            fileSizeBytes: validatedFile.buffer.length,
            fileMd5,
          });
          let iaResult;
          const iaStartMs = Date.now();
          try {
            const s3TimeoutMs = Math.min(4800, remainingBeforeS3);
            console.info(
              `[teacher][upload][${requestId}] stage=ia_upload_start identifier=${identifier} fileType=${validatedFile.fileType} sizeBytes=${validatedFile.buffer.length} s3TimeoutMs=${s3TimeoutMs}`
            );
            iaResult = await uploadDocumentToInternetArchive({
              identifier,
              fileName: validatedFile.safeFileName,
              mimeType: validatedFile.mimeType,
              buffer: validatedFile.buffer,
              title: sanitize(body.title, 300),
              creator: session.name || session.username,
              subject: sanitize(body.subject, 200),
              description: sanitize(body.description || body.topic || body.title, 1000),
              s3TimeoutMs,
              verifyBudgetMs: remainingBeforeS3,
            });
            console.info(
              `[teacher][upload][${requestId}] stage=ia_upload_done identifier=${identifier} verified=${iaResult.verifiedAvailable} pending=${iaResult.pendingProcessing} durationMs=${Date.now() - iaStartMs}`
            );
          } catch (uploadErr) {
            const msg = uploadErr instanceof Error ? uploadErr.message : 'Internet Archive upload failed';
            const isTimeout = /timed out/i.test(msg);
            const status = isTimeout ? 504 : 502;
            console.error(
              `[teacher][upload][${requestId}] stage=ia_upload_error status=${status} identifier=${identifier} durationMs=${Date.now() - iaStartMs} msg=${msg.slice(0, 160)}`
            );
            return json(
              {
                error: msg,
                requestId,
                ...(isTimeout
                  ? {
                      s3Timeout: true,
                      recovery: {
                        archiveIdentifier: identifier,
                        archiveUrl: `https://archive.org/details/${identifier}`,
                        downloadUrl: `https://archive.org/download/${identifier}/${normalizedSafeName}`,
                        fileName: normalizedSafeName,
                        fileType: validatedFile.fileType,
                        fileSizeBytes: validatedFile.buffer.length,
                        fileMd5,
                        recoveryToken,
                        s3Timeout: true,
                      },
                    }
                  : {}),
              },
              status
            );
          }

          const now = new Date().toISOString();
          const requestedStatus = body.status === 'draft' ? 'draft' : 'published';
          const processingPending = requestedStatus === 'published' && !iaResult.verifiedAvailable;
          const status = processingPending ? 'draft' : requestedStatus;
          const newItem: StudyMaterial = {
            id: `resource-${crypto.randomUUID()}`,
            facultyId: session.facultyId!,
            teacherUserId: session.id,
            title: sanitize(body.title, 300),
            subject: sanitize(body.subject, 200),
            unit: sanitize(body.unit, 100),
            topic: sanitize(body.topic, 300),
            description: sanitize(body.description, 1000),
            fileType: validatedFile.fileType,
            fileName: validatedFile.safeFileName,
            fileSizeBytes: validatedFile.buffer.length,
            archiveIdentifier: iaResult.archiveIdentifier,
            archiveUrl: iaResult.archiveUrl,
            downloadUrl: iaResult.downloadUrl,
            status,
            academicYear: sanitize(body.academicYear, 50),
            createdAt: now,
            updatedAt: now,
          };

          const githubRemainingMs = Math.max(1200, deadlineMs - Date.now());
          const ghWriteStartMs = Date.now();
          try {
            const result = await updateRepoJson<StudyMaterial[]>(
              'resources.json',
              current => [...current, newItem],
              `Upload study material: ${newItem.title}`,
              {
                timeoutMs: githubRemainingMs,
                maxAttempts: githubRemainingMs > 3000 ? 2 : 1,
                initialRead: initialResourcesRead,
              }
            );
            console.info(
              `[teacher][upload][${requestId}] stage=github_write status=ok source=${result.source} durationMs=${Date.now() - ghWriteStartMs} totalMs=${Date.now() - reqStartMs}`
            );
            return json({
              ok: true,
              requestId,
              resource: newItem,
              source: result.source,
              processingPending,
              message: processingPending ? iaResult.verificationMessage : undefined,
            });
          } catch (ghErr) {
            // Safe recovery: IA upload succeeded, GitHub metadata save failed
            const msg = ghErr instanceof Error ? ghErr.message : 'GitHub metadata save failed';
            console.error(
              `[teacher][upload][${requestId}] stage=github_write status=error durationMs=${Date.now() - ghWriteStartMs} totalMs=${Date.now() - reqStartMs} msg=${msg.slice(0, 160)}`
            );
            return json(
              {
                error: `Document uploaded to Internet Archive, but saving metadata failed: ${msg}`,
                requestId,
                recovery: {
                  archiveIdentifier: iaResult.archiveIdentifier,
                  archiveUrl: iaResult.archiveUrl,
                  downloadUrl: iaResult.downloadUrl,
                  fileName: validatedFile.safeFileName,
                  fileType: validatedFile.fileType,
                  fileSizeBytes: validatedFile.buffer.length,
                  fileMd5,
                  recoveryToken,
                },
              },
              500
            );
          }
        } finally {
          inFlightResourceUploads.delete(uploadLockKey);
        }
      }

      // PUT /api/teacher/resources/:id — edit metadata or publish/unpublish own resource
      if (method === 'PUT' && resourceId) {
        let body: Partial<StudyMaterial>;
        try { body = await req.json(); } catch { return json({ error: 'Invalid body' }, 400); }

        let verifiedDownloadUrl: string | undefined;
        if (body.status === 'published') {
          const currentResources = await readRepoJson<StudyMaterial[]>('resources.json').catch(() => ({ data: [] as StudyMaterial[] }));
          const existing = currentResources.data.find(r => r.id === resourceId);
          if (!existing) {
            return json({ error: 'Study material not found' }, 404);
          }
          if (existing.teacherUserId !== session.id || existing.facultyId !== session.facultyId) {
            return json({ error: 'Not authorized to edit this study material' }, 403);
          }
          const verification = await verifyInternetArchiveItemAvailability({
            identifier: existing.archiveIdentifier,
            expectedFileName: existing.fileName,
            expectedSizeBytes: existing.fileSizeBytes || undefined,
          });
          if (!verification.available) {
            return json(
              {
                error:
                  verification.reason ||
                  'Internet Archive is still processing this file. Please wait a few minutes and try publishing again.',
                pendingProcessing: !verification.isDark,
              },
              verification.isDark ? 422 : 409
            );
          }
          verifiedDownloadUrl = verification.downloadUrl;
        }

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

          const next = [...current];
          next[idx] = updated;
          return next;
        }, `Edit study material: ${resourceId}`);

        return json({ ok: true, source: result.source });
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
