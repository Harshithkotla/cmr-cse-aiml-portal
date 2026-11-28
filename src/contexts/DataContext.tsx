import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import type { PublicPortalData, FacultyMember, ClassRecording, LeadershipProfile, SubjectItem } from '../types/portal';
import leadershipJson from '../../data/leadership.json';
import facultyJson from '../../data/faculty.json';
import recordingsJson from '../../data/recordings.json';
import subjectsJson from '../../data/subjects.json';

interface DataContextType {
  leadership: LeadershipProfile[];
  faculty: FacultyMember[];
  recordings: ClassRecording[];
  subjects: SubjectItem[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const DataContext = createContext<DataContextType | null>(null);

function localData(): PublicPortalData {
  return {
    leadership: leadershipJson as LeadershipProfile[],
    faculty: (facultyJson as FacultyMember[]).filter(f => f.active),
    recordings: (recordingsJson as ClassRecording[]).filter(r => r.status === 'published'),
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
