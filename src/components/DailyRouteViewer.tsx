// ============================================================================
// DAILY ROUTE VIEWER - DEVELOPER SALES OS
// GPS-Guided Canvassing Route for Sales Executive (Printable & Mobile-First)
// ============================================================================

import { useEffect, useState } from 'react';
import {
  MapPin,
  ChevronDown,
  Printer,
  X,
  Navigation,
  Plus,
  Trash2,
  Edit3,
  RotateCcw,
  Camera,
  CloudRain,
  LocateFixed,
  AlertTriangle,
  Sun,
} from 'lucide-react';
import { CustomDropdown } from './ui/CustomDropdown';
import { SeRundownCarousel } from './se/SeRundownCarousel';
import { generateDailyRoutePlan } from '../lib/playbook/route-generator';
import {
  getQueryParam,
  setQueryParam,
  loadPersistedState,
  savePersistedState,
} from '../lib/navigation/router';
import type { DailyRoutePlan, DailyRouteWaypoint } from '../lib/playbook/types';
import {
  canManageProjectStages,
  fetchProjectStageStates,
  generateProjectIntelligenceStages,
  saveProjectStageState,
} from '../lib/projects/project-stages';

const VALID_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

interface CustomWaypoint extends DailyRouteWaypoint {
  isCustom?: boolean;
  visited?: boolean;
  photoProofUrl?: string;
  targetLat?: number;
  targetLng?: number;
  validatedLat?: number;
  validatedLng?: number;
  validationDistanceM?: number;
  validationStatus?: 'TERVALIDASI' | 'PERLU_DILENGKAPI' | 'TANPA_GPS';
  validationMessage?: string;
  gpsSkipReason?: string;
}

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

interface DailyRouteViewerProps {
  projectId?: string;
  projectName?: string;
  userEmail?: string;
  userRole?: string;
  variant?: 'modal' | 'page';
  onClose?: () => void;
}

function normalizeWaypoints(val: unknown, fallback: CustomWaypoint[]): CustomWaypoint[] {
  let cur = val;
  for (let i = 0; i < 4 && typeof cur === 'string'; i += 1) {
    try {
      cur = JSON.parse(cur);
    } catch {
      break;
    }
  }
  return Array.isArray(cur) ? (cur as CustomWaypoint[]) : fallback;
}

export function DailyRouteViewer({
  projectId = 'proj-the-park-01',
  projectName = 'The Park Townhouse Sukoharjo',
  userEmail = 'raka@andararejomakmur.co.id',
  userRole = 'SE',
  variant = 'modal',
  onClose,
}: DailyRouteViewerProps) {
  const canManageStage = canManageProjectStages(userRole);
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const urlTab = variant === 'page' ? getQueryParam('tab') : null;
    if (urlTab && VALID_DAYS.includes(urlTab)) return urlTab;
    return loadPersistedState<string>(`devos_route_day_${projectId}`, 'Senin');
  });

  const isTheParkProject = (pid: string): boolean =>
    pid === 'the-park-sukoharjo' || pid === 'proj-the-park-01';

  const isStaleWaypointsForProject = (wps: unknown, pid: string): boolean => {
    if (!Array.isArray(wps) || wps.length === 0) return true;
    if (isTheParkProject(pid)) return false;
    const sample = JSON.stringify(wps.slice(0, 4));
    return /The Park|Solo Baru|RS Indriati|Trangsan|Satya Negara|Pakuwon Mall|BSI KC/i.test(sample);
  };

  const isStaleRouteForProject = (plan: DailyRoutePlan | null | undefined, pid: string): boolean => {
    if (!plan || !Array.isArray(plan.waypoints) || plan.waypoints.length === 0) return true;
    if (isTheParkProject(pid)) return false;
    return isStaleWaypointsForProject(plan.waypoints, pid);
  };

  const [serverRoutes, setServerRoutes] = useState<Record<string, DailyRoutePlan> | null>(null);
  const emptyDynamicRoute: DailyRoutePlan = {
    id: `route-${projectId}-${selectedDay.toLowerCase()}`,
    projectId,
    projectName,
    dayName: selectedDay,
    routeName: `Rute Kanvasing ${projectName}`,
    startPoint: { name: `Gerbang ${projectName}`, lat: -7.7, lng: 110.6 },
    waypoints: [],
    totalDistanceKm: 0,
    estimatedHours: 0,
    totalLeadTarget: 0,
    hourlySchedule: [],
  };
  const baseRoute: DailyRoutePlan =
    serverRoutes?.[selectedDay] ||
    (isTheParkProject(projectId) ? generateDailyRoutePlan(selectedDay) : emptyDynamicRoute);
  const [waypoints, setWaypoints] = useState<CustomWaypoint[]>(() => {
    const localSaved = loadPersistedState<unknown>(
      `devos_route_wp_${projectId}_${selectedDay}`,
      null
    );
    const parsed = normalizeWaypoints(localSaved, baseRoute.waypoints);
    if (isStaleWaypointsForProject(parsed, projectId)) {
      try {
        localStorage.removeItem(`devos_route_wp_${projectId}_${selectedDay}`);
      } catch {
        // ignore
      }
      return baseRoute.waypoints;
    }
    return parsed;
  });
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingOrder, setEditingOrder] = useState<number | null>(null);
  const [wpName, setWpName] = useState('');
  const [wpCategory, setWpCategory] = useState<DailyRouteWaypoint['category']>('Perkantoran & RS');
  const [wpObjective, setWpObjective] = useState('');
  const [wpDriveMin, setWpDriveMin] = useState(10);
  const [wpDurationMin, setWpDurationMin] = useState(60);
  const [wpFlyers, setWpFlyers] = useState(15);
  const [wpLeads, setWpLeads] = useState(3);
  const [validatingOrder, setValidatingOrder] = useState<number | null>(null);
  const [expandedWpOrder, setExpandedWpOrder] = useState<number | null>(null);
  const [skipFormOrder, setSkipFormOrder] = useState<number | null>(null);
  const [skipReasonInput, setSkipReasonInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [dbSeNames, setDbSeNames] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    fetch(`/api/dashboard/summary?projectId=${encodeURIComponent(projectId)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.ok || !Array.isArray(json.seTeamPerformance)) return;
        const names = json.seTeamPerformance.map((s: any) => String(s.nama || '').trim()).filter(Boolean);
        setDbSeNames(Array.from(new Set(names)));
      })
      .catch(() => { /* ignore */ });
    return () => { active = false; };
  }, [projectId]);

  // F62: Rain, absence & route replanning states
  const [isRainMode, setIsRainMode] = useState<boolean>(() =>
    loadPersistedState<boolean>(`devos_route_rain_${projectId}`, false)
  );
  const [substituteSe, setSubstituteSe] = useState<string | null>(() =>
    loadPersistedState<string | null>(`devos_route_sub_${projectId}`, null)
  );

  const toggleRainMode = () => {
    const next = !isRainMode;
    setIsRainMode(next);
    savePersistedState(`devos_route_rain_${projectId}`, next);
    if (next) {
      showToast('Mode Cuaca Buruk Aktif: Titik rute dialihkan ke lokasi indoor/mall terdekat.');
    } else {
      showToast('Kembali ke rute normal lapangan.');
    }
  };

  const handleSetSubstitute = (name: string | null) => {
    setSubstituteSe(name);
    savePersistedState(`devos_route_sub_${projectId}`, name);
    if (name) {
      showToast(`Rute hari ${selectedDay} berhasil ditugaskan ke ${name}`);
    } else {
      showToast('Penugasan rute dikembalikan ke SE awal.');
    }
  };

  const indoorSubstitutes: Record<string, string> = {
    'Alun-Alun Satya Negara Sukoharjo': 'The Park Mall Solo Baru (Lobby Atrium Indoor)',
    'Gelora Merdeka Sukoharjo': 'Pakuwon Mall Solo Baru (Ground Floor Customer Walk)',
    'Taman Pakujoyo Gayam': 'RS Indriati Solo Baru (Kantin Dokter & Ruang Tunggu)',
    'CFD Jl. Veteran Sukoharjo': 'Bank BSI KC Solo Baru (Customer Lounge)',
  };

  const safeWaypoints: CustomWaypoint[] = Array.isArray(waypoints)
    ? waypoints
    : baseRoute.waypoints;

  const effectiveWaypoints: CustomWaypoint[] = isRainMode
    ? safeWaypoints.map((w) => {
        const matchedIndoor = isTheParkProject(projectId) ? indoorSubstitutes[w.name] : undefined;
        return {
          ...w,
          name: matchedIndoor || `${w.name} (Zona Indoor / Beratap)`,
          category: (matchedIndoor ? 'Pusat Belanja & Mal' : w.category) as DailyRouteWaypoint['category'],
          canvassingObjective: `Replan Hujan: Sapa pengunjung di area beratap/indoor tanpa basah kuyup. ${w.canvassingObjective}`,
        };
      })
    : safeWaypoints;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    if (isTheParkProject(projectId)) {
      setServerRoutes(null);
      return;
    }
    let cancelled = false;
    fetchProjectStageStates(projectId).then(async (states) => {
      if (cancelled) return;
      const state = states?.find((s) => s.stageKey === 'rute_harian');
      const routesMap = (state?.payload as { routes?: Record<string, DailyRoutePlan> } | undefined)?.routes;
      if (routesMap && routesMap[selectedDay] && !isStaleRouteForProject(routesMap[selectedDay], projectId)) {
        setServerRoutes(routesMap);
        return;
      }
      const gen = await generateProjectIntelligenceStages(projectId, ['rute_harian']);
      if (cancelled || !gen.ok || !gen.ruteHarian?.routes) return;
      const nextRoutes = gen.ruteHarian.routes as Record<string, DailyRoutePlan>;
      setServerRoutes(nextRoutes);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    savePersistedState(`devos_route_day_${projectId}`, selectedDay);
    if (variant === 'page') {
      setQueryParam('tab', selectedDay);
    }
    const fallbackPlan =
      serverRoutes?.[selectedDay] ||
      (isTheParkProject(projectId) ? generateDailyRoutePlan(selectedDay) : emptyDynamicRoute);
    const localSaved = loadPersistedState<unknown>(
      `devos_route_wp_${projectId}_${selectedDay}`,
      null
    );
    const parsedLocal = normalizeWaypoints(localSaved, fallbackPlan.waypoints);
    if (localSaved && isStaleWaypointsForProject(parsedLocal, projectId)) {
      try {
        localStorage.removeItem(`devos_route_wp_${projectId}_${selectedDay}`);
      } catch {
        // ignore
      }
    }
    const initialWps =
      localSaved && !isStaleWaypointsForProject(parsedLocal, projectId)
        ? parsedLocal
        : fallbackPlan.waypoints;
    setWaypoints(initialWps);

    if (isTheParkProject(projectId)) {
      fetch(`/api/se/routes?day=${encodeURIComponent(selectedDay)}`, {
        headers: { 'X-User-Email': userEmail, 'X-User-Role': userRole },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.ok && Array.isArray(json.waypoints) && json.waypoints.length > 0) {
            setWaypoints(json.waypoints);
            savePersistedState(`devos_route_wp_${projectId}_${selectedDay}`, json.waypoints);
          }
        })
        .catch(() => {});
    }
  }, [selectedDay, projectId, variant, userEmail, userRole, serverRoutes]);

  const persistWaypoints = async (next: CustomWaypoint[]) => {
    if (!canManageStage) {
      showToast('Akses ditolak: Hanya SM, ADMIN, dan DIREKSI yang dapat mengubah rute proyek.');
      return;
    }
    const reordered = next.map((w, idx) => ({ ...w, order: idx + 1 }));
    setWaypoints(reordered);
    savePersistedState(`devos_route_wp_${projectId}_${selectedDay}`, reordered);
    try {
      const res = await fetch('/api/se/routes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': userEmail,
          'X-User-Role': userRole,
        },
        body: JSON.stringify({ dayName: selectedDay, waypoints: reordered }),
      });
      if (!res.ok) {
        showToast('Rute tersimpan lokal, tetapi gagal sinkron ke server.');
        return;
      }
      void saveProjectStageState(projectId, 'rute_harian', {
        status: 'COMPLETED',
        payload: { dayName: selectedDay, totalWaypoints: reordered.length },
      });
    } catch {
      showToast('Rute tersimpan lokal, tetapi gagal sinkron ke server.');
    }
  };

  const resetFormFields = () => {
    setEditingOrder(null);
    setWpName('');
    setWpCategory('Perkantoran & RS');
    setWpObjective('');
    setWpDriveMin(10);
    setWpDurationMin(60);
    setWpFlyers(15);
    setWpLeads(3);
  };

  const handleSaveWaypoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wpName.trim()) return;
    if (editingOrder !== null) {
      const updated = waypoints.map((w) =>
        w.order === editingOrder
          ? {
              ...w,
              name: wpName.trim(),
              category: wpCategory,
              canvassingObjective: wpObjective.trim() || 'Kunjungan & penyebaran brosur prospek.',
              estimatedDriveMinutes: Number(wpDriveMin),
              canvassingDurationMinutes: Number(wpDurationMin),
              flyersTarget: Number(wpFlyers),
              leadTarget: Number(wpLeads),
              isCustom: true,
            }
          : w
      );
      await persistWaypoints(updated);
      showToast('Titik kunjungan berhasil diperbarui ke database!');
    } else {
      const created: CustomWaypoint = {
        order: waypoints.length + 1,
        name: wpName.trim(),
        category: wpCategory,
        coordinates: baseRoute.startPoint,
        estimatedDriveMinutes: Number(wpDriveMin),
        canvassingDurationMinutes: Number(wpDurationMin),
        canvassingObjective: wpObjective.trim() || 'Kunjungan mandiri & pengumpulan kontak prospek.',
        flyersTarget: Number(wpFlyers),
        leadTarget: Number(wpLeads),
        isCustom: true,
        visited: false,
      };
      await persistWaypoints([...waypoints, created]);
      showToast('Titik kunjungan baru ditambahkan ke rute harian!');
    }
    resetFormFields();
    setShowAddForm(false);
  };

  const handleEditWaypoint = (wp: CustomWaypoint) => {
    setEditingOrder(wp.order);
    setWpName(wp.name);
    setWpCategory(wp.category);
    setWpObjective(wp.canvassingObjective);
    setWpDriveMin(wp.estimatedDriveMinutes);
    setWpDurationMin(wp.canvassingDurationMinutes);
    setWpFlyers(wp.flyersTarget);
    setWpLeads(wp.leadTarget);
    setShowAddForm(true);
  };

  const handleDeleteWaypoint = async (orderNum: number) => {
    const filtered = waypoints.filter((w) => w.order !== orderNum);
    await persistWaypoints(filtered);
    showToast('Titik kunjungan dihapus dari rute.');
  };

  const handleResetDefaultRoute = async () => {
    await persistWaypoints(generateDailyRoutePlan(selectedDay).waypoints);
    showToast(`Rute ${selectedDay} dikembalikan ke rekomendasi sistem.`);
  };

  const route = baseRoute;
  const totalLeadTarget = safeWaypoints.reduce((acc, w) => acc + Number(w.leadTarget || 0), 0);
  const visitedCount = safeWaypoints.filter((w) => w.visited).length;

  const days = VALID_DAYS;

  const outerClass =
    variant === 'page'
      ? 'w-full'
      : 'fixed inset-0 z-50 overflow-y-auto bg-espresso/70 backdrop-blur-sm flex justify-center p-3 md:p-6 animate-in fade-in duration-200';
  const cardClass =
    variant === 'page'
      ? 'bg-white rounded-2xl border border-warmborder w-full flex flex-col overflow-hidden shadow-xs'
      : 'bg-white rounded-3xl shadow-2xl border border-warmborder w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden';

  return (
    <div className={outerClass}>
      <div className={cardClass}>
        {/* Hero Rute Kompak (menggabungkan Judul + Metrik + Progress + Cetak) */}
        <div className="se-m3-hero px-4 py-4 sm:px-6 sm:py-5 text-white space-y-4 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-11 rounded-2xl bg-[#C6F3D5] text-[#0E291A] flex items-center justify-center shadow-sm shrink-0">
                <Navigation className="size-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="se-display text-base sm:text-xl font-extrabold text-white tracking-tight leading-snug truncate">
                    Rute Harian SE
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-white/18 text-[#C6F3D5] shrink-0">
                    {selectedDay}
                  </span>
                </div>
                <p className="text-xs text-white/80 mt-0.5 truncate">
                  {projectName} · Awal: {route.startPoint.name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                aria-label="Cetak Lembar Rute"
                className="min-h-[40px] px-3 rounded-full se-glass-chip text-white hover:bg-white/24 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Printer className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Cetak</span>
              </button>
              {variant === 'modal' && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Rute Harian"
                  className="size-10 rounded-full se-glass-chip text-white hover:bg-white/24 flex items-center justify-center transition cursor-pointer"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="se-glass-chip rounded-2xl p-3 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="se-display text-lg font-extrabold text-white tabular-nums leading-none">
                {visitedCount}/{waypoints.length}
              </p>
              <p className="text-[10px] font-semibold text-[#DCFCE7] mt-1">Titik Selesai</p>
            </div>
            <div className="border-x border-white/18">
              <p className="se-display text-lg font-extrabold text-white tabular-nums leading-none">
                {route.estimatedHours}j
              </p>
              <p className="text-[10px] font-semibold text-[#DCFCE7] mt-1">Estimasi</p>
            </div>
            <div>
              <p className="se-display text-lg font-extrabold text-[#C6F3D5] tabular-nums leading-none">
                {totalLeadTarget}
              </p>
              <p className="text-[10px] font-semibold text-[#DCFCE7] mt-1">Target Lead</p>
            </div>
          </div>

          <div className="h-1.5 rounded-full bg-white/18 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#86EFAC] transition-all duration-300"
              style={{
                width: `${waypoints.length > 0 ? Math.max(visitedCount > 0 ? 8 : 0, Math.round((visitedCount / waypoints.length) * 100)) : 0}%`,
              }}
            />
          </div>
        </div>

        {/* Bar Pilih Hari (grid 6 pill pendek tanpa geser di mobile) + Cuaca & SE */}
        <div className="px-4 sm:px-6 py-3 bg-white border-b border-[#D4E4D8] space-y-2.5 shrink-0">
          <div className="grid grid-cols-6 gap-1.5">
            {days.map((day) => {
              const active = selectedDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[40px] px-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                    active
                      ? 'bg-[#143321] text-white shadow-xs'
                      : 'bg-[#F5FAF6] text-[#143321] border border-[#D4E4D8] hover:bg-[#DCFCE7]'
                  }`}
                >
                  <span className="sm:hidden">{day.slice(0, 3)}</span>
                  <span className="hidden sm:inline">{day}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
            <button
              type="button"
              onClick={toggleRainMode}
              className={`min-h-[42px] px-3.5 rounded-full text-xs font-extrabold transition cursor-pointer inline-flex items-center justify-center gap-2 border ${
                isRainMode
                  ? 'bg-[#2563EB] text-white border-[#1D4ED8]'
                  : 'bg-[#F5FAF6] text-[#143321] border-[#D4E4D8] hover:bg-[#DCFCE7]'
              }`}
            >
              {isRainMode ? <CloudRain className="size-4 shrink-0" aria-hidden="true" /> : <Sun className="size-4 shrink-0 text-[#B45309]" aria-hidden="true" />}
              <span>{isRainMode ? 'Mode Hujan Aktif (Indoor)' : 'Replan Cuaca Hujan'}</span>
            </button>

            <CustomDropdown
              variant="pill"
              ariaLabel="Pilih SE yang bertugas"
              value={substituteSe || ''}
              onChange={(val) => handleSetSubstitute(val ? val : null)}
              placeholder="SE Utama (Default)"
              options={[
                { value: '', label: 'SE Utama (Default)' },
                ...dbSeNames.map((name) => ({ value: name, label: name })),
              ]}
            />
          </div>

          {isRainMode && (
            <p className="text-[11px] font-bold text-[#1E40AF] bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200">
              SOP §11.2: Rute dialihkan ke lokasi beratap / indoor agar aman.
            </p>
          )}
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-sandstone space-y-5">
          {/* Rundown Jam Auto-Slide Carousel (hijau >15m, kuning 5-15m, merah <5m) */}
          <SeRundownCarousel schedule={route.hourlySchedule} />

          {/* Waypoints Flow + Manual Input Controls */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
                <MapPin className="size-4 text-terracotta shrink-0" />
                <span>Titik Kunjungan Lapangan Terurut ({waypoints.length} Titik)</span>
              </h3>
              {canManageStage && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetDefaultRoute}
                    className="min-h-[44px] px-3 rounded-xl bg-white border border-warmborder text-warmmuted hover:text-espresso text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Rekomendasi AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetFormFields();
                      setShowAddForm((prev) => !prev);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-espresso text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="size-4 text-amber-400" />
                    <span>Tambah Titik Manual</span>
                  </button>
                </div>
              )}
            </div>

            {showAddForm && (
              <form
                onSubmit={handleSaveWaypoint}
                className="p-4 rounded-2xl bg-white border-2 border-terracotta/40 space-y-3"
              >
                <h4 className="text-xs font-extrabold text-terracotta uppercase">
                  {editingOrder !== null ? `Edit Titik Kunjungan #${editingOrder}` : 'Tambah Titik Kunjungan Mandiri'}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-espresso mb-1">Nama Lokasi / Area Target *</label>
                    <input
                      required
                      value={wpName}
                      onChange={(e) => setWpName(e.target.value)}
                      placeholder="Contoh: Sentra Ruko Jl. Slamet Riyadi / Klinik Pratama"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-espresso mb-1">Kategori Area</label>
                    <CustomDropdown
                      ariaLabel="Kategori Area"
                      value={wpCategory}
                      onChange={(val) => setWpCategory(val as DailyRouteWaypoint['category'])}
                      triggerClassName="min-h-[44px]"
                      options={[
                        { value: 'Perkantoran & RS', label: 'Perkantoran & RS' },
                        { value: 'Perbankan & Finansial', label: 'Perbankan & Finansial' },
                        { value: 'Pasar & Sentra Niaga', label: 'Pasar & Sentra Niaga' },
                        { value: 'Perumahan Sekitar', label: 'Perumahan Sekitar' },
                      ]}
                    />
                  </div>
                </div>
                <div className="text-xs">
                  <label className="block font-bold text-espresso mb-1">Tujuan &amp; Target Aktivitas</label>
                  <input
                    value={wpObjective}
                    onChange={(e) => setWpObjective(e.target.value)}
                    placeholder="Contoh: Temui pemilik toko & bagikan brosur promo cash bertahap..."
                    className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-warmmuted mb-1">Tempuh (Mnt)</label>
                    <input
                      type="number"
                      min={1}
                      value={wpDriveMin}
                      onChange={(e) => setWpDriveMin(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-warmmuted mb-1">Durasi (Mnt)</label>
                    <input
                      type="number"
                      min={5}
                      value={wpDurationMin}
                      onChange={(e) => setWpDurationMin(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-warmmuted mb-1">Target Flyer</label>
                    <input
                      type="number"
                      min={0}
                      value={wpFlyers}
                      onChange={(e) => setWpFlyers(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-warmmuted mb-1">Target Lead</label>
                    <input
                      type="number"
                      min={0}
                      value={wpLeads}
                      onChange={(e) => setWpLeads(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      resetFormFields();
                      setShowAddForm(false);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-sandstone text-espresso text-xs font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 rounded-xl bg-terracotta text-white text-xs font-bold cursor-pointer"
                  >
                    Simpan Titik Rute
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {effectiveWaypoints.map((wp) => {
                const isExpanded =
                  expandedWpOrder === wp.order ||
                  skipFormOrder === wp.order ||
                  Boolean(wp.validationStatus === 'PERLU_DILENGKAPI');
                const isValidated = wp.validationStatus === 'TERVALIDASI';
                const isNoGps = wp.validationStatus === 'TANPA_GPS';
                return (
                <div
                  key={`${wp.order}-${wp.name}`}
                  className={`p-3.5 rounded-2xl bg-white border shadow-[0_6px_16px_rgba(14,41,26,0.05)] space-y-2.5 ${
                    isValidated
                      ? 'border-[#86EFAC] bg-[#F0FDF4]/60'
                      : isNoGps
                      ? 'border-amber-300 bg-amber-50/40'
                      : wp.validationStatus === 'PERLU_DILENGKAPI'
                      ? 'border-red-300 bg-red-50/40'
                      : 'border-[#D4E4D8]'
                  }`}
                >
                  {/* Baris 1: Badge # + Nama Lokasi + Status / Estimasi */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`size-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                          isValidated
                            ? 'bg-[#16A34A] text-white'
                            : 'bg-[#143321] text-[#C6F3D5]'
                        }`}
                      >
                        {wp.order}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-extrabold text-espresso leading-snug line-clamp-2">
                          {wp.name}
                        </h4>
                        {/* Baris 2: Strip Metrik Inline 1 Baris */}
                        <p className="text-[11px] font-medium text-warmmuted mt-0.5 tabular-nums truncate">
                          {wp.canvassingDurationMinutes}m · {wp.flyersTarget} flyer · {wp.leadTarget} lead
                          {wp.estimatedDriveMinutes ? ` · ±${wp.estimatedDriveMinutes} mnt` : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isValidated
                          ? 'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]'
                          : isNoGps
                          ? 'bg-amber-100 text-[#B45309] border border-amber-300'
                          : wp.validationStatus === 'PERLU_DILENGKAPI'
                          ? 'bg-red-100 text-[#B91C1C] border border-red-200'
                          : 'bg-[#EBF4EE] text-[#143321]'
                      }`}
                    >
                      {isValidated
                        ? 'Valid'
                        : isNoGps
                        ? 'Tanpa GPS'
                        : wp.validationStatus === 'PERLU_DILENGKAPI'
                        ? 'Lengkapi'
                        : wp.category.split(' ')[0]}
                    </span>
                  </div>

                  {/* Baris 3: 1 Baris Aksi Utama Sejajar (Foto | GPS | Detail) */}
                  <div className="flex items-center gap-2">
                    <label className="min-h-[40px] flex-1 px-3 rounded-full bg-[#F5FAF6] hover:bg-[#DCFCE7] text-[#143321] border border-[#D4E4D8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition">
                      <Camera className="size-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                      <span className="truncate">{wp.photoProofUrl ? 'Foto ✓' : 'Foto'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              const next = waypoints.map((w) =>
                                w.order === wp.order ? { ...w, photoProofUrl: reader.result as string } : w
                              );
                              persistWaypoints(next);
                              showToast(`Bukti foto titik #${wp.order} terlampir.`);
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={validatingOrder === wp.order}
                      onClick={() => {
                        if (!navigator.geolocation) {
                          showToast('Browser tidak mendukung GPS. Gunakan tombol Tidak Input GPS.');
                          return;
                        }
                        setValidatingOrder(wp.order);
                        navigator.geolocation.getCurrentPosition(
                          async (pos) => {
                            const lat = pos.coords.latitude;
                            const lng = pos.coords.longitude;
                            const hasTarget = wp.targetLat != null && wp.targetLng != null;
                            const refLat = hasTarget ? Number(wp.targetLat) : -7.6145;
                            const refLng = hasTarget ? Number(wp.targetLng) : 110.8182;
                            const distM = distanceMeters(lat, lng, refLat, refLng);
                            const radiusLimitM = hasTarget ? 500 : 15000;
                            const locMatched = distM <= radiusLimitM;
                            const hasPhoto = Boolean(wp.photoProofUrl);

                            const nextStatus: CustomWaypoint['validationStatus'] =
                              locMatched && hasPhoto ? 'TERVALIDASI' : 'PERLU_DILENGKAPI';
                            const msg = !hasPhoto
                              ? `Lokasi GPS terekam (${lat.toFixed(5)}, ${lng.toFixed(5)}), namun bukti foto wajib diunggah.`
                              : !locMatched
                              ? `Lokasi belum sesuai target (jarak ${(distM / 1000).toFixed(2)} km) — perlu dilengkapi.`
                              : `Lokasi & bukti foto tervalidasi (${lat.toFixed(5)}, ${lng.toFixed(5)})`;

                            const next = waypoints.map((w) =>
                              w.order === wp.order
                                ? {
                                    ...w,
                                    visited: locMatched && hasPhoto,
                                    validatedLat: lat,
                                    validatedLng: lng,
                                    validationDistanceM: distM,
                                    validationStatus: nextStatus,
                                    validationMessage: msg,
                                  }
                                : w
                            );
                            persistWaypoints(next);
                            try {
                              await fetch('/api/se/field-logs', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  'X-User-Email': userEmail,
                                  'X-User-Role': userRole,
                                },
                                body: JSON.stringify({
                                  logType: 'GPS',
                                  title: `Validasi Rute: ${wp.name}`,
                                  locationLabel: wp.name,
                                  lat,
                                  lng,
                                  photoDataUrl: wp.photoProofUrl || null,
                                  notes: msg,
                                }),
                              });
                            } catch {
                              /* ignore */
                            }
                            setValidatingOrder(null);
                            showToast(msg);
                          },
                          () => {
                            setValidatingOrder(null);
                            showToast('Gagal melacak GPS. Pastikan izin lokasi aktif atau isi Tidak Input GPS.');
                          },
                          { enableHighAccuracy: true, timeout: 10000 }
                        );
                      }}
                      className={`min-h-[40px] flex-1 px-3 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                        isValidated
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-[#143321] hover:bg-[#15803D] text-white'
                      }`}
                    >
                      <LocateFixed className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {validatingOrder === wp.order
                          ? 'Melacak...'
                          : isValidated
                          ? 'Valid ✓'
                          : 'Validasi GPS'}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? 'Tutup detail titik' : 'Buka detail titik'}
                      onClick={() => setExpandedWpOrder(isExpanded ? null : wp.order)}
                      className="min-h-[40px] min-w-[40px] rounded-full bg-[#EBF4EE] hover:bg-[#DCFCE7] text-[#143321] grid place-items-center shrink-0 cursor-pointer transition"
                    >
                      <ChevronDown
                        className={`size-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {/* Detail Expandable (Deskripsi, Tidak Input GPS, Edit/Hapus, Preview Foto & Status) */}
                  {isExpanded && (
                    <div className="pt-2.5 border-t border-[#143321]/8 space-y-2.5 text-xs">
                      <p className="text-warmmuted leading-relaxed">{wp.canvassingObjective}</p>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSkipFormOrder(skipFormOrder === wp.order ? null : wp.order);
                            setSkipReasonInput(wp.gpsSkipReason || '');
                          }}
                          className="min-h-[36px] px-3 rounded-full bg-amber-50 hover:bg-amber-100 text-[#92400E] border border-amber-300 text-[11px] font-bold cursor-pointer"
                        >
                          Tidak Input GPS
                        </button>
                        {canManageStage && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEditWaypoint(wp)}
                              className="min-h-[36px] px-3 rounded-full bg-[#EBF4EE] text-[#143321] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="size-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWaypoint(wp.order)}
                              className="min-h-[36px] px-3 rounded-full bg-red-50 text-[#B91C1C] border border-red-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </>
                        )}
                      </div>

                      {(wp.validationStatus || wp.photoProofUrl || skipFormOrder === wp.order) && (
                        <div className="w-full space-y-2 text-xs">
                          {wp.validationStatus === 'PERLU_DILENGKAPI' && (
                            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2 font-semibold">
                              <AlertTriangle className="size-4 text-rose-600 shrink-0" />
                              <span>Perlu Dilengkapi: {wp.validationMessage}</span>
                            </div>
                          )}
                          {wp.validationStatus === 'TANPA_GPS' && wp.gpsSkipReason && (
                            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                              Tidak Input GPS — Alasan: {wp.gpsSkipReason}
                            </div>
                          )}
                          {wp.photoProofUrl && (
                            <div className="flex items-center gap-2">
                              <img
                                src={wp.photoProofUrl}
                                alt={`Bukti ${wp.name}`}
                                className="size-12 rounded-xl object-cover border border-warmborder"
                              />
                              <span className="text-[11px] font-bold text-olive">Bukti foto terlampir ✓</span>
                            </div>
                          )}
                          {skipFormOrder === wp.order && (
                            <div className="p-3 rounded-xl bg-sandstone/70 border border-warmborder flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={skipReasonInput}
                                onChange={(e) => setSkipReasonInput(e.target.value)}
                                placeholder="Alasan tidak input GPS (mis. sinyal lemah di basement/gedung)..."
                                className="flex-1 min-h-[38px] px-3 rounded-lg border border-warmborder bg-white text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!skipReasonInput.trim()) {
                                    showToast('Wajib isi alasan tidak input GPS.');
                                    return;
                                  }
                                  const next = waypoints.map((w) =>
                                    w.order === wp.order
                                      ? {
                                          ...w,
                                          validationStatus: 'TANPA_GPS' as const,
                                          gpsSkipReason: skipReasonInput.trim(),
                                        }
                                      : w
                                  );
                                  persistWaypoints(next);
                                  setSkipFormOrder(null);
                                  showToast('Alasan tidak input GPS tersimpan.');
                                }}
                                className="min-h-[38px] px-3.5 rounded-lg bg-espresso text-white text-xs font-bold cursor-pointer"
                              >
                                Simpan Alasan
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          </div>

          {toast && (
            <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#143321] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg">
              {toast}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
