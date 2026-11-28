export interface ParsedArchiveUrl {
  valid: boolean;
  archiveId: string;
  archiveUrl: string;
  embedUrl: string;
  error?: string;
}

const IDENTIFIER_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,120}$/;

export function parseInternetArchiveUrl(rawInput: string): ParsedArchiveUrl {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Please enter an Internet Archive URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Invalid URL format. Paste a full https://archive.org/details/... link.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, archiveId: '', archiveUrl: '', embedUrl: '', error: 'Only HTTP/HTTPS Internet Archive URLs are supported.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'archive.org' && host !== 'www.archive.org') {
    return {
      valid: false,
      archiveId: '',
      archiveUrl: '',
      embedUrl: '',
      error: 'Only trusted archive.org URLs are permitted (e.g., https://archive.org/details/identifier).',
    };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2 || (segments[0] !== 'details' && segments[0] !== 'embed')) {
    return {
      valid: false,
      archiveId: '',
      archiveUrl: '',
      embedUrl: '',
      error: 'URL must be in the format https://archive.org/details/IDENTIFIER or https://archive.org/embed/IDENTIFIER.',
    };
  }

  const identifier = decodeURIComponent(segments[1]);
  if (!IDENTIFIER_REGEX.test(identifier)) {
    return {
      valid: false,
      archiveId: '',
      archiveUrl: '',
      embedUrl: '',
      error: 'The Internet Archive identifier contains invalid characters.',
    };
  }

  return {
    valid: true,
    archiveId: identifier,
    archiveUrl: `https://archive.org/details/${identifier}`,
    embedUrl: `https://archive.org/embed/${identifier}`,
  };
}
