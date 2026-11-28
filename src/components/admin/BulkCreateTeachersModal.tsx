import { useState, useMemo } from 'react';
import { X, Eye, EyeOff, Users, CheckCircle2, AlertCircle } from 'lucide-react';
import { generateBaseUsername, resolveUniqueUsername } from '../../utils/username';
import type { FacultyMember, TeacherAccount } from '../../types/portal';

interface Props {
  faculty: FacultyMember[];
  existingTeachers: TeacherAccount[];
  onClose: () => void;
  onSuccess: (createdCount: number) => void;
}

interface BulkResult {
  created: { id: string; username: string; name: string; facultyId: string }[];
  failed: { facultyId: string; name?: string; reason: string }[];
}

export default function BulkCreateTeachersModal({ faculty, existingTeachers, onClose, onSuccess }: Props) {
  const existingFacultyIds = useMemo(() => new Set(existingTeachers.map(t => t.facultyId)), [existingTeachers]);
  const eligibleFaculty = useMemo(() => faculty.filter(f => !existingFacultyIds.has(f.id)), [faculty, existingFacultyIds]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(eligibleFaculty.map(f => f.id)));
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [autoGenerateUsernames, setAutoGenerateUsernames] = useState(true);
  const [customUsernames, setCustomUsernames] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BulkResult | null>(null);

  // Compute live preview of generated usernames
  const previewUsernames = useMemo(() => {
    const taken = new Set(existingTeachers.map(t => t.username.toLowerCase()));
    const map: Record<string, string> = {};
    for (const f of faculty) {
      if (existingFacultyIds.has(f.id)) continue;
      if (autoGenerateUsernames) {
        const base = generateBaseUsername(f.name);
        map[f.id] = resolveUniqueUsername(base, taken);
      } else {
        map[f.id] = (customUsernames[f.id] ?? generateBaseUsername(f.name)).toLowerCase();
      }
    }
    return map;
  }, [faculty, existingTeachers, existingFacultyIds, autoGenerateUsernames, customUsernames]);

  const allSelected = eligibleFaculty.length > 0 && eligibleFaculty.every(f => selectedIds.has(f.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(eligibleFaculty.map(f => f.id)));
    }
  }

  function toggleOne(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (selectedIds.size === 0) {
      setError('Select at least one faculty member.');
      return;
    }
    if (temporaryPassword.length < 8) {
      setError('Common temporary password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/teachers/bulk', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          facultyIds: Array.from(selectedIds),
          temporaryPassword,
          autoGenerateUsernames,
          ...(autoGenerateUsernames ? {} : { usernames: previewUsernames }),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? 'Bulk account creation failed.');
      }
      setResult({ created: json.created ?? [], failed: json.failed ?? [] });
      setTemporaryPassword('');
      onSuccess((json.created ?? []).length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk creation failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Users size={18} className="text-cmr-orange" />
            <div>
              <h3 className="font-bold font-display text-base">Bulk Create Teacher Accounts</h3>
              <p className="text-xs text-slate-300">
                Link multiple CSE (AI &amp; ML) faculty profiles to teacher accounts with a mandatory first-login password change.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        {result ? (
          <div className="p-6 overflow-y-auto space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-cmr-green-50 border border-cmr-green/30 rounded-xl p-4">
                <div className="flex items-center gap-2 text-cmr-green-700 font-bold text-sm">
                  <CheckCircle2 size={16} /> Created Accounts
                </div>
                <div className="text-2xl font-extrabold font-display text-navy-950 mt-1">{result.created.length}</div>
              </div>
              <div className="bg-cmr-orange-50 border border-cmr-orange/30 rounded-xl p-4">
                <div className="flex items-center gap-2 text-cmr-orange-600 font-bold text-sm">
                  <AlertCircle size={16} /> Skipped / Failed
                </div>
                <div className="text-2xl font-extrabold font-display text-navy-950 mt-1">{result.failed.length}</div>
              </div>
            </div>

            {result.created.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Newly Created Accounts (Share usernames &amp; temporary password securely)
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-ivory border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-3">Faculty Name</th>
                        <th className="py-2 px-3">Username</th>
                        <th className="py-2 px-3">Faculty ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.created.map(c => (
                        <tr key={c.id}>
                          <td className="py-2 px-3 font-medium text-navy-950">{c.name}</td>
                          <td className="py-2 px-3 font-mono text-cmr-green-700 font-semibold">{c.username}</td>
                          <td className="py-2 px-3 font-mono text-slate-500">{c.facultyId}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {result.failed.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-red-600 mb-2">Skipped / Failed</h4>
                <ul className="space-y-1.5 text-xs text-slate-600 bg-red-50/60 border border-red-200 rounded-xl p-3 max-h-40 overflow-y-auto">
                  {result.failed.map((f, i) => (
                    <li key={i}>
                      <strong>{f.name ?? f.facultyId}</strong>: {f.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-xl hover:bg-navy-800 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              {/* Controls */}
              <div className="grid sm:grid-cols-2 gap-4 bg-ivory p-4 rounded-xl border border-slate-200/80">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="bulk-temp-pw">
                    Common Temporary Password * (min 8 chars)
                  </label>
                  <div className="relative">
                    <input
                      id="bulk-temp-pw"
                      type={showPw ? 'text' : 'password'}
                      value={temporaryPassword}
                      onChange={e => setTemporaryPassword(e.target.value)}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Set temporary password"
                      className="w-full px-3.5 py-2 pr-10 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 focus:border-cmr-orange"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(s => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      tabIndex={-1}
                    >
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Teachers will be forced to change this on first login.
                  </p>
                </div>

                <div className="flex flex-col justify-between">
                  <label className="flex items-start gap-2.5 cursor-pointer p-2.5 rounded-xl bg-white border border-slate-200">
                    <input
                      type="checkbox"
                      checked={autoGenerateUsernames}
                      onChange={e => setAutoGenerateUsernames(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <div>
                      <span className="text-xs font-semibold text-navy-950 block">Generate usernames automatically</span>
                      <span className="text-[11px] text-slate-500">
                        Normalizes faculty names &amp; resolves duplicates cleanly.
                      </span>
                    </div>
                  </label>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-slate-600">
                      Selected: <strong>{selectedIds.size}</strong> / {eligibleFaculty.length} eligible
                    </span>
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      disabled={eligibleFaculty.length === 0}
                      className="font-semibold text-cmr-orange-600 hover:underline disabled:opacity-40"
                    >
                      {allSelected ? 'Deselect All' : 'Select All Faculty'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Faculty Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-ivory border-b border-slate-200 text-slate-600 sticky top-0 z-10">
                      <tr>
                        <th className="py-2.5 px-3 w-10">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={toggleSelectAll}
                            disabled={eligibleFaculty.length === 0}
                            aria-label="Select all eligible faculty"
                          />
                        </th>
                        <th className="py-2.5 px-3">Faculty Name</th>
                        <th className="py-2.5 px-3">Generated Username</th>
                        <th className="py-2.5 px-3">Linked Faculty ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {faculty.map(f => {
                        const alreadyExists = existingFacultyIds.has(f.id);
                        const checked = selectedIds.has(f.id);
                        const existingAcc = alreadyExists ? existingTeachers.find(t => t.facultyId === f.id) : null;
                        return (
                          <tr key={f.id} className={alreadyExists ? 'bg-slate-50/70 opacity-60' : checked ? 'bg-cmr-orange-50/30' : ''}>
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={alreadyExists}
                                onChange={() => toggleOne(f.id)}
                                aria-label={`Select ${f.name}`}
                              />
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-medium text-navy-950">{f.name}</div>
                              <div className="text-[10px] text-slate-500">{f.designation}</div>
                            </td>
                            <td className="py-2 px-3">
                              {alreadyExists ? (
                                <span className="text-[11px] font-mono text-slate-500">
                                  @{existingAcc?.username} (already linked)
                                </span>
                              ) : autoGenerateUsernames ? (
                                <span className="font-mono font-semibold text-cmr-green-700">
                                  {previewUsernames[f.id]}
                                </span>
                              ) : (
                                <input
                                  type="text"
                                  value={previewUsernames[f.id] ?? ''}
                                  onChange={e => setCustomUsernames(prev => ({ ...prev, [f.id]: e.target.value }))}
                                  className="px-2 py-1 border border-slate-200 rounded-lg font-mono text-xs w-36"
                                />
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-500">{f.id}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-ivory border-t border-slate-200 flex items-center justify-between shrink-0">
              <span className="text-xs text-slate-500">
                {eligibleFaculty.length === 0 ? 'All faculty already have linked accounts.' : `${selectedIds.size} account(s) will be created.`}
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || selectedIds.size === 0}
                  className="px-5 py-2 text-sm bg-cmr-orange hover:bg-cmr-orange-600 text-white font-semibold rounded-xl transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Creating Accounts…' : `Create All Accounts (${selectedIds.size})`}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
