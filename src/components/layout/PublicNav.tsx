import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Menu, X, GraduationCap } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import UniversalSearchBar from '../search/UniversalSearchBar';

const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'Faculty', to: '/faculty' },
  { label: 'Study Materials', to: '/study-materials' },
  { label: 'About', to: '/#about' },
];

export default function PublicNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/' && !location.hash;
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === to.slice(1);
    return location.pathname.startsWith(to);
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs">
      {/* Top institutional ribbon */}
      <div className="bg-navy-900 text-white text-[11px] sm:text-xs py-1.5 px-4 text-center flex items-center justify-center gap-2">
        <span className="inline-block w-2 h-2 rounded-full bg-cmr-green shrink-0" />
        <span className="font-medium tracking-wide truncate">
          CMR College of Engineering &amp; Technology &bull; Department of CSE (AI &amp; ML)
        </span>
        <span className="hidden md:inline text-white/65">&bull; Open Academic Learning Portal</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-18 sm:h-20 gap-4">
        {/* Brand with genuine CMR Logo in high-contrast navy badge */}
        <Link
          to="/"
          className="flex items-center gap-3 min-w-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-cmr-orange rounded-xl"
          aria-label="CMR CSE AI & ML Faculty Learning Portal"
        >
          <div className="bg-navy-900 px-3 py-1.5 rounded-xl shadow-sm border border-navy-800/40 shrink-0 transition-transform duration-200 group-hover:scale-[1.02]">
            <img
              src="/assets/cmr-logo.png"
              alt="CMR College of Engineering & Technology Logo"
              className="h-9 sm:h-10 w-auto object-contain block"
            />
          </div>
          <div className="hidden sm:block min-w-0">
            <div className="text-xs font-bold text-navy-900 leading-tight truncate">
              Department of CSE <span className="text-cmr-orange-600">(AI &amp; ML)</span>
            </div>
            <div className="text-[11px] text-slate-600 font-medium leading-tight truncate mt-0.5">
              Faculty Learning &amp; Academic Resources Portal
            </div>
          </div>
        </Link>

        {/* Desktop navigation */}
        <div className="hidden md:flex items-center gap-5 flex-1 justify-end">
          <UniversalSearchBar compact className="w-60 lg:w-72" />
          <nav className="flex items-center gap-6 shrink-0" aria-label="Primary navigation">
          {navLinks.map(link => {
            const active = isActive(link.to);
            return (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => {
                  if (link.to === '/' && location.pathname === '/' && !location.hash) {
                    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    window.scrollTo({ top: 0, left: 0, behavior: reduced ? 'auto' : 'smooth' });
                  }
                }}
                className={`relative py-2 text-sm font-semibold transition-colors ${
                  active ? 'text-cmr-orange-600' : 'text-slate-700 hover:text-navy-900'
                }`}
              >
                {link.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-cmr-orange"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
              </Link>
            );
          })}

          <Link
            to="/teacher/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-cmr-green-700 bg-cmr-green-50 hover:bg-cmr-green-100 border border-cmr-green/30 px-4 py-2 rounded-xl transition-colors"
          >
            <GraduationCap size={15} />
            Teacher Login
          </Link>
        </nav>
        </div>

        {/* Mobile menu button */}
        <button
          onClick={() => setOpen(o => !o)}
          className="md:hidden p-2.5 rounded-xl text-navy-900 hover:bg-slate-100 transition-colors"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={open}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden overflow-hidden border-t border-slate-200 bg-white"
          >
            <div className="px-4 py-4 flex flex-col gap-2">
              <UniversalSearchBar compact className="mb-2" />
              {navLinks.map(link => {
                const active = isActive(link.to);
                return (
                  <Link
                    key={link.label}
                    to={link.to}
                    onClick={() => {
                      setOpen(false);
                      if (link.to === '/' && location.pathname === '/' && !location.hash) {
                        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                        window.scrollTo({ top: 0, left: 0, behavior: reduced ? 'auto' : 'smooth' });
                      }
                    }}
                    className={`px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-cmr-orange-50 text-cmr-orange-600'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <Link
                to="/teacher/login"
                onClick={() => setOpen(false)}
                className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-cmr-green-700 bg-cmr-green-50 border border-cmr-green/30"
              >
                <GraduationCap size={16} />
                Teacher Login
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
