import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Users, BookOpen, Video } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import LeadershipSection from '../../components/public/LeadershipSection';
import FacultyCard from '../../components/public/FacultyCard';
import { useData } from '../../contexts/DataContext';

export default function HomePage() {
  const { faculty, recordings, loading } = useData();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const previewFaculty = faculty.slice(0, 8);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNav />

      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white py-24 sm:py-32">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
          <div
            className={`transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
          >
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-1.5 text-xs font-medium mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></span>
              CMR COLLEGE OF ENGINEERING &amp; TECHNOLOGY
            </div>

            <div className="max-w-4xl">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold font-display leading-tight mb-6">
                Learn from the people <br className="hidden sm:block" />
                who <em className="text-gold-400 not-italic">teach it.</em>
              </h1>
              <p className="text-lg sm:text-xl text-navy-100/80 leading-relaxed max-w-2xl mb-10">
                A focused academic hub for CSE (AI &amp; ML) — discover faculty profiles, recorded classroom lectures,
                and the resources you need, all in one place.
              </p>

              <div className="flex flex-wrap gap-4">
                <Link
                  to="/faculty"
                  className="inline-flex items-center gap-2 bg-white text-navy-950 font-semibold px-6 py-3 rounded-xl hover:bg-navy-50 transition-colors text-sm"
                >
                  Explore Faculty <ArrowRight size={16} />
                </Link>
                <a
                  href="#leadership"
                  className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 text-white font-medium px-6 py-3 rounded-xl hover:bg-white/20 transition-colors text-sm"
                >
                  Meet Leadership
                </a>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div
            className={`mt-16 grid grid-cols-3 gap-6 max-w-md transition-all duration-700 delay-200 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
          >
            {[
              { icon: <Users size={18} />, value: faculty.length.toString(), label: 'Faculty' },
              { icon: <Video size={18} />, value: recordings.length.toString(), label: 'Recordings' },
              { icon: <BookOpen size={18} />, value: '24×7', label: 'Open Access' },
            ].map(stat => (
              <div key={stat.label} className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-4 text-center">
                <div className="text-gold-400 flex justify-center mb-1">{stat.icon}</div>
                <div className="text-2xl font-bold font-display">{loading ? '—' : stat.value}</div>
                <div className="text-xs text-navy-100/60">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LEADERSHIP */}
      <LeadershipSection />

      {/* FACULTY PREVIEW */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-gold-600">Faculty</span>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold font-display text-navy-950">Learn with your faculty.</h2>
            </div>
            <Link
              to="/faculty"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:text-navy-600 transition-colors"
            >
              View complete directory <ArrowRight size={14} />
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
              className="inline-flex items-center gap-2 bg-navy-950 text-white font-semibold px-6 py-3 rounded-xl hover:bg-navy-800 transition-colors text-sm"
            >
              View all {faculty.length} faculty members <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ABOUT DEPARTMENT */}
      <section id="about" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-gold-600">About the Department</span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold font-display text-navy-950 leading-tight">
                Building strong AI &amp; ML engineers for the real world.
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed">
                CMR College of Engineering &amp; Technology offers a four-year B.Tech. programme in CSE-AIML. The programme
                is designed to develop problem-solving, analytical and intelligent-solution skills through AI/ML algorithms,
                tools and practical applications.
              </p>
              <div className="mt-6 p-5 bg-navy-50 rounded-xl border border-navy-100">
                <span className="text-xs font-bold uppercase tracking-widest text-navy-700">Vision</span>
                <p className="mt-2 text-sm text-navy-800 leading-relaxed">
                  To evolve as a centre of academic excellence in Computer Science &amp; Engineering with Artificial Intelligence
                  by building a strong teaching and research environment.
                </p>
              </div>
            </div>
            <div className="bg-gradient-to-br from-navy-950 to-navy-800 rounded-2xl p-8 text-white">
              <span className="text-xs font-bold uppercase tracking-widest text-gold-400">Mission</span>
              <ul className="mt-4 space-y-3">
                {[
                  'Offer high-quality graduate programmes in computer science with Artificial Intelligence education.',
                  'Prepare students for professional careers and/or higher studies globally.',
                  'Develop self-learning abilities and professional ethics to serve society.',
                ].map((m, i) => (
                  <li key={i} className="flex gap-3 text-sm text-navy-100/80">
                    <span className="text-gold-400 font-bold flex-shrink-0 mt-0.5">{String(i + 1).padStart(2, '0')}</span>
                    {m}
                  </li>
                ))}
              </ul>
              <Link
                to="/faculty"
                className="mt-6 inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-medium px-5 py-2.5 rounded-xl transition-colors"
              >
                Explore the portal <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* RESOURCE MODEL */}
      <section className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <span className="text-xs font-semibold uppercase tracking-widest text-gold-600">The Learning Layer</span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold font-display text-navy-950">One profile. Every useful resource.</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { n: '01', icon: '🎥', title: 'Recorded Classes', desc: 'Lecture videos organised by subject, unit and date — embedded directly from Internet Archive.' },
              { n: '02', icon: '📄', title: 'Faculty Profiles', desc: 'Each faculty member has a dedicated profile with their designation, qualifications and subjects.' },
              { n: '03', icon: '🔄', title: 'Always Current', desc: 'Teachers publish new recordings directly — they appear instantly on their faculty page.' },
            ].map(item => (
              <div key={item.n} className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
                <div className="text-3xl mb-3">{item.icon}</div>
                <span className="text-xs font-mono text-slate-300">{item.n}</span>
                <h3 className="mt-1 font-semibold text-navy-950 font-display">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
