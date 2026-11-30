import { useState, useMemo } from 'react';
import { FileText, Search, X } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import PublicFooter from '../../components/layout/PublicFooter';
import StudyMaterialCard from '../../components/public/StudyMaterialCard';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { useData } from '../../contexts/DataContext';

export default function StudyMaterialsPage() {
  const { resources, faculty, loading } = useData();

  const [query, setQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [unitFilter, setUnitFilter] = useState('all');
  const [fileTypeFilter, setFileTypeFilter] = useState('all');

  const facultyMap = useMemo(() => new Map(faculty.map(f => [f.id, f])), [faculty]);

  const subjects = useMemo(
    () => ['all', ...Array.from(new Set(resources.map(r => r.subject).filter(Boolean)))],
    [resources]
  );
  const units = useMemo(
    () => ['all', ...Array.from(new Set(resources.map(r => r.unit).filter(Boolean)))],
    [resources]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter(r => {
      const fac = facultyMap.get(r.facultyId);
      if (!fac) return false;
      const matchQuery =
        !q ||
        [r.title, r.subject, r.unit, r.topic, r.description, r.fileType, fac.name, fac.department]
          .join(' ')
          .toLowerCase()
          .includes(q);
      const matchDept = departmentFilter === 'all' || fac.department === departmentFilter;
      const matchSubj = subjectFilter === 'all' || r.subject === subjectFilter;
      const matchFac = facultyFilter === 'all' || r.facultyId === facultyFilter;
      const matchUnit = unitFilter === 'all' || r.unit === unitFilter;
      const matchType = fileTypeFilter === 'all' || r.fileType === fileTypeFilter;
      return matchQuery && matchDept && matchSubj && matchFac && matchUnit && matchType;
    });
  }, [resources, facultyMap, query, departmentFilter, subjectFilter, facultyFilter, unitFilter, fileTypeFilter]);

  const hasFilters =
    Boolean(query.trim()) ||
    departmentFilter !== 'all' ||
    subjectFilter !== 'all' ||
    facultyFilter !== 'all' ||
    unitFilter !== 'all' ||
    fileTypeFilter !== 'all';

  const clearFilters = () => {
    setQuery('');
    setDepartmentFilter('all');
    setSubjectFilter('all');
    setFacultyFilter('all');
    setUnitFilter('all');
    setFileTypeFilter('all');
  };

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <PublicNav />

      {/* Header */}
      <section className="bg-white border-b border-slate-200/80 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-cmr-orange-600">
            <FileText size={13} /> Academic Study Materials
          </span>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold font-display text-navy-950">
            E-Notes, Slides &amp; Reference Documents.
          </h1>
          <p className="mt-2.5 text-slate-600 max-w-2xl text-sm sm:text-base">
            Browse verified PDFs, PowerPoint presentations, and lecture notes published by CSE (AI &amp; ML) faculty.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
            <span className="bg-cmr-orange-50 text-cmr-orange-600 px-3 py-1 rounded-full">
              {resources.length} Published Document{resources.length !== 1 ? 's' : ''}
            </span>
            <span className="bg-cmr-green-50 text-cmr-green-700 px-3 py-1 rounded-full">
              PDF Preview &amp; PPT/PPTX Download
            </span>
          </div>
        </div>
      </section>

      {/* Filters */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-[102px] sm:top-[110px] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Filter by title, topic, subject, or faculty…"
                className="w-full pl-10 pr-8 py-2 text-sm border border-slate-200 rounded-xl bg-ivory focus:bg-white focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 focus:border-cmr-orange"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Clear filter"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-navy-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors shrink-0"
              >
                Clear all filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <select
              value={departmentFilter}
              onChange={e => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-ivory"
            >
              <option value="all">All Departments</option>
              <option value="CSE">CSE</option>
              <option value="AIML">AIML</option>
            </select>

            <select
              value={subjectFilter}
              onChange={e => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-ivory"
            >
              {subjects.map(s => (
                <option key={s} value={s}>{s === 'all' ? 'All Subjects' : s}</option>
              ))}
            </select>

            <select
              value={facultyFilter}
              onChange={e => setFacultyFilter(e.target.value)}
              aria-label="Filter by faculty"
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-ivory"
            >
              <option value="all">All Faculty</option>
              {faculty.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>

            <select
              value={unitFilter}
              onChange={e => setUnitFilter(e.target.value)}
              aria-label="Filter by unit"
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-ivory"
            >
              {units.map(u => (
                <option key={u} value={u}>{u === 'all' ? 'All Units' : u}</option>
              ))}
            </select>

            <select
              value={fileTypeFilter}
              onChange={e => setFileTypeFilter(e.target.value)}
              aria-label="Filter by file type"
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-ivory"
            >
              <option value="all">All File Types</option>
              <option value="PDF">PDF</option>
              <option value="PPT">PPT</option>
              <option value="PPTX">PPTX</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full">
        {loading ? (
          <LoadingSpinner message="Loading study materials…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="📄"
            title="No study materials found"
            message={
              resources.length === 0
                ? 'Published PDFs, PowerPoint slides, and study materials from faculty will appear here.'
                : 'No documents match your current filters.'
            }
            action={hasFilters ? { label: 'Clear filters', onClick: clearFilters } : undefined}
          />
        ) : (
          <>
            <div className="text-xs text-slate-500 mb-5 font-semibold">
              Showing {filtered.length} of {resources.length} study material{resources.length !== 1 ? 's' : ''}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map(mat => {
                const fac = facultyMap.get(mat.facultyId);
                return (
                  <StudyMaterialCard
                    key={mat.id}
                    material={mat}
                    facultyName={fac?.name}
                    department={fac?.department}
                  />
                );
              })}
            </div>
          </>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
