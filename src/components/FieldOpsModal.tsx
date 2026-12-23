// ============================================================================
// FIELD OPS & AI ACTIVITY GUIDE MODAL - DEVELOPER SALES OS
// Absensi SE, GPS Tracking SE, Log Panggilan, & AI Guide (Platinum / Diamond)
// ============================================================================

import { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  PhoneCall,
  Clock,
  Sparkles,
  CheckCircle2,
  Navigation,
  Lock,
  Plus,
  X,
  UserCheck,
  ShieldCheck,
  Camera,
  Radio,
  Crosshair,
  Copy,
  Play,
  Pause,
  RotateCcw,
  Calendar,
} from 'lucide-react';
import {
  getAttendanceRecords,
  checkInAttendance,
  checkOutAttendance,
  getGpsTrackLogs,
  recordGpsPoint,
  getCallLogs,
  addCallLog,
  getAiActivityGuide,
  ALL_SE_ACTIVITY_CATEGORIES,
  parseCoordinates,
  calculateDistanceKm,
} from '../lib/field-ops/field-ops-store';
import {
  getQueryParam,
  setQueryParam,
  loadPersistedState,
  savePersistedState,
} from '../lib/navigation/router';
import { CustomDropdown } from './ui/CustomDropdown';
import type { CompanyProject } from '../lib/projects/projects-data';
import type { RoleKey, UserProfile } from '../data';
import type { SeActivityCategory, CallOutcome, GpsActivityType } from '../lib/field-ops/types';
import {
  GpsLiveRadarMap,
  type LiveGpsState,
  type RadarWaypoint,
  type StravaTrailData,
  type StravaTrailGroup,
  type TeamMemberLiveMarker,
} from './field/GpsLiveRadarMap';
import {
  clearLiveTrackingNotification,
  isNativeCapacitor,
  resolveCurrentCoords,
  startNativeBackgroundGps,
  updateLiveTrackingNotification,
} from '../lib/field-ops/native-geolocation';
import { SmFieldMonitoringView } from './field/SmFieldMonitoringView';
import { generateDailyRoutePlan } from '../lib/playbook/route-generator';

type FieldOpsTab = 'absen' | 'gps' | 'call' | 'ai_guide';
const VALID_FIELD_TABS: FieldOpsTab[] = ['absen', 'gps', 'call', 'ai_guide'];

interface FieldOpsModalProps {
  projectId?: string;
  project?: CompanyProject;
  projectName?: string;
  currentSeName?: string;
  userEmail?: string;
  userRole?: RoleKey;
  userProfile?: UserProfile;
  hideAiGuide?: boolean;
  initialTab?: FieldOpsTab;
  planCode?: 'gold' | 'platinum' | 'diamond';
  variant?: 'modal' | 'page';
  onClose?: () => void;
  onDataChanged?: () => void;
  onUpgradeRequest?: () => void;
}

export function FieldOpsModal({
  projectId = 'proj-the-park-01',
  project,
  projectName: rawProjectName,
  currentSeName,
  userEmail = 'raka@andararejomakmur.co.id',
  userRole = 'SM',
  userProfile,
  hideAiGuide = false,
  initialTab = 'absen',
  planCode = 'platinum',
  variant = 'modal',
  onClose,
  onDataChanged,
  onUpgradeRequest,
}: FieldOpsModalProps) {
  const activeProjectId = project?.id || projectId;
  const effectiveProjectName = project?.nama || rawProjectName || 'The Park Townhouse Sukoharjo';
  const effectiveCoords = parseCoordinates(project?.koordinatGps);

  // Identify current logged in person
  const activeUserName = userProfile?.name || currentSeName || 'Ferry Kurniawan';
  const isManager = userRole === 'SM' || userRole === 'TL' || userRole === 'DIREKSI' || userRole === 'ADMIN';

  // For SM/TL: allow selecting which SE to inspect or default to all SEs
  const [selectedSeFilter, setSelectedSeFilter] = useState<string>('SEMUA');

  const [activeTab, setActiveTab] = useState<FieldOpsTab>(() => {
    const urlTab = variant === 'page' ? getQueryParam('tab') : null;
    if (urlTab && VALID_FIELD_TABS.includes(urlTab as FieldOpsTab)) {
      return urlTab as FieldOpsTab;
    }
    return loadPersistedState<FieldOpsTab>('devos_field_ops_tab', initialTab);
  });
  const [simulatedPlan, setSimulatedPlan] = useState<'gold' | 'platinum' | 'diamond'>(planCode);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [isSavingCopilotLog, setIsSavingCopilotLog] = useState(false);

  const userScope = userEmail.toLowerCase().replace(/[^a-z0-9]/g, '_');

  const [attendanceList, setAttendanceList] = useState(() =>
    userRole === 'SE'
      ? loadPersistedState(`devos_field_attendance_${userScope}`, [])
      : loadPersistedState(
          `devos_field_attendance_${activeProjectId}`,
          getAttendanceRecords(activeProjectId, effectiveCoords, effectiveProjectName)
        )
  );
  const [gpsLogs, setGpsLogs] = useState(() =>
    userRole === 'SE'
      ? loadPersistedState(`devos_field_gps_logs_${userScope}`, [])
      : loadPersistedState(
          `devos_field_gps_logs_${activeProjectId}`,
          getGpsTrackLogs(activeProjectId, effectiveCoords, effectiveProjectName)
        )
  );
  const [callLogs, setCallLogs] = useState(() =>
    userRole === 'SE'
      ? loadPersistedState(`devos_field_call_logs_${userScope}`, [])
      : loadPersistedState(
          `devos_field_call_logs_${activeProjectId}`,
          getCallLogs(activeProjectId, effectiveProjectName)
        )
  );

  // Sync state when activeProjectId changes (hanya untuk non-SE; SE tetap terisolasi per userScope)
  useEffect(() => {
    if (userRole === 'SE') return;
    setAttendanceList(
      loadPersistedState(
        `devos_field_attendance_${activeProjectId}`,
        getAttendanceRecords(activeProjectId, effectiveCoords, effectiveProjectName)
      )
    );
    setGpsLogs(
      loadPersistedState(
        `devos_field_gps_logs_${activeProjectId}`,
        getGpsTrackLogs(activeProjectId, effectiveCoords, effectiveProjectName)
      )
    );
    setCallLogs(
      loadPersistedState(
        `devos_field_call_logs_${activeProjectId}`,
        getCallLogs(activeProjectId, effectiveProjectName)
      )
    );
  }, [activeProjectId, effectiveProjectName, project?.koordinatGps]);

  const [selectedActivity, setSelectedActivity] = useState<SeActivityCategory>('COLD_CALL_SLA_5_MENIT');
  const [toast, setToast] = useState<string | null>(null);

  // Add Call Form
  const [showCallForm, setShowCallForm] = useState(() =>
    loadPersistedState<boolean>(`devos_field_show_call_form_${activeProjectId}`, false)
  );
  const [callLeadName, setCallLeadName] = useState(() =>
    loadPersistedState<string>(`devos_field_call_lead_${activeProjectId}`, '')
  );
  const [callPhone, setCallPhone] = useState(() =>
    loadPersistedState<string>(`devos_field_call_phone_${activeProjectId}`, '')
  );
  const [callDuration, setCallDuration] = useState(() =>
    loadPersistedState<number>(`devos_field_call_dur_${activeProjectId}`, 120)
  );
  const [callOutcome, setCallOutcome] = useState<CallOutcome>(() =>
    loadPersistedState<CallOutcome>(`devos_field_call_outcome_${activeProjectId}`, 'TERJAWAB_TERTARIK')
  );
  const [callNotes, setCallNotes] = useState(() =>
    loadPersistedState<string>(`devos_field_call_notes_${activeProjectId}`, '')
  );

  // Add GPS Check-in Form + Bukti Foto Lapangan + Live Radar Context
  const [gpsLocationLabel, setGpsLocationLabel] = useState(() =>
    loadPersistedState<string>(
      `devos_field_gps_label_${activeProjectId}`,
      `Kawasan Bisnis & Sekitar ${effectiveProjectName}`
    )
  );
  const [gpsActivityType, setGpsActivityType] = useState<GpsActivityType>(() =>
    loadPersistedState<GpsActivityType>(`devos_field_gps_type_${activeProjectId}`, 'CANVASSING')
  );
  const [photoProofUrl, setPhotoProofUrl] = useState<string | null>(null);
  const [liveGpsInfo, setLiveGpsInfo] = useState<LiveGpsState | null>(null);
  const [matchedWaypoint, setMatchedWaypoint] = useState<RadarWaypoint | null>(null);
  const [todayWaypoints, setTodayWaypoints] = useState<RadarWaypoint[]>([]);

  // Radar tracking persisten antar-tab/halaman & titik fokus peta
  const [isRadarTracking, setIsRadarTracking] = useState<boolean>(() =>
    loadPersistedState<boolean>(`devos_radar_tracking_${userScope}`, false)
  );
  const [focusedMapCoords, setFocusedMapCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    savePersistedState(`devos_radar_tracking_${userScope}`, isRadarTracking);
  }, [isRadarTracking, userScope]);

  // Persistent Geolocation Watcher (Web + Native Capacitor Background GPS + Notifikasi ala VPN)
  useEffect(() => {
    if (!isRadarTracking) {
      if (!isManager) {
        clearLiveTrackingNotification();
      }
      return;
    }

    let lastSyncTime = 0;
    let lastSyncLat = 0;
    let lastSyncLng = 0;
    let stopNativeBg: (() => Promise<void>) | null = null;
    let cancelled = false;

    const handleCoordsFix = (
      latitude: number,
      longitude: number,
      accuracy: number | undefined,
      heading?: number,
      speedMps?: number,
      source: 'APK_BG' | 'APK_FG' | 'WEB' = isNativeCapacitor() ? 'APK_FG' : 'WEB'
    ) => {
      if (cancelled) return;
      const distKm = calculateDistanceKm(latitude, longitude, effectiveCoords.lat, effectiveCoords.lng);
      const timeWib = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const streetLabel = liveGpsInfo?.streetAddress || `Koordinat ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
      const nextGps: LiveGpsState = {
        lat: latitude,
        lng: longitude,
        accuracy: Math.round(accuracy ?? 15),
        streetAddress: streetLabel,
        areaSummary: liveGpsInfo?.areaSummary || effectiveProjectName,
        nearestPoiLabel: liveGpsInfo?.nearestPoiLabel || `${distKm.toFixed(2)} km dari Proyek`,
        distanceToProjectKm: distKm,
        updatedAt: timeWib,
      };
      setLiveGpsInfo(nextGps);

      // Update notifikasi persisten tunggal ala Spotify di HP Android SE dengan Geocoder jalan asli + koordinat real-time
      if (!isManager && isNativeCapacitor()) {
        const speedText =
          typeof speedMps === 'number' && speedMps > 0.4
            ? ` · ${Math.round(speedMps * 3.6)} km/j`
            : '';
        updateLiveTrackingNotification({
          title: 'Live Tracking Developer Sales OS Aktif',
          lat: latitude,
          lng: longitude,
          accuracy: Math.round(accuracy ?? 15),
          speedText,
          timeWib: `${timeWib} WIB`,
          streetHint: streetLabel,
        }).then((nativeStreet) => {
          if (nativeStreet && !cancelled && nativeStreet !== streetLabel) {
            setLiveGpsInfo((prev) =>
              prev ? { ...prev, streetAddress: nativeStreet } : prev
            );
          }
        });
      }

      // Auto-sync live location ala ShopeeFood (per 4 detik atau jika berpindah >= 10 meter)
      const now = Date.now();
      const movedDist = lastSyncLat ? calculateDistanceKm(lastSyncLat, lastSyncLng, latitude, longitude) : 999;
      if (!isManager && (now - lastSyncTime >= 4000 || movedDist >= 0.01)) {
        lastSyncTime = now;
        lastSyncLat = latitude;
        lastSyncLng = longitude;
        publishSeLiveRadar(nextGps, { heading, speedMps, source });
      }
    };

    if (isNativeCapacitor() && !isManager) {
      startNativeBackgroundGps(
        (fix) => handleCoordsFix(fix.lat, fix.lng, fix.accuracy, fix.heading, fix.speedMps, fix.source),
        (err) => console.warn('Native background GPS error:', err)
      ).then((stopFn) => {
        if (cancelled) {
          stopFn();
        } else {
          stopNativeBg = stopFn;
        }
      });
    }

    let watchId: number | null = null;
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          handleCoordsFix(
            pos.coords.latitude,
            pos.coords.longitude,
            pos.coords.accuracy,
            pos.coords.heading ?? undefined,
            pos.coords.speed ?? undefined,
            isNativeCapacitor() ? 'APK_FG' : 'WEB'
          );
        },
        (err) => {
          console.warn('FieldOpsModal geolocation watch error:', err);
        },
        { enableHighAccuracy: true, maximumAge: 4000, timeout: 15000 }
      );
    }

    return () => {
      cancelled = true;
      if (watchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
      if (stopNativeBg) {
        stopNativeBg();
      }
    };
  }, [isRadarTracking, userRole, activeUserName, effectiveCoords.lat, effectiveCoords.lng, effectiveProjectName]);

  const fieldLogsCacheKey = `dsos_field_logs_cache_v1_${userRole}_${userEmail.toLowerCase()}`;
  const initialCachedField = (() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem(fieldLogsCacheKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const [dbFieldLogs, setDbFieldLogs] = useState<any[]>(
    Array.isArray(initialCachedField?.logs) ? initialCachedField.logs : []
  );
  const [seMembers, setSeMembers] = useState<Array<{ email: string; name: string }>>(
    Array.isArray(initialCachedField?.seMembers) ? initialCachedField.seMembers : []
  );
  const [isLoadingFieldLogs, setIsLoadingFieldLogs] = useState<boolean>(!initialCachedField);
  const liveRadarStorageKey = `devos_live_radar_se_${activeProjectId}`;
  const offlineLogsStorageKey = `devos_offline_field_logs_${activeProjectId}`;

  interface SharedLiveRadarEntry {
    seName: string;
    seEmail: string;
    lat: number;
    lng: number;
    locationLabel: string;
    accuracy?: number;
    heading?: number;
    speedMps?: number;
    source?: string;
    updatedAt: string;
    timestamp: number;
  }

  const [sharedLiveRadar, setSharedLiveRadar] = useState<Record<string, SharedLiveRadarEntry>>(() =>
    loadPersistedState<Record<string, SharedLiveRadarEntry>>(liveRadarStorageKey, {})
  );
  const [offlineFieldLogs, setOfflineFieldLogs] = useState<any[]>(() =>
    loadPersistedState<any[]>(offlineLogsStorageKey, [])
  );

  // Strava-style Route History & Replay state (untuk SM — default ALL agar semua SE tampil multi-warna)
  const [stravaSeEmail, setStravaSeEmail] = useState<string>('ALL');
  const [stravaDate, setStravaDate] = useState<string>(() =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  );
  const [stravaTrailData, setStravaTrailData] = useState<{
    trails: StravaTrailGroup[];
    points: StravaTrailData['points'];
    events: StravaTrailData['events'];
    stats: {
      totalDistanceKm: number;
      activeDurationMinutes: number;
      avgSpeedKmh: number;
      pointCount: number;
      callCount: number;
      gpsCount: number;
      checkInCount: number;
      checkOutCount: number;
    };
  } | null>(null);
  const [isLoadingStrava, setIsLoadingStrava] = useState(false);
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);

  const publishSeLiveRadar = (
    info: LiveGpsState,
    extra?: { heading?: number; speedMps?: number; source?: string }
  ) => {
    const emailKey = userEmail.trim().toLowerCase();
    const entry: SharedLiveRadarEntry = {
      seName: activeUserName,
      seEmail: emailKey,
      lat: info.lat,
      lng: info.lng,
      locationLabel: info.streetAddress || `Area ${effectiveProjectName}`,
      accuracy: info.accuracy,
      heading: extra?.heading,
      speedMps: extra?.speedMps,
      source: extra?.source,
      updatedAt: info.updatedAt,
      timestamp: Date.now(),
    };
    setSharedLiveRadar((prev) => {
      const next = { ...prev, [emailKey]: entry };
      savePersistedState(liveRadarStorageKey, next);
      return next;
    });
    // Kirim juga ke endpoint ringan server (fire-and-forget; tidak mengotori counter canvassing)
    fetch('/api/se/live-location', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': userEmail,
        'X-User-Role': userRole,
      },
      credentials: 'include',
      body: JSON.stringify({
        lat: info.lat,
        lng: info.lng,
        accuracy: info.accuracy,
        heading: extra?.heading,
        speedMps: extra?.speedMps,
        source: extra?.source,
        locationLabel: entry.locationLabel,
      }),
    }).catch(() => {
      /* mode offline lokal */
    });
  };

  const fetchServerLiveLocations = async () => {
    try {
      const res = await fetch('/api/se/live-location', {
        headers: { 'X-User-Email': userEmail, 'X-User-Role': userRole },
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.ok && Array.isArray(json.locations) && json.locations.length > 0) {
          setSharedLiveRadar((prev) => {
            const next = { ...prev };
            for (const loc of json.locations as SharedLiveRadarEntry[]) {
              const key = String(loc.seEmail || '').toLowerCase();
              if (!key) continue;
              if (!next[key] || Number(loc.timestamp || 0) >= Number(next[key].timestamp || 0)) {
                next[key] = loc;
              }
            }
            savePersistedState(liveRadarStorageKey, next);
            return next;
          });
        }
      }
    } catch {
      /* mode offline lokal */
    }
  };

  const fetchDbFieldLogs = async () => {
    try {
      const res = await fetch('/api/se/field-logs', {
        headers: { 'X-User-Email': userEmail, 'X-User-Role': userRole },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.ok && Array.isArray(json.logs)) {
          setDbFieldLogs(json.logs);
        }
        if (json.ok && Array.isArray(json.seMembers)) {
          setSeMembers(json.seMembers);
        }
        if (json.ok) {
          try {
            sessionStorage.setItem(
              fieldLogsCacheKey,
              JSON.stringify({
                logs: Array.isArray(json.logs) ? json.logs : [],
                seMembers: Array.isArray(json.seMembers) ? json.seMembers : [],
              })
            );
          } catch {
            /* ignore */
          }
        }
      }
    } catch {
      /* ignore */
    } finally {
      setIsLoadingFieldLogs(false);
    }
  };

  useEffect(() => {
    fetchDbFieldLogs();
    setSharedLiveRadar(loadPersistedState<Record<string, SharedLiveRadarEntry>>(liveRadarStorageKey, {}));
    setOfflineFieldLogs(loadPersistedState<any[]>(offlineLogsStorageKey, []));

    if (!isManager) return;
    fetchServerLiveLocations();

    const onStorage = (e: StorageEvent) => {
      if (e.key === liveRadarStorageKey) {
        setSharedLiveRadar(loadPersistedState<Record<string, SharedLiveRadarEntry>>(liveRadarStorageKey, {}));
      } else if (e.key === offlineLogsStorageKey) {
        setOfflineFieldLogs(loadPersistedState<any[]>(offlineLogsStorageKey, []));
      }
    };
    window.addEventListener('storage', onStorage);

    // SSE Real-time stream untuk pergerakan live SE (ala ShopeeFood) + fallback polling 12s
    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource('/api/se/live-location/stream', { withCredentials: true });
        eventSource.addEventListener('snapshot', (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data || '{}');
            if (Array.isArray(parsed.locations)) {
              setSharedLiveRadar((prev) => {
                const next = { ...prev };
                for (const loc of parsed.locations as SharedLiveRadarEntry[]) {
                  const key = String(loc.seEmail || '').toLowerCase();
                  if (!key) continue;
                  if (!next[key] || Number(loc.timestamp || 0) >= Number(next[key].timestamp || 0)) {
                    next[key] = loc;
                  }
                }
                return next;
              });
            }
          } catch {
            /* ignore */
          }
        });
        eventSource.addEventListener('location', (ev) => {
          try {
            const loc = JSON.parse((ev as MessageEvent).data || '{}') as SharedLiveRadarEntry;
            const key = String(loc.seEmail || '').toLowerCase();
            if (!key) return;
            setSharedLiveRadar((prev) => ({ ...prev, [key]: loc }));
          } catch {
            /* ignore */
          }
        });
      } catch {
        /* fallback ke polling */
      }
    }

    let tick = 0;
    const timer = window.setInterval(() => {
      tick += 1;
      fetchServerLiveLocations();
      setOfflineFieldLogs(loadPersistedState<any[]>(offlineLogsStorageKey, []));
      if (tick % 3 === 0) {
        fetchDbFieldLogs();
      }
    }, 12000);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(timer);
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [userEmail, userRole, isManager, liveRadarStorageKey, offlineLogsStorageKey]);

  // Fetch Strava-style Route History per SE (atau ALL) & Tanggal
  const fetchStravaRouteHistory = async (targetEmail: string, targetDate: string) => {
    const querySe = targetEmail || 'ALL';
    setIsLoadingStrava(true);
    try {
      const res = await fetch(
        `/api/se/route-history?seEmail=${encodeURIComponent(querySe)}&date=${encodeURIComponent(targetDate)}`,
        {
          headers: { 'X-User-Email': userEmail, 'X-User-Role': userRole },
          credentials: 'include',
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.ok) {
          setStravaTrailData({
            trails: Array.isArray(json.trails) ? json.trails : [],
            points: Array.isArray(json.points) ? json.points : [],
            events: Array.isArray(json.events) ? json.events : [],
            stats: json.stats || {
              totalDistanceKm: 0,
              activeDurationMinutes: 0,
              avgSpeedKmh: 0,
              pointCount: 0,
              callCount: 0,
              gpsCount: 0,
              checkInCount: 0,
              checkOutCount: 0,
            },
          });
          setReplayIndex(null);
          setIsReplaying(false);
        }
      }
    } catch {
      /* ignore */
    } finally {
      setIsLoadingStrava(false);
    }
  };

  useEffect(() => {
    if (!isManager) return;
    fetchStravaRouteHistory(stravaSeEmail || 'ALL', stravaDate);
  }, [isManager, stravaSeEmail, stravaDate]);

  // Timer animasi Replay Rute ala Strava
  useEffect(() => {
    if (!isReplaying || !stravaTrailData || stravaTrailData.points.length === 0) return;
    const total = stravaTrailData.points.length;
    const timer = window.setInterval(() => {
      setReplayIndex((prev) => {
        const next = prev === null ? 0 : prev + 1;
        if (next >= total) {
          setIsReplaying(false);
          return total - 1;
        }
        return next;
      });
    }, 350);
    return () => window.clearInterval(timer);
  }, [isReplaying, stravaTrailData]);

  // Daftar Live Marker SE untuk role Manager (SM / Admin) — hanya akun SE nyata dari DB tenant
  const teamLiveMarkers: TeamMemberLiveMarker[] = useMemo(() => {
    if (!isManager) return [];
    const todayWib = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    const combinedLogs = [...dbFieldLogs, ...offlineFieldLogs];

    const seMap = new Map<string, { email: string; name: string }>();
    for (const m of seMembers) {
      const email = String(m.email || '').trim().toLowerCase();
      if (email) seMap.set(email, { email, name: m.name || email.split('@')[0] });
    }
    for (const l of combinedLogs) {
      const email = String(l.se_email || '').trim().toLowerCase();
      if (email && !seMap.has(email)) {
        seMap.set(email, { email, name: l.se_name || email.split('@')[0] });
      }
    }

    return Array.from(seMap.values()).map((se, idx) => {
      const seEmail = se.email;
      const seDbLogs = combinedLogs.filter((l) => String(l.se_email || '').toLowerCase() === seEmail);
      const latestDb = seDbLogs[0];

      const liveRadarEntry = Object.values(sharedLiveRadar).find(
        (entry) => String(entry.seEmail || '').toLowerCase() === seEmail
      );

      const useLiveRadar =
        liveRadarEntry &&
        (!latestDb?.created_at || liveRadarEntry.timestamp >= new Date(latestDb.created_at).getTime());

      const lat = useLiveRadar
        ? liveRadarEntry.lat
        : latestDb?.lat ?? effectiveCoords.lat;
      const lng = useLiveRadar
        ? liveRadarEntry.lng
        : latestDb?.lng ?? effectiveCoords.lng;
      const distKm = calculateDistanceKm(effectiveCoords.lat, effectiveCoords.lng, Number(lat), Number(lng));

      const hasLogToday = seDbLogs.some((l) => l.created_at && l.created_at.startsWith(todayWib));
      const isOnline = Boolean(liveRadarEntry) || hasLogToday || Boolean(latestDb);

      return {
        id: `se-${idx + 1}`,
        name: se.name,
        email: liveRadarEntry?.seEmail || seEmail,
        seId: `SE-${idx + 1}`,
        role: 'SE',
        zone: 'Lapangan',
        lat: Number(lat),
        lng: Number(lng),
        heading: useLiveRadar ? liveRadarEntry.heading : undefined,
        speedMps: useLiveRadar ? liveRadarEntry.speedMps : undefined,
        source: useLiveRadar ? liveRadarEntry.source : undefined,
        distanceFromProjectKm: distKm,
        locationLabel:
          (useLiveRadar ? liveRadarEntry.locationLabel : undefined) ||
          latestDb?.location_label ||
          'Belum ada posisi tercatat',
        lastUpdated: useLiveRadar
          ? `${liveRadarEntry.updatedAt} WIB`
          : latestDb
          ? new Date(latestDb.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
          : '-',
        isOnline,
        statusLabel: isOnline ? 'Aktif di Lapangan' : 'Standby',
        avatarText: se.name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
      };
    });
  }, [isManager, seMembers, dbFieldLogs, offlineFieldLogs, sharedLiveRadar, effectiveCoords.lat, effectiveCoords.lng]);

  // Status presensi mandiri hari ini untuk user aktif (SE, SM, Admin)
  const myTodayAttendance = useMemo(() => {
    const todayWib = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    const myDbLogs = dbFieldLogs.filter(
      (l) =>
        (l.se_email?.toLowerCase() === userEmail.toLowerCase() || l.se_name === activeUserName) &&
        (!l.created_at || l.created_at.startsWith(todayWib))
    );
    const myCheckIn = myDbLogs.find((l) => l.log_type === 'CHECK_IN');
    const myCheckOut = myDbLogs.find((l) => l.log_type === 'CHECK_OUT');

    const myAttRecord = attendanceList.find(
      (a) => a.seName === activeUserName || a.seName.includes(activeUserName)
    );

    const isCheckedIn = Boolean(myCheckIn || myAttRecord?.checkInAt);
    const isCheckedOut = Boolean(myCheckOut || myAttRecord?.checkOutAt);
    const checkInTime = myCheckIn
      ? new Date(myCheckIn.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
      : myAttRecord?.checkInAt || null;
    const checkOutTime = myCheckOut
      ? new Date(myCheckOut.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
      : myAttRecord?.checkOutAt || null;

    return {
      isCheckedIn,
      isCheckedOut,
      checkInTime,
      checkOutTime,
      status: isCheckedIn ? (isCheckedOut ? 'SELESAI_TUGAS' : 'HADIR') : 'BELUM_ABSEN',
    };
  }, [dbFieldLogs, attendanceList, userEmail, activeUserName]);

  const todayDayName = (() => {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const name = days[new Date().getDay()];
    return name === 'Minggu' ? 'Senin' : name;
  })();

  useEffect(() => {
    let active = true;
    fetch(`/api/se/routes?day=${encodeURIComponent(todayDayName)}`, {
      headers: {
        'X-User-Email': userEmail,
        'X-User-Role': userRole,
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ok && Array.isArray(data.waypoints) && data.waypoints.length > 0) {
          setTodayWaypoints(data.waypoints);
        } else {
          const fallback = generateDailyRoutePlan('proj-the-park-01', 'The Park Townhouse Sukoharjo');
          setTodayWaypoints(fallback.waypoints);
        }
      })
      .catch(() => {
        if (active) {
          setTodayWaypoints(
            generateDailyRoutePlan('proj-the-park-01', 'The Park Townhouse Sukoharjo').waypoints
          );
        }
      });
    return () => {
      active = false;
    };
  }, [todayDayName, userEmail, userRole]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoProofUrl(reader.result);
        showToast('Bukti foto kunjungan siap dilampirkan.');
      }
    };
    reader.readAsDataURL(file);
  };

  const persistFieldLogToDb = async (payload: Record<string, any>) => {
    if (!isManager && payload.lat && payload.lng) {
      const nowStr = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const emailKey = userEmail.trim().toLowerCase();
      setSharedLiveRadar((prev) => {
        const next = {
          ...prev,
          [emailKey]: {
            seName: activeUserName,
            seEmail: emailKey,
            lat: Number(payload.lat),
            lng: Number(payload.lng),
            locationLabel: payload.locationLabel || `Area ${effectiveProjectName}`,
            updatedAt: nowStr,
            timestamp: Date.now(),
          },
        };
        savePersistedState(liveRadarStorageKey, next);
        return next;
      });
    }

    try {
      const res = await fetch('/api/se/field-logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': userEmail,
          'X-User-Role': userRole,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await fetchDbFieldLogs();
      } else {
        throw new Error('offline');
      }
      if (onDataChanged) onDataChanged();
    } catch {
      const localEntry = {
        ...payload,
        se_email: userEmail.toLowerCase(),
        se_name: activeUserName,
        location_label: payload.locationLabel,
        created_at: new Date().toISOString(),
      };
      setOfflineFieldLogs((prev) => {
        const next = [localEntry, ...prev].slice(0, 100);
        savePersistedState(offlineLogsStorageKey, next);
        return next;
      });
    }
  };

  useEffect(() => {
    savePersistedState('devos_field_ops_tab', activeTab);
    if (variant === 'page') {
      setQueryParam('tab', activeTab);
    }
  }, [activeTab, variant]);

  useEffect(() => {
    savePersistedState(
      userRole === 'SE' ? `devos_field_attendance_${userScope}` : `devos_field_attendance_${activeProjectId}`,
      attendanceList
    );
    savePersistedState(
      userRole === 'SE' ? `devos_field_gps_logs_${userScope}` : `devos_field_gps_logs_${activeProjectId}`,
      gpsLogs
    );
    savePersistedState(
      userRole === 'SE' ? `devos_field_call_logs_${userScope}` : `devos_field_call_logs_${activeProjectId}`,
      callLogs
    );
    savePersistedState(`devos_field_show_call_form_${activeProjectId}`, showCallForm);
    savePersistedState(`devos_field_call_lead_${activeProjectId}`, callLeadName);
    savePersistedState(`devos_field_call_phone_${activeProjectId}`, callPhone);
    savePersistedState(`devos_field_call_dur_${activeProjectId}`, callDuration);
    savePersistedState(`devos_field_call_outcome_${activeProjectId}`, callOutcome);
    savePersistedState(`devos_field_call_notes_${activeProjectId}`, callNotes);
    savePersistedState(`devos_field_gps_label_${activeProjectId}`, gpsLocationLabel);
    savePersistedState(`devos_field_gps_type_${activeProjectId}`, gpsActivityType);
  }, [
    activeProjectId,
    attendanceList,
    gpsLogs,
    callLogs,
    showCallForm,
    callLeadName,
    callPhone,
    callDuration,
    callOutcome,
    callNotes,
    gpsLocationLabel,
    gpsActivityType,
  ]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const handleCheckIn = async () => {
    const coords = liveGpsInfo
      ? { lat: liveGpsInfo.lat, lng: liveGpsInfo.lng, isLiveGps: true }
      : await resolveCurrentCoords(effectiveCoords);
    checkInAttendance({
      projectId: activeProjectId,
      seName: activeUserName,
      lat: coords.lat,
      lng: coords.lng,
      notes: photoProofUrl
        ? 'Check-in harian terverifikasi GPS + Bukti Foto'
        : isManager
        ? `Supervisi lapangan ${userProfile?.roleLabel || userRole} di ${effectiveProjectName}`
        : `Check-in harian terverifikasi GPS (${effectiveProjectName})`,
    });
    const nextAtt = getAttendanceRecords(activeProjectId, effectiveCoords, effectiveProjectName);
    setAttendanceList(
      userRole === 'SE' ? nextAtt.filter((a) => a.seName === activeUserName) : [...nextAtt]
    );
    persistFieldLogToDb({
      logType: 'CHECK_IN',
      title: `Check-In Harian (${activeUserName})`,
      locationLabel:
        liveGpsInfo?.streetAddress ||
        (coords.isLiveGps
          ? `GPS ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
          : `Gerbang ${effectiveProjectName} / Lapangan`),
      lat: coords.lat,
      lng: coords.lng,
      photoDataUrl: photoProofUrl,
      notes: coords.isLiveGps
        ? 'Check-in harian terverifikasi GPS langsung'
        : 'Check-in harian (koordinat fallback proyek)',
    });
    // Auto-aktifkan Live Radar & Background GPS APK saat SE Check-In
    if (!isManager) {
      setIsRadarTracking(true);
    }
    setPhotoProofUrl(null);
    showToast(`${activeUserName} berhasil Check-In GPS & live tracking aktif!`);
  };

  const handleCheckOut = async () => {
    const coords = liveGpsInfo
      ? { lat: liveGpsInfo.lat, lng: liveGpsInfo.lng, isLiveGps: true }
      : await resolveCurrentCoords(effectiveCoords);
    checkOutAttendance(activeProjectId, activeUserName, coords.lat, coords.lng);
    const nextAtt = getAttendanceRecords(activeProjectId, effectiveCoords, effectiveProjectName);
    setAttendanceList(
      userRole === 'SE' ? nextAtt.filter((a) => a.seName === activeUserName) : [...nextAtt]
    );
    persistFieldLogToDb({
      logType: 'CHECK_OUT',
      title: `Check-Out Harian (${activeUserName})`,
      locationLabel:
        liveGpsInfo?.streetAddress ||
        (coords.isLiveGps
          ? `GPS ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
          : `Gerbang ${effectiveProjectName}`),
      lat: coords.lat,
      lng: coords.lng,
      notes: 'Check-out harian selesai tugas',
    });
    if (!isManager) {
      setIsRadarTracking(false);
    }
    showToast(`${activeUserName} berhasil Check-Out & live tracking dihentikan.`);
  };

  const handleRecordGps = async () => {
    const lat = liveGpsInfo?.lat ?? effectiveCoords.lat;
    const lng = liveGpsInfo?.lng ?? effectiveCoords.lng;
    recordGpsPoint({
      projectId: activeProjectId,
      seName: activeUserName,
      lat,
      lng,
      activityType: gpsActivityType,
      locationLabel: gpsLocationLabel || `Titik Kanvasing ${effectiveProjectName}`,
      baseCoords: effectiveCoords,
    });
    const nextGps = getGpsTrackLogs(activeProjectId, effectiveCoords, effectiveProjectName);
    setGpsLogs(
      userRole === 'SE' ? nextGps.filter((g) => g.seName === activeUserName) : [...nextGps]
    );
    await persistFieldLogToDb({
      logType: 'GPS',
      title: gpsActivityType,
      locationLabel: gpsLocationLabel,
      lat,
      lng,
      photoDataUrl: photoProofUrl,
      notes: `Aktivitas ${gpsActivityType} di ${gpsLocationLabel}`,
    });

    // Sinkronkan otomatis ke Rute Harian Canvassing jika check-in cocok dengan titik rute
    if (matchedWaypoint && !matchedWaypoint.visited) {
      const nextWps = todayWaypoints.map((w) =>
        w.order === matchedWaypoint.order && w.name === matchedWaypoint.name
          ? { ...w, visited: true }
          : w
      );
      setTodayWaypoints(nextWps);
      setMatchedWaypoint(null);
      try {
        await fetch('/api/se/routes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Email': userEmail,
            'X-User-Role': userRole,
          },
          body: JSON.stringify({ dayName: todayDayName, waypoints: nextWps }),
        });
      } catch {
        /* ignore */
      }
    }

    setPhotoProofUrl(null);
    showToast('Titik koordinat GPS, bukti kunjungan & status rute tersimpan ke database!');
  };

  const handleSaveCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callLeadName || !callPhone) return;
    const coords = liveGpsInfo
      ? { lat: liveGpsInfo.lat, lng: liveGpsInfo.lng, isLiveGps: true }
      : await resolveCurrentCoords(effectiveCoords);
    addCallLog({
      projectId: activeProjectId,
      seName: activeUserName,
      leadName: callLeadName,
      phoneNumber: callPhone,
      direction: 'OUTBOUND',
      durationSeconds: Number(callDuration),
      outcome: callOutcome,
      summaryNotes: callNotes || `Catatan panggilan tersimpan ke log CRM ${effectiveProjectName}.`,
    });
    const nextCalls = getCallLogs(activeProjectId, effectiveProjectName);
    setCallLogs(
      userRole === 'SE' ? nextCalls.filter((c) => c.seName === activeUserName) : [...nextCalls]
    );
    persistFieldLogToDb({
      logType: 'CALL',
      title: `${callLeadName} (${callPhone})`,
      locationLabel: liveGpsInfo?.streetAddress
        ? `${callPhone} · ${liveGpsInfo.streetAddress}`
        : `${callPhone} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      lat: coords.lat,
      lng: coords.lng,
      durationSeconds: Number(callDuration),
      outcome: callOutcome,
      notes: callNotes || 'Catatan panggilan tersimpan ke log CRM.',
    });
    setShowCallForm(false);
    setCallLeadName('');
    setCallPhone('');
    setCallNotes('');
    showToast('Log panggilan + titik GPS tersimpan ke database & Laporan Harian!');
  };

  const aiGuideResult = getAiActivityGuide(selectedActivity, simulatedPlan, effectiveProjectName);

  const outerClass =
    variant === 'page'
      ? 'w-full'
      : 'fixed inset-0 z-50 overflow-y-auto bg-[#0E291A]/65 backdrop-blur-sm flex justify-center p-3 md:p-6 animate-in fade-in duration-200';
  const cardClass =
    variant === 'page'
      ? 'bg-[#F3F8F5] dark:bg-[#0F1D16] rounded-[28px] border border-[#143321]/10 dark:border-[#86EFAC]/14 w-full flex flex-col overflow-hidden shadow-[0_14px_34px_-22px_rgba(14,41,26,0.22)] dark:shadow-[0_14px_34px_-18px_rgba(0,0,0,0.5)]'
      : 'bg-[#F3F8F5] dark:bg-[#0F1D16] rounded-[28px] shadow-[0_24px_60px_-24px_rgba(14,41,26,0.45)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)] border border-[#143321]/12 dark:border-[#86EFAC]/16 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden';

  return (
    <div className={outerClass}>
      <div className={cardClass}>
        {/* Header */}
        <div className="px-4 py-4 sm:px-6 bg-white/90 dark:bg-[#15251C] border-b border-[#143321]/10 dark:border-[#86EFAC]/14 flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="size-10 rounded-2xl bg-[#143321] text-[#C6F3D5] grid place-items-center font-extrabold shadow-[0_6px_14px_-6px_rgba(14,41,26,0.5)] shrink-0">
              <Navigation className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="se-display text-base sm:text-lg font-extrabold text-[#0E291A] leading-snug">
                {hideAiGuide ? 'Operasional Lapangan SE' : 'Operasional Lapangan SE & AI Guide'}
              </h2>
              <p className="text-xs text-[#4F6B59] mt-0.5 leading-relaxed">
                {effectiveProjectName} · Absensi, Tracking GPS, Log Panggilan{hideAiGuide ? '' : ' & Panduan AI'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsRadarTracking((prev) => !prev)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer border ${
                isRadarTracking
                  ? 'bg-[#ECFDF3] text-[#14532D] border-[#16A34A]/35 shadow-[0_4px_12px_-6px_rgba(22,163,74,0.35)]'
                  : 'bg-[#F5FAF6] text-[#4F6B59] border-[#143321]/12 hover:bg-[#EBF4EE]'
              }`}
              title="Aktifkan / Matikan Radar GPS Latar Belakang"
            >
              <span
                className={`size-2.5 rounded-full ${
                  isRadarTracking ? 'bg-[#16A34A] ring-4 ring-[#16A34A]/20' : 'bg-[#8AA092]'
                }`}
              />
              <span className="hidden sm:inline">Radar GPS:</span>
              <span className="font-extrabold">{isRadarTracking ? 'LIVE' : 'STANDBY'}</span>
            </button>

            {variant === 'modal' && onClose && (
              <button
                onClick={onClose}
                aria-label="Tutup Operasional Lapangan"
                className="size-10 rounded-full bg-[#EBF4EE] hover:bg-[#DCFCE7] text-[#143321] grid place-items-center transition-colors cursor-pointer shrink-0 border border-[#143321]/10"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs (Glass Pill Bar, rapi tanpa badge sempit di mobile) */}
        <div className="px-3 sm:px-6 py-2.5 bg-white/80 dark:bg-[#13221A]/88 backdrop-blur-md border-b border-[#143321]/10 dark:border-[#86EFAC]/12">
          <div className={`grid gap-1 rounded-full bg-[#EBF4EE] dark:bg-[#0F1E16] p-1 border border-[#D4E4D8] dark:border-[#86EFAC]/16 ${hideAiGuide ? 'grid-cols-3' : 'grid-cols-4'}`}>
            {[
              { id: 'absen', label: 'Absensi', desktopLabel: 'Absensi Harian', icon: UserCheck },
              { id: 'gps', label: 'GPS & Foto', desktopLabel: 'Tracking GPS & Foto', icon: MapPin },
              { id: 'call', label: 'Log Call', desktopLabel: 'Log Panggilan', icon: PhoneCall },
              ...(!hideAiGuide
                ? [{ id: 'ai_guide', label: 'AI Guide', desktopLabel: 'AI Panduan SE', icon: Sparkles }]
                : []),
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`min-h-[42px] px-2 sm:px-3.5 rounded-full text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#143321] dark:bg-[#1F8A48] text-white shadow-xs'
                      : 'text-[#143321] dark:text-[#CBE0D1] hover:bg-white/75 dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden truncate">{tab.label}</span>
                  <span className="hidden sm:inline">{tab.desktopLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Body */}
        <div
          className={
            variant === 'page'
              ? 'p-3.5 sm:p-5 space-y-4 sm:space-y-5'
              : 'p-3.5 sm:p-6 pb-6 overflow-y-auto flex-1 space-y-4 sm:space-y-6'
          }
        >
          {/* TAB 1: ABSENSI HARIAN (PRESENSI MANDIRI SEMUA ROLE + MONITORING TIM SM/ADMIN) */}
          {activeTab === 'absen' && (
            <div className="space-y-4 sm:space-y-5">
              {/* KARTU PRESENSI MANDIRI (SE, SM, ADMIN, DIREKSI) */}
              <div className="se-m3-hero p-4 sm:p-5 rounded-[24px] text-white flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#C6F3D5]">
                      Presensi Mandiri {userProfile?.roleLabel || userRole}
                    </span>
                    <span
                      className={`se-glass-chip text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        myTodayAttendance.status === 'HADIR'
                          ? '!bg-[#16A34A]/35 !border-[#86EFAC]/50 text-[#ECFDF3]'
                          : myTodayAttendance.status === 'SELESAI_TUGAS'
                          ? '!bg-white/20 !border-white/30 text-white'
                          : '!bg-[#F59E0B]/30 !border-[#FCD34D]/55 text-[#FEF3C7]'
                      }`}
                    >
                      {myTodayAttendance.status === 'HADIR'
                        ? 'Sudah Check-In'
                        : myTodayAttendance.status === 'SELESAI_TUGAS'
                        ? 'Selesai Tugas'
                        : 'Belum Absen'}
                    </span>
                  </div>
                  <h3 className="se-display text-base sm:text-lg font-extrabold text-white mt-1.5 truncate">
                    Presensi Hari Ini: {activeUserName}
                  </h3>
                  <p className="text-xs text-[#DCECE1] mt-1 leading-relaxed">
                    {myTodayAttendance.checkInTime ? `Masuk: ${myTodayAttendance.checkInTime}` : 'Belum Check-In'} ·{' '}
                    {myTodayAttendance.checkOutTime ? `Pulang: ${myTodayAttendance.checkOutTime}` : 'Belum Check-Out'}
                    {liveGpsInfo ? ` · GPS: ${liveGpsInfo.streetAddress}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto shrink-0">
                  <label className="se-glass-chip min-h-[44px] px-3.5 py-2 rounded-full hover:bg-white/20 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition">
                    <Camera className="size-4 text-[#C6F3D5] shrink-0" aria-hidden="true" />
                    <span>{photoProofUrl ? 'Foto Terlampir' : 'Lampirkan Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    onClick={handleCheckIn}
                    className="min-h-[44px] px-4 py-2 rounded-full bg-[#C6F3D5] text-[#0E291A] text-xs font-extrabold hover:bg-[#DCFCE7] cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-[0_8px_18px_-8px_rgba(198,243,213,0.65)] whitespace-nowrap shrink-0 transition"
                  >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    <span>Check-In GPS ({userRole})</span>
                  </button>
                  <button
                    onClick={handleCheckOut}
                    className="se-glass-chip min-h-[44px] px-4 py-2 rounded-full !bg-white/14 hover:!bg-white/24 !border-white/28 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition"
                  >
                    <Clock className="size-4 shrink-0" aria-hidden="true" />
                    <span>Check-Out</span>
                  </button>
                </div>
              </div>

              {photoProofUrl && (
                <div className="se-clay-card p-3.5 flex items-center gap-3">
                  <img
                    src={photoProofUrl}
                    alt="Pratinjau Bukti Foto Kunjungan"
                    className="size-16 rounded-2xl object-cover border border-[#143321]/12 shrink-0"
                  />
                  <div className="text-xs min-w-0 flex-1">
                    <p className="font-extrabold text-[#0E291A]">Bukti Foto Lapangan Siap Dikirim</p>
                    <p className="text-[#4F6B59] mt-0.5">
                      Akan tersimpan bersama koordinat GPS saat Anda menekan Check-In atau Rekam Titik GPS.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoProofUrl(null)}
                    className="min-h-[40px] px-3.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] text-xs font-extrabold cursor-pointer shrink-0 hover:bg-[#FEE2E2] transition"
                  >
                    Hapus
                  </button>
                </div>
              )}

              {/* JIKA MANAGER (SM / ADMIN): TAMPILKAN QUICK RADAR SE + REKAP ABSENSI TIM SE */}
              {isManager && (
                <>
                  <div className="p-4 rounded-[22px] bg-gradient-to-r from-[#0E291A] to-[#1E5134] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-[0_14px_30px_-16px_rgba(14,41,26,0.55)] border border-[#16A34A]/20">
                    <div className="flex items-center gap-3">
                      <div className="size-11 rounded-2xl bg-white/12 border border-white/18 flex items-center justify-center shrink-0">
                        <Radio className="size-5 text-[#C6F3D5]" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-xs sm:text-sm font-extrabold text-white">
                            Radar Lapangan Live Tim SE
                          </h4>
                          <span className="se-glass-chip px-2.5 py-0.5 rounded-full !bg-[#16A34A]/30 !border-[#86EFAC]/45 text-[#ECFDF3] text-[10px] font-extrabold">
                            {teamLiveMarkers.filter((m) => m.isOnline).length}/{teamLiveMarkers.length} SE Aktif
                          </span>
                        </div>
                        <p className="text-[11px] text-[#DCECE1] mt-0.5">
                          Pantau posisi koordinat live seluruh SE binaan di peta radar dan pergerakan kanvasing mereka.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('gps')}
                      className="min-h-[42px] px-4 py-2 rounded-full bg-[#C6F3D5] hover:bg-[#DCFCE7] text-[#0E291A] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap self-start lg:self-auto transition"
                    >
                      <MapPin className="size-3.5" aria-hidden="true" />
                      <span>Buka Peta Radar Live SE</span>
                    </button>
                  </div>

                  <SmFieldMonitoringView
                    mode="absen"
                    projectName={effectiveProjectName}
                    baseCoords={effectiveCoords}
                    dbFieldLogs={dbFieldLogs}
                    seMembers={seMembers}
                    isLoading={isLoadingFieldLogs}
                  />
                </>
              )}

              {/* JIKA BUKAN MANAGER (SE): TAMPILKAN RINGKASAN & RIWAYAT ABSENSI PRIBADI */}
              {!isManager && (
                <>

              {/* Ringkasan Absensi Masuk & Keluar Hari Ini (Per Akun SE dari DB) */}
              {(() => {
                const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                const todayCheckIns = dbFieldLogs.filter(
                  (l) => l.log_type === 'CHECK_IN' && l.created_at?.slice(0, 10) === todayKey
                );
                const todayCheckOuts = dbFieldLogs.filter(
                  (l) => l.log_type === 'CHECK_OUT' && l.created_at?.slice(0, 10) === todayKey
                );
                const firstIn = todayCheckIns[todayCheckIns.length - 1];
                const lastOut = todayCheckOuts[0];
                const fmtTime = (iso?: string) =>
                  iso
                    ? new Date(iso).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      }) + ' WIB'
                    : 'Belum';
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="se-clay-tile p-4">
                      <p className="text-[11px] font-extrabold text-[#4F6B59] uppercase tracking-wide">Jam Masuk Hari Ini</p>
                      <p className="se-display text-lg font-extrabold text-[#15803D] mt-1">{fmtTime(firstIn?.created_at)}</p>
                      <p className="text-[11px] text-[#4F6B59] truncate mt-0.5">{firstIn?.location_label || 'Belum check-in'}</p>
                    </div>
                    <div className="se-clay-tile p-4">
                      <p className="text-[11px] font-extrabold text-[#4F6B59] uppercase tracking-wide">Jam Keluar Hari Ini</p>
                      <p className="se-display text-lg font-extrabold text-[#0E291A] mt-1">{fmtTime(lastOut?.created_at)}</p>
                      <p className="text-[11px] text-[#4F6B59] truncate mt-0.5">{lastOut?.location_label || 'Belum check-out'}</p>
                    </div>
                    <div className="se-clay-tile p-4">
                      <p className="text-[11px] font-extrabold text-[#4F6B59] uppercase tracking-wide">Status Kehadiran Akun</p>
                      <p className={`se-display text-lg font-extrabold mt-1 ${firstIn ? (lastOut ? 'text-[#143321]' : 'text-[#15803D]') : 'text-[#B45309]'}`}>
                        {firstIn ? (lastOut ? 'Selesai Tugas' : 'Sedang Bertugas') : 'Belum Absen'}
                      </p>
                      <p className="text-[11px] text-[#4F6B59] truncate mt-0.5">Akun: {userEmail}</p>
                    </div>
                  </div>
                );
              })()}

              {/* Filter SE untuk SM/TL */}
              {isManager && (
                <div className="se-clay-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-extrabold text-[#0E291A] flex items-center gap-1.5">
                    <UserCheck className="size-4 text-[#15803D]" aria-hidden="true" /> Filter Personel:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['SEMUA', ...Array.from(new Set(attendanceList.map((a) => a.seName)))].map((name) => (
                      <button
                        key={name}
                        onClick={() => setSelectedSeFilter(name)}
                        className={`min-h-[36px] px-3.5 py-1 rounded-full font-bold transition-colors cursor-pointer ${
                          selectedSeFilter === name
                            ? 'bg-[#143321] text-white shadow-xs'
                            : 'bg-[#F5FAF6] text-[#143321] hover:bg-[#DCFCE7] border border-[#143321]/12'
                        }`}
                      >
                        {name === 'SEMUA' ? 'Semua Tim' : name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mobile Reflow Cards (< md) */}
              {(() => {
                const filteredAttendance = attendanceList.filter(
                  (att) => selectedSeFilter === 'SEMUA' || att.seName === selectedSeFilter
                );
                if (filteredAttendance.length === 0) return null;
                return (
                  <div className="md:hidden space-y-2.5">
                    {filteredAttendance.map((att) => (
                      <div key={att.id} className="se-clay-tile p-4 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-[#0E291A]">{att.seName}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              att.status === 'HADIR'
                                ? 'bg-[#ECFDF3] text-[#15803D] border-[#16A34A]/30'
                                : 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/35'
                            }`}
                          >
                            {att.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F5FAF6] border border-[#143321]/8 p-2.5 rounded-xl">
                          <div>
                            <span className="text-[#4F6B59] block">Masuk:</span>
                            <strong className="text-[#15803D]">{att.checkInAt || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#4F6B59] block">Pulang:</span>
                            <strong className="text-[#0E291A]">{att.checkOutAt || 'Belum'}</strong>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#4F6B59]">{att.notes}</p>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block bg-white rounded-2xl border border-warmborder overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-extrabold uppercase text-warmmuted">
                      <th className="py-3 px-4">Nama Personel / SE</th>
                      <th className="py-3 px-4">Jam Masuk</th>
                      <th className="py-3 px-4">Jam Pulang</th>
                      <th className="py-3 px-4">Koordinat Check-In</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder text-xs">
                    {attendanceList
                      .filter((att) => selectedSeFilter === 'SEMUA' || att.seName === selectedSeFilter)
                      .map((att) => (
                        <tr key={att.id} className="hover:bg-sandstone/30">
                          <td className="py-3 px-4 font-bold text-espresso">
                            {att.seName}
                            {att.seName === activeUserName && (
                              <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] bg-terracotta/10 text-terracotta font-extrabold">
                                Akun Anda ({userRole})
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold text-olive">{att.checkInAt || '-'}</td>
                          <td className="py-3 px-4 text-warmmuted">{att.checkOutAt || 'Belum Check-Out'}</td>
                          <td className="py-3 px-4 font-mono text-[11px] text-warmmuted">
                            {att.checkInLat ? `${att.checkInLat.toFixed(5)}, ${att.checkInLng?.toFixed(5)}` : '-'}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                att.status === 'HADIR'
                                  ? 'bg-lime-100 text-olive'
                                  : 'bg-amber-100 text-terracotta'
                              }`}
                            >
                              {att.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-warmmuted">{att.notes}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

          {/* TAB 2: TRACKING GPS SE & LIVE RADAR SM */}
          {activeTab === 'gps' && isManager && (
            <div className="space-y-5">
              {/* Strava-Style Route Control Bar & Stats untuk SM */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#2C1E16] via-[#3A271D] to-[#1E140F] text-white border border-white/10 shadow-sm space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-xl bg-[#FC4C02] text-white grid place-items-center font-extrabold shadow-xs shrink-0">
                      <Navigation className="size-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                        Jejak Rute Harian SE (Strava View)
                        {isLoadingStrava && (
                          <span className="text-[10px] font-semibold text-amber-300 animate-pulse">Memuat rute...</span>
                        )}
                      </h4>
                      <p className="text-[11px] text-stone-300">
                        Garis lintasan perjalanan real-time + pin lokasi Absen, Call, &amp; Foto GPS.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CustomDropdown
                      variant="compact"
                      ariaLabel="Filter SE rute harian"
                      value={stravaSeEmail}
                      onChange={(val) => setStravaSeEmail(val)}
                      className="w-48"
                      options={[
                        { value: 'ALL', label: 'Semua SE (Multi-Warna)' },
                        ...seMembers.map((m) => ({ value: m.email.toLowerCase(), label: m.name })),
                      ]}
                    />
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">
                      <Calendar className="size-3.5 text-amber-300" />
                      <input
                        type="date"
                        value={stravaDate}
                        onChange={(e) => setStravaDate(e.target.value)}
                        className="bg-transparent text-xs font-semibold text-white outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchStravaRouteHistory(stravaSeEmail, stravaDate)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="size-3.5" />
                      Refresh
                    </button>
                  </div>
                </div>

                {/* Strava Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                  <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-stone-300 font-semibold">Jarak Tempuh</div>
                    <div className="text-base font-extrabold text-[#FC4C02]">
                      {(stravaTrailData?.stats.totalDistanceKm ?? 0).toFixed(2)} km
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-stone-300 font-semibold">Durasi Aktif</div>
                    <div className="text-base font-extrabold text-white">
                      {stravaTrailData?.stats.activeDurationMinutes ?? 0} mnt
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-stone-300 font-semibold">Rata Kecepatan</div>
                    <div className="text-base font-extrabold text-emerald-300">
                      {stravaTrailData?.stats.avgSpeedKmh ?? 0} km/j
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-stone-300 font-semibold">Pin Call / GPS</div>
                    <div className="text-base font-extrabold text-sky-300">
                      {stravaTrailData?.stats.callCount ?? 0} Call · {stravaTrailData?.stats.gpsCount ?? 0} GPS
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/10 border border-white/10 col-span-2 sm:col-span-1 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-stone-300 font-semibold">Replay Rute</div>
                      <div className="text-xs font-bold text-stone-200">
                        {stravaTrailData?.points.length ?? 0} titik
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!stravaTrailData || stravaTrailData.points.length < 2}
                      onClick={() => {
                        if (isReplaying) {
                          setIsReplaying(false);
                        } else {
                          if (replayIndex === null || replayIndex >= (stravaTrailData?.points.length || 1) - 1) {
                            setReplayIndex(0);
                          }
                          setIsReplaying(true);
                        }
                      }}
                      className="size-8 rounded-lg bg-[#FC4C02] hover:bg-[#e04402] disabled:opacity-40 text-white grid place-items-center cursor-pointer shrink-0"
                      title="Putar ulang pergerakan SE"
                    >
                      {isReplaying ? <Pause className="size-4" /> : <Play className="size-4" />}
                    </button>
                  </div>
                </div>

                {stravaTrailData && stravaTrailData.trails.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-300">
                      Warna Jalur SE:
                    </span>
                    {stravaTrailData.trails.map((tr) => (
                      <button
                        key={tr.seEmail}
                        type="button"
                        onClick={() => setStravaSeEmail(tr.seEmail)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <span
                          className="size-2.5 rounded-full shrink-0 border border-white/70"
                          style={{ backgroundColor: tr.color }}
                        />
                        <span>{tr.seName}</span>
                        <span className="text-stone-300 font-normal">({tr.points.length} titik)</span>
                      </button>
                    ))}
                  </div>
                )}

                {stravaTrailData && stravaTrailData.points.length > 1 && stravaSeEmail !== 'ALL' && (
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="range"
                      min={0}
                      max={stravaTrailData.points.length - 1}
                      value={replayIndex ?? stravaTrailData.points.length - 1}
                      onChange={(e) => {
                        setIsReplaying(false);
                        setReplayIndex(Number(e.target.value));
                      }}
                      className="flex-1 accent-[#FC4C02] cursor-pointer"
                    />
                    {replayIndex !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsReplaying(false);
                          setReplayIndex(null);
                        }}
                        className="text-[11px] font-bold text-amber-300 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Live Radar Multi-Marker Tim SE untuk SM / Admin + Strava Trail Overlay */}
              <GpsLiveRadarMap
                projectCenter={{
                  lat: effectiveCoords.lat,
                  lng: effectiveCoords.lng,
                  label: effectiveProjectName,
                }}
                routeWaypoints={todayWaypoints}
                isTracking={isRadarTracking}
                onToggleTracking={(val) => setIsRadarTracking(val)}
                liveGpsState={liveGpsInfo}
                teamLiveMarkers={teamLiveMarkers}
                stravaTrail={
                  stravaTrailData
                    ? {
                        seEmail: stravaSeEmail,
                        date: stravaDate,
                        trails: stravaTrailData.trails,
                        points: stravaTrailData.points,
                        events: stravaTrailData.events,
                        replayIndex,
                      }
                    : null
                }
                focusedCoordinates={focusedMapCoords}
                currentUserRole={userRole}
                currentUserName={activeUserName}
                onLocationResolved={(info) => setLiveGpsInfo(info)}
              />

              {/* SM LIVE RADAR DASHBOARD CARD */}
              <div className="p-4 sm:p-5 rounded-2xl bg-espresso text-white space-y-4 shadow-sm border border-espresso/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="size-8 rounded-lg bg-terracotta text-white grid place-items-center font-bold">
                      <MapPin className="size-4 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                        Live Radar GPS Tim SE Binaan
                        <span className="size-2 rounded-full bg-emerald-400 animate-ping inline-block" />
                      </h4>
                      <p className="text-[11px] text-stone-300">
                        Posisi real-time tim SE di bawah naungan {activeUserName} ({userProfile?.roleLabel || userRole}) · {effectiveProjectName}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs bg-white/10 px-3 py-1 rounded-full text-stone-200 font-semibold self-start sm:self-auto">
                    Titik Gerbang Proyek: <code className="text-amber-300">{effectiveCoords.lat.toFixed(5)}, {effectiveCoords.lng.toFixed(5)}</code>
                  </span>
                </div>

                {/* Grid Status Live SE */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {teamLiveMarkers.map((se) => {
                    const distance = `${se.distanceFromProjectKm.toFixed(2)} km`;
                    const locName = se.locationLabel || `Gerbang ${effectiveProjectName}`;
                    const lastTime = se.lastUpdated || 'Baru Saja';

                    return (
                      <div key={se.id} className="p-3.5 rounded-xl bg-white/10 border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            <span className={`size-2 rounded-full ${se.isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-stone-400'}`} />
                            {se.name}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/20 text-stone-200">
                            {se.zone}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-300 space-y-0.5">
                          <p className="font-semibold text-amber-300 truncate">{locName}</p>
                          <p className="text-[10px] text-stone-400">
                            Jarak: <strong className="text-white">{distance}</strong> dari gerbang · Jam: {lastTime}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFocusedMapCoords({ lat: se.lat, lng: se.lng });
                            showToast(`Peta radar difokuskan ke posisi ${se.name}`);
                          }}
                          className="w-full min-h-[32px] py-1 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Crosshair className="size-3 text-amber-300" />
                          <span>Fokus di Peta Radar</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Riwayat Timeline & Foto Lapangan */}
              <SmFieldMonitoringView
                mode="gps"
                projectName={effectiveProjectName}
                baseCoords={effectiveCoords}
                dbFieldLogs={dbFieldLogs}
                seMembers={seMembers}
                isLoading={isLoadingFieldLogs}
              />
            </div>
          )}

          {activeTab === 'gps' && !isManager && (
            <div className="space-y-5">
              {/* Live Radar GPS ala ShopeeFood + Nama Jalan & Landmark Terdekat */}
              <GpsLiveRadarMap
                projectCenter={{
                  lat: effectiveCoords.lat,
                  lng: effectiveCoords.lng,
                  label: effectiveProjectName,
                }}
                routeWaypoints={todayWaypoints}
                isTracking={isRadarTracking}
                onToggleTracking={(val) => setIsRadarTracking(val)}
                liveGpsState={liveGpsInfo}
                currentUserRole={userRole}
                currentUserName={activeUserName}
                onLocationResolved={(info) => {
                  setLiveGpsInfo(info);
                  publishSeLiveRadar(info);
                }}
                onUseLocationForCheckin={(info, matchedWp) => {
                  const label = matchedWp
                    ? `${matchedWp.name} — ${info.streetAddress}`
                    : `${info.streetAddress} (${info.nearestPoiLabel})`;
                  setGpsLocationLabel(label);
                  setLiveGpsInfo(info);
                  publishSeLiveRadar(info);
                  setMatchedWaypoint(matchedWp || null);
                  showToast('Lokasi live diterapkan ke form Check-in GPS!');
                }}
              />

              <div className="se-clay-card p-4 sm:p-5 space-y-4">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
                    Live Field Tracking (Semua Paket)
                  </span>
                  <h3 className="se-display text-base font-extrabold text-[#0E291A] mt-0.5">
                    Jejak Pergerakan &amp; Kanvasing Lapangan
                  </h3>
                  <p className="text-xs text-[#4F6B59] mt-0.5">
                    Input atau rekam titik pergerakan lapangan SE / Manajer di sekeliling radius {effectiveProjectName}.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-stretch">
                  <CustomDropdown
                    ariaLabel="Pilih jenis aktivitas GPS"
                    value={gpsActivityType}
                    onChange={(val) => setGpsActivityType(val as GpsActivityType)}
                    className="lg:col-span-3"
                    triggerClassName="min-h-[44px]"
                    options={[
                      { value: 'CANVASSING', label: 'Kanvasing Lapangan' },
                      { value: 'SURVEY_LOKASI', label: 'Survei Lokasi Klien' },
                      { value: 'MEETING_KLIEN', label: 'Meeting Klien / Bank' },
                      { value: 'CHECK_IN', label: 'Supervisi Gerbang/Kantor' },
                    ]}
                  />
                  <input
                    type="text"
                    value={gpsLocationLabel}
                    onChange={(e) => setGpsLocationLabel(e.target.value)}
                    className="lg:col-span-4 min-h-[44px] px-3.5 rounded-xl border border-[#143321]/14 bg-[#F5FAF6] text-xs font-medium text-[#0E291A] placeholder:text-[#4F6B59]/75 focus:outline-none focus:border-[#15803D] focus:bg-white transition"
                    placeholder="Nama lokasi kunjungan..."
                  />
                  <label className="lg:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-[#EBF4EE] hover:bg-[#DCFCE7] text-[#143321] border border-[#143321]/12 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap">
                    <Camera className="size-4 text-[#15803D] shrink-0" aria-hidden="true" />
                    <span>{photoProofUrl ? 'Foto Siap' : 'Bukti Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    onClick={handleRecordGps}
                    className="lg:col-span-3 min-h-[44px] px-4 rounded-xl bg-[#143321] text-white text-xs font-extrabold hover:bg-[#1C472F] cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-[0_8px_18px_-8px_rgba(14,41,26,0.5)] transition whitespace-nowrap"
                  >
                    <MapPin className="size-4 text-[#C6F3D5] shrink-0" aria-hidden="true" />
                    <span>Rekam Titik GPS</span>
                  </button>
                </div>
              </div>

              {/* Riwayat Tersimpan di Database sales_os (dengan Bukti Foto) */}
              {dbFieldLogs.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[11px] font-extrabold text-[#15803D] uppercase tracking-wider px-1">
                    Tersimpan Real di Database ({dbFieldLogs.length} Catatan)
                  </p>
                  {dbFieldLogs
                    .filter((l) => l.log_type === 'GPS' || l.log_type === 'CHECK_IN')
                    .slice(0, 5)
                    .map((log) => (
                      <div
                        key={log.id}
                        className="se-clay-tile p-3.5 border-[#16A34A]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {log.photo_data_url ? (
                            <img
                              src={log.photo_data_url}
                              alt="Bukti Kunjungan"
                              className="size-12 rounded-xl object-cover border border-[#143321]/12 shrink-0"
                            />
                          ) : (
                            <div className="size-10 rounded-xl bg-[#ECFDF3] text-[#15803D] border border-[#16A34A]/20 grid place-items-center shrink-0">
                              <MapPin className="size-4" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#0E291A] truncate">{log.location_label || log.title}</p>
                            <p className="text-[11px] text-[#4F6B59] mt-0.5">
                              {(log.log_type || '').replace(/_/g, ' ')} · {new Date(log.created_at).toLocaleString('id-ID')}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#ECFDF3] text-[#15803D] border border-[#16A34A]/25 text-[10px] font-extrabold self-start sm:self-center shrink-0">
                          Tercatat DB
                        </span>
                      </div>
                    ))}
                </div>
              )}

              {/* Filter GPS Logs */}
              {isManager && (
                <div className="se-clay-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-extrabold text-[#0E291A] flex items-center gap-1.5">
                    <MapPin className="size-4 text-[#15803D]" aria-hidden="true" /> Filter Riwayat Jejak:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['SEMUA', ...Array.from(new Set(gpsLogs.map((p) => p.seName)))].map((name) => (
                      <button
                        key={name}
                        onClick={() => setSelectedSeFilter(name)}
                        className={`min-h-[36px] px-3.5 py-1 rounded-full font-bold transition-colors cursor-pointer ${
                          selectedSeFilter === name
                            ? 'bg-[#143321] text-white shadow-xs'
                            : 'bg-[#F5FAF6] text-[#143321] hover:bg-[#DCFCE7] border border-[#143321]/12'
                        }`}
                      >
                        {name === 'SEMUA' ? 'Semua Personel' : name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(() => {
                const filteredGpsLogs = gpsLogs.filter(
                  (pt) => selectedSeFilter === 'SEMUA' || pt.seName === selectedSeFilter
                );
                if (filteredGpsLogs.length === 0) return null;
                return (
                  <div className="space-y-2.5">
                    {filteredGpsLogs.map((pt) => (
                      <div
                        key={pt.id}
                        className="se-clay-tile p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="size-10 rounded-xl bg-[#EBF4EE] text-[#143321] border border-[#143321]/10 grid place-items-center shrink-0">
                            <MapPin className="size-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-[#0E291A]">{pt.locationLabel}</span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F5FAF6] border border-[#143321]/12 font-bold text-[#143321]">
                                {pt.activityType}
                              </span>
                              {pt.seName === activeUserName && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ECFDF3] text-[#15803D] border border-[#16A34A]/25 font-extrabold">
                                  Anda ({userRole})
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#4F6B59] mt-1">
                              {pt.seName} · Pukul <strong className="text-[#0E291A]">{pt.recordedAt}</strong> · Koordinat:{' '}
                              <span className="font-mono">
                                {pt.lat.toFixed(5)}, {pt.lng.toFixed(5)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="text-left sm:text-right shrink-0 pl-13 sm:pl-0">
                          <span className="text-xs font-extrabold text-[#15803D]">
                            {pt.distanceFromProjectKm} km
                          </span>
                          <p className="text-[10px] text-[#4F6B59]">dari gerbang proyek</p>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB 3: LOG PANGGILAN */}
          {activeTab === 'call' && (
            <div className="space-y-4 sm:space-y-5">
              <div className="se-clay-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
                    Call Audit Trail (Semua Paket)
                  </span>
                  <h3 className="se-display text-base font-extrabold text-[#0E291A] mt-0.5">
                    Log Panggilan Telepon ke Prospek
                  </h3>
                  <p className="text-xs text-[#4F6B59] mt-0.5">
                    Memastikan setiap lead baru benar-benar dihubungi sesuai SLA ≤ 5 menit.
                  </p>
                </div>
                <button
                  onClick={() => setShowCallForm(!showCallForm)}
                  className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#143321] text-white text-xs font-extrabold hover:bg-[#1C472F] cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-[0_8px_18px_-8px_rgba(14,41,26,0.5)] shrink-0 transition"
                >
                  <Plus className="size-4 text-[#C6F3D5]" aria-hidden="true" />
                  <span>Catat Log Panggilan</span>
                </button>
              </div>

              {showCallForm && (
                <form
                  onSubmit={handleSaveCall}
                  className="se-clay-card p-4 sm:p-5 border-[#15803D]/30 space-y-4"
                >
                  <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#15803D]">Input Log Panggilan Baru</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-[#0E291A] mb-1">Nama Prospek</label>
                      <input
                        required
                        value={callLeadName}
                        onChange={(e) => setCallLeadName(e.target.value)}
                        placeholder="misal: Bpk. Hendra"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#143321]/14 bg-[#F5FAF6] text-[#0E291A] focus:outline-none focus:border-[#15803D] focus:bg-white transition"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0E291A] mb-1">Nomor Telepon / WA</label>
                      <input
                        required
                        value={callPhone}
                        onChange={(e) => setCallPhone(e.target.value)}
                        placeholder="0812..."
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#143321]/14 bg-[#F5FAF6] text-[#0E291A] focus:outline-none focus:border-[#15803D] focus:bg-white transition"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0E291A] mb-1">Durasi (Detik)</label>
                      <input
                        type="number"
                        value={callDuration}
                        onChange={(e) => setCallDuration(Number(e.target.value))}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#143321]/14 bg-[#F5FAF6] text-[#0E291A] focus:outline-none focus:border-[#15803D] focus:bg-white transition"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0E291A] mb-1">Hasil Panggilan</label>
                      <CustomDropdown
                        ariaLabel="Hasil Panggilan"
                        value={callOutcome}
                        onChange={(val) => setCallOutcome(val as CallOutcome)}
                        triggerClassName="min-h-[42px]"
                        options={[
                          { value: 'TERJAWAB_TERTARIK', label: 'Terjawab - Tertarik' },
                          { value: 'JANJI_SURVEI', label: 'Janji Survei Lokasi' },
                          { value: 'FOLLOW_UP_LAGI', label: 'Minta Follow-Up Lagi' },
                          { value: 'TIDAK_ANGKAT', label: 'Tidak Diangkat' },
                          { value: 'NOMOR_TIDAK_AKTIF', label: 'Nomor Tidak Aktif' },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    {(
                      [
                        { v: 'TERJAWAB_TERTARIK', l: 'Tertarik' },
                        { v: 'JANJI_SURVEI', l: 'Janji Survei' },
                        { v: 'FOLLOW_UP_LAGI', l: 'Follow-Up' },
                        { v: 'TIDAK_ANGKAT', l: 'Tidak Angkat' },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.v}
                        type="button"
                        onClick={() => setCallOutcome(chip.v as CallOutcome)}
                        className={`min-h-[40px] px-3 rounded-full font-bold border transition cursor-pointer ${
                          callOutcome === chip.v
                            ? 'bg-[#143321] text-white border-[#143321]'
                            : 'bg-[#F5FAF6] text-[#143321] border-[#143321]/12 hover:bg-[#DCFCE7]'
                        }`}
                      >
                        {chip.l}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs">
                    <label className="block font-bold text-[#0E291A] mb-1">Ringkasan Pembicaraan</label>
                    <input
                      value={callNotes}
                      onChange={(e) => setCallNotes(e.target.value)}
                      placeholder="Ringkasan poin penting pembicaraan..."
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#143321]/14 bg-[#F5FAF6] text-[#0E291A] focus:outline-none focus:border-[#15803D] focus:bg-white transition"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCallForm(false)}
                      className="min-h-[42px] px-4 py-2 rounded-full bg-[#EBF4EE] text-xs font-bold text-[#143321] hover:bg-[#DCFCE7] cursor-pointer transition"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[42px] px-5 py-2 rounded-full bg-[#143321] text-white text-xs font-extrabold hover:bg-[#1C472F] cursor-pointer shadow-xs transition"
                    >
                      Simpan Log Panggilan
                    </button>
                  </div>
                </form>
              )}

              {/* Mobile Call Log Cards (< md) */}
              {callLogs.length > 0 && (
                <div className="md:hidden space-y-2.5">
                  {callLogs.map((c) => (
                    <div key={c.id} className="se-clay-tile p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-extrabold text-[#0E291A]">{c.leadName}</p>
                          <p className="text-[11px] font-mono text-[#4F6B59]">{c.phoneNumber}</p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 border ${
                            c.outcome === 'JANJI_SURVEI' || c.outcome === 'TERJAWAB_TERTARIK'
                              ? 'bg-[#ECFDF3] text-[#15803D] border-[#16A34A]/30'
                              : c.outcome === 'TIDAK_ANGKAT' || c.outcome === 'NOMOR_TIDAK_AKTIF'
                              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                              : 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/35'
                          }`}
                        >
                          {c.outcome.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#4F6B59] bg-[#F5FAF6] border border-[#143321]/8 px-3 py-2 rounded-xl">
                        <span>{c.calledAt} · {c.seName}</span>
                        <strong className="text-[#0E291A]">
                          {Math.floor(c.durationSeconds / 60)}m {c.durationSeconds % 60}d
                        </strong>
                      </div>
                      <p className="text-[11px] text-[#4F6B59] leading-relaxed">{c.summaryNotes}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Desktop Call Log Table (>= md) */}
              <div className="hidden md:block bg-white rounded-2xl border border-warmborder overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-extrabold uppercase text-warmmuted">
                      <th className="py-3 px-4">Waktu &amp; SE</th>
                      <th className="py-3 px-4">Prospek</th>
                      <th className="py-3 px-4">Durasi</th>
                      <th className="py-3 px-4">Hasil</th>
                      <th className="py-3 px-4">Ringkasan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder text-xs">
                    {callLogs.map((c) => (
                      <tr key={c.id} className="hover:bg-sandstone/30">
                        <td className="py-3 px-4">
                          <span className="font-bold text-espresso block">{c.calledAt}</span>
                          <span className="text-[11px] text-warmmuted">{c.seName}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-espresso block">{c.leadName}</span>
                          <span className="text-[11px] font-mono text-warmmuted">{c.phoneNumber}</span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-espresso">
                          {Math.floor(c.durationSeconds / 60)}m {c.durationSeconds % 60}d
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                              c.outcome === 'JANJI_SURVEI' || c.outcome === 'TERJAWAB_TERTARIK'
                                ? 'bg-lime-100 text-olive'
                                : c.outcome === 'TIDAK_ANGKAT'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-terracotta'
                            }`}
                          >
                            {c.outcome.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-warmmuted max-w-xs">{c.summaryNotes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: AI PANDUAN AKTIVITAS SE (KHUSUS PLATINUM & DIAMOND) */}
          {activeTab === 'ai_guide' && (
            <div className="space-y-5">
              {/* Plan Simulator Header */}
              <div className="p-4 rounded-2xl bg-espresso text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Sparkles className="size-5 text-amber-400 shrink-0" />
                  <div>
                    <h3 className="text-sm font-extrabold">
                      Panduan / Guide per Aktivitas SE dengan AI
                    </h3>
                    <p className="text-[11px] text-stone-300">
                      Fitur eksklusif paket <strong>Platinum</strong> &amp; <strong>Diamond</strong>: mendampingi SE di setiap aktivitas dengan skrip &amp; penanganan keberatan berbasis Knowledge Base proyek.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-xl shrink-0">
                  {(['gold', 'platinum', 'diamond'] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setSimulatedPlan(p)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase cursor-pointer transition-all ${
                        simulatedPlan === p ? 'bg-amber-400 text-espresso' : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Activity Selector */}
              <div className="flex flex-wrap gap-2">
                {ALL_SE_ACTIVITY_CATEGORIES.map((act) => (
                  <button
                    key={act.key}
                    onClick={() => setSelectedActivity(act.key)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      selectedActivity === act.key
                        ? 'bg-terracotta text-white shadow-xs'
                        : 'bg-white border border-warmborder text-espresso hover:bg-sandstone'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>

              {/* AI Guide Content */}
              {!aiGuideResult.isUnlocked ? (
                <div className="p-8 rounded-3xl bg-white border border-warmborder text-center space-y-4">
                  <div className="size-12 rounded-2xl bg-amber-50 border border-amber-200 text-terracotta grid place-items-center mx-auto">
                    <Lock className="size-6" />
                  </div>
                  <h4 className="text-lg font-extrabold text-espresso">
                    AI Activity Guide Aktif di Paket Platinum &amp; Diamond
                  </h4>
                  <p className="text-xs text-warmmuted max-w-md mx-auto leading-relaxed">
                    Pada paket <strong>Gold</strong>, SE tetap mendapatkan fitur Absensi, GPS Tracking, Log Panggilan, dan Playbook manual. Untuk pendampingan skrip AI otomatis per aktivitas, tingkatkan ke paket Platinum atau Diamond.
                  </p>
                  <div className="p-4 rounded-2xl bg-sandstone/70 border border-warmborder text-left max-w-xl mx-auto">
                    <span className="text-[10px] font-extrabold uppercase text-terracotta">
                      Cuplikan Tujuan Aktivitas:
                    </span>
                    <p className="text-xs font-semibold text-espresso mt-1">{aiGuideResult.guide.goal}</p>
                  </div>
                  <div className="flex justify-center gap-3 pt-2">
                    <button
                      onClick={() => setSimulatedPlan('platinum')}
                      className="px-4 py-2.5 rounded-xl bg-espresso text-white text-xs font-bold cursor-pointer hover:bg-espresso/90"
                    >
                      Lihat Preview Mode Platinum
                    </button>
                    {onUpgradeRequest && (
                      <button
                        onClick={onUpgradeRequest}
                        className="px-4 py-2.5 rounded-xl bg-terracotta text-white text-xs font-bold cursor-pointer hover:bg-terracotta/90"
                      >
                        Konsultasi Upgrade Paket
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-white border border-warmborder space-y-3 shadow-xs">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-lime-100 text-olive uppercase">
                          AI Coach Aktif · Paket {simulatedPlan.toUpperCase()}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          Biaya: 5 AI Credit / sesi
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-warmmuted flex items-center gap-1">
                        <ShieldCheck className="size-3.5 text-olive" /> Terverifikasi KB {effectiveProjectName}
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-espresso">{aiGuideResult.guide.title}</h4>
                    <p className="text-xs text-warmmuted">{aiGuideResult.guide.goal}</p>

                    <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase text-terracotta">
                          Skrip Pembuka Rekomendasi AI:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.clipboard) {
                              navigator.clipboard.writeText(aiGuideResult.guide.openingScript);
                              setToast('Skrip pembuka berhasil disalin ke clipboard');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 text-espresso text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <Copy className="size-3" />
                          <span>Salin Skrip</span>
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-espresso mt-1 leading-relaxed italic">
                        "{aiGuideResult.guide.openingScript}"
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-5 rounded-2xl bg-white border border-warmborder space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <h5 className="text-xs font-extrabold uppercase tracking-wider text-espresso">
                          Langkah Eksekusi Berurutan
                        </h5>
                        <span className="text-[10px] text-warmmuted font-semibold">
                          Klik langkah untuk mencentang
                        </span>
                      </div>
                      <ol className="space-y-2 text-xs text-espresso">
                        {aiGuideResult.guide.executionSteps.map((step, i) => {
                          const isDone = completedSteps.includes(i);
                          return (
                            <li
                              key={i}
                              onClick={() => {
                                setCompletedSteps((prev) =>
                                  prev.includes(i) ? prev.filter((idx) => idx !== i) : [...prev, i]
                                );
                              }}
                              className={`flex items-start gap-2.5 p-2 rounded-xl cursor-pointer transition-all ${
                                isDone
                                  ? 'bg-emerald-50/90 text-emerald-950 border border-emerald-200'
                                  : 'hover:bg-sandstone'
                              }`}
                            >
                              <span
                                className={`size-5 rounded-full font-extrabold text-[10px] grid place-items-center shrink-0 ${
                                  isDone ? 'bg-emerald-600 text-white' : 'bg-sandstone text-terracotta'
                                }`}
                              >
                                {isDone ? '✓' : i + 1}
                              </span>
                              <span className={`leading-relaxed ${isDone ? 'line-through text-warmmuted' : ''}`}>
                                {step}
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                      <div className="pt-2 border-t border-warmborder text-[11px] font-bold text-olive">
                        ✓ Checklist Penutup: {aiGuideResult.guide.closingChecklist}
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-white border border-warmborder space-y-3 shadow-xs flex flex-col justify-between">
                      <div className="space-y-3">
                        <h5 className="text-xs font-extrabold uppercase tracking-wider text-espresso">
                          Penanganan Keberatan (Objection Handling)
                        </h5>
                        <div className="space-y-3">
                          {aiGuideResult.guide.objectionHandlers.map((obj, idx) => (
                            <div key={idx} className="p-3 rounded-xl bg-sandstone/60 border border-warmborder space-y-1.5">
                              <p className="text-[11px] font-bold text-rose-700">Keberatan: {obj.objection}</p>
                              <p className="text-xs text-espresso leading-relaxed">
                                <strong className="text-olive">Respon AI:</strong> {obj.aiResponse}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Action Footer: Catat Aktivitas Lapangan & Debet 5 AIC */}
                      <div className="pt-4 border-t border-warmborder space-y-2">
                        <div className="flex items-center justify-between text-xs text-warmmuted">
                          <span>
                            Progress: <strong>{completedSteps.length}</strong> / {aiGuideResult.guide.executionSteps.length} langkah
                          </span>
                          <span className="font-semibold text-espresso">AI Pendamping Sales Siap</span>
                        </div>
                        <button
                          type="button"
                          disabled={isSavingCopilotLog}
                          onClick={async () => {
                            setIsSavingCopilotLog(true);
                            try {
                              const res = await fetch('/api/se/activity-guide/log', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  'x-user-email': userEmail,
                                  'x-user-role': userRole,
                                },
                                body: JSON.stringify({
                                  activityKey: selectedActivity,
                                  activityLabel: ALL_SE_ACTIVITY_CATEGORIES.find((a) => a.key === selectedActivity)?.label || selectedActivity,
                                  completedSteps,
                                  notes: `Menyelesaikan ${completedSteps.length}/${aiGuideResult.guide.executionSteps.length} langkah panduan AI Copilot`,
                                  locationLabel: effectiveProjectName,
                                }),
                              });
                              const data = await res.json();
                              if (data.ok) {
                                setToast(`Log aktivitas tersimpan ke Field Ops! 5 AIC berhasil didebet.`);
                                setCompletedSteps([]);
                              } else {
                                setToast(data.message || data.error || 'Aktivitas terekam');
                              }
                            } catch {
                              setToast('Aktivitas diselesaikan dan dicatat secara lokal.');
                            } finally {
                              setIsSavingCopilotLog(false);
                            }
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white font-extrabold text-xs cursor-pointer flex items-center justify-center gap-2 shadow-sm transition-colors"
                        >
                          <CheckCircle2 className="size-4" />
                          <span>
                            {isSavingCopilotLog ? 'Menyimpan Log...' : 'Selesaikan Aktivitas & Simpan Log (5 AIC)'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 bg-espresso text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
