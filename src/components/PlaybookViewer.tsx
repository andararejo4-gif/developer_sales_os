// ============================================================================
// PLAYBOOK VIEWER COMPONENT - DEVELOPER SALES OS
// Reverse-Funnel Math, BANT >= 7 Scoring, SOP, & Dual/Triple Role Hierarchy
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  BookOpen,
  Download,
  X,
  AlertCircle,
  Clock,
  Copy,
  ShieldAlert,
  MessageSquare,
  Sparkles,
  Target,
  CheckCircle2,
  MapPin,
  Save,
  Users,
  Crosshair,
  Loader2,
} from 'lucide-react';
import {
  exportProjectPlaybooks,
  getPlaybook,
  importProjectPlaybooks,
  initProjectPlaybook,
} from '../lib/playbook/playbook-generator';
import { CustomDropdown } from './ui/CustomDropdown';
import { generatePlaybookDocx } from '../lib/exporters/playbook-docx';
import {
  getQueryParam,
  setQueryParam,
  loadPersistedState,
  savePersistedState,
} from '../lib/navigation/router';
import {
  canManageProjectStages,
  fetchProjectStageStates,
  generateProjectIntelligenceStages,
  saveProjectStageState,
} from '../lib/projects/project-stages';
import { escapeHtml } from '../lib/security/html-escape';
import type { PlaybookPlan, PlaybookRole, SopStep } from '../lib/playbook/types';

type PlaybookTab = 'sop' | 'scripts' | 'bant' | 'kpi' | 'funnel' | 'roleplay';
const VALID_PLAYBOOK_TABS: PlaybookTab[] = ['sop', 'scripts', 'bant', 'kpi', 'funnel', 'roleplay'];

interface SePlacementEntry {
  area: string;
  destinations: string[];
  lat?: number;
  lng?: number;
}

interface SePlacementConfig {
  defaultArea: string;
  destinations: string[];
  lat?: number;
  lng?: number;
  bySeEmail: Record<string, SePlacementEntry>;
}

interface NearbyPoiOption {
  name: string;
  category: string;
  distanceKm: number;
  lat: number;
  lng: number;
}

interface OrgSeOption {
  email: string;
  name: string;
  projectId?: string;
}

interface PlaybookViewerProps {
  projectId?: string;
  projectName?: string;
  projectLat?: number;
  projectLng?: number;
  initialRole?: PlaybookRole;
  userRole?: string;
  userEmail?: string;
  isDemoMode?: boolean;
  variant?: 'modal' | 'page';
  onClose?: () => void;
}

function buildEnrichedSopSteps(
  baseSteps: SopStep[],
  effectiveRole: PlaybookRole,
  projectName: string,
  placement: SePlacementEntry
): SopStep[] {
  const areaLabel = placement.area.trim() || `Area Sekitar ${projectName}`;
  const destList = placement.destinations.map((d) => d.trim()).filter(Boolean);
  const destText =
    destList.length > 0
      ? destList.map((d, i) => `${i + 1}) ${d}`).join(' · ')
      : `Marketing Gallery ${projectName}, komplek perkantoran/instansi, RS/puskesmas, sekolah/kampus, & pusat keramaian sekitar ${areaLabel}`;

  if (effectiveRole === 'SE') {
    if (baseSteps.length >= 5) {
      return baseSteps.map((step) => {
        if (step.channel === 'Canvassing') {
          return {
            ...step,
            activityName: `Kanvasing & Penempatan Lapangan (${areaLabel})`,
            instruction: `Penempatan aktif: ${areaLabel}. Titik tujuan wajib yang harus didatangi: ${destText}. Bagikan brosur resmi ${projectName}, ambil foto check-in GPS di tiap titik, dan catat kontak prospek baru.`,
          };
        }
        return step;
      });
    }

    return [
      {
        timeOrFrequency: '08:00 - 09:00 WIB',
        channel: 'WhatsApp / DM',
        activityName: `Morning Briefing & Respon Lead Masuk (Marketing Gallery ${projectName})`,
        instruction: `Mulai aktivitas di Marketing Gallery / pos jaga ${projectName}. Balas seluruh lead baru dalam SLA <= 5 menit, siapkan brosur cetak & pricelist resmi, lalu cek titik penempatan dari Sales Manager (${areaLabel}).`,
        targetOutput: '100% lead baru terespons & perlengkapan kanvasing siap.',
        slaMinutes: 5,
      },
      {
        timeOrFrequency: '09:00 - 12:00 WIB',
        channel: 'Canvassing',
        activityName: `Kanvasing Lapangan Pagi — Penempatan: ${areaLabel}`,
        instruction: `Kunjungi titik tujuan wajib secara berurutan: ${destText}. Bagikan brosur resmi ${projectName}, tempel/titip materi promo bila diizinkan, ambil foto bukti GPS check-in di lokasi, dan gali kontak calon pembeli.`,
        targetOutput: '15+ brosur terdistribusi, check-in GPS tercatat, & 3+ kontak prospek baru.',
      },
      {
        timeOrFrequency: '12:00 - 13:30 WIB',
        channel: 'Supervisi',
        activityName: `Input Kontak Siang & Kualifikasi Awal (Pos Penempatan / Gallery)`,
        instruction: `Kembali ke pos penempatan ${areaLabel} atau Marketing Gallery untuk input seluruh kontak hasil kanvasing pagi ke Pipeline CRM beserta domisili, kebutuhan unit, dan rencana skema bayar.`,
        targetOutput: 'Seluruh prospek pagi tercatat rapi di Pipeline CRM.',
      },
      {
        timeOrFrequency: '13:30 - 15:30 WIB',
        channel: 'Telepon / Calling',
        activityName: `Follow-Up Telepon & Dampingi Survei Lokasi (${projectName})`,
        instruction: `Hubungi prospek hangat untuk konfirmasi jadwal survei. Jika ada janji temu, sambut tamu di Marketing Gallery dan dampingi survei langsung ke unit/kavling ${projectName} sambil jelaskan simulasi KPR/Cash.`,
        targetOutput: 'Minimal 2 janji survei terkonfirmasi atau 1 pendampingan survei lokasi.',
      },
      {
        timeOrFrequency: '15:30 - 17:00 WIB',
        channel: 'Posting Medsos',
        activityName: `Eksekusi Konten Medsos & Kanvasing Sore (${areaLabel})`,
        instruction: `Posting konten POV/edukasi sesuai Kalender Konten di akun medsos sales, lalu lanjutkan penyebaran brosur & relasi sore di titik keramaian sekitar ${areaLabel}.`,
        targetOutput: '1 postingan medsos live + tambahan prospek sore.',
      },
      {
        timeOrFrequency: '17:00 - 17:30 WIB',
        channel: 'Supervisi',
        activityName: 'Laporan Harian 13 Item & Sinkronisasi Tim',
        instruction: `Evaluasi skor BANT >= 7 untuk prospek potensial, pastikan absen GPS, log telepon, dan bukti foto kanvasing sudah masuk sebelum menutup laporan harian di Developer Sales OS.`,
        targetOutput: 'Laporan harian 13 item terisi 100%.',
      },
    ];
  }

  if (baseSteps.length >= 3) return baseSteps;

  if (effectiveRole === 'TL') {
    return [
      {
        timeOrFrequency: '08:00 - 09:00 WIB',
        channel: 'Supervisi',
        activityName: `Audit Radar SLA 5 Menit & Briefing Tim SE (${projectName})`,
        instruction: `Periksa kecepatan respon seluruh SE terhadap lead baru. Lead yang melewati batas 5 menit segera dialihkan ke SE piket.`,
        targetOutput: '0 lead terlewat > 5 menit.',
      },
      {
        timeOrFrequency: '10:00 - 14:00 WIB',
        channel: 'Canvassing',
        activityName: `Inspeksi Lapangan & Pendampingan Penempatan SE (${areaLabel})`,
        instruction: `Pantau check-in GPS tim SE pada titik penempatan (${destText}) dan bantu coaching langsung di lapangan bila diperlukan.`,
        targetOutput: 'Seluruh SE aktif di titik penempatan yang ditetapkan SM.',
      },
      {
        timeOrFrequency: '14:00 - 16:30 WIB',
        channel: 'Telepon / Calling',
        activityName: 'Review Kualifikasi BANT >= 7 & Pendampingan Negosiasi',
        instruction: `Dampingi SE pada prospek hangat yang siap survei ulang atau negosiasi harga sebelum eskalasi ke Sales Manager.`,
        targetOutput: 'Hot prospect tervalidasi BANT >= 7.',
      },
      {
        timeOrFrequency: '17:00 - 17:30 WIB',
        channel: 'Supervisi',
        activityName: 'Rekap Laporan Harian Tim & Eskalasi Kendala',
        instruction: `Validasi kelengkapan 13 item laporan harian seluruh SE dan laporkan ringkasan ke Sales Manager.`,
        targetOutput: '100% laporan harian tim terverifikasi.',
      },
    ];
  }

  if (effectiveRole === 'SM') {
    return [
      {
        timeOrFrequency: '08:30 - 09:30 WIB',
        channel: 'Supervisi',
        activityName: `Atur Lokasi Penempatan SE & Review Pipeline (${projectName})`,
        instruction: `Tetapkan area penempatan dan titik tujuan harian tiap SE (saat ini: ${areaLabel}), lalu evaluasi pergerakan pipeline serta ketersediaan stok unit.`,
        targetOutput: 'Penempatan SE aktif dan target harian terarah.',
      },
      {
        timeOrFrequency: '10:00 - 15:00 WIB',
        channel: 'Supervisi',
        activityName: `Standby Marketing Gallery, Approval Diskon, & Pendampingan Closing`,
        instruction: `Dampingi negosiasi closing di lokasi proyek ${projectName}, tinjau pengajuan diskon/skema bayar khusus, dan pastikan berkas booking berjalan.`,
        targetOutput: 'Keputusan negosiasi & approval berjalan cepat.',
      },
      {
        timeOrFrequency: '15:00 - 17:00 WIB',
        channel: 'Supervisi',
        activityName: 'Evaluasi Riset Pasar, Kalender Konten, & Rute Kanvasing',
        instruction: `Periksa efektivitas titik kanvasing dan kualitas lead dari iklan digital, lalu sesuaikan penempatan SE untuk hari berikutnya.`,
        targetOutput: 'Strategi tim & distribusi area selalu optimal.',
      },
    ];
  }

  if (effectiveRole === 'DIGITAL_MARKETING') {
    return [
      {
        timeOrFrequency: '08:00 - 09:30 WIB',
        channel: 'Iklan Berbayar',
        activityName: `Audit Budget & CPL Kampanye Iklan (${projectName})`,
        instruction: `Evaluasi biaya per lead (CPL) Meta/TikTok Ads radius 25km sekitar ${areaLabel} dan matikan ad-set yang melebihi batas wajar.`,
        targetOutput: 'CPL iklan terkendali & efisien.',
      },
      {
        timeOrFrequency: '10:00 - 14:00 WIB',
        channel: 'Posting Medsos',
        activityName: 'Publikasi Konten Official Sesuai Kalender Konten',
        instruction: `Unggah konten TOFU/MOFU/BOFU akun official ${projectName} dari Bank Konten sesuai jadwal harian.`,
        targetOutput: 'Slot konten official tayang tepat waktu.',
      },
      {
        timeOrFrequency: '14:30 - 17:00 WIB',
        channel: 'Supervisi',
        activityName: 'Sinkronisasi Kualitas Lead Inbound dengan Tim SE',
        instruction: `Tinjau feedback BANT dari tim SE untuk menyempurnakan targeting demografi dan materi iklan.`,
        targetOutput: 'Kualitas lead inbound meningkat.',
      },
    ];
  }

  return [
    {
      timeOrFrequency: '08:30 - 10:30 WIB',
      channel: 'Supervisi',
      activityName: `Verifikasi Mutasi Booking Fee & Kwitansi (${projectName})`,
      instruction: `Periksa mutasi rekening resmi developer untuk setiap tanda jadi yang masuk, terbitkan kwitansi resmi, dan kunci status kavling.`,
      targetOutput: 'Kwitansi terbit & status unit sinkron.',
    },
    {
      timeOrFrequency: '11:00 - 15:00 WIB',
      channel: 'WhatsApp / DM',
      activityName: 'Checklist Berkas Pembeli & Pengajuan KPR Bank Mitra',
      instruction: `Validasi kelengkapan KTP, NPWP, slip gaji, dan SLIK di Dokumen Vault Pembeli lalu kirim pengajuan ke bank tujuan.`,
      targetOutput: 'Berkas pengajuan KPR lengkap & terpantau.',
    },
    {
      timeOrFrequency: '15:00 - 17:00 WIB',
      channel: 'Supervisi',
      activityName: 'Koordinasi Legalitas SHM/PBG & Jadwal Akad Notaris',
      instruction: `Pastikan sertifikat SHM & PBG kavling ${projectName} siap untuk akad kredit maupun pelunasan cash keras.`,
      targetOutput: 'Jadwal akad & dokumen legalitas aman.',
    },
  ];
}

export function PlaybookViewer({
  projectId = 'proj-the-park-01',
  projectName = 'The Park Townhouse Sukoharjo',
  projectLat = -7.655,
  projectLng = 110.818,
  initialRole = 'SE',
  userRole,
  userEmail,
  isDemoMode = false,
  variant = 'modal',
  onClose,
}: PlaybookViewerProps) {
  const canManageStage = canManageProjectStages(userRole);
  const isSeOnly = userRole === 'SE';
  const [role, setRole] = useState<PlaybookRole>(() =>
    isSeOnly
      ? 'SE'
      : loadPersistedState<PlaybookRole>(`devos_playbook_role_${projectId}`, initialRole)
  );
  const effectiveRole: PlaybookRole = isSeOnly ? 'SE' : role;
  const isTheParkProject = (pid: string): boolean =>
    pid === 'the-park-sukoharjo' || pid === 'proj-the-park-01';

  const isStalePlaybookForProject = (plan: PlaybookPlan | null | undefined, pid: string): boolean => {
    if (!plan) return true;
    if (isTheParkProject(pid)) return false;
    const sample = JSON.stringify(plan).slice(0, 3000);
    return /The Park|Solo Baru|RS Indriati|Nagoya|Osaka|Tokyo/i.test(sample);
  };

  const [playbook, setPlaybook] = useState<PlaybookPlan | null>(() => {
    const initial = getPlaybook(projectId, effectiveRole, isDemoMode);
    return isStalePlaybookForProject(initial, projectId) ? null : initial;
  });

  const [playbookStagePayload, setPlaybookStagePayload] = useState<Record<string, any> | null>(null);
  const [sePlacement, setSePlacement] = useState<SePlacementConfig>({
    defaultArea: '',
    destinations: [],
    bySeEmail: {},
  });
  const [routeSuggestions, setRouteSuggestions] = useState<string[]>([]);
  const [seUsers, setSeUsers] = useState<OrgSeOption[]>([]);
  const [selectedPlacementTarget, setSelectedPlacementTarget] = useState<string>('__DEFAULT__');
  const [draftArea, setDraftArea] = useState<string>('');
  const [draftDestinations, setDraftDestinations] = useState<string[]>([]);
  const safeProjectLat = Number.isFinite(projectLat) && Math.abs(projectLat) > 0.01 ? projectLat : -7.655;
  const safeProjectLng = Number.isFinite(projectLng) && Math.abs(projectLng) > 0.01 ? projectLng : 110.818;
  const [pinLat, setPinLat] = useState<number>(safeProjectLat);
  const [pinLng, setPinLng] = useState<number>(safeProjectLng);
  const safePinLat = Number.isFinite(pinLat) && Math.abs(pinLat) > 0.01 ? pinLat : safeProjectLat;
  const safePinLng = Number.isFinite(pinLng) && Math.abs(pinLng) > 0.01 ? pinLng : safeProjectLng;
  const [nearbyPois, setNearbyPois] = useState<NearbyPoiOption[]>([]);
  const [loadingNearby, setLoadingNearby] = useState<boolean>(false);
  const [savingPlacement, setSavingPlacement] = useState<boolean>(false);
  const placementMapRef = useRef<HTMLDivElement | null>(null);
  const placementLeafletRef = useRef<L.Map | null>(null);
  const placementLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (isSeOnly && role !== 'SE') setRole('SE');
    const candidate = getPlaybook(projectId, effectiveRole, isDemoMode);
    setPlaybook(isStalePlaybookForProject(candidate, projectId) ? null : candidate);
  }, [projectId, effectiveRole, isDemoMode, isSeOnly, role]);

  useEffect(() => {
    let cancelled = false;
    fetchProjectStageStates(projectId).then(async (states) => {
      if (cancelled) return;
      const routeState = states?.find((s) => s.stageKey === 'rute_harian');
      const routePayload = routeState?.payload as { spots?: Array<{ name?: string; area?: string }> } | undefined;
      if (Array.isArray(routePayload?.spots)) {
        const hints = routePayload.spots
          .map((sp) => (sp.name ? (sp.area ? `${sp.name} (${sp.area})` : sp.name) : ''))
          .filter(Boolean)
          .slice(0, 8);
        setRouteSuggestions(hints);
      } else {
        setRouteSuggestions([]);
      }

      const state = states?.find((s) => s.stageKey === 'playbook');
      const payload = state?.payload as
        | {
            byRole?: Record<string, PlaybookPlan>;
            plans?: Record<string, PlaybookPlan>;
            sePlacement?: Partial<SePlacementConfig>;
          }
        | undefined;
      if (payload && typeof payload === 'object') {
        setPlaybookStagePayload(payload);
        if (payload.sePlacement && typeof payload.sePlacement === 'object') {
          setSePlacement({
            defaultArea: String(payload.sePlacement.defaultArea || ''),
            destinations: Array.isArray(payload.sePlacement.destinations)
              ? payload.sePlacement.destinations.map((d) => String(d || '')).filter(Boolean)
              : [],
            bySeEmail:
              payload.sePlacement.bySeEmail && typeof payload.sePlacement.bySeEmail === 'object'
                ? payload.sePlacement.bySeEmail
                : {},
          });
        } else {
          setSePlacement({ defaultArea: '', destinations: [], bySeEmail: {} });
        }
      } else {
        setPlaybookStagePayload(null);
        setSePlacement({ defaultArea: '', destinations: [], bySeEmail: {} });
      }

      const plans = payload?.byRole || payload?.plans;
      const candidatePlan = plans?.[effectiveRole];
      if (plans && typeof plans === 'object' && !isStalePlaybookForProject(candidatePlan, projectId)) {
        importProjectPlaybooks(projectId, plans);
        setPlaybook(getPlaybook(projectId, effectiveRole, isDemoMode));
        return;
      }
      if (!isTheParkProject(projectId)) {
        const gen = await generateProjectIntelligenceStages(projectId, ['playbook']);
        if (cancelled || !gen.ok || !gen.playbook?.byRole) return;
        const dynamicPlans = gen.playbook.byRole as Record<string, PlaybookPlan>;
        importProjectPlaybooks(projectId, dynamicPlans);
        setPlaybook(dynamicPlans[effectiveRole] || getPlaybook(projectId, effectiveRole, isDemoMode));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [projectId, effectiveRole, isDemoMode]);

  useEffect(() => {
    if (!canManageStage) return;
    let cancelled = false;
    fetch('/api/org/users')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.ok || !Array.isArray(json.users)) return;
        const list: OrgSeOption[] = json.users
          .filter(
            (u: any) =>
              String(u.role || '').toUpperCase() === 'SE' &&
              u.is_active !== false &&
              u.isActive !== false
          )
          .map((u: any) => ({
            email: String(u.email || ''),
            name: String(u.name || u.email || 'SE'),
            projectId: String(u.project_id || u.projectId || ''),
          }))
          .filter((u: OrgSeOption) => Boolean(u.email));
        setSeUsers(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [canManageStage]);

  const fetchNearbyForPin = async (lat: number, lng: number, autoSelect: boolean) => {
    setLoadingNearby(true);
    try {
      const res = await fetch(`/api/poi/nearby?lat=${lat}&lng=${lng}&radius=3000`);
      const json = await res.json();
      if (res.ok && json?.ok) {
        const pois: NearbyPoiOption[] = Array.isArray(json.pois) ? json.pois : [];
        setNearbyPois(pois);
        if (autoSelect) {
          if (json.areaLabel) setDraftArea(String(json.areaLabel));
          const topLabels = pois.slice(0, 6).map((p) => `${p.name} (${p.category}, ${p.distanceKm.toFixed(1)} km)`);
          setDraftDestinations(topLabels);
        }
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingNearby(false);
    }
  };

  useEffect(() => {
    if (selectedPlacementTarget === '__DEFAULT__') {
      setDraftArea(sePlacement.defaultArea);
      setDraftDestinations(sePlacement.destinations);
      setPinLat(Number.isFinite(sePlacement.lat) ? Number(sePlacement.lat) : safeProjectLat);
      setPinLng(Number.isFinite(sePlacement.lng) ? Number(sePlacement.lng) : safeProjectLng);
      return;
    }
    const perSe = sePlacement.bySeEmail[selectedPlacementTarget];
    setDraftArea(perSe?.area || sePlacement.defaultArea || '');
    const dests = perSe?.destinations?.length ? perSe.destinations : sePlacement.destinations;
    setDraftDestinations(dests);
    setPinLat(
      Number.isFinite(perSe?.lat)
        ? Number(perSe?.lat)
        : Number.isFinite(sePlacement.lat)
        ? Number(sePlacement.lat)
        : safeProjectLat
    );
    setPinLng(
      Number.isFinite(perSe?.lng)
        ? Number(perSe?.lng)
        : Number.isFinite(sePlacement.lng)
        ? Number(sePlacement.lng)
        : safeProjectLng
    );
  }, [selectedPlacementTarget, sePlacement, safeProjectLat, safeProjectLng]);

  const [activeTab, setActiveTab] = useState<PlaybookTab>(() => {
    const urlTab = variant === 'page' ? getQueryParam('tab') : null;
    if (urlTab && VALID_PLAYBOOK_TABS.includes(urlTab as PlaybookTab)) {
      return urlTab as PlaybookTab;
    }
    return loadPersistedState<PlaybookTab>(`devos_playbook_tab_${projectId}`, 'sop');
  });

  useEffect(() => {
    if (!canManageStage || activeTab !== 'sop' || !placementMapRef.current) {
      if (placementLeafletRef.current) {
        placementLeafletRef.current.remove();
        placementLeafletRef.current = null;
        placementLayerRef.current = null;
      }
      return;
    }
    if (!placementLeafletRef.current) {
      const map = L.map(placementMapRef.current, {
        center: [safePinLat, safePinLng],
        zoom: 14,
        zoomControl: true,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 19,
      }).addTo(map);
      const group = L.layerGroup().addTo(map);
      map.on('click', (ev: L.LeafletMouseEvent) => {
        const nextLat = Number(ev.latlng.lat.toFixed(6));
        const nextLng = Number(ev.latlng.lng.toFixed(6));
        setPinLat(nextLat);
        setPinLng(nextLng);
        void fetchNearbyForPin(nextLat, nextLng, true);
      });
      placementLeafletRef.current = map;
      placementLayerRef.current = group;
      setTimeout(() => map.invalidateSize(), 150);
    }
    return () => {
      if (placementLeafletRef.current) {
        placementLeafletRef.current.remove();
        placementLeafletRef.current = null;
        placementLayerRef.current = null;
      }
    };
  }, [canManageStage, activeTab, effectiveRole, projectId, Boolean(playbook)]);

  useEffect(() => {
    const map = placementLeafletRef.current;
    const group = placementLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();
    map.setView([safePinLat, safePinLng], map.getZoom() || 14, { animate: true });

    L.circle([safePinLat, safePinLng], {
      radius: 2500,
      color: '#B86B43',
      fillColor: '#B86B43',
      fillOpacity: 0.1,
      weight: 1.5,
    }).addTo(group);

    L.circleMarker([safePinLat, safePinLng], {
      radius: 8,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#B86B43',
      fillOpacity: 1,
    })
      .bindPopup(`<b>Titik Penempatan SE</b><br/>${escapeHtml(draftArea || `${safePinLat.toFixed(4)}, ${safePinLng.toFixed(4)}`)}`)
      .addTo(group);

    nearbyPois.slice(0, 16).forEach((poi) => {
      if (!Number.isFinite(poi?.lat) || !Number.isFinite(poi?.lng)) return;
      const label = `${poi.name} (${poi.category}, ${poi.distanceKm.toFixed(1)} km)`;
      const isSelected = draftDestinations.includes(label);
      const marker = L.circleMarker([poi.lat, poi.lng], {
        radius: isSelected ? 6 : 5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: isSelected ? '#4E6B50' : '#64748b',
        fillOpacity: 0.95,
      });
      marker.bindTooltip(`${escapeHtml(poi.name)} (${escapeHtml(poi.category)} · ${poi.distanceKm.toFixed(1)} km)`);
      marker.on('click', () => {
        setDraftDestinations((prev) =>
          prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
        );
      });
      marker.addTo(group);
    });
  }, [safePinLat, safePinLng, nearbyPois, draftDestinations, draftArea]);

  const activePlacement: SePlacementEntry = (() => {
    const targetEmail =
      isSeOnly && userEmail
        ? userEmail
        : selectedPlacementTarget !== '__DEFAULT__'
        ? selectedPlacementTarget
        : '';
    if (targetEmail && sePlacement.bySeEmail[targetEmail]) {
      const specific = sePlacement.bySeEmail[targetEmail];
      return {
        area: specific.area || sePlacement.defaultArea,
        destinations: specific.destinations?.length ? specific.destinations : sePlacement.destinations,
        lat: specific.lat ?? sePlacement.lat,
        lng: specific.lng ?? sePlacement.lng,
      };
    }
    return {
      area: sePlacement.defaultArea,
      destinations: sePlacement.destinations,
      lat: sePlacement.lat,
      lng: sePlacement.lng,
    };
  })();

  const handleSaveSePlacement = async () => {
    if (!canManageStage) return;
    setSavingPlacement(true);
    const cleanedArea = draftArea.trim() || `${pinLat.toFixed(4)}, ${pinLng.toFixed(4)}`;
    const cleanedDests = draftDestinations.map((line) => line.trim()).filter(Boolean);

    const nextPlacement: SePlacementConfig =
      selectedPlacementTarget === '__DEFAULT__'
        ? {
            ...sePlacement,
            defaultArea: cleanedArea,
            destinations: cleanedDests,
            lat: pinLat,
            lng: pinLng,
          }
        : {
            ...sePlacement,
            bySeEmail: {
              ...sePlacement.bySeEmail,
              [selectedPlacementTarget]: {
                area: cleanedArea,
                destinations: cleanedDests,
                lat: pinLat,
                lng: pinLng,
              },
            },
          };

    const basePayload =
      playbookStagePayload && typeof playbookStagePayload === 'object'
        ? playbookStagePayload
        : { byRole: exportProjectPlaybooks(projectId) };
    const nextPayload = {
      ...basePayload,
      sePlacement: nextPlacement,
    };

    const saved = await saveProjectStageState(projectId, 'playbook', {
      status: 'COMPLETED',
      payload: nextPayload,
      bumpVersion: false,
    });
    setSavingPlacement(false);
    if (saved) {
      setPlaybookStagePayload(nextPayload);
      setSePlacement(nextPlacement);
      setToastMessage('Lokasi penempatan SE & titik tujuan SOP berhasil disimpan.');
      setTimeout(() => setToastMessage(null), 3000);
    } else {
      setToastMessage('Gagal menyimpan penempatan SE.');
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  const [isExporting, setIsExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // BANT interactive simulator state (score 1..10 per dimension)
  const [bantScores, setBantScores] = useState<{ [dim: string]: number }>(() =>
    loadPersistedState<{ [dim: string]: number }>(`devos_playbook_bant_${projectId}`, {
      Budget: 8,
      Authority: 8,
      Need: 9,
      Timeline: 7,
    })
  );

  useEffect(() => {
    savePersistedState(`devos_playbook_tab_${projectId}`, activeTab);
    if (variant === 'page') {
      setQueryParam('tab', activeTab);
    }
  }, [activeTab, projectId, variant]);

  useEffect(() => {
    savePersistedState(`devos_playbook_role_${projectId}`, role);
    savePersistedState(`devos_playbook_bant_${projectId}`, bantScores);
  }, [role, bantScores, projectId]);

  const handleRoleChange = (newRole: PlaybookRole) => {
    setRole(newRole);
    setPlaybook(getPlaybook(projectId, newRole, isDemoMode));
  };

  const handleInitPlaybook = () => {
    if (!canManageStage) {
      setToastMessage('Akses ditolak: Hanya SM, ADMIN, dan DIREKSI yang dapat mengaktifkan playbook proyek.');
      return;
    }
    initProjectPlaybook(projectId);
    setPlaybook(getPlaybook(projectId, role, isDemoMode));
    void saveProjectStageState(projectId, 'playbook', {
      status: 'COMPLETED',
      payload: { plans: exportProjectPlaybooks(projectId) },
    });
    setToastMessage(`Playbook penjualan 5 peran untuk ${projectName} berhasil diaktifkan!`);
  };

  const calculatedBantAverage = Number(
    (
      (bantScores.Budget * 0.3 +
        bantScores.Authority * 0.25 +
        bantScores.Need * 0.25 +
        bantScores.Timeline * 0.2)
    ).toFixed(1)
  );

  const isBantQualified = calculatedBantAverage >= 7.0;

  const handleExportDocx = async () => {
    if (!playbook) return;
    setIsExporting(true);
    try {
      const blob = await generatePlaybookDocx(playbook);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Playbook_${role}_${projectName.replace(/\s+/g, '_')}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setToastMessage('Dokumen DOCX Playbook berhasil diunduh (Bersih dari token)');
    } catch {
      setToastMessage('Gagal mengunduh DOCX Playbook');
    } finally {
      setIsExporting(false);
    }
  };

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
        {/* Header */}
        <div className="px-4 py-4 sm:px-6 sm:py-5 bg-sandstone/60 border-b border-warmborder flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shrink-0">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="size-10 sm:size-11 rounded-2xl bg-terracotta text-white flex items-center justify-center shadow-sm shrink-0">
              <BookOpen className="size-5 sm:size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-xl font-extrabold text-espresso tracking-tight leading-snug">
                  Playbook Penjualan &amp; SOP
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-terracotta/10 text-terracotta border border-terracotta/20 shrink-0">
                  Role: {role}
                </span>
                {isDemoMode && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                    Mode Cuplikan 25% (Demo)
                  </span>
                )}
              </div>
              <p className="text-xs text-warmmuted mt-0.5 leading-relaxed">
                {projectName} · Panduan Kerja Taktis, Kualifikasi BANT &ge; 7, &amp; KPI Terukur
              </p>
            </div>
            {variant === 'modal' && onClose && (
              <button
                onClick={onClose}
                aria-label="Tutup Playbook"
                className="sm:hidden size-10 rounded-xl hover:bg-sandstone text-warmmuted hover:text-espresso flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="size-5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleExportDocx}
              disabled={isExporting}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-terracotta text-white hover:bg-terracotta/90 flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="size-3.5 shrink-0" />
              <span>{isExporting ? 'Mengekspor...' : 'Ekspor DOCX'}</span>
            </button>

            {variant === 'modal' && onClose && (
              <button
                onClick={onClose}
                aria-label="Tutup Playbook"
                className="hidden sm:flex size-9 rounded-xl hover:bg-sandstone text-warmmuted hover:text-espresso items-center justify-center transition-colors cursor-pointer ml-1"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        </div>

        {/* Role Selector & Tab Bar */}
        <div className="px-6 py-3 bg-white border-b border-warmborder flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Role Switcher (Disembunyikan untuk SE agar SE independen hanya melihat Playbook SE) */}
          {isSeOnly ? (
            <div className="px-3.5 py-1.5 rounded-xl bg-espresso text-white text-xs font-extrabold">
              Playbook Khusus Sales Executive (SE)
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-sandstone rounded-2xl border border-warmborder">
              {(['SE', 'TL', 'SM', 'DIGITAL_MARKETING', 'ADMIN'] as PlaybookRole[]).map((r) => {
                const roleLabels: Record<PlaybookRole, string> = {
                  SE: 'SE (Sales)',
                  TL: 'TL (Leader)',
                  SM: 'SM (Manager)',
                  DIGITAL_MARKETING: 'Digital Marketing',
                  ADMIN: 'Admin & KPR',
                };
                return (
                  <button
                    key={r}
                    onClick={() => handleRoleChange(r)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      role === r
                        ? 'bg-espresso text-white shadow-sm'
                        : 'text-warmmuted hover:text-espresso'
                    }`}
                  >
                    {roleLabels[r]}
                  </button>
                );
              })}
            </div>
          )}

          {/* Tab Navigation */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                { key: 'sop', label: 'SOP Harian' },
                { key: 'scripts', label: 'Skrip, Keberatan & Eskalasi' },
                { key: 'bant', label: 'Kualifikasi BANT' },
                { key: 'kpi', label: 'Matriks KPI' },
                { key: 'funnel', label: 'Reverse Funnel' },
                { key: 'roleplay', label: 'Latihan & Sertifikasi SE' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`min-h-[44px] md:min-h-0 px-3.5 py-2 md:py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  activeTab === t.key
                    ? 'bg-terracotta text-white shadow-sm'
                    : 'bg-sandstone text-warmmuted hover:text-espresso'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-sandstone space-y-6">
          {!playbook ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-dashed border-warmborder space-y-4 my-4">
              <div className="size-16 rounded-2xl bg-sandstone text-warmmuted grid place-items-center mx-auto">
                <BookOpen className="size-8 text-warmmuted" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-espresso">Belum ada playbook</h3>
                <p className="text-xs text-warmmuted mt-1 max-w-md mx-auto leading-relaxed">
                  Playbook Penjualan &amp; SOP (SE, TL, SM, Digital Marketing, Admin) belum dibuat untuk <strong>{projectName}</strong>.
                </p>
              </div>
              {canManageStage ? (
                <button
                  type="button"
                  onClick={handleInitPlaybook}
                  className="px-4 py-2.5 rounded-xl bg-terracotta text-white text-xs font-bold hover:bg-terracotta/90 cursor-pointer shadow-xs inline-flex items-center gap-2"
                >
                  <Sparkles className="size-4" />
                  <span>Buat Playbook Proyek Ini</span>
                </button>
              ) : (
                <p className="text-[11px] text-warmmuted">Hanya SM, ADMIN, dan DIREKSI yang dapat membuat playbook proyek.</p>
              )}
            </div>
          ) : (
            <>
              {/* TAB 1B: SKRIP FOLLOW-UP, OBJECTION HANDLING & ESKALASI */}
              {activeTab === 'scripts' && (
                <div className="space-y-6">
                  {/* Bagian 1: Skrip Follow-Up WA & Telepon */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
                      <MessageSquare className="size-4 text-terracotta" />
                      <span>Skrip Follow-Up Prospek (WhatsApp &amp; Telepon)</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        {
                          title: '1. Respon Cepat Lead Baru (SLA ≤ 5 Menit)',
                          text: isTheParkProject(projectId)
                            ? 'Selamat [pagi/siang/sore] Bapak/Ibu [Nama], salam kenal. Saya [Nama SE] dari The Park Townhouse Sukoharjo. Untuk unit 2 lantai Japandi Modern mulai Rp698 Jt (sudah garasi dalam & clubhouse tanpa biaya membership). Rencana untuk hunian keluarga atau investasi, Bapak/Ibu?'
                            : `Selamat [pagi/siang/sore] Bapak/Ibu [Nama], salam kenal. Saya [Nama SE] dari ${projectName}. Terima kasih sudah menghubungi kami. Apakah Bapak/Ibu berencana untuk hunian keluarga atau investasi?`,
                        },
                        {
                          title: '2. Skrip Telepon Undangan Survei Akhir Pekan',
                          text: isTheParkProject(projectId)
                            ? 'Selamat siang Bapak/Ibu [Nama], izin follow-up info The Park Townhouse Jombor. Sabtu/Minggu ini kami ada sesi private preview show unit. Lebih nyaman mampir pagi jam 10.00 atau sore jam 15.00 bersama pasangan?'
                            : `Selamat siang Bapak/Ibu [Nama], izin follow-up info ${projectName}. Sabtu/Minggu ini kami ada sesi private preview lokasi/show unit. Lebih nyaman mampir pagi jam 10.00 atau sore jam 15.00 bersama pasangan?`,
                        },
                        {
                          title: '3. Follow-Up H+1 Pasca-Kunjungan Lokasi',
                          text: 'Terima kasih sudah meluangkan waktu melihat unit [Cluster] kemarin, Bapak/Ibu [Nama]. Saya lampirkan rincian simulasi cicilan KPR & Cash Bertahap sesuai unit yang paling cocok tadi. Ada bagian yang ingin kita sesuaikan?',
                        },
                        {
                          title: '4. Pengunci Booking Fee (Unit Terbatas)',
                          text: isTheParkProject(projectId)
                            ? 'Info update Bapak/Ibu [Nama]: unit [Nomor Unit] saat ini tersedia, total proyek hanya 30 unit boutique. Untuk mengunci harga promo bulan ini dan mengamankan kavling, cukup tanda jadi Rp5 juta ke rekening resmi PT Andara Rejo Makmur.'
                            : `Info update Bapak/Ibu [Nama]: unit [Nomor Unit] di ${projectName} saat ini masih tersedia. Untuk mengunci harga promo bulan ini dan mengamankan kavling pilihan, tanda jadi dapat ditransfer ke rekening resmi developer.`,
                        },
                      ].map((scr) => (
                        <div key={scr.title} className="p-4 rounded-2xl bg-white border border-warmborder space-y-2.5 flex flex-col justify-between">
                          <div>
                            <p className="text-xs font-extrabold text-terracotta">{scr.title}</p>
                            <p className="text-xs text-espresso leading-relaxed mt-1.5">{scr.text}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(scr.text);
                              setToastMessage(`Skrip "${scr.title}" disalin!`);
                            }}
                            className="min-h-[44px] w-full sm:w-auto self-start px-3.5 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-espresso text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="size-3.5 text-terracotta" />
                            <span>Salin Skrip</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Bagian 2: Panduan Penanganan Keberatan (Objection Handling) */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
                      <AlertCircle className="size-4 text-olive" />
                      <span>Panduan Penanganan Keberatan Konsumen (Bab 10)</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        {
                          keberatan: '"Harganya terasa lebih tinggi dibanding sekitar"',
                          respon: isTheParkProject(projectId)
                            ? 'Empati → Jelaskan harga sudah termasuk bangunan 2 lantai (3 KT), garasi dalam tertutup, one-gate RFID + CCTV 24 jam, serta akses seumur hidup Clubhouse (kolam renang, gym, mini golf) tanpa iuran bulanan membership.'
                            : `Empati → Jelaskan nilai tambah ${projectName}: spesifikasi bangunan terjamin, legalitas SHM/PBG resmi, tata kawasan rapi, dan akses dekat fasilitas utama kota.`,
                        },
                        {
                          keberatan: '"Lokasinya terasa agak masuk dari jalan utama"',
                          respon: isTheParkProject(projectId)
                            ? 'Tunjukkan jarak riil: hanya ±7 menit ke RS Indriati & pusat bisnis Solo Baru, akses jalan cor/aspal lebar, lingkungan lebih tenang & privat (bukan jalur bising) untuk tumbuh kembang anak.'
                            : `Tunjukkan jarak riil menuju fasilitas publik terdekat dari ${projectName} serta akses jalan yang nyaman, lingkungan lebih tenang dan aman untuk keluarga.`,
                        },
                        {
                          keberatan: '"Takut pengajuan KPR ditolak / ribet berkas"',
                          respon: 'Developer bekerja sama dengan bank rekanan (BSI, BTN, Mandiri, BCA). Tim Admin siap bantu pra-cek kelayakan SLIK & simulasi angsuran, atau alternatif Cash Bertahap 12/24 bulan langsung ke developer.',
                        },
                        {
                          keberatan: '"Harus diskusi dulu dengan pasangan / orang tua"',
                          respon: 'Validasi keputusan keluarga → Jangan memaksa via chat, langsung ajak datang bersama pasangan/orang tua pada akhir pekan agar mereka melihat langsung kualitas bangunan & clubhouse.',
                        },
                      ].map((obj) => (
                        <div key={obj.keberatan} className="p-4 rounded-2xl bg-white border border-warmborder space-y-1.5">
                          <p className="text-xs font-extrabold text-espresso">{obj.keberatan}</p>
                          <p className="text-xs text-warmmuted leading-relaxed">{obj.respon}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Bagian 3: Alur Eskalasi ke TL / SM */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-espresso text-white space-y-3">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="size-4 text-amber-400 shrink-0" />
                      <h3 className="text-sm font-extrabold">Alur Eskalasi Prospek ke Team Leader (TL) &amp; Sales Manager (SM)</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-white/10 space-y-1">
                        <p className="font-extrabold text-amber-300">1. Eskalasi ke TL (Coaching &amp; Pool)</p>
                        <p className="text-white/80">Prospek keberatan teknis / belum direspons &gt; 5 menit / butuh pendampingan negosiasi lapangan saat survei lokasi.</p>
                      </div>
                      <div className="p-3 rounded-xl bg-white/10 space-y-1">
                        <p className="font-extrabold text-amber-300">2. Eskalasi ke SM (Diskon &amp; Skema Khusus)</p>
                        <p className="text-white/80">Permintaan diskon khusus di luar pricelist standar, custom termin Cash Bertahap, atau penguncian unit prioritas (Hold).</p>
                      </div>
                      <div className="p-3 rounded-xl bg-white/10 space-y-1">
                        <p className="font-extrabold text-amber-300">3. Eskalasi ke Admin (KPR &amp; Booking)</p>
                        <p className="text-white/80">Verifikasi bukti transfer Booking Fee Rp5 Jt (wajib ke rekening PT Andara Rejo Makmur) &amp; pemberkasan multi-bank KPR.</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {/* TAB 1: SOP HARIAN */}
              {activeTab === 'sop' && (
                <div className="space-y-4">
                  {/* Penempatan Lokasi SE (Diatur oleh SM, dibaca oleh SE & TL) */}
                  {(effectiveRole === 'SE' || effectiveRole === 'TL' || canManageStage) && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-sandstone/40 border border-warmborder space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="size-8 rounded-xl bg-terracotta/15 text-terracotta flex items-center justify-center shrink-0">
                            <MapPin className="size-4" />
                          </div>
                          <div>
                            <h4 className="text-xs sm:text-sm font-extrabold text-espresso">
                              Penempatan Lokasi &amp; Titik Tujuan Lapangan SE
                            </h4>
                            <p className="text-[11px] text-warmmuted">
                              {canManageStage
                                ? 'Diatur oleh Sales Manager (SM). Perubahan langsung memperbarui daftar tujuan di SOP Harian.'
                                : 'Menentukan area jaga & daftar lokasi yang wajib dikunjungi hari ini.'}
                            </p>
                          </div>
                        </div>
                        {activePlacement.area && (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-terracotta border border-amber-200 text-[11px] font-bold">
                            Area Aktif: {activePlacement.area}
                          </span>
                        )}
                      </div>

                      {canManageStage ? (
                        <div className="space-y-3 pt-1">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="text-[11px] font-bold text-espresso flex items-center gap-1.5 mb-1">
                                <Users className="size-3.5 text-terracotta" />
                                <span>Target SE</span>
                              </label>
                              <CustomDropdown
                                ariaLabel="Target penempatan playbook"
                                variant="compact"
                                value={selectedPlacementTarget}
                                onChange={(val) => setSelectedPlacementTarget(val)}
                                options={[
                                  { value: '__DEFAULT__', label: 'Default Proyek (Semua SE)' },
                                  ...seUsers.map((se) => ({
                                    value: se.email,
                                    label: se.name,
                                    sublabel: se.email,
                                  })),
                                ]}
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-espresso block mb-1">
                                Area / Pos Penempatan (Otomatis dari Peta)
                              </label>
                              <div className="h-9 px-3 rounded-xl border border-warmborder bg-white text-xs text-espresso flex items-center justify-between gap-2">
                                <span className="truncate font-semibold">
                                  {draftArea || `Klik peta untuk memilih titik (${pinLat.toFixed(4)}, ${pinLng.toFixed(4)})`}
                                </span>
                                {loadingNearby && <Loader2 className="size-3.5 animate-spin text-terracotta shrink-0" />}
                              </div>
                            </div>
                          </div>

                          {/* Peta Interaktif Pilih Titik Penempatan */}
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-warmmuted">
                                Klik langsung pada peta untuk menentukan titik penempatan &amp; memindai lokasi sekitar otomatis (radius 2.5–3 km).
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPinLat(safeProjectLat);
                                    setPinLng(safeProjectLng);
                                    void fetchNearbyForPin(safeProjectLat, safeProjectLng, true);
                                  }}
                                  className="h-7 px-2.5 rounded-lg border border-warmborder bg-white hover:bg-sandstone text-espresso text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Crosshair className="size-3 text-terracotta" />
                                  <span>Pusatkan ke Proyek</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={loadingNearby}
                                  onClick={() => void fetchNearbyForPin(pinLat, pinLng, true)}
                                  className="h-7 px-2.5 rounded-lg bg-espresso hover:bg-espresso/90 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <span>{loadingNearby ? 'Memindai...' : 'Pindai Sekitar Titik'}</span>
                                </button>
                              </div>
                            </div>
                            <div
                              ref={placementMapRef}
                              className="w-full h-64 sm:h-72 rounded-2xl border border-warmborder overflow-hidden z-0"
                            />
                          </div>

                          {/* Daftar Titik Sekitar (Otomatis Terpilih, Klik Chip untuk Toggle) */}
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="text-[11px] font-bold text-espresso">
                                Lokasi Sekitar Terdeteksi ({draftDestinations.length} dipilih untuk SOP SE)
                              </label>
                              {routeSuggestions.length > 0 && nearbyPois.length === 0 && (
                                <button
                                  type="button"
                                  onClick={() => setDraftDestinations(routeSuggestions)}
                                  className="text-[11px] font-bold text-terracotta hover:underline cursor-pointer"
                                >
                                  + Gunakan Titik Rute Harian ({routeSuggestions.length})
                                </button>
                              )}
                            </div>
                            {nearbyPois.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {nearbyPois.slice(0, 14).map((poi, i) => {
                                  const label = `${poi.name} (${poi.category}, ${poi.distanceKm.toFixed(1)} km)`;
                                  const active = draftDestinations.includes(label);
                                  return (
                                    <button
                                      key={`${poi.name}-${i}`}
                                      type="button"
                                      onClick={() =>
                                        setDraftDestinations((prev) =>
                                          prev.includes(label)
                                            ? prev.filter((item) => item !== label)
                                            : [...prev, label]
                                        )
                                      }
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-olive text-white border-olive'
                                          : 'bg-white text-espresso border-warmborder hover:bg-sandstone'
                                      }`}
                                    >
                                      {active ? '✓ ' : '+ '}
                                      {poi.name} · {poi.distanceKm.toFixed(1)} km
                                    </button>
                                  );
                                })}
                              </div>
                            ) : draftDestinations.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {draftDestinations.map((dest, i) => (
                                  <span
                                    key={i}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-olive/15 text-espresso border border-olive/30"
                                  >
                                    ✓ {dest}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[11px] text-warmmuted">
                                Klik titik pada peta atau tekan &quot;Pindai Sekitar Titik&quot; untuk memilih tempat tujuan secara otomatis.
                              </p>
                            )}
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={savingPlacement}
                              onClick={handleSaveSePlacement}
                              className="h-9 px-4 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <Save className="size-3.5" />
                              <span>{savingPlacement ? 'Menyimpan...' : 'Simpan Penempatan SE'}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-white border border-warmborder space-y-1.5 text-xs">
                          <p className="font-bold text-espresso">
                            Lokasi Penempatan: {activePlacement.area || `Area Sekitar ${projectName}`}
                          </p>
                          {activePlacement.destinations.length > 0 ? (
                            <ol className="list-decimal list-inside space-y-0.5 text-warmmuted">
                              {activePlacement.destinations.map((dest, i) => (
                                <li key={i}>{dest}</li>
                              ))}
                            </ol>
                          ) : (
                            <p className="text-warmmuted">
                              Ikuti titik kunjungan pada Rute Harian &amp; koordinasikan pos jaga dengan Sales Manager.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <h3 className="text-sm font-extrabold text-espresso">
                      Rutinitas Kerja Harian ({role})
                    </h3>
                    <span className="text-xs text-warmmuted">
                      Wajib dipatuhi untuk menjaga ritme kerja closing bulanan
                    </span>
                  </div>

                  <div className="space-y-3">
                    {buildEnrichedSopSteps(
                      Array.isArray(playbook.dailySop) ? playbook.dailySop : [],
                      effectiveRole,
                      projectName,
                      activePlacement
                    ).map((sop, idx) => (
                      <div
                        key={idx}
                        className="p-4 sm:p-5 rounded-2xl bg-white border border-warmborder shadow-xs hover:border-warmborder/80 transition-all space-y-3"
                      >
                        {/* Baris Atas: Nomor Urut, Waktu/Frekuensi, Channel, SLA */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warmborder/50 pb-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="size-7 rounded-lg bg-espresso text-white font-black text-xs inline-flex items-center justify-center shrink-0 shadow-2xs">
                              {idx + 1}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-terracotta/10 text-terracotta border border-terracotta/20 text-xs font-bold shrink-0">
                              <Clock className="size-3.5 shrink-0" />
                              <span>{sop.timeOrFrequency}</span>
                            </span>
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-sandstone text-espresso border border-warmborder text-xs font-semibold shrink-0">
                              {sop.channel}
                            </span>
                          </div>

                          {sop.slaMinutes && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100/80 text-amber-900 border border-amber-300 text-xs font-extrabold shrink-0">
                              SLA ≤ {sop.slaMinutes} Menit
                            </span>
                          )}
                        </div>

                        {/* Konten Utama: Aktivitas & Instruksi */}
                        <div className="space-y-1">
                          <h4 className="text-sm sm:text-base font-extrabold text-espresso leading-snug">
                            {sop.activityName}
                          </h4>
                          <p className="text-xs sm:text-sm text-warmmuted leading-relaxed">
                            {sop.instruction}
                          </p>
                        </div>

                        {/* Target Output Box yang Luas dan Rapi */}
                        <div className="p-3 sm:p-3.5 rounded-xl bg-sandstone/50 border border-warmborder/80 flex items-start gap-2.5">
                          <div className="size-5 rounded-md bg-terracotta/10 text-terracotta flex items-center justify-center shrink-0 mt-0.5">
                            <Target className="size-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-bold text-warmmuted uppercase tracking-wider block">
                              Target Output
                            </span>
                            <p className="text-xs sm:text-sm font-semibold text-espresso mt-0.5 leading-snug">
                              {sop.targetOutput}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
            </div>
          )}

          {/* TAB 2: BANT QUALIFICATION */}
          {activeTab === 'bant' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Simulator Card */}
                <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-warmborder shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-warmborder pb-3">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-espresso">
                      Kalkulator Skor BANT Prospek
                    </h4>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                        isBantQualified
                          ? 'bg-lime-100 text-olive border border-lime-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}
                    >
                      Skor: {calculatedBantAverage} / 10 &middot; {isBantQualified ? 'LOLOS (Hot)' : 'BELUM LOLOS'}
                    </span>
                  </div>

                  <p className="text-xs text-warmmuted">
                    Hanya prospek dengan skor gabungan berbobot <strong>&ge; 7.0</strong> yang diteruskan ke tahap booking/survei VIP.
                  </p>

                  <div className="space-y-3">
                    {(Array.isArray(playbook.bantCriteria) ? playbook.bantCriteria : []).map((b) => (
                      <div key={b.dimension} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold text-espresso">
                          <span>{b.dimension} (Bobot {b.weightPercent}%)</span>
                          <span className="text-terracotta">{bantScores[b.dimension]}/10</span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="10"
                          value={bantScores[b.dimension]}
                          onChange={(e) =>
                            setBantScores({ ...bantScores, [b.dimension]: Number(e.target.value) })
                          }
                          className="w-full accent-terracotta cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder text-xs text-espresso">
                    <span className="font-bold text-espresso block mb-1">Rekomendasi Tindakan:</span>
                    {isBantQualified ? (
                      <p className="text-olive font-semibold leading-relaxed">
                        ✓ Segera jadwalkan survei lokasi fisik atau Zoom Private Preview dalam 48 jam. Kirimkan berkas simulasi KPR/Cash bertahap.
                      </p>
                    ) : (
                      <p className="text-warmmuted leading-relaxed">
                        Masukkan ke alur edukasi rutin (nurturing via WhatsApp status &amp; newsletter mingguan). Jangan paksakan survei sebelum skor meningkat.
                      </p>
                    )}
                  </div>
                </div>

                {/* Criteria Detail */}
                <div className="lg:col-span-7 space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-warmmuted">
                    Standar Pertanyaan &amp; Indikator Kelulusan
                  </h4>
                  {(Array.isArray(playbook.bantCriteria) ? playbook.bantCriteria : []).map((b) => (
                    <div key={b.dimension} className="p-4 rounded-2xl bg-white border border-warmborder shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-terracotta uppercase">
                          {b.dimension} &middot; Bobot {b.weightPercent}%
                        </span>
                        <span className="text-[11px] font-bold text-warmmuted">Ambang: &ge; {b.minScoreToPass}/10</span>
                      </div>
                      <p className="text-xs font-semibold text-espresso">{b.indicatorPassing}</p>
                      <div className="pt-2 border-t border-warmborder/60 text-xs">
                        <span className="font-bold text-warmmuted block text-[11px] mb-1">Pertanyaan Skrining SE:</span>
                        <ul className="list-disc list-inside space-y-0.5 text-warmmuted">
                          {(Array.isArray(b.qualificationQuestions) ? b.qualificationQuestions : []).map((q, i) => (
                            <li key={i}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: KPI METRICS */}
          {activeTab === 'kpi' && (
            <div className="bg-white rounded-3xl border border-warmborder shadow-sm overflow-hidden">
              <div className="p-5 border-b border-warmborder">
                <h4 className="text-sm font-extrabold text-espresso">Matriks KPI &amp; Target Kinerja ({role})</h4>
                <p className="text-xs text-warmmuted">Parameter evaluasi performa mingguan dan bulanan</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-sandstone/50 border-b border-warmborder text-[11px] font-extrabold text-espresso uppercase tracking-wider">
                      <th className="py-3 px-4">Indikator Kinerja (KPI)</th>
                      <th className="py-3 px-3">Periode</th>
                      <th className="py-3 px-3">Target Ideal</th>
                      <th className="py-3 px-3">Batas Minimum</th>
                      <th className="py-3 px-3 text-right">Bobot</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder">
                    {(Array.isArray(playbook.kpiMetrics) ? playbook.kpiMetrics : []).map((kpi, idx) => (
                      <tr key={idx} className="hover:bg-sandstone/30">
                        <td className="py-3.5 px-4 font-bold text-espresso">{kpi.metric}</td>
                        <td className="py-3.5 px-3 font-semibold text-warmmuted">{kpi.targetPeriod}</td>
                        <td className="py-3.5 px-3 font-extrabold text-terracotta">{kpi.targetValue}</td>
                        <td className="py-3.5 px-3 text-warmmuted">{kpi.minimumAcceptableValue}</td>
                        <td className="py-3.5 px-3 font-mono font-bold text-espresso text-right">
                          {kpi.scoringWeightPercent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: REVERSE FUNNEL */}
          {activeTab === 'funnel' && (
            <div className="bg-white p-6 rounded-3xl border border-warmborder shadow-sm space-y-4">
              <div className="border-b border-warmborder pb-3">
                <h4 className="text-sm font-extrabold text-espresso">
                  Perhitungan Reverse-Funnel Aktivitas Bulanan SE
                </h4>
                <p className="text-xs text-warmmuted">
                  Dihitung mundur dari target 1 unit closing per SE per bulan
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-center">
                <div className="p-4 rounded-2xl bg-sandstone/50 border border-warmborder">
                  <span className="text-[10px] font-bold text-warmmuted uppercase">1. Leads Baru</span>
                  <p className="text-2xl font-black text-espresso mt-1">{playbook.reverseFunnelTargets?.leads ?? 0}</p>
                  <span className="text-[10px] text-warmmuted">Kontak/bln</span>
                </div>
                <div className="p-4 rounded-2xl bg-sandstone/50 border border-warmborder">
                  <span className="text-[10px] font-bold text-warmmuted uppercase">2. Prospek</span>
                  <p className="text-2xl font-black text-espresso mt-1">{playbook.reverseFunnelTargets?.prospek ?? 0}</p>
                  <span className="text-[10px] text-warmmuted">BANT terisi</span>
                </div>
                <div className="p-4 rounded-2xl bg-sandstone/50 border border-warmborder">
                  <span className="text-[10px] font-bold text-warmmuted uppercase">3. Hot Prospek</span>
                  <p className="text-2xl font-black text-terracotta mt-1">{playbook.reverseFunnelTargets?.hot_prospek ?? 0}</p>
                  <span className="text-[10px] text-warmmuted">BANT &ge; 7</span>
                </div>
                <div className="p-4 rounded-2xl bg-sandstone/50 border border-warmborder">
                  <span className="text-[10px] font-bold text-warmmuted uppercase">4. Survei Lokasi</span>
                  <p className="text-2xl font-black text-espresso mt-1">{playbook.reverseFunnelTargets?.survei ?? 0}</p>
                  <span className="text-[10px] text-warmmuted">Kunjungan fisik</span>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                  <span className="text-[10px] font-bold text-terracotta uppercase">5. Booking SPK</span>
                  <p className="text-2xl font-black text-terracotta mt-1">{playbook.reverseFunnelTargets?.booking ?? 0}</p>
                  <span className="text-[10px] text-espresso font-semibold">Tanda jadi</span>
                </div>
                <div className="p-4 rounded-2xl bg-lime-100 border border-lime-300">
                  <span className="text-[10px] font-bold text-olive uppercase">6. Akad / Lunas</span>
                  <p className="text-2xl font-black text-olive mt-1">{playbook.reverseFunnelTargets?.closing ?? 0}</p>
                  <span className="text-[10px] text-olive font-extrabold">Unit Sold</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ROLE-PLAY & PRODUCT CERTIFICATION (F65) */}
          {activeTab === 'roleplay' && (
            <div className="space-y-5">
              <div className="p-4 sm:p-5 rounded-3xl bg-white border border-warmborder shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-terracotta/10 text-terracotta font-black text-xs">
                      F65
                    </span>
                    <h4 className="text-sm sm:text-base font-extrabold text-espresso">
                      Simulasi Latihan Percakapan &amp; Uji Sertifikasi Produk SE
                    </h4>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-lime-100 text-olive border border-lime-300">
                      Standardized Evaluation
                    </span>
                  </div>
                  <p className="text-xs text-warmmuted">
                    SOP §11.5: Uji kompetensi SE menghadapi 3 keberatan konsumen tersering sebelum terjun ke lapangan.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    title: 'Skenario 1: Keberatan Harga',
                    objection: isTheParkProject(projectId)
                      ? '"Harganya mulai Rp698 Juta agak tinggi dibanding perumahan lain di Sukoharjo."'
                      : '"Harganya terasa lebih tinggi dibanding perumahan sekitar."',
                    bestOption: isTheParkProject(projectId)
                      ? 'A. Jelaskan value 2 lantai, garasi dalam, one-gate RFID, dan fasilitas Clubhouse tanpa iuran membership seumur hidup.'
                      : `A. Jelaskan keunggulan spesifikasi, legalitas resmi, dan fasilitas lingkungan di ${projectName} secara faktual.`,
                    badOption: 'B. Langsung menawarkan potongan harga Rp50 Juta tanpa persetujuan SM.',
                    point: isTheParkProject(projectId)
                      ? 'Fakta: Nagoya B.02-B.04 sudah termasuk fasilitas clubhouse kolam renang & mini golf.'
                      : `Fakta: Seluruh unit ${projectName} menggunakan spesifikasi & harga resmi terverifikasi.`,
                  },
                  {
                    title: 'Skenario 2: Keraguan Lokasi',
                    objection: isTheParkProject(projectId)
                      ? '"Lokasinya di Jombor agak masuk ke selatan dibanding Solo Baru."'
                      : '"Lokasinya terasa agak masuk dari jalan raya utama."',
                    bestOption: isTheParkProject(projectId)
                      ? 'A. Tunjukkan data riil jarak hanya ±7 menit ke RS Indriati & pusat Solo Baru, jalan cor lebar, suasana lebih tenang.'
                      : `A. Tunjukkan data jarak riil dari ${projectName} ke rumah sakit, sekolah, dan pusat aktivitas terdekat.`,
                    badOption: 'B. Mengatakan perumahan lain di sekitar sering macet dan bising.',
                    point: isTheParkProject(projectId)
                      ? 'Fakta: Akses hanya 7-10 menit ke pusat bisnis Solo Baru dengan jalan lebar 2 mobil.'
                      : `Fakta: Lingkungan ${projectName} lebih tenang, aman, dan tetap dekat akses utama.`,
                  },
                  {
                    title: 'Skenario 3: Ketakutan KPR Ditolak',
                    objection: '"Saya takut pengajuan KPR di bank ditolak atau proses berkasnya berbelit-belit."',
                    bestOption: 'A. Tawarkan asistensi berkas dan pengajuan paralel ke 2 bank mitra (BSI & BTN), plus opsi alternatif Cash Bertahap 24x.',
                    badOption: 'B. Menjanjikan "Pasti 100% lolos KPR tanpa BI Checking". (Pelanggaran SOP!)',
                    point: 'Fakta: Bank rekanan BSI, BTN, Mandiri; pengembang mendampingi hingga akad.',
                  },
                ].map((item, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-white border border-warmborder shadow-2xs space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-sandstone text-terracotta uppercase">
                          {item.title}
                        </span>
                        <span className="text-[10px] font-bold text-olive">Tersertifikasi</span>
                      </div>
                      <p className="text-xs font-bold text-espresso italic mt-2 p-2.5 rounded-xl bg-sandstone/30 border border-warmborder/60">
                        {item.objection}
                      </p>
                      <div className="mt-2.5 space-y-1.5 text-xs">
                        <p className="font-extrabold text-olive text-[11px] flex items-center gap-1">
                          <CheckCircle2 className="size-3 text-olive" /> Respon Standar Lulus (100 Poin):
                        </p>
                        <p className="text-[11px] text-warmmuted leading-relaxed">
                          {item.bestOption}
                        </p>
                        <p className="font-extrabold text-rose-700 text-[11px] flex items-center gap-1 pt-1 border-t border-warmborder/40">
                          <X className="size-3 text-rose-700" /> Respon Terlarang (0 Poin):
                        </p>
                        <p className="text-[11px] text-warmmuted leading-relaxed">
                          {item.badOption}
                        </p>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-sandstone/50 border border-warmborder text-[10px] text-warmmuted">
                      <strong>Acuan Bukti:</strong> {item.point}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mode Demo Banner */}
          {isDemoMode && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <AlertCircle className="size-4 text-amber-700 shrink-0" />
                Mode Demo menampilkan cuplikan 25% SOP dan parameter playbook.
              </span>
              <span className="font-bold text-terracotta">Tingkatkan Paket untuk Versi Lengkap &rarr;</span>
            </div>
          )}
          </>
          )}
        </div>

        {/* Toast */}
        {toastMessage && (
          <div className="px-6 py-2.5 bg-espresso text-white text-xs font-medium flex items-center justify-between shrink-0">
            <span>{toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="text-amber-400 font-bold hover:underline">
              Tutup
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
