const IDENTIFIER_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,120}$/;

export interface ValidatedArchive {
  valid: boolean;
  archiveId: string;
  archiveUrl: string;
  embedUrl: string;
  error?: string;
}

export function validateArchiveUrl(rawInput: string): ValidatedArchive {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Internet Archive URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Invalid URL protocol.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'archive.org' && host !== 'www.archive.org') {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Only archive.org URLs are allowed.' };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2 || (segments[0] !== 'details' && segments[0] !== 'embed')) {
    return {
      valid: false,
      archiveId: '',
      archiveUrl: '',
      embedUrl: '',
      error: 'URL must use /details/IDENTIFIER or /embed/IDENTIFIER.',
    };
  }

  const identifier = decodeURIComponent(segments[1]);
  if (!IDENTIFIER_REGEX.test(identifier)) {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Invalid Internet Archive identifier.' };
  }

  return {
    valid: true,
    archiveId: identifier,
    archiveUrl: `https://archive.org/details/${identifier}`,
    embedUrl: `https://archive.org/embed/${identifier}`,
  };
}
