import { useState, useMemo, useCallback } from 'react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import FacultyCard from '../../components/public/FacultyCard';
import UniversalSearchBar from '../../components/search/UniversalSearchBar';
import UniversalSearchResults from '../../components/search/UniversalSearchResults';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { useData } from '../../contexts/DataContext';
import type { UniversalSearchOutput } from '../../utils/universalSearch';

export default function FacultyDirectoryPage() {
  const { faculty, recordings, loading } = useData();
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<UniversalSearchOutput | null>(null);
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [designationFilter, setDesignationFilter] = useState('all');

  const handleResultsChange = useCallback((res: UniversalSearchOutput) => {
    setSearchResults(res);
  }, []);

  const departments = useMemo(
    () => ['all', ...Array.from(new Set(faculty.map(f => f.department).filter(Boolean)))],
    [faculty]
  );

  const designations = useMemo(
    () => ['all', ...Array.from(new Set(faculty.map(f => f.designation).filter(Boolean)))],
    [faculty]
  );

  const filtered = useMemo(() => {
    return faculty.filter(f => {
      const matchDept = departmentFilter === 'all' || f.department === departmentFilter;
      const matchDesig = designationFilter === 'all' || f.designation === designationFilter;
      return matchDept && matchDesig;
    });
  }, [faculty, departmentFilter, designationFilter]);

  const isSearching = Boolean(search.trim());
  const hasFilters = isSearching || departmentFilter !== 'all' || designationFilter !== 'all';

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
            Search across faculty profiles, subjects, units, topics, and published classroom recordings.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
            <span className="bg-cmr-orange-50 text-cmr-orange-600 px-3 py-1 rounded-full">
              {faculty.length} Faculty Profiles
            </span>
            <span className="bg-cmr-green-50 text-cmr-green-700 px-3 py-1 rounded-full">
              {recordings.length} Recorded Classes
            </span>
            <span className="bg-navy-50 text-navy-800 px-3 py-1 rounded-full">
              Universal Academic Search
            </span>
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-[102px] sm:top-[110px] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row gap-3">
          <UniversalSearchBar
            value={search}
            onChange={setSearch}
            onResultsChange={handleResultsChange}
            showDropdown={false}
            className="flex-1"
          />
          {!isSearching && (
            <>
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
            </>
          )}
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

      {/* Results / Directory Grid */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full">
        {loading ? (
          <LoadingSpinner message="Loading faculty…" />
        ) : isSearching && searchResults ? (
          <div>
            <div className="text-xs text-slate-500 mb-6 font-semibold">
              Found {searchResults.totalCount} result{searchResults.totalCount !== 1 ? 's' : ''} for &ldquo;{searchResults.query.trim()}&rdquo;
            </div>
            <UniversalSearchResults results={searchResults} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="🔍"
            title="No faculty found"
            message="Try a different department, designation, or clear your filters."
            action={{ label: 'Clear filters', onClick: () => { setSearch(''); setDepartmentFilter('all'); setDesignationFilter('all'); } }}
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
