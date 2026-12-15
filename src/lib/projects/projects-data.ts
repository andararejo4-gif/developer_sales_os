import { INITIAL_UNITS, type UnitProperty } from "../../data";
import { saveRemoteState } from "../db/remote-state";

// Master Data Proyek Perusahaan PT Andara Rejo Makmur
// Multi-Project Architecture untuk Seluruh Roles (SE, TL, SM, DM, ADMIN, DIREKSI, IT)

export interface ProjectGeneratedOutputs {
  suratCinta: boolean;
  risetPasar: boolean;
  targetPenjualan: boolean;
  kalenderKonten: boolean;
  playbook: boolean;
  ruteHarian: boolean;
}

export interface ProjectGpsLocation {
  id: string;
  namaCluster: string;
  koordinat: string;
  keterangan?: string;
  isPrimary?: boolean;
}

export interface CompanyProject {
  id: string;
  nama: string;
  kode: string;
  tipe: "Mewah" | "Menengah" | "Subsidi";
  lokasi: string;
  totalUnit: number;
  unitTersedia: number;
  unitBooking: number;
  unitTerjual: number;
  kisaranHarga: string;
  status: "aktif" | "pra_peluncuran" | "sold_out";
  deskripsi: string;
  koordinatGps?: string;
  titikKoordinatList?: ProjectGpsLocation[];
  radiusKm?: number;
  katalogFile?: string;
  pricelistFile?: string;
  elevasiLahan?: string;
  aksesJalan?: string;
  kondisiLegal?: string;
  generatedOutputs?: ProjectGeneratedOutputs;
}

export const COMPANY_PROJECTS: CompanyProject[] = [
  {
    id: "the-park-sukoharjo",
    nama: "The Park Townhouse Sukoharjo",
    kode: "TPT",
    tipe: "Mewah",
    lokasi: "Mandan, Sukoharjo (Koridor Solo Baru)",
    totalUnit: 30,
    unitTersedia: 18,
    unitBooking: 7,
    unitTerjual: 5,
    kisaranHarga: "Rp 830 Jt - Rp 1,4 M",
    status: "aktif",
    deskripsi:
      "Hunian butik 2 lantai eksklusif 30 unit dengan SHM pecah, bata merah, dan akses 7 menit ke Solo Baru.",
    koordinatGps: "-7.673872, 110.843978",
    titikKoordinatList: [
      {
        id: "tp-loc-1",
        namaCluster: "Gerbang Utama & Marketing Gallery",
        koordinat: "-7.673872, 110.843978",
        keterangan: "Akses jalan utama Mandan, kantor pemasaran & pos sekuriti",
        isPrimary: true,
      },
      {
        id: "tp-loc-2",
        namaCluster: "Cluster Nagoya (Blok A & B)",
        koordinat: "-7.674150, 110.844320",
        keterangan: "Zona hunian tipe Diamond 75/90 (2 lantai mewah)",
        isPrimary: false,
      },
      {
        id: "tp-loc-3",
        namaCluster: "Cluster Osaka (Blok C)",
        koordinat: "-7.673510, 110.843650",
        keterangan: "Zona hunian tipe Gold 60/72 (2 lantai compact)",
        isPrimary: false,
      },
    ],
    radiusKm: 25,
    katalogFile: "e-katalog_the_park_townhouse.pdf",
    pricelistFile: "pricelist_the_park_30_unit.xlsx",
    generatedOutputs: {
      suratCinta: true,
      risetPasar: true,
      targetPenjualan: true,
      kalenderKonten: true,
      playbook: true,
      ruteHarian: true,
    },
  },
  {
    id: "andara-village",
    nama: "Andara Village Sukoharjo",
    kode: "AVS",
    tipe: "Menengah",
    lokasi: "Gentan, Baki, Sukoharjo",
    totalUnit: 45,
    unitTersedia: 24,
    unitBooking: 9,
    unitTerjual: 12,
    kisaranHarga: "Rp 450 Jt - Rp 750 Jt",
    status: "aktif",
    deskripsi:
      "Kompleks perumahan modern minimalis 45 unit keluarga muda dengan fasilitas taman dan one gate system.",
    koordinatGps: "-7.595430, 110.784220",
    titikKoordinatList: [
      {
        id: "av-loc-1",
        namaCluster: "Cluster Bougenville & Jasmine (Tahap 1)",
        koordinat: "-7.595430, 110.784220",
        keterangan: "Gerbang timur Gentan & Marketing Gallery",
        isPrimary: true,
      },
      {
        id: "av-loc-2",
        namaCluster: "Cluster Cempaka (Tahap 2)",
        koordinat: "-7.595950, 110.784850",
        keterangan: "Tahap ekspansi taman bermain dan 15 unit baru",
        isPrimary: false,
      },
    ],
    radiusKm: 25,
    katalogFile: "e-katalog_andara_village.pdf",
    pricelistFile: "pricelist_andara_village_45_unit.xlsx",
    generatedOutputs: {
      suratCinta: false,
      risetPasar: false,
      targetPenjualan: false,
      kalenderKonten: false,
      playbook: false,
      ruteHarian: false,
    },
  },
  {
    id: "griya-andara-asri",
    nama: "Griya Andara Asri",
    kode: "GAA",
    tipe: "Subsidi",
    lokasi: "Sukoharjo Kota",
    totalUnit: 60,
    unitTersedia: 60,
    unitBooking: 0,
    unitTerjual: 0,
    kisaranHarga: "Rp 185 Jt (Skema FLPP/KPR Bersubsidi)",
    status: "pra_peluncuran",
    deskripsi:
      "Perumahan bersubsidi 60 unit tahap pra-peluncuran untuk masyarakat berpenghasilan rendah dengan legalitas terjamin.",
    koordinatGps: "-7.684120, 110.832910",
    titikKoordinatList: [
      {
        id: "gaa-loc-1",
        namaCluster: "Gerbang Utama & Blok A",
        koordinat: "-7.684120, 110.832910",
        keterangan: "Jalan poros Sukoharjo Kota",
        isPrimary: true,
      },
    ],
    radiusKm: 25,
    katalogFile: "brosur_griya_andara_subsidi.pdf",
    pricelistFile: "pricelist_skema_flpp_60_unit.xlsx",
    generatedOutputs: {
      suratCinta: false,
      risetPasar: false,
      targetPenjualan: false,
      kalenderKonten: false,
      playbook: false,
      ruteHarian: false,
    },
  },
];

export const DEFAULT_PROJECT_ID = "the-park-sukoharjo";

export const PROJECT_STORAGE_KEY = "devos_active_project_id_v1";
export const ALL_PROJECTS_STORAGE_KEY = "devos_all_projects_v1";

let inMemoryProjects: CompanyProject[] = [...COMPANY_PROJECTS];

export function loadAllProjects(): CompanyProject[] {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(ALL_PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          inMemoryProjects = parsed;
          return parsed;
        }
      }
    }
  } catch {
    /* fallback */
  }
  return inMemoryProjects;
}

export function getProjectCoordinates(
  project?: CompanyProject | null,
): ProjectGpsLocation[] {
  if (!project) return [];
  if (
    project.titikKoordinatList &&
    Array.isArray(project.titikKoordinatList) &&
    project.titikKoordinatList.length > 0
  ) {
    return project.titikKoordinatList;
  }
  if (project.koordinatGps) {
    return [
      {
        id: `loc-${project.id}-default`,
        namaCluster: "Gerbang Utama & Marketing Gallery",
        koordinat: project.koordinatGps,
        isPrimary: true,
      },
    ];
  }
  return [
    {
      id: "loc-default",
      namaCluster: "Gerbang Utama",
      koordinat: "-7.673872, 110.843978",
      isPrimary: true,
    },
  ];
}

export function saveProjectCoordinates(
  projectId: string,
  locations: ProjectGpsLocation[],
): ProjectGpsLocation[] {
  const all = loadAllProjects();
  const primaryLoc = locations.find((l) => l.isPrimary) || locations[0];
  const primaryCoord = primaryLoc
    ? primaryLoc.koordinat
    : "-7.673872, 110.843978";

  const updated = all.map((p) => {
    if (p.id === projectId) {
      return {
        ...p,
        titikKoordinatList: locations,
        koordinatGps: primaryCoord,
      };
    }
    return p;
  });

  inMemoryProjects = updated;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ALL_PROJECTS_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore */
  }
  void saveRemoteState(ALL_PROJECTS_STORAGE_KEY, updated);

  return locations;
}

export function saveNewProject(data: {
  nama: string;
  kode?: string;
  tipe?: "Mewah" | "Menengah" | "Subsidi";
  lokasi?: string;
  totalUnit?: number;
  kisaranHarga?: string;
  deskripsi?: string;
  koordinatGps?: string;
  titikKoordinatList?: ProjectGpsLocation[];
  radiusKm?: number;
  katalogFile?: string;
  pricelistFile?: string;
  elevasiLahan?: string;
  aksesJalan?: string;
  kondisiLegal?: string;
  generatedOutputs?: Partial<ProjectGeneratedOutputs>;
}): CompanyProject {
  const current = loadAllProjects();
  const slug = (data.nama || "proyek-baru")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const id = `${slug}-${Date.now().toString().slice(-4)}`;

  const totalUnit = data.totalUnit && data.totalUnit > 0 ? data.totalUnit : 30;

  // Koordinat primer default
  const primaryCoord =
    data.titikKoordinatList && data.titikKoordinatList.length > 0
      ? data.titikKoordinatList.find((l) => l.isPrimary)?.koordinat ||
        data.titikKoordinatList[0].koordinat
      : data.koordinatGps?.trim() || "-7.673872, 110.843978";

  const initialCoordinatesList: ProjectGpsLocation[] =
    data.titikKoordinatList && data.titikKoordinatList.length > 0
      ? data.titikKoordinatList
      : [
          {
            id: `loc-${id}-1`,
            namaCluster: "Gerbang Utama & Marketing Gallery",
            koordinat: primaryCoord,
            isPrimary: true,
          },
        ];

  const newProject: CompanyProject = {
    id,
    nama: data.nama,
    kode:
      data.kode?.trim() ||
      data.nama
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 4)
        .toUpperCase(),
    tipe: data.tipe || "Menengah",
    lokasi: data.lokasi?.trim() || "Sukoharjo",
    totalUnit,
    unitTersedia: totalUnit,
    unitBooking: 0,
    unitTerjual: 0,
    kisaranHarga: data.kisaranHarga?.trim() || "Rp 500 Jt - Rp 800 Jt",
    status: "aktif",
    deskripsi:
      data.deskripsi?.trim() ||
      `Proyek hunian ${data.nama} oleh PT Andara Rejo Makmur.`,
    koordinatGps: primaryCoord,
    titikKoordinatList: initialCoordinatesList,
    radiusKm: data.radiusKm ?? 25,
    katalogFile: data.katalogFile ?? "",
    pricelistFile: data.pricelistFile ?? "",
    elevasiLahan: data.elevasiLahan || "Rata / Sejajar jalan utama",
    aksesJalan: data.aksesJalan || "Aspal 2 lajur (lebar >= 6m)",
    kondisiLegal: data.kondisiLegal || "SHM Induk / Clear & Clean",
    generatedOutputs: {
      suratCinta: true,
      risetPasar: true,
      targetPenjualan: true,
      kalenderKonten: true,
      playbook: true,
      ruteHarian: true,
      ...data.generatedOutputs,
    },
  };

  const updated = [...current, newProject];
  inMemoryProjects = updated;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ALL_PROJECTS_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore */
  }
  void saveRemoteState(ALL_PROJECTS_STORAGE_KEY, updated);

  // Buat default unit untuk proyek baru
  const units: UnitProperty[] = [];
  for (let i = 1; i <= totalUnit; i++) {
    const pad = i < 10 ? `0${i}` : `${i}`;
    units.push({
      id: `${newProject.id}-${i}`,
      cluster: "Cluster Utama",
      namaUnit: `A.${pad}`,
      tipeUnit: "Tipe 45/72",
      luasTanah: 72,
      luasBangunan: 45,
      hargaCashKeras: 500000000,
      hargaCash6: 515000000,
      hargaCash12: 535000000,
      hargaCash24: 565000000,
      keterangan: `Unit A.${pad} di ${newProject.nama}`,
      status: "tersedia",
    });
  }
  saveUnitsForProject(newProject.id, units);

  return newProject;
}

export function deleteProjectById(projectId: string): CompanyProject[] {
  const current = loadAllProjects();
  if (current.length <= 1) return current;
  const next = current.filter((p) => p.id !== projectId);
  if (next.length === 0 || next.length === current.length) return current;
  inMemoryProjects = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ALL_PROJECTS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* abaikan bila storage penuh */
  }
  return next;
}

export function updateProjectStatus(
  projectId: string,
  status: CompanyProject["status"],
): CompanyProject[] {
  const next = loadAllProjects().map((p) =>
    p.id === projectId ? { ...p, status } : p,
  );
  inMemoryProjects = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ALL_PROJECTS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* abaikan */
  }
  return next;
}

export function updateProjectDocuments(
  projectId: string,
  docs: { katalogFile?: string; pricelistFile?: string },
): CompanyProject[] {
  const next = loadAllProjects().map((p) =>
    p.id === projectId
      ? {
          ...p,
          ...(docs.katalogFile !== undefined ? { katalogFile: docs.katalogFile } : {}),
          ...(docs.pricelistFile !== undefined ? { pricelistFile: docs.pricelistFile } : {}),
        }
      : p,
  );
  inMemoryProjects = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ALL_PROJECTS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* abaikan */
  }
  void saveRemoteState(ALL_PROJECTS_STORAGE_KEY, next);
  return next;
}

export function getProjectById(projectId?: string | null): CompanyProject {
  const all = loadAllProjects();
  const found = all.find((p) => p.id === projectId);
  return found ?? all[0] ?? COMPANY_PROJECTS[0];
}

let inMemoryProjectId = DEFAULT_PROJECT_ID;

export function loadSavedProjectId(): string {
  try {
    if (typeof localStorage === "undefined") return inMemoryProjectId;
    const raw = (localStorage.getItem(PROJECT_STORAGE_KEY) || "").trim();
    const saved = raw.replace(/^"+|"+$/g, "").trim();
    if (saved) {
      if (saved !== raw) {
        localStorage.setItem(PROJECT_STORAGE_KEY, saved);
      }
      return saved;
    }
    return inMemoryProjectId;
  } catch {
    return inMemoryProjectId;
  }
}

export function saveSelectedProjectId(projectId: string): void {
  inMemoryProjectId = projectId;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PROJECT_STORAGE_KEY, projectId);
    }
  } catch {
    /* ignore */
  }
}

// Master Unit Generator per Proyek
function generateAndaraVillageUnits(): UnitProperty[] {
  const units: UnitProperty[] = [];
  const clusters = [
    {
      name: "Bougenville",
      code: "A",
      tipe: "Tipe 60/90",
      lt: 90,
      lb: 60,
      basePrice: 650000000,
      count: 15,
    },
    {
      name: "Cempaka",
      code: "B",
      tipe: "Tipe 45/72",
      lt: 72,
      lb: 45,
      basePrice: 520000000,
      count: 15,
    },
    {
      name: "Jasmine",
      code: "C",
      tipe: "Tipe 36/60",
      lt: 60,
      lb: 36,
      basePrice: 450000000,
      count: 15,
    },
  ];

  let idCounter = 1;
  let terjualCount = 0;
  let bookingCount = 0;

  for (const c of clusters) {
    for (let i = 1; i <= c.count; i++) {
      const padNum = i < 10 ? `0${i}` : `${i}`;
      let status: "tersedia" | "hold" | "booking" | "terjual" = "tersedia";
      if (terjualCount < 12 && i % 3 === 0) {
        status = "terjual";
        terjualCount++;
      } else if (bookingCount < 9 && i % 4 === 0) {
        status = "booking";
        bookingCount++;
      }

      const pCash = c.basePrice + i * 5000000;
      units.push({
        id: `av-${idCounter++}`,
        cluster: c.name,
        namaUnit: `${c.code}.${padNum}`,
        tipeUnit: c.tipe,
        luasTanah: c.lt,
        luasBangunan: c.lb,
        hargaCashKeras: pCash,
        hargaCash6: Math.round(pCash * 1.03),
        hargaCash12: Math.round(pCash * 1.06),
        hargaCash24: Math.round(pCash * 1.12),
        keterangan: `Unit ${c.name} ${c.code}.${padNum}, One Gate System, Air PDAM & Sumur Bor`,
        status,
      });
    }
  }
  return units;
}

function generateGriyaAndaraUnits(): UnitProperty[] {
  const units: UnitProperty[] = [];
  const blocks = [
    { name: "Blok A", code: "A", count: 20 },
    { name: "Blok B", code: "B", count: 20 },
    { name: "Blok C", code: "C", count: 20 },
  ];

  let idCounter = 1;
  const flppPrice = 185000000;

  for (const b of blocks) {
    for (let i = 1; i <= b.count; i++) {
      const padNum = i < 10 ? `0${i}` : `${i}`;
      units.push({
        id: `gaa-${idCounter++}`,
        cluster: b.name,
        namaUnit: `${b.code}.${padNum}`,
        tipeUnit: "Subsidi 36/60",
        luasTanah: 60,
        luasBangunan: 36,
        hargaCashKeras: flppPrice,
        hargaCash6: flppPrice,
        hargaCash12: flppPrice,
        hargaCash24: flppPrice,
        keterangan: `Rumah Bersubsidi FLPP Cicilan Rp 1 Jt-an Flat, SHM Pecah, Siap Huni`,
        status: "tersedia",
      });
    }
  }
  return units;
}

const ANDARA_VILLAGE_INITIAL_UNITS: UnitProperty[] =
  generateAndaraVillageUnits();
const GRIYA_ANDARA_INITIAL_UNITS: UnitProperty[] = generateGriyaAndaraUnits();

export function getUnitsForProject(projectId: string): UnitProperty[] {
  if (projectId === "andara-village") {
    return structuredClone(ANDARA_VILLAGE_INITIAL_UNITS);
  }
  if (projectId === "griya-andara-asri") {
    return structuredClone(GRIYA_ANDARA_INITIAL_UNITS);
  }
  if (projectId === "the-park-sukoharjo" || projectId === "proj-the-park-01") {
    return structuredClone(INITIAL_UNITS);
  }
  return [];
}

const inMemoryUnitsStore: Record<string, UnitProperty[]> = {};

export function loadUnitsForProject(projectId: string): UnitProperty[] {
  const storageKey = `devos_units_${projectId}`;
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    }
  } catch {
    /* fallback */
  }

  if (inMemoryUnitsStore[projectId]) {
    return inMemoryUnitsStore[projectId];
  }

  const initial = getUnitsForProject(projectId);
  inMemoryUnitsStore[projectId] = initial;
  return initial;
}

export function saveUnitsForProject(
  projectId: string,
  units: UnitProperty[],
): void {
  inMemoryUnitsStore[projectId] = units;
  const storageKey = `devos_units_${projectId}`;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(storageKey, JSON.stringify(units));
    }
  } catch {
    /* ignore */
  }
  void saveRemoteState(storageKey, units);
}

// Per-tenant offline cache helpers (used only when server/DB is unreachable)
export function loadTenantActiveProjectId(tenantId: string): string {
  if (!tenantId || typeof localStorage === "undefined") return "";
  try {
    const raw = (localStorage.getItem(`devos_offline_active_project_v1_${tenantId}`) || "").trim();
    return raw.replace(/^"+|"+$/g, "").trim();
  } catch {
    return "";
  }
}

export function saveTenantActiveProjectId(tenantId: string, projectId: string): void {
  if (!tenantId || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(`devos_offline_active_project_v1_${tenantId}`, projectId);
  } catch {
    /* ignore */
  }
}

export function loadTenantOfflineProjects(tenantId: string): CompanyProject[] {
  if (!tenantId || typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(`devos_offline_projects_v1_${tenantId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTenantOfflineProjects(tenantId: string, projects: CompanyProject[]): void {
  if (!tenantId || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(`devos_offline_projects_v1_${tenantId}`, JSON.stringify(projects));
  } catch {
    /* ignore */
  }
}

export function loadTenantOfflineUnits(tenantId: string, projectId: string): UnitProperty[] {
  if (!tenantId || !projectId || typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(`devos_offline_units_v1_${tenantId}_${projectId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTenantOfflineUnits(
  tenantId: string,
  projectId: string,
  units: UnitProperty[],
): void {
  if (!tenantId || !projectId || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(`devos_offline_units_v1_${tenantId}_${projectId}`, JSON.stringify(units));
  } catch {
    /* ignore */
  }
}

export function hasPendingUnitsSync(tenantId: string, projectId: string): boolean {
  if (!tenantId || !projectId || typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(`devos_pending_units_sync_v1_${tenantId}_${projectId}`) === "1";
  } catch {
    return false;
  }
}

export function setPendingUnitsSync(tenantId: string, projectId: string, pending: boolean): void {
  if (!tenantId || !projectId || typeof localStorage === "undefined") return;
  try {
    const key = `devos_pending_units_sync_v1_${tenantId}_${projectId}`;
    if (pending) {
      localStorage.setItem(key, "1");
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    /* ignore */
  }
}
