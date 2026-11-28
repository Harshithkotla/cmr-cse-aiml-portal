import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';

export default function PublicFooter() {
  return (
    <footer className="bg-navy-950 text-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Brand */}
        <div className="sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-3 mb-3">
            <img src="/assets/cmr-logo.png" alt="CMR" className="h-10 w-auto brightness-0 invert opacity-90" />
            <div>
              <div className="text-sm font-semibold leading-tight">CSE (AI &amp; ML)</div>
              <div className="text-xs text-navy-100 opacity-60 leading-tight">Faculty Learning Portal</div>
            </div>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            CMR College of Engineering &amp; Technology<br />
            Kandlakoya, Medchal Road, Hyderabad — 501401
          </p>
        </div>

        {/* Explore */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">Explore</h4>
          <ul className="space-y-2">
            {[
              { label: 'Faculty Directory', to: '/faculty' },
              { label: 'Learning Resources', to: '/faculty' },
              { label: 'Teacher Portal', to: '/teacher/login' },
            ].map(item => (
              <li key={item.label}>
                <Link to={item.to} className="text-sm text-slate-300 hover:text-white transition-colors">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Official */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">Official</h4>
          <ul className="space-y-2">
            {[
              { label: 'Official College Website', href: 'https://cmrcet.ac.in/' },
              { label: 'CSE AI & ML Department', href: 'https://cmrcet.ac.in/cse-aiml/' },
              { label: 'Faculty Listing', href: 'https://cmrcet.ac.in/csm-faculty/' },
            ].map(item => (
              <li key={item.label}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-slate-300 hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  {item.label} <ExternalLink size={11} />
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Admin */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">Administration</h4>
          <ul className="space-y-2">
            <li>
              <Link to="/admin/login" className="text-sm text-slate-300 hover:text-white transition-colors">
                Admin Login
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="text-xs text-slate-500">© {new Date().getFullYear()} CMR CSE AI &amp; ML Faculty Learning Portal</span>
          <span className="text-xs text-slate-600">Built with React &bull; Vite &bull; TypeScript &bull; Tailwind CSS</span>
        </div>
      </div>
    </footer>
  );
}
