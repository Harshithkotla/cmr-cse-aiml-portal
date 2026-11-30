import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import type { PublicPortalData, FacultyMember, ClassRecording, LeadershipProfile, SubjectItem, StudyMaterial } from '../types/portal';
import leadershipJson from '../../data/leadership.json';
import facultyJson from '../../data/faculty.json';
import recordingsJson from '../../data/recordings.json';
import resourcesJson from '../../data/resources.json';
import subjectsJson from '../../data/subjects.json';

interface DataContextType {
  leadership: LeadershipProfile[];
  faculty: FacultyMember[];
  recordings: ClassRecording[];
  resources: StudyMaterial[];
  subjects: SubjectItem[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const DataContext = createContext<DataContextType | null>(null);

function normName(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/^(?:dr|prof|mrs|mr|ms)(?:\.\s*|\s+)/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function localData(): PublicPortalData {
  const activeFaculty = (facultyJson as FacultyMember[]).filter(f => f.active);
  const activeIds = new Set(activeFaculty.map(f => f.id));
  const approvedNames = new Set(activeFaculty.map(f => normName(f.name)));
  return {
    leadership: (leadershipJson as LeadershipProfile[]).filter(
      l => l.category === 'principal' || approvedNames.has(normName(l.name))
    ),
    faculty: activeFaculty,
    recordings: (recordingsJson as ClassRecording[]).filter(r => r.status === 'published' && activeIds.has(r.facultyId)),
    resources: (resourcesJson as StudyMaterial[]).filter(r => r.status === 'published' && activeIds.has(r.facultyId)),
    subjects: subjectsJson as SubjectItem[],
    source: 'local',
  };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PublicPortalData>(localData());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/public-data', { cache: 'no-store' });
      if (res.ok) {
        const remote = await res.json() as PublicPortalData;
        setData(remote);
      } else {
        setData(localData());
      }
    } catch {
      setData(localData());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <DataContext.Provider value={{ ...data, loading, error, refresh }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
