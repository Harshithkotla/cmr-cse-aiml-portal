import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';

export default function PublicFooter() {
  return (
    <footer className="bg-navy-950 text-white mt-auto relative">
      {/* CMR Orange -> Gold -> Leaf Green top accent bar */}
      <div className="h-1 w-full bg-gradient-to-r from-cmr-orange via-gold-500 to-cmr-green" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Brand */}
        <div className="sm:col-span-2 lg:col-span-1">
          <div className="mb-4">
            <img
              src="/assets/cmr-logo.png"
              alt="CMR College of Engineering & Technology Logo"
              className="h-11 w-auto object-contain block"
            />
          </div>
          <div className="text-sm font-semibold text-white mb-1">
            Department of CSE (AI &amp; ML)
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            CMR College of Engineering &amp; Technology<br />
            Kandlakoya, Medchal Road, Hyderabad — 501401
          </p>
        </div>

        {/* Quick Navigation */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-widest text-cmr-orange mb-4">
            Explore Portal
          </h4>
          <ul className="space-y-2.5">
            {[
              { label: 'Home', to: '/' },
              { label: 'Faculty Directory', to: '/faculty' },
              { label: 'Study Materials', to: '/study-materials' },
              { label: 'Department Vision', to: '/#about' },
            ].map(item => (
              <li key={item.label}>
                <Link to={item.to} className="text-sm text-slate-300 hover:text-white transition-colors">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Official College Links */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-widest text-cmr-green mb-4">
            Official CMRCET
          </h4>
          <ul className="space-y-2.5">
            {[
              { label: 'Official College Website', href: 'https://cmrcet.ac.in/' },
              { label: 'CSE AI & ML Department', href: 'https://cmrcet.ac.in/cse-aiml/' },
              { label: 'Official Faculty Listing', href: 'https://cmrcet.ac.in/csm-faculty/' },
            ].map(item => (
              <li key={item.label}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-slate-300 hover:text-white transition-colors inline-flex items-center gap-1.5"
                >
                  {item.label} <ExternalLink size={12} className="text-slate-400" />
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Portals */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-widest text-gold-400 mb-4">
            Faculty &amp; Admin
          </h4>
          <ul className="space-y-2.5">
            <li>
              <Link to="/teacher/login" className="text-sm text-slate-300 hover:text-white transition-colors">
                Teacher Portal Login
              </Link>
            </li>
            <li>
              <Link to="/admin/login" className="text-sm text-slate-300 hover:text-white transition-colors">
                Administrator Login
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="text-xs text-slate-400">
            © {new Date().getFullYear()} CMR College of Engineering &amp; Technology — CSE (AI &amp; ML) Faculty Learning Portal
          </span>
          <span className="text-xs text-slate-500">
            Academic Excellence &bull; Explore to Invent
          </span>
        </div>
      </div>
    </footer>
  );
}
