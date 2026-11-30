import fs from 'node:fs/promises';
import path from 'node:path';

interface GitHubFileResponse {
  content: string;
  sha: string;
  encoding: string;
}

function normalizeRepo(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
}

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repo = normalizeRepo(process.env.GITHUB_REPO);
  const branch = process.env.GITHUB_BRANCH?.trim() || 'main';
  return { token, repo, branch, configured: Boolean(token && repo) };
}

function canUseLocalFallback(): boolean {
  return process.env.NETLIFY_DEV === 'true' || process.env.LOCAL_DATA_FALLBACK === 'true' || process.env.NODE_ENV !== 'production';
}

function localDataPath(filename: string): string {
  return path.resolve(process.cwd(), 'data', filename);
}

export async function readRepoJson<T>(
  filename: string,
  options?: { timeoutMs?: number }
): Promise<{ data: T; sha?: string; source: 'github' | 'local' }> {
  const cfg = getGitHubConfig();
  const timeoutMs = options?.timeoutMs ?? 4500;
  if (cfg.configured) {
    const url = `https://api.github.com/repos/${cfg.repo}/contents/data/${filename}?ref=${encodeURIComponent(cfg.branch)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'cmr-cse-aiml-portal',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error(`[github] Read failed: status=${res.status} repo=${cfg.repo} branch=${cfg.branch} file=data/${filename}`);
      throw new Error(`GitHub read failed (${res.status}) for data/${filename} on ${cfg.repo}@${cfg.branch}: ${errText.slice(0, 200)}`);
    }
    const json = (await res.json()) as GitHubFileResponse;
    const raw = Buffer.from(json.content, 'base64').toString('utf8');
    return { data: JSON.parse(raw) as T, sha: json.sha, source: 'github' };
  }

  console.info(`[github] Reading bundled data/${filename} (GITHUB_TOKEN configured=${Boolean(cfg.token)}, GITHUB_REPO configured=${Boolean(cfg.repo)})`);
  const filePath = localDataPath(filename);
  const raw = await fs.readFile(filePath, 'utf8');
  return { data: JSON.parse(raw) as T, source: 'local' };
}

export async function updateRepoJson<T>(
  filename: string,
  updater: (current: T) => T | Promise<T>,
  commitMessage: string,
  options?: {
    timeoutMs?: number;
    maxAttempts?: number;
    initialRead?: { data: T; sha?: string; source: 'github' | 'local' };
  }
): Promise<{ data: T; source: 'github' | 'local' }> {
  const cfg = getGitHubConfig();
  const timeoutMs = options?.timeoutMs ?? 4500;

  if (cfg.configured) {
    const maxAttempts = options?.maxAttempts ?? 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const current =
        attempt === 1 && options?.initialRead
          ? options.initialRead
          : await readRepoJson<T>(filename, { timeoutMs });
      const next = await updater(current.data);
      const encoded = Buffer.from(JSON.stringify(next, null, 2) + '\n', 'utf8').toString('base64');
      const url = `https://api.github.com/repos/${cfg.repo}/contents/data/${filename}`;
      const res = await fetch(url, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          message: commitMessage,
          content: encoded,
          sha: current.sha,
          branch: cfg.branch,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.ok) {
        return { data: next, source: 'github' };
      }

      if ((res.status === 409 || res.status === 422) && attempt < maxAttempts) {
        continue;
      }

      const errText = await res.text();
      throw new Error(`GitHub write failed (${res.status}) for data/${filename}: ${errText}`);
    }
    throw new Error(`GitHub write conflicted after ${maxAttempts} attempts.`);
  }

  if (!canUseLocalFallback()) {
    throw new Error('GitHub repository persistence is not configured. Set GITHUB_TOKEN and GITHUB_REPO in Netlify environment variables.');
  }

  const current = await readRepoJson<T>(filename);
  const next = await updater(current.data);
  await fs.writeFile(localDataPath(filename), JSON.stringify(next, null, 2) + '\n', 'utf8');
  return { data: next, source: 'local' };
}

export async function uploadFacultyImageToRepo(
  facultyId: string,
  base64DataUrl: string
): Promise<string> {
  const match = base64DataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Invalid image format. Upload PNG, JPG, or WebP.');
  }
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const base64Body = match[2];
  const byteSize = Buffer.from(base64Body, 'base64').length;
  if (byteSize > 2 * 1024 * 1024) {
    throw new Error('Image size must be 2 MB or smaller.');
  }

  const relPath = `public/assets/faculty/${facultyId}.${ext}`;
  const publicUrl = `/assets/faculty/${facultyId}.${ext}`;
  const cfg = getGitHubConfig();

  if (cfg.configured) {
    const getUrl = `https://api.github.com/repos/${cfg.repo}/contents/${relPath}?ref=${encodeURIComponent(cfg.branch)}`;
    let existingSha: string | undefined;
    const checkRes = await fetch(getUrl, {
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    if (checkRes.ok) {
      const existing = (await checkRes.json()) as { sha?: string };
      existingSha = existing.sha;
    }

    const putUrl = `https://api.github.com/repos/${cfg.repo}/contents/${relPath}`;
    const putRes = await fetch(putUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        message: `Update faculty photo for ${facultyId}`,
        content: base64Body,
        ...(existingSha ? { sha: existingSha } : {}),
        branch: cfg.branch,
      }),
    });

    if (!putRes.ok) {
      const errText = await putRes.text();
      throw new Error(`Failed to upload image to GitHub (${putRes.status}): ${errText}`);
    }
    return publicUrl;
  }

  if (!canUseLocalFallback()) {
    throw new Error('GitHub repository persistence is not configured for image uploads.');
  }

  const destPath = path.resolve(process.cwd(), relPath);
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, Buffer.from(base64Body, 'base64'));
  return publicUrl;
}
