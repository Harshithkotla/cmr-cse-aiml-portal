export interface ParsedApiResponse<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  isHtmlError: boolean;
  errorMessage?: string;
}

/**
 * Safely parses an API response without throwing `Unexpected token '<'` when
 * Netlify or a proxy returns an HTML 502/503/504 error page.
 */
export async function parseApiResponse<T = Record<string, unknown>>(res: Response): Promise<ParsedApiResponse<T>> {
  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  const rawText = await res.text().catch(() => '');
  const trimmed = rawText.trim();

  const looksLikeJson =
    contentType.includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (looksLikeJson && trimmed) {
    try {
      const data = JSON.parse(trimmed) as T & { error?: string };
      return {
        ok: res.ok,
        status: res.status,
        data,
        isHtmlError: false,
        errorMessage: !res.ok ? data?.error : undefined,
      };
    } catch {
      // Fall through to non-JSON / HTML error handling
    }
  }

  let errorMessage: string;
  if (res.status === 504) {
    errorMessage =
      'The server timed out (HTTP 504) while processing the upload. Your file may already have reached Internet Archive — please refresh your Study Materials list and wait 1–2 minutes before retrying to avoid duplicate uploads.';
  } else if (res.status === 502 || res.status === 503) {
    errorMessage = `The server returned a temporary gateway error (HTTP ${res.status}). Your file may already have reached Internet Archive — please refresh your Study Materials list before retrying.`;
  } else {
    errorMessage = `Server returned an unexpected response (HTTP ${res.status}). Please try again.`;
  }

  return {
    ok: false,
    status: res.status,
    data: null,
    isHtmlError: true,
    errorMessage,
  };
}
