import type { Context } from '@netlify/functions';
import {
  verifyPassword,
  hashPassword,
  signSession,
  getSessionFromRequest,
  buildSessionCookieHeader,
  clearSessionCookieHeader,
} from './_lib/crypto';
import { readRepoJson } from './_lib/github';
import type { TeacherAccount } from '../../src/types/portal';

const ADMIN_USERNAME = process.env.ADMIN_USERNAME?.trim() || 'admin';
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH?.trim() || '';

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export default async function handler(req: Request, _ctx: Context): Promise<Response> {
  const method = req.method.toUpperCase();

  // GET — check current session
  if (method === 'GET') {
    const session = getSessionFromRequest(req);
    if (!session) return json({ user: null }, 200);
    const { exp: _, ...user } = session;
    return json({ user });
  }

  // POST — login
  if (method === 'POST') {
    let body: { username?: string; password?: string; role?: string };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Invalid request body' }, 400);
    }

    const { username, password, role } = body;
    if (!username || !password || (role !== 'admin' && role !== 'teacher')) {
      return json({ error: 'Missing or invalid credentials' }, 400);
    }

    // Admin login
    if (role === 'admin') {
      if (!ADMIN_PASSWORD_HASH) {
        // Local dev: allow if env not set, use hardcoded check only in dev
        const isDevMode = process.env.NETLIFY_DEV === 'true' || process.env.NODE_ENV !== 'production';
        if (!isDevMode) return json({ error: 'Admin not configured' }, 503);
        // In dev, accept "admin" / "admin1234" as fallback ONLY
        if (username !== ADMIN_USERNAME || password !== 'admin1234') {
          return json({ error: 'Invalid admin credentials' }, 401);
        }
      } else {
        if (username !== ADMIN_USERNAME || !verifyPassword(password, ADMIN_PASSWORD_HASH)) {
          return json({ error: 'Invalid admin credentials' }, 401);
        }
      }
      const token = signSession({ id: 'admin', username: ADMIN_USERNAME, name: 'Administrator', role: 'admin' });
      return json(
        { user: { id: 'admin', username: ADMIN_USERNAME, name: 'Administrator', role: 'admin' } },
        200,
        { 'Set-Cookie': buildSessionCookieHeader(token) }
      );
    }

    // Teacher login
    if (role === 'teacher') {
      const { data: users } = await readRepoJson<TeacherAccount[]>('users.json');
      const account = users.find(u => u.username === username);
      if (!account || !account.active) {
        return json({ error: 'Invalid credentials or account inactive' }, 401);
      }
      const { data: usersWithHash } = await readRepoJson<(TeacherAccount & { passwordHash?: string })[]>('users.json');
      const withHash = usersWithHash.find(u => u.username === username);
      if (!withHash?.passwordHash || !verifyPassword(password, withHash.passwordHash)) {
        return json({ error: 'Invalid credentials' }, 401);
      }
      const token = signSession({
        id: account.id,
        username: account.username,
        name: account.name,
        role: 'teacher',
        facultyId: account.facultyId,
        email: account.email,
      });
      const user = { id: account.id, username: account.username, name: account.name, role: 'teacher' as const, facultyId: account.facultyId };
      return json({ user }, 200, { 'Set-Cookie': buildSessionCookieHeader(token) });
    }

    return json({ error: 'Invalid role' }, 400);
  }

  // DELETE — logout
  if (method === 'DELETE') {
    return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookieHeader() });
  }

  return json({ error: 'Method not allowed' }, 405);
}

export const config = { path: '/api/auth' };
