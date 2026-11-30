import { Link } from 'react-router-dom';
import { User, BookOpen, Video, FileText, PlayCircle, ArrowUpRight, Calendar } from 'lucide-react';
import type { UniversalSearchOutput } from '../../utils/universalSearch';

interface Props {
  results: UniversalSearchOutput;
  onSelect?: () => void;
  compact?: boolean;
}

export default function UniversalSearchResults({ results, onSelect, compact = false }: Props) {
  if (results.totalCount === 0) {
    return (
      <div className="py-10 px-4 text-center">
        <p className="text-sm font-semibold text-navy-950">
          No matching faculty, subjects, or learning resources found.
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Try searching a faculty name, subject, unit (e.g. &ldquo;Unit 1&rdquo;), or topic keyword.
        </p>
      </div>
    );
  }

  const maxItems = compact ? 4 : 50;

  return (
    <div className={compact ? 'divide-y divide-slate-100' : 'space-y-8'}>
      {/* 1. FACULTY */}
      {results.faculty.length > 0 && (
        <section className={compact ? 'p-3' : ''}>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cmr-orange-600 flex items-center gap-1.5">
              <User size={13} /> Faculty ({results.faculty.length})
            </h3>
          </div>
          <div className={compact ? 'space-y-1.5' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5'}>
            {results.faculty.slice(0, maxItems).map(({ item: f, recordingCount }) => (
              <Link
                key={f.id}
                to={`/faculty/${f.id}`}
                onClick={onSelect}
                className="group flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200/80 hover:border-cmr-orange/50 hover:shadow-sm transition-all"
              >
                <div className="w-10 h-10 rounded-full overflow-hidden bg-navy-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {f.image ? (
                    <img src={f.image} alt={f.name} className="w-full h-full object-cover object-top" />
                  ) : (
                    f.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-navy-950 truncate group-hover:text-cmr-orange-600 transition-colors">
                      {f.name}
                    </span>
                    <span className="text-[10px] font-bold bg-cmr-orange-50 text-cmr-orange-600 px-1.5 py-0.5 rounded-full shrink-0">
                      Faculty
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {f.designation || 'Assistant Professor'} &bull; {f.department}
                    {recordingCount > 0 ? ` • ${recordingCount} recording${recordingCount !== 1 ? 's' : ''}` : ''}
                  </div>
                </div>
                <ArrowUpRight size={14} className="text-slate-400 group-hover:text-cmr-orange-600 shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 2. SUBJECTS */}
      {results.subjects.length > 0 && (
        <section className={compact ? 'p-3' : ''}>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-navy-800 flex items-center gap-1.5">
              <BookOpen size={13} /> Subjects ({results.subjects.length})
            </h3>
          </div>
          <div className={compact ? 'space-y-1.5' : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'}>
            {results.subjects.slice(0, maxItems).map(({ item: s, relatedFaculty, relatedRecordings }) => (
              <div
                key={s.id}
                className="p-3.5 rounded-xl bg-white border border-slate-200/80 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-bold text-navy-950 truncate">{s.name}</span>
                    {s.code && (
                      <span className="text-[10px] font-mono font-semibold bg-navy-50 text-navy-800 px-2 py-0.5 rounded-full shrink-0">
                        {s.code}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold bg-navy-50 text-navy-800 px-2 py-0.5 rounded-full shrink-0">
                    Subject
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {relatedRecordings.length} published recording{relatedRecordings.length !== 1 ? 's' : ''}
                  {relatedFaculty.length > 0 ? ` • Faculty: ${relatedFaculty.slice(0, 3).map(f => f.name).join(', ')}` : ''}
                </p>
                {relatedRecordings.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {relatedRecordings.slice(0, 3).map(r => (
                      <Link
                        key={r.id}
                        to={`/faculty/${r.facultyId}?recording=${encodeURIComponent(r.id)}`}
                        onClick={onSelect}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold bg-cmr-green-50 text-cmr-green-700 hover:bg-cmr-green-100 px-2.5 py-1 rounded-lg transition-colors"
                      >
                        <PlayCircle size={12} /> {r.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. CLASS RECORDINGS */}
      {results.recordings.length > 0 && (
        <section className={compact ? 'p-3' : ''}>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cmr-green-700 flex items-center gap-1.5">
              <Video size={13} /> Class Recordings ({results.recordings.length})
            </h3>
          </div>
          <div className={compact ? 'space-y-1.5' : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'}>
            {results.recordings.slice(0, maxItems).map(({ item: r, facultyName }) => (
              <Link
                key={r.id}
                to={`/faculty/${r.facultyId}?recording=${encodeURIComponent(r.id)}`}
                onClick={onSelect}
                className="group flex items-start justify-between gap-3 p-3.5 rounded-xl bg-white border border-slate-200/80 hover:border-cmr-green/50 hover:shadow-sm transition-all"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="text-[10px] font-bold bg-cmr-green-50 text-cmr-green-700 px-2 py-0.5 rounded-full">
                      Recording
                    </span>
                    {r.unit && (
                      <span className="text-[10px] font-semibold bg-cmr-orange-50 text-cmr-orange-600 px-2 py-0.5 rounded-full">
                        {r.unit}
                      </span>
                    )}
                    <span className="text-[11px] font-medium text-slate-500">{r.subject}</span>
                  </div>
                  <div className="text-sm font-bold text-navy-950 truncate group-hover:text-cmr-green-700 transition-colors">
                    {r.title}
                  </div>
                  {r.topic && <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{r.topic}</p>}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-1">
                    {facultyName && <span>{facultyName}</span>}
                    {r.recordingDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={10} /> {r.recordingDate}
                      </span>
                    )}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-cmr-green-700 bg-cmr-green-50 group-hover:bg-cmr-green-700 group-hover:text-white px-2.5 py-1.5 rounded-lg transition-colors shrink-0">
                  <PlayCircle size={13} /> Play Recording
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. LEARNING RESOURCES / STUDY MATERIALS */}
      {results.resources.length > 0 && (
        <section className={compact ? 'p-3' : ''}>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gold-600 flex items-center gap-1.5">
              <FileText size={13} /> Study Materials ({results.resources.length})
            </h3>
          </div>
          <div className={compact ? 'space-y-1.5' : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'}>
            {results.resources.slice(0, maxItems).map(({ item: res, facultyName }) => (
              <Link
                key={res.id}
                to={res.facultyId ? `/faculty/${res.facultyId}?resource=${encodeURIComponent(res.id)}` : '/study-materials'}
                onClick={onSelect}
                className="group block p-3.5 rounded-xl bg-white border border-slate-200/80 hover:border-cmr-orange/50 hover:shadow-sm transition-all"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm font-bold text-navy-950 truncate group-hover:text-cmr-orange-600 transition-colors">
                    {res.title}
                  </span>
                  <span className="text-[10px] font-bold bg-cmr-orange-50 text-cmr-orange-600 px-2 py-0.5 rounded-full shrink-0">
                    {res.type || 'Resource'}
                  </span>
                </div>
                {res.description && <p className="text-xs text-slate-600 line-clamp-2">{res.description}</p>}
                <div className="text-[11px] text-slate-500 mt-1">
                  {[res.subject, res.unit, facultyName].filter(Boolean).join(' • ')}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
