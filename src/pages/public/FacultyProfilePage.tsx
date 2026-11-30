import { useMemo, useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Video, Calendar, ExternalLink, FileText } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import VideoPlayer from '../../components/public/VideoPlayer';
import StudyMaterialCard from '../../components/public/StudyMaterialCard';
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

function RecordingCard({ rec, highlighted = false }: { rec: ClassRecording; highlighted?: boolean }) {
  return (
    <div
      id={`recording-${rec.id}`}
      className={`scroll-mt-32 bg-white rounded-2xl border shadow-xs overflow-hidden transition-all ${
        highlighted ? 'border-cmr-orange ring-2 ring-cmr-orange/25' : 'border-slate-200/80'
      }`}
    >
      <div className="p-5 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider bg-cmr-orange-50 text-cmr-orange-600 px-2.5 py-0.5 rounded-full">
            {rec.unit || 'Lecture'}
          </span>
          {rec.academicYear && (
            <span className="text-[11px] font-semibold bg-navy-50 text-navy-800 px-2.5 py-0.5 rounded-full">
              {rec.academicYear}
            </span>
          )}
          {rec.recordingDate && (
            <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Calendar size={11} /> {formatDate(rec.recordingDate)}
            </span>
          )}
        </div>
        <h4 className="font-bold text-navy-950 font-display text-base leading-snug">{rec.title}</h4>
        {rec.topic && <p className="text-xs text-slate-600 mt-1">{rec.topic}</p>}
      </div>
      <div className="p-4 bg-ivory/60">
        <VideoPlayer
          embedUrl={rec.embedUrl}
          archiveUrl={rec.archiveUrl}
          title={rec.title}
        />
      </div>
      <div className="px-5 py-3 bg-white border-t border-slate-100 flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{rec.subject}</span>
        <a
          href={rec.archiveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-navy-800 hover:text-cmr-orange-600 inline-flex items-center gap-1 transition-colors"
        >
          Open on Archive.org <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
}

export default function FacultyProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const targetRecordingId = searchParams.get('recording');
  const targetResourceId = searchParams.get('resource');
  const { faculty, recordings, resources, leadership } = useData();
  const [activeTab, setActiveTab] = useState<'recordings' | 'materials'>(
    targetResourceId && !targetRecordingId ? 'materials' : 'recordings'
  );

  useEffect(() => {
    if (targetResourceId && !targetRecordingId) {
      setActiveTab('materials');
      const raf = requestAnimationFrame(() => {
        const el = document.getElementById(`resource-${targetResourceId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return () => cancelAnimationFrame(raf);
    }
    if (!targetRecordingId) return;
    setActiveTab('recordings');
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(`recording-${targetRecordingId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => cancelAnimationFrame(raf);
  }, [targetRecordingId, targetResourceId]);

  const profile = useMemo(() => faculty.find(f => f.id === id), [faculty, id]);
  const leaderProfile = useMemo(() => leadership.find(l => l.id === id), [leadership, id]);

  const facultyRecordings = useMemo(
    () => recordings.filter(r => r.facultyId === id && r.status === 'published'),
    [recordings, id]
  );

  const facultyResources = useMemo(
    () => resources.filter(r => r.facultyId === id && r.status === 'published'),
    [resources, id]
  );

  const bySubject = useMemo(() => {
    const map: Record<string, ClassRecording[]> = {};
    for (const r of facultyRecordings) {
      if (!map[r.subject]) map[r.subject] = [];
      map[r.subject].push(r);
    }
    return map;
  }, [facultyRecordings]);

  if (!profile && !leaderProfile) {
    return (
      <div className="min-h-screen flex flex-col bg-ivory">
        <PublicNav />
        <main className="flex-1 flex items-center justify-center py-20">
          <div className="text-center px-4">
            <span className="text-5xl">👤</span>
            <h1 className="mt-4 text-2xl font-bold font-display text-navy-950">Profile not found</h1>
            <p className="mt-2 text-slate-600 text-sm">The faculty profile you&apos;re looking for doesn&apos;t exist.</p>
            <Link
              to="/faculty"
              className="mt-6 inline-flex items-center gap-2 bg-navy-900 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-navy-800 transition-colors"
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
    <div className="min-h-screen flex flex-col bg-ivory">
      <PublicNav />

      <main className="flex-1">
        {/* Institutional profile header */}
        <div className="bg-white border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <Link
              to="/faculty"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-cmr-orange-600 mb-6 transition-colors"
            >
              <ArrowLeft size={13} /> Back to Faculty Directory
            </Link>

            <div className="flex flex-col sm:flex-row gap-6 sm:gap-8 items-start">
              {/* Avatar */}
              <div className="w-32 h-36 sm:w-36 sm:h-40 rounded-2xl overflow-hidden border-2 border-slate-200 shadow-sm shrink-0 bg-navy-900">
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
                  className="hero-fb w-full h-full bg-navy-900 items-center justify-center text-white text-3xl font-bold font-display"
                  style={{ display: person.image ? 'none' : 'flex' }}
                >
                  {person.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}
                </div>
              </div>

              {/* Info */}
              <div className="flex-1">
                <span className="inline-block text-xs font-bold uppercase tracking-wider bg-cmr-orange-50 text-cmr-orange-600 px-3 py-1 rounded-full">
                  {'role' in person
                    ? (person as { role: string }).role
                    : (person as { designation: string }).designation || 'Assistant Professor'}
                </span>
                <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold font-display text-navy-950">{person.name}</h1>
                {'qualification' in person && (person as { qualification: string }).qualification && (
                  <p className="mt-1 text-slate-600 text-sm font-medium">{(person as { qualification: string }).qualification}</p>
                )}

                {!isLeader && profile && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {profile.subjects?.length > 0 && profile.subjects.map(s => (
                      <span key={s} className="text-xs font-semibold bg-cmr-green-50 text-cmr-green-700 px-3 py-1 rounded-full">{s}</span>
                    ))}
                    {profile.jntuId && profile.jntuId !== '—' && (
                      <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-mono">
                        JNTU ID: {profile.jntuId}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen size={14} className="text-navy-700" /> Department of CSE (AI &amp; ML)
                  </span>
                  {!isLeader && (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-cmr-green-700">
                        <Video size={14} /> {facultyRecordings.length} class recording{facultyRecordings.length !== 1 ? 's' : ''}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-cmr-orange-600">
                        <FileText size={14} /> {facultyResources.length} study material{facultyResources.length !== 1 ? 's' : ''}
                      </span>
                    </>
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
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
              <h2 className="font-bold text-navy-950 font-display mb-3 text-base">About Faculty</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {('bio' in person && (person as { bio: string }).bio) ||
                  `${person.name} is a faculty member in the ${person.department} department at CMR College of Engineering & Technology.`}
              </p>
            </div>
          </div>

          {/* Right: recordings & study materials */}
          <div className="lg:col-span-2">
            {isLeader ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-8 text-center text-slate-500 text-sm">
                Academic recordings are associated with teaching faculty profiles.
                <br />
                <Link to="/faculty" className="mt-3 inline-block font-semibold text-cmr-orange-600 hover:underline">
                  Browse faculty directory →
                </Link>
              </div>
            ) : (
              <div>
                <div className="flex gap-2 mb-6 border-b border-slate-200 pb-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('recordings')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      activeTab === 'recordings'
                        ? 'bg-navy-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-navy-900'
                    }`}
                  >
                    <Video size={15} /> Class Recordings ({facultyRecordings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('materials')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      activeTab === 'materials'
                        ? 'bg-cmr-orange text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-navy-900'
                    }`}
                  >
                    <FileText size={15} /> Study Materials ({facultyResources.length})
                  </button>
                </div>

                {activeTab === 'recordings' ? (
                  Object.keys(bySubject).length === 0 ? (
                    <EmptyState
                      icon="🎥"
                      title="No recordings published yet"
                      message="Class recordings published by this faculty member will appear here organized by subject."
                    />
                  ) : (
                    <div className="space-y-10">
                      {Object.entries(bySubject).map(([subject, recs]) => (
                        <div key={subject}>
                          <h3 className="font-bold text-navy-950 font-display flex items-center gap-2 mb-4 text-lg">
                            <BookOpen size={18} className="text-cmr-orange" />
                            {subject}
                            <span className="text-xs text-slate-500 font-normal">({recs.length} video{recs.length !== 1 ? 's' : ''})</span>
                          </h3>
                          <div className="grid gap-5">
                            {recs.map(r => (
                              <RecordingCard key={r.id} rec={r} highlighted={r.id === targetRecordingId} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : facultyResources.length === 0 ? (
                  <EmptyState
                    icon="📄"
                    title="No study materials published yet"
                    message="PDFs, PowerPoint slides, and lecture notes published by this faculty member will appear here."
                  />
                ) : (
                  <div className="grid sm:grid-cols-2 gap-5">
                    {facultyResources.map(mat => (
                      <StudyMaterialCard
                        key={mat.id}
                        material={mat}
                        department={profile?.department}
                        highlighted={mat.id === targetResourceId}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
