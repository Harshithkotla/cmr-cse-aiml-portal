import { motion } from 'framer-motion';
import { useData } from '../../contexts/DataContext';
import type { LeadershipProfile } from '../../types/portal';

function FeaturedLeaderCard({ profile, accent }: { profile: LeadershipProfile; accent: 'orange' | 'green' }) {
  const accentPill =
    accent === 'orange'
      ? 'bg-cmr-orange-50 text-cmr-orange-600 border-cmr-orange/25'
      : 'bg-cmr-green-50 text-cmr-green-700 border-cmr-green/25';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45 }}
      className="bg-ivory rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all p-6 flex flex-col sm:flex-row gap-6 items-center sm:items-start"
    >
      <div className="w-32 h-36 sm:w-36 sm:h-40 rounded-2xl overflow-hidden border-2 border-white shadow-md shrink-0 bg-navy-900">
        {profile.image ? (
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
        ) : null}
        <div
          className="fallback-initials w-full h-full bg-navy-900 items-center justify-center text-white text-2xl font-bold font-display"
          style={{ display: profile.image ? 'none' : 'flex' }}
        >
          {profile.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
        </div>
      </div>

      <div className="flex-1 text-center sm:text-left min-w-0">
        <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border mb-2 ${accentPill}`}>
          {profile.role}
        </span>
        <h3 className="text-xl font-bold font-display text-navy-950 leading-snug">{profile.name}</h3>
        <p className="text-xs font-semibold text-navy-700 mt-0.5">{profile.designation}</p>
        {profile.qualification && (
          <p className="text-xs text-slate-500 mt-0.5">{profile.qualification}</p>
        )}
        <p className="text-sm text-slate-600 leading-relaxed mt-3 line-clamp-4">{profile.bio}</p>
      </div>
    </motion.div>
  );
}

function DeanCard({ profile }: { profile: LeadershipProfile }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4 }}
      className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col"
    >
      <div className="p-5 flex items-center gap-4 border-b border-slate-100 bg-ivory/60">
        <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-navy-900">
          {profile.image ? (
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
          ) : null}
          <div
            className="fallback-initials w-full h-full bg-navy-900 items-center justify-center text-white text-base font-bold font-display"
            style={{ display: profile.image ? 'none' : 'flex' }}
          >
            {profile.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
          </div>
        </div>
        <div className="min-w-0">
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-cmr-orange-600">
            {profile.role}
          </span>
          <h3 className="font-bold text-navy-950 font-display text-sm leading-snug truncate">{profile.name}</h3>
          <p className="text-[11px] text-slate-500 truncate mt-0.5">{profile.qualification}</p>
        </div>
      </div>
      <div className="p-4 flex-1">
        <p className="text-xs font-medium text-navy-800 mb-1.5">{profile.designation}</p>
        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{profile.bio}</p>
      </div>
    </motion.div>
  );
}

export default function LeadershipSection() {
  const { leadership } = useData();

  if (leadership.length === 0) return null;

  const principal = leadership.find(l => l.category === 'principal');
  const deans = leadership.filter(l => l.category === 'dean');
  const hod = leadership.find(l => l.category === 'hod');

  return (
    <section id="leadership" className="scroll-mt-28 sm:scroll-mt-32 py-16 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-12">
          <span className="text-xs font-bold uppercase tracking-widest text-cmr-orange-600">
            Institutional Leadership
          </span>
          <h2 className="mt-2 text-2xl sm:text-4xl font-bold font-display text-navy-950">
            The people shaping the journey.
          </h2>
          <p className="mt-3 text-slate-600 max-w-2xl mx-auto text-sm sm:text-base">
            Meet the Principal, Deans, and Head of Department guiding the CSE (AI &amp; ML) academic ecosystem.
          </p>
        </div>

        {/* 1. Principal & 3. HOD Prominent Featured Row (or Principal -> Deans -> HOD in strict vertical hierarchy) */}
        {principal && (
          <div className="mb-10">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-3">
              <span>01 &bull; Principal</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
            <div className="max-w-3xl">
              <FeaturedLeaderCard profile={principal} accent="orange" />
            </div>
          </div>
        )}

        {/* 2. Deans */}
        {deans.length > 0 && (
          <div className="mb-10">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-3">
              <span>02 &bull; Deans</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {deans.map(d => (
                <DeanCard key={d.id} profile={d} />
              ))}
            </div>
          </div>
        )}

        {/* 3. Head of Department */}
        {hod && (
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-3">
              <span>03 &bull; Head of Department — CSE (AI &amp; ML)</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
            <div className="max-w-3xl">
              <FeaturedLeaderCard profile={hod} accent="green" />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
