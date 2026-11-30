import crypto from 'node:crypto';
import type { ResourceFileType } from '../../src/types/portal';

// Netlify Functions v2 / AWS Lambda synchronous payload cap is 6 MB;
// base64 adds ~33% overhead, so 4 MB raw binary (~5.3 MB JSON) is the safe ceiling.
export const MAX_STUDY_MATERIAL_BYTES = 4 * 1024 * 1024;

export interface ValidatedDocumentFile {
  valid: boolean;
  fileType?: ResourceFileType;
  mimeType?: string;
  safeFileName?: string;
  buffer?: Buffer;
  error?: string;
}

const ALLOWED_EXTENSIONS: Record<string, { type: ResourceFileType; mimes: string[]; canonicalMime: string }> = {
  '.pdf': {
    type: 'PDF',
    mimes: ['application/pdf'],
    canonicalMime: 'application/pdf',
  },
  '.ppt': {
    type: 'PPT',
    mimes: ['application/vnd.ms-powerpoint', 'application/mspowerpoint', 'application/octet-stream'],
    canonicalMime: 'application/vnd.ms-powerpoint',
  },
  '.pptx': {
    type: 'PPTX',
    mimes: [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/octet-stream',
    ],
    canonicalMime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
};

function hasPdfMagic(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

function hasPptOleMagic(buf: Buffer): boolean {
  const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  return buf.length >= 8 && buf.subarray(0, 8).equals(ole);
}

function hasZipMagic(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
}

export function sanitizeFileName(rawName: string, ext: string): string {
  const base = String(rawName || 'document')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'document';
  return `${base}${ext}`;
}

export function validateDocumentUpload(params: {
  fileName: string;
  mimeType: string;
  fileBase64: string;
}): ValidatedDocumentFile {
  const rawName = String(params.fileName || '').trim();
  const dotIdx = rawName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? rawName.slice(dotIdx).toLowerCase() : '';
  const spec = ALLOWED_EXTENSIONS[ext];

  if (!spec) {
    return { valid: false, error: 'Unsupported file extension. Only PDF, PPT, and PPTX files are allowed.' };
  }

  const normalizedMime = String(params.mimeType || '').toLowerCase().trim();
  if (normalizedMime && !spec.mimes.includes(normalizedMime)) {
    return { valid: false, error: `Invalid MIME type (${normalizedMime}) for ${spec.type} file.` };
  }

  const base64Clean = String(params.fileBase64 || '').replace(/^data:[^;]+;base64,/i, '').trim();
  if (!base64Clean) {
    return { valid: false, error: 'File content is empty.' };
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Clean, 'base64');
  } catch {
    return { valid: false, error: 'Invalid base64 file encoding.' };
  }

  if (buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }

  if (buffer.length > MAX_STUDY_MATERIAL_BYTES) {
    return {
      valid: false,
      error: `File size (${(buffer.length / (1024 * 1024)).toFixed(2)} MB) exceeds the 4 MB upload limit.`,
    };
  }

  // Verify actual binary magic bytes
  if (spec.type === 'PDF' && !hasPdfMagic(buffer)) {
    return { valid: false, error: 'File signature does not match a valid PDF document.' };
  }
  if (spec.type === 'PPT' && !hasPptOleMagic(buffer)) {
    return { valid: false, error: 'File signature does not match a valid PowerPoint (.ppt) document.' };
  }
  if (spec.type === 'PPTX' && !hasZipMagic(buffer)) {
    return { valid: false, error: 'File signature does not match a valid PowerPoint (.pptx) document.' };
  }

  return {
    valid: true,
    fileType: spec.type,
    mimeType: spec.canonicalMime,
    safeFileName: sanitizeFileName(rawName, ext),
    buffer,
  };
}

export function generateArchiveIdentifier(params: {
  subject: string;
  unit: string;
  title: string;
  academicYear?: string;
  existingIdentifiers: Set<string>;
}): string {
  const slug = [params.subject, params.unit, params.title]
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  const yearPart = (params.academicYear || String(new Date().getFullYear()))
    .replace(/[^0-9]/g, '')
    .slice(0, 4) || String(new Date().getFullYear());

  const rand = crypto.randomBytes(3).toString('hex');
  let candidate = `cmr-aiml-${slug || 'notes'}-${yearPart}-${rand}`.replace(/--+/g, '-');
  while (params.existingIdentifiers.has(candidate)) {
    candidate = `cmr-aiml-${slug || 'notes'}-${yearPart}-${crypto.randomBytes(3).toString('hex')}`;
  }
  return candidate;
}
