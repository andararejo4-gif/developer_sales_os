import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  Ban,
  Edit3,
  Trash2,
  Search,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Archive,
} from 'lucide-react';
import { loadAuthSession } from '../lib/auth/dummy-accounts';
import { formatRoleDisplay } from '../lib/ux/labels';

interface OrgUserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  tenantId: string;
  projectId: string;
  phone: string | null;
  isActive: boolean;
  totpEnabled: boolean;
  createdAt: string;
}

interface OrgUserManagementPageProps {
  projectId: string;
  projectName: string;
  projects?: Array<{ id: string; nama: string }>;
}

const BASIC_ROLE_LABELS: Record<string, string> = {
  IT: 'IT & Sistem (IT)',
  SM: 'Sales Manager (SM)',
  SE: 'Sales Executive (SE)',
  DIREKSI: 'Owner / Direksi',
  ADMIN: 'Admin Sales & Transaksi',
  TL: 'Team Leader (TL)',
  DIGITAL_MARKETING: 'Digital Marketing',
  SALES_PARTNER: 'Sales Partner / Agen',
  REFERRAL_PARTNER: 'Referral Partner',
  CLIPPER: 'Afiliator Clipper',
  LANDOWNER: 'Pemilik Lahan KSO (Read-Only)',
};

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

export const OrgUserManagementPage: React.FC<OrgUserManagementPageProps> = ({
  projectId,
  projectName,
  projects,
}) => {
  const [users, setUsers] = useState<OrgUserRow[]>([]);
  const [allowedRoles, setAllowedRoles] = useState<string[]>([
    'IT',
    'SM',
    'SE',
    'DIREKSI',
    'ADMIN',
    'TL',
    'DIGITAL_MARKETING',
    'SALES_PARTNER',
    'REFERRAL_PARTNER',
    'CLIPPER',
    'LANDOWNER',
  ]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState<string>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  // Form tambah user
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('SE');
  const [userProjectId, setUserProjectId] = useState(projectId);
  const [password, setPassword] = useState('');
  const [supervisorEmail, setSupervisorEmail] = useState('');

  // State edit inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState('SE');
  const [editProjectId, setEditProjectId] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [archivedUsers, setArchivedUsers] = useState<
    Array<{ id: string; email: string; name: string; role: string; projectId: string; deletedAt: string; deletedBy: string }>
  >([]);
  const actorRole = String(loadAuthSession()?.role || '').toUpperCase();
  const isSmActor = actorRole === 'SM';
  const isPlatformSuperadmin = ['SUPERADMIN', 'SUPERADMIN_IT'].includes(actorRole);
  const smOptions = useMemo(
    () =>
      users
        .filter((u) => String(u.role || '').toUpperCase() === 'SM' && u.isActive)
        .map((u) => ({ email: u.email, name: u.name || u.email })),
    [users]
  );
  const [tenantsList, setTenantsList] = useState<
    Array<{ id: string; companyName: string; projects: Array<{ id: string; name: string }> }>
  >([]);
  const [formTenantId, setFormTenantId] = useState<string>('andara_rejo_makmur');
  const [filterTenantId, setFilterTenantId] = useState<string>('ALL');

  const projectOptions = useMemo(() => {
    if (isPlatformSuperadmin && tenantsList.length > 0) {
      const t = tenantsList.find((item) => item.id === formTenantId);
      if (t) {
        return t.projects.map((p) => ({ id: p.id, nama: p.name }));
      }
    }
    if (Array.isArray(projects) && projects.length > 0) {
      return projects.map((p) => ({ id: p.id, nama: p.nama }));
    }
    return projectId ? [{ id: projectId, nama: projectName || projectId }] : [];
  }, [isPlatformSuperadmin, tenantsList, formTenantId, projects, projectId, projectName]);

  const tenantNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of tenantsList) map[t.id] = t.companyName;
    return map;
  }, [tenantsList]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/org/users', {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memuat daftar user.');
        return;
      }
      setUsers(
        Array.isArray(json.users)
          ? json.users.filter(
              (u: OrgUserRow) =>
                !['SUPERADMIN', 'SUPERADMIN_IT'].includes(String(u.role || '').toUpperCase()) &&
                !String(u.email || '').toLowerCase().endsWith('@developersalesos.com')
            )
          : []
      );
      if (Array.isArray(json.allowedRoles) && json.allowedRoles.length > 0) {
        setAllowedRoles(json.allowedRoles);
      }
      const archRes = await fetch('/api/org/users/archived', {
        credentials: 'include',
        headers: getAuthHeaders(),
      }).catch(() => null);
      if (archRes && archRes.ok) {
        const archJson = await archRes.json().catch(() => null);
        if (archJson?.ok && Array.isArray(archJson.users)) {
          setArchivedUsers(archJson.users);
        }
      }
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (!isPlatformSuperadmin) return;
    let cancelled = false;
    fetch('/api/superadmin/overview', {
      credentials: 'include',
      headers: getAuthHeaders(),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.ok || !Array.isArray(json.tenants)) return;
        const mapped = json.tenants.map((t: any) => ({
          id: String(t.id),
          companyName: String(t.companyName || t.id),
          projects: Array.isArray(t.projects)
            ? t.projects.map((p: any) => ({ id: String(p.id), name: String(p.name || p.id) }))
            : [],
        }));
        setTenantsList(mapped);
        if (mapped.length > 0 && !mapped.some((t: any) => t.id === formTenantId)) {
          setFormTenantId(mapped[0].id);
          if (mapped[0].projects[0]?.id) setUserProjectId(mapped[0].projects[0].id);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isPlatformSuperadmin]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/org/users', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          role,
          password,
          projectId: userProjectId.trim() || projectId,
          ...(role === 'SE' && !isSmActor && supervisorEmail ? { supervisorEmail } : {}),
          ...(isPlatformSuperadmin && formTenantId ? { tenantId: formTenantId } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal membuat user baru.');
        return;
      }
      setUsers((prev) => [json.user, ...prev]);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setSupervisorEmail('');
      setShowAddForm(false);
      setSuccessMsg(`Akun ${json.user.name} (${json.user.role}) berhasil ditambahkan.`);
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (u: OrgUserRow) => {
    setEditingId(u.id);
    setEditName(u.name);
    setEditEmail(u.email);
    setEditPhone(u.phone || '');
    setEditRole(allowedRoles.includes(u.role) ? u.role : 'SE');
    setEditProjectId(u.projectId || projectId);
    setEditIsActive(u.isActive);
    setEditPassword('');
    setError(null);
    setSuccessMsg(null);
  };

  const handleSaveEdit = async (u: OrgUserRow) => {
    if (!editName.trim() || !editEmail.trim()) {
      setError('Nama dan email wajib diisi.');
      return;
    }
    if (editPassword && editPassword.length < 8) {
      setError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload: Record<string, any> = {
        userId: u.id,
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim() || null,
        projectId: editProjectId.trim() || u.projectId,
        isActive: editIsActive,
      };
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(u.role)) {
        payload.role = editRole;
      }
      if (editPassword.trim()) {
        payload.password = editPassword.trim();
      }
      const res = await fetch('/api/org/users', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memperbarui data user.');
        return;
      }
      if (json.user) {
        setUsers((prev) => prev.map((item) => (item.id === u.id ? json.user : item)));
      }
      setEditingId(null);
      setEditPassword('');
      setSuccessMsg(
        editPassword.trim()
          ? `Data & kata sandi ${editName.trim()} berhasil diperbarui.`
          : `Data ${editName.trim()} berhasil diperbarui.`
      );
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (u: OrgUserRow) => {
    if (
      u.role.toUpperCase() === 'SE' &&
      u.isActive &&
      !window.confirm(
        `Nonaktifkan akun SE "${u.name}"?\n\nLead aktif milik SE ini akan otomatis dipindahkan ke Lead Pool, dan lead dengan janji follow-up H-1 akan langsung dibagi rata (round-robin) ke SE aktif.`
      )
    ) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/org/users', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ userId: u.id, isActive: !u.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memperbarui status user.');
        return;
      }
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, isActive: Boolean(json.isActive) } : item))
      );
      const poolCount = Number(json.releasedToPoolCount || 0);
      const rrCount = Number(json.distributedRoundRobinCount || 0);
      const leadInfo =
        poolCount > 0 || rrCount > 0
          ? ` (${poolCount} lead masuk Lead Pool, ${rrCount} lead H-1 dibagi rata ke SE aktif)`
          : '';
      setSuccessMsg(`Status akun ${u.name} diubah menjadi ${json.isActive ? 'Aktif' : 'Nonaktif'}.${leadInfo}`);
    } catch {
      setError('Gagal menghubungi server.');
    }
  };

  const handleDeleteUser = async (u: OrgUserRow) => {
    if (!window.confirm(`Hapus permanen user "${u.name}" (${u.email})?`)) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/org/users?id=${encodeURIComponent(u.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal menghapus user.');
        return;
      }
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      const poolCount = Number(json.releasedToPoolCount || 0);
      const rrCount = Number(json.distributedRoundRobinCount || 0);
      const leadInfo =
        poolCount > 0 || rrCount > 0
          ? ` (${poolCount} lead masuk Lead Pool, ${rrCount} lead H-1 dibagi rata ke SE aktif)`
          : '';
      setSuccessMsg(`Akun ${u.name} telah dihapus.${leadInfo}`);
    } catch {
      setError('Gagal menghubungi server.');
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchTenant = !isPlatformSuperadmin || filterTenantId === 'ALL' || u.tenantId === filterTenantId;
      const matchRole = filterRole === 'ALL' || u.role.toUpperCase() === filterRole;
      const q = searchTerm.toLowerCase().trim();
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q);
      return matchTenant && matchRole && matchSearch;
    });
  }, [users, filterRole, searchTerm, isPlatformSuperadmin, filterTenantId]);

  const activeCount = users.filter((u) => u.isActive).length;
  const inactiveCount = users.length - activeCount;
  const salesPartnerCount = users.filter((u) => u.role.toUpperCase() === 'SALES_PARTNER').length;
  const referralPartnerCount = users.filter((u) => u.role.toUpperCase() === 'REFERRAL_PARTNER').length;

  const openAddFormWithRole = (presetRole: string) => {
    setRole(presetRole);
    setShowAddForm(true);
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Header */}
      <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="size-12 rounded-2xl bg-terracotta/10 border border-terracotta/20 flex items-center justify-center shrink-0">
              <Users className="size-6 text-terracotta" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold text-espresso">
                  Manajemen Akun &amp; Mitra Organisasi
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-olive/10 text-olive text-[11px] font-bold border border-olive/20">
                  <ShieldCheck className="size-3" /> CRUD Lengkap · DB Asli
                </span>
              </div>
              <p className="text-xs text-warmmuted mt-1">
                {isPlatformSuperadmin ? 'Lintas Semua Developer / Tenant' : projectName} · Kelola akun internal, <strong>Sales Partner</strong>, dan <strong>Referral Partner</strong>, ubah role, reset kata sandi, dan status akses.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadUsers}
              className="h-9 sm:h-10 px-3 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-espresso text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
            </button>
            <button
              type="button"
              onClick={() => openAddFormWithRole('SALES_PARTNER')}
              className="h-9 sm:h-10 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="size-3.5" /> + Sales Partner
            </button>
            <button
              type="button"
              onClick={() => openAddFormWithRole('REFERRAL_PARTNER')}
              className="h-9 sm:h-10 px-3 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="size-3.5" /> + Referral
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="h-9 sm:h-10 px-4 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0 shadow-sm whitespace-nowrap"
            >
              <UserPlus className="size-4" /> {showAddForm ? 'Tutup Form' : 'Tambah User Baru'}
            </button>
          </div>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Total Akun Terdaftar</span>
          <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
            {users.length} <span className="text-xs font-normal text-warmmuted">User</span>
          </span>
        </div>
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Akun Aktif</span>
          <span className="text-xl font-bold text-olive mt-1 block tabular-nums">
            {activeCount} <span className="text-xs font-normal text-olive">Aktif</span>
          </span>
        </div>
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Akun Dinonaktifkan</span>
          <span className="text-xl font-bold text-terracotta mt-1 block tabular-nums">
            {inactiveCount} <span className="text-xs font-normal text-terracotta">Nonaktif</span>
          </span>
        </div>
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Mitra Penjualan &amp; Referral</span>
          <div className="flex items-center gap-3 mt-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setFilterRole('SALES_PARTNER')}
              className="text-amber-800 hover:underline cursor-pointer"
            >
              {salesPartnerCount} Sales Partner
            </button>
            <span className="text-warmborder">·</span>
            <button
              type="button"
              onClick={() => setFilterRole('REFERRAL_PARTNER')}
              className="text-emerald-800 hover:underline cursor-pointer"
            >
              {referralPartnerCount} Referral
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="px-4 py-3 rounded-xl bg-olive/10 border border-olive/30 text-olive text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Form Tambah User */}
      {showAddForm && (
        <form
          onSubmit={handleCreateUser}
          className="bg-white border-2 border-terracotta/30 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2 pb-3 border-b border-warmborder">
            <UserPlus className="size-4 text-terracotta" /> Daftarkan User Baru
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
            <div>
              <label className="font-bold text-espresso block mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-espresso block mb-1">Email Login *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="budi@andararejomakmur.co.id"
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-espresso block mb-1">Role (6 Role Utama) *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso font-bold"
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>
                    {BASIC_ROLE_LABELS[r] || r}
                  </option>
                ))}
              </select>
            </div>
            {role === 'SE' && !isSmActor && (
              <div>
                <label className="font-bold text-espresso block mb-1">SM Supervisor * (wajib)</label>
                <select
                  required
                  value={supervisorEmail}
                  onChange={(e) => setSupervisorEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso font-bold"
                >
                  <option value="">Pilih SM supervisor...</option>
                  {smOptions.map((sm) => (
                    <option key={sm.email} value={sm.email}>
                      {sm.name} ({sm.email})
                    </option>
                  ))}
                </select>
                {smOptions.length === 0 && (
                  <p className="text-[11px] text-rose-700 mt-1">
                    Belum ada SM aktif di tenant ini. Buat atau aktifkan SM dulu.
                  </p>
                )}
              </div>
            )}
            {role === 'SE' && isSmActor && (
              <div className="flex items-end">
                <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 w-full">
                  SE otomatis terhubung ke akun SM Anda sebagai supervisor.
                </p>
              </div>
            )}
            <div>
              <label className="font-bold text-espresso block mb-1">No. WhatsApp</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+62812..."
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso"
              />
            </div>
            {isPlatformSuperadmin && tenantsList.length > 0 && (
              <div>
                <label className="font-bold text-espresso block mb-1">Developer / Tenant Tujuan *</label>
                <select
                  value={formTenantId}
                  onChange={(e) => {
                    const nextTid = e.target.value;
                    setFormTenantId(nextTid);
                    const nextTenant = tenantsList.find((t) => t.id === nextTid);
                    setUserProjectId(nextTenant?.projects[0]?.id || '');
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso font-bold"
                >
                  {tenantsList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.companyName} ({t.id})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="font-bold text-espresso block mb-1">Proyek Default</label>
              <select
                value={userProjectId}
                onChange={(e) => setUserProjectId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso font-semibold"
              >
                {projectOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama} ({p.id})
                  </option>
                ))}
                {userProjectId && !projectOptions.some((p) => p.id === userProjectId) && (
                  <option value={userProjectId}>{userProjectId}</option>
                )}
              </select>
            </div>
            <div>
              <label className="font-bold text-espresso block mb-1">Kata Sandi Awal (min. 8 karakter) *</label>
              <div className="relative">
                <input
                  type={showAddPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full h-10 px-3 pr-10 rounded-xl border border-warmborder bg-sandstone text-espresso"
                />
                <button
                  type="button"
                  onClick={() => setShowAddPassword((v) => !v)}
                  aria-label="Toggle kata sandi awal"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-warmmuted hover:text-espresso cursor-pointer"
                >
                  {showAddPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-warmborder">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : 'Simpan User Baru'}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search */}
      <div className="bg-white border border-warmborder rounded-2xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-wrap items-center gap-1.5 bg-sandstone/70 p-1 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setFilterRole('ALL')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              filterRole === 'ALL' ? 'bg-espresso text-white' : 'text-warmmuted hover:text-espresso'
            }`}
          >
            Semua ({users.length})
          </button>
          {allowedRoles.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setFilterRole(r)}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                filterRole === r ? 'bg-espresso text-white' : 'text-warmmuted hover:text-espresso'
              }`}
            >
              {r === 'DIREKSI' ? 'OWNER' : formatRoleDisplay(r)} ({users.filter((u) => u.role.toUpperCase() === r).length})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {isPlatformSuperadmin && tenantsList.length > 0 && (
            <select
              value={filterTenantId}
              onChange={(e) => setFilterTenantId(e.target.value)}
              className="h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-xs font-bold text-espresso"
            >
              <option value="ALL">Semua Developer ({tenantsList.length})</option>
              {tenantsList.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.companyName}
                </option>
              ))}
            </select>
          )}
          <div className="relative flex-1 lg:w-72">
            <Search className="size-4 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama, email, atau WA..."
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-warmborder bg-sandstone text-xs font-medium text-espresso"
            />
          </div>
        </div>
      </div>

      {/* Daftar User (Dipisah Per Tenant saat SUPERADMIN / SUPERADMIN_IT) */}
      {(() => {
        const renderUserRows = (rows: OrgUserRow[]) =>
          rows.map((u) => {
                  const isSuper = ['SUPERADMIN', 'SUPERADMIN_IT'].includes(u.role);
                  const isEditing = editingId === u.id;
                  return (
                    <React.Fragment key={u.id}>
                      <tr className="hover:bg-sandstone/30 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-espresso">{u.name}</div>
                          <div className="text-[11px] text-warmmuted">{u.email}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-espresso text-white text-[10px] font-bold">
                            {BASIC_ROLE_LABELS[u.role] || u.role}
                          </span>
                          <div className="text-[11px] text-warmmuted mt-1">
                            {isPlatformSuperadmin && u.tenantId
                              ? `${tenantNameMap[u.tenantId] || u.tenantId} · `
                              : ''}
                            {u.projectId}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-espresso font-medium">{u.phone || '-'}</div>
                          <div className="text-[11px] text-warmmuted">
                            {u.totpEnabled ? '2FA TOTP Aktif' : '2FA Belum Aktif'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              u.isActive
                                ? 'bg-olive/10 text-olive border-olive/30'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {u.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => (isEditing ? setEditingId(null) : startEdit(u))}
                              className="h-8 px-2.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-bold flex items-center gap-1 cursor-pointer"
                              title="Edit Data & Kata Sandi"
                            >
                              <Edit3 className="size-3.5" /> {isEditing ? 'Tutup' : 'Edit'}
                            </button>
                            {!isSuper && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(u)}
                                  className={`h-8 px-2.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                                    u.isActive
                                      ? 'bg-amber-50 hover:bg-amber-100 text-terracotta'
                                      : 'bg-olive/10 hover:bg-olive/20 text-olive'
                                  }`}
                                  title={u.isActive ? 'Nonaktifkan User' : 'Aktifkan User'}
                                >
                                  {u.isActive ? (
                                    <Ban className="size-3.5" />
                                  ) : (
                                    <CheckCircle2 className="size-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u)}
                                  className="h-8 px-2.5 rounded-lg bg-sandstone hover:bg-rose-100 text-warmmuted hover:text-rose-700 cursor-pointer"
                                  title="Hapus User"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>

                      {isEditing && (
                        <tr className="bg-sandstone/40">
                          <td colSpan={5} className="p-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                              <div>
                                <label className="font-bold text-espresso block mb-1">Nama Lengkap</label>
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso font-medium"
                                />
                              </div>
                              <div>
                                <label className="font-bold text-espresso block mb-1">Email</label>
                                <input
                                  type="email"
                                  value={editEmail}
                                  onChange={(e) => setEditEmail(e.target.value)}
                                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
                                />
                              </div>
                              <div>
                                <label className="font-bold text-espresso block mb-1">No. WhatsApp</label>
                                <input
                                  type="text"
                                  value={editPhone}
                                  onChange={(e) => setEditPhone(e.target.value)}
                                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
                                />
                              </div>
                              <div>
                                <label className="font-bold text-espresso block mb-1">Role</label>
                                <select
                                  value={editRole}
                                  disabled={isSuper}
                                  onChange={(e) => setEditRole(e.target.value)}
                                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso font-bold disabled:opacity-60"
                                >
                                  {allowedRoles.map((r) => (
                                    <option key={r} value={r}>
                                      {BASIC_ROLE_LABELS[r] || r}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="font-bold text-espresso block mb-1">Penugasan Proyek</label>
                                <select
                                  value={editProjectId}
                                  onChange={(e) => setEditProjectId(e.target.value)}
                                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso font-semibold"
                                >
                                  {projectOptions.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.nama} ({p.id})
                                    </option>
                                  ))}
                                  {editProjectId && !projectOptions.some((p) => p.id === editProjectId) && (
                                    <option value={editProjectId}>{editProjectId}</option>
                                  )}
                                </select>
                              </div>
                              <div>
                                <label className="font-bold text-espresso block mb-1">Status Akun</label>
                                <select
                                  value={editIsActive ? 'ACTIVE' : 'INACTIVE'}
                                  onChange={(e) => setEditIsActive(e.target.value === 'ACTIVE')}
                                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso font-bold"
                                >
                                  <option value="ACTIVE">Aktif</option>
                                  <option value="INACTIVE">Nonaktif</option>
                                </select>
                              </div>
                              <div className="sm:col-span-2">
                                <label className="font-bold text-espresso flex items-center gap-1 mb-1">
                                  <KeyRound className="size-3 text-terracotta" /> Ubah Kata Sandi Baru (opsional, min. 8 karakter)
                                </label>
                                <div className="relative">
                                  <input
                                    type={showEditPassword ? 'text' : 'password'}
                                    value={editPassword}
                                    onChange={(e) => setEditPassword(e.target.value)}
                                    placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
                                    className="w-full h-9 px-2.5 pr-9 rounded-lg border border-warmborder bg-white text-espresso"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowEditPassword((v) => !v)}
                                    aria-label="Toggle kata sandi baru"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-warmmuted hover:text-espresso cursor-pointer"
                                  >
                                    {showEditPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                  </button>
                                </div>
                              </div>
                              <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="h-8 px-3 rounded-lg border border-warmborder bg-white text-espresso font-bold cursor-pointer"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => handleSaveEdit(u)}
                                  className="h-8 px-4 rounded-lg bg-olive text-white font-bold cursor-pointer disabled:opacity-50"
                                >
                                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                });

        const renderTableCard = (rows: OrgUserRow[], headerTitle?: string) => (
          <div className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-xs">
            {headerTitle && (
              <div className="px-4 py-3 bg-sandstone/40 border-b border-warmborder flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-espresso">{headerTitle}</span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-espresso text-white">
                  {rows.length} Akun
                </span>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sandstone/70 border-b border-warmborder text-[11px] font-black uppercase tracking-wider text-warmmuted">
                  <tr>
                    <th className="py-3 px-4">Nama &amp; Email</th>
                    <th className="py-3 px-4">Role &amp; Proyek</th>
                    <th className="py-3 px-4">WhatsApp &amp; 2FA</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi CRUD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warmborder">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-warmmuted">
                        Memuat daftar user dari database...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-warmmuted">
                        Tidak ada user yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    renderUserRows(rows)
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );

        if (isPlatformSuperadmin && filterTenantId === 'ALL' && !loading && filteredUsers.length > 0) {
          const grouped = new Map<string, OrgUserRow[]>();
          for (const u of filteredUsers) {
            const tid = u.tenantId || 'andara_rejo_makmur';
            if (!grouped.has(tid)) grouped.set(tid, []);
            grouped.get(tid)!.push(u);
          }
          return (
            <div className="space-y-4">
              {Array.from(grouped.entries()).map(([tid, rows]) => (
                <React.Fragment key={tid}>
                  {renderTableCard(rows, `${tenantNameMap[tid] || tid} (${tid})`)}
                </React.Fragment>
              ))}
            </div>
          );
        }

        return renderTableCard(
          filteredUsers,
          isPlatformSuperadmin && filterTenantId !== 'ALL'
            ? `${tenantNameMap[filterTenantId] || filterTenantId} (${filterTenantId})`
            : undefined
        );
      })()}

      {archivedUsers.length > 0 && (
        <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 shadow-xs space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-espresso">
            <Archive className="size-4 text-warmmuted" />
            <span>Arsip User Dihapus (Dokumentasi Audit IT · {archivedUsers.length} akun)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {archivedUsers.map((au) => (
              <div key={au.id} className="p-3 rounded-xl border border-warmborder bg-sandstone/30 space-y-1">
                <div className="font-bold text-espresso">{au.name}</div>
                <div className="text-[11px] text-warmmuted">{au.email} · {BASIC_ROLE_LABELS[au.role] || au.role}</div>
                <div className="text-[10px] text-rose-700 font-semibold">
                  Dihapus {new Date(au.deletedAt).toLocaleDateString('id-ID')} oleh {au.deletedBy || 'Admin/IT'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
