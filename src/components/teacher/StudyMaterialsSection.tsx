import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText, Upload, AlertTriangle, Check, Edit2, Trash2, Eye, EyeOff,
  ExternalLink, RefreshCw, Loader2, Download, Clock, CheckCircle2, XCircle
} from 'lucide-react';
import ErrorMessage from '../ui/ErrorMessage';
import { parseApiResponse } from '../../utils/apiResponse';
import {
  UPLOAD_STAGES,
  MAX_AUTO_POLL_DURATION_MS,
  getNextPollDelayMs,
  formatElapsedTime,
  loadPersistedRecovery,
  savePersistedRecovery,
  clearPersistedRecovery,
  classifyRecoveryResponse,
  type UploadStageKey,
  type RecoveryPayload,
  type RecoverEndpointResponse,
} from '../../utils/uploadRecovery';
import type { StudyMaterial } from '../../types/portal';

interface Props {
  resources: StudyMaterial[];
  iaConfigured: boolean;
  onRefresh: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

type PanelTone = 'idle' | 'active' | 'delayed' | 'success' | 'error';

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

  // Stage-based upload & automatic recovery status
  const [stageKey, setStageKey] = useState<UploadStageKey>('preparing');
  const [panelTone, setPanelTone] = useState<PanelTone>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [autoPolling, setAutoPolling] = useState(false);
  const [recovery, setRecovery] = useState<RecoveryPayload | null>(null);

  const inFlightRef = useRef(false);
  const pollInFlightRef = useRef(false);
  const pollTimerRef = useRef<number | null>(null);
  const pollStartRef = useRef<number>(0);
  const pollAttemptRef = useRef<number>(0);
  const cancelledRef = useRef(false);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setAutoPolling(false);
  }, []);

  // Elapsed-time counter while upload or automatic polling is active
  useEffect(() => {
    if (panelTone !== 'active' && panelTone !== 'delayed') return;
    if (!pollStartRef.current) pollStartRef.current = Date.now();
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - pollStartRef.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, [panelTone]);

  // Cleanup timer on unmount
  useEffect(() => () => stopPolling(), [stopPolling]);

  const executeRecoveryCheck = useCallback(
    async (
      rec: RecoveryPayload,
      meta: {
        title: string;
        subject: string;
        unit: string;
        topic: string;
        description: string;
        academicYear: string;
        targetStatus: 'published' | 'draft';
      },
      isManual = false
    ) => {
      if (pollInFlightRef.current || cancelledRef.current) return;
      pollInFlightRef.current = true;
      setStageKey('verifying');
      setStatusMessage('Checking document availability and file integrity.');

      try {
        const res = await fetch('/api/teacher/resources/recover', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: meta.title.trim(),
            subject: meta.subject.trim(),
            unit: meta.unit.trim(),
            topic: meta.topic.trim(),
            description: meta.description.trim(),
            academicYear: meta.academicYear.trim(),
            status: meta.targetStatus,
            ...rec,
          }),
        });

        if (cancelledRef.current) return;
        const parsed = await parseApiResponse<RecoverEndpointResponse>(res);
        const outcome = classifyRecoveryResponse(parsed);

        if (outcome.kind === 'saved') {
          setStageKey('saving');
          setStatusMessage('Your document is verified. Saving it to your faculty portal.');
          clearPersistedRecovery();
          stopPolling();
          setRecovery(null);
          setStageKey('saved');
          setPanelTone('success');
          setStatusMessage(outcome.message);
          setError('');
          onToast(outcome.message);
          await onRefresh();
          return;
        }

        if (outcome.kind === 'already_saved') {
          clearPersistedRecovery();
          stopPolling();
          setRecovery(null);
          setStageKey('saved');
          setPanelTone('success');
          setStatusMessage(outcome.message);
          setError('');
          onToast(outcome.message);
          await onRefresh();
          return;
        }

        if (outcome.kind === 'fatal_error') {
          clearPersistedRecovery();
          stopPolling();
          setRecovery(null);
          setPanelTone('error');
          setStatusMessage(outcome.message);
          setError(outcome.message);
          return;
        }

        // Pending or retryable error: schedule next check if within 5-minute window
        const totalElapsed = Date.now() - pollStartRef.current;
        if (!isManual && totalElapsed >= MAX_AUTO_POLL_DURATION_MS) {
          stopPolling();
          setStageKey('processing');
          setPanelTone('delayed');
          setStatusMessage(
            'Internet Archive is taking longer than usual. No need to upload again. Click Check Now to continue checking.'
          );
          return;
        }

        setStageKey('processing');
        const isDelayed = totalElapsed > 45000;
        setPanelTone(isDelayed ? 'delayed' : 'active');
        setStatusMessage(
          isDelayed
            ? 'Internet Archive is taking longer than usual. No need to upload again. We are still checking.'
            : outcome.message
        );

        const delayMs = getNextPollDelayMs(pollAttemptRef.current);
        pollAttemptRef.current += 1;
        setAutoPolling(true);
        pollTimerRef.current = window.setTimeout(() => {
          void executeRecoveryCheck(rec, meta, false);
        }, delayMs);
      } catch (err) {
        if (cancelledRef.current) return;
        const msg = err instanceof Error ? err.message : 'Network error while checking Internet Archive.';
        const delayMs = getNextPollDelayMs(pollAttemptRef.current);
        pollAttemptRef.current += 1;
        setStageKey('processing');
        setPanelTone('delayed');
        setStatusMessage(`${msg} Retrying automatically without re-uploading.`);
        setAutoPolling(true);
        pollTimerRef.current = window.setTimeout(() => {
          void executeRecoveryCheck(rec, meta, false);
        }, delayMs);
      } finally {
        pollInFlightRef.current = false;
      }
    },
    [onRefresh, onToast, stopPolling]
  );

  const startAutoRecovery = useCallback(
    (
      rec: RecoveryPayload,
      meta: {
        title: string;
        subject: string;
        unit: string;
        topic: string;
        description: string;
        academicYear: string;
        targetStatus: 'published' | 'draft';
      },
      startedAt: number,
      immediateFirstCheck = false
    ) => {
      stopPolling();
      cancelledRef.current = false;
      pollStartRef.current = startedAt;
      pollAttemptRef.current = 0;
      setRecovery(rec);
      savePersistedRecovery({ ...meta, startedAt, recovery: rec });
      setStageKey(rec.s3Timeout ? 'received' : 'processing');
      setPanelTone('active');
      setStatusMessage(
        rec.s3Timeout
          ? 'Your upload reached Internet Archive and is being indexed. Checking availability automatically.'
          : 'Internet Archive is indexing your document. We are checking automatically.'
      );
      setAutoPolling(true);

      const firstDelay = immediateFirstCheck ? 250 : getNextPollDelayMs(0);
      if (!immediateFirstCheck) pollAttemptRef.current = 1;
      pollTimerRef.current = window.setTimeout(() => {
        void executeRecoveryCheck(rec, meta, false);
      }, firstDelay);
    },
    [executeRecoveryCheck, stopPolling]
  );

  // Resume unfinished recovery on dashboard reopen / page reload
  useEffect(() => {
    const saved = loadPersistedRecovery();
    if (!saved) return;

    // If the resource already appears in the refreshed list, clear stale recovery
    if (resources.some(r => r.archiveIdentifier === saved.recovery.archiveIdentifier)) {
      clearPersistedRecovery();
      return;
    }

    setShowForm(true);
    setTitle(saved.title);
    setSubject(saved.subject);
    setUnit(saved.unit);
    setTopic(saved.topic);
    setDescription(saved.description);
    setAcademicYear(saved.academicYear);

    startAutoRecovery(
      saved.recovery,
      {
        title: saved.title,
        subject: saved.subject,
        unit: saved.unit,
        topic: saved.topic,
        description: saved.description,
        academicYear: saved.academicYear,
        targetStatus: saved.targetStatus,
      },
      saved.startedAt || Date.now(),
      true
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const resetForm = () => {
    stopPolling();
    cancelledRef.current = true;
    clearPersistedRecovery();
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
    setPanelTone('idle');
    setStatusMessage('');
    setElapsedMs(0);
    setRecovery(null);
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
    cancelledRef.current = false;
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

      const startTime = Date.now();
      pollStartRef.current = startTime;
      setElapsedMs(0);
      setStageKey('preparing');
      setPanelTone('active');
      setStatusMessage('Preparing document.');
      setProgressMsg('Uploading your document to Internet Archive. Please wait.');

      setStageKey('uploading');
      setStatusMessage('Uploading your document to Internet Archive. Please wait.');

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
        resource?: StudyMaterial;
        recovery?: RecoveryPayload;
      }>(res);

      const metaSnapshot = {
        title: title.trim(),
        subject: subject.trim(),
        unit: unit.trim(),
        topic: topic.trim(),
        description: description.trim(),
        academicYear: academicYear.trim(),
        targetStatus,
      };

      // 409 already saved: refresh materials list and clear recovery
      if (parsed.status === 409) {
        clearPersistedRecovery();
        setStageKey('saved');
        setPanelTone('success');
        setStatusMessage(parsed.errorMessage || 'This study material is already saved in your portal.');
        onToast('Study material is already saved.');
        await onRefresh();
        return;
      }

      // 504 / 500 / 202 with recovery info: automatically begin verification without re-uploading
      if ((!parsed.ok || parsed.status === 202) && parsed.data?.recovery?.recoveryToken) {
        startAutoRecovery(parsed.data.recovery, metaSnapshot, startTime, parsed.status === 500);
        return;
      }

      if (!parsed.ok) {
        setPanelTone('error');
        setStatusMessage(parsed.errorMessage ?? 'Upload failed');
        throw new Error(parsed.errorMessage ?? 'Upload failed');
      }

      clearPersistedRecovery();
      setStageKey('saved');
      setPanelTone('success');
      if (parsed.data?.processingPending || parsed.data?.resource?.status === 'draft') {
        const msg = 'Your study material is ready! It has been saved as a draft.';
        setStatusMessage(msg);
        onToast(msg);
      } else {
        const msg = 'Your study material has been verified and published.';
        setStatusMessage(msg);
        onToast(msg);
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
      setProgressMsg('');
    }
  };

  const handleManualCheckNow = () => {
    if (!recovery) return;
    cancelledRef.current = false;
    void executeRecoveryCheck(
      recovery,
      {
        title,
        subject,
        unit,
        topic,
        description,
        academicYear,
        targetStatus: 'published',
      },
      true
    );
  };

  const handleCancelAutoCheck = () => {
    cancelledRef.current = true;
    stopPolling();
    clearPersistedRecovery();
    setRecovery(null);
    setPanelTone('idle');
    setStatusMessage('');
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

            {panelTone !== 'idle' && (
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  panelTone === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : panelTone === 'error'
                      ? 'bg-red-50 border-red-200 text-red-950'
                      : panelTone === 'delayed'
                        ? 'bg-amber-50 border-amber-200 text-amber-950'
                        : 'bg-blue-50 border-blue-200 text-navy-950'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {panelTone === 'success' ? (
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                    ) : panelTone === 'error' ? (
                      <XCircle size={16} className="text-red-600 shrink-0" />
                    ) : (
                      <Loader2 size={16} className="animate-spin text-cmr-orange shrink-0" />
                    )}
                    <span>{statusMessage || 'Processing document…'}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 bg-white/80 px-2 py-0.5 rounded-full border border-slate-200/80">
                    <Clock size={11} /> {formatElapsedTime(elapsedMs)}
                  </span>
                </div>

                {/* Indeterminate animated progress bar (no fake percentage) */}
                {(panelTone === 'active' || panelTone === 'delayed') && (
                  <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden">
                    <div className="h-full w-1/3 bg-cmr-orange rounded-full animate-pulse" />
                  </div>
                )}

                {/* 7-stage progress checklist */}
                <div className="grid sm:grid-cols-2 gap-1.5 text-[11px]">
                  {UPLOAD_STAGES.map((st, idx) => {
                    const currentIdx = UPLOAD_STAGES.findIndex(s => s.key === stageKey);
                    const isDone = panelTone === 'success' ? true : idx < currentIdx;
                    const isCurrent = panelTone !== 'success' && idx === currentIdx;
                    return (
                      <div
                        key={st.key}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg ${
                          isCurrent
                            ? 'bg-white font-semibold text-navy-950 shadow-2xs'
                            : isDone
                              ? 'text-emerald-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {isDone ? (
                          <Check size={12} className="text-emerald-600 shrink-0" />
                        ) : isCurrent ? (
                          <Loader2 size={12} className="animate-spin text-cmr-orange shrink-0" />
                        ) : (
                          <span className="w-3 h-3 rounded-full border border-slate-300 shrink-0" />
                        )}
                        <span className="truncate">{st.label}</span>
                      </div>
                    );
                  })}
                </div>

                {recovery && (
                  <div className="pt-2 border-t border-black/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <a
                      href={recovery.archiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline text-blue-700 truncate max-w-xs"
                    >
                      {recovery.archiveIdentifier}
                    </a>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleManualCheckNow}
                        disabled={pollInFlightRef.current}
                        className="inline-flex items-center gap-1 bg-navy-900 hover:bg-navy-800 text-white font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                      >
                        <RefreshCw size={12} /> {autoPolling ? 'Check Now' : 'Check Internet Archive & Save'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelAutoCheck}
                        className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 bg-white/80 rounded-lg border border-slate-200 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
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
