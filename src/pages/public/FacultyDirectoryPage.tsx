import { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import FacultyCard from '../../components/public/FacultyCard';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { useData } from '../../contexts/DataContext';

export default function FacultyDirectoryPage() {
  const { faculty, recordings, loading } = useData();
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [designationFilter, setDesignationFilter] = useState('all');

  const departments = useMemo(
    () => ['all', ...Array.from(new Set(faculty.map(f => f.department).filter(Boolean)))],
    [faculty]
  );

  const designations = useMemo(
    () => ['all', ...Array.from(new Set(faculty.map(f => f.designation).filter(Boolean)))],
    [faculty]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return faculty.filter(f => {
      const matchSearch =
        !q ||
        [f.name, f.department, f.designation, f.qualification, f.jntuId, ...(f.subjects ?? [])]
          .join(' ')
          .toLowerCase()
          .includes(q);
      const matchDept = departmentFilter === 'all' || f.department === departmentFilter;
      const matchDesig = designationFilter === 'all' || f.designation === designationFilter;
      return matchSearch && matchDept && matchDesig;
    });
  }, [faculty, search, departmentFilter, designationFilter]);

  const hasFilters = Boolean(search.trim()) || departmentFilter !== 'all' || designationFilter !== 'all';

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <PublicNav />

      {/* Page header */}
      <section className="bg-white border-b border-slate-200/80 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-cmr-orange-600">
            CSE (AI &amp; ML) Faculty Directory
          </span>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold font-display text-navy-950">
            Meet the academic team.
          </h1>
          <p className="mt-2.5 text-slate-600 max-w-2xl text-sm sm:text-base">
            Explore verified CSE (AI &amp; ML) faculty profiles, subjects handled, and recorded classroom lectures.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
            <span className="bg-cmr-orange-50 text-cmr-orange-600 px-3 py-1 rounded-full">
              {faculty.length} Faculty Profiles
            </span>
            <span className="bg-cmr-green-50 text-cmr-green-700 px-3 py-1 rounded-full">
              {recordings.length} Recorded Classes
            </span>
            <span className="bg-navy-50 text-navy-800 px-3 py-1 rounded-full">
              Open Access
            </span>
          </div>
        </div>
      </section>

      {/* Filters */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-[102px] sm:top-[110px] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, designation, or subject…"
              aria-label="Search faculty"
              className="w-full pl-10 pr-9 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 focus:border-cmr-orange bg-ivory"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <select
            value={departmentFilter}
            onChange={e => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
            className="text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 bg-ivory focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 focus:border-cmr-orange min-w-[160px]"
          >
            {departments.map(d => (
              <option key={d} value={d}>
                {d === 'all' ? 'All departments' : `${d} (${faculty.filter(f => f.department === d).length})`}
              </option>
            ))}
          </select>
          <select
            value={designationFilter}
            onChange={e => setDesignationFilter(e.target.value)}
            aria-label="Filter by designation"
            className="text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 bg-ivory focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 focus:border-cmr-orange min-w-[190px]"
          >
            {designations.map(d => (
              <option key={d} value={d}>{d === 'all' ? 'All designations' : d}</option>
            ))}
          </select>
          {hasFilters && (
            <button
              type="button"
              onClick={() => { setSearch(''); setDepartmentFilter('all'); setDesignationFilter('all'); }}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-navy-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors shrink-0"
            >
              Clear filters
            </button>
          )}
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
            message="Try a different name, designation, or clear your search filters."
            action={{ label: 'Clear filters', onClick: () => { setSearch(''); setDesignationFilter('all'); } }}
          />
        ) : (
          <>
            <div className="text-xs text-slate-500 mb-5 font-semibold">
              Showing {filtered.length} of {faculty.length} faculty members
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {filtered.map(f => (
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
