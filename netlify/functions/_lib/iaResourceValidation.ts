import type { ResourceFileType } from '../../types/portal';

const ALLOWED_IA_HOSTS = new Set(['archive.org', 'www.archive.org']);
const IDENTIFIER_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,120}$/;

const SUPPORTED_EXTENSIONS: Record<string, ResourceFileType> = {
  '.pdf': 'PDF',
  '.ppt': 'PPT',
  '.pptx': 'PPTX',
};

export interface ParsedIAItemUrl {
  valid: boolean;
  identifier?: string;
  normalizedArchiveUrl?: string;
  error?: string;
}

export interface AvailableIADocumentFile {
  fileName: string;
  fileType: ResourceFileType;
  fileSizeBytes: number;
  format?: string;
}

export interface IAValidationResult {
  ok: boolean;
  status: number;
  identifier?: string;
  archiveUrl?: string;
  downloadUrl?: string;
  previewUrl?: string;
  fileName?: string;
  fileType?: ResourceFileType;
  fileSizeBytes?: number;
  requiresFileSelection?: boolean;
  availableFiles?: AvailableIADocumentFile[];
  pending?: boolean;
  error?: string;
}

interface IAMetadataFile {
  name?: string;
  size?: string | number;
  format?: string;
}

interface IAMetadataResponse {
  is_dark?: boolean;
  pending_tasks?: boolean;
  servers_unavailable?: boolean;
  files?: IAMetadataFile[];
}

export function parseInternetArchiveItemUrl(rawUrl: string): ParsedIAItemUrl {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Internet Archive item URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL format. Enter a valid https://archive.org/details/... URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only HTTPS Internet Archive URLs are allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_IA_HOSTS.has(host)) {
    return { valid: false, error: 'Only archive.org or www.archive.org item URLs are allowed.' };
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'details') {
    return {
      valid: false,
      error: 'URL must point to an Internet Archive item page (e.g. https://archive.org/details/your-item-id).',
    };
  }

  const identifier = decodeURIComponent(parts[1]).trim();
  if (!IDENTIFIER_REGEX.test(identifier) || identifier.includes('..')) {
    return { valid: false, error: 'Invalid Internet Archive item identifier.' };
  }

  return {
    valid: true,
    identifier,
    normalizedArchiveUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
  };
}

function classifyDocumentFile(file: IAMetadataFile): AvailableIADocumentFile | null {
  const name = String(file.name ?? '').trim();
  if (!name || name.includes('..')) return null;

  const dotIdx = name.lastIndexOf('.');
  if (dotIdx < 0) return null;
  const ext = name.slice(dotIdx).toLowerCase();
  const fileType = SUPPORTED_EXTENSIONS[ext];
  if (!fileType) return null;

  const format = String(file.format ?? '').trim();
  if (format && /html|metadata|torrent|xml|sqlite|webpage/i.test(format)) {
    return null;
  }

  const sizeNum = Number(file.size ?? 0);
  return {
    fileName: name,
    fileType,
    fileSizeBytes: Number.isFinite(sizeNum) && sizeNum > 0 ? sizeNum : 0,
    format: format || undefined,
  };
}

export async function validateAndInspectInternetArchiveDocument(params: {
  archiveUrl: string;
  selectedFileName?: string;
  timeoutMs?: number;
}): Promise<IAValidationResult> {
  const parsedUrl = parseInternetArchiveItemUrl(params.archiveUrl);
  if (!parsedUrl.valid || !parsedUrl.identifier || !parsedUrl.normalizedArchiveUrl) {
    return { ok: false, status: 400, error: parsedUrl.error ?? 'Invalid Internet Archive URL.' };
  }

  const identifier = parsedUrl.identifier;
  const archiveUrl = parsedUrl.normalizedArchiveUrl;
  const timeoutMs = params.timeoutMs ?? 6000;

  let metaRes: Response;
  try {
    metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      error: isTimeout
        ? 'Timed out while contacting Internet Archive. Please try again in a moment.'
        : 'Unable to reach Internet Archive right now. Please try again.',
    };
  }

  if (metaRes.status === 404) {
    return {
      ok: false,
      status: 404,
      error: 'Internet Archive item not found (404). Please verify the URL and make sure the upload finished.',
    };
  }
  if (metaRes.status === 403) {
    return {
      ok: false,
      status: 403,
      error: 'This Internet Archive item is private or inaccessible (403).',
    };
  }
  if (metaRes.status === 429) {
    return {
      ok: false,
      status: 429,
      error: 'Internet Archive is rate-limiting requests right now (429). Please wait a minute and try again.',
    };
  }
  if (!metaRes.ok) {
    return {
      ok: false,
      status: 503,
      error: `Internet Archive is temporarily unavailable (${metaRes.status}). Please try again shortly.`,
    };
  }

  let meta: IAMetadataResponse;
  try {
    meta = (await metaRes.json()) as IAMetadataResponse;
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Internet Archive returned an invalid metadata response. Please try again.',
    };
  }

  if (!meta || typeof meta !== 'object' || Object.keys(meta).length === 0) {
    return {
      ok: false,
      status: 404,
      error: 'Internet Archive item not found or has no metadata yet.',
    };
  }

  if (meta.is_dark === true) {
    return {
      ok: false,
      status: 422,
      error: 'This Internet Archive item is marked dark/unavailable.',
    };
  }

  const rawFiles = Array.isArray(meta.files) ? meta.files : [];
  const supportedFiles = rawFiles
    .map(classifyDocumentFile)
    .filter((f): f is AvailableIADocumentFile => f !== null);

  if (supportedFiles.length === 0) {
    if (meta.pending_tasks === true || meta.servers_unavailable === true) {
      return {
        ok: false,
        status: 202,
        pending: true,
        error: 'Your Internet Archive item is still processing. Please wait a few minutes and try verification again.',
      };
    }
    return {
      ok: false,
      status: 400,
      error: 'No supported PDF, PPT, or PPTX document file was found in this Internet Archive item.',
    };
  }

  let chosen: AvailableIADocumentFile;
  const requestedFile = String(params.selectedFileName ?? '').trim();

  if (supportedFiles.length > 1 && !requestedFile) {
    return {
      ok: false,
      status: 409,
      identifier,
      archiveUrl,
      requiresFileSelection: true,
      availableFiles: supportedFiles,
      error: 'Multiple supported documents were found in this Internet Archive item. Please select one file.',
    };
  }

  if (requestedFile) {
    const match = supportedFiles.find(f => f.fileName.toLowerCase() === requestedFile.toLowerCase());
    if (!match) {
      return {
        ok: false,
        status: 400,
        error: `Selected file "${requestedFile}" was not found among supported documents in this Internet Archive item.`,
      };
    }
    chosen = match;
  } else {
    chosen = supportedFiles[0];
  }

  const downloadUrl = `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(chosen.fileName)}`;
  const previewUrl = chosen.fileType === 'PDF' ? downloadUrl : undefined;

  // Verify the actual file is downloadable (not HTML error / still indexing)
  try {
    let dlRes = await fetch(downloadUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(4000),
    });
    if (dlRes.status === 405) {
      dlRes = await fetch(downloadUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-0' },
        redirect: 'follow',
        signal: AbortSignal.timeout(4000),
      });
    }
    const contentType = (dlRes.headers.get('content-type') ?? '').toLowerCase();
    if (!dlRes.ok || contentType.includes('text/html')) {
      return {
        ok: false,
        status: 202,
        pending: true,
        error: 'Your Internet Archive item is still processing. Please wait a few minutes and try verification again.',
      };
    }
  } catch {
    return {
      ok: false,
      status: 202,
      pending: true,
      error: 'Your Internet Archive item is still processing. Please wait a few minutes and try verification again.',
    };
  }

  return {
    ok: true,
    status: 200,
    identifier,
    archiveUrl,
    downloadUrl,
    previewUrl,
    fileName: chosen.fileName,
    fileType: chosen.fileType,
    fileSizeBytes: chosen.fileSizeBytes,
  };
}
