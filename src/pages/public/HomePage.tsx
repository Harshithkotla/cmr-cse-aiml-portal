import { Link } from 'react-router-dom';
import { ArrowRight, Users, BookOpen, Video, PlayCircle, FileText, Layers, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import LeadershipSection from '../../components/public/LeadershipSection';
import FacultyCard from '../../components/public/FacultyCard';
import UniversalSearchBar from '../../components/search/UniversalSearchBar';
import { useData } from '../../contexts/DataContext';

const HERO_LEADERSHIP_PORTRAITS = [
  {
    id: 'hod',
    name: 'Dr. G. Sharada',
    role: 'HOD — CSE (AI & ML)',
    image: '/assets/leadership/hod.jpg',
    to: '/faculty',
  },
  {
    id: 'dean-academics',
    name: 'Dr. S. Kirubakaran',
    role: 'Dean Academics',
    image: '/assets/leadership/dean-academics.jpg',
    to: '/faculty',
  },
];

export default function HomePage() {
  const { leadership, faculty, recordings, loading } = useData();

  const previewFaculty = faculty.slice(0, 8);

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <PublicNav />

      {/* SPLIT-LAYOUT HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-ivory to-ivory border-b border-slate-200/70">
        {/* Subtle institutional orange & green ambient accents */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-cmr-orange/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-cmr-green/10 blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left column */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-7"
            >
              <div className="inline-flex items-center gap-2 bg-cmr-orange-50 border border-cmr-orange/25 text-cmr-orange-600 rounded-full px-3.5 py-1.5 text-xs font-bold tracking-wide mb-5">
                <span className="w-2 h-2 rounded-full bg-cmr-orange" />
                CMR COLLEGE OF ENGINEERING &amp; TECHNOLOGY &bull; CSE (AI &amp; ML)
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold font-display text-navy-950 leading-[1.12] tracking-tight mb-5">
                Learn from the people who{' '}
                <span className="text-cmr-orange">inspire excellence.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mb-6">
                Explore verified CSE (Artificial Intelligence &amp; Machine Learning) faculty profiles,
                discover recorded classroom lectures, and access organized academic resources in one unified portal.
              </p>

              <div className="max-w-xl mb-6">
                <UniversalSearchBar className="shadow-xs" />
              </div>

              <div className="flex flex-wrap items-center gap-3.5 mb-9">
                <Link
                  to="/faculty"
                  className="inline-flex items-center gap-2 bg-cmr-orange hover:bg-cmr-orange-600 text-white font-semibold px-6 py-3 rounded-xl shadow-sm hover:shadow transition-all text-sm"
                >
                  Explore Faculty <ArrowRight size={16} />
                </Link>
                {leadership.length > 0 ? (
                  <a
                    href="#leadership"
                    className="inline-flex items-center gap-2 bg-white hover:bg-navy-50 text-navy-900 border border-slate-300 font-semibold px-6 py-3 rounded-xl transition-colors text-sm"
                  >
                    Meet Our Leadership
                  </a>
                ) : (
                  <a
                    href="#resources"
                    className="inline-flex items-center gap-2 bg-white hover:bg-navy-50 text-navy-900 border border-slate-300 font-semibold px-6 py-3 rounded-xl transition-colors text-sm"
                  >
                    Academic Resources
                  </a>
                )}
              </div>

              {/* Compact Academic Statistics */}
              <div className="grid grid-cols-3 gap-3 sm:gap-5 max-w-lg pt-6 border-t border-slate-200/80">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cmr-orange-50 text-cmr-orange-600 flex items-center justify-center shrink-0">
                    <Users size={18} />
                  </div>
                  <div>
                    <div className="text-xl font-extrabold font-display text-navy-950">
                      {loading ? '—' : faculty.length}
                    </div>
                    <div className="text-xs text-slate-500 font-medium">Faculty</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cmr-green-50 text-cmr-green-700 flex items-center justify-center shrink-0">
                    <Video size={18} />
                  </div>
                  <div>
                    <div className="text-xl font-extrabold font-display text-navy-950">
                      {loading ? '—' : recordings.length}
                    </div>
                    <div className="text-xs text-slate-500 font-medium">Recordings</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-800 flex items-center justify-center shrink-0">
                    <BookOpen size={18} />
                  </div>
                  <div>
                    <div className="text-xl font-extrabold font-display text-navy-950">24×7</div>
                    <div className="text-xs text-slate-500 font-medium">Open Access</div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right column — Editorial Composition using genuine faculty photography */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="lg:col-span-5 relative"
            >
              <div className="relative bg-white rounded-3xl border border-slate-200/90 shadow-lg p-5 sm:p-6">
                {/* Decorative top accent */}
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
                    <Sparkles size={14} className="text-cmr-orange" />
                    CSE (AI &amp; ML) Academic Hub
                  </span>
                  <span className="text-[11px] font-semibold text-cmr-green-700 bg-cmr-green-50 px-2.5 py-0.5 rounded-full">
                    Verified Faculty
                  </span>
                </div>

                {/* 2-Column Portrait Layout: HOD + Dean Academics */}
                <div className="grid grid-cols-2 gap-4">
                  {HERO_LEADERSHIP_PORTRAITS.map(item => (
                    <Link
                      key={item.id}
                      to={item.to}
                      className="group relative rounded-2xl overflow-hidden bg-slate-100 aspect-[3/3.6] border border-slate-200/70 shadow-xs"
                    >
                      <img
                        src={item.image}
                        alt={`${item.name} — ${item.role}`}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/90 via-navy-950/60 to-transparent p-3 pt-10">
                        <div className="text-xs sm:text-sm font-bold text-white truncate">{item.name}</div>
                        <div className="text-[11px] text-amber-200 font-medium truncate">{item.role}</div>
                      </div>
                    </Link>
                  ))}
                </div>

                {/* Floating info bar */}
                <div className="mt-4 flex items-center justify-between bg-ivory rounded-2xl px-4 py-3 border border-slate-200/80">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-cmr-green-50 text-cmr-green-700 flex items-center justify-center shrink-0">
                      <PlayCircle size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-navy-950 truncate">Recorded Classroom Lectures</div>
                      <div className="text-[11px] text-slate-500 truncate">Organized by Faculty &amp; Subject</div>
                    </div>
                  </div>
                  <Link
                    to="/faculty"
                    className="text-xs font-bold text-cmr-orange-600 hover:text-cmr-orange shrink-0 ml-2"
                  >
                    Browse →
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* LEADERSHIP */}
      <LeadershipSection />

      {/* FACULTY PREVIEW */}
      <section className="py-16 sm:py-20 bg-ivory border-t border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="inline-block text-xs font-bold uppercase tracking-widest text-cmr-orange-600">
                Department Faculty
              </span>
              <h2 className="mt-1.5 text-2xl sm:text-4xl font-bold font-display text-navy-950">
                Learn with your faculty.
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-xl">
                Browse CSE (AI &amp; ML) faculty profiles to access their subjects and recorded classroom sessions.
              </p>
            </div>
            <Link
              to="/faculty"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:text-cmr-orange-600 transition-colors shrink-0"
            >
              View complete directory <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {previewFaculty.map((f, i) => (
              <FacultyCard key={f.id} faculty={f} recordings={recordings} index={i} />
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/faculty"
              className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 text-white font-semibold px-7 py-3.5 rounded-xl shadow-sm transition-colors text-sm"
            >
              View all {faculty.length} faculty members <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ACADEMIC RESOURCES SECTION */}
      <section id="resources" className="scroll-mt-28 sm:scroll-mt-32 py-16 sm:py-20 bg-white border-t border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-cmr-green-700">
              Academic Resources
            </span>
            <h2 className="mt-2 text-2xl sm:text-4xl font-bold font-display text-navy-950">
              Structured for focused learning.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Every resource is organized by Faculty, Subject, Unit, and Topic so students can locate the exact lecture they need.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-ivory border border-slate-200/80 p-6 hover:border-cmr-orange/40 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-cmr-orange-50 text-cmr-orange-600 flex items-center justify-center mb-4">
                <PlayCircle size={22} />
              </div>
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="font-bold text-navy-950 font-display text-lg">Video Recordings</h3>
                <span className="text-xs font-semibold bg-cmr-orange-50 text-cmr-orange-600 px-2.5 py-0.5 rounded-full">
                  {recordings.length} Published
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Classroom lectures hosted on Internet Archive and embedded directly inside each faculty member&apos;s subject library.
              </p>
              <Link to="/faculty" className="text-xs font-bold text-cmr-orange-600 hover:underline inline-flex items-center gap-1">
                Browse faculty recordings <ArrowRight size={12} />
              </Link>
            </div>

            <div className="rounded-2xl bg-ivory border border-slate-200/80 p-6 hover:border-cmr-green/40 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-cmr-green-50 text-cmr-green-700 flex items-center justify-center mb-4">
                <Layers size={22} />
              </div>
              <h3 className="font-bold text-navy-950 font-display text-lg mb-1.5">Subject &amp; Unit Organization</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Recordings are grouped by Subject, Unit number, and Topic description with recording dates for quick revision.
              </p>
              <Link to="/faculty" className="text-xs font-bold text-cmr-green-700 hover:underline inline-flex items-center gap-1">
                Explore by faculty <ArrowRight size={12} />
              </Link>
            </div>

            <div className="rounded-2xl bg-ivory border border-slate-200/80 p-6 hover:border-navy-700/40 transition-colors">
              <div className="w-11 h-11 rounded-xl bg-navy-50 text-navy-800 flex items-center justify-center mb-4">
                <FileText size={22} />
              </div>
              <h3 className="font-bold text-navy-950 font-display text-lg mb-1.5">Teacher-Published Updates</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Department faculty publish verified Internet Archive lecture links directly through their secure Teacher Portal.
              </p>
              <Link to="/teacher/login" className="text-xs font-bold text-navy-800 hover:underline inline-flex items-center gap-1">
                Teacher portal access <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT DEPARTMENT */}
      <section id="about" className="scroll-mt-28 sm:scroll-mt-32 py-16 sm:py-20 bg-ivory border-t border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid md:grid-cols-2 gap-10 lg:gap-12 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-cmr-orange-600">
                About the Department
              </span>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold font-display text-navy-950 leading-tight">
                Building strong AI &amp; ML engineers for the real world.
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed text-sm sm:text-base">
                CMR College of Engineering &amp; Technology offers a four-year B.Tech. programme in CSE (AI &amp; ML).
                The programme develops problem-solving, analytical, and intelligent-solution skills through
                AI/ML algorithms, modern tools, and practical engineering applications.
              </p>
              <div className="mt-6 p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
                <span className="text-xs font-bold uppercase tracking-widest text-cmr-green-700">Vision</span>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                  To evolve as a centre of academic excellence in Computer Science &amp; Engineering with Artificial
                  Intelligence by building a strong teaching and research environment.
                </p>
              </div>
            </div>

            <div className="bg-navy-900 rounded-3xl p-7 sm:p-8 text-white shadow-md relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-cmr-orange to-cmr-green" />
              <span className="text-xs font-bold uppercase tracking-widest text-gold-400">Mission</span>
              <ul className="mt-5 space-y-4">
                {[
                  'Offer high-quality graduate programmes in computer science with Artificial Intelligence education.',
                  'Prepare students for professional careers and/or higher studies globally.',
                  'Develop self-learning abilities and professional ethics to serve society.',
                ].map((m, i) => (
                  <li key={i} className="flex gap-3.5 text-sm text-slate-200 leading-relaxed">
                    <span className="text-cmr-orange font-extrabold font-display shrink-0 mt-0.5">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/faculty"
                className="mt-7 inline-flex items-center gap-2 bg-cmr-orange hover:bg-cmr-orange-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors"
              >
                Explore the portal <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
