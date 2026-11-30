import type { ResourceFileType, StudyMaterial } from '../types/portal';
import type { ParsedApiResponse } from './apiResponse';

export type UploadStageKey =
  | 'preparing'
  | 'uploading'
  | 'received'
  | 'processing'
  | 'verifying'
  | 'saving'
  | 'saved';

export interface UploadStageInfo {
  key: UploadStageKey;
  label: string;
  description: string;
}

export const UPLOAD_STAGES: UploadStageInfo[] = [
  { key: 'preparing', label: 'Preparing document', description: 'Validating document format, size, and metadata.' },
  { key: 'uploading', label: 'Uploading to Internet Archive', description: 'Uploading your document to Internet Archive. Please wait.' },
  { key: 'received', label: 'File received by Internet Archive', description: 'Your file has reached Internet Archive successfully.' },
  { key: 'processing', label: 'Waiting for Internet Archive indexing', description: 'Internet Archive is indexing your document. This may take a little longer.' },
  { key: 'verifying', label: 'Verifying document availability and integrity', description: 'Checking document availability and file integrity.' },
  { key: 'saving', label: 'Saving metadata to the CMR portal', description: 'Your document is verified. Saving it to your faculty portal.' },
  { key: 'saved', label: 'Successfully saved', description: 'Your study material is ready! It has been saved as a draft.' },
];

export interface RecoveryPayload {
  archiveIdentifier: string;
  archiveUrl: string;
  downloadUrl: string;
  fileName: string;
  fileType: ResourceFileType;
  fileSizeBytes: number;
  fileMd5?: string;
  recoveryToken?: string;
  s3Timeout?: boolean;
}

export interface PersistedUploadRecovery {
  title: string;
  subject: string;
  unit: string;
  topic: string;
  description: string;
  academicYear: string;
  targetStatus: 'published' | 'draft';
  startedAt: number;
  recovery: RecoveryPayload;
}

export const RECOVERY_STORAGE_KEY = 'cmr_ia_recovery_v1';
export const MAX_AUTO_POLL_DURATION_MS = 5 * 60 * 1000;

/**
 * Polling backoff schedule: 5s -> 8s -> 12s -> 15s (max interval).
 */
export function getNextPollDelayMs(attemptIndex: number): number {
  if (attemptIndex <= 0) return 5000;
  if (attemptIndex === 1) return 8000;
  if (attemptIndex === 2) return 12000;
  return 15000;
}

export function formatElapsedTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function loadPersistedRecovery(): PersistedUploadRecovery | null {
  try {
    const raw = sessionStorage.getItem(RECOVERY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedUploadRecovery;
    if (!parsed?.recovery?.archiveIdentifier || !parsed?.recovery?.recoveryToken) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePersistedRecovery(data: PersistedUploadRecovery): void {
  try {
    sessionStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota/availability errors
  }
}

export function clearPersistedRecovery(): void {
  try {
    sessionStorage.removeItem(RECOVERY_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface RecoverEndpointResponse {
  ok?: boolean;
  success?: boolean;
  status?: 'saved' | 'pending' | 'failed';
  stage?: string;
  resource?: StudyMaterial;
  duplicateResource?: StudyMaterial;
  processingPending?: boolean;
  verifiedAvailable?: boolean;
  message?: string;
  error?: string;
}

export type RecoveryOutcome =
  | { kind: 'saved'; resource?: StudyMaterial; processingPending: boolean; message: string }
  | { kind: 'already_saved'; resource?: StudyMaterial; message: string }
  | { kind: 'pending'; message: string }
  | { kind: 'fatal_error'; message: string }
  | { kind: 'retryable_error'; message: string };

export function classifyRecoveryResponse(parsed: ParsedApiResponse<RecoverEndpointResponse>): RecoveryOutcome {
  const data = parsed.data;

  if (parsed.ok && (parsed.status === 200 || data?.status === 'saved' || data?.success === true)) {
    const isPublished = data?.resource?.status === 'published' && !data?.processingPending;
    return {
      kind: 'saved',
      resource: data?.resource,
      processingPending: Boolean(data?.processingPending),
      message: isPublished
        ? 'Your study material has been verified and published.'
        : 'Your study material is ready! It has been saved as a draft.',
    };
  }

  if (parsed.status === 202 || data?.status === 'pending') {
    return {
      kind: 'pending',
      message: data?.message || 'Internet Archive is indexing your document. This may take a little longer.',
    };
  }

  if (parsed.status === 409) {
    return {
      kind: 'already_saved',
      resource: data?.duplicateResource,
      message: 'This study material is already saved in your faculty portal.',
    };
  }

  // Non-retryable authorization / validation / darkened item errors
  if (parsed.status === 400 || parsed.status === 401 || parsed.status === 403 || parsed.status === 422) {
    return {
      kind: 'fatal_error',
      message: parsed.errorMessage || data?.error || 'Recovery authorization failed or expired.',
    };
  }

  return {
    kind: 'retryable_error',
    message: parsed.errorMessage || data?.error || 'Temporary error checking Internet Archive. Retrying automatically.',
  };
}
