import { useRef, useState } from 'react';
import {
  FileText, Plus, AlertTriangle, Check, Edit2, Trash2, Eye, EyeOff,
  ExternalLink, Loader2, Download, CheckCircle2
} from 'lucide-react';
import ErrorMessage from '../ui/ErrorMessage';
import { parseApiResponse } from '../../utils/apiResponse';
import type { StudyMaterial, ResourceFileType } from '../../types/portal';

interface Props {
  resources: StudyMaterial[];
  onRefresh: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

interface AvailableFileOption {
  fileName: string;
  fileType: ResourceFileType;
  fileSizeBytes: number;
  format?: string;
}

const VERIFICATION_STEPS = [
  'Checking Internet Archive URL.',
  'Retrieving item metadata.',
  'Checking document files.',
  'Saving material.',
];

export default function StudyMaterialsSection({ resources, onRefresh, onToast }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [unit, setUnit] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [archiveUrl, setArchiveUrl] = useState('');

  const [availableFiles, setAvailableFiles] = useState<AvailableFileOption[]>([]);
  const [selectedFileName, setSelectedFileName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(-1);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [listStatusMsg, setListStatusMsg] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setTitle('');
    setSubject('');
    setUnit('');
    setTopic('');
    setDescription('');
    setAcademicYear('2026-2027');
    setArchiveUrl('');
    setAvailableFiles([]);
    setSelectedFileName('');
    setActiveStepIdx(-1);
    setSuccessMsg('');
    setError('');
  };

  const startEdit = (mat: StudyMaterial) => {
    setEditingId(mat.id);
    setTitle(mat.title);
    setSubject(mat.subject);
    setUnit(mat.unit);
    setTopic(mat.topic);
    setDescription(mat.description);
    setAcademicYear(mat.academicYear ?? '2026-2027');
    setArchiveUrl(mat.archiveUrl);
    setAvailableFiles([]);
    setSelectedFileName('');
    setSuccessMsg('');
    setError('');
    setShowForm(true);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (inFlightRef.current) return;

    setError('');
    setSuccessMsg('');

    if (!title.trim() || !subject.trim()) {
      setError('Document title and subject are required.');
      return;
    }
    if (!editingId && !archiveUrl.trim()) {
      setError('Internet Archive item URL is required.');
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);

    let stepTimer1: number | undefined;
    let stepTimer2: number | undefined;
    let stepTimer3: number | undefined;

    try {
      if (editingId) {
        const res = await fetch(`/api/teacher/resources/${editingId}`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            subject: subject.trim(),
            unit: unit.trim(),
            topic: topic.trim(),
            description: description.trim(),
            academicYear: academicYear.trim(),
          }),
        });
        const parsed = await parseApiResponse<{ error?: string; resource?: StudyMaterial }>(res);
        if (!parsed.ok) throw new Error(parsed.errorMessage ?? 'Update failed');
        const resultingStatus = parsed.data?.resource?.status;
        onToast(resultingStatus === 'published' ? 'Published material metadata updated.' : 'Document saved as draft.');
        resetForm();
        await onRefresh();
        return;
      }

      setActiveStepIdx(0);
      stepTimer1 = window.setTimeout(() => setActiveStepIdx(1), 400);
      stepTimer2 = window.setTimeout(() => setActiveStepIdx(2), 1100);
      stepTimer3 = window.setTimeout(() => setActiveStepIdx(3), 1800);

      const res = await fetch('/api/teacher/resources', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          subject: subject.trim(),
          unit: unit.trim(),
          topic: topic.trim(),
          description: description.trim(),
          academicYear: academicYear.trim(),
          archiveUrl: archiveUrl.trim(),
          ...(selectedFileName ? { selectedFileName } : {}),
        }),
      });

      const parsed = await parseApiResponse<{
        ok?: boolean;
        error?: string;
        requiresFileSelection?: boolean;
        availableFiles?: AvailableFileOption[];
        resource?: StudyMaterial;
      }>(res);

      if (parsed.data?.requiresFileSelection && Array.isArray(parsed.data.availableFiles)) {
        setAvailableFiles(parsed.data.availableFiles);
        setSelectedFileName(parsed.data.availableFiles[0]?.fileName ?? '');
        setActiveStepIdx(-1);
        setError(parsed.errorMessage ?? 'Multiple supported documents found. Please select one file below.');
        return;
      }

      if (!parsed.ok) {
        setActiveStepIdx(-1);
        throw new Error(parsed.errorMessage ?? 'Failed to verify and add study material.');
      }

      setActiveStepIdx(4);
      setSuccessMsg('Document saved as draft. Click Publish in Your Study Materials below when you are ready to make it public.');
      onToast('Document saved as draft.');
      await onRefresh();
      setAvailableFiles([]);
      setSelectedFileName('');
      setTitle('');
      setSubject('');
      setUnit('');
      setTopic('');
      setDescription('');
      setArchiveUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      if (stepTimer1) window.clearTimeout(stepTimer1);
      if (stepTimer2) window.clearTimeout(stepTimer2);
      if (stepTimer3) window.clearTimeout(stepTimer3);
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const toggleStatus = async (mat: StudyMaterial) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const nextStatus = mat.status === 'published' ? 'draft' : 'published';
    setTogglingId(mat.id);
    setListError('');
    setListStatusMsg(nextStatus === 'published' ? 'Verifying Internet Archive document...' : 'Updating status...');
    try {
      const res = await fetch(`/api/teacher/resources/${mat.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const parsed = await parseApiResponse<{ error?: string; resource?: StudyMaterial }>(res);
      if (!parsed.ok) {
        const reason = parsed.errorMessage ?? 'Verification or server save failed';
        setListError(nextStatus === 'published' ? `Unable to publish: ${reason}.` : reason);
        return;
      }
      if (nextStatus === 'published' && parsed.data?.resource?.status !== 'published') {
        setListError('Unable to publish: server did not confirm published status.');
        return;
      }
      await onRefresh();
      onToast(nextStatus === 'published' ? 'Study material published successfully!' : 'Document saved as draft.');
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Network error';
      setListError(nextStatus === 'published' ? `Unable to publish: ${reason}.` : reason);
    } finally {
      inFlightRef.current = false;
      setTogglingId(null);
      setListStatusMsg('');
    }
  };

  const handleDelete = async (id: string) => {
    if (inFlightRef.current) return;
    if (!window.confirm('Remove this study material from the portal? The file on Internet Archive will not be deleted.')) return;
    inFlightRef.current = true;
    setListError('');
    try {
      const res = await fetch(`/api/teacher/resources/${id}`, { method: 'DELETE', credentials: 'include' });
      const parsed = await parseApiResponse<{ error?: string }>(res);
      if (!parsed.ok) {
        setListError(parsed.errorMessage ?? 'Delete failed');
        return;
      }
      onToast('Study material removed from portal.');
      await onRefresh();
    } finally {
      inFlightRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      {/* Add / Edit Study Material Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h2 className="font-semibold text-navy-950 font-display flex items-center gap-2">
            <FileText size={16} className="text-cmr-orange" />
            {editingId ? 'Edit Study Material' : 'Add Study Material from Internet Archive'}
          </h2>
          {!showForm && (
            <button
              type="button"
              onClick={() => {
                setSuccessMsg('');
                setError('');
                setShowForm(true);
              }}
              className="inline-flex items-center gap-1.5 bg-cmr-orange hover:bg-cmr-orange-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
            >
              <Plus size={14} /> Add Study Material
            </button>
          )}
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="p-5 space-y-5">
            {/* Public Access & Copyright Warning */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex gap-3">
              <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Public Access Notice:</strong> Documents uploaded to Internet Archive are publicly accessible.
                Do <strong>not</strong> upload confidential college documents, student personal information, restricted examination papers, or materials without publication permission.
              </div>
            </div>

            {!editingId && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-navy-900">
                      Step 1: Upload your document to Internet Archive
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Use your own Internet Archive account to upload PDF, PPT, or PPTX files.
                    </p>
                  </div>
                  <a
                    href="https://archive.org/upload/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
                  >
                    <ExternalLink size={13} /> Open Internet Archive Upload
                  </a>
                </div>
                <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside">
                  <li>Visit <a href="https://archive.org/upload/" target="_blank" rel="noopener noreferrer" className="text-cmr-orange-600 underline">https://archive.org/upload/</a></li>
                  <li>Sign in to your Internet Archive account.</li>
                  <li>Upload your PDF, PPT or PPTX.</li>
                  <li>Wait until the item page becomes accessible.</li>
                  <li>Copy the item&apos;s Internet Archive URL (<code>https://archive.org/details/...</code>).</li>
                  <li>Return here and submit the URL below.</li>
                </ol>
              </div>
            )}

            {error && <ErrorMessage message={error} />}

            {successMsg && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {(submitting || activeStepIdx >= 0) && !editingId && !successMsg && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-2">
                <div className="text-xs font-semibold text-navy-900 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin text-cmr-orange" />
                  <span>Verifying Internet Archive item…</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-1.5 text-[11px]">
                  {VERIFICATION_STEPS.map((label, idx) => {
                    const done = idx < activeStepIdx;
                    const current = idx === activeStepIdx;
                    return (
                      <div
                        key={label}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg ${
                          current ? 'bg-white font-semibold text-navy-950' : done ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {done ? (
                          <Check size={12} className="text-emerald-600 shrink-0" />
                        ) : current ? (
                          <Loader2 size={12} className="animate-spin text-cmr-orange shrink-0" />
                        ) : (
                          <span className="w-3 h-3 rounded-full border border-slate-300 shrink-0" />
                        )}
                        <span>{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-4">
              {!editingId && (
                <h3 className="text-xs font-bold uppercase tracking-wider text-navy-900">
                  Step 2: Submit your document details
                </h3>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Document Title *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Machine Learning Unit 1 Notes"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject *</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder="e.g. Machine Learning"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit / Module</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={e => setUnit(e.target.value)}
                    placeholder="e.g. Unit 1"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
                  <input
                    type="text"
                    value={topic}
                    onChange={e => setTopic(e.target.value)}
                    placeholder="e.g. Supervised Learning"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={e => setAcademicYear(e.target.value)}
                    placeholder="2026-2027"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                  />
                </div>
                {!editingId && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Internet Archive Item URL *
                    </label>
                    <input
                      type="url"
                      value={archiveUrl}
                      onChange={e => {
                        setArchiveUrl(e.target.value);
                        setAvailableFiles([]);
                        setSelectedFileName('');
                      }}
                      placeholder="https://archive.org/details/machine-learning-unit-1-notes"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                    />
                  </div>
                )}
              </div>

              {availableFiles.length > 1 && !editingId && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-semibold text-amber-950">
                    Multiple supported document files were found in this Internet Archive item. Select the file to link:
                  </p>
                  <div className="space-y-1.5">
                    {availableFiles.map(f => (
                      <label
                        key={f.fileName}
                        className="flex items-center gap-2.5 text-xs bg-white px-3 py-2 rounded-lg border border-amber-200 cursor-pointer hover:border-cmr-orange"
                      >
                        <input
                          type="radio"
                          name="ia-selected-file"
                          value={f.fileName}
                          checked={selectedFileName === f.fileName}
                          onChange={() => setSelectedFileName(f.fileName)}
                        />
                        <span className="font-semibold text-navy-900">{f.fileName}</span>
                        <span className="text-[10px] font-bold bg-cmr-orange-50 text-cmr-orange-600 px-2 py-0.5 rounded-full">
                          {f.fileType}
                        </span>
                        {f.fileSizeBytes > 0 && (
                          <span className="text-slate-400 ml-auto">
                            {(f.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Brief overview of the study material…"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={submitting}
                  className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm bg-cmr-green-700 hover:bg-cmr-green text-white font-semibold rounded-xl transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  {editingId ? 'Save Changes' : 'Verify & Add Study Material'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Study Materials List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="font-semibold text-navy-950 font-display flex items-center gap-2">
            <FileText size={16} /> Your Study Materials ({resources.length})
          </h2>
        </div>
        <div className="p-5 space-y-3">
          {listError && <ErrorMessage message={listError} />}
          {listStatusMsg && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-navy-900 flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-cmr-orange shrink-0" />
              <span>{listStatusMsg}</span>
            </div>
          )}
          {resources.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">
              No study materials added yet. Click &ldquo;Add Study Material&rdquo; to link a PDF, PPT, or PPTX from Internet Archive.
            </div>
          ) : (
            <div className="space-y-3">
              {resources.map(mat => (
                <div key={mat.id} className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors">
                  <span className="text-[10px] font-bold bg-cmr-orange-50 text-cmr-orange-600 px-2 py-0.5 rounded-full mt-0.5 shrink-0">
                    {mat.fileType}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-navy-950 truncate">{mat.title}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          mat.status === 'published' ? 'bg-cmr-green-50 text-cmr-green-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {mat.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {mat.subject} {mat.unit ? `• ${mat.unit}` : ''} {mat.fileName ? `• ${mat.fileName}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={mat.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 text-slate-400 hover:text-cmr-orange-600 rounded-lg transition-colors"
                      title="Download file"
                    >
                      <Download size={13} />
                    </a>
                    <a
                      href={mat.archiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg transition-colors"
                      title="Open on Internet Archive"
                    >
                      <ExternalLink size={13} />
                    </a>
                    <button
                      type="button"
                      onClick={() => toggleStatus(mat)}
                      disabled={togglingId === mat.id}
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors disabled:opacity-50 ${
                        mat.status === 'published'
                          ? 'bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-700'
                          : 'bg-cmr-green-700 text-white hover:bg-cmr-green'
                      }`}
                      title={mat.status === 'published' ? 'Unpublish (move to draft)' : 'Verify on Internet Archive & Publish'}
                    >
                      {togglingId === mat.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : mat.status === 'published' ? (
                        <EyeOff size={12} />
                      ) : (
                        <Eye size={12} />
                      )}
                      <span>{mat.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(mat)}
                      className="p-1.5 text-slate-400 hover:text-navy-700 rounded-lg transition-colors"
                      title="Edit metadata"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(mat.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                      title="Delete from portal"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
