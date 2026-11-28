import type { Context } from '@netlify/functions';
import {
  verifyPassword,
  hashPassword,
  signSession,
  getSessionFromRequest,
  buildSessionCookieHeader,
  clearSessionCookieHeader,
} from './_lib/crypto';
import { readRepoJson, updateRepoJson } from './_lib/github';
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
  const url = new URL(req.url);
  const rawSegments = url.pathname.split('/').filter(Boolean);
  const segments =
    rawSegments[0] === '.netlify' && rawSegments[1] === 'functions'
      ? ['api', ...rawSegments.slice(2)]
      : rawSegments;
  const subAction = segments[2]; // e.g. 'change-password'

  // POST /api/auth/change-password — mandatory or voluntary teacher password change
  if (method === 'POST' && subAction === 'change-password') {
    const session = getSessionFromRequest(req);
    if (!session || session.role !== 'teacher') {
      return json({ error: 'Unauthorized' }, 401);
    }

    let body: { currentPassword?: string; newPassword?: string; confirmPassword?: string };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Invalid request body' }, 400);
    }

    const currentPassword = String(body.currentPassword ?? '');
    const newPassword = String(body.newPassword ?? '');
    const confirmPassword = String(body.confirmPassword ?? '');

    if (!currentPassword || !newPassword || !confirmPassword) {
      return json({ error: 'All password fields are required.' }, 400);
    }
    if (newPassword.length < 8) {
      return json({ error: 'New password must be at least 8 characters.' }, 400);
    }
    if (newPassword !== confirmPassword) {
      return json({ error: 'New password and confirmation do not match.' }, 400);
    }
    if (newPassword === currentPassword) {
      return json({ error: 'New password must be different from your temporary/current password.' }, 400);
    }

    try {
      await updateRepoJson<(TeacherAccount & { passwordHash?: string })[]>(
        'users.json',
        current => {
          const idx = current.findIndex(u => u.id === session.id);
          if (idx === -1) throw new Error('Account not found');
          const account = current[idx];
          if (!account.active) throw new Error('Account is inactive');
          if (!account.passwordHash || !verifyPassword(currentPassword, account.passwordHash)) {
            throw new Error('Current/temporary password is incorrect.');
          }
          const next = [...current];
          next[idx] = {
            ...account,
            passwordHash: hashPassword(newPassword),
            mustChangePassword: false,
            updatedAt: new Date().toISOString(),
          };
          return next;
        },
        `Teacher password changed: ${session.username}`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update password';
      const status = message.includes('incorrect') ? 401 : 400;
      return json({ error: message }, status);
    }

    // Invalidate old session cookie so the teacher logs in fresh with the new password
    return json(
      { ok: true, message: 'Password updated successfully. Please sign in with your new password.' },
      200,
      { 'Set-Cookie': clearSessionCookieHeader() }
    );
  }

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
        const isDevMode = process.env.NETLIFY_DEV === 'true' || process.env.NODE_ENV !== 'production';
        if (!isDevMode) return json({ error: 'Admin not configured' }, 503);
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
      const { data: usersWithHash } = await readRepoJson<(TeacherAccount & { passwordHash?: string })[]>('users.json');
      const account = usersWithHash.find(u => u.username === username.trim());
      if (!account || !account.active) {
        return json({ error: 'Invalid credentials or account inactive' }, 401);
      }
      if (!account.passwordHash || !verifyPassword(password, account.passwordHash)) {
        return json({ error: 'Invalid credentials' }, 401);
      }

      const mustChangePassword = Boolean(account.mustChangePassword);
      const token = signSession({
        id: account.id,
        username: account.username,
        name: account.name,
        role: 'teacher',
        facultyId: account.facultyId,
        email: account.email,
        mustChangePassword,
      });
      const user = {
        id: account.id,
        username: account.username,
        name: account.name,
        role: 'teacher' as const,
        facultyId: account.facultyId,
        mustChangePassword,
      };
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

export const config = { path: ['/api/auth', '/api/auth/*'] };
