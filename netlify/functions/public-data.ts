import type { Context } from '@netlify/functions';
import { readRepoJson } from './_lib/github';
import type { FacultyMember, ClassRecording, LeadershipProfile, SubjectItem, StudyMaterial } from '../../src/types/portal';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    },
  });
}

function normName(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/^(?:dr|prof|mrs|mr|ms)(?:\.\s*|\s+)/i, '')
    .replace(/[^a-z0-9]/g, '');
}

export default async function handler(_req: Request, _ctx: Context): Promise<Response> {
  try {
    const [leadershipResult, facultyResult, recordingsResult, resourcesResult, subjectsResult] = await Promise.all([
      readRepoJson<LeadershipProfile[]>('leadership.json'),
      readRepoJson<FacultyMember[]>('faculty.json'),
      readRepoJson<ClassRecording[]>('recordings.json'),
      readRepoJson<StudyMaterial[]>('resources.json').catch(() => ({ data: [] as StudyMaterial[], source: 'local' as const })),
      readRepoJson<SubjectItem[]>('subjects.json'),
    ]);

    const activeFaculty = facultyResult.data.filter(f => f.active);
    const activeFacultyIds = new Set(activeFaculty.map(f => f.id));
    const approvedNames = new Set(activeFaculty.map(f => normName(f.name)));

    const result = {
      leadership: leadershipResult.data.filter(
        l => l.category === 'principal' || approvedNames.has(normName(l.name))
      ),
      faculty: activeFaculty,
      recordings: recordingsResult.data.filter(r => r.status === 'published' && activeFacultyIds.has(r.facultyId)),
      resources: resourcesResult.data.filter(r => r.status === 'published' && activeFacultyIds.has(r.facultyId)),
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
