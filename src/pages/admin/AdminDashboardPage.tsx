import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  LogOut, Users, Video, PlusCircle, Edit2, Trash2, UserCheck, UserX,
  UserPlus, Shield, Eye, EyeOff, AlertTriangle, Check, ArrowUp, ArrowDown, Clock, FileText, ExternalLink
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import FacultyAvatar from '../../components/ui/FacultyAvatar';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import BulkCreateTeachersModal from '../../components/admin/BulkCreateTeachersModal';
import type { FacultyMember, ClassRecording, TeacherAccount, StudyMaterial } from '../../types/portal';

type Tab = 'faculty' | 'teachers' | 'recordings' | 'resources';

interface AdminData {
  faculty: FacultyMember[];
  recordings: ClassRecording[];
  resources?: StudyMaterial[];
  teachers: TeacherAccount[];
}

function ConfirmDialog({
  message,
  checkboxLabel,
  onConfirm,
  onCancel,
  dangerous = false,
}: {
  message: string;
  checkboxLabel?: string;
  onConfirm: (checked: boolean) => void;
  onCancel: () => void;
  dangerous?: boolean;
}) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
        <div className="flex items-start gap-3 mb-4">
          <AlertTriangle className={dangerous ? 'text-red-500 flex-shrink-0' : 'text-amber-500 flex-shrink-0'} size={22} />
          <p className="text-sm text-slate-700 leading-relaxed">{message}</p>
        </div>
        {checkboxLabel && (
          <label className="flex items-start gap-2 mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs text-slate-700">
            <input
              type="checkbox"
              checked={checked}
              onChange={e => setChecked(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>{checkboxLabel}</span>
          </label>
        )}
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 font-medium rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(checked)}
            className={`px-4 py-2 text-sm font-semibold text-white rounded-xl transition-colors ${dangerous ? 'bg-red-600 hover:bg-red-700' : 'bg-navy-800 hover:bg-navy-700'}`}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

function FacultyForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<FacultyMember>;
  onSave: (data: Partial<FacultyMember> & { imageBase64?: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    designation: initial?.designation ?? '',
    qualification: initial?.qualification ?? '',
    jntuId: initial?.jntuId ?? '',
    bio: initial?.bio ?? '',
    subjects: (initial?.subjects ?? []).join(', '),
  });
  const [imageBase64, setImageBase64] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  function handleImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setErr('Image must be ≤ 2 MB'); return; }
    const reader = new FileReader();
    reader.onload = ev => setImageBase64(ev.target?.result as string ?? '');
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) { setErr('Name is required'); return; }
    setSaving(true);
    setErr('');
    try {
      await onSave({
        name: form.name.trim(),
        designation: form.designation.trim(),
        qualification: form.qualification.trim(),
        jntuId: form.jntuId.trim(),
        bio: form.bio.trim(),
        subjects: form.subjects.split(',').map(s => s.trim()).filter(Boolean),
        ...(imageBase64 ? { imageBase64 } : {}),
      });
    } catch (err) {
      setErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  const fields: { key: keyof typeof form; label: string; placeholder?: string; multiline?: boolean }[] = [
    { key: 'name', label: 'Full Name *', placeholder: 'Dr. Example Name' },
    { key: 'designation', label: 'Designation', placeholder: 'Assistant Professor' },
    { key: 'qualification', label: 'Qualification', placeholder: 'M.Tech, Ph.D' },
    { key: 'jntuId', label: 'JNTU ID', placeholder: 'XXXX-XXXXXX-XXXXXX' },
    { key: 'subjects', label: 'Subjects (comma-separated)', placeholder: 'Machine Learning, Python Programming' },
    { key: 'bio', label: 'Bio / About', placeholder: 'Brief professional summary…', multiline: true },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {err && <ErrorMessage message={err} />}
      {fields.map(f => (
        <div key={f.key}>
          <label className="block text-xs font-semibold text-slate-700 mb-1">{f.label}</label>
          {f.multiline ? (
            <textarea
              value={form[f.key]}
              onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
              rows={3}
              placeholder={f.placeholder}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 resize-none"
            />
          ) : (
            <input
              type="text"
              value={form[f.key]}
              onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
              placeholder={f.placeholder}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800"
            />
          )}
        </div>
      ))}

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Profile Photo (PNG/JPG, max 2MB)</label>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImage} className="text-sm text-slate-600 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-navy-50 file:text-navy-800" />
        {imageBase64 && <img src={imageBase64} alt="Preview" className="mt-2 h-16 w-16 rounded-full object-cover" />}
      </div>

      <div className="flex gap-3 justify-end pt-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-navy-950 text-white font-semibold rounded-xl hover:bg-navy-800 transition-colors disabled:opacity-50">
          {saving ? 'Saving…' : initial?.id ? 'Save Changes' : 'Add Faculty'}
        </button>
      </div>
    </form>
  );
}

function TeacherForm({
  faculty,
  initial,
  onSave,
  onCancel,
}: {
  faculty: FacultyMember[];
  initial?: Partial<TeacherAccount>;
  onSave: (data: { username: string; name: string; email: string; facultyId: string; password?: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    username: initial?.username ?? '',
    name: initial?.name ?? '',
    email: initial?.email ?? '',
    facultyId: initial?.facultyId ?? '',
    password: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.username.trim() || !form.facultyId) { setErr('Username and faculty profile are required'); return; }
    if (!initial?.id && form.password.length < 8) { setErr('Password must be at least 8 characters'); return; }
    setSaving(true);
    setErr('');
    try {
      await onSave({
        username: form.username.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        facultyId: form.facultyId,
        ...(form.password ? { password: form.password } : {}),
      });
    } catch (err) {
      setErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {err && <ErrorMessage message={err} />}

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
        <input type="text" value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} autoComplete="off"
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800"
          placeholder="e.g. dr.example" />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
        <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800"
          placeholder="Dr. Example Name" />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
        <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800"
          placeholder="faculty@cmrcet.ac.in" />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Linked Faculty Profile *</label>
        <select value={form.facultyId} onChange={e => setForm(p => ({ ...p, facultyId: e.target.value }))}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800">
          <option value="">— Select faculty member —</option>
          {faculty.map(f => <option key={f.id} value={f.id}>{f.name} ({f.designation})</option>)}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          {initial?.id ? 'New Password (leave blank to keep current)' : 'Password *'}
        </label>
        <div className="relative">
          <input type={showPw ? 'text' : 'password'} value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} autoComplete="new-password"
            className="w-full px-3 py-2 pr-10 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800"
            placeholder="Min 8 characters" />
          <button type="button" onClick={() => setShowPw(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" tabIndex={-1}>
            {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>

      <div className="flex gap-3 justify-end pt-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">Cancel</button>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-navy-950 text-white font-semibold rounded-xl hover:bg-navy-800 transition-colors disabled:opacity-50">
          {saving ? 'Saving…' : initial?.id ? 'Save Changes' : 'Create Account'}
        </button>
      </div>
    </form>
  );
}

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const { refresh: refreshPublicData } = useData();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('faculty');
  const [data, setData] = useState<AdminData>({ faculty: [], recordings: [], resources: [], teachers: [] });
  const [resourceFacultyFilter, setResourceFacultyFilter] = useState('all');
  const [resourceSubjectFilter, setResourceSubjectFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [showFacultyForm, setShowFacultyForm] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<FacultyMember | null>(null);
  const [showTeacherForm, setShowTeacherForm] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherAccount | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [confirm, setConfirm] = useState<{ message: string; checkboxLabel?: string; onConfirm: (checked: boolean) => void } | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await fetch('/api/admin', { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) { navigate('/admin/login', { replace: true }); return; }
        let msg = `Failed to load admin data (${res.status})`;
        try {
          const errJson = await res.json() as { error?: string };
          if (errJson?.error) msg = errJson.error;
        } catch { /* non-JSON error */ }
        throw new Error(msg);
      }
      const json = await res.json() as AdminData;
      setData(json);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleLogout() {
    await logout();
    navigate('/admin/login', { replace: true });
  }

  async function saveFaculty(formData: Partial<FacultyMember> & { imageBase64?: string }) {
    const url = editingFaculty ? `/api/admin/faculty/${editingFaculty.id}` : '/api/admin/faculty';
    const method = editingFaculty ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? 'Save failed');
    setShowFacultyForm(false);
    setEditingFaculty(null);
    showToast(editingFaculty ? 'Faculty updated.' : 'Faculty member added.');
    fetchData();
    refreshPublicData();
  }

  async function moveFaculty(index: number, delta: -1 | 1) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= data.faculty.length) return;
    const reordered = [...data.faculty];
    const [item] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, item);
    setData(d => ({ ...d, faculty: reordered }));
    const res = await fetch('/api/admin/faculty/reorder', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: reordered.map(f => f.id) }),
    });
    if (!res.ok) {
      setErr('Failed to save faculty order');
      fetchData();
      return;
    }
    showToast('Faculty order updated.');
    refreshPublicData();
  }

  function confirmDeleteFaculty(f: FacultyMember) {
    const recCount = data.recordings.filter(r => r.facultyId === f.id).length;
    setConfirm({
      message: `Remove "${f.name}" from the faculty directory?`,
      checkboxLabel: recCount > 0
        ? `Also delete ${recCount} associated class recording(s) (leave unchecked to retain them)`
        : undefined,
      onConfirm: async (deleteRecordings: boolean) => {
        setConfirm(null);
        const res = await fetch(`/api/admin/faculty/${f.id}?deleteRecordings=${deleteRecordings}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        const json = await res.json();
        if (!res.ok) { setErr(json.error ?? 'Delete failed'); return; }
        showToast(deleteRecordings ? 'Faculty and associated recordings removed.' : 'Faculty member removed (recordings retained).');
        fetchData();
        refreshPublicData();
      },
    });
  }

  async function saveTeacher(formData: { username: string; name: string; email: string; facultyId: string; password?: string }) {
    const url = editingTeacher ? `/api/admin/teachers/${editingTeacher.id}` : '/api/admin/teachers';
    const method = editingTeacher ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? 'Save failed');
    setShowTeacherForm(false);
    setEditingTeacher(null);
    showToast(editingTeacher ? 'Teacher account updated.' : 'Teacher account created.');
    fetchData();
  }

  async function toggleTeacherActive(t: TeacherAccount) {
    const res = await fetch(`/api/admin/teachers/${t.id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !t.active }),
    });
    const json = await res.json();
    if (!res.ok) { setErr(json.error ?? 'Update failed'); return; }
    showToast(t.active ? 'Account deactivated.' : 'Account activated.');
    fetchData();
  }

  async function deleteRecording(id: string) {
    setConfirm({
      message: 'Delete this recording? This cannot be undone. The video on Internet Archive is not affected.',
      onConfirm: async () => {
        setConfirm(null);
        const res = await fetch(`/api/admin/recordings/${id}`, { method: 'DELETE', credentials: 'include' });
        const json = await res.json();
        if (!res.ok) { setErr(json.error ?? 'Delete failed'); return; }
        showToast('Recording removed.');
        fetchData();
      },
    });
  }

  async function toggleResourceStatus(mat: StudyMaterial) {
    const nextStatus = mat.status === 'published' ? 'draft' : 'published';
    const res = await fetch(`/api/admin/resources/${mat.id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok) { setErr(json.error ?? 'Update failed'); return; }
    showToast(nextStatus === 'published' ? 'Study material published.' : 'Study material unpublished.');
    fetchData();
    refreshPublicData();
  }

  function deleteResource(id: string) {
    setConfirm({
      message: 'Remove this study material from the portal?',
      onConfirm: async () => {
        setConfirm(null);
        const res = await fetch(`/api/admin/resources/${id}`, { method: 'DELETE', credentials: 'include' });
        const json = await res.json();
        if (!res.ok) { setErr(json.error ?? 'Delete failed'); return; }
        showToast('Study material removed.');
        fetchData();
        refreshPublicData();
      },
    });
  }

  const tabs = [
    { key: 'faculty' as Tab, label: 'Faculty', icon: <Users size={15} />, count: data.faculty.length },
    { key: 'teachers' as Tab, label: 'Teachers', icon: <UserCheck size={15} />, count: data.teachers.length },
    { key: 'recordings' as Tab, label: 'Recordings', icon: <Video size={15} />, count: data.recordings.length },
    { key: 'resources' as Tab, label: 'Study Materials', icon: <FileText size={15} />, count: (data.resources ?? []).length },
  ];

  return (
    <div className="min-h-screen bg-ivory">
      {confirm && (
        <ConfirmDialog
          message={confirm.message}
          checkboxLabel={confirm.checkboxLabel}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
          dangerous
        />
      )}

      {showBulkModal && (
        <BulkCreateTeachersModal
          faculty={data.faculty}
          existingTeachers={data.teachers}
          onClose={() => setShowBulkModal(false)}
          onSuccess={count => {
            if (count > 0) showToast(`Created ${count} teacher account(s).`);
            fetchData();
          }}
        />
      )}

      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <Check size={15} /> {toast}
        </div>
      )}

      {/* Top bar */}
      <header className="bg-navy-900 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between border-b-2 border-cmr-orange">
        <div className="flex items-center gap-3.5">
          <Link to="/">
            <img src="/assets/cmr-logo.png" alt="CMR College of Engineering & Technology" className="h-9 w-auto object-contain block" />
          </Link>
          <div className="border-l border-white/15 pl-3.5">
            <div className="flex items-center gap-1.5">
              <Shield size={12} className="text-cmr-orange" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-cmr-orange">Admin Portal</span>
            </div>
            <div className="text-sm font-semibold text-white">CSE (AI &amp; ML) Management</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-slate-300 hidden sm:block">Signed in as <strong>{user?.name ?? user?.username}</strong></span>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg transition-colors"
          >
            <LogOut size={13} /> Logout
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {err && <ErrorMessage message={err} onRetry={fetchData} className="mb-6" />}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {tabs.map(t => (
            <div key={t.key} className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 text-center">
              <div className="text-2xl font-bold font-display text-navy-950">{t.count}</div>
              <div className="text-xs text-slate-500 flex items-center justify-center gap-1 mt-0.5">{t.icon} {t.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="border-b border-slate-100 flex">
            {tabs.map(t => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium transition-colors ${
                  tab === t.key
                    ? 'text-navy-950 border-b-2 border-navy-800 bg-navy-50/50'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t.icon} {t.label}
                <span className="text-xs bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">{t.count}</span>
              </button>
            ))}
          </div>

          <div className="p-6">
            {loading ? (
              <LoadingSpinner message="Loading…" />
            ) : (
              <>
                {/* FACULTY TAB */}
                {tab === 'faculty' && (
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-semibold text-navy-950 font-display">Faculty Members ({data.faculty.length})</h2>
                      <button
                        onClick={() => { setEditingFaculty(null); setShowFacultyForm(true); }}
                        className="inline-flex items-center gap-1.5 bg-navy-950 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-navy-800 transition-colors"
                      >
                        <PlusCircle size={13} /> Add Faculty
                      </button>
                    </div>

                    {showFacultyForm && (
                      <div className="mb-6 bg-slate-50 rounded-xl border border-slate-200 p-5">
                        <h3 className="font-semibold text-sm text-navy-950 mb-4">
                          {editingFaculty ? `Edit: ${editingFaculty.name}` : 'Add New Faculty Member'}
                        </h3>
                        <FacultyForm
                          initial={editingFaculty ?? undefined}
                          onSave={saveFaculty}
                          onCancel={() => { setShowFacultyForm(false); setEditingFaculty(null); }}
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      {data.faculty.map((f, i) => (
                        <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                          <span className="text-xs text-slate-300 font-mono w-6 flex-shrink-0 text-right">{i + 1}</span>
                          <FacultyAvatar name={f.name} image={f.image} size="sm" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-navy-950 truncate">{f.name}</div>
                            <div className="text-xs text-slate-500 truncate">{f.designation}</div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              onClick={() => moveFaculty(i, -1)}
                              disabled={i === 0}
                              className="p-1.5 text-slate-400 hover:text-navy-700 hover:bg-navy-50 rounded-lg transition-colors disabled:opacity-30"
                              title="Move up"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              onClick={() => moveFaculty(i, 1)}
                              disabled={i === data.faculty.length - 1}
                              className="p-1.5 text-slate-400 hover:text-navy-700 hover:bg-navy-50 rounded-lg transition-colors disabled:opacity-30"
                              title="Move down"
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              onClick={() => { setEditingFaculty(f); setShowFacultyForm(true); }}
                              className="p-1.5 text-slate-400 hover:text-navy-700 hover:bg-navy-50 rounded-lg transition-colors"
                              title="Edit"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              onClick={() => confirmDeleteFaculty(f)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TEACHERS TAB */}
                {tab === 'teachers' && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <h2 className="font-semibold text-navy-950 font-display">Teacher Accounts ({data.teachers.length})</h2>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setShowBulkModal(true)}
                          className="inline-flex items-center gap-1.5 bg-cmr-orange hover:bg-cmr-orange-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
                        >
                          <Users size={13} /> Bulk Create Accounts
                        </button>
                        <button
                          onClick={() => { setEditingTeacher(null); setShowTeacherForm(true); }}
                          className="inline-flex items-center gap-1.5 bg-navy-950 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-navy-800 transition-colors"
                        >
                          <UserPlus size={13} /> New Account
                        </button>
                      </div>
                    </div>

                    {showTeacherForm && (
                      <div className="mb-6 bg-slate-50 rounded-xl border border-slate-200 p-5">
                        <h3 className="font-semibold text-sm text-navy-950 mb-4">
                          {editingTeacher ? `Edit: ${editingTeacher.username}` : 'Create Teacher Account'}
                        </h3>
                        <TeacherForm
                          faculty={data.faculty}
                          initial={editingTeacher ?? undefined}
                          onSave={saveTeacher}
                          onCancel={() => { setShowTeacherForm(false); setEditingTeacher(null); }}
                        />
                      </div>
                    )}

                    {data.teachers.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-sm">No teacher accounts yet. Create one above.</div>
                    ) : (
                      <div className="space-y-2">
                        {data.teachers.map(t => {
                          const linkedFaculty = data.faculty.find(f => f.id === t.facultyId);
                          return (
                            <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${t.active ? 'bg-green-500' : 'bg-slate-300'}`}></div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-navy-950">{t.name || t.username}</div>
                                <div className="text-xs text-slate-500">
                                  @{t.username} &bull; {linkedFaculty?.name ?? 'No faculty linked'}
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => { setEditingTeacher(t); setShowTeacherForm(true); }}
                                  className="p-1.5 text-slate-400 hover:text-navy-700 hover:bg-navy-50 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button
                                  onClick={() => toggleTeacherActive(t)}
                                  className={`p-1.5 rounded-lg transition-colors ${t.active ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50' : 'text-slate-400 hover:text-green-600 hover:bg-green-50'}`}
                                  title={t.active ? 'Deactivate' : 'Activate'}
                                >
                                  {t.active ? <UserX size={14} /> : <UserCheck size={14} />}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* STUDY MATERIALS TAB */}
                {tab === 'resources' && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <h2 className="font-semibold text-navy-950 font-display">
                        Study Materials ({(data.resources ?? []).length})
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={resourceFacultyFilter}
                          onChange={e => setResourceFacultyFilter(e.target.value)}
                          className="text-xs border border-slate-200 rounded-xl px-3 py-1.5 bg-ivory"
                        >
                          <option value="all">All Faculty</option>
                          {data.faculty.map(f => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </select>
                        <select
                          value={resourceSubjectFilter}
                          onChange={e => setResourceSubjectFilter(e.target.value)}
                          className="text-xs border border-slate-200 rounded-xl px-3 py-1.5 bg-ivory"
                        >
                          <option value="all">All Subjects</option>
                          {Array.from(new Set((data.resources ?? []).map(r => r.subject).filter(Boolean))).map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {(data.resources ?? []).length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-sm">No study materials uploaded yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {(data.resources ?? [])
                          .filter(r => (resourceFacultyFilter === 'all' || r.facultyId === resourceFacultyFilter) && (resourceSubjectFilter === 'all' || r.subject === resourceSubjectFilter))
                          .map(r => {
                            const fac = data.faculty.find(f => f.id === r.facultyId);
                            return (
                              <div key={r.id} className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                                <span className="text-[10px] font-bold bg-cmr-orange-50 text-cmr-orange-600 px-2 py-0.5 rounded-full mt-0.5 shrink-0">
                                  {r.fileType}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium text-navy-950 truncate">{r.title}</span>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.downloadUrl ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`}>
                                      {r.downloadUrl ? 'Verified' : 'Unverified'}
                                    </span>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.status === 'published' ? 'bg-cmr-green-50 text-cmr-green-700' : 'bg-slate-100 text-slate-600'}`}>
                                      {r.status}
                                    </span>
                                  </div>
                                  <div className="text-xs text-slate-500 mt-0.5">
                                    {fac?.name ?? r.facultyName ?? r.facultyId} &bull; {r.subject} {r.unit ? `• ${r.unit}` : ''}
                                  </div>
                                  <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                                    <span>ID: <code>{r.archiveIdentifier}</code></span>
                                    <span>File: {r.fileName}</span>
                                    {r.createdAt && <span>Submitted: {new Date(r.createdAt).toLocaleDateString()}</span>}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <a
                                    href={r.archiveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Open on Internet Archive"
                                  >
                                    <ExternalLink size={14} />
                                  </a>
                                  <button
                                    onClick={() => toggleResourceStatus(r)}
                                    className="p-1.5 text-slate-400 hover:text-cmr-green-700 hover:bg-cmr-green-50 rounded-lg transition-colors"
                                    title={r.status === 'published' ? 'Unpublish' : 'Publish'}
                                  >
                                    {r.status === 'published' ? <EyeOff size={14} /> : <Eye size={14} />}
                                  </button>
                                  <button
                                    onClick={() => deleteResource(r.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Remove study material"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}

                {/* RECORDINGS TAB */}
                {tab === 'recordings' && (
                  <div>
                    <h2 className="font-semibold text-navy-950 font-display mb-5">Published Recordings ({data.recordings.length})</h2>
                    {data.recordings.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-sm">No recordings published yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {data.recordings.map(r => {
                          const fac = data.faculty.find(f => f.id === r.facultyId);
                          return (
                            <div key={r.id} className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                              <Video size={15} className="text-slate-400 flex-shrink-0 mt-0.5" />
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-navy-950 truncate">{r.title}</div>
                                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                                  <span>{fac?.name ?? r.facultyId} &bull; {r.subject} &bull; {r.unit}</span>
                                  {r.createdAt && (
                                    <span className="inline-flex items-center gap-1 text-slate-400">
                                      <Clock size={11} /> {new Date(r.createdAt).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={() => deleteRecording(r.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                                title="Remove recording"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* STUDY MATERIALS TAB */}
                {tab === 'resources' && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <h2 className="font-semibold text-navy-950 font-display">
                        Study Materials ({(data.resources ?? []).length})
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={resourceFacultyFilter}
                          onChange={e => setResourceFacultyFilter(e.target.value)}
                          className="text-xs border border-slate-200 rounded-xl px-3 py-1.5 bg-ivory"
                        >
                          <option value="all">All Faculty</option>
                          {data.faculty.map(f => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </select>
                        <select
                          value={resourceSubjectFilter}
                          onChange={e => setResourceSubjectFilter(e.target.value)}
                          className="text-xs border border-slate-200 rounded-xl px-3 py-1.5 bg-ivory"
                        >
                          <option value="all">All Subjects</option>
                          {Array.from(new Set((data.resources ?? []).map(r => r.subject).filter(Boolean))).map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {(data.resources ?? []).length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-sm">No study materials uploaded yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {(data.resources ?? [])
                          .filter(r => (resourceFacultyFilter === 'all' || r.facultyId === resourceFacultyFilter) && (resourceSubjectFilter === 'all' || r.subject === resourceSubjectFilter))
                          .map(r => {
                            const fac = data.faculty.find(f => f.id === r.facultyId);
                            return (
                              <div key={r.id} className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                                <span className="text-[10px] font-bold bg-cmr-orange-50 text-cmr-orange-600 px-2 py-0.5 rounded-full mt-0.5 shrink-0">
                                  {r.fileType}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium text-navy-950 truncate">{r.title}</span>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.downloadUrl ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`}>
                                      {r.downloadUrl ? 'Verified' : 'Unverified'}
                                    </span>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.status === 'published' ? 'bg-cmr-green-50 text-cmr-green-700' : 'bg-slate-100 text-slate-600'}`}>
                                      {r.status}
                                    </span>
                                  </div>
                                  <div className="text-xs text-slate-500 mt-0.5">
                                    {fac?.name ?? r.facultyName ?? r.facultyId} &bull; {r.subject} {r.unit ? `• ${r.unit}` : ''}
                                  </div>
                                  <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                                    <span>ID: <code>{r.archiveIdentifier}</code></span>
                                    <span>File: {r.fileName}</span>
                                    {r.createdAt && <span>Submitted: {new Date(r.createdAt).toLocaleDateString()}</span>}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <a
                                    href={r.archiveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Open on Internet Archive"
                                  >
                                    <ExternalLink size={14} />
                                  </a>
                                  <button
                                    onClick={() => toggleResourceStatus(r)}
                                    className="p-1.5 text-slate-400 hover:text-cmr-green-700 hover:bg-cmr-green-50 rounded-lg transition-colors"
                                    title={r.status === 'published' ? 'Unpublish' : 'Publish'}
                                  >
                                    {r.status === 'published' ? <EyeOff size={14} /> : <Eye size={14} />}
                                  </button>
                                  <button
                                    onClick={() => deleteResource(r.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Remove study material"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
