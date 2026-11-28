import { Link } from 'react-router-dom';
import { ArrowUpRight, VideoIcon } from 'lucide-react';
import type { FacultyMember, ClassRecording } from '../../types/portal';

interface Props {
  faculty: FacultyMember;
  recordings: ClassRecording[];
  index: number;
}

export default function FacultyCard({ faculty, recordings, index }: Props) {
  const recordingCount = recordings.filter(r => r.facultyId === faculty.id).length;

  return (
    <Link
      to={`/faculty/${faculty.id}`}
      className="group block bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 overflow-hidden"
      aria-label={`Open profile of ${faculty.name}`}
    >
      {/* Photo */}
      <div className="relative h-48 bg-gradient-to-br from-navy-900 to-navy-800 overflow-hidden">
        <span className="absolute top-3 left-3 z-10 bg-white/15 backdrop-blur-sm text-white text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full">
          {faculty.designation}
        </span>
        <span className="absolute top-3 right-3 z-10 text-white/50 text-xs font-mono">
          {String(index + 1).padStart(2, '0')}
        </span>
        {faculty.image ? (
          <>
            <img
              src={faculty.image}
              alt={faculty.name}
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
              className="img-fallback absolute inset-0 items-center justify-center text-white text-4xl font-bold font-display hidden"
              aria-hidden="true"
            >
              {faculty.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-white text-4xl font-bold font-display">
            {faculty.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-4">
        <h3 className="font-semibold text-navy-950 text-sm leading-snug font-display truncate">{faculty.name}</h3>
        <p className="text-xs text-slate-500 mt-0.5 truncate">{faculty.designation}</p>
        {faculty.qualification && (
          <p className="text-xs text-slate-400 mt-0.5 truncate">{faculty.qualification}</p>
        )}

        <div className="mt-3 flex items-center justify-between">
          {recordingCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">
              <VideoIcon size={10} />
              {recordingCount} recording{recordingCount !== 1 ? 's' : ''}
            </span>
          ) : (
            <span className="text-xs text-slate-300">No recordings yet</span>
          )}
          <span className="flex items-center gap-0.5 text-xs font-medium text-navy-800 opacity-0 group-hover:opacity-100 transition-opacity">
            View profile <ArrowUpRight size={12} />
          </span>
        </div>
      </div>
    </Link>
  );
}
