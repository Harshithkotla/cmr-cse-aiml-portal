import { useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Video, Calendar, ExternalLink } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import VideoPlayer from '../../components/public/VideoPlayer';
import EmptyState from '../../components/ui/EmptyState';
import { useData } from '../../contexts/DataContext';
import type { ClassRecording } from '../../types/portal';

function formatDate(dateStr: string) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

function RecordingCard({ rec }: { rec: ClassRecording }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider bg-navy-50 text-navy-700 px-2 py-0.5 rounded-full">
            {rec.unit || 'Lecture'}
          </span>
          <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
            <Calendar size={9} /> {formatDate(rec.recordingDate)}
          </span>
        </div>
        <h4 className="font-semibold text-navy-950 font-display text-sm leading-snug">{rec.title}</h4>
        {rec.topic && <p className="text-xs text-slate-500 mt-1">{rec.topic}</p>}
      </div>
      <div className="p-4">
        <VideoPlayer
          embedUrl={rec.embedUrl}
          archiveUrl={rec.archiveUrl}
          title={rec.title}
        />
      </div>
      <div className="px-5 pb-4 flex items-center justify-between">
        <span className="text-xs text-slate-400">{rec.subject}</span>
        <a
          href={rec.archiveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-navy-700 hover:text-navy-500 inline-flex items-center gap-1"
        >
          archive.org <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
}

export default function FacultyProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { faculty, recordings, leadership } = useData();

  const profile = useMemo(() => faculty.find(f => f.id === id), [faculty, id]);
  const leaderProfile = useMemo(() => leadership.find(l => l.id === id), [leadership, id]);

  const facultyRecordings = useMemo(
    () => recordings.filter(r => r.facultyId === id && r.status === 'published'),
    [recordings, id]
  );

  const bySubject = useMemo(() => {
    const map: Record<string, ClassRecording[]> = {};
    for (const r of facultyRecordings) {
      if (!map[r.subject]) map[r.subject] = [];
      map[r.subject].push(r);
    }
    return map;
  }, [facultyRecordings]);

  // suppress unused warning

  if (!profile && !leaderProfile) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <PublicNav />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center px-4">
            <span className="text-6xl">👤</span>
            <h1 className="mt-4 text-2xl font-bold font-display text-navy-950">Profile not found</h1>
            <p className="mt-2 text-slate-500 text-sm">The faculty profile you're looking for doesn't exist.</p>
            <Link
              to="/faculty"
              className="mt-6 inline-flex items-center gap-2 bg-navy-950 text-white text-sm font-medium px-5 py-2.5 rounded-xl hover:bg-navy-800 transition-colors"
            >
              <ArrowLeft size={14} /> Back to Faculty Directory
            </Link>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const person = profile ?? leaderProfile!;
  const isLeader = Boolean(leaderProfile && !profile);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNav />

      <main className="flex-1">
        {/* Profile hero */}
        <div className="bg-gradient-to-br from-navy-950 to-navy-800 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
            <Link
              to="/faculty"
              className="inline-flex items-center gap-1.5 text-xs text-navy-100/60 hover:text-white mb-6 transition-colors"
            >
              <ArrowLeft size={12} /> Back to Faculty Directory
            </Link>

            <div className="flex flex-col sm:flex-row gap-8 items-start">
              {/* Avatar */}
              <div className="w-36 h-36 rounded-2xl overflow-hidden border-4 border-white/20 shadow-xl flex-shrink-0">
                {person.image ? (
                  <img
                    src={person.image}
                    alt={person.name}
                    className="w-full h-full object-cover object-top"
                    onError={e => {
                      const t = e.currentTarget;
                      t.style.display = 'none';
                      const fb = t.parentElement?.querySelector('.hero-fb') as HTMLElement | null;
                      if (fb) fb.style.display = 'flex';
                    }}
                  />
                ) : null}
                <div
                  className="hero-fb w-full h-full bg-navy-700 items-center justify-center text-white text-4xl font-bold font-display"
                  style={{ display: person.image ? 'none' : 'flex' }}
                >
                  {person.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}
                </div>
              </div>

              {/* Info */}
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-gold-400">
                  {'role' in person ? (person as { role: string }).role : (person as { designation: string }).designation}
                </span>
                <h1 className="mt-1 text-3xl sm:text-4xl font-bold font-display">{person.name}</h1>
                <p className="mt-1 text-navy-100/70 text-sm">{'qualification' in person ? (person as {qualification: string}).qualification : ''}</p>

                {!isLeader && profile && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {profile.subjects?.length > 0 && profile.subjects.map(s => (
                      <span key={s} className="text-xs bg-white/10 text-white px-2.5 py-1 rounded-full">{s}</span>
                    ))}
                    {profile.jntuId && profile.jntuId !== '—' && (
                      <span className="text-xs bg-white/10 text-navy-100/60 px-2.5 py-1 rounded-full font-mono">
                        JNTU: {profile.jntuId}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-4 text-sm text-navy-100/60">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen size={14} /> Department of CSE (AI &amp; ML)
                  </span>
                  {!isLeader && (
                    <span className="inline-flex items-center gap-1.5">
                      <Video size={14} /> {facultyRecordings.length} class recording{facultyRecordings.length !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-3 gap-8">
          {/* Left: about */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <h2 className="font-semibold text-navy-950 font-display mb-3">About</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{'bio' in person ? (person as {bio: string}).bio : ''}</p>
            </div>
          </div>

          {/* Right: recordings */}
          <div className="lg:col-span-2">
            {isLeader ? (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center text-slate-400 text-sm">
                Academic recordings are associated with teaching faculty profiles.
                <br />
                <Link to="/faculty" className="mt-3 inline-block text-navy-700 underline underline-offset-2 hover:text-navy-500">
                  Browse faculty directory →
                </Link>
              </div>
            ) : Object.keys(bySubject).length === 0 ? (
              <EmptyState
                icon="🎥"
                title="No recordings yet"
                message="Class recordings published by this faculty member will appear here."
              />
            ) : (
              <div className="space-y-10">
                {Object.entries(bySubject).map(([subject, recs]) => (
                  <div key={subject}>
                    <h3 className="font-semibold text-navy-950 font-display flex items-center gap-2 mb-4">
                      <BookOpen size={16} className="text-gold-600" />
                      {subject}
                      <span className="text-xs text-slate-400 font-normal">({recs.length} video{recs.length !== 1 ? 's' : ''})</span>
                    </h3>
                    <div className="grid gap-5">
                      {recs.map(r => <RecordingCard key={r.id} rec={r} />)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
