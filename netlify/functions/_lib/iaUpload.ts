export interface IAUploadResult {
  archiveIdentifier: string;
  archiveUrl: string;
  downloadUrl: string;
  verifiedAvailable: boolean;
  fileExists: boolean;
  pendingProcessing: boolean;
  verificationMessage?: string;
}

export interface IAItemVerification {
  available: boolean;
  fileExists: boolean;
  isDark: boolean;
  pendingTasks: boolean;
  resolvedFileName: string;
  downloadUrl: string;
  reason?: string;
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

export function isInternetArchiveUploadConfigured(): boolean {
  return Boolean(
    process.env.ARCHIVE_S3_ACCESS_KEY?.trim() &&
    process.env.ARCHIVE_S3_SECRET_KEY?.trim()
  );
}

/**
 * Internet Archive S3 metadata headers require `uri(...)` wrapping when
 * percent-encoded so spaces and punctuation are decoded rather than stored literally.
 */
function encodeIaMetaHeader(value: string): string {
  return `uri(${encodeURIComponent(value)})`;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function verifyInternetArchiveItemAvailability(params: {
  identifier: string;
  expectedFileName: string;
  expectedSizeBytes?: number;
  timeoutMs?: number;
}): Promise<IAItemVerification> {
  const timeoutMs = params.timeoutMs ?? 6000;
  const fallbackDownloadUrl = `https://archive.org/download/${params.identifier}/${params.expectedFileName}`;

  try {
    const metaRes = await fetch(
      `https://archive.org/metadata/${encodeURIComponent(params.identifier)}`,
      { signal: AbortSignal.timeout(timeoutMs) }
    );

    if (!metaRes.ok) {
      return {
        available: false,
        fileExists: false,
        isDark: false,
        pendingTasks: true,
        resolvedFileName: params.expectedFileName,
        downloadUrl: fallbackDownloadUrl,
        reason: `Internet Archive metadata returned HTTP ${metaRes.status}. The item may still be initializing.`,
      };
    }

    const meta = (await metaRes.json()) as IAMetadataResponse;

    if (meta.is_dark === true) {
      return {
        available: false,
        fileExists: false,
        isDark: true,
        pendingTasks: false,
        resolvedFileName: params.expectedFileName,
        downloadUrl: fallbackDownloadUrl,
        reason: 'Internet Archive marked this item as unavailable (dark). Please check the file content and try a new upload.',
      };
    }

    const files = Array.isArray(meta.files) ? meta.files : [];
    const expectedLower = params.expectedFileName.toLowerCase();
    const matchedFile = files.find(f => (f.name ?? '').toLowerCase() === expectedLower);

    if (!matchedFile || !matchedFile.name) {
      return {
        available: false,
        fileExists: false,
        isDark: false,
        pendingTasks: Boolean(meta.pending_tasks),
        resolvedFileName: params.expectedFileName,
        downloadUrl: fallbackDownloadUrl,
        reason: 'File is uploaded to Internet Archive S3, but indexing into item metadata is still in progress.',
      };
    }

    if (
      params.expectedSizeBytes &&
      matchedFile.size !== undefined &&
      Number(matchedFile.size) > 0 &&
      Number(matchedFile.size) !== params.expectedSizeBytes
    ) {
      return {
        available: false,
        fileExists: false,
        isDark: false,
        pendingTasks: Boolean(meta.pending_tasks),
        resolvedFileName: matchedFile.name,
        downloadUrl: `https://archive.org/download/${params.identifier}/${matchedFile.name}`,
        reason: `Uploaded file size (${matchedFile.size} bytes) does not match expected size (${params.expectedSizeBytes} bytes).`,
      };
    }

    const resolvedDownloadUrl = `https://archive.org/download/${params.identifier}/${matchedFile.name}`;

    // Confirm the public download URL actually serves the binary file (not an HTML error/unavailable page)
    let dlRes = await fetch(resolvedDownloadUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (dlRes.status === 405) {
      dlRes = await fetch(resolvedDownloadUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-0' },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
    }

    const contentType = (dlRes.headers.get('content-type') ?? '').toLowerCase();
    if (!dlRes.ok || contentType.includes('text/html')) {
      return {
        available: false,
        fileExists: true,
        isDark: false,
        pendingTasks: Boolean(meta.pending_tasks),
        resolvedFileName: matchedFile.name,
        downloadUrl: resolvedDownloadUrl,
        reason:
          'Internet Archive has received the file and is still running curation/malware checks (typically 2–10 minutes).',
      };
    }

    return {
      available: true,
      fileExists: true,
      isDark: false,
      pendingTasks: Boolean(meta.pending_tasks),
      resolvedFileName: matchedFile.name,
      downloadUrl: resolvedDownloadUrl,
    };
  } catch (err) {
    return {
      available: false,
      fileExists: false,
      isDark: false,
      pendingTasks: true,
      resolvedFileName: params.expectedFileName,
      downloadUrl: fallbackDownloadUrl,
      reason: `Unable to verify Internet Archive availability yet: ${err instanceof Error ? err.message : 'network timeout'}`,
    };
  }
}

export async function uploadDocumentToInternetArchive(params: {
  identifier: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  title: string;
  creator: string;
  subject: string;
  description: string;
}): Promise<IAUploadResult> {
  const accessKey = process.env.ARCHIVE_S3_ACCESS_KEY?.trim();
  const secretKey = process.env.ARCHIVE_S3_SECRET_KEY?.trim();

  if (!accessKey || !secretKey) {
    throw new Error(
      'Internet Archive S3 upload credentials are not configured. Set ARCHIVE_S3_ACCESS_KEY and ARCHIVE_S3_SECRET_KEY in Netlify environment variables.'
    );
  }

  const normalizedFileName = params.fileName.toLowerCase();
  const endpoint = `https://s3.us.archive.org/${encodeURIComponent(params.identifier)}/${encodeURIComponent(normalizedFileName)}`;

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      Authorization: `LOW ${accessKey}:${secretKey}`,
      'Content-Type': params.mimeType,
      'Content-Length': String(params.buffer.byteLength),
      'x-amz-auto-make-bucket': '1',
      'x-archive-meta-mediatype': 'texts',
      'x-archive-meta-title': encodeIaMetaHeader(params.title),
      'x-archive-meta-creator': encodeIaMetaHeader(params.creator),
      'x-archive-meta-subject': encodeIaMetaHeader(params.subject),
      'x-archive-meta-description': encodeIaMetaHeader(params.description || params.title),
      'x-archive-meta-collection': 'opensource',
    },
    body: new Uint8Array(params.buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`[ia-upload] Upload failed status=${res.status} identifier=${params.identifier}`);
    throw new Error(`Internet Archive upload failed (${res.status}): ${errText.slice(0, 200) || res.statusText}`);
  }

  // Poll briefly to verify item registration and download readiness without exceeding function timeout.
  let verification: IAItemVerification = {
    available: false,
    fileExists: false,
    isDark: false,
    pendingTasks: true,
    resolvedFileName: normalizedFileName,
    downloadUrl: `https://archive.org/download/${params.identifier}/${normalizedFileName}`,
    reason: 'Internet Archive is processing the uploaded file.',
  };

  const retryDelaysMs = [800, 1200];
  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
    verification = await verifyInternetArchiveItemAvailability({
      identifier: params.identifier,
      expectedFileName: normalizedFileName,
      expectedSizeBytes: params.buffer.byteLength,
      timeoutMs: 3500,
    });

    if (verification.isDark) {
      throw new Error(verification.reason || 'Internet Archive rejected the uploaded item.');
    }
    if (verification.available) {
      break;
    }
    if (attempt < retryDelaysMs.length) {
      await sleep(retryDelaysMs[attempt]);
    }
  }

  return {
    archiveIdentifier: params.identifier,
    archiveUrl: `https://archive.org/details/${params.identifier}`,
    downloadUrl: verification.downloadUrl,
    verifiedAvailable: verification.available,
    fileExists: verification.fileExists,
    pendingProcessing: !verification.available,
    verificationMessage: verification.reason,
  };
}
