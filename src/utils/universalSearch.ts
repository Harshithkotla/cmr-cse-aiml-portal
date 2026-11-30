import type { FacultyMember, ClassRecording, SubjectItem } from '../types/portal';

export interface LearningResourceItem {
  id: string;
  title: string;
  description?: string;
  type: string;
  subject?: string;
  facultyId?: string;
  url?: string;
}

export interface FacultySearchResult {
  kind: 'faculty';
  item: FacultyMember;
  recordingCount: number;
}

export interface SubjectSearchResult {
  kind: 'subject';
  item: SubjectItem;
  relatedFaculty: FacultyMember[];
  relatedRecordings: ClassRecording[];
}

export interface RecordingSearchResult {
  kind: 'recording';
  item: ClassRecording;
  facultyName: string;
}

export interface ResourceSearchResult {
  kind: 'resource';
  item: LearningResourceItem;
  facultyName?: string;
}

export interface UniversalSearchOutput {
  query: string;
  totalCount: number;
  faculty: FacultySearchResult[];
  subjects: SubjectSearchResult[];
  recordings: RecordingSearchResult[];
  resources: ResourceSearchResult[];
}

export function normalizeSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[.\-_/,&():;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeQuery(query: string): string[] {
  const norm = normalizeSearchText(query);
  return norm ? norm.split(' ').filter(Boolean) : [];
}

function matchesAllTokens(combinedFields: string[], tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  const joined = normalizeSearchText(combinedFields.join(' '));
  const spaceless = joined.replace(/\s+/g, '');
  return tokens.every(tok => joined.includes(tok) || spaceless.includes(tok));
}

export function runUniversalSearch(
  rawQuery: string,
  params: {
    faculty: FacultyMember[];
    subjects: SubjectItem[];
    recordings: ClassRecording[];
    resources?: LearningResourceItem[];
  }
): UniversalSearchOutput {
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) {
    return { query: rawQuery, totalCount: 0, faculty: [], subjects: [], recordings: [], resources: [] };
  }

  // Enforce: only active approved faculty & only published recordings for active faculty
  const activeFaculty = params.faculty.filter(f => f.active !== false);
  const facultyMap = new Map(activeFaculty.map(f => [f.id, f]));
  const publishedRecordings = params.recordings.filter(
    r => r.status === 'published' && facultyMap.has(r.facultyId)
  );

  // Recording count per faculty
  const recCountByFaculty = new Map<string, number>();
  for (const r of publishedRecordings) {
    recCountByFaculty.set(r.facultyId, (recCountByFaculty.get(r.facultyId) ?? 0) + 1);
  }

  // 1. Faculty results
  const facultyResults: FacultySearchResult[] = activeFaculty
    .filter(f =>
      matchesAllTokens(
        [
          f.name,
          f.designation || 'Assistant Professor',
          f.department,
          f.qualification,
          f.bio,
          f.jntuId,
          ...(f.subjects ?? []),
        ],
        tokens
      )
    )
    .map(f => ({
      kind: 'faculty',
      item: f,
      recordingCount: recCountByFaculty.get(f.id) ?? 0,
    }));

  // 2. Class Recording results
  const recordingResults: RecordingSearchResult[] = publishedRecordings
    .filter(r => {
      const fac = facultyMap.get(r.facultyId);
      return matchesAllTokens(
        [
          r.title,
          r.subject,
          r.unit,
          r.topic,
          r.recordingDate,
          r.academicYear ?? '',
          fac?.name ?? '',
          fac?.department ?? '',
        ],
        tokens
      );
    })
    .map(r => ({
      kind: 'recording',
      item: r,
      facultyName: facultyMap.get(r.facultyId)?.name ?? '',
    }));

  // 3. Subject results (official subjects + any distinct subject names in published recordings/faculty)
  const subjectByKey = new Map<string, SubjectItem>();
  for (const s of params.subjects) {
    subjectByKey.set(normalizeSearchText(s.name), s);
  }
  for (const r of publishedRecordings) {
    const key = normalizeSearchText(r.subject);
    if (key && !subjectByKey.has(key)) {
      subjectByKey.set(key, { id: `subj-${key.replace(/\s+/g, '-')}`, code: '', name: r.subject });
    }
  }
  for (const f of activeFaculty) {
    for (const sName of f.subjects ?? []) {
      const key = normalizeSearchText(sName);
      if (key && !subjectByKey.has(key)) {
        subjectByKey.set(key, { id: `subj-${key.replace(/\s+/g, '-')}`, code: '', name: sName });
      }
    }
  }

  const subjectResults: SubjectSearchResult[] = [];
  for (const subj of subjectByKey.values()) {
    const subjKey = normalizeSearchText(subj.name);
    const relatedRecordings = publishedRecordings.filter(
      r => normalizeSearchText(r.subject) === subjKey
    );
    const relatedFacultyIds = new Set<string>();
    for (const f of activeFaculty) {
      if ((f.subjects ?? []).some(s => normalizeSearchText(s) === subjKey)) {
        relatedFacultyIds.add(f.id);
      }
    }
    for (const r of relatedRecordings) {
      relatedFacultyIds.add(r.facultyId);
    }
    const relatedFaculty = Array.from(relatedFacultyIds)
      .map(id => facultyMap.get(id))
      .filter((f): f is FacultyMember => Boolean(f));

    const match = matchesAllTokens(
      [
        subj.name,
        subj.code,
        ...relatedFaculty.map(f => `${f.name} ${f.department}`),
      ],
      tokens
    );

    if (match) {
      subjectResults.push({
        kind: 'subject',
        item: subj,
        relatedFaculty,
        relatedRecordings,
      });
    }
  }

  // 4. Learning Resources (if any exist)
  const resourceResults: ResourceSearchResult[] = (params.resources ?? [])
    .filter(res => !res.facultyId || facultyMap.has(res.facultyId))
    .filter(res => {
      const fac = res.facultyId ? facultyMap.get(res.facultyId) : undefined;
      return matchesAllTokens(
        [res.title, res.description ?? '', res.type, res.subject ?? '', fac?.name ?? ''],
        tokens
      );
    })
    .map(res => ({
      kind: 'resource',
      item: res,
      facultyName: res.facultyId ? facultyMap.get(res.facultyId)?.name : undefined,
    }));

  const totalCount =
    facultyResults.length +
    subjectResults.length +
    recordingResults.length +
    resourceResults.length;

  return {
    query: rawQuery,
    totalCount,
    faculty: facultyResults,
    subjects: subjectResults,
    recordings: recordingResults,
    resources: resourceResults,
  };
}
