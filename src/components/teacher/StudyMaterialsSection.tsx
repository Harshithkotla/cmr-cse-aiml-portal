import { useEffect, useRef, useState } from 'react';
import {
  FileText, Upload, AlertTriangle, Check, Edit2, Trash2, Eye, EyeOff,
  ExternalLink, RefreshCw, Loader2, Download
} from 'lucide-react';
import ErrorMessage from '../ui/ErrorMessage';
import { parseApiResponse } from '../../utils/apiResponse';
import type { StudyMaterial, ResourceFileType } from '../../types/portal';

interface Props {
  resources: StudyMaterial[];
  iaConfigured: boolean;
  onRefresh: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

interface RecoveryPayload {
  archiveIdentifier: string;
  archiveUrl: string;
  downloadUrl: string;
  fileName: string;
  fileType: ResourceFileType;
  fileSizeBytes: number;
  fileMd5?: string;
  recoveryToken?: string;
  s3Timeout?: boolean;
}

const RECOVERY_STORAGE_KEY = 'cmr_ia_recovery_v1';
const MAX_BYTES = 4 * 1024 * 1024;

export default function StudyMaterialsSection({ resources, iaConfigured, onRefresh, onToast }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [unit, setUnit] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-2027');

  const [selectedFile, setSelectedFile] = useState<{ name: string; mime: string; base64: string; size: number } | null>(null);
  const [progressMsg, setProgressMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [timeoutWarning, setTimeoutWarning] = useState(false);
  const [recovery, setRecovery] = useState<RecoveryPayload | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(RECOVERY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          title?: string;
          subject?: string;
          unit?: string;
          topic?: string;
          description?: string;
          academicYear?: string;
          recovery?: RecoveryPayload;
        };
        if (parsed.recovery?.archiveIdentifier) {
          setShowForm(true);
          if (parsed.title) setTitle(parsed.title);
          if (parsed.subject) setSubject(parsed.subject);
          if (parsed.unit) setUnit(parsed.unit);
          if (parsed.topic) setTopic(parsed.topic);
          if (parsed.description) setDescription(parsed.description);
          if (parsed.academicYear) setAcademicYear(parsed.academicYear);
          setRecovery(parsed.recovery);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistRecovery = (rec: RecoveryPayload | null) => {
    setRecovery(rec);
    try {
      if (!rec) {
        sessionStorage.removeItem(RECOVERY_STORAGE_KEY);
      } else {
        sessionStorage.setItem(
          RECOVERY_STORAGE_KEY,
          JSON.stringify({ title, subject, unit, topic, description, academicYear, recovery: rec })
        );
      }
    } catch {
      // ignore storage errors
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setTitle('');
    setSubject('');
    setUnit('');
    setTopic('');
    setDescription('');
    setAcademicYear('2026-2027');
    setSelectedFile(null);
    setProgressMsg('');
    setError('');
    setTimeoutWarning(false);
    persistRecovery(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) { setSelectedFile(null); return; }

    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!['.pdf', '.ppt', '.pptx'].includes(ext)) {
      setError('Unsupported file type. Only PDF, PPT, and PPTX files are allowed.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(`File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 4 MB limit.`);
      setSelectedFile(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = ev => {
      const result = String(ev.target?.result ?? '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setSelectedFile({ name: file.name, mime: file.type, base64, size: file.size });
    };
    reader.readAsDataURL(file);
  };

  const startEdit = (mat: StudyMaterial) => {
    setEditingId(mat.id);
    setTitle(mat.title);
    setSubject(mat.subject);
    setUnit(mat.unit);
    setTopic(mat.topic);
    setDescription(mat.description);
    setAcademicYear(mat.academicYear ?? '2026-2027');
    setSelectedFile(null);
    setError('');
    setRecovery(null);
    setShowForm(true);
  };

  const handleSubmit = async (targetStatus: 'published' | 'draft') => {
    if (inFlightRef.current) return;
    setError('');
    setTimeoutWarning(false);
    if (!title.trim() || !subject.trim()) {
      setError('Document title and subject are required.');
      return;
    }
    if (!editingId && !selectedFile) {
      setError('Please select a PDF, PPT, or PPTX file to upload.');
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    try {
      if (editingId) {
        setProgressMsg('Saving metadata updates…');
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
            status: targetStatus,
          }),
        });
        const parsed = await parseApiResponse<{ error?: string }>(res);
        if (!parsed.ok) throw new Error(parsed.errorMessage ?? 'Update failed');
        onToast('Study material updated!');
        resetForm();
        await onRefresh();
        return;
      }

      setProgressMsg('Uploading document to Internet Archive & saving metadata…');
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
          status: targetStatus,
          fileName: selectedFile!.name,
          mimeType: selectedFile!.mime,
          fileBase64: selectedFile!.base64,
        }),
      });
      const parsed = await parseApiResponse<{
        error?: string;
        processingPending?: boolean;
        recovery?: RecoveryPayload;
      }>(res);
      if (!parsed.ok) {
        if (parsed.data?.recovery) persistRecovery(parsed.data.recovery);
        if (parsed.isHtmlError || parsed.status === 504 || parsed.status === 502 || parsed.status === 503) {
          setTimeoutWarning(true);
        }
        throw new Error(parsed.errorMessage ?? 'Upload failed');
      }

      if (parsed.data?.processingPending) {
        onToast(
          'Uploaded to Internet Archive! Saved as Draft while Internet Archive completes curation/scanning (2–10 mins). Click Publish once ready.'
        );
      } else {
        onToast(targetStatus === 'published' ? 'Study material published!' : 'Study material saved as draft!');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
      setProgressMsg('');
    }
  };

  const handleRecoverMetadata = async () => {
    if (!recovery || inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setError('');
    setTimeoutWarning(false);
    setProgressMsg('Retrying GitHub metadata save…');
    try {
      const res = await fetch('/api/teacher/resources/recover', {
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
          status: 'published',
          ...recovery,
        }),
      });
      const parsed = await parseApiResponse<{ error?: string; processingPending?: boolean }>(res);
      if (!parsed.ok) throw new Error(parsed.errorMessage ?? 'Recovery failed');
      if (parsed.data?.processingPending) {
        onToast(
          'Metadata recovered! Saved as Draft while Internet Archive finishes scanning. Click Publish once ready.'
        );
      } else {
        onToast('Metadata recovered and study material published!');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery failed');
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
      setProgressMsg('');
    }
  };

  const toggleStatus = async (mat: StudyMaterial) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setError('');
    try {
      const nextStatus = mat.status === 'published' ? 'draft' : 'published';
      const res = await fetch(`/api/teacher/resources/${mat.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const parsed = await parseApiResponse<{ error?: string }>(res);
      if (!parsed.ok) {
        setError(parsed.errorMessage ?? 'Failed to update status');
        return;
      }
      onToast(nextStatus === 'published' ? 'Study material published.' : 'Study material moved to draft.');
      await onRefresh();
    } finally {
      inFlightRef.current = false;
    }
  };

  const handleDelete = async (id: string) => {
    if (inFlightRef.current) return;
    if (!window.confirm('Delete this study material from the portal?')) return;
    inFlightRef.current = true;
    try {
      const res = await fetch(`/api/teacher/resources/${id}`, { method: 'DELETE', credentials: 'include' });
      const parsed = await parseApiResponse<{ error?: string }>(res);
      if (!parsed.ok) {
        setError(parsed.errorMessage ?? 'Delete failed');
        return;
      }
      onToast('Study material removed.');
      await onRefresh();
    } finally {
      inFlightRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload / Edit Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h2 className="font-semibold text-navy-950 font-display flex items-center gap-2">
            <FileText size={16} className="text-cmr-orange" />
            {editingId ? 'Edit Study Material' : 'Study Materials (PDF, PPT, PPTX)'}
          </h2>
          {!showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1.5 bg-cmr-orange hover:bg-cmr-orange-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
            >
              <Upload size={13} /> Upload Document
            </button>
          )}
        </div>

        {showForm && (
          <div className="p-5 space-y-4">
            {/* Public Access Warning */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex gap-3">
              <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Public Access Notice:</strong> Documents uploaded to Internet Archive may be publicly accessible.
                Do <strong>not</strong> upload confidential college documents, student personal information, restricted examination papers, or materials without publication permission.
              </div>
            </div>

            {!iaConfigured && !editingId && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-700">
                <strong>Server Configuration Required:</strong> Internet Archive S3 credentials (<code>ARCHIVE_S3_ACCESS_KEY</code> and <code>ARCHIVE_S3_SECRET_KEY</code>) are not configured in Netlify environment variables. Uploads will return an error until configured.
              </div>
            )}

            {error && <ErrorMessage message={error} />}

            {timeoutWarning && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Your form data is preserved. Check if the upload already appears in your list before retrying.
                </span>
                <button
                  type="button"
                  onClick={() => onRefresh()}
                  className="inline-flex items-center gap-1.5 bg-amber-700 hover:bg-amber-800 text-white font-semibold px-3 py-1.5 rounded-lg transition-colors"
                >
                  <RefreshCw size={12} /> Refresh Materials List
                </button>
              </div>
            )}

            {recovery && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-900 space-y-2">
                <p>
                  <strong>
                    {recovery.s3Timeout
                      ? 'Pending Internet Archive Upload Check:'
                      : 'Document Saved on Internet Archive:'}
                  </strong>{' '}
                  <a href={recovery.archiveUrl} target="_blank" rel="noopener noreferrer" className="underline">
                    {recovery.archiveUrl}
                  </a>
                </p>
                <p>
                  {recovery.s3Timeout
                    ? 'The upload may have reached Internet Archive before the timeout. Click below to verify the file on Internet Archive and save metadata without uploading again:'
                    : 'Click below to verify the file on Internet Archive and save metadata without re-uploading:'}
                </p>
                <button
                  type="button"
                  onClick={handleRecoverMetadata}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 bg-blue-700 text-white font-semibold px-3.5 py-2 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={12} /> Check Internet Archive & Save
                </button>
              </div>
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={e => setAcademicYear(e.target.value)}
                  placeholder="e.g. 2026-2027"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
                <input
                  type="text"
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  placeholder="e.g. Introduction to Machine Learning"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Brief summary of the notes or presentation…"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 resize-none"
                />
              </div>

              {!editingId && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Document File * (PDF, PPT, PPTX — max 4 MB)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                    onChange={handleFileChange}
                    className="text-sm text-slate-600 file:mr-3 file:py-1.5 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-cmr-orange-50 file:text-cmr-orange-600 hover:file:bg-cmr-orange-100"
                  />
                  {selectedFile && (
                    <p className="mt-1.5 text-xs text-cmr-green-700 font-medium flex items-center gap-1">
                      <Check size={12} /> {selectedFile.name} ({(selectedFile.size / 1024).toFixed(0)} KB)
                    </p>
                  )}
                </div>
              )}
            </div>

            {progressMsg && (
              <div className="flex items-center gap-2 text-xs text-navy-800 bg-navy-50 px-3.5 py-2.5 rounded-xl font-medium">
                <Loader2 size={14} className="animate-spin text-cmr-orange" />
                {progressMsg}
              </div>
            )}

            <div className="flex flex-wrap gap-3 justify-end pt-2">
              <button
                type="button"
                onClick={resetForm}
                disabled={submitting}
                className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSubmit('draft')}
                disabled={submitting}
                className="px-4 py-2 text-sm font-semibold text-navy-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => handleSubmit('published')}
                disabled={submitting}
                className="px-5 py-2 text-sm bg-cmr-green-700 hover:bg-cmr-green text-white font-semibold rounded-xl transition-colors disabled:opacity-50"
              >
                {submitting ? 'Processing…' : editingId ? 'Save & Publish' : 'Publish Material'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Published & Draft Study Materials List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="font-semibold text-navy-950 font-display flex items-center gap-2">
            <FileText size={16} /> Your Study Materials ({resources.length})
          </h2>
        </div>
        <div className="p-5">
          {resources.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">
              No study materials uploaded yet. Click &ldquo;Upload Document&rdquo; to add PDFs or slides.
            </div>
          ) : (
            <div className="space-y-3">
              {resources.map(mat => (
                <div key={mat.id} className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors">
                  <span className="text-[10px] font-bold bg-cmr-orange-50 text-cmr-orange-600 px-2 py-0.5 rounded-full mt-0.5 shrink-0">
                    {mat.fileType}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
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
                      {mat.subject} {mat.unit ? `• ${mat.unit}` : ''} {mat.topic ? `• ${mat.topic}` : ''}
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
                      className="p-1.5 text-slate-400 hover:text-cmr-green-700 rounded-lg transition-colors"
                      title={mat.status === 'published' ? 'Unpublish (move to draft)' : 'Verify on Internet Archive & Publish'}
                    >
                      {mat.status === 'published' ? <EyeOff size={13} /> : <Eye size={13} />}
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
                      title="Delete"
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
