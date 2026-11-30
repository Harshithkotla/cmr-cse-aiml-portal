import { Link } from 'react-router-dom';
import { ArrowUpRight, Video } from 'lucide-react';
import type { FacultyMember, ClassRecording } from '../../types/portal';

interface Props {
  faculty: FacultyMember;
  recordings: ClassRecording[];
  index: number;
}

export default function FacultyCard({ faculty, recordings, index }: Props) {
  const recordingCount = recordings.filter(r => r.facultyId === faculty.id).length;
  const initials = faculty.name
    .replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();

  return (
    <Link
      to={`/faculty/${faculty.id}`}
      className="group flex flex-col bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-cmr-orange/45 hover:-translate-y-1 transition-all duration-300 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-cmr-orange"
      aria-label={`Open profile of ${faculty.name}`}
    >
      {/* Photo */}
      <div className="relative h-52 bg-gradient-to-br from-navy-900 to-navy-800 overflow-hidden">
        <span className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-xs text-navy-900 text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full shadow-xs">
          {faculty.department || 'CSE'}
        </span>
        <span className="absolute top-3 right-3 z-10 bg-navy-950/60 text-white text-[10px] font-mono px-2 py-0.5 rounded-full">
          #{String(index + 1).padStart(2, '0')}
        </span>
        {faculty.image ? (
          <>
            <img
              src={faculty.image}
              alt={`${faculty.name} — ${faculty.designation}`}
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
              onError={e => {
                const t = e.currentTarget;
                t.style.display = 'none';
                const fb = t.parentElement?.querySelector('.img-fallback') as HTMLElement | null;
                if (fb) fb.style.display = 'flex';
              }}
            />
            <div
              className="img-fallback absolute inset-0 bg-gradient-to-br from-navy-900 to-navy-800 items-center justify-center text-white text-3xl font-bold font-display hidden"
              aria-hidden="true"
            >
              {initials}
            </div>
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-navy-900 to-navy-800 flex flex-col items-center justify-center text-white">
            <span className="text-3xl font-bold font-display">{initials}</span>
            <span className="text-[10px] text-white/60 mt-1 uppercase tracking-wider">CSE (AI &amp; ML)</span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="font-bold text-navy-950 text-sm leading-snug font-display truncate group-hover:text-cmr-orange-600 transition-colors">
            {faculty.name}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 truncate">
            {faculty.designation || `${faculty.department} Department`}
          </p>
          {faculty.qualification && (
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{faculty.qualification}</p>
          )}
          {faculty.subjects && faculty.subjects.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {faculty.subjects.slice(0, 2).map(subj => (
                <span key={subj} className="text-[10px] bg-ivory border border-slate-200 text-slate-600 px-2 py-0.5 rounded-md truncate max-w-[130px]">
                  {subj}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          {recordingCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-cmr-green-700 bg-cmr-green-50 px-2.5 py-0.5 rounded-full font-semibold">
              <Video size={11} />
              {recordingCount} recording{recordingCount !== 1 ? 's' : ''}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">Profile &amp; resources</span>
          )}
          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-cmr-orange-600 group-hover:translate-x-0.5 transition-transform">
            View <ArrowUpRight size={13} />
          </span>
        </div>
      </div>
    </Link>
  );
}
