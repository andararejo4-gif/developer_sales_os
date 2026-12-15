// ============================================================================
// JALUR PROYEK (PROJECT PIPELINE) COMPONENT - DEVELOPER SALES OS
// Visual sequential roadmap & permission-guarded stage controller
// ============================================================================

import { useEffect, useState } from "react";
import {
  FileText,
  Compass,
  TrendingUp,
  Calendar,
  BookOpen,
  MapPin,
  Globe,
  UploadCloud,
  CheckCircle2,
  Clock,
  RefreshCw,
  Eye,
  AlertCircle,
  X,
  ShieldCheck,
  Download,
  Layers,
  Plus,
  ExternalLink,
  Copy,
  Pencil,
} from "lucide-react";
import {
  type CompanyProject,
  getProjectCoordinates,
  type ProjectGpsLocation,
  updateProjectDocuments,
} from "../lib/projects/projects-data";
import { ManageClusterCoordsModal } from "./projects/ManageClusterCoordsModal";
import { loadAuthSession } from "../lib/auth/dummy-accounts";
import {
  canManageProjectStages,
  fetchProjectStageStates,
  generateProjectIntelligenceStages,
  saveProjectStageState,
  type ProjectStageKey,
  type ProjectStageState,
} from "../lib/projects/project-stages";

type ProjectDocType = "brosur" | "pricelist";
interface ProjectDocMeta {
  docType: ProjectDocType;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt?: string | null;
}
const PROJECT_DOC_MAX_BYTES = 15 * 1024 * 1024;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Gagal membaca berkas."));
    reader.readAsDataURL(file);
  });
}

export interface ProjectStageItem {
  key: string;
  order: number;
  title: string;
  description: string;
  isFree: boolean;
  phase: string;
  status: "COMPLETED" | "READY" | "LOCKED" | "IN_PROGRESS";
  version: number;
  icon: typeof FileText;
}

export const PIPELINE_STAGES: ProjectStageItem[] = [
  {
    key: "input",
    order: 1,
    title: "Input Dokumen Proyek",
    description:
      "Brosur/katalog, pricelist harga bertahap, koordinat GPS cluster, fasilitas.",
    isFree: true,
    phase: "Fase 1",
    status: "READY",
    version: 1,
    icon: UploadCloud,
  },
  {
    key: "surat_cinta_99",
    order: 2,
    title: "Surat Cinta Keunggulan",
    description:
      "Narasi editorial emosional & poin keunggulan faktual terkurasi sesuai data proyek (Gratis selamanya).",
    isFree: true,
    phase: "Fase 1",
    status: "READY",
    version: 1,
    icon: FileText,
  },
  {
    key: "riset_pasar",
    order: 3,
    title: "Riset Pasar & Analisis Kompetitor",
    description:
      "5 Persona target, fasilitas publik & kompetitor cincin radius 500m - 25km.",
    isFree: false,
    phase: "Fase 2",
    status: "READY",
    version: 1,
    icon: Compass,
  },
  {
    key: "target_penjualan",
    order: 4,
    title: "Target Penjualan 100% Sold Out",
    description:
      "Skenario kecepatan jual, reverse funnel leads, dan pembagian kuota per SE.",
    isFree: false,
    phase: "Fase 2",
    status: "READY",
    version: 1,
    icon: TrendingUp,
  },
  {
    key: "kalender_konten",
    order: 5,
    title: "Kalender Konten Media Sosial (30 Hari)",
    description:
      "Slot TOFU/MOFU/BOFU harian multi-platform untuk akun proyek & sales.",
    isFree: false,
    phase: "Fase 3",
    status: "READY",
    version: 1,
    icon: Calendar,
  },
  {
    key: "playbook",
    order: 6,
    title: "Playbook Sales (SE, TL, SM)",
    description:
      "SOP closing, penanganan keberatan, skrip follow-up, dan aturan eskalasi.",
    isFree: false,
    phase: "Fase 4",
    status: "READY",
    version: 1,
    icon: BookOpen,
  },
  {
    key: "rute_harian",
    order: 7,
    title: "Rute Harian & Kanvasing SE",
    description: "Pemetaan rute harian kanvasing B2B & titik keramaian per SE.",
    isFree: false,
    phase: "Fase 4",
    status: "READY",
    version: 1,
    icon: MapPin,
  },
  {
    key: "website_landing",
    order: 8,
    title: "Website Landing Page Proyek",
    description:
      "Landing page berkonversi tinggi dengan formulir lead terintegrasi CRM.",
    isFree: false,
    phase: "Fase 5",
    status: "READY",
    version: 1,
    icon: Globe,
  },
];

interface JalurProyekProps {
  projectName?: string;
  project?: CompanyProject;
  userRole?: string;
  isDemoMode?: boolean;
  variant?: "modal" | "page";
  onOpenStage?: (stageKey: string) => void;
  onOpenNewProject?: () => void;
  onProjectUpdated?: (projects: CompanyProject[]) => void;
  onClose?: () => void;
}

const STAGE_ICON_BY_KEY = new Map<string, typeof FileText>(
  PIPELINE_STAGES.map((s) => [s.key, s.icon])
);

function hydrateStageIcons(items: ProjectStageItem[]): ProjectStageItem[] {
  if (!Array.isArray(items)) return [];
  return items.map((s) => ({
    ...s,
    icon: STAGE_ICON_BY_KEY.get(s.key) || FileText,
  }));
}

function buildInitialStages(
  katalogFile?: string,
  pricelistFile?: string,
): ProjectStageItem[] {
  const hasDocs = Boolean(katalogFile?.trim() && pricelistFile?.trim());
  return PIPELINE_STAGES.map((s) => ({
    ...s,
    status: s.key === "input" && hasDocs ? ("COMPLETED" as const) : ("READY" as const),
  }));
}

export function JalurProyek({
  projectName = "The Park Townhouse Sukoharjo",
  project,
  userRole = "DIREKSI",
  isDemoMode = false,
  variant = "modal",
  onOpenStage,
  onProjectUpdated,
  onClose,
}: JalurProyekProps) {
  const projectId = project?.id || "the-park-sukoharjo";

  const [stages, setStages] = useState<ProjectStageItem[]>([]);

  useEffect(() => {
    setStages([]);
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    fetchProjectStageStates(projectId).then((states) => {
      if (cancelled) return;
      if (!states || states.length === 0) {
        setStages((prev) =>
          prev.length > 0
            ? prev
            : buildInitialStages(
                remoteDocs.brosur?.filename || project?.katalogFile,
                remoteDocs.pricelist?.filename || project?.pricelistFile,
              )
        );
        return;
      }
      const byKey = new Map<string, ProjectStageState>(
        states.map((state) => [state.stageKey, state])
      );
      setStages((prev) => {
        const base = hydrateStageIcons(prev);
        const source = base.length > 0 ? base : buildInitialStages();
        return source.map((stage) => {
          const server = byKey.get(stage.key);
          return server
            ? {
                ...stage,
                status: server.status,
                version: Number(server.version || stage.version),
              }
            : stage;
        });
      });
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [katalogFile, setKatalogFile] = useState<File | null>(null);
  const [pricelistFile, setPricelistFile] = useState<File | null>(null);
  const [remoteDocs, setRemoteDocs] = useState<
    Record<ProjectDocType, ProjectDocMeta | null>
  >({ brosur: null, pricelist: null });
  const [isSavingDocs, setIsSavingDocs] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setKatalogFile(null);
    setPricelistFile(null);
    const session = loadAuthSession();
    fetch(
      `/api/tenant/projects/documents?projectId=${encodeURIComponent(projectId)}`,
      {
        credentials: "include",
        headers: session?.token
          ? { Authorization: `Bearer ${session.token}` }
          : {},
      },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.ok) return;
        const next: Record<ProjectDocType, ProjectDocMeta | null> = {
          brosur: null,
          pricelist: null,
        };
        for (const doc of Array.isArray(json.documents) ? json.documents : []) {
          const docType =
            doc?.docType === "brosur" || doc?.docType === "pricelist"
              ? (doc.docType as ProjectDocType)
              : null;
          if (!docType) continue;
          next[docType] = {
            docType,
            filename: String(doc.filename || ""),
            mimeType: String(doc.mimeType || ""),
            sizeBytes: Number(doc.sizeBytes || 0),
            updatedAt: doc.updatedAt ?? null,
          };
        }
        setRemoteDocs(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId, project?.id]);

  const katalogInput =
    katalogFile?.name ||
    remoteDocs.brosur?.filename ||
    project?.katalogFile ||
    "";
  const pricelistInput =
    pricelistFile?.name ||
    remoteDocs.pricelist?.filename ||
    project?.pricelistFile ||
    "";
  const [isClusterCoordsModalOpen, setIsClusterCoordsModalOpen] =
    useState(false);
  const [editingClusterCoord, setEditingClusterCoord] =
    useState<ProjectGpsLocation | null>(null);
  const [projectCoords, setProjectCoords] = useState<ProjectGpsLocation[]>(() =>
    getProjectCoordinates(project),
  );

  useEffect(() => {
    setProjectCoords(getProjectCoordinates(project));
  }, [project]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [regeneratingKey, setRegeneratingKey] = useState<string | null>(null);

  const handleDownloadProjectDoc = async (kind: ProjectDocType) => {
    const label = kind === "brosur" ? "Brosur" : "Pricelist";
    if (remoteDocs[kind]) {
      try {
        const session = loadAuthSession();
        const res = await fetch(
          `/api/tenant/projects/documents/download?projectId=${encodeURIComponent(projectId)}&docType=${kind}`,
          {
            credentials: "include",
            headers: session?.token
              ? { Authorization: `Bearer ${session.token}` }
              : {},
          },
        );
        if (!res.ok) throw new Error("download gagal");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = remoteDocs[kind]?.filename || `${kind}_${projectId}`;
        a.click();
        URL.revokeObjectURL(url);
        setToastMessage(`Mengunduh ${label} ${projectName}...`);
        return;
      } catch {
        setToastMessage(
          `Gagal mengunduh ${label} dari server. Coba lagi atau unggah ulang.`,
        );
        return;
      }
    }
    const fileName =
      kind === "brosur"
        ? project?.katalogFile || `brosur_${projectId}.txt`
        : project?.pricelistFile || `pricelist_${projectId}.csv`;
    const content =
      kind === "brosur"
        ? `BROSUR RESMI PROYEK\nNama Proyek: ${projectName}\nTipe: ${project?.tipe || "-"}\nLokasi: ${project?.lokasi || "-"}\nTotal Unit: ${project?.totalUnit || 0}\nKisaran Harga: ${project?.kisaranHarga || "-"}\nDeskripsi: ${project?.deskripsi || "-"}\n`
        : `PRICELIST RESMI PROYEK\nProyek,${projectName}\nTipe,${project?.tipe || "-"}\nLokasi,${project?.lokasi || "-"}\nTotal Unit,${project?.totalUnit || 0}\nKisaran Harga,${project?.kisaranHarga || "-"}\n`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName.replace(/\.(pdf|xlsx)$/i, kind === "brosur" ? ".txt" : ".csv");
    a.click();
    URL.revokeObjectURL(url);
    setToastMessage(`Mengunduh ${label} ${projectName}...`);
  };

  // Hanya SM, ADMIN, dan DIREKSI yang boleh mengisi/mengubah tahap proyek.
  const canManageProject = canManageProjectStages(userRole);

  const handleStageClick = (stage: ProjectStageItem) => {
    if (stage.status === "LOCKED") {
      setToastMessage("Tahap ini masih terkunci.");
      return;
    }
    if (stage.key === "input") {
      setShowDocumentModal(true);
      return;
    }
    if (onOpenStage) {
      onOpenStage(stage.key);
    } else {
      setToastMessage(`Membuka ${stage.title}`);
    }
  };

  const handleMarkStageComplete = (stageKey: string) => {
    if (!canManageProject) {
      setToastMessage("Hanya SM, ADMIN, dan DIREKSI yang dapat mengubah tahap proyek.");
      return;
    }
    setStages((prev) =>
      prev.map((stage) =>
        stage.key === stageKey ? { ...stage, status: "COMPLETED" as const } : stage,
      ),
    );
    void saveProjectStageState(projectId, stageKey as ProjectStageKey, {
      status: "COMPLETED",
    });
    setToastMessage("Tahap ditandai selesai.");
  };

  const handleInisialisasiJalur = () => {
    if (!canManageProject) {
      setToastMessage(
        "Akses ditolak: Hanya Direksi dan Sales Manager yang dapat menginisialisasi jalur proyek.",
      );
      return;
    }
    const initialStages = buildInitialStages(katalogInput, pricelistInput);
    setStages(initialStages);
    for (const stage of initialStages) {
      void saveProjectStageState(projectId, stage.key as ProjectStageKey, {
        status: stage.status,
      });
    }
    setToastMessage(
      katalogInput.trim() && pricelistInput.trim()
        ? `Jalur proyek untuk ${projectName} berhasil diaktifkan!`
        : `Jalur proyek ${projectName} diinisialisasi. Unggah Brosur & Pricelist di Tahap 1 untuk menandai Selesai.`,
    );
  };

  const handleResetJalur = () => {
    if (!canManageProject) return;
    const freshStages = buildInitialStages(katalogInput, pricelistInput);
    setStages(freshStages);
    for (const stage of freshStages) {
      void saveProjectStageState(projectId, stage.key as ProjectStageKey, {
        status: stage.status,
        payload: {},
      });
    }
    setToastMessage(`Jalur proyek ${projectName} diinisialisasi ulang.`);
  };

  const handleSaveProjectDocs = async () => {
    if (!canManageProject) {
      setToastMessage(
        "Akses ditolak: Hanya Direksi dan Sales Manager yang dapat memperbarui dokumen proyek.",
      );
      return;
    }

    const uploads: Array<{ docType: ProjectDocType; file: File }> = [];
    if (katalogFile) uploads.push({ docType: "brosur", file: katalogFile });
    if (pricelistFile) uploads.push({ docType: "pricelist", file: pricelistFile });

    if (uploads.length > 0) {
      setIsSavingDocs(true);
      const session = loadAuthSession();
      try {
        for (const { docType, file } of uploads) {
          if (file.size > PROJECT_DOC_MAX_BYTES) {
            setToastMessage(
              `Ukuran ${file.name} melebihi 15 MB. Perkecil berkas lalu unggah lagi.`,
            );
            return;
          }
          const contentBase64 = await fileToBase64(file);
          const res = await fetch("/api/tenant/projects/documents", {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              ...(session?.token
                ? { Authorization: `Bearer ${session.token}` }
                : {}),
            },
            body: JSON.stringify({
              projectId,
              docType,
              filename: file.name,
              mimeType: file.type || "application/octet-stream",
              contentBase64,
            }),
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok || !json.ok) {
            setToastMessage(
              json.error || `Gagal mengunggah ${file.name} ke server.`,
            );
            return;
          }
          const savedDoc = json.document as ProjectDocMeta | undefined;
          setRemoteDocs((prev) => ({
            ...prev,
            [docType]:
              savedDoc || {
                docType,
                filename: file.name,
                mimeType: file.type || "application/octet-stream",
                sizeBytes: file.size,
              },
          }));
        }
      } catch {
        setToastMessage("Gagal mengunggah dokumen. Periksa koneksi lalu coba lagi.");
        return;
      } finally {
        setIsSavingDocs(false);
      }
    }

    const nextKatalog =
      katalogFile?.name || remoteDocs.brosur?.filename || project?.katalogFile || "";
    const nextPricelist =
      pricelistFile?.name ||
      remoteDocs.pricelist?.filename ||
      project?.pricelistFile ||
      "";
    const updatedProjects = updateProjectDocuments(projectId, {
      katalogFile: nextKatalog,
      pricelistFile: nextPricelist,
    });
    const hasCurrentInUpdated = updatedProjects.some((p) => p.id === projectId);
    const syncedList = hasCurrentInUpdated
      ? updatedProjects
      : project
        ? [
            ...updatedProjects,
            {
              ...project,
              katalogFile: nextKatalog,
              pricelistFile: nextPricelist,
              titikKoordinatList: projectCoords,
            },
          ]
        : updatedProjects;
    onProjectUpdated?.(syncedList);
    setKatalogFile(null);
    setPricelistFile(null);

    const hasBothDocs = Boolean(nextKatalog && nextPricelist);
    void saveProjectStageState(projectId, "input", {
      status: hasBothDocs ? "COMPLETED" : "READY",
      payload: { katalogFile: nextKatalog, pricelistFile: nextPricelist },
    });

    setStages((prev) => {
      const base =
        prev.length > 0
          ? prev
          : buildInitialStages(nextKatalog, nextPricelist);
      return base.map((s) =>
        s.key === "input"
          ? {
              ...s,
              status: hasBothDocs ? ("COMPLETED" as const) : ("READY" as const),
            }
          : s,
      );
    });
    setShowDocumentModal(false);
    setToastMessage(
      hasBothDocs
        ? "Dokumen & GPS tersimpan! Penyusunan Surat Cinta, Riset Pasar, Kalender, Playbook & Rute Harian berjalan di latar belakang."
        : "Dokumen tersimpan. Lengkapi Brosur & Pricelist agar seluruh 5 tahap otomatis dibuat AI.",
    );

    if (hasBothDocs) {
      void generateProjectIntelligenceStages(projectId)
        .then((gen) => {
          if (!gen.ok) return;
          setStages((prev) => {
            const base =
              prev.length > 0
                ? prev
                : buildInitialStages(nextKatalog, nextPricelist);
            return base.map((s) => {
              if (s.key === "surat_cinta_99" && gen.suratCinta) {
                return { ...s, status: "COMPLETED" as const, version: gen.suratCinta.version };
              }
              if (s.key === "riset_pasar" && gen.risetPasar) {
                return { ...s, status: "COMPLETED" as const, version: gen.risetPasar.version };
              }
              if (s.key === "kalender_konten" && gen.kalenderKonten) {
                return { ...s, status: "COMPLETED" as const, version: gen.kalenderKonten.version };
              }
              if (s.key === "playbook" && gen.playbook) {
                return { ...s, status: "COMPLETED" as const, version: gen.playbook.version };
              }
              if (s.key === "rute_harian" && gen.ruteHarian) {
                return { ...s, status: "COMPLETED" as const, version: gen.ruteHarian.version };
              }
              return s;
            });
          });
          setToastMessage(
            `Dokumen & 5 tahap AI selesai disusun (${gen.poisCount || 0} fasilitas sekitar).`,
          );
        })
        .catch(() => {});
    }
  };

  const handleRegenerateStage = (stageKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManageProject) {
      setToastMessage(
        "Akses ditolak: Hanya Direksi dan Sales Manager yang dapat me-regenerate tahap proyek.",
      );
      return;
    }

    setRegeneratingKey(stageKey);
    if (
      stageKey === "surat_cinta_99" ||
      stageKey === "riset_pasar" ||
      stageKey === "kalender_konten" ||
      stageKey === "playbook" ||
      stageKey === "rute_harian"
    ) {
      void generateProjectIntelligenceStages(projectId, [stageKey]).then((gen) => {
        if (gen.ok) {
          const nextVer =
            stageKey === "surat_cinta_99"
              ? gen.suratCinta?.version
              : stageKey === "riset_pasar"
                ? gen.risetPasar?.version
                : stageKey === "kalender_konten"
                  ? gen.kalenderKonten?.version
                  : stageKey === "playbook"
                    ? gen.playbook?.version
                    : gen.ruteHarian?.version;
          setStages((prev) =>
            prev.map((s) =>
              s.key === stageKey
                ? { ...s, version: nextVer || s.version + 1, status: "COMPLETED" as const }
                : s,
            ),
          );
          setToastMessage(
            `Tahap ${stageKey} berhasil di-generate ulang dari dokumen & GPS (${gen.poisCount || 0} fasilitas).`,
          );
        } else {
          setToastMessage(gen.error || "Gagal generate ulang dari dokumen & GPS.");
        }
        setRegeneratingKey(null);
      });
      return;
    }
    window.setTimeout(() => {
      setStages((prev) =>
        prev.map((s) =>
          s.key === stageKey
            ? { ...s, version: s.version + 1, status: "COMPLETED" as const }
            : s,
        ),
      );
      void saveProjectStageState(projectId, stageKey as ProjectStageKey, {
        status: "COMPLETED",
        bumpVersion: true,
      }).then((state) => {
        if (!state) return;
        setStages((prev) =>
          prev.map((stage) =>
            stage.key === stageKey
              ? { ...stage, status: state.status, version: state.version }
              : stage,
          ),
        );
      });
      setRegeneratingKey(null);
      setToastMessage(`Tahap ${stageKey} berhasil di-regenerate ke versi baru!`);
    }, 650);
  };

  const outerClass =
    variant === "page"
      ? "w-full"
      : "fixed inset-0 z-50 overflow-y-auto bg-espresso/70 backdrop-blur-sm flex justify-center p-3 md:p-6 animate-in fade-in duration-200";
  const cardClass =
    variant === "page"
      ? "bg-white rounded-2xl border border-warmborder w-full flex flex-col overflow-hidden shadow-xs"
      : "bg-white rounded-3xl shadow-2xl border border-warmborder w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden";

  return (
    <div className={outerClass}>
      <div className={cardClass}>
        {/* Header */}
        <div className="px-4 py-4 sm:px-6 sm:py-5 bg-sandstone/60 border-b border-warmborder flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-terracotta text-white shrink-0">
                  Jalur Proyek
                </span>
                <h2 className="text-base sm:text-xl font-extrabold text-espresso leading-snug">
                  {projectName}
                </h2>
                {isDemoMode && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                    Demo
                  </span>
                )}
              </div>
              <p className="text-xs text-warmmuted mt-1 leading-relaxed">
                Alur berurutan 8 tahap pemasaran &amp; penjualan. Tiap tahap
                menjadi masukan tahap berikutnya.
              </p>
            </div>
            {variant === "modal" && onClose && (
              <button
                onClick={onClose}
                aria-label="Tutup Jalur Proyek"
                className="sm:hidden size-10 rounded-xl hover:bg-sandstone text-warmmuted hover:text-espresso flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="size-5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {stages.length > 0 && canManageProject && (
              <button
                type="button"
                onClick={handleResetJalur}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-sandstone text-espresso border border-warmborder text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Inisialisasi ulang status tahap proyek"
              >
                <RefreshCw className="size-3.5" />
                <span>Inisialisasi Ulang</span>
              </button>
            )}
            {variant === "modal" && onClose && (
              <button
                onClick={onClose}
                aria-label="Tutup Jalur Proyek"
                className="hidden sm:flex size-9 rounded-xl hover:bg-sandstone text-warmmuted hover:text-espresso items-center justify-center transition-colors cursor-pointer ml-1"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        </div>

        {/* Permission Notice Banner for SE & TL */}
        {!canManageProject && (
          <div className="bg-amber-50 px-6 py-2.5 border-b border-amber-200 flex items-center gap-2 text-xs text-amber-900 shrink-0">
            <AlertCircle className="size-4 text-amber-700 shrink-0" />
            <span>
              Mode Read-Only ({userRole}): Anda dapat melihat hasil tahap proyek
              yang ditugaskan. Pembuatan dan regenerasi proyek dikelola oleh
              Direksi & Sales Manager.
            </span>
          </div>
        )}

        {/* Gerbang Kesiapan G0-G3 (Blueprint v1.2 Bab 05) - Hanya muncul jika jalur sudah diinisialisasi */}
        {stages.length > 0 && (
          <div className="bg-sandstone/70 border-b border-warmborder px-6 py-3 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-espresso/70">
                Gerbang Kesiapan Operasional (Readiness Gates)
              </span>
              <span className="text-[11px] text-warmmuted">
                Keluaran sebelum gerbang lulus berstatus{" "}
                <strong className="text-espresso">
                  draf &amp; simulasi internal
                </strong>
                .
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2 rounded-lg bg-surface border border-warmborder flex items-center gap-2">
                <span
                  className={`size-2 rounded-full shrink-0 ${
                    stages[0]?.status === "COMPLETED"
                      ? "bg-emerald-500 animate-pulse"
                      : "bg-amber-400"
                  }`}
                />
                <div>
                  <p className="font-bold text-xs text-espresso">
                    G0 · Draft-ready
                  </p>
                  <p
                    className={`text-[10px] font-medium ${
                      stages[0]?.status === "COMPLETED"
                        ? "text-emerald-700"
                        : "text-warmmuted"
                    }`}
                  >
                    {stages[0]?.status === "COMPLETED"
                      ? "Lolos (Dokumen Lengkap)"
                      : "Menunggu Brosur & Pricelist"}
                  </p>
                </div>
              </div>
              <div className="p-2 rounded-lg bg-surface border border-warmborder flex items-center gap-2">
                <span className="size-2 rounded-full bg-amber-400 shrink-0" />
                <div>
                  <p className="font-bold text-xs text-espresso">
                    G1 · Publish-ready
                  </p>
                  <p className="text-[10px] text-warmmuted">
                    Perlu PIC Approval
                  </p>
                </div>
              </div>
              <div className="p-2 rounded-lg bg-surface border border-warmborder flex items-center gap-2">
                <span className="size-2 rounded-full bg-slate-300 shrink-0" />
                <div>
                  <p className="font-bold text-xs text-espresso">
                    G2 · Demand-ready
                  </p>
                  <p className="text-[10px] text-warmmuted">
                    Iklan &amp; WA Mandat
                  </p>
                </div>
              </div>
              <div className="p-2 rounded-lg bg-surface border border-warmborder flex items-center gap-2">
                <span className="size-2 rounded-full bg-slate-300 shrink-0" />
                <div>
                  <p className="font-bold text-xs text-espresso">
                    G3 · Transaction
                  </p>
                  <p className="text-[10px] text-warmmuted">
                    Rekening Resmi Sah
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sub-menu Navigasi Cepat & Unduh Dokumen */}
        <div className="px-4 py-2.5 sm:px-6 bg-white border-b border-warmborder flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
            {[
              { key: "input", label: "Input Dokumen" },
              { key: "surat_cinta_99", label: "Surat Cinta" },
              { key: "riset_pasar", label: "Riset Pasar" },
              { key: "target_penjualan", label: "Target Penjualan" },
              { key: "kalender_konten", label: "Kalender Konten" },
              { key: "playbook", label: "Playbook" },
              { key: "rute_harian", label: "Rute Harian" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === "input") setShowDocumentModal(true);
                  else onOpenStage?.(item.key);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-sandstone/70 hover:bg-terracotta hover:text-white text-espresso font-bold whitespace-nowrap transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadProjectDoc("brosur")}
              className="px-2.5 py-1.5 rounded-lg border border-warmborder bg-sandstone/40 hover:bg-sandstone text-espresso font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="size-3 text-terracotta" />
              <span>Brosur</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadProjectDoc("pricelist")}
              className="px-2.5 py-1.5 rounded-lg border border-warmborder bg-sandstone/40 hover:bg-sandstone text-espresso font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="size-3 text-olive" />
              <span>Pricelist</span>
            </button>
          </div>
        </div>

        {/* Content Stages Timeline */}
        <div className="p-6 overflow-y-auto flex-1 bg-sandstone space-y-4">
          {stages.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-dashed border-warmborder space-y-4 my-4">
              <div className="size-16 rounded-2xl bg-sandstone text-warmmuted grid place-items-center mx-auto">
                <Layers className="size-8 text-warmmuted" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-espresso">
                  Belum ada jalur proyek
                </h3>
                <p className="text-xs text-warmmuted mt-1 max-w-md mx-auto leading-relaxed">
                  Jalur 8 tahap kesiapan pemasaran &amp; penjualan belum dibuat
                  untuk <strong>{projectName}</strong>.
                </p>
              </div>
              {canManageProject && (
                <button
                  type="button"
                  onClick={handleInisialisasiJalur}
                  className="px-4 py-2.5 rounded-xl bg-terracotta text-white text-xs font-bold hover:bg-terracotta/90 cursor-pointer shadow-xs inline-flex items-center gap-2"
                >
                  <Plus className="size-4" /> Inisialisasi Jalur Proyek
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {stages.map((stage) => {
                const Icon = STAGE_ICON_BY_KEY.get(stage.key) || FileText;
                const isCompleted = stage.status === "COMPLETED";
                const isReady = stage.status === "READY";

                return (
                  <div
                    key={stage.key}
                    onClick={() => handleStageClick(stage)}
                    className={`p-4 md:p-5 rounded-2xl border transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isCompleted
                        ? "bg-white border-warmborder hover:border-terracotta/60 shadow-sm"
                        : isReady
                          ? "bg-white/80 border-dashed border-warmborder hover:bg-white"
                          : "bg-sandstone/30 border-warmborder/40 opacity-60 cursor-not-allowed"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`size-11 rounded-2xl flex items-center justify-center shrink-0 font-extrabold text-sm ${
                          isCompleted
                            ? "bg-terracotta text-white shadow-sm"
                            : isReady
                              ? "bg-sandstone text-espresso border border-warmborder"
                              : "bg-warmborder text-warmmuted"
                        }`}
                      >
                        <Icon className="size-5" />
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-extrabold text-warmmuted">
                            Tahap {stage.order}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.2 rounded-full bg-sandstone text-espresso">
                            {stage.phase}
                          </span>
                          {stage.isFree && (
                            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-lime-100 text-olive">
                              GRATIS
                            </span>
                          )}
                          {isCompleted && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-terracotta border border-amber-200">
                              v{stage.version}
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-extrabold text-espresso mt-0.5">
                          {stage.title}
                        </h4>
                        <p className="text-xs text-warmmuted mt-0.5 max-w-xl">
                          {stage.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                      {isCompleted ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-olive bg-lime-50 px-2.5 py-1 rounded-xl border border-lime-200">
                          <CheckCircle2 className="size-3.5" />
                          Selesai
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-bold text-warmmuted bg-sandstone px-2.5 py-1 rounded-xl">
                          <Clock className="size-3.5" />
                          Siap Dibuat
                        </span>
                      )}

                      {canManageProject && !isCompleted && stage.key !== "input" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMarkStageComplete(stage.key);
                          }}
                          title="Tandai Tahap Selesai"
                          className="px-2.5 py-2 rounded-xl bg-lime-50 hover:bg-lime-100 text-olive text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer border border-lime-200"
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span className="hidden sm:inline">Selesai</span>
                        </button>
                      )}

                      {canManageProject && isCompleted && (
                        <button
                          onClick={(e) => handleRegenerateStage(stage.key, e)}
                          disabled={regeneratingKey === stage.key}
                          title="Regenerate Versi Baru"
                          className="p-2 rounded-xl bg-sandstone hover:bg-warmborder text-espresso text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer border border-warmborder disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`size-3.5 ${regeneratingKey === stage.key ? "animate-spin text-terracotta" : ""}`}
                          />
                          <span className="hidden sm:inline">
                            {regeneratingKey === stage.key ? "Proses..." : "Regen"}
                          </span>
                        </button>
                      )}

                      <button className="px-3 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm">
                        <Eye className="size-3.5" />
                        <span>Buka</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Lihat Dokumen & Parameter Proyek (Tahap 1) */}
        {showDocumentModal && (
          <div className="fixed inset-0 z-60 bg-espresso/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl p-5 sm:p-7 border border-warmborder max-w-xl w-full shadow-2xl space-y-5 animate-in zoom-in-95 my-auto">
              <div className="flex items-center justify-between border-b border-warmborder pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-terracotta/10 text-terracotta">
                    <UploadCloud className="size-5" />
                  </span>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-espresso">
                      Dokumen &amp; Parameter Proyek
                    </h3>
                    <p className="text-[11px] text-warmmuted">
                      {project?.nama || projectName} · Maks. ukuran berkas <strong>15 MB</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDocumentModal(false)}
                  className="text-warmmuted hover:text-espresso p-1.5 rounded-xl hover:bg-sandstone cursor-pointer shrink-0"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                {/* 1. Berkas Brosur / Katalog */}
                <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-espresso flex items-center gap-1.5">
                      <FileText className="size-4 text-terracotta" />
                      <span>Brosur / Katalog Proyek</span>
                    </span>
                    {katalogInput.trim() ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-olive flex items-center gap-1">
                        <ShieldCheck className="size-3" /> Terunggah
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 flex items-center gap-1">
                        <Clock className="size-3" /> Belum diunggah
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2.5 bg-white rounded-xl border border-warmborder">
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-espresso truncate font-mono text-[11px]">
                        {katalogInput.trim() || "Belum ada berkas brosur"}
                      </p>
                      <p className="text-[10px] text-warmmuted mt-0.5">
                        Denah arsitektur, fasad 3D &amp; spesifikasi · PDF/PNG/JPG/WEBP (Maks. 15 MB)
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManageProject && (
                        <label className="px-2.5 py-1.5 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer">
                          <UploadCloud className="size-3" />
                          <span>{katalogInput.trim() ? "Ganti" : "Unggah"}</span>
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.currentTarget.value = "";
                              if (!file) return;
                              if (file.size > PROJECT_DOC_MAX_BYTES) {
                                setToastMessage(
                                  `Ukuran ${file.name} melebihi 15 MB. Perkecil berkas lalu unggah lagi.`,
                                );
                                return;
                              }
                              setKatalogFile(file);
                            }}
                          />
                        </label>
                      )}
                      {katalogInput.trim() && (
                        <button
                          type="button"
                          onClick={() => handleDownloadProjectDoc("brosur")}
                          className="px-2.5 py-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-bold text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Download className="size-3" /> Unduh
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Berkas Pricelist & Skema Bertahap */}
                <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-espresso flex items-center gap-1.5">
                      <TrendingUp className="size-4 text-terracotta" />
                      <span>Pricelist &amp; Skema Bertahap</span>
                    </span>
                    {pricelistInput.trim() ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-olive flex items-center gap-1">
                        <ShieldCheck className="size-3" />{" "}
                        {project?.totalUnit || 30} Unit Terdaftar
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 flex items-center gap-1">
                        <Clock className="size-3" /> Belum diunggah
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2.5 bg-white rounded-xl border border-warmborder">
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-espresso truncate font-mono text-[11px]">
                        {pricelistInput.trim() || "Belum ada berkas pricelist"}
                      </p>
                      <p className="text-[10px] text-warmmuted mt-0.5">
                        Harga: {project?.kisaranHarga || "Rp 450 Jt - Rp 1 M"} · XLSX/CSV/PDF (Maks. 15 MB)
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManageProject && (
                        <label className="px-2.5 py-1.5 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer">
                          <UploadCloud className="size-3" />
                          <span>
                            {pricelistInput.trim() ? "Ganti" : "Unggah"}
                          </span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv,.pdf"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.currentTarget.value = "";
                              if (!file) return;
                              if (file.size > PROJECT_DOC_MAX_BYTES) {
                                setToastMessage(
                                  `Ukuran ${file.name} melebihi 15 MB. Perkecil berkas lalu unggah lagi.`,
                                );
                                return;
                              }
                              setPricelistFile(file);
                            }}
                          />
                        </label>
                      )}
                      {pricelistInput.trim() && (
                        <button
                          type="button"
                          onClick={() => handleDownloadProjectDoc("pricelist")}
                          className="px-2.5 py-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-bold text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Download className="size-3" /> Unduh
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Parameter Geospatial & Akses Multi-Cluster */}
                <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-espresso flex items-center gap-1.5 text-xs">
                      <MapPin className="size-4 text-terracotta" />
                      <span>
                        Titik Koordinat GPS Multi-Cluster (
                        {projectCoords.length} Titik)
                      </span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-terracotta">
                        Radius {project?.radiusKm || 25} km
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClusterCoord(null);
                          setIsClusterCoordsModalOpen(true);
                        }}
                        className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-terracotta text-white hover:bg-terracotta/90 cursor-pointer shadow-2xs flex items-center gap-1 transition-colors"
                      >
                        <Plus className="size-3" />
                        <span>Kelola Multi Titik Cluster</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {projectCoords.map((loc, idx) => {
                      const mapsUrl = `https://www.google.com/maps?q=${encodeURIComponent(loc.koordinat)}`;
                      return (
                        <div
                          key={loc.id || idx}
                          className="p-2.5 bg-white rounded-xl border border-warmborder flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="size-5 rounded-full bg-sandstone text-espresso text-[9px] font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-espresso text-[11px]">
                                  {loc.namaCluster}
                                </span>
                                {loc.isPrimary && (
                                  <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-terracotta text-white">
                                    Utama
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 font-mono text-[10px] text-warmmuted">
                                <span>{loc.koordinat}</span>
                                {loc.keterangan && (
                                  <>
                                    <span>&middot;</span>
                                    <span className="font-sans text-[10px] text-espresso italic">
                                      {loc.keterangan}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingClusterCoord(loc);
                                setIsClusterCoordsModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg hover:bg-sandstone text-warmmuted hover:text-espresso cursor-pointer transition-colors"
                              title="Edit Titik Koordinat"
                              aria-label={`Edit ${loc.namaCluster}`}
                            >
                              <Pencil className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(loc.koordinat);
                                setToastMessage(
                                  `Koordinat ${loc.namaCluster} disalin!`,
                                );
                              }}
                              className="p-1.5 rounded-lg hover:bg-sandstone text-warmmuted hover:text-espresso cursor-pointer transition-colors"
                              title="Salin Koordinat"
                            >
                              <Copy className="size-3" />
                            </button>
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg hover:bg-sandstone text-terracotta cursor-pointer transition-colors"
                              title="Buka di Google Maps"
                            >
                              <ExternalLink className="size-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-2.5 bg-white rounded-xl border border-warmborder flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div>
                      <span className="text-warmmuted">Lokasi Wilayah: </span>
                      <strong className="text-espresso">
                        {project?.lokasi || "Belum diatur"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-warmmuted">Tipe Hunian: </span>
                      <strong className="text-terracotta">
                        {project?.tipe || "Mewah"}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* 4. Readiness Summary */}
                {katalogInput.trim() && pricelistInput.trim() ? (
                  <div className="p-3 rounded-xl bg-lime-50 border border-lime-200 text-olive flex items-start gap-2 text-[11px]">
                    <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                    <span>
                      Seluruh dokumen proyek telah diunggah dan memenuhi{" "}
                      <strong>Gerbang G0 (Draft-ready)</strong>. Siap
                      dilanjutkan ke tahap Surat Cinta, Riset Pasar, dan Target
                      Penjualan.
                    </span>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2 text-[11px]">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span>
                      Unggah <strong>Brosur / Katalog</strong> dan{" "}
                      <strong>Pricelist</strong> lalu klik{" "}
                      <strong>Simpan Dokumen</strong> agar Tahap 1 berstatus{" "}
                      <strong>Selesai</strong>.
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDocumentModal(false)}
                  className="px-4 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-espresso font-bold text-xs cursor-pointer"
                >
                  Tutup
                </button>
                {canManageProject && (
                  <button
                    type="button"
                    onClick={handleSaveProjectDocs}
                    disabled={isSavingDocs}
                    className="px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs cursor-pointer shadow-sm inline-flex items-center gap-1.5"
                  >
                    {isSavingDocs && (
                      <RefreshCw className="size-3.5 animate-spin" />
                    )}
                    {isSavingDocs ? "Mengunggah..." : "Simpan Dokumen"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal Kelola Multi Titik Koordinat Cluster */}
        {project && (
          <ManageClusterCoordsModal
            isOpen={isClusterCoordsModalOpen}
            onClose={() => {
              setIsClusterCoordsModalOpen(false);
              setEditingClusterCoord(null);
            }}
            project={project}
            initialEditCoord={editingClusterCoord}
            onCoordinatesUpdated={(updatedList) => {
              setProjectCoords(updatedList);
              const primaryLoc = updatedList.find((l) => l.isPrimary) || updatedList[0];
              onProjectUpdated?.([
                {
                  ...project,
                  titikKoordinatList: updatedList,
                  ...(primaryLoc ? { koordinatGps: primaryLoc.koordinat } : {}),
                },
              ]);
              setToastMessage("Titik koordinat cluster berhasil diperbarui.");
            }}
          />
        )}

        {/* Toast */}
        {toastMessage && (
          <div className="px-6 py-2.5 bg-espresso text-white text-xs font-medium flex items-center justify-between shrink-0">
            <span>{toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              className="text-amber-400 font-bold hover:underline"
            >
              Tutup
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
