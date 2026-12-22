import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  AlertCircle,
  Check,
} from 'lucide-react';
import osmPoisData from '../../data/osm_poi.json';
import {
  PROJECT_BASE_COORDS,
  calculateDistanceKm,
} from '../../lib/field-ops/field-ops-store';
import { escapeHtml } from '../../lib/security/html-escape';
import type { DailyRouteWaypoint } from '../../lib/playbook/types';

interface OsmPoiItem {
  name: string;
  categoryLabel?: string;
  category?: string;
  lat: number;
  lng: number;
}

export interface LiveGpsState {
  lat: number;
  lng: number;
  accuracy: number;
  streetAddress: string;
  areaSummary: string;
  nearestPoiLabel: string;
  distanceToProjectKm: number;
  updatedAt: string;
}

export interface RadarWaypoint extends DailyRouteWaypoint {
  visited?: boolean;
}

export interface TeamMemberLiveMarker {
  id: string;
  name: string;
  email: string;
  seId: string;
  role: string;
  zone: string;
  lat: number;
  lng: number;
  heading?: number;
  speedMps?: number;
  source?: string;
  distanceFromProjectKm: number;
  locationLabel: string;
  lastUpdated: string;
  isOnline: boolean;
  statusLabel: string;
  avatarText?: string;
  photoUrl?: string | null;
}

export interface StravaTrailPoint {
  lat: number;
  lng: number;
  recorded_at: string;
  speed_mps?: number | null;
  heading?: number | null;
  source?: string;
}

export interface StravaTrailEvent {
  id: string;
  log_type: string;
  title: string;
  location_label: string;
  lat: number | null;
  lng: number | null;
  outcome?: string | null;
  duration_seconds?: number | null;
  notes?: string;
  created_at: string;
  photo_data_url?: string | null;
}

export interface StravaTrailGroup {
  seEmail: string;
  seName: string;
  color: string;
  points: StravaTrailPoint[];
  events: StravaTrailEvent[];
}

export interface StravaTrailData {
  seName?: string;
  seEmail?: string;
  date?: string;
  trails?: StravaTrailGroup[];
  points: StravaTrailPoint[];
  events: StravaTrailEvent[];
  replayIndex?: number | null;
}

interface GpsLiveRadarMapProps {
  routeWaypoints?: RadarWaypoint[];
  onLocationResolved?: (info: LiveGpsState) => void;
  onUseLocationForCheckin?: (info: LiveGpsState, matchedWaypoint?: RadarWaypoint) => void;
  isTracking?: boolean;
  onToggleTracking?: (active: boolean) => void;
  liveGpsState?: LiveGpsState | null;
  teamLiveMarkers?: TeamMemberLiveMarker[];
  stravaTrail?: StravaTrailData | null;
  focusedCoordinates?: { lat: number; lng: number } | null;
  projectCenter?: { lat: number; lng: number; label: string };
  currentUserRole?: string;
  currentUserName?: string;
}

function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

export const GpsLiveRadarMap: React.FC<GpsLiveRadarMapProps> = ({
  routeWaypoints = [],
  onLocationResolved,
  onUseLocationForCheckin,
  isTracking: isTrackingProp,
  onToggleTracking,
  liveGpsState,
  teamLiveMarkers = [],
  stravaTrail = null,
  focusedCoordinates,
  projectCenter,
  currentUserRole = 'SE',
  currentUserName,
}) => {
  const effectiveProjectCenter = useMemo(
    () => ({
      lat: Number.isFinite(projectCenter?.lat) ? Number(projectCenter!.lat) : PROJECT_BASE_COORDS.lat,
      lng: Number.isFinite(projectCenter?.lng) ? Number(projectCenter!.lng) : PROJECT_BASE_COORDS.lng,
      label: projectCenter?.label || PROJECT_BASE_COORDS.label,
    }),
    [projectCenter?.lat, projectCenter?.lng, projectCenter?.label]
  );
  const projectMarkerRef = useRef<L.Marker | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const seMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const stravaLayerRef = useRef<L.LayerGroup | null>(null);
  const teamLayerRef = useRef<L.LayerGroup | null>(null);
  const teamMarkerObjectsRef = useRef<Map<string, { marker: L.Marker; animFrame?: number }>>(new Map());
  const lastGeocodeCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  const [internalIsTracking, setInternalIsTracking] = useState(false);
  const isTracking = isTrackingProp !== undefined ? isTrackingProp : internalIsTracking;

  const [isLocatingOnce, setIsLocatingOnce] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [liveGps, setLiveGps] = useState<LiveGpsState | null>(liveGpsState || null);
  const [followMe, setFollowMe] = useState(true);

  const pois = useMemo(
    () =>
      (osmPoisData as OsmPoiItem[]).filter(
        (p) =>
          p.lat &&
          p.lng &&
          p.name &&
          calculateDistanceKm(effectiveProjectCenter.lat, effectiveProjectCenter.lng, p.lat, p.lng) <= 25
      ),
    [effectiveProjectCenter.lat, effectiveProjectCenter.lng]
  );

  // Hitung 3 POI terdekat & titik rute terdekat dari koordinat saat ini
  const nearbyContext = useMemo(() => {
    const refLat = liveGps?.lat ?? effectiveProjectCenter.lat;
    const refLng = liveGps?.lng ?? effectiveProjectCenter.lng;

    const nearestPois = pois
      .map((p) => ({
        ...p,
        distKm: calculateDistanceKm(refLat, refLng, p.lat, p.lng),
      }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);

    const nearestWaypoints = routeWaypoints
      .map((wp) => ({
        wp,
        distKm: calculateDistanceKm(refLat, refLng, wp.coordinates.lat, wp.coordinates.lng),
      }))
      .sort((a, b) => a.distKm - b.distKm);

    const distToProjectKm = calculateDistanceKm(
      refLat,
      refLng,
      effectiveProjectCenter.lat,
      effectiveProjectCenter.lng
    );

    return {
      nearestPois,
      nearestWaypoints,
      matchedWaypoint:
        nearestWaypoints[0] && nearestWaypoints[0].distKm <= 0.25 ? nearestWaypoints[0].wp : undefined,
      distToProjectKm,
    };
  }, [liveGps?.lat, liveGps?.lng, pois, routeWaypoints, effectiveProjectCenter.lat, effectiveProjectCenter.lng]);

  // Inisialisasi Peta Leaflet
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [effectiveProjectCenter.lat, effectiveProjectCenter.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    // Pin Proyek Utama (Botanical Forest auto-width pill, tanpa terpotong)
    const safeLabel = escapeHtml(effectiveProjectCenter.label);
    const projectIcon = L.divIcon({
      className: 'custom-project-pin',
      html: `<div style="transform:translate(-50%,-100%);display:inline-flex;align-items:center;gap:5px;background:#143321;color:#C6F3D5;border:2px solid #FFFFFF;border-radius:9999px;padding:4px 10px;font-family:'Plus Jakarta Sans',sans-serif;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 6px 18px rgba(14,41,26,0.34);"><span style="width:6px;height:6px;border-radius:9999px;background:#86EFAC;display:inline-block;"></span>${safeLabel}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    projectMarkerRef.current = L.marker([effectiveProjectCenter.lat, effectiveProjectCenter.lng], { icon: projectIcon })
      .addTo(map)
      .bindPopup(`<b>${safeLabel}</b><br/>Titik Pusat Proyek`);

    routeLayerRef.current = L.layerGroup().addTo(map);
    stravaLayerRef.current = L.layerGroup().addTo(map);
    teamLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      for (const obj of teamMarkerObjectsRef.current.values()) {
        if (obj.animFrame) cancelAnimationFrame(obj.animFrame);
      }
      teamMarkerObjectsRef.current.clear();
      map.remove();
      mapRef.current = null;
      projectMarkerRef.current = null;
      seMarkerRef.current = null;
      accuracyCircleRef.current = null;
      routeLayerRef.current = null;
      stravaLayerRef.current = null;
      teamLayerRef.current = null;
    };
  }, []);

  // Sinkronkan pusat peta & pin proyek saat proyek aktif berganti
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const safeLabel = escapeHtml(effectiveProjectCenter.label);
    const icon = L.divIcon({
      className: 'custom-project-pin',
      html: `<div style="transform:translate(-50%,-100%);display:inline-flex;align-items:center;gap:5px;background:#143321;color:#C6F3D5;border:2px solid #FFFFFF;border-radius:9999px;padding:4px 10px;font-family:'Plus Jakarta Sans',sans-serif;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 6px 18px rgba(14,41,26,0.34);"><span style="width:6px;height:6px;border-radius:9999px;background:#86EFAC;display:inline-block;"></span>${safeLabel}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    if (projectMarkerRef.current) {
      projectMarkerRef.current
        .setLatLng([effectiveProjectCenter.lat, effectiveProjectCenter.lng])
        .setIcon(icon)
        .setPopupContent(`<b>${safeLabel}</b><br/>Titik Pusat Proyek`);
    }
    if (!liveGps && !focusedCoordinates) {
      map.setView([effectiveProjectCenter.lat, effectiveProjectCenter.lng], 14);
    }
  }, [effectiveProjectCenter.lat, effectiveProjectCenter.lng, effectiveProjectCenter.label]);

  // Update live marker ketika liveGpsState dari parent berubah
  useEffect(() => {
    if (liveGpsState) {
      setLiveGps(liveGpsState);
      updateRadarMarker(liveGpsState.lat, liveGpsState.lng, liveGpsState.accuracy);
    }
  }, [liveGpsState]);

  // Efek fokus peta ke titik koordinat tertentu saat tombol "Fokus di Peta" ditekan
  useEffect(() => {
    if (!focusedCoordinates || !mapRef.current) return;
    mapRef.current.setView([focusedCoordinates.lat, focusedCoordinates.lng], 16, { animate: true });
  }, [focusedCoordinates]);

  // Render & animasi halus multi-marker live SE untuk Manager (ala ShopeeFood)
  useEffect(() => {
    const layer = teamLayerRef.current;
    if (!layer) return;

    const activeKeys = new Set<string>();

    for (const member of teamLiveMarkers || []) {
      const key = (member.email || member.id).toLowerCase();
      activeKeys.add(key);

      const isOnline = member.isOnline;
      const dotColor = isOnline ? '#16A34A' : '#64748B';
      const haloColor = isOnline ? 'rgba(22,163,74,0.32)' : 'transparent';
      const initials =
        member.avatarText ||
        member.name
          .split(' ')
          .slice(0, 2)
          .map((n) => n[0])
          .join('')
          .toUpperCase();
      const speedKmh =
        typeof member.speedMps === 'number' && member.speedMps > 0.4
          ? Math.round(member.speedMps * 3.6)
          : null;
      const headingDeg =
        typeof member.heading === 'number' && Number.isFinite(member.heading) ? member.heading : null;
      const safeInitials = escapeHtml(initials);
      const safeFirstName = escapeHtml(String(member.name || '').split(' ')[0]);
      const safeMemberName = escapeHtml(member.name);
      const safeStatusLabel = escapeHtml(member.statusLabel);
      const safeZone = escapeHtml(member.zone);
      const safeLocationLabel = escapeHtml(member.locationLabel);
      const safeSource = member.source ? escapeHtml(member.source) : '';
      const safeLastUpdated = escapeHtml(member.lastUpdated);

      const memberIcon = L.divIcon({
        className: 'team-live-marker',
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="position:relative;width:42px;height:42px;display:flex;align-items:center;justify-content:center;">
              ${
                isOnline
                  ? `<span style="position:absolute;width:40px;height:40px;border-radius:9999px;background:${haloColor};border:1px solid rgba(22,163,74,0.35);"></span>`
                  : ''
              }
              ${
                headingDeg !== null && isOnline
                  ? `<div style="position:absolute;inset:-4px;transform:rotate(${headingDeg}deg);pointer-events:none;display:flex;justify-content:center;align-items:flex-start;">
                       <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:8px solid #16A34A;"></div>
                     </div>`
                  : ''
              }
              <div style="position:relative;width:32px;height:32px;border-radius:9999px;background:#143321;color:#C6F3D5;border:2.5px solid ${dotColor};display:flex;align-items:center;justify-content:center;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:800;box-shadow:0 4px 12px rgba(14,41,26,0.35);">
                ${safeInitials}
              </div>
              <span style="position:absolute;bottom:2px;right:2px;width:10px;height:10px;border-radius:9999px;background:${dotColor};border:2px solid #fff;"></span>
            </div>
            <div style="background:rgba(20,51,33,0.92);color:#fff;font-family:'Plus Jakarta Sans',sans-serif;font-size:9px;font-weight:700;padding:2px 7px;border-radius:9999px;margin-top:1px;white-space:nowrap;box-shadow:0 2px 6px rgba(14,41,26,0.28);border:1px solid rgba(198,243,213,0.25);">
              ${safeFirstName}${speedKmh ? ` · ${speedKmh} km/j` : ''}
            </div>
          </div>
        `,
        iconSize: [76, 62],
        iconAnchor: [38, 28],
      });

      const popupHtml = `
        <div style="font-family:'Plus Jakarta Sans',sans-serif;padding:4px 2px;min-width:190px;">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
            <span style="font-size:12px;font-weight:800;color:#0E291A;">${safeMemberName}</span>
            <span style="background:${isOnline ? '#DCFCE7' : '#F1F5F9'};color:${
              isOnline ? '#15803D' : '#475569'
            };font-size:9px;font-weight:800;padding:2px 6px;border-radius:4px;">${safeStatusLabel}</span>
          </div>
          <div style="font-size:11px;color:#64748B;line-height:1.45;">
            <b>Zona:</b> ${safeZone}<br/>
            <b>Lokasi:</b> ${safeLocationLabel}<br/>
            <b>Jarak ke Proyek:</b> ${member.distanceFromProjectKm.toFixed(2)} km<br/>
            ${speedKmh ? `<b>Kecepatan:</b> ${speedKmh} km/jam<br/>` : ''}
            ${safeSource ? `<b>Sinyal:</b> ${safeSource}<br/>` : ''}
            <b>Update Terakhir:</b> ${safeLastUpdated}
          </div>
        </div>
      `;

      const existing = teamMarkerObjectsRef.current.get(key);
      if (existing) {
        existing.marker.setIcon(memberIcon);
        existing.marker.setZIndexOffset(isOnline ? 900 : 500);
        existing.marker.setPopupContent(popupHtml);

        const from = existing.marker.getLatLng();
        const toLat = member.lat;
        const toLng = member.lng;
        if (Math.abs(from.lat - toLat) > 1e-6 || Math.abs(from.lng - toLng) > 1e-6) {
          if (existing.animFrame) cancelAnimationFrame(existing.animFrame);
          const startTime = performance.now();
          const durationMs = 1100;
          const animateMove = (now: number) => {
            const t = Math.min(1, (now - startTime) / durationMs);
            const eased = 1 - Math.pow(1 - t, 3);
            const nextLat = from.lat + (toLat - from.lat) * eased;
            const nextLng = from.lng + (toLng - from.lng) * eased;
            existing.marker.setLatLng([nextLat, nextLng]);
            if (t < 1) {
              existing.animFrame = requestAnimationFrame(animateMove);
            } else {
              existing.animFrame = undefined;
            }
          };
          existing.animFrame = requestAnimationFrame(animateMove);
        }
      } else {
        const marker = L.marker([member.lat, member.lng], {
          icon: memberIcon,
          zIndexOffset: isOnline ? 900 : 500,
        })
          .addTo(layer)
          .bindPopup(popupHtml);
        teamMarkerObjectsRef.current.set(key, { marker });
      }
    }

    for (const [key, obj] of teamMarkerObjectsRef.current.entries()) {
      if (!activeKeys.has(key)) {
        if (obj.animFrame) cancelAnimationFrame(obj.animFrame);
        layer.removeLayer(obj.marker);
        teamMarkerObjectsRef.current.delete(key);
      }
    }
  }, [teamLiveMarkers]);

  // Render Strava-style Route Polyline (single atau multi-SE warna berbeda) + Pin Absen / Call / GPS + Replay Cursor
  useEffect(() => {
    const layer = stravaLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    if (!stravaTrail) return;

    const trailGroups: StravaTrailGroup[] =
      Array.isArray(stravaTrail.trails) && stravaTrail.trails.length > 0
        ? stravaTrail.trails
        : [
            {
              seEmail: stravaTrail.seEmail || '',
              seName: stravaTrail.seName || 'SE',
              color: '#FC4C02',
              points: stravaTrail.points || [],
              events: stravaTrail.events || [],
            },
          ];

    const allBoundsPoints: L.LatLngExpression[] = [];
    const isMultiSe = trailGroups.length > 1;

    trailGroups.forEach((group, groupIdx) => {
      const rawColor = group.color || '#FC4C02';
      const color = /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor : '#FC4C02';
      const safeSeName = escapeHtml(group.seName || 'SE');
      const pts = (group.points || []).filter(
        (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)
      );
      const events = (group.events || []).filter(
        (e) => Number.isFinite(Number(e.lat)) && Number.isFinite(Number(e.lng))
      );

      if (pts.length > 0) {
        const latLngs = pts.map((p) => [p.lat, p.lng] as [number, number]);
        allBoundsPoints.push(...latLngs);

        // Outer white casing agar jalur tetap kontras & tidak menyatu saat 2 SE lewat jalan sama
        L.polyline(latLngs, {
          color: '#FFFFFF',
          weight: isMultiSe ? 7 : 8,
          opacity: 0.92,
          lineJoin: 'round',
          lineCap: 'round',
        }).addTo(layer);

        // Core polyline warna unik per SE (jika multi-SE, gunakan pola dash halus selang-seling pada SE kedua+ bila berimpit)
        L.polyline(latLngs, {
          color,
          weight: isMultiSe ? 4 : 4.5,
          opacity: 0.96,
          dashArray: groupIdx % 2 === 1 ? '10 6' : undefined,
          lineJoin: 'round',
          lineCap: 'round',
        })
          .addTo(layer)
          .bindPopup(`<b>Jalur ${safeSeName}</b><br/>${pts.length} titik GPS terekam`);

        const shortName = escapeHtml(String(group.seName || '').split(' ')[0] || 'SE');
        const startPt = pts[0];
        const startIcon = L.divIcon({
          className: 'strava-start-pin',
          html: `<div style="background:#16A34A;color:#fff;border:2px solid ${color};border-radius:9999px;padding:2px 7px;font-size:9px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);">START${isMultiSe ? ` · ${shortName}` : ''}</div>`,
          iconSize: [74, 20],
          iconAnchor: [37, 10],
        });
        L.marker([startPt.lat, startPt.lng], { icon: startIcon, zIndexOffset: 600 })
          .addTo(layer)
          .bindPopup(
            `<b>Titik Mulai · ${safeSeName}</b><br/>${escapeHtml(new Date(startPt.recorded_at).toLocaleTimeString('id-ID', {
              timeZone: 'Asia/Jakarta',
              hour: '2-digit',
              minute: '2-digit',
            }))} WIB`
          );

        if (pts.length > 1) {
          const endPt = pts[pts.length - 1];
          const endIcon = L.divIcon({
            className: 'strava-end-pin',
            html: `<div style="background:#1E293B;color:#fff;border:2px solid ${color};border-radius:9999px;padding:2px 7px;font-size:9px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);">FINISH${isMultiSe ? ` · ${shortName}` : ''}</div>`,
            iconSize: [78, 20],
            iconAnchor: [39, 10],
          });
          L.marker([endPt.lat, endPt.lng], { icon: endIcon, zIndexOffset: 610 })
            .addTo(layer)
            .bindPopup(
              `<b>Titik Terakhir · ${safeSeName}</b><br/>${escapeHtml(new Date(endPt.recorded_at).toLocaleTimeString('id-ID', {
                timeZone: 'Asia/Jakarta',
                hour: '2-digit',
                minute: '2-digit',
              }))} WIB`
            );
        }
      }

      // Event Pins sepanjang rute (ABSEN / CALL / GPS) dengan border warna SE
      for (const ev of events) {
        const lat = Number(ev.lat);
        const lng = Number(ev.lng);
        allBoundsPoints.push([lat, lng]);
        const type = String(ev.log_type || 'GPS').toUpperCase();
        const badgeMap: Record<string, { bg: string; label: string }> = {
          CHECK_IN: { bg: '#059669', label: 'IN' },
          CHECK_OUT: { bg: '#475569', label: 'OUT' },
          CALL: { bg: '#2563EB', label: 'CALL' },
          GPS: { bg: '#D97706', label: 'GPS' },
        };
        const cfg = badgeMap[type] || { bg: '#D97706', label: type };
        const timeStr = escapeHtml(new Date(ev.created_at).toLocaleTimeString('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
        }));

        const evIcon = L.divIcon({
          className: 'strava-event-pin',
          html: `<div style="background:${cfg.bg};color:#fff;border:2px solid ${color};border-radius:8px;padding:2px 6px;font-size:9px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${escapeHtml(cfg.label)}</div>`,
          iconSize: [44, 20],
          iconAnchor: [22, 10],
        });

        L.marker([lat, lng], { icon: evIcon, zIndexOffset: 750 })
          .addTo(layer)
          .bindPopup(`
            <div style="font-family:sans-serif;min-width:190px;font-size:11px;line-height:1.45;">
              <div style="font-weight:800;color:#2C1E16;margin-bottom:2px;">${escapeHtml(ev.title || type)}</div>
              <div style="color:${color};font-weight:700;margin-bottom:2px;">SE: ${safeSeName}</div>
              <div style="color:#64748B;"><b>Waktu:</b> ${timeStr} WIB</div>
              <div style="color:#64748B;"><b>Lokasi:</b> ${escapeHtml(ev.location_label || '-')}</div>
              ${ev.outcome ? `<div style="color:#2563EB;"><b>Hasil:</b> ${escapeHtml(ev.outcome)}</div>` : ''}
              ${ev.duration_seconds ? `<div style="color:#64748B;"><b>Durasi:</b> ${escapeHtml(ev.duration_seconds)} dtk</div>` : ''}
              ${ev.notes ? `<div style="color:#475569;margin-top:3px;">${escapeHtml(ev.notes)}</div>` : ''}
            </div>
          `);
      }
    });

    // Replay cursor jika mode replay aktif (untuk single SE)
    const primaryPts = (stravaTrail.points || []).filter(
      (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)
    );
    if (
      typeof stravaTrail.replayIndex === 'number' &&
      stravaTrail.replayIndex >= 0 &&
      stravaTrail.replayIndex < primaryPts.length
    ) {
      const rp = primaryPts[stravaTrail.replayIndex];
      const replayIcon = L.divIcon({
        className: 'strava-replay-cursor',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#FC4C02;border:3px solid #fff;box-shadow:0 0 0 4px rgba(252,76,2,0.35);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([rp.lat, rp.lng], { icon: replayIcon, zIndexOffset: 1100 }).addTo(layer);
    }

    if (
      allBoundsPoints.length > 0 &&
      (stravaTrail.replayIndex === null || stravaTrail.replayIndex === undefined)
    ) {
      map.fitBounds(L.latLngBounds(allBoundsPoints).pad(0.18), { animate: true, maxZoom: 16 });
    }
  }, [stravaTrail]);

  // Render pin titik rute canvassing hari ini di peta radar
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    routeWaypoints.forEach((wp, idx) => {
      const bg = wp.visited ? '#16A34A' : '#143321';
      const fg = wp.visited ? '#FFFFFF' : '#C6F3D5';
      const safeWpName = escapeHtml(wp.name || '');
      const icon = L.divIcon({
        className: 'custom-route-pin',
        html: `<div style="background:${bg};color:${fg};border:2px solid #FFFFFF;border-radius:9999px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:800;box-shadow:0 4px 10px rgba(14,41,26,0.32);">${idx + 1}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([wp.coordinates.lat, wp.coordinates.lng], { icon })
        .addTo(layer)
        .bindTooltip(safeWpName, { direction: 'top', offset: [0, -14] })
        .bindPopup(
          `<div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:170px;"><b style="color:#0E291A;">#${idx + 1} ${safeWpName}</b><br/><span style="color:#4F6B59;font-size:11px;">${escapeHtml(wp.category)} · ${escapeHtml(wp.canvassingDurationMinutes)} mnt</span><br/><span style="display:inline-block;margin-top:4px;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;background:${wp.visited ? '#DCFCE7' : '#FEF3C7'};color:${wp.visited ? '#15803D' : '#B45309'};">${
            wp.visited ? 'Sudah Dikunjungi' : 'Belum Dikunjungi'
          }</span></div>`
        );
    });
  }, [routeWaypoints]);

  // Reverse Geocoding (OpenStreetMap Nominatim) dengan throttling perpindahan >= 60 meter
  const resolveStreetInfo = async (lat: number, lng: number, accuracy: number) => {
    const distToProjectKm = calculateDistanceKm(
      lat,
      lng,
      effectiveProjectCenter.lat,
      effectiveProjectCenter.lng
    );
    const nearestPoi = pois
      .map((p) => ({ p, dist: calculateDistanceKm(lat, lng, p.lat, p.lng) }))
      .sort((a, b) => a.dist - b.dist)[0];

    const nearestPoiLabel = nearestPoi
      ? `${formatDistance(nearestPoi.dist)} dari ${nearestPoi.p.name}`
      : `${formatDistance(distToProjectKm)} dari Proyek`;

    const last = lastGeocodeCoordsRef.current;
    const movedKm = last ? calculateDistanceKm(last.lat, last.lng, lat, lng) : 999;

    let streetAddress = liveGps?.streetAddress || 'Mendeteksi nama jalan...';
    let areaSummary = liveGps?.areaSummary || '';

    if (movedKm >= 0.06 || !liveGps?.streetAddress) {
      lastGeocodeCoordsRef.current = { lat, lng };
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`
        );
        if (res.ok) {
          const data = await res.json();
          const addr = data?.address || {};
          const road = addr.road || addr.pedestrian || addr.neighbourhood || addr.hamlet || '';
          const sub = addr.village || addr.suburb || addr.city_district || '';
          const city = addr.county || addr.city || addr.town || '';
          const parts = [road, sub, city].filter(Boolean);
          streetAddress =
            parts.length > 0
              ? parts.join(', ')
              : data?.display_name?.split(',').slice(0, 3).join(',') || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          areaSummary = [sub, city].filter(Boolean).join(', ');
        }
      } catch {
        streetAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)} (${nearestPoiLabel})`;
      }
    }

    const nextState: LiveGpsState = {
      lat,
      lng,
      accuracy: Math.round(accuracy),
      streetAddress,
      areaSummary,
      nearestPoiLabel,
      distanceToProjectKm: distToProjectKm,
      updatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    setLiveGps(nextState);
    if (onLocationResolved) onLocationResolved(nextState);
  };

  // Update marker radar SE di peta Leaflet
  const updateRadarMarker = (lat: number, lng: number, accuracy: number) => {
    const map = mapRef.current;
    if (!map) return;

    const radarIcon = L.divIcon({
      className: 'se-live-radar-icon',
      html: `
        <div style="position:relative;width:42px;height:42px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:40px;height:40px;border-radius:9999px;background:rgba(37,99,235,0.18);border:1.5px solid rgba(37,99,235,0.42);"></span>
          <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(37,99,235,0.5);"></span>
        </div>
      `,
      iconSize: [42, 42],
      iconAnchor: [21, 21],
    });

    if (!seMarkerRef.current) {
      seMarkerRef.current = L.marker([lat, lng], { icon: radarIcon, zIndexOffset: 1000 })
        .addTo(map)
        .bindPopup(`<b>${escapeHtml(currentUserName || 'Posisi Anda Sekarang')} (${escapeHtml(currentUserRole)})</b><br/>Update radar live`);
    } else {
      seMarkerRef.current.setLatLng([lat, lng]);
    }

    if (!accuracyCircleRef.current) {
      accuracyCircleRef.current = L.circle([lat, lng], {
        radius: Math.min(accuracy, 300),
        color: '#2563EB',
        fillColor: '#3B82F6',
        fillOpacity: 0.12,
        weight: 1,
      }).addTo(map);
    } else {
      accuracyCircleRef.current.setLatLng([lat, lng]);
      accuracyCircleRef.current.setRadius(Math.min(accuracy, 300));
    }

    if (followMe) {
      map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: true });
    }
  };

  const handleToggleTracking = () => {
    if (onToggleTracking) {
      onToggleTracking(!isTracking);
    } else {
      setInternalIsTracking(!internalIsTracking);
    }
  };

  // Live watchPosition lokal (hanya jika parent tidak menyediakan liveGpsState)
  useEffect(() => {
    if (!isTracking || liveGpsState) return;
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung GPS / Geolocation.');
      if (onToggleTracking) onToggleTracking(false);
      else setInternalIsTracking(false);
      return;
    }

    setGpsError(null);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        updateRadarMarker(latitude, longitude, accuracy);
        void resolveStreetInfo(latitude, longitude, accuracy);
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? 'Izin lokasi ditolak browser. Aktifkan izin lokasi (Location) di pengaturan browser Anda.'
            : 'Gagal membaca sinyal GPS. Pastikan GPS perangkat aktif atau coba di area terbuka.'
        );
        if (onToggleTracking) onToggleTracking(false);
        else setInternalIsTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isTracking, followMe, liveGpsState, onToggleTracking]);

  const handleLocateOnce = () => {
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung GPS / Geolocation.');
      return;
    }
    setIsLocatingOnce(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        updateRadarMarker(latitude, longitude, accuracy);
        void resolveStreetInfo(latitude, longitude, accuracy);
        setIsLocatingOnce(false);
      },
      () => {
        setGpsError('Tidak dapat mengambil lokasi saat ini. Pastikan izin lokasi browser aktif.');
        setIsLocatingOnce(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCenterToMe = () => {
    if (!mapRef.current || !liveGps) return;
    setFollowMe(true);
    mapRef.current.setView([liveGps.lat, liveGps.lng], 16, { animate: true });
  };

  return (
    <div className="se-clay-card rounded-[26px] overflow-hidden">
      {/* Header Kontrol Radar (Botanical Hero + Glass Action Chips) */}
      <div className="se-m3-hero p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`size-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isTracking ? 'bg-[#16A34A] text-white' : 'bg-white/14 text-[#C6F3D5]'
            }`}
          >
            <Radio className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="se-display text-sm font-extrabold text-white">Radar Lokasi Live</h4>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  isTracking
                    ? 'bg-[#C6F3D5] text-[#0E291A]'
                    : 'bg-white/14 text-white/80'
                }`}
              >
                {isTracking ? 'AKTIF' : 'STANDBY'}
              </span>
            </div>
            <p className="text-[11px] text-white/75 truncate">
              {teamLiveMarkers.length > 0
                ? `${teamLiveMarkers.filter((m) => m.isOnline).length}/${teamLiveMarkers.length} tim SE aktif di lapangan`
                : 'Posisi real-time, nama jalan & titik rute terdekat.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLocateOnce}
            disabled={isLocatingOnce}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 rounded-full se-glass-chip hover:bg-white/24 text-xs font-bold text-white cursor-pointer transition"
          >
            {isLocatingOnce ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="w-3.5 h-3.5 text-[#C6F3D5]" aria-hidden="true" />
            )}
            <span>Cek Titik</span>
          </button>
          <button
            type="button"
            onClick={handleToggleTracking}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-full text-xs font-extrabold cursor-pointer transition ${
              isTracking
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                : 'bg-[#C6F3D5] hover:bg-white text-[#0E291A]'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isTracking ? 'Matikan' : 'Aktifkan Radar'}</span>
          </button>
        </div>
      </div>

      {gpsError && (
        <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 text-xs text-[#7F1D1D] flex items-center gap-2 font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Peta Leaflet */}
      <div className="relative isolate z-0 overflow-hidden bg-[#EBF4EE] dark:bg-[#0F1E16]">
        <div ref={mapContainerRef} className="w-full h-[310px] sm:h-[380px] z-0" />
        {liveGps && (
          <button
            type="button"
            onClick={handleCenterToMe}
            className="absolute bottom-3 right-3 z-[450] min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-full bg-white/92 dark:bg-[#15251C]/92 backdrop-blur-md border border-[#143321]/14 dark:border-[#86EFAC]/22 shadow-[0_8px_20px_rgba(14,41,26,0.18)] dark:shadow-[0_8px_20px_rgba(0,0,0,0.45)] text-xs font-extrabold text-[#143321] dark:text-[#EEF7F0] hover:bg-white dark:hover:bg-[#1D3528] cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>Pusatkan</span>
          </button>
        )}
      </div>

      {/* Info Jalan & Dekat Apa */}
      <div className="p-4 space-y-3 bg-[#F5FAF6] dark:bg-[#0F1E16] border-t border-[#D4E4D8] dark:border-[#86EFAC]/16">
        {liveGps ? (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                  Posisi Anda Saat Ini (Update {liveGps.updatedAt} WIB)
                </p>
                <p className="text-sm font-bold text-espresso mt-0.5">{liveGps.streetAddress}</p>
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  Dekat dengan: {liveGps.nearestPoiLabel} · {formatDistance(liveGps.distanceToProjectKm)} dari Proyek
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono bg-white border border-warmborder px-2.5 py-1 rounded-lg text-espresso">
                  {liveGps.lat.toFixed(5)}, {liveGps.lng.toFixed(5)} (±{liveGps.accuracy} m)
                </span>
                <a
                  href={`https://www.google.com/maps?q=${liveGps.lat},${liveGps.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-warmborder text-xs font-semibold text-terracotta hover:bg-amber-50"
                >
                  <ExternalLink className="w-3 h-3" />
                  Google Maps
                </a>
              </div>
            </div>

            {/* Landmark / POI Terdekat & Target Rute */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-white border border-warmborder rounded-xl p-2.5">
                <p className="text-[11px] font-bold text-espresso mb-1.5">Landmark Terdekat di Sekitar Anda</p>
                <div className="space-y-1">
                  {nearbyContext.nearestPois.map((poi, idx) => (
                    <div key={`${poi.name}-${idx}`} className="flex items-center justify-between text-xs gap-2">
                      <span className="text-espresso truncate">{poi.name}</span>
                      <span className="text-[11px] font-semibold text-warmmuted shrink-0">
                        {formatDistance(poi.distKm)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-warmborder rounded-xl p-2.5">
                <p className="text-[11px] font-bold text-espresso mb-1.5">
                  Target Rute Canvassing Terdekat
                </p>
                {nearbyContext.nearestWaypoints.length > 0 ? (
                  <div className="space-y-1">
                    {nearbyContext.nearestWaypoints.slice(0, 3).map(({ wp, distKm }) => (
                      <div key={`${wp.order}-${wp.name}`} className="flex items-center justify-between text-xs gap-2">
                        <span className="text-espresso truncate inline-flex items-center gap-1">
                          {wp.visited ? (
                            <Check className="size-3 text-emerald-600 shrink-0" />
                          ) : (
                            <MapPin className="size-3 text-terracotta shrink-0" />
                          )}
                          <span>{wp.name}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-terracotta shrink-0">
                          {formatDistance(distKm)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-warmmuted">Belum ada titik rute hari ini.</p>
                )}
              </div>
            </div>

            {onUseLocationForCheckin && (
              <button
                type="button"
                onClick={() => onUseLocationForCheckin(liveGps, nearbyContext.matchedWaypoint)}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-full bg-[#143321] hover:bg-[#15803D] text-white text-xs font-extrabold cursor-pointer transition active:scale-[0.98]"
              >
                <MapPin className="w-4 h-4 text-[#C6F3D5]" aria-hidden="true" />
                {nearbyContext.matchedWaypoint
                  ? `Check-in di ${nearbyContext.matchedWaypoint.name}`
                  : 'Gunakan Lokasi Ini untuk Check-in'}
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs text-warmmuted">
            Klik <strong>Aktifkan Radar Lokasi</strong> atau <strong>Cek Titik Sekarang</strong> untuk mendeteksi
            koordinat live, nama jalan, serta titik landmark &amp; rute canvassing terdekat di sekitar Anda.
          </p>
        )}
      </div>
    </div>
  );
};
