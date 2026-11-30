export interface IAUploadResult {
  archiveIdentifier: string;
  archiveUrl: string;
  downloadUrl: string;
}

export function isInternetArchiveUploadConfigured(): boolean {
  return Boolean(
    process.env.ARCHIVE_S3_ACCESS_KEY?.trim() &&
    process.env.ARCHIVE_S3_SECRET_KEY?.trim()
  );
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

  const endpoint = `https://s3.us.archive.org/${encodeURIComponent(params.identifier)}/${encodeURIComponent(params.fileName)}`;

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      Authorization: `LOW ${accessKey}:${secretKey}`,
      'Content-Type': params.mimeType,
      'x-amz-auto-make-bucket': '1',
      'x-archive-meta-mediatype': 'texts',
      'x-archive-meta-title': encodeURIComponent(params.title),
      'x-archive-meta-creator': encodeURIComponent(params.creator),
      'x-archive-meta-subject': encodeURIComponent(params.subject),
      'x-archive-meta-description': encodeURIComponent(params.description || params.title),
      'x-archive-meta-collection': 'opensource',
    },
    body: new Uint8Array(params.buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`[ia-upload] Upload failed status=${res.status} identifier=${params.identifier}`);
    throw new Error(`Internet Archive upload failed (${res.status}): ${errText.slice(0, 200) || res.statusText}`);
  }

  return {
    archiveIdentifier: params.identifier,
    archiveUrl: `https://archive.org/details/${params.identifier}`,
    downloadUrl: `https://archive.org/download/${params.identifier}/${params.fileName}`,
  };
}
