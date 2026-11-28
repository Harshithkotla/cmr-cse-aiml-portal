import type { Context } from '@netlify/functions';
import { readRepoJson } from './_lib/github';
import type { FacultyMember, ClassRecording, LeadershipProfile, SubjectItem } from '../../src/types/portal';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    },
  });
}

export default async function handler(_req: Request, _ctx: Context): Promise<Response> {
  try {
    const [leadershipResult, facultyResult, recordingsResult, subjectsResult] = await Promise.all([
      readRepoJson<LeadershipProfile[]>('leadership.json'),
      readRepoJson<FacultyMember[]>('faculty.json'),
      readRepoJson<ClassRecording[]>('recordings.json'),
      readRepoJson<SubjectItem[]>('subjects.json'),
    ]);

    const result = {
      leadership: leadershipResult.data,
      faculty: facultyResult.data.filter(f => f.active),
      recordings: recordingsResult.data.filter(r => r.status === 'published'),
      subjects: subjectsResult.data,
      source: leadershipResult.source,
    };

    return json(result);
  } catch (err) {
    console.error('public-data error:', err);
    return json({ error: 'Failed to load portal data' }, 500);
  }
}

export const config = { path: '/api/public-data' };
