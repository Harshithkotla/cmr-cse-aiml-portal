import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { runUniversalSearch, type UniversalSearchOutput } from '../../utils/universalSearch';
import UniversalSearchResults from './UniversalSearchResults';

interface Props {
  value?: string;
  onChange?: (val: string) => void;
  onResultsChange?: (results: UniversalSearchOutput) => void;
  showDropdown?: boolean;
  compact?: boolean;
  className?: string;
}

export default function UniversalSearchBar({
  value,
  onChange,
  onResultsChange,
  showDropdown = true,
  compact = false,
  className = '',
}: Props) {
  const { faculty, subjects, recordings, resources, loading: dataLoading } = useData();
  const [internalValue, setInternalValue] = useState(value ?? '');
  const query = value !== undefined ? value : internalValue;

  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const setQuery = (next: string) => {
    if (onChange) onChange(next);
    else setInternalValue(next);
  };

  useEffect(() => {
    if (query === debouncedQuery) {
      setIsDebouncing(false);
      return;
    }
    setIsDebouncing(true);
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      setIsDebouncing(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [query, debouncedQuery]);

  const results = useMemo(
    () => runUniversalSearch(debouncedQuery, { faculty, subjects, recordings, resources }),
    [debouncedQuery, faculty, subjects, recordings, resources]
  );

  useEffect(() => {
    onResultsChange?.(results);
  }, [results, onResultsChange]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const hasQuery = debouncedQuery.trim().length > 0;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <Search
          size={compact ? 14 : 16}
          className={`absolute ${compact ? 'left-3' : 'left-3.5'} top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none`}
        />
        <input
          type="search"
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            if (showDropdown) setOpen(true);
          }}
          onFocus={() => {
            if (showDropdown && query.trim()) setOpen(true);
          }}
          onKeyDown={e => {
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="Search faculty, subjects, topics, recordings..."
          aria-label="Search faculty, subjects, topics, recordings"
          className={`w-full border border-slate-200 rounded-xl bg-ivory focus:bg-white focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 focus:border-cmr-orange transition-colors ${
            compact ? 'pl-8 pr-8 py-1.5 text-xs' : 'pl-10 pr-16 py-2.5 text-sm'
          }`}
        />
        <div className={`absolute ${compact ? 'right-2.5' : 'right-3'} top-1/2 -translate-y-1/2 flex items-center gap-1.5`}>
          {(isDebouncing || dataLoading) && (
            <Loader2 size={13} className="text-cmr-orange animate-spin" aria-label="Searching" />
          )}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDebouncedQuery('');
                setOpen(false);
              }}
              className="text-slate-400 hover:text-slate-700 p-0.5 rounded"
              aria-label="Clear search"
            >
              <X size={compact ? 13 : 15} />
            </button>
          )}
        </div>
      </div>

      {/* Live grouped dropdown suggestions */}
      {showDropdown && open && hasQuery && (
        <div
          className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 max-h-[70vh] overflow-y-auto"
          role="region"
          aria-label="Universal search suggestions"
        >
          <div className="px-4 py-2 bg-ivory border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold sticky top-0 z-10">
            <span>
              {results.totalCount} result{results.totalCount !== 1 ? 's' : ''} for &ldquo;{debouncedQuery.trim()}&rdquo;
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              Close
            </button>
          </div>
          <UniversalSearchResults
            results={results}
            compact
            onSelect={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
