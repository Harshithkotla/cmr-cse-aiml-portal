import { useData } from '../../contexts/DataContext';
import type { LeadershipProfile } from '../../types/portal';

function LeaderCard({ profile }: { profile: LeadershipProfile }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden hover:shadow-md transition-shadow duration-300">
      <div className="bg-gradient-to-br from-navy-950 to-navy-800 p-6 flex flex-col items-center text-center gap-3">
        <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-white/20 shadow-lg">
          <img
            src={profile.image}
            alt={profile.name}
            className="w-full h-full object-cover object-top"
            loading="lazy"
            onError={e => {
              const t = e.currentTarget;
              t.style.display = 'none';
              const fb = t.parentElement?.querySelector('.fallback-initials') as HTMLElement | null;
              if (fb) fb.style.display = 'flex';
            }}
          />
          <div
            className="fallback-initials w-full h-full bg-navy-700 items-center justify-center text-white text-2xl font-bold font-display hidden"
            aria-hidden="true"
          >
            {profile.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
          </div>
        </div>
        <div>
          <span className="inline-block text-[10px] font-semibold uppercase tracking-widest text-gold-400 mb-1">
            {profile.role}
          </span>
          <h3 className="text-white font-bold text-lg font-display leading-tight">{profile.name}</h3>
          <p className="text-navy-100/70 text-xs mt-0.5">{profile.qualification}</p>
        </div>
      </div>
      <div className="p-5">
        <p className="text-xs text-slate-500 mb-1 font-medium uppercase tracking-wide">{profile.designation}</p>
        <p className="text-sm text-slate-600 leading-relaxed line-clamp-4">{profile.bio}</p>
      </div>
    </div>
  );
}

export default function LeadershipSection() {
  const { leadership } = useData();

  const principal = leadership.find(l => l.category === 'principal');
  const deans = leadership.filter(l => l.category === 'dean');
  const hod = leadership.find(l => l.category === 'hod');

  return (
    <section id="leadership" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-14">
          <span className="text-xs font-semibold uppercase tracking-widest text-gold-600">Leadership</span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold font-display text-navy-950">
            The people shaping the journey.
          </h2>
          <p className="mt-3 text-slate-500 max-w-2xl mx-auto text-sm sm:text-base">
            Meet the Principal, Deans and Head of Department guiding the academic ecosystem of CSE AI &amp; ML.
          </p>
        </div>

        {/* Principal */}
        {principal && (
          <div className="mb-10">
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-3">
              <span>Principal</span>
              <div className="flex-1 h-px bg-slate-200"></div>
            </div>
            <div className="max-w-sm">
              <LeaderCard profile={principal} />
            </div>
          </div>
        )}

        {/* Deans */}
        {deans.length > 0 && (
          <div className="mb-10">
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-3">
              <span>Deans</span>
              <div className="flex-1 h-px bg-slate-200"></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {deans.map(d => <LeaderCard key={d.id} profile={d} />)}
            </div>
          </div>
        )}

        {/* HOD */}
        {hod && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-3">
              <span>Head of Department</span>
              <div className="flex-1 h-px bg-slate-200"></div>
            </div>
            <div className="max-w-sm">
              <LeaderCard profile={hod} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
