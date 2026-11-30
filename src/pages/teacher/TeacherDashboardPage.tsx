import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LogOut, Video, Upload, Eye, Edit2, Trash2, GraduationCap, AlertCircle, Check, ExternalLink } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import VideoPlayer from '../../components/public/VideoPlayer';
import StudyMaterialsSection from '../../components/teacher/StudyMaterialsSection';
import ErrorMessage from '../../components/ui/ErrorMessage';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import { validateArchiveUrl } from '../../utils/archive';
import { parseApiResponse } from '../../utils/apiResponse';
import type { FacultyMember, ClassRecording, StudyMaterial } from '../../types/portal';

interface TeacherDashData {
  faculty: FacultyMember;
  recordings: ClassRecording[];
  resources?: StudyMaterial[];
  iaConfigured?: boolean;
}

interface RecordingFormState {
  title: string;
  subject: string;
  unit: string;
  topic: string;
  academicYear: string;
  recordingDate: string;
  archiveUrl: string;
}

const EMPTY_FORM: RecordingFormState = {
  title: '',
  subject: '',
  unit: '',
  topic: '',
  academicYear: '',
  recordingDate: new Date().toISOString().slice(0, 10),
  archiveUrl: '',
};

export default function TeacherDashboardPage() {
  const { user, logout } = useAuth();
  const { refresh: refreshPublicData } = useData();
  const navigate = useNavigate();

  const [dashData, setDashData] = useState<TeacherDashData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');

  const [form, setForm] = useState<RecordingFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ valid: boolean; embedUrl: string; archiveUrl: string; archiveId: string; error?: string } | null>(null);
  const [formError, setFormError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await fetch('/api/teacher', { credentials: 'include' });
      if (res.status === 401 || res.status === 403) { navigate('/teacher/login', { replace: true }); return; }
      const parsed = await parseApiResponse<TeacherDashData>(res);
      if (!parsed.ok || !parsed.data) {
        throw new Error(parsed.errorMessage ?? `Failed to load dashboard (${res.status})`);
      }
      setDashData(parsed.data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleLogout() {
    await logout();
    navigate('/teacher/login', { replace: true });
  }

  function handleUrlChange(url: string) {
    setForm(f => ({ ...f, archiveUrl: url }));
    if (!url.trim()) { setPreview(null); return; }
    const result = validateArchiveUrl(url);
    setPreview(result.valid ? { valid: true, embedUrl: result.embedUrl, archiveUrl: result.archiveUrl, archiveId: result.archiveId } : { valid: false, embedUrl: '', archiveUrl: '', archiveId: '', error: result.error });
  }

  function startEdit(r: ClassRecording) {
    setEditingId(r.id);
    setForm({
      title: r.title,
      subject: r.subject,
      unit: r.unit,
      topic: r.topic ?? '',
      academicYear: r.academicYear ?? '',
      recordingDate: r.recordingDate ?? '',
      archiveUrl: r.archiveUrl,
    });
    handleUrlChange(r.archiveUrl);
    setShowForm(true);
    setFormError('');
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setPreview(null);
    setFormError('');
    setShowForm(false);
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!form.title.trim()) { setFormError('Title is required'); return; }
    if (!form.subject.trim()) { setFormError('Subject is required'); return; }
    if (!preview?.valid) { setFormError('Enter a valid Internet Archive URL'); return; }

    setPublishing(true);
    try {
      const payload = {
        title: form.title.trim(),
        subject: form.subject.trim(),
        unit: form.unit.trim(),
        topic: form.topic.trim(),
        academicYear: form.academicYear.trim(),
        recordingDate: form.recordingDate,
        archiveUrl: preview.archiveUrl,
        archiveId: preview.archiveId,
        embedUrl: preview.embedUrl,
        ...(editingId ? { id: editingId } : {}),
      };

      const url = editingId ? `/api/teacher/recordings/${editingId}` : '/api/teacher/recordings';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const parsed = await parseApiResponse<{ error?: string }>(res);
      if (!parsed.ok) throw new Error(parsed.errorMessage ?? 'Failed to publish');

      showToast(editingId ? 'Recording updated!' : 'Recording published!');
      resetForm();
      fetchData();
      refreshPublicData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Publish failed');
    } finally {
      setPublishing(false);
    }
  }

  async function deleteRecording(id: string) {
    if (!window.confirm('Remove this recording from your profile? The video on Internet Archive is not affected.')) return;
    const res = await fetch(`/api/teacher/recordings/${id}`, { method: 'DELETE', credentials: 'include' });
    const parsed = await parseApiResponse<{ error?: string }>(res);
    if (!parsed.ok) { setErr(parsed.errorMessage ?? 'Delete failed'); return; }
    showToast('Recording removed.');
    fetchData();
    refreshPublicData();
  }

  return (
    <div className="min-h-screen bg-ivory">
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <Check size={15} /> {toast}
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3.5">
          <Link to="/" className="bg-navy-900 px-2.5 py-1.5 rounded-xl shrink-0">
            <img src="/assets/cmr-logo.png" alt="CMR College of Engineering & Technology" className="h-8 w-auto object-contain block" />
          </Link>
          <div>
            <div className="flex items-center gap-1.5">
              <GraduationCap size={12} className="text-cmr-green-700" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-cmr-green-700">Teacher Portal</span>
            </div>
            <div className="text-sm font-bold text-navy-950">CSE (AI &amp; ML) Portal</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-600 font-medium hidden sm:block">
            {dashData?.faculty?.name ?? user?.name ?? user?.username}
          </span>
          <button onClick={handleLogout} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-cmr-orange-600 bg-slate-100 hover:bg-cmr-orange-50 px-3 py-1.5 rounded-lg transition-colors">
            <LogOut size={13} /> Logout
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {err && <ErrorMessage message={err} onRetry={fetchData} />}

        {loading ? (
          <LoadingSpinner message="Loading your dashboard…" />
        ) : dashData ? (
          <>
            {/* Profile card */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col sm:flex-row gap-5 items-start">
              <div className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 flex-shrink-0">
                {dashData.faculty.image ? (
                  <img src={dashData.faculty.image} alt={dashData.faculty.name} className="w-full h-full object-cover object-top" />
                ) : (
                  <div className="w-full h-full bg-navy-800 flex items-center justify-center text-white text-xl font-bold">
                    {dashData.faculty.name.replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex-1">
                <h1 className="text-xl font-bold font-display text-navy-950">{dashData.faculty.name}</h1>
                <p className="text-sm text-slate-500">{dashData.faculty.designation}</p>
                {dashData.faculty.qualification && <p className="text-xs text-slate-400 mt-0.5">{dashData.faculty.qualification}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="text-xs bg-emerald-50 text-emerald-700 font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                    <Video size={10} /> {dashData.recordings.length} recording{dashData.recordings.length !== 1 ? 's' : ''} published
                  </span>
                  <Link
                    to={`/faculty/${dashData.faculty.id}`}
                    className="text-xs bg-navy-50 text-navy-700 font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1 hover:bg-navy-100 transition-colors"
                  >
                    <Eye size={10} /> View public profile
                  </Link>
                </div>
              </div>
            </div>

            {/* Publish form */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between p-5 border-b border-slate-100">
                <h2 className="font-semibold text-navy-950 font-display flex items-center gap-2">
                  <Upload size={16} /> {editingId ? 'Edit Recording' : 'Publish a Class Recording'}
                </h2>
                {!showForm && (
                  <button
                    onClick={() => setShowForm(true)}
                    className="inline-flex items-center gap-1.5 bg-emerald-700 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-emerald-800 transition-colors"
                  >
                    <Upload size={12} /> New Recording
                  </button>
                )}
              </div>

              {showForm && (
                <form onSubmit={handlePublish} className="p-5 space-y-4">
                  {/* Step guide */}
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
                    <strong>How to publish:</strong>
                    <ol className="mt-2 space-y-1 text-xs list-decimal list-inside">
                      <li>Upload your video to <a href="https://archive.org/upload" target="_blank" rel="noopener noreferrer" className="underline">Internet Archive</a> independently.</li>
                      <li>Copy the URL (e.g. <code className="bg-blue-100 px-1 rounded">https://archive.org/details/my-video-id</code>).</li>
                      <li>Paste it below and fill in the details. A preview will appear.</li>
                      <li>Click Publish — it appears on your public profile instantly.</li>
                    </ol>
                  </div>

                  {formError && <ErrorMessage message={formError} />}

                  {/* Archive URL */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Internet Archive URL *</label>
                    <input
                      type="url"
                      value={form.archiveUrl}
                      onChange={e => handleUrlChange(e.target.value)}
                      placeholder="https://archive.org/details/your-video-identifier"
                      className={`w-full px-3 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20 ${
                        preview === null ? 'border-slate-200' : preview.valid ? 'border-emerald-500' : 'border-red-400'
                      }`}
                    />
                    {preview && !preview.valid && preview.error && (
                      <p className="mt-1 text-xs text-red-600 flex items-center gap-1"><AlertCircle size={11} /> {preview.error}</p>
                    )}
                    {preview?.valid && (
                      <p className="mt-1 text-xs text-emerald-700 flex items-center gap-1">
                        <Check size={11} /> Valid — ID: <code className="bg-emerald-50 px-1 rounded">{preview.archiveId}</code>
                      </p>
                    )}
                  </div>

                  {/* Video Preview */}
                  {preview?.valid && (
                    <div>
                      <p className="text-xs font-semibold text-slate-700 mb-2">Preview</p>
                      <VideoPlayer embedUrl={preview.embedUrl} archiveUrl={preview.archiveUrl} title={form.title || 'Preview'} />
                    </div>
                  )}

                  {/* Fields */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Video Title *</label>
                      <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                        placeholder="e.g. Machine Learning — Unit 1 Introduction"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Subject *</label>
                      <input type="text" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                        placeholder="e.g. Machine Learning"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Unit / Module</label>
                      <input type="text" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                        placeholder="e.g. Unit 1"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Recording Date</label>
                      <input type="date" value={form.recordingDate} onChange={e => setForm(f => ({ ...f, recordingDate: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Topic Description</label>
                      <input type="text" value={form.topic} onChange={e => setForm(f => ({ ...f, topic: e.target.value }))}
                        placeholder="e.g. Introduction to Supervised Learning"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year (optional)</label>
                      <input type="text" value={form.academicYear} onChange={e => setForm(f => ({ ...f, academicYear: e.target.value }))}
                        placeholder="e.g. 2025–2026"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                    </div>
                  </div>

                  <div className="flex gap-3 justify-end pt-2">
                    <button type="button" onClick={resetForm} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={publishing || !preview?.valid}
                      className="px-5 py-2 text-sm bg-emerald-700 text-white font-semibold rounded-xl hover:bg-emerald-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {publishing ? 'Publishing…' : editingId ? 'Save Changes' : 'Publish Recording'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Published recordings */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100">
                <h2 className="font-semibold text-navy-950 font-display flex items-center gap-2">
                  <Video size={16} /> Published Recordings ({dashData.recordings.length})
                </h2>
              </div>
              <div className="p-5">
                {dashData.recordings.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 text-sm">
                    No recordings published yet. Click "New Recording" to get started.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dashData.recordings.map(r => (
                      <div key={r.id} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors">
                        <Video size={15} className="text-slate-400 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-navy-950 truncate">{r.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {r.subject} &bull; {r.unit} {r.recordingDate ? `&bull; ${r.recordingDate}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <a href={r.archiveUrl} target="_blank" rel="noopener noreferrer"
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="View on Archive.org">
                            <ExternalLink size={13} />
                          </a>
                          <button onClick={() => startEdit(r)}
                            className="p-1.5 text-slate-400 hover:text-navy-700 hover:bg-navy-50 rounded-lg transition-colors" title="Edit">
                            <Edit2 size={13} />
                          </button>
                          <button onClick={() => deleteRecording(r.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Remove">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Study Materials Management Section */}
            <StudyMaterialsSection
              resources={dashData.resources ?? []}
              iaConfigured={Boolean(dashData.iaConfigured)}
              onRefresh={async () => { await fetchData(); await refreshPublicData(); }}
              onToast={showToast}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
