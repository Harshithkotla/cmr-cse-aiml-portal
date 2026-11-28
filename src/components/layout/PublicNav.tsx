import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'Faculty', to: '/faculty' },
  { label: 'Resources', to: '/faculty' },
  { label: 'About', to: '/#about' },
];

export default function PublicNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      {/* Announcement banner */}
      <div className="bg-navy-950 text-white text-xs py-1.5 px-4 text-center">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 mr-2 animate-pulse align-middle"></span>
        CMR CSE AI &amp; ML &bull; Faculty Learning &amp; Academic Resources Portal &bull;
        <span className="ml-1 opacity-70">Open access &bull; Department faculty &amp; recordings</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-3 min-w-0" aria-label="CMR CSE AI & ML Faculty Learning Portal">
          <img
            src="/assets/cmr-logo.png"
            alt="CMR College of Engineering & Technology"
            className="h-10 w-auto flex-shrink-0"
          />
          <div className="hidden sm:block min-w-0">
            <div className="text-xs font-semibold text-navy-900 leading-tight truncate">
              Department of Computer Science &amp; Engineering
            </div>
            <div className="text-xs text-navy-700 leading-tight truncate">
              Artificial Intelligence &amp; Machine Learning
            </div>
            <div className="text-[10px] text-slate-400 leading-tight">Faculty Learning Portal</div>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {navLinks.map(link => (
            <Link
              key={link.to + link.label}
              to={link.to}
              className={`text-sm font-medium transition-colors ${
                location.pathname === link.to
                  ? 'text-navy-900 font-semibold'
                  : 'text-slate-600 hover:text-navy-800'
              }`}
            >
              {link.label}
            </Link>
          ))}
          <Link
            to="/teacher/login"
            className="text-sm font-medium text-slate-500 hover:text-navy-800 transition-colors"
          >
            Teacher Login
          </Link>
        </nav>

        {/* Mobile menu button */}
        <button
          onClick={() => setOpen(o => !o)}
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile nav */}
      {open && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-3 flex flex-col gap-3">
          {navLinks.map(link => (
            <Link
              key={link.label}
              to={link.to}
              onClick={() => setOpen(false)}
              className="text-sm font-medium text-slate-700 py-1"
            >
              {link.label}
            </Link>
          ))}
          <Link
            to="/teacher/login"
            onClick={() => setOpen(false)}
            className="text-sm font-medium text-slate-500 py-1"
          >
            Teacher Login
          </Link>
        </div>
      )}
    </header>
  );
}
