import { useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import FacultyCard from '../../components/public/FacultyCard';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { useData } from '../../contexts/DataContext';

export default function FacultyDirectoryPage() {
  const { faculty, recordings, loading } = useData();
  const [search, setSearch] = useState('');
  const [designationFilter, setDesignationFilter] = useState('all');

  const designations = useMemo(
    () => ['all', ...Array.from(new Set(faculty.map(f => f.designation).filter(Boolean)))],
    [faculty]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return faculty.filter(f => {
      const matchSearch = !q || [f.name, f.designation, f.qualification, f.jntuId, ...(f.subjects ?? [])].join(' ').toLowerCase().includes(q);
      const matchDesig = designationFilter === 'all' || f.designation === designationFilter;
      return matchSearch && matchDesig;
    });
  }, [faculty, search, designationFilter]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicNav />

      {/* Page header */}
      <section className="bg-gradient-to-br from-navy-950 to-navy-800 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <span className="text-xs font-semibold uppercase tracking-widest text-gold-400">Faculty Directory</span>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold font-display">Meet the academic team.</h1>
          <p className="mt-3 text-navy-100/70 max-w-xl text-sm sm:text-base">
            Explore faculty profiles, expertise and the recorded lectures attached to each profile.
          </p>
          <div className="mt-5 flex flex-wrap gap-5 text-sm text-navy-100/60">
            <span><strong className="text-white">{faculty.length}</strong> Faculty profiles</span>
            <span><strong className="text-white">{recordings.length}</strong> Recorded classes</span>
            <span><strong className="text-white">Open</strong> access to all resources</span>
          </div>
        </div>
      </section>

      {/* Filters */}
      <div className="bg-white border-b border-slate-200 sticky top-[57px] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, designation, subject…"
              className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 bg-slate-50"
            />
          </div>
          <select
            value={designationFilter}
            onChange={e => setDesignationFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 min-w-[200px]"
          >
            {designations.map(d => (
              <option key={d} value={d}>{d === 'all' ? 'All designations' : d}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full">
        {loading ? (
          <LoadingSpinner message="Loading faculty…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="🔍"
            title="No faculty found"
            message="Try a different name, designation or clear your search."
            action={{ label: 'Clear filters', onClick: () => { setSearch(''); setDesignationFilter('all'); } }}
          />
        ) : (
          <>
            <div className="text-xs text-slate-400 mb-5 font-medium">
              Showing {filtered.length} of {faculty.length} faculty members
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {filtered.map((f) => (
                <FacultyCard key={f.id} faculty={f} recordings={recordings} index={faculty.indexOf(f)} />
              ))}
            </div>
          </>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
