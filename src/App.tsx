import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AfterPageLoad, beginPageLoad, PageFallback } from './components/ui/WorkspaceLoading';
import { hydrateAllRemoteState } from './lib/db/remote-state';
import type { ItAdminSection } from './components/superadmin/ItCommandCenterDashboard';
import {
  RoleNotificationBell,
  buildRoleGreetingAndNotifications,
  type RoleNotifAction,
} from './components/RoleNotificationCenter';

const PublicHomepageV3 = lazy(() => import('./components/v3/PublicHomepageV3').then((m) => ({ default: m.PublicHomepageV3 })));
import { LoginPage } from './components/auth/LoginPage';
const CustomerPortalPage = lazy(() => import('./components/portal/CustomerPortalPage').then((m) => ({ default: m.CustomerPortalPage })));
const BankDashboardPage = lazy(() => import('./components/bank/BankDashboardPage').then((m) => ({ default: m.BankDashboardPage })));
const AddSeModal = lazy(() => import('./components/AddSeModal').then((m) => ({ default: m.AddSeModal })));
const MarketResearchViewer = lazy(() => import('./components/MarketResearchViewer').then((m) => ({ default: m.MarketResearchViewer })));
const SalesTargetViewer = lazy(() => import('./components/SalesTargetViewer').then((m) => ({ default: m.SalesTargetViewer })));
const JalurProyek = lazy(() => import('./components/JalurProyek').then((m) => ({ default: m.JalurProyek })));
const ContentCalendarViewer = lazy(() => import('./components/ContentCalendarViewer').then((m) => ({ default: m.ContentCalendarViewer })));
const KnowledgeBaseViewer = lazy(() => import('./components/KnowledgeBaseViewer').then((m) => ({ default: m.KnowledgeBaseViewer })));
const LoveLetterViewerModal = lazy(() => import('./components/LoveLetterViewerModal').then((m) => ({ default: m.LoveLetterViewerModal })));
const PlaybookViewer = lazy(() => import('./components/PlaybookViewer').then((m) => ({ default: m.PlaybookViewer })));
const DailyRouteViewer = lazy(() => import('./components/DailyRouteViewer').then((m) => ({ default: m.DailyRouteViewer })));
const ProjectWebsitePreview = lazy(() => import('./components/ProjectWebsitePreview').then((m) => ({ default: m.ProjectWebsitePreview })));
const PublicProjectSitePage = lazy(() => import('./components/PublicProjectSitePage').then((m) => ({ default: m.PublicProjectSitePage })));
const PaymentCheckoutPage = lazy(() => import('./components/PaymentCheckoutPage').then((m) => ({ default: m.PaymentCheckoutPage })));
const OnboardingRegistrationPage = lazy(() => import('./components/OnboardingRegistrationPage').then((m) => ({ default: m.OnboardingRegistrationPage })));
const ProfilePage = lazy(() => import('./components/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const CrmPipelineView = lazy(() => import('./components/CrmPipelineView').then((m) => ({ default: m.CrmPipelineView })));
const CommissionSettingsModal = lazy(() => import('./components/CommissionSettingsModal').then((m) => ({ default: m.CommissionSettingsModal })));
const SuperadminPanel = lazy(() => import('./components/SuperadminPanel').then((m) => ({ default: m.SuperadminPanel })));
const PlatformExecutiveDashboard = lazy(() => import('./components/superadmin/PlatformExecutiveDashboard').then((m) => ({ default: m.PlatformExecutiveDashboard })));
const ItCommandCenterDashboard = lazy(() => import('./components/superadmin/ItCommandCenterDashboard').then((m) => ({ default: m.ItCommandCenterDashboard })));
const FieldOpsModal = lazy(() => import('./components/FieldOpsModal').then((m) => ({ default: m.FieldOpsModal })));
const PipelinePage = lazy(() => import('./components/PipelinePage').then((m) => ({ default: m.PipelinePage })));
const CompanyBankAccountsModal = lazy(() => import('./components/company/CompanyBankAccountsModal').then((m) => ({ default: m.CompanyBankAccountsModal })));
const CompanyAuditLogsModal = lazy(() => import('./components/company/CompanyAuditLogsModal').then((m) => ({ default: m.CompanyAuditLogsModal })));
import { MobileBottomNav, type MobileNavTab } from './components/mobile/MobileBottomNav';
import { MobileMoreSheet } from './components/mobile/MobileMoreSheet';
import { calculateSalesTargetPlan } from './lib/sales-target/calculator';
import type { ScenarioType } from './lib/sales-target/types';
import {
  SeMobileActionCard,
  SeMobileScorecardList,
} from './components/mobile/SeMobileViews';
import { ReminderPopups } from './components/ReminderPopups';
import { SeKpiGauge, SeAnimNumber, SeAnimBar } from './components/se/SeKpiGauge';
import {
  SeNotificationBell,
  buildSeRealtimeNotifications,
  type SeNotifTarget,
} from './components/se/SeNotificationCenter';
import {
  exportDailyReportExcel,
  exportDailyReportPdf,
} from './lib/exporters/daily-report-exporter';
const SmDailyReportPanel = lazy(() => import('./components/SmDailyReportPanel').then((m) => ({ default: m.SmDailyReportPanel })));
const SmSeKpiBoard = lazy(() => import('./components/sm/SmSeKpiBoard').then((m) => ({ default: m.SmSeKpiBoard })));
const SeDailyReportDetailPanel = lazy(() => import('./components/SeDailyReportDetailPanel').then((m) => ({ default: m.SeDailyReportDetailPanel })));
const PermissionMatrixPanel = lazy(() => import('./components/superadmin/PermissionMatrixPanel').then((m) => ({ default: m.PermissionMatrixPanel })));
import { PlaybookDailyChecklist } from './components/PlaybookDailyChecklist';
import { OrgTeamCodeCard } from './components/OrgTeamCodeCard';
import {
  loadAuthSession,
  logoutFromServer,
  saveAuthSession,
  saveImpersonatorBackup,
  loadImpersonatorBackup,
  clearImpersonatorBackup,
  isImpersonating,
  type AuthSession,
} from './lib/auth/dummy-accounts';
import {
  type DashboardView,
  getViewFromPathname,
  navigateToView,
  setQueryParam,
  loadPersistedState,
  savePersistedState,
} from './lib/navigation/router';
import { SIMPLE_LAYOUT_ROLES } from './lib/ux/nav-config';
import { formatEscalationJenis, formatHumanLabel, formatRoleDisplay, plainRole } from './lib/ux/labels';
import {
  SETUP_STEPS,
  countDoneSteps,
  fetchUxPrefs,
  loadUxPrefs,
  persistUxPrefs,
  type SetupStepId,
  type UxMode,
  type UxPrefs,
} from './lib/ux/preferences';
import { SimpleSidebarNav } from './components/shell/SimpleSidebarNav';
import { GlassySidebarNavHost } from './components/shell/GlassySidebarNavHost';
import { CustomDropdown } from './components/ui/CustomDropdown';
import { SeReportDetailSheet } from './components/se/SeReportDetailSheet';
import {
  getProjectById,
  loadSavedProjectId,
  saveSelectedProjectId,
  loadUnitsForProject,
  saveUnitsForProject,
  loadAllProjects,
  saveNewProject,
  deleteProjectById,
  updateProjectStatus,
  loadTenantActiveProjectId,
  saveTenantActiveProjectId,
  loadTenantOfflineProjects,
  saveTenantOfflineProjects,
  loadTenantOfflineUnits,
  saveTenantOfflineUnits,
  hasPendingUnitsSync,
  setPendingUnitsSync,
  type CompanyProject,
} from './lib/projects/projects-data';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  BarChart3,
  HardDrive,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Database,
  Edit3,
  FileCheck,
  FileSpreadsheet,
  Globe,
  HeartHandshake,
  History,
  Landmark,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Moon,
  Percent,
  PhoneCall,
  Plus,
  RefreshCw,
  Download,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Users,
  UserPlus,
  X,
  Lock,
  Share2,
  Wrench,
  ReceiptText,
} from 'lucide-react';
import { fetchPlanOverridesFromDb, getDeveloperPlan } from './lib/plans/plan-override';

const SecureDocumentVaultPage = lazy(() => import('./components/SecureDocumentVaultPage').then((m) => ({ default: m.SecureDocumentVaultPage })));
const ExcelMigrationModal = lazy(() => import('./components/migration/ExcelMigrationModal').then((m) => ({ default: m.ExcelMigrationModal })));
const EscalationRequestModal = lazy(() => import('./components/approvals/EscalationRequestModal').then((m) => ({ default: m.EscalationRequestModal })));
const TodayPage = lazy(() => import('./components/home/TodayPage').then((m) => ({ default: m.TodayPage })));
const ApprovalsInboxPage = lazy(() => import('./components/approvals/ApprovalsInboxPage').then((m) => ({ default: m.ApprovalsInboxPage })));
const GuidePage = lazy(() => import('./components/onboarding/GuidePage').then((m) => ({ default: m.GuidePage })));
const ProductSettingsPage = lazy(() => import('./components/settings/ProductSettingsPage').then((m) => ({ default: m.ProductSettingsPage })));
const FilesPaymentsPage = lazy(() => import('./components/files/FilesPaymentsPage').then((m) => ({ default: m.FilesPaymentsPage })));
const UxSettingsPage = lazy(() => import('./components/settings/UxSettingsPage').then((m) => ({ default: m.UxSettingsPage })));
const ReferralProgramPage = lazy(() => import('./components/ReferralProgramPage').then((m) => ({ default: m.ReferralProgramPage })));
const ClipperPortalPage = lazy(() => import('./components/creator/ClipperPortalPage').then((m) => ({ default: m.ClipperPortalPage })));
const CustomerComplaintsPage = lazy(() => import('./components/CustomerComplaintsPage').then((m) => ({ default: m.CustomerComplaintsPage })));
const BankSubmissionWorkflowPage = lazy(() => import('./components/BankSubmissionWorkflowPage').then((m) => ({ default: m.BankSubmissionWorkflowPage })));
const OrgUserManagementModal = lazy(() => import('./components/OrgUserManagementModal').then((m) => ({ default: m.OrgUserManagementModal })));
const OrgUserManagementPage = lazy(() => import('./components/OrgUserManagementPage').then((m) => ({ default: m.OrgUserManagementPage })));
const TransactionsInvoicesPage = lazy(() => import('./components/billing/TransactionsInvoicesPage').then((m) => ({ default: m.TransactionsInvoicesPage })));
const CancelSubscriptionPage = lazy(() => import('./components/billing/CancelSubscriptionPage').then((m) => ({ default: m.CancelSubscriptionPage })));
const R2OperationsWorkbench = lazy(() => import('./components/operations/R2OperationsWorkbench').then((m) => ({ default: m.R2OperationsWorkbench })));
const ItKnowledgeAiPanel = lazy(() => import('./components/it/ItKnowledgeAiPanel').then((m) => ({ default: m.ItKnowledgeAiPanel })));
const PartnerPricelistPage = lazy(() => import('./components/PartnerPricelistPage').then((m) => ({ default: m.PartnerPricelistPage })));
const LandownerKsoPortalPage = lazy(() => import('./components/kso/LandownerKsoPortalPage').then((m) => ({ default: m.LandownerKsoPortalPage })));
const KsoAgreementAdminPanel = lazy(() => import('./components/kso/KsoAgreementAdminPanel').then((m) => ({ default: m.KsoAgreementAdminPanel })));
const ExecutiveControlTowerPage = lazy(() => import('./components/ExecutiveControlTowerPage').then((m) => ({ default: m.ExecutiveControlTowerPage })));
const SimpleAttendancePage = lazy(() => import('./components/simple/SimpleAttendancePage').then((m) => ({ default: m.SimpleAttendancePage })));
const SimplePipelinePage = lazy(() => import('./components/simple/SimplePipelinePage').then((m) => ({ default: m.SimplePipelinePage })));
const SimpleSeKpiAndReportPage = lazy(() => import('./components/simple/SimpleSeKpiAndReportPage').then((m) => ({ default: m.SimpleSeKpiAndReportPage })));
const SimpleCommissionCrudPage = lazy(() => import('./components/simple/SimpleCommissionCrudPage').then((m) => ({ default: m.SimpleCommissionCrudPage })));
const SimpleDmSocialAnalyticsPage = lazy(() => import('./components/simple/SimpleDmPages').then((m) => ({ default: m.SimpleDmSocialAnalyticsPage })));
const SimpleDmContentBankPage = lazy(() => import('./components/simple/SimpleDmPages').then((m) => ({ default: m.SimpleDmContentBankPage })));
const ContentBankPage = lazy(() => import('./components/ContentBankPage').then((m) => ({ default: m.ContentBankPage })));
const ContentAnalyticsPanel = lazy(() => import('./components/content/ContentAnalyticsPanel').then((m) => ({ default: m.ContentAnalyticsPanel })));
const PrivacyPolicyPage = lazy(() => import('./components/legal/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })));
import {
  DEFAULT_ITEMS,
  PERIODS,
  USERS_BY_ROLE,
  evalStatus,
  type PeriodKey,
  type ReportItem,
  type RoleKey,
  type UnitProperty,
} from './data';

const today = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date());

const todayShort = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}).format(new Date());

const EMPTY_SE_ITEMS: ReportItem[] = DEFAULT_ITEMS.map((item) => ({
  ...item,
  realisasi: item.targetNum === null ? '-' : item.id === 2 ? '0 / 0' : item.id === 3 ? '0 / 0' : item.id === 4 || item.id === 5 ? '0 / 0 / 0' : '0',
  catatan: 'Memuat data real dari database...',
}));

function loadItems(): ReportItem[] {
  return structuredClone(EMPTY_SE_ITEMS);
}

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => loadAuthSession());
  const [viewMode, setViewMode] = useState<'homepage' | 'dashboard'>(() =>
    loadAuthSession() ? 'dashboard' : 'homepage'
  );
  const [role, setRole] = useState<RoleKey>(() => loadAuthSession()?.role ?? 'SE');
  const [seSupervisorStatus, setSeSupervisorStatus] = useState<{
    connected: boolean;
    supervisorName: string | null;
  } | null>(null);
  const [seSupervisorRefreshTick, setSeSupervisorRefreshTick] = useState(0);
  const [seSupervisorGateOpen, setSeSupervisorGateOpen] = useState(false);
  const seSupervisorLocked = role === 'SE' && seSupervisorStatus?.connected === false;

  // Sinkronkan role & profil sesi terbaru dari PostgreSQL (/api/auth/me) agar perubahan role di DB langsung berlaku tanpa harus logout manual
  useEffect(() => {
    if (!authSession?.token) return;
    if (authSession.role === 'SUPERADMIN_IT' || authSession.role === 'SUPERADMIN') {
      if (loadImpersonatorBackup()) clearImpersonatorBackup();
    }
    let cancelled = false;
    const syncMe = () => {
      const activeImp = isImpersonating();
      const headers: HeadersInit = {
        Authorization: `Bearer ${authSession.token}`,
        ...(activeImp && authSession.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
        ...(activeImp && authSession.email ? { 'X-Impersonate-Email': authSession.email } : {}),
      };
      void fetch('/api/auth/me', { credentials: 'include', headers })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (cancelled || !json?.ok || !json.user?.role) return;
          const nextRole = json.user.role as RoleKey;
          const nextName = String(json.user.name || authSession.name || '').trim();
          const nextTenant = String(json.user.tenantId || authSession.tenantId || '').trim();
          const nextProj = String(authSession.projectId || json.user.projectId || '').trim();
          if (
            nextRole !== authSession.role ||
            (nextName && nextName !== authSession.name) ||
            (nextTenant && nextTenant !== authSession.tenantId)
          ) {
            const synced: AuthSession = {
              ...authSession,
              role: nextRole,
              name: nextName || authSession.name,
              tenantId: nextTenant || authSession.tenantId,
              projectId: nextProj || authSession.projectId,
            };
            saveAuthSession(synced);
            setAuthSession(synced);
            setRole(nextRole);
          }
        })
        .catch(() => {});
    };
    syncMe();
    const onFocus = () => {
      if (document.visibilityState === 'visible') syncMe();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [authSession?.token, authSession?.email, authSession?.role]);
  useEffect(() => {
    if (!authSession?.token || role !== 'SE') {
      setSeSupervisorStatus(null);
      return;
    }
    let cancelled = false;
    const loadSupervisorStatus = () => {
      const activeImp = isImpersonating();
      const headers: HeadersInit = {
        Authorization: `Bearer ${authSession.token}`,
        ...(activeImp && authSession.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
        ...(activeImp && authSession.email ? { 'X-Impersonate-Email': authSession.email } : {}),
      };
      void fetch('/api/org/team-code', { credentials: 'include', headers })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (cancelled || !json?.ok) return;
          setSeSupervisorStatus({
            connected:
              json.supervisorConnected !== undefined
                ? Boolean(json.supervisorConnected)
                : Boolean(json.supervisorEmail),
            supervisorName: json.supervisorName ? String(json.supervisorName) : null,
          });
        })
        .catch(() => {});
    };
    loadSupervisorStatus();
    const onFocus = () => {
      if (document.visibilityState === 'visible') loadSupervisorStatus();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [authSession?.token, authSession?.tenantId, authSession?.email, role, seSupervisorRefreshTick]);
  useEffect(() => {
    if (!seSupervisorLocked) setSeSupervisorGateOpen(false);
  }, [seSupervisorLocked]);
  const baseRoleUser = USERS_BY_ROLE[role] || USERS_BY_ROLE.SE;
  const user = useMemo(
    () => ({
      ...baseRoleUser,
      name: authSession?.name?.trim() || baseRoleUser.name,
      email: authSession?.email?.trim() || baseRoleUser.email,
    }),
    [baseRoleUser, authSession?.name, authSession?.email]
  );
  const [effectivePlanCode, setEffectivePlanCode] = useState<'gold' | 'platinum' | 'diamond'>(
    () => getDeveloperPlan('dev-001', 'Platinum').toLowerCase() as 'gold' | 'platinum' | 'diamond'
  );

  useEffect(() => {
    if (!authSession) return;
    let cancelled = false;
    const tenantKey = authSession.tenantId || 'dev-001';
    const fallbackFromOverrides = () =>
      fetchPlanOverridesFromDb().then((map) => {
        if (cancelled) return;
        const nextPlan = (map[tenantKey]?.overriddenPlan || map['dev-001']?.overriddenPlan || 'Platinum').toLowerCase() as
          | 'gold'
          | 'platinum'
          | 'diamond';
        setEffectivePlanCode(nextPlan);
      });

    if (role === 'REFERRAL_PARTNER' || role === 'SALES_PARTNER' || role === 'CLIPPER') {
      void fallbackFromOverrides();
      return () => {
        cancelled = true;
      };
    }

    fetch('/api/billing/summary', {
      credentials: 'include',
      headers: authSession.token ? { Authorization: `Bearer ${authSession.token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        const rawPlan = String(json?.summary?.planCode || '').toLowerCase();
        if (rawPlan === 'gold' || rawPlan === 'platinum' || rawPlan === 'diamond') {
          setEffectivePlanCode(rawPlan);
        } else {
          void fallbackFromOverrides();
        }
      })
      .catch(() => {
        void fallbackFromOverrides();
      });

    return () => {
      cancelled = true;
    };
  }, [authSession, role]);

  const isPlatformSuperadmin = role === 'SUPERADMIN' || role === 'SUPERADMIN_IT';
  const [showSecondaryNav, setShowSecondaryNav] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('devos_sidebar_collapsed');
      if (saved === 'true' || saved === 'false') return saved === 'true';
    } catch {
      // ignore storage errors
    }
    return typeof window !== 'undefined' ? window.innerWidth < 1024 : false;
  });
  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('devos_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [smDashboardTab, setSmDashboardTab] = useState<'overview' | 'operations'>('overview');
  const displayName = authSession?.name?.trim() || user.name;
  const displayAvatarText = authSession?.name?.trim()
    ? authSession.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('') || user.avatarText
    : user.avatarText;

  // Multi-Project State (Universal untuk seluruh role: SE, TL, SM, DM, ADMIN, DIREKSI, IT)
  const activeTenantId = authSession?.tenantId || '';
  const isDefaultAndaraTenant =
    !authSession?.tenantId || authSession.tenantId === 'andara_rejo_makmur';
  const [projects, setProjects] = useState<CompanyProject[]>(() =>
    !authSession?.token && isDefaultAndaraTenant ? loadAllProjects() : []
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () =>
      (activeTenantId ? loadTenantActiveProjectId(activeTenantId) : '') ||
      authSession?.projectId ||
      (!authSession?.token && isDefaultAndaraTenant ? loadSavedProjectId() : '')
  );
  const [showNewProjectModal, setShowNewProjectModal] = useState<boolean>(false);
  const activeProject: CompanyProject =
    projects.find((p) => p.id === activeProjectId) ||
    projects[0] ||
    (isDefaultAndaraTenant
      ? getProjectById(activeProjectId)
      : {
          id: activeProjectId || 'belum-ada-proyek',
          kode: 'BARU',
          nama: 'Belum Ada Proyek',
          tipe: 'Menengah',
          lokasi: '-',
          koordinatGps: '-6.974500, 110.363500',
          titikKoordinatList: [],
          radiusRisetKm: 25,
          totalUnit: 0,
          terjual: 0,
          tersedia: 0,
          kisaranHarga: '-',
          status: 'Aktif',
          targetBulanan: 0,
          pencapaianBulanIni: 0,
          deskripsi: 'Belum ada proyek terdaftar pada perusahaan ini.',
          generatedOutputs: {
            suratCinta: false,
            risetPasar: false,
            targetPenjualan: false,
            kalenderKonten: false,
            playbook: false,
            website: false,
          },
        });

  // Active Sales Target Scenario per Project (Dikendalikan oleh SM)
  const [activeScenario, setActiveScenario] = useState<ScenarioType>(() =>
    loadPersistedState<ScenarioType>(`devos_target_scenario_${loadSavedProjectId()}`, 'realistis')
  );

  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = window.localStorage.getItem('devos_theme');
      if (saved === 'dark' || saved === '"dark"') return true;
      if (saved === 'light' || saved === '"light"') return false;
    } catch {
      /* abaikan bila storage diblokir */
    }
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    const isPublicPath =
      typeof window !== 'undefined' &&
      /^\/(daftar|checkout|p|login|portal|bank)(\/|$)/.test(window.location.pathname);
    const shouldApplyDark =
      isDarkTheme && viewMode === 'dashboard' && Boolean(authSession) && !isPublicPath;
    document.documentElement.classList.toggle('dark', shouldApplyDark);
    try {
      window.localStorage.setItem('devos_theme', isDarkTheme ? 'dark' : 'light');
    } catch {
      /* abaikan bila storage diblokir */
    }
  }, [isDarkTheme, viewMode, authSession]);

  const toggleTheme = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e?.currentTarget?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : 32;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const rootEl = document.documentElement;
    rootEl.style.setProperty('--theme-tx', `${x}px`);
    rootEl.style.setProperty('--theme-ty', `${y}px`);
    rootEl.style.setProperty('--theme-tr', `${endRadius}px`);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Spawn lightweight GPU-only teardrop rings imperatively (0 React App re-renders!)
    const spawnTeardropRings = () => {
      if (prefersReduced || typeof document === 'undefined') return;
      const classes = [
        'theme-teardrop-wave',
        'theme-teardrop-wave theme-teardrop-wave--2',
        'theme-teardrop-wave theme-teardrop-wave--3',
      ];
      const nodes = classes.map((cls) => {
        const el = document.createElement('span');
        el.setAttribute('aria-hidden', 'true');
        el.className = cls;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        document.body.appendChild(el);
        return el;
      });
      window.setTimeout(() => {
        nodes.forEach((n) => n.remove());
      }, 1050);
    };

    const next = !isDarkTheme;
    const applyNext = () => {
      rootEl.classList.toggle('dark', next);
      try {
        window.localStorage.setItem('devos_theme', next ? 'dark' : 'light');
      } catch {
        /* abaikan bila storage diblokir */
      }
      setIsDarkTheme(next);
    };

    const docWithVt = document as Document & {
      startViewTransition?: (cb: () => void) => { finished?: Promise<void> };
    };

    if (!prefersReduced && typeof docWithVt.startViewTransition === 'function') {
      rootEl.dataset.themeTransitioning = '1';
      const vt = docWithVt.startViewTransition(applyNext);
      window.requestAnimationFrame(spawnTeardropRings);
      const clearFlag = () => {
        delete rootEl.dataset.themeTransitioning;
      };
      if (vt?.finished) {
        vt.finished.finally(clearFlag);
      } else {
        window.setTimeout(clearFlag, 700);
      }
    } else {
      applyNext();
      spawnTeardropRings();
    }
  };

  useEffect(() => {
    setActiveScenario(
      loadPersistedState<ScenarioType>(`devos_target_scenario_${activeProjectId}`, 'realistis')
    );
  }, [activeProjectId]);

  useEffect(() => {
    if (!authSession?.token) return;
    let cancelled = false;
    if (authSession.tenantId && authSession.tenantId !== 'andara_rejo_makmur') {
      setProjects([]);
      setUnits([]);
      setRealSummary(null);
    }
    const impBackup = loadImpersonatorBackup();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authSession.token}`,
      ...(impBackup && authSession.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
      ...(impBackup && authSession.email ? { 'X-Impersonate-Email': authSession.email } : {}),
    };

    void fetch('/api/tenant/projects', { credentials: 'include', headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        if (json?.ok && Array.isArray(json.projects)) {
          const isDefaultAndara = json.tenantId === 'andara_rejo_makmur';
          const firstDevName = String(json.projects[0]?.developer_name || '').trim();
          if (firstDevName) setActiveDeveloperName(firstDevName);
          if (json.projects.length === 0) {
            setProjects([]);
            setUnits([]);
            setActiveProjectId('');
            return;
          }
          const localById = new Map(loadAllProjects().map((lp) => [lp.id, lp]));
          const mapDbProject = (p: any, localMatchMap?: Map<string, CompanyProject>): CompanyProject => {
            const pid = String(p.project_id);
            const localMatch = localMatchMap?.get(pid);
            const rawCoords =
              typeof p.cluster_coords === 'string'
                ? (() => {
                    try {
                      return JSON.parse(p.cluster_coords);
                    } catch {
                      return [];
                    }
                  })()
                : p.cluster_coords;
            const serverCoords = Array.isArray(rawCoords) ? rawCoords : [];
            const coordsList = serverCoords.length > 0
              ? serverCoords.map((c: any, idx: number) => ({
                  id: String(c.id || `gps-${idx + 1}`),
                  namaCluster: String(c.namaCluster || c.name || `Cluster ${idx + 1}`),
                  koordinat: String(c.koordinat || `${c.lat || ''}, ${c.lng || ''}`),
                  ...(c.keterangan ? { keterangan: String(c.keterangan) } : {}),
                  isPrimary: typeof c.isPrimary === 'boolean' ? c.isPrimary : idx === 0,
                }))
              : localMatch?.titikKoordinatList || [];
            const rawType = String(p.project_type || localMatch?.tipe || '').toLowerCase();
            const tipe: CompanyProject['tipe'] = rawType.includes('subsidi')
              ? 'Subsidi'
              : rawType.includes('mewah')
              ? 'Mewah'
              : 'Menengah';
            const totalUnit =
              Number(p.unit_count || 0) > 0
                ? Number(p.unit_count)
                : Number(p.total_units || localMatch?.totalUnit || 0);
            const unitTerjual = Number(p.sold_count || localMatch?.unitTerjual || 0);
            return {
              ...(localMatch || {}),
              id: pid,
              kode: localMatch?.kode || pid.slice(0, 6).toUpperCase(),
              nama: String(p.project_name || localMatch?.nama || pid),
              tipe,
              lokasi: String(p.location_label || localMatch?.lokasi || `${p.city || ''}, ${p.province || ''}`),
              koordinatGps: coordsList[0]?.koordinat || localMatch?.koordinatGps || '-6.974500, 110.363500',
              titikKoordinatList: coordsList,
              radiusKm: localMatch?.radiusKm || 25,
              totalUnit,
              unitTersedia: Math.max(0, totalUnit - unitTerjual),
              unitBooking: localMatch?.unitBooking || 0,
              unitTerjual,
              kisaranHarga: String(p.kisaran_harga || localMatch?.kisaranHarga || 'Sesuai Pricelist Resmi'),
              status: localMatch?.status || 'aktif',
              deskripsi: localMatch?.deskripsi || `${p.project_name} oleh ${p.developer_name}`,
              generatedOutputs: localMatch?.generatedOutputs || {
                suratCinta: true,
                risetPasar: true,
                targetPenjualan: true,
                kalenderKonten: true,
                playbook: true,
                ruteHarian: true,
              },
            };
          };
          const effectiveTenantId = String(json.tenantId || activeTenantId || 'default');
          if (isDefaultAndara) {
            const mergedProjects: CompanyProject[] = json.projects.map((p: any) => mapDbProject(p, localById));
            setProjects(mergedProjects);
            saveTenantOfflineProjects(effectiveTenantId, mergedProjects);
            const savedId = loadTenantActiveProjectId(effectiveTenantId) || loadSavedProjectId();
            const sessionProjId = authSession?.projectId;
            const nextProjectId =
              (savedId && mergedProjects.some((p) => p.id === savedId) ? savedId : null) ||
              (sessionProjId && mergedProjects.some((p) => p.id === sessionProjId) ? sessionProjId : null) ||
              mergedProjects[0].id;
            setActiveProjectId(nextProjectId);
            saveTenantActiveProjectId(effectiveTenantId, nextProjectId);
            saveSelectedProjectId(nextProjectId);
            setActiveScenario(
              loadPersistedState<ScenarioType>(`devos_target_scenario_${nextProjectId}`, 'realistis')
            );
            if (!['SALES_PARTNER', 'REFERRAL_PARTNER', 'CLIPPER'].includes(role)) {
              void hydrateAllRemoteState().then(() => {
                if (cancelled) return;
                const refreshedById = new Map(loadAllProjects().map((lp) => [lp.id, lp]));
                const refreshed = json.projects.map((p: any) => mapDbProject(p, refreshedById));
                setProjects(refreshed);
                saveTenantOfflineProjects(effectiveTenantId, refreshed);
              });
            }
            return;
          }
          const tenantProjects: CompanyProject[] = json.projects.map((p: any) => mapDbProject(p, localById));
          setProjects(tenantProjects);
          saveTenantOfflineProjects(effectiveTenantId, tenantProjects);
          setUnits([]);
          const savedTenantProjId = loadTenantActiveProjectId(effectiveTenantId);
          const preferredId =
            (savedTenantProjId && tenantProjects.some((p) => p.id === savedTenantProjId)
              ? savedTenantProjId
              : null) ||
            (authSession?.projectId && tenantProjects.some((p) => p.id === authSession.projectId)
              ? authSession.projectId
              : null) ||
            tenantProjects[0].id;
          setActiveProjectId(preferredId);
          saveTenantActiveProjectId(effectiveTenantId, preferredId);
        } else {
          const offlineProjects = activeTenantId ? loadTenantOfflineProjects(activeTenantId) : [];
          if (offlineProjects.length > 0) {
            setProjects(offlineProjects);
            const fallbackId = loadTenantActiveProjectId(activeTenantId) || offlineProjects[0].id;
            setActiveProjectId(fallbackId);
            setToast('Mode offline: menampilkan data proyek tersimpan di perangkat.');
          }
        }
      })
      .catch(() => {
        if (cancelled) return;
        const offlineProjects = activeTenantId ? loadTenantOfflineProjects(activeTenantId) : [];
        if (offlineProjects.length > 0) {
          setProjects(offlineProjects);
          const fallbackId = loadTenantActiveProjectId(activeTenantId) || offlineProjects[0].id;
          setActiveProjectId(fallbackId);
          setToast('Mode offline: menampilkan data proyek tersimpan di perangkat.');
        } else if (isDefaultAndaraTenant) {
          setProjects(loadAllProjects());
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authSession?.token, authSession?.tenantId]);

  // Target reverse-funnel dinamis yang dihitung dari skenario SM
  const currentTargetPlan = useMemo(() => {
    const avgPrice =
      activeProject.id === 'andara-village'
        ? 550000000
        : activeProject.id === 'griya-andara-asri'
        ? 185000000
        : 900000000;
    return calculateSalesTargetPlan(
      {
        projectId: activeProject.id,
        projectName: activeProject.nama,
        totalUnits: activeProject.totalUnit,
        avgPriceIdr: avgPrice,
        seHeadcount: 3,
      },
      activeScenario
    );
  }, [activeProject, activeScenario]);

  // Kuota ritme harian/mingguan/bulanan per SE sesuai skenario SM
  const seTargetAllocation = currentTargetPlan.seAllocations[0] || {
    monthlyUnitTarget: 2,
    weeklySiteVisitTarget: 3,
    dailyContactTarget: 8,
  };

  // Manajemen Akun SE Inhouse (Hanya untuk SM dan Admin; diisi dari API / realSummary, tanpa fallback dummy)
  const [isAddSeModalOpen, setIsAddSeModalOpen] = useState(false);
  const [selectedAdminBooking, setSelectedAdminBooking] = useState<Record<string, any> | null>(null);

  // Nama tenant perusahaan aktif untuk IT Developer & Brosur/99 Keunggulan
  const [activeDeveloperName, setActiveDeveloperName] = useState<string>('');
  const currentDevCompany = activeDeveloperName || user?.proyek || 'Developer Properti';

  useEffect(() => {
    if (!authSession?.token || !activeProjectId) return;
    let cancelled = false;
    const impBackup = loadImpersonatorBackup();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authSession.token}`,
      ...(impBackup && authSession.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
      ...(impBackup && authSession.email ? { 'X-Impersonate-Email': authSession.email } : {}),
    };
    void fetch(`/api/units?projectId=${encodeURIComponent(activeProjectId)}`, {
      credentials: 'include',
      headers,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        const tenantKey = authSession?.tenantId || 'default';
        if (json?.ok && Array.isArray(json.data)) {
          if (hasPendingUnitsSync(tenantKey, activeProjectId)) {
            const pendingLocal = loadTenantOfflineUnits(tenantKey, activeProjectId);
            if (pendingLocal.length > 0) {
              setUnits(pendingLocal);
              void syncUnitsListToServer(activeProjectId, pendingLocal, tenantKey);
              return;
            }
          }
          const dbRows = json.data;
          const mapped: UnitProperty[] = dbRows.map((u: any) => {
            const rawStatus = String(u.status || 'tersedia').toLowerCase();
            const status: UnitProperty['status'] =
              rawStatus === 'terjual' || rawStatus === 'sold'
                ? 'terjual'
                : rawStatus === 'booking' || rawStatus === 'booked' || rawStatus === 'contract'
                ? 'booking'
                : rawStatus === 'hold'
                ? 'hold'
                : 'tersedia';
            const cash = Number(u.price_cash || 0);
            const kpr = Number(u.price_kpr || cash);
            return {
              id: String(u.id),
              cluster: String(u.cluster || 'Utama'),
              namaUnit: String(u.unit_code || '-'),
              tipeUnit: String(u.unit_type || '-'),
              luasTanah: Number(u.lt_sqm || 0),
              luasBangunan: Number(u.lb_sqm || 0),
              hargaCashKeras: cash,
              hargaCash6: Math.round(cash * 1.03),
              hargaCash12: kpr > 0 ? kpr : Math.round(cash * 1.06),
              hargaCash24: Math.round(cash * 1.12),
              keterangan: '',
              status,
            };
          });
          if (mapped.length > 0) {
            saveTenantOfflineUnits(tenantKey, activeProjectId, mapped);
            setUnits(mapped);
          } else {
            const isSeededDemo = ['the-park-sukoharjo', 'proj-the-park-01', 'andara-village', 'griya-andara-asri'].includes(activeProjectId);
            setUnits(isDefaultAndaraTenant && isSeededDemo ? loadUnitsForProject(activeProjectId) : []);
          }
          return;
        }
        const offlineUnits = loadTenantOfflineUnits(tenantKey, activeProjectId);
        if (offlineUnits.length > 0) {
          setUnits(offlineUnits);
        } else {
          const isSeededDemo = ['the-park-sukoharjo', 'proj-the-park-01', 'andara-village', 'griya-andara-asri'].includes(activeProjectId);
          setUnits(isDefaultAndaraTenant && isSeededDemo ? loadUnitsForProject(activeProjectId) : []);
        }
      })
      .catch(() => {
        if (cancelled) return;
        const tenantKey = authSession?.tenantId || 'default';
        const offlineUnits = loadTenantOfflineUnits(tenantKey, activeProjectId);
        if (offlineUnits.length > 0) {
          setUnits(offlineUnits);
        } else {
          const isSeededDemo = ['the-park-sukoharjo', 'proj-the-park-01', 'andara-village', 'griya-andara-asri'].includes(activeProjectId);
          setUnits(isDefaultAndaraTenant && isSeededDemo ? loadUnitsForProject(activeProjectId) : []);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeProjectId, authSession?.token, authSession?.tenantId, isDefaultAndaraTenant]);

  const handleSelectProject = (projectId: string) => {
    const tenantKey = authSession?.tenantId || 'default';
    setActiveProjectId(projectId);
    saveTenantActiveProjectId(tenantKey, projectId);
    if (isDefaultAndaraTenant) {
      saveSelectedProjectId(projectId);
    }
    if (authSession) {
      const nextSession = { ...authSession, projectId };
      saveAuthSession(nextSession);
      setAuthSession(nextSession);
    }
    const newProject = projects.find((p) => p.id === projectId) || getProjectById(projectId);
    setUnits([]);
    setClusterFilter('all');
    setStatusFilter('all');
    setToast(`Proyek aktif: ${newProject.nama}`);
  };

  const handleCreateNewProject = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const nama = (fd.get('namaProyek') as string)?.trim();
    if (!nama) return;

    const kode = (fd.get('kodeProyek') as string)?.trim();
    const tipe = (fd.get('tipeProyek') as 'Mewah' | 'Menengah' | 'Subsidi') || 'Menengah';
    const lokasi = (fd.get('lokasiProyek') as string)?.trim() || 'Lokasi Proyek';
    const koordinatGps = (fd.get('koordinatGps') as string)?.trim() || '-7.673872, 110.843978';
    const normCoord = (c?: string) => (c || '').replace(/\s+/g, '');
    const dupProj = projects.find(
      (p) =>
        p.nama.trim().toLowerCase() === nama.toLowerCase() ||
        (normCoord(p.koordinatGps) && normCoord(p.koordinatGps) === normCoord(koordinatGps))
    );
    if (dupProj) {
      const ok = window.confirm(
        `Peringatan Duplikat: Nama proyek atau koordinat GPS sama persis dengan proyek "${dupProj.nama}" (${dupProj.koordinatGps || '-'}). Tetap lanjutkan membuat proyek ini?`
      );
      if (!ok) return;
    }
    const cluster1Nama = (fd.get('cluster1Nama') as string)?.trim() || 'Gerbang Utama & Cluster 1';
    const cluster2Nama = (fd.get('cluster2Nama') as string)?.trim();
    const cluster2Gps = (fd.get('cluster2Gps') as string)?.trim();
    const cluster3Nama = (fd.get('cluster3Nama') as string)?.trim();
    const cluster3Gps = (fd.get('cluster3Gps') as string)?.trim();

    const titikKoordinatList: import('./lib/projects/projects-data').ProjectGpsLocation[] = [
      {
        id: 'coord-1',
        namaCluster: cluster1Nama,
        koordinat: koordinatGps,
        isPrimary: true,
      },
    ];
    if (cluster2Nama && cluster2Gps) {
      titikKoordinatList.push({
        id: 'coord-2',
        namaCluster: cluster2Nama,
        koordinat: cluster2Gps,
      });
    }
    if (cluster3Nama && cluster3Gps) {
      titikKoordinatList.push({
        id: 'coord-3',
        namaCluster: cluster3Nama,
        koordinat: cluster3Gps,
      });
    }
    const radiusKm = Number(fd.get('radiusKm')) || 25;
    const totalUnit = Number(fd.get('totalUnit')) || 30;
    const kisaranHarga = (fd.get('kisaranHarga') as string)?.trim() || 'Rp 500 Jt - Rp 800 Jt';
    const deskripsi = (fd.get('deskripsi') as string)?.trim();
    const katalogFileObj = fd.get('katalogFile') as File | null;
    const pricelistFileObj = fd.get('pricelistFile') as File | null;
    const elevasiLahan = (fd.get('elevasiLahan') as string)?.trim() || 'Rata / Sejajar jalan utama';
    const aksesJalan = (fd.get('aksesJalan') as string)?.trim() || 'Aspal 2 lajur (lebar >= 6m)';
    const kondisiLegal = (fd.get('kondisiLegal') as string)?.trim() || 'SHM Induk / Clear & Clean';

    const created = saveNewProject({
      nama,
      kode,
      tipe,
      lokasi,
      koordinatGps,
      titikKoordinatList,
      radiusKm,
      totalUnit,
      kisaranHarga,
      deskripsi,
      elevasiLahan,
      aksesJalan,
      kondisiLegal,
      katalogFile: katalogFileObj && katalogFileObj.name ? katalogFileObj.name : '',
      pricelistFile: pricelistFileObj && pricelistFileObj.name ? pricelistFileObj.name : '',
      generatedOutputs: {
        suratCinta: true,
        risetPasar: true,
        targetPenjualan: true,
        kalenderKonten: true,
        playbook: true,
        ruteHarian: true,
      },
    });

    const updatedProjects = loadAllProjects();
    setProjects(updatedProjects);
    handleSelectProject(created.id);
    setShowNewProjectModal(false);
    openView('jalur');
    setToast(`Proyek "${created.nama}" berhasil dibuat! 6 Mesin Output (Surat Cinta, Riset 25km, Target, Kalender, Playbook 5 Role, Rute) langsung aktif.`);

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authSession?.token) headers.Authorization = `Bearer ${authSession.token}`;
    void fetch('/api/tenant/projects', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        projectId: created.id,
        projectName: created.nama,
        locationLabel: created.lokasi,
        projectType: created.tipe,
        totalUnits: created.totalUnit,
      }),
    }).catch(() => {});
  };

  const canDeleteProject = ['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role);
  const canAddProject = !['SE', 'TL'].includes(role);

  const handleDeleteProjectById = async (targetProjectId: string, targetProjectName?: string) => {
    const targetName = targetProjectName || projects.find((p) => p.id === targetProjectId)?.nama || targetProjectId;
    if (!canDeleteProject || direksiPortfolioProjects.length <= 1 && projects.length <= 1) return;
    if (!window.confirm(`Hapus proyek "${targetName}"? Data unit proyek ini juga akan dihapus.`)) {
      return;
    }
    const impBackup = loadImpersonatorBackup();
    const headers: Record<string, string> = {
      ...(authSession?.token ? { Authorization: `Bearer ${authSession.token}` } : {}),
      ...(impBackup && authSession?.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
      ...(impBackup && authSession?.email ? { 'X-Impersonate-Email': authSession.email } : {}),
    };
    try {
      const res = await fetch(`/api/tenant/projects?projectId=${encodeURIComponent(targetProjectId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok && res.status !== 404) {
        setToast(json.error || 'Gagal menghapus proyek.');
        return;
      }
    } catch {
      /* tetap lanjutkan sinkronisasi lokal bila offline */
    }
    deleteProjectById(targetProjectId);
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== targetProjectId);
      if (targetProjectId === activeProjectId && next[0]) {
        handleSelectProject(next[0].id);
      }
      return next;
    });
    setRealSummary((prev: any) =>
      prev && Array.isArray(prev.portfolioProjects)
        ? {
            ...prev,
            portfolioProjects: prev.portfolioProjects.filter((p: any) => String(p.id) !== targetProjectId),
          }
        : prev
    );
    setToast(`Proyek "${targetName}" berhasil dihapus.`);
  };

  const handleDeleteActiveProject = async () => {
    await handleDeleteProjectById(activeProject.id, activeProject.nama);
  };

  // SE States (tersimpan di localStorage agar tidak hilang saat reload)
  const [items, setItems] = useState<ReportItem[]>(loadItems);
  const [period, setPeriod] = useState<PeriodKey>(() => {
    const saved = loadPersistedState<PeriodKey>('devos_se_period', 'harian');
    return saved in PERIODS ? saved : 'harian';
  });
  const [seDashboardTab, setSeDashboardTab] = useState<'dashboard' | 'laporan'>('dashboard');
  const [isSeReportDetailOpen, setIsSeReportDetailOpen] = useState<boolean>(false);

  // SM States (CRUD Units & SE monitoring)
  const [units, setUnits] = useState<UnitProperty[]>([]);
  const projectClusters = useMemo(() => Array.from(new Set(units.map((u) => u.cluster))), [units]);
  const [clusterFilter, setClusterFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showUnitModal, setShowUnitModal] = useState<boolean>(false);
  const [editingUnit, setEditingUnit] = useState<UnitProperty | null>(null);

  // Direksi States
  const [escalations, setEscalations] = useState<any[]>([]);
  const [tipeFilter, setTipeFilter] = useState<string>('all');
  const [direksiProjectFilter, setDireksiProjectFilter] = useState<string>('all');

  // Active Page View (URL-synced, menggantikan modal agar semua fitur jadi halaman penuh)
  const [activeView, setActiveView] = useState<DashboardView>(() =>
    typeof window !== 'undefined' ? getViewFromPathname(window.location.pathname) : 'dashboard'
  );
  useEffect(() => {
    if (activeView !== 'dashboard' || seDashboardTab !== 'laporan') {
      setIsSeReportDetailOpen(false);
    }
  }, [activeView, seDashboardTab]);
  const [activeSection, setActiveSection] = useState<string>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      return window.location.hash.replace(/^#/, '') || 'top';
    }
    return 'top';
  });
  const [activeTab, setActiveTab] = useState<string>(() =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') || '' : ''
  );
  const [uxPrefs, setUxPrefs] = useState<UxPrefs>(() => loadUxPrefs());
  const [uxPrefsReady, setUxPrefsReady] = useState(false);
  const uxPrefsChangedRef = useRef(false);
  const [showSuperadminModal, setShowSuperadminModal] = useState<boolean>(false);

  // Common UI states
  const [toast, setToast] = useState<string | null>(null);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState<boolean>(false);
  const [seRealData, setSeRealData] = useState<any | null>(null);
  const [notificationDataError, setNotificationDataError] = useState(false);
  const [summaryDataError, setSummaryDataError] = useState(false);
  const [userPermissions, setUserPermissions] = useState<
    Record<string, { create: boolean; read: boolean; update: boolean; delete: boolean }>
  >({});
  const [realSummary, setRealSummary] = useState<any | null>(null);
  const [itAicWallet, setItAicWallet] = useState<{
    balance_aic?: number;
    reserved_aic?: number;
    plan_code?: string;
    valid_until?: string;
  } | null>(null);

  useEffect(() => {
    if (role !== 'IT' || activeView !== 'dashboard' || !authSession?.token) return;
    let cancelled = false;
    fetch('/api/aic/wallet', {
      credentials: 'include',
      headers: { Authorization: `Bearer ${authSession.token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.data?.wallet) {
          setItAicWallet(json.data.wallet);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [role, activeView, authSession?.token]);
  const notificationScope = `${authSession?.loggedInAt || ''}:${authSession?.tenantId || ''}:${user.email}:${role}:${activeProjectId}`;
  const notificationScopeRef = useRef(notificationScope);
  notificationScopeRef.current = notificationScope;

  const canReadFeature = (featureKey: string) => {
    const p = userPermissions[featureKey];
    return p ? p.read !== false : true;
  };

  const scrollToSectionElement = (sectionId: string) => {
    const attemptScroll = (triesLeft: number) => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (triesLeft > 0) {
        setTimeout(() => attemptScroll(triesLeft - 1), 60);
      }
    };
    requestAnimationFrame(() => attemptScroll(6));
  };

  const openDashboardSection = (sectionId = 'top') => {
    setActiveView('dashboard');
    setActiveSection(sectionId);
    setIsMobileMoreOpen(false);
    if (role === 'SE') {
      setIsSeReportDetailOpen(false);
      if (sectionId === 'laporan-harian') {
        setSeDashboardTab('laporan');
      } else if (sectionId === 'scorecard-bulanan') {
        setSeDashboardTab('laporan');
      } else {
        setSeDashboardTab('dashboard');
      }
    }
    navigateToView('dashboard');
    if (typeof window !== 'undefined') {
      const hashPart = sectionId && sectionId !== 'top' ? `#${sectionId}` : '';
      window.history.replaceState(
        window.history.state,
        '',
        `/dashboard${hashPart}`
      );
    }

    if (!sectionId || sectionId === 'top') {
      requestAnimationFrame(() => {
        const mainEl = document.getElementById('dashboard-scroll-container');
        if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } else {
      scrollToSectionElement(sectionId);
    }
  };

  const fetchSeRealDashboard = async (updateReportItems = true) => {
    const scope = notificationScope;
    try {
      const token = authSession?.token || loadAuthSession()?.token;
      const impBackup = loadImpersonatorBackup();
      const res = await fetch(`/api/se/dashboard?projectId=${encodeURIComponent(activeProjectId)}`, {
        credentials: 'include',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'X-User-Email': user.email,
          'X-User-Role': role,
          ...(impBackup && authSession?.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
          ...(impBackup && authSession?.email ? { 'X-Impersonate-Email': authSession.email } : {}),
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (scope !== notificationScopeRef.current) return;
        if (json.ok && json.data) {
          setSeRealData(json.data);
          setNotificationDataError(false);
          if (updateReportItems && Array.isArray(json.data.dailyReportItems)) {
            setItems(json.data.dailyReportItems);
          }
          return true;
        }
      }
      if (scope === notificationScopeRef.current) setNotificationDataError(true);
    } catch {
      if (scope === notificationScopeRef.current) setNotificationDataError(true);
    }
  };

  const fetchRealPermissionsAndSummary = async () => {
    const scope = notificationScope;
    try {
      const token = authSession?.token || loadAuthSession()?.token;
      const impBackup = loadImpersonatorBackup();
      const headers: HeadersInit = {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'X-User-Email': user.email,
        'X-User-Role': role,
        ...(impBackup && authSession?.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
        ...(impBackup && authSession?.email ? { 'X-Impersonate-Email': authSession.email } : {}),
      };
      const isExternalPortalRole = [
        'LANDOWNER',
        'BANK',
        'CLIPPER',
        'REFERRAL_PARTNER',
        'SALES_PARTNER',
      ].includes(role);
      const [permRes, sumRes] = await Promise.all([
        fetch('/api/permissions/me', { credentials: 'include', headers }),
        isExternalPortalRole
          ? Promise.resolve(null)
          : fetch(`/api/dashboard/summary?projectId=${encodeURIComponent(activeProjectId)}`, {
              credentials: 'include',
              headers,
            }),
      ]);
      if (scope !== notificationScopeRef.current) return;
      if (permRes.ok) {
        const pJson = await permRes.json();
        if (pJson.ok && pJson.permissions) setUserPermissions(pJson.permissions);
      }
      if (isExternalPortalRole) {
        setSummaryDataError(false);
        return true;
      }
      if (sumRes && sumRes.ok) {
        const sJson = await sumRes.json();
        if (scope !== notificationScopeRef.current) return;
        if (sJson.ok) {
          setSummaryDataError(false);
          setRealSummary(sJson);
          if (Array.isArray(sJson.escalations)) {
            setEscalations(
              sJson.escalations.map((e: any) => ({
                id: String(e.id),
                jenis: String(e.jenis),
                pembeli: String(e.pembeli),
                unit: String(e.unit),
                proyek: String(e.proyek),
                nilai: String(e.nilai),
                rekomendasiAi: String(e.rekomendasi_ai || ''),
                status: String(e.status || 'Menunggu Review') as any,
              }))
            );
          }
          return true;
        } else {
          setSummaryDataError(true);
        }
      } else {
        setSummaryDataError(true);
      }
    } catch {
      if (scope === notificationScopeRef.current) setSummaryDataError(true);
    }
  };

  useEffect(() => {
    setSeRealData(null);
    setRealSummary(null);
    setNotificationDataError(false);
    setSummaryDataError(false);
  }, [notificationScope]);

  const lastWorkspace = useRef({ session: '', project: '' });
  useLayoutEffect(() => {
    if (!authSession || viewMode !== 'dashboard') return;
    const session = [authSession.loggedInAt, user.email, role, authSession.tenantId].join(':');
    const previous = lastWorkspace.current;
    const message = previous.session !== session ? 'Menyiapkan ruang kerja…'
      : previous.project !== activeProjectId ? 'Memuat data proyek…'
      : activeView === 'dashboard' ? 'Menyiapkan dashboard…' : '';
    lastWorkspace.current = { session, project: activeProjectId };
    const finish = message ? beginPageLoad(message) : undefined;
    const summary = fetchRealPermissionsAndSummary();
    const primary = role === 'SE' ? fetchSeRealDashboard() : summary;
    void primary.then(ok => finish?.(!!ok));
    return () => finish?.(false);
  }, [authSession, user.email, role, activeView, activeProjectId, viewMode]);

  const refreshWorkspace = async (report = false) => {
    const finish = beginPageLoad(report ? 'Menyinkronkan laporan…' : 'Memperbarui data…');
    const ok = await (role === 'SE' ? fetchSeRealDashboard(report) : fetchRealPermissionsAndSummary());
    finish(!!ok);
    if (report && ok) setToast('Scorecard dan laporan harian sudah diperbarui.');
  };

  useEffect(() => {
    if (!authSession) return;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      if (document.querySelector('[role="dialog"]')) return;
      if (role === 'SE') void fetchSeRealDashboard(false);
      else void fetchRealPermissionsAndSummary();
    };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [authSession, user.email, role, activeProjectId]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const pathView = getViewFromPathname(window.location.pathname);
      if (pathView !== 'dashboard' && pathView !== 'today') return;
      const hashId = window.location.hash.replace(/^#/, '');
      if (hashId) {
        setActiveView('dashboard');
        setActiveSection(hashId);
        scrollToSectionElement(hashId);
      }
    }
  }, []);

  useEffect(() => {
    savePersistedState('devos_se_period', period);
  }, [period]);

  useEffect(() => {
    const onPopState = () => {
      setActiveView(getViewFromPathname(window.location.pathname));
      setActiveTab(new URLSearchParams(window.location.search).get('tab') || '');
      const hashId = window.location.hash.replace(/^#/, '');
      setActiveSection(hashId || 'top');
      if (hashId) {
        scrollToSectionElement(hashId);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const simpleLayoutActive = !isMobileViewport && uxPrefs.mode === 'simple' && SIMPLE_LAYOUT_ROLES.includes(role);

  useEffect(() => {
    let alive = true;
    void fetchUxPrefs().then((remote) => {
      if (!alive) return;
      if (remote && !uxPrefsChangedRef.current) setUxPrefs(remote);
      setUxPrefsReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Tata letak sederhana memakai "Hari Ini" sebagai beranda (kecuali peran portal khusus).
  // Pemilik Lahan (LANDOWNER) langsung mendarat di Portal KSO (/dashboard).
  useEffect(() => {
    const isStandalonePublic =
      typeof window !== 'undefined' &&
      /^\/(daftar|checkout|p|login|portal|bank|privacy-policy|kebijakan-privasi|terms|terms-of-service|terms-and-conditions|syarat-ketentuan)(\/|$)/.test(
        window.location.pathname
      );
    if (!uxPrefsReady || !authSession || viewMode === 'homepage' || isStandalonePublic) return;
    if (!simpleLayoutActive) return;
    if ((role === 'LANDOWNER' || role === 'DIGITAL_MARKETING' || role === 'REFERRAL_PARTNER') && activeView === 'today') {
      setActiveView('dashboard');
      navigateToView('dashboard');
      return;
    }
    const isPortalRole = ['LANDOWNER', 'SALES_PARTNER', 'REFERRAL_PARTNER', 'CLIPPER', 'DIGITAL_MARKETING'].includes(role);
    if (!isPortalRole && activeView === 'dashboard') {
      setActiveView('today');
      navigateToView('today');
    }
  }, [uxPrefsReady, simpleLayoutActive, activeView, role, authSession, viewMode]);

  // Peran di luar cakupan (mitra, pemilik lahan, dll) tetap memakai dashboard lama.
  useEffect(() => {
    const isStandalonePublic =
      typeof window !== 'undefined' &&
      /^\/(daftar|checkout|p|login|portal|bank|privacy-policy|kebijakan-privasi|terms|terms-of-service|terms-and-conditions|syarat-ketentuan)(\/|$)/.test(
        window.location.pathname
      );
    if (!uxPrefsReady || !authSession || viewMode === 'homepage' || isStandalonePublic) return;
    if (simpleLayoutActive) return;
    if (['today', 'guide', 'product', 'files', 'settings'].includes(activeView)) {
      setActiveView('dashboard');
      navigateToView('dashboard');
    }
  }, [uxPrefsReady, simpleLayoutActive, activeView, authSession, viewMode]);

  useEffect(() => {
    saveUnitsForProject(activeProjectId, units);
  }, [units, activeProjectId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const realScorecardTotal = Number(seRealData?.scorecard?.totalPoints ?? 0);
  const realScorecardRows = seRealData?.scorecard?.rows ?? [];
  const realScorecardCategory =
    seRealData?.scorecard?.category ?? 'Belum Ada Aktivitas Tercatat (0.0 Poin)';

  const activePeriodData: any = seRealData?.periods?.[period] ?? {
    title: (PERIODS[period] ?? PERIODS.harian).label,
    leadCardTitle:
      period === 'harian'
        ? 'Lead Aktif & Baru Hari Ini'
        : period === 'minggu'
        ? 'Lead Valid Minggu Ini'
        : 'Lead Valid Bulan Ini',
    leadsCount:
      period === 'harian'
        ? seRealData?.metrics?.leadsTodayValidCount ?? 0
        : period === 'minggu'
        ? seRealData?.metrics?.leadsWeekValidCount ?? seRealData?.metrics?.totalValidLeadsCount ?? 0
        : seRealData?.metrics?.leadsMonthValidCount ?? seRealData?.metrics?.totalValidLeadsCount ?? 0,
    leadsTarget:
      period === 'harian'
        ? seTargetAllocation.dailyContactTarget
        : period === 'minggu'
        ? seTargetAllocation.dailyContactTarget * 6
        : seTargetAllocation.dailyContactTarget * 26,
    leadsSubtext: `Total Pipeline Aktif: ${seRealData?.metrics?.totalValidLeadsCount ?? 0} Lead Valid`,
    qualifiedCount: seRealData?.metrics?.qualifiedProspectsCount ?? 0,
    hotCount: seRealData?.metrics?.hotProspectsCount ?? 0,
    warmCount: seRealData?.metrics?.warmProspectsCount ?? 0,
    bookingsCount: seRealData?.metrics?.bookingsCount ?? 0,
    score:
      period === 'harian'
        ? Number(seRealData?.periods?.harian?.score ?? 0)
        : period === 'minggu'
        ? Number(seRealData?.periods?.minggu?.score ?? 0)
        : realScorecardTotal,
    maxScore: 100,
    tier:
      period === 'harian'
        ? String(seRealData?.periods?.harian?.tier ?? 'Belum Ada Aktivitas Hari Ini')
        : period === 'minggu'
        ? String(seRealData?.periods?.minggu?.tier ?? 'Belum Ada Aktivitas Minggu Ini')
        : realScorecardCategory,
    meta: `${seRealData?.metrics?.totalValidLeadsCount ?? 0} Lead Valid · ${seRealData?.metrics?.qualifiedProspectsCount ?? 0} Prospek BANT ≥ 7 · ${seRealData?.metrics?.bookingsCount ?? 0} Booking`,
  };
  const activePeriodScore = Number(activePeriodData.score ?? realScorecardTotal);
  const activePeriodCategory = String(activePeriodData.tier ?? realScorecardCategory);
  const activePeriodRows: any[] = activePeriodData.rows ?? realScorecardRows;
  const activePeriodLabel = period === 'harian' ? 'Harian' : period === 'minggu' ? 'Mingguan' : 'Bulanan';

  const realDailyKpiScore = Number(seRealData?.periods?.harian?.score ?? 0);
  const realDailyKpiTier = String(seRealData?.periods?.harian?.tier ?? 'Belum Ada Aktivitas Hari Ini');

  const realDashOffset = Math.max(
    0,
    Math.min(314.16, 314.16 - (Math.min(100, Number(activePeriodData.score || 0)) / 100) * 314.16)
  );

  const p = {
    label: activePeriodData.title,
    score: activePeriodData.score,
    maxScore: activePeriodData.maxScore || 100,
    tier: activePeriodData.tier,
    meta: activePeriodData.meta,
    dash: realDashOffset,
  };
  const list = useMemo(() => {
    // Sesuaikan targetNum item laporan harian SE berdasarkan target skenario yang dipilih SM
    const mapped = items.map((r) => {
      if (r.id === 1) {
        // Lead baru harian
        return { ...r, target: `${seTargetAllocation.dailyContactTarget}`, targetNum: seTargetAllocation.dailyContactTarget };
      }
      if (r.id === 2) {
        // Dial / percakapan telepon
        const dialTarget = Math.max(15, seTargetAllocation.dailyContactTarget * 3);
        const talkTarget = Math.max(6, Math.round(dialTarget * 0.4));
        return { ...r, target: `${dialTarget} / ${talkTarget}`, targetNum: dialTarget };
      }
      if (r.id === 3) {
        // Chat WA personal
        const chatTarget = Math.max(25, seTargetAllocation.dailyContactTarget * 4);
        const respTarget = Math.max(10, Math.round(chatTarget * 0.4));
        return { ...r, target: `${chatTarget} / ${respTarget}`, targetNum: chatTarget };
      }
      if (r.id === 4) {
        // Canvassing
        const canTarget = Math.max(15, seTargetAllocation.dailyContactTarget * 2);
        return { ...r, target: `${canTarget} / ${canTarget * 2} / ${Math.max(2, Math.round(canTarget * 0.15))}`, targetNum: canTarget };
      }
      if (r.id === 8) {
        // Kunjungan / survei harian
        const visitTarget = Math.max(1, Math.round(seTargetAllocation.weeklySiteVisitTarget / 6));
        return { ...r, target: `${visitTarget}`, targetNum: visitTarget };
      }
      return r;
    });
    return mapped;
  }, [items, seTargetAllocation]);
  const hits = items.filter((r) => r.targetNum !== null && evalStatus(r) === 'hit').length;

  const adjustDailyCounters = async (updates: Record<string, number>) => {
    try {
      const res = await fetch('/api/se/daily-activity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': user.email,
          'X-User-Role': role,
        },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data) {
          setSeRealData(json.data);
          if (Array.isArray(json.data.dailyReportItems)) {
            setItems(json.data.dailyReportItems);
          }
          setToast('Realisasi aktivitas harian tersimpan ke database!');
        }
      }
    } catch {
      setToast('Gagal menyimpan aktivitas harian');
    }
  };

  const renderActivityCounterControls = (item: ReportItem) => {
    const counters = seRealData?.dailyActivityCounters || {
      dialCount: 0,
      connectedCallCount: 0,
      canvassingContacts: 0,
      canvassingBrochures: 0,
      canvassingLeads: 0,
      postedReels: 0,
      postedWaStatus: 0,
      postedStories: 0,
    };

    const makeStepper = (label: string, field: string, currentVal: number, step = 1) => (
      <div
        key={field}
        className="inline-flex items-center gap-1.5 bg-white border border-warmborder rounded-xl px-2 py-1 text-[11px]"
      >
        <span className="text-warmmuted font-bold">{label}:</span>
        <button
          type="button"
          onClick={() => adjustDailyCounters({ [field]: Math.max(0, currentVal - step) })}
          className="size-7 sm:size-5 rounded-lg bg-sandstone hover:bg-warmborder active:scale-95 text-espresso font-extrabold grid place-items-center cursor-pointer"
          title={`Kurangi ${label}`}
        >
          -
        </button>
        <span className="font-extrabold text-espresso tabular-nums min-w-[18px] text-center">
          {currentVal}
        </span>
        <button
          type="button"
          onClick={() => adjustDailyCounters({ [field]: currentVal + step })}
          className="size-7 sm:size-5 rounded-lg bg-amber-50 hover:bg-terracotta hover:text-white active:scale-95 text-terracotta font-extrabold grid place-items-center cursor-pointer transition-colors"
          title={`Tambah ${label}`}
        >
          +
        </button>
      </div>
    );

    if (item.id === 2) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {makeStepper('Dial', 'dialCount', Number(counters.dialCount || 0), 1)}
          {makeStepper('Tersambung', 'connectedCallCount', Number(counters.connectedCallCount || 0), 1)}
        </div>
      );
    }
    if (item.id === 4) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {makeStepper('Kontak', 'canvassingContacts', Number(counters.canvassingContacts || 0), 1)}
          {makeStepper('Brosur', 'canvassingBrochures', Number(counters.canvassingBrochures || 0), 5)}
          {makeStepper('Lead', 'canvassingLeads', Number(counters.canvassingLeads || 0), 1)}
        </div>
      );
    }
    if (item.id === 5) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {makeStepper('Reel', 'postedReels', Number(counters.postedReels || 0), 1)}
          {makeStepper('WA', 'postedWaStatus', Number(counters.postedWaStatus || 0), 1)}
          {makeStepper('Story', 'postedStories', Number(counters.postedStories || 0), 1)}
        </div>
      );
    }
    return null;
  };

  const noteSaveTimersRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const updateItem = (id: number, field: 'realisasi' | 'catatan', val: string) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
    if (field === 'catatan') {
      if (noteSaveTimersRef.current[id]) {
        clearTimeout(noteSaveTimersRef.current[id]);
      }
      noteSaveTimersRef.current[id] = setTimeout(() => {
        fetch('/api/se/daily-activity', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Email': user.email,
            'X-User-Role': role,
          },
          body: JSON.stringify({
            itemNotes: { [String(id)]: val },
            ...(id === 13 ? { hambatanBantuan: val } : {}),
          }),
        })
          .then((r) => {
            if (!r.ok) setToast('Gagal menyimpan catatan ke database');
          })
          .catch(() => setToast('Koneksi terputus saat menyimpan catatan'));
      }, 500);
    }
  };

  const [isExportReportModalOpen, setIsExportReportModalOpen] = useState(false);
  const [isBankAccountsModalOpen, setIsBankAccountsModalOpen] = useState(false);
  const [excelMigrationPreset, setExcelMigrationPreset] = useState<'auto' | 'units' | 'leads' | 'bookings' | 'payments' | null>(null);
  const [showEscalationModal, setShowEscalationModal] = useState(false);
  const [isUserMgmtModalOpen, setIsUserMgmtModalOpen] = useState(false);
  const [isAuditLogsModalOpen, setIsAuditLogsModalOpen] = useState(false);
  const [isDireksiGlossaryOpen, setIsDireksiGlossaryOpen] = useState(false);
  const [pipelineTargetFilter, setPipelineTargetFilter] = useState<string | undefined>(undefined);
  const [isNotifPanelOpen, setIsNotifPanelOpen] = useState(false);

  const handleOpenUrgentPipeline = () => {
    setPipelineTargetFilter('PERLU_DITANGANI');
    openView('pipeline');
  };

  const handleRoleNotifNavigate = (action: RoleNotifAction) => {
    if (action.type === 'profile') {
      openView('profile');
      return;
    }
    if (action.type === 'view') {
      openView(action.target as Parameters<typeof openView>[0]);
      return;
    }
    openDashboardSection(action.target);
  };

  const handleSeNotifNavigate = (target: SeNotifTarget) => {
    if (target === 'export') {
      setIsExportReportModalOpen(true);
      return;
    }
    if (target === 'pipeline') {
      handleOpenUrgentPipeline();
      return;
    }
    openView(target);
  };

  const handleExportDailyReport = async (format: 'pdf' | 'excel') => {
    const itemNotesPayload: Record<string, string> = {};
    items.forEach((r) => {
      if (r.catatan) itemNotesPayload[String(r.id)] = r.catatan;
    });
    const hambatanItem = items.find((r) => r.id === 13);

    let exportDailyScore = realDailyKpiScore;
    let exportDailyTier = realDailyKpiTier;
    try {
      const res = await fetch('/api/se/daily-activity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': user.email,
          'X-User-Role': role,
        },
        body: JSON.stringify({
          itemNotes: itemNotesPayload,
          hambatanBantuan: hambatanItem?.catatan || '',
          submittedReport: true,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data) {
          setSeRealData(json.data);
          exportDailyScore = Number(json.data?.periods?.harian?.score ?? exportDailyScore);
          exportDailyTier = String(json.data?.periods?.harian?.tier ?? exportDailyTier);
        }
      }
    } catch {
      /* tetap lanjut ekspor agar SE tidak terblokir */
    }

    const exportParams = {
      projectName: activeProject.nama,
      seName: user.name,
      seEmail: user.email,
      dateLabel: todayShort,
      kpiPeriodLabel: activePeriodLabel,
      kpiScore: period === 'harian' ? exportDailyScore : activePeriodScore,
      kpiCategory: period === 'harian' ? exportDailyTier : activePeriodCategory,
      scorecardTotal: period === 'harian' ? exportDailyScore : activePeriodScore,
      scorecardCategory: period === 'harian' ? exportDailyTier : activePeriodCategory,
      scorecardPeriodLabel: activePeriodLabel,
      scorecardRows: activePeriodRows,
      items: items.map((r) => {
        const st = evalStatus(r);
        return {
          id: r.id,
          cat: r.cat,
          item: r.item,
          target: r.target,
          realisasi: r.realisasi,
          catatan: r.catatan,
          statusLabel:
            st === 'hit'
              ? 'Tercapai'
              : st === 'near'
              ? 'Mendekati'
              : st === 'low'
              ? 'Berjalan'
              : st === 'note'
              ? 'Catatan'
              : 'Belum',
        };
      }),
    };

    if (format === 'excel') {
      exportDailyReportExcel(exportParams);
      setToast('Laporan Harian disimpan ke DB & diekspor ke Excel!');
    } else {
      exportDailyReportPdf(exportParams);
      setToast('Laporan Harian disimpan ke DB & siap cetak/simpan PDF!');
    }
    setIsExportReportModalOpen(false);
  };

  // Unit CRUD Handlers for SM
  const syncUnitsListToServer = async (
    targetProjectId: string,
    targetUnits: UnitProperty[],
    tenantKey: string
  ): Promise<boolean> => {
    if (!authSession?.token || !targetProjectId || targetUnits.length === 0) return false;
    try {
      const impBackup = loadImpersonatorBackup();
      const res = await fetch('/api/units/sync', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authSession.token}`,
          ...(impBackup && authSession.tenantId ? { 'X-Impersonate-Tenant': authSession.tenantId } : {}),
          ...(impBackup && authSession.email ? { 'X-Impersonate-Email': authSession.email } : {}),
        },
        body: JSON.stringify({
          projectId: targetProjectId,
          units: targetUnits.map((u) => ({
            unitCode: u.namaUnit,
            cluster: u.cluster,
            unitType: u.tipeUnit,
            ltSqm: u.luasTanah,
            lbSqm: u.luasBangunan,
            priceCash: u.hargaCashKeras,
            priceKpr: u.hargaCash24 || u.hargaCashKeras,
            status: u.status,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) return false;
      setPendingUnitsSync(tenantKey, targetProjectId, false);
      saveTenantOfflineUnits(tenantKey, targetProjectId, targetUnits);
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const onOnline = () => {
      const tenantKey = authSession?.tenantId || 'default';
      if (activeProjectId && hasPendingUnitsSync(tenantKey, activeProjectId)) {
        const offlineUnits = loadTenantOfflineUnits(tenantKey, activeProjectId);
        if (offlineUnits.length > 0) {
          void syncUnitsListToServer(activeProjectId, offlineUnits, tenantKey).then((ok) => {
            if (ok) setToast('Koneksi kembali: data unit offline berhasil diunggah ke server.');
          });
        }
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [activeProjectId, authSession?.token, authSession?.tenantId]);

  const handleSaveUnit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const updated: UnitProperty = {
      id: editingUnit ? editingUnit.id : String(Date.now()),
      cluster: fd.get('cluster') as string,
      namaUnit: fd.get('namaUnit') as string,
      tipeUnit: fd.get('tipeUnit') as string,
      luasTanah: Number(fd.get('luasTanah')),
      luasBangunan: Number(fd.get('luasBangunan')),
      hargaCashKeras: Number(fd.get('hargaCashKeras')),
      hargaCash6: Number(fd.get('hargaCash6')),
      hargaCash12: Number(fd.get('hargaCash12')),
      hargaCash24: Number(fd.get('hargaCash24')),
      keterangan: fd.get('keterangan') as string,
      status: fd.get('status') as 'tersedia' | 'hold' | 'booking' | 'terjual',
    };

    const nextUnits = editingUnit
      ? units.map((u) => (u.id === editingUnit.id ? updated : u))
      : [updated, ...units];
    setUnits(nextUnits);

    const tenantKey = authSession?.tenantId || 'default';
    if (activeProjectId) {
      saveTenantOfflineUnits(tenantKey, activeProjectId, nextUnits);
      setPendingUnitsSync(tenantKey, activeProjectId, true);
    }

    setShowUnitModal(false);
    setEditingUnit(null);

    if (typeof navigator !== 'undefined' && navigator.onLine && activeProjectId) {
      void syncUnitsListToServer(activeProjectId, nextUnits, tenantKey).then((ok) => {
        if (ok) {
          setToast(`Unit ${updated.namaUnit} tersimpan & disinkronkan ke server`);
        } else {
          setToast(`Unit ${updated.namaUnit} tersimpan di perangkat (siap diunggah saat koneksi stabil)`);
        }
      });
    } else {
      setToast(`Unit ${updated.namaUnit} tersimpan di perangkat (offline; akan diunggah saat online)`);
    }
  };

  const handleDeleteUnit = async (targetUnit: UnitProperty) => {
    if (!targetUnit || !activeProjectId) return;
    if (!window.confirm(`Hapus unit "${targetUnit.namaUnit}" (${targetUnit.cluster})?`)) return;
    if (authSession?.token) {
      try {
        const res = await fetch('/api/units/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authSession.token}`,
          },
          body: JSON.stringify({
            projectId: activeProjectId,
            unitId: targetUnit.id,
            unitCode: targetUnit.namaUnit,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setToast(data.error || 'Gagal menghapus unit dari server');
          return;
        }
      } catch {
        setToast('Koneksi gagal saat menghapus unit dari server');
        return;
      }
    }
    const nextUnits = units.filter((u) => u.id !== targetUnit.id);
    setUnits(nextUnits);
    const tenantKey = authSession?.tenantId || 'default';
    saveTenantOfflineUnits(tenantKey, activeProjectId, nextUnits);
    setShowUnitModal(false);
    setEditingUnit(null);
    setToast(`Unit ${targetUnit.namaUnit} berhasil dihapus`);
  };

  const handleSyncUnitsToServer = async () => {
    if (!authSession?.token || !activeProjectId) return;
    if (units.length === 0) {
      setToast('Belum ada unit untuk disinkronkan');
      return;
    }
    const tenantKey = authSession?.tenantId || 'default';
    const ok = await syncUnitsListToServer(activeProjectId, units, tenantKey);
    if (ok) {
      setToast(`${units.length} unit aktif disinkronkan ke server`);
    } else {
      saveTenantOfflineUnits(tenantKey, activeProjectId, units);
      setPendingUnitsSync(tenantKey, activeProjectId, true);
      setToast('Gagal unggah ke server — data tersimpan lokal & siap disinkronkan saat koneksi kembali');
    }
  };

  const handleEscalationDecision = async (
    id: string,
    decision: 'Disetujui' | 'Ditolak' | 'Menunggu Review'
  ) => {
    try {
      const token = authSession?.token || loadAuthSession()?.token;
      const res = await fetch('/api/escalations', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id, status: decision }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setToast(json?.error || 'Gagal memperbarui status eskalasi di server.');
        return;
      }
      setEscalations((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: decision } : item))
      );
      setToast(
        decision === 'Menunggu Review'
          ? `Pengajuan ${id} dibuka kembali untuk Review Ulang`
          : `Pengajuan ${id} ${decision}`
      );
    } catch {
      setToast('Tidak bisa menghubungi server. Coba lagi.');
    }
  };

  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (clusterFilter !== 'all' && u.cluster !== clusterFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      return true;
    });
  }, [units, clusterFilter, statusFilter]);

  const direksiPortfolioProjects = useMemo(() => {
    const dbPortfolio = Array.isArray(realSummary?.portfolioProjects)
      ? realSummary.portfolioProjects
      : [];
    const byId = new Map<string, any>();
    for (const dp of dbPortfolio) {
      byId.set(String(dp.id), dp);
    }

    // Gabungkan semua proyek aktif dari state/DB agar proyek baru langsung tampil di Dashboard Direksi
    for (const p of projects) {
      if (byId.has(p.id)) continue;
      const pUnits = isDefaultAndaraTenant ? loadUnitsForProject(p.id) : [];
      const unitTersedia = pUnits.filter((u) => u.status === 'tersedia').length;
      const unitHold = pUnits.filter((u) => u.status === 'hold').length;
      const unitBooking = pUnits.filter((u) => u.status === 'booking').length;
      const unitTerjual = pUnits.filter((u) => u.status === 'terjual').length;
      const totalUnit = Math.max(p.totalUnit || 0, pUnits.length);
      const rawType = String(p.tipe || '').toLowerCase();
      const tipe = rawType.includes('subsidi') ? 'subsidi' : rawType.includes('mewah') ? 'mewah' : 'menengah';
      const avgPrice = pUnits.length > 0
        ? Math.round(pUnits.reduce((acc, u) => acc + Number(u.hargaCashKeras || 0), 0) / pUnits.length)
        : tipe === 'subsidi' ? 166000000 : tipe === 'mewah' ? 900000000 : 550000000;
      const aktualOmzet = pUnits
        .filter((u) => u.status === 'terjual' || u.status === 'booking')
        .reduce((acc, u) => acc + Number(u.hargaCashKeras || 0), 0);
      const targetNetSales = Math.max(1, Math.ceil(totalUnit * 0.2));
      byId.set(p.id, {
        id: p.id,
        kode: (p.kode || p.id.slice(0, 6)).toUpperCase(),
        nama: p.nama,
        tipe,
        lokasi: p.lokasi || '-',
        totalUnit,
        unitTersedia: pUnits.length > 0 ? unitTersedia : totalUnit,
        unitHold,
        unitBooking,
        unitTerjual,
        targetLead: Math.max(10, totalUnit * 4),
        aktualLead: 0,
        targetBooking: Math.max(2, Math.ceil(totalUnit * 0.25)),
        aktualBooking: unitBooking,
        targetNetSales,
        aktualNetSales: unitTerjual,
        targetOmzet: targetNetSales * avgPrice,
        aktualOmzet,
      });
    }

    return Array.from(byId.values());
  }, [realSummary, projects]);

  const filteredProjects = useMemo(() => {
    return direksiPortfolioProjects.filter((p) => {
      if (tipeFilter !== 'all' && p.tipe !== tipeFilter) return false;
      if (direksiProjectFilter !== 'all' && p.kode !== direksiProjectFilter) return false;
      return true;
    });
  }, [direksiPortfolioProjects, tipeFilter, direksiProjectFilter]);

  const direksiSummary = useMemo(() => {
    const list = filteredProjects;
    const totalProjects = list.length;
    const totalTargetNetSales = list.reduce((acc, p) => acc + p.targetNetSales, 0);
    const totalAktualNetSales = list.reduce((acc, p) => acc + p.aktualNetSales, 0);
    const netSalesPct = totalTargetNetSales > 0 ? ((totalAktualNetSales / totalTargetNetSales) * 100).toFixed(1) : '0';

    const totalTargetOmzet = list.reduce((acc, p) => acc + p.targetOmzet, 0);
    const totalAktualOmzet = list.reduce((acc, p) => acc + p.aktualOmzet, 0);
    const omzetPct = totalTargetOmzet > 0 ? ((totalAktualOmzet / totalTargetOmzet) * 100).toFixed(1) : '0';

    const projectNames = list.map((p) => p.nama).join(' · ');

    return {
      totalProjects,
      totalTargetNetSales,
      totalAktualNetSales,
      netSalesPct,
      totalTargetOmzet,
      totalAktualOmzet,
      omzetPct,
      projectNames,
    };
  }, [filteredProjects]);

  const rupiah = (num: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);

  const openView = (view: DashboardView, tab?: string) => {
    if (seSupervisorLocked) {
      setSeSupervisorGateOpen(true);
      return;
    }
    setActiveView(view);
    setActiveTab(tab || '');
    if (view === 'dashboard') {
      setActiveSection('top');
    }
    navigateToView(view, tab);
    setIsMobileMoreOpen(false);
    const mainEl = document.getElementById('dashboard-scroll-container');
    if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUxModeChange = (mode: UxMode) => {
    uxPrefsChangedRef.current = true;
    const next = { ...uxPrefs, mode };
    setUxPrefs(next);
    void persistUxPrefs(next);
    setToast(mode === 'simple' ? 'Tampilan sederhana diaktifkan' : 'Mode lanjutan diaktifkan');
  };

  const handleToggleSetupStep = (stepId: SetupStepId, done: boolean) => {
    uxPrefsChangedRef.current = true;
    const next = { ...uxPrefs, setup: { ...uxPrefs.setup, [stepId]: done } };
    setUxPrefs(next);
    void persistUxPrefs(next);
  };

  const handleExitImpersonation = () => {
    const backupSession = loadImpersonatorBackup();
    clearImpersonatorBackup();
    setRealSummary(null);
    setActiveSection('top');
    if (backupSession && backupSession.role && USERS_BY_ROLE[backupSession.role]) {
      saveAuthSession(backupSession);
      setAuthSession(backupSession);
      setRole(backupSession.role);
    } else {
      const defaultItSession: AuthSession = {
        role: 'SUPERADMIN_IT',
        email: USERS_BY_ROLE.SUPERADMIN_IT.email,
        name: USERS_BY_ROLE.SUPERADMIN_IT.name,
        token: backupSession?.token || authSession?.token,
        tenantId: backupSession?.tenantId || 'andara_rejo_makmur',
        loggedInAt: new Date().toISOString(),
      };
      saveAuthSession(defaultItSession);
      setAuthSession(defaultItSession);
      setRole('SUPERADMIN_IT');
    }
    setActiveView('dashboard');
    navigateToView('dashboard');
    setViewMode('dashboard');
    setToast('Kembali ke Dashboard IT Superadmin');
  };

  const handleLogout = () => {
    if (isImpersonating()) {
      handleExitImpersonation();
      return;
    }
    void logoutFromServer();
    clearImpersonatorBackup();
    setAuthSession(null);
    setIsMobileMoreOpen(false);
    setIsNotifPanelOpen(false);
    setActiveView('dashboard');
    navigateToView('dashboard');
    setViewMode('homepage');
    setToast('Berhasil keluar dari sesi akun');
  };

  const handleMobileTabSelect = (tab: MobileNavTab) => {
    if (seSupervisorLocked) {
      setSeSupervisorGateOpen(true);
      return;
    }
    if (tab === 'lainnya') {
      setIsMobileMoreOpen((prev) => !prev);
      return;
    }
    setIsMobileMoreOpen(false);
    if (tab === 'dashboard') openView(simpleLayoutActive && role !== 'DIGITAL_MARKETING' && role !== 'LANDOWNER' ? 'today' : 'dashboard');
    else if (tab === 'today') openView('today');
    else if (tab === 'unit_park') openView('product');
    else if (tab === 'jalur') openView('jalur');
    else if (tab === 'riset') openView('riset');
    else if (tab === 'pipeline') openView('pipeline');
    else if (tab === 'rute') openView('rute');
    else if (tab === 'lapangan') openView('lapangan', 'absen');
    else if (tab === 'kinerja_se') openView('kinerja_se');
    else if (tab === 'komisi') openView('komisi');
    else if (tab === 'kalender') openView('kalender', role === 'DIGITAL_MARKETING' ? 'bank' : undefined);
    else if (tab === 'kb') openView('kb');
    else if (tab === 'pricelist') openView('pricelist');
    else if (tab === 'surat_cinta') openView('surat_cinta');
    else if (tab === 'it_hierarchy') openDashboardSection('it-hierarchy');
    else if (tab === 'org_users') openView('org_users');
    else if (tab === 'superadmin_panel') setShowSuperadminModal(true);
    else if (tab === 'control_tower') openView('control_tower');
  };

  if (
    typeof window !== 'undefined' &&
    (window.location.pathname === '/privacy-policy' ||
      window.location.pathname === '/kebijakan-privasi' ||
      window.location.pathname === '/terms' ||
      window.location.pathname === '/terms-of-service' ||
      window.location.pathname === '/terms-and-conditions' ||
      window.location.pathname === '/syarat-ketentuan')
  ) {
    const isTermsRoute =
      window.location.pathname === '/terms' ||
      window.location.pathname === '/terms-of-service' ||
      window.location.pathname === '/terms-and-conditions' ||
      window.location.pathname === '/syarat-ketentuan';
    return (
      <Suspense fallback={<PageFallback full />}>
        <PrivacyPolicyPage mode={isTermsRoute ? 'terms' : 'privacy'} />
      </Suspense>
    );
  }

  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/daftar')) {
    const planSeg = decodeURIComponent(window.location.pathname.replace(/^\/daftar\/?/, '').split('/')[0] || '').toLowerCase();
    const validPlan = planSeg === 'gold' || planSeg === 'platinum' || planSeg === 'diamond' ? planSeg : undefined;
    return <OnboardingRegistrationPage initialPlan={validPlan} />;
  }

  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/checkout/')) {
    const invNo = decodeURIComponent(window.location.pathname.replace(/^\/checkout\//, '').split('/')[0] || '');
    return <PaymentCheckoutPage invoiceNo={invNo} />;
  }

  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/p/')) {
    const slug = decodeURIComponent(window.location.pathname.replace(/^\/p\//, '').split('/')[0] || 'the-park-sukoharjo');
    return <PublicProjectSitePage slug={slug} />;
  }

  if (typeof window !== 'undefined' && (window.location.pathname === '/portal' || window.location.pathname === '/portal/login')) {
    return (
      <Suspense fallback={<PageFallback full />}>
        <CustomerPortalPage />
      </Suspense>
    );
  }

  if (typeof window !== 'undefined' && (window.location.pathname === '/bank' || window.location.pathname.startsWith('/bank/'))) {
    return (
      <Suspense fallback={<PageFallback full />}>
        <BankDashboardPage />
      </Suspense>
    );
  }

  if (typeof window !== 'undefined' && window.location.pathname === '/login') {
    return (
      <LoginPage
        onSuccessStaffLogin={(chosenRole) => {
          if (chosenRole === 'BANK_STAFF' || chosenRole === 'BANK_ADMIN') {
            window.location.assign('/bank');
            return;
          }
          const session = loadAuthSession();
          if (!session) return;
          clearImpersonatorBackup();
          setAuthSession(session);
          setRole(chosenRole in USERS_BY_ROLE ? chosenRole : ((session.role || 'SE') as RoleKey));
          setViewMode('dashboard');
          window.history.replaceState({}, '', '/');
        }}
      />
    );
  }

  if (viewMode === 'homepage' || !authSession) {
    const handleEnterDashboard = (chosenRole?: string) => {
      const session = loadAuthSession();
      if (!session) return;
      clearImpersonatorBackup();
      setAuthSession(session);
      if (chosenRole && chosenRole in USERS_BY_ROLE) {
        setRole(chosenRole as RoleKey);
      } else {
        setRole((session.role || 'SE') as RoleKey);
      }
      setViewMode('dashboard');
    };

    return <PublicHomepageV3 onEnterDashboard={handleEnterDashboard} />;
  }

  const renderSidebarNav = (onItemClick?: () => void) => {
    const handleItemClick = (action?: () => void) => {
      if (seSupervisorLocked) {
        setSeSupervisorGateOpen(true);
        if (onItemClick) onItemClick();
        return;
      }
      if (action) action();
      if (onItemClick) onItemClick();
    };

    return (
      <nav className="space-y-1">
        <button
          type="button"
          onClick={() => handleItemClick(() => openDashboardSection('top'))}
          className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
            activeView === 'dashboard' && activeSection === 'top'
              ? 'bg-amber-50 text-terracotta font-bold'
              : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
          }`}
        >
          <LayoutDashboard className="size-4 shrink-0" />
          <span>
            {role === 'REFERRAL_PARTNER'
              ? 'Dashboard Referral'
              : role === 'SALES_PARTNER'
              ? 'Dashboard Sales Mitra'
              : role === 'CLIPPER'
              ? 'Portal Clipper'
              : `Dashboard ${formatRoleDisplay(role)}`}
          </span>
        </button>

        {/* Tampilan Sidebar Khusus Mitra Eksternal (Referral Partner, Sales Partner & Clipper) */}
        {(role === 'REFERRAL_PARTNER' || role === 'SALES_PARTNER' || role === 'CLIPPER') && (
          <div className="pt-3 border-t border-warmborder space-y-1">
            <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-warmmuted mb-1.5">
              Portal Mitra Eksternal
            </p>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kb'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kb'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Database className="size-4 shrink-0" />
              <span>Brosur &amp; Materi Promo</span>
            </button>
            {(role === 'SALES_PARTNER' || role === 'REFERRAL_PARTNER') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('pricelist'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'pricelist'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <ReceiptText className="size-4 shrink-0" />
                <span>Pricelist Proyek</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('surat_cinta'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'surat_cinta'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <HeartHandshake className="size-4 shrink-0" />
              <span>Keunggulan Unit</span>
            </button>
          </div>
        )}

        {!isPlatformSuperadmin && role !== 'DIREKSI' && role !== 'REFERRAL_PARTNER' && role !== 'CLIPPER' && role !== 'LANDOWNER' && (
          <button
            type="button"
            onClick={() => handleItemClick(() => openView('pipeline'))}
            className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
              activeView === 'pipeline'
                ? 'bg-amber-50 text-terracotta font-bold'
                : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
            }`}
          >
            <Users className="size-4 shrink-0" />
            <span>{role === 'SE' ? 'Pipeline' : role === 'SALES_PARTNER' ? 'Pipeline Lead' : 'Pipeline & WA AI'}</span>
          </button>
        )}

        {role === 'SE' && (
          <>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('scorecard-bulanan'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'dashboard' && activeSection === 'scorecard-bulanan'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Award className="size-4 shrink-0" />
              <span>Scorecard Bulanan</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('laporan-harian'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'dashboard' && activeSection === 'laporan-harian'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <FileCheck className="size-4 shrink-0" />
              <span>Laporan Harian (13 Item)</span>
            </button>
          </>
        )}

        {role === 'SM' && (
          <>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('unit_park'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'unit_park'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Home className="size-4 shrink-0" />
              <span>Stok Unit &amp; Harga ({units.length || activeProject.totalUnit})</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kinerja_se'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kinerja_se'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Users className="size-4 shrink-0" />
              <span>Pantau Kinerja {Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0} SE</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('vault'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'vault'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Lock className="size-4 shrink-0" />
              <span>Dokumen Vault Pembeli</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kpr_bank'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kpr_bank'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Building2 className="size-4 shrink-0" />
              <span>Pantau Proses KPR Bank</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kso'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kso'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Landmark className="size-4 shrink-0" />
              <span>KSO Pemilik Lahan</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('transaksi'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'transaksi'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <FileText className="size-4 shrink-0" />
              <span>Transaksi &amp; Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('approvals'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'approvals'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <ShieldAlert className="size-4 shrink-0" />
              <span>Persetujuan &amp; Eskalasi</span>
            </button>
          </>
        )}

        {role === 'DIREKSI' && (
          <>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('portofolio-proyek'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <Building2 className="size-4 shrink-0" />
              <span>Portofolio Proyek</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('eskalasi-persetujuan'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <ShieldAlert className="size-4 shrink-0" />
              <span>Eskalasi Diskon &amp; Refund</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('transaksi'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'transaksi'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <FileText className="size-4 shrink-0" />
              <span>Transaksi &amp; Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kso'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kso'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Landmark className="size-4 shrink-0" />
              <span>KSO Pemilik Lahan</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('jalur'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'jalur'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Layers className="size-4 shrink-0" />
              <span>Jalur Proyek (8 Tahap)</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('referral'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'referral'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Share2 className="size-4 shrink-0" />
              <span>Mitra &amp; Program Referral</span>
            </button>
          </>
        )}

        {role === 'TL' && (
          <>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('live-sla'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <Clock className="size-4 shrink-0" />
              <span>Radar SLA ≤5 Menit</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('aturan-72jam'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <RefreshCw className="size-4 shrink-0" />
              <span>Aturan Pool 72 Jam</span>
            </button>
          </>
        )}

        {role === 'ADMIN' && (
          <>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('booking-pipeline'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <CheckCircle2 className="size-4 shrink-0" />
              <span>Verifikasi Booking H+1</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('vault'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'vault'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Lock className="size-4 shrink-0" />
              <span>Verifikasi Dokumen Vault</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kpr_bank'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kpr_bank'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Building2 className="size-4 shrink-0" />
              <span>Pengajuan KPR Multi-Bank</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('transaksi'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'transaksi'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <FileText className="size-4 shrink-0" />
              <span>Transaksi &amp; Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kso'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kso'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Landmark className="size-4 shrink-0" />
              <span>KSO Pemilik Lahan</span>
            </button>
          </>
        )}

        {role === 'IT' && (
          <>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('manage-users'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-bold text-terracotta bg-terracotta/10 hover:bg-terracotta/20 text-left cursor-pointer"
            >
              <Users className="size-4 shrink-0 text-terracotta" />
              <span>Kelola User &amp; Mitra (SP/Referral)</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('it-permissions'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <ShieldCheck className="size-4 shrink-0 text-terracotta" />
              <span>Permission Fitur Pengguna</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => setExcelMigrationPreset('auto'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-bold text-[#0B3D2E] dark:text-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100 text-left cursor-pointer"
            >
              <FileSpreadsheet className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>Migrasi Data Excel</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('audit-log'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <ShieldCheck className="size-4 shrink-0" />
              <span>Audit Trail Log 100%</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('knowledge-ai'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <Sparkles className="size-4 shrink-0 text-terracotta" />
              <span>Knowledge AI Terpusat (OCR)</span>
            </button>
          </>
        )}

        {role === 'DIGITAL_MARKETING' && (
          <>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('ad-campaigns'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <Megaphone className="size-4 shrink-0" />
              <span>Kampanye &amp; CPL Iklan</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('se-feedback'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <MessageSquare className="size-4 shrink-0" />
              <span>Umpan Balik Kualitas Lead</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openDashboardSection('ai-ad-optimizer'))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <TrendingUp className="size-4 shrink-0" />
              <span>Optimasi Iklan Otomatis</span>
            </button>
          </>
        )}

        {/* Fitur Manajemen Rekening & Audit Log (SM, Admin, Direksi, IT) */}
        {['SM', 'ADMIN', 'DIREKSI', 'IT'].includes(role) && (
          <div className="pt-3 mt-2 border-t border-warmborder space-y-1">
            <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-warmmuted mb-1">
              Manajemen Perusahaan
            </p>
            <button
              type="button"
              onClick={() => handleItemClick(() => setIsBankAccountsModalOpen(true))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <Building2 className="size-4 shrink-0 text-terracotta" />
              <span>Rekening Resmi Perusahaan</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => setIsAuditLogsModalOpen(true))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-warmmuted hover:bg-sandstone hover:text-espresso text-left cursor-pointer"
            >
              <History className="size-4 shrink-0 text-espresso" />
              <span>Riwayat Aktivitas Tim</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('org_users'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-left cursor-pointer ${
                activeView === 'org_users'
                  ? 'bg-espresso text-white font-semibold shadow-sm'
                  : 'text-warmmuted hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Users className="size-4 shrink-0 text-terracotta" />
              <span>Kelola User (6 Role)</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('analitik_konten'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs font-medium text-left cursor-pointer ${
                activeView === 'analitik_konten'
                  ? 'bg-espresso text-white font-semibold shadow-sm'
                  : 'text-warmmuted hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <BarChart3 className="size-4 shrink-0 text-emerald-700" />
              <span>Analitik Konten</span>
            </button>
          </div>
        )}

        {/* Alat Kerja Khusus Role SE (Ringkas & Terfokus) */}
        {role === 'SE' && (
          <div className="pt-4 mt-3 border-t border-warmborder">
            <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-warmmuted mb-1.5">
              Alat Kerja Sales
            </p>
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('bank_konten'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'bank_konten'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <HardDrive className="size-4 shrink-0" />
                <span>Bank Konten (Drive)</span>
              </button>
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('analitik_konten'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'analitik_konten'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <BarChart3 className="size-4 shrink-0" />
                <span>Analitik Konten</span>
              </button>
            {canReadFeature('playbook') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('playbook'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  ['playbook', 'surat_cinta', 'riset', 'target', 'kalender', 'rute'].includes(activeView)
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <BookOpen className="size-4 shrink-0" />
                <span>Playbook</span>
              </button>
            )}
            {canReadFeature('field_ops') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('lapangan'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'lapangan'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <PhoneCall className="size-4 shrink-0" />
                <span>Absen, GPS, Call</span>
              </button>
            )}
            {canReadFeature('kb') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('kb'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'kb'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <Database className="size-4 shrink-0" />
                <span>Knowledge Base Produk</span>
              </button>
            )}
            {canReadFeature('vault') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('vault'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'vault'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <Lock className="size-4 shrink-0 text-olive" />
                <span>Dokumen Vault Pembeli</span>
              </button>
            )}
            {canReadFeature('referral') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('referral'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'referral'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <Share2 className="size-4 shrink-0 text-terracotta" />
                <span>Program Referral</span>
              </button>
            )}
            {canReadFeature('garansi') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('garansi'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'garansi'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <Wrench className="size-4 shrink-0 text-warmmuted" />
                <span>Komplain &amp; Garansi Unit</span>
              </button>
            )}
            {canReadFeature('kpr_bank') && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('kpr_bank'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'kpr_bank'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <Building2 className="size-4 shrink-0 text-olive" />
                <span>Pantau Proses KPR Bank</span>
              </button>
            )}
          </div>
        )}

        {/* Materi Proyek & Pengaturan (Collapsible agar navigasi utama tetap ringkas) */}
        {role !== 'SE' && !isPlatformSuperadmin && role !== 'DIREKSI' && role !== 'REFERRAL_PARTNER' && role !== 'SALES_PARTNER' && role !== 'CLIPPER' && role !== 'LANDOWNER' && (
          <div className="pt-2 border-t border-warmborder space-y-1">
            <button
              type="button"
              onClick={() => setShowSecondaryNav((prev) => !prev)}
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider text-warmmuted hover:text-espresso hover:bg-sandstone/60 cursor-pointer"
            >
              <span>Materi &amp; Pengaturan</span>
              <ChevronDown className={`size-3.5 transition-transform ${showSecondaryNav ? 'rotate-180' : ''}`} />
            </button>
            {(showSecondaryNav ||
              ['jalur', 'riset', 'target', 'kalender', 'playbook', 'rute', 'lapangan', 'website', 'komisi', 'kb', 'surat_cinta', 'referral', 'garansi'].includes(activeView)) && (
              <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('jalur'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'jalur'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Layers className="size-4 shrink-0" />
              <span>Setup Proyek (8 Tahap)</span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick(() => openView('playbook'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                ['playbook', 'surat_cinta', 'riset', 'target', 'kalender', 'rute'].includes(activeView)
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <BookOpen className="size-4 shrink-0" />
              <span>Playbook Sales (SE/TL/SM)</span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick(() => openView('lapangan'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'lapangan'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <PhoneCall className="size-4 shrink-0" />
              <span>Absen, GPS, Call &amp; AI Guide</span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick(() => openView('website'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'website'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Globe className="size-4 shrink-0" />
              <span>Website Landing Page</span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick(() => openView('komisi'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'komisi'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Percent className="size-4 shrink-0" />
              <span>Aturan Komisi Penjualan</span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick(() => openView('kb'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'kb'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Database className="size-4 shrink-0" />
              <span>Materi, Brosur &amp; Simulasi</span>
            </button>
            {role !== 'SM' && role !== 'ADMIN' && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('vault'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'vault'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <Lock className="size-4 shrink-0 text-olive" />
                <span>Dokumen Vault</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('referral'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'referral'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Share2 className="size-4 shrink-0 text-terracotta" />
              <span>Program Referral</span>
            </button>
            <button
              type="button"
              onClick={() => handleItemClick(() => openView('garansi'))}
              className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                activeView === 'garansi'
                  ? 'bg-amber-50 text-terracotta font-bold'
                  : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
              }`}
            >
              <Wrench className="size-4 shrink-0 text-warmmuted" />
              <span>Komplain &amp; Garansi Unit</span>
            </button>
            {role !== 'SM' && (
              <button
                type="button"
                onClick={() => handleItemClick(() => openView('kpr_bank'))}
                className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                  activeView === 'kpr_bank'
                    ? 'bg-amber-50 text-terracotta font-bold'
                    : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                }`}
              >
                <Building2 className="size-4 shrink-0 text-olive" />
                <span>Pantau Proses KPR Bank</span>
              </button>
            )}
              </div>
            )}
          </div>
        )}

        {isPlatformSuperadmin && (
          <div className="pt-2 border-t border-warmborder space-y-1">
            {role === 'SUPERADMIN_IT' && (
              <>
                <span className="block px-3.5 py-1 text-[10px] font-black uppercase tracking-wider text-warmmuted">
                  Modul Admin Panel IT
                </span>
                <button
                  type="button"
                  onClick={() => handleItemClick(() => openDashboardSection('it-hierarchy'))}
                  className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                    activeView === 'dashboard' && activeSection === 'it-hierarchy'
                      ? 'bg-amber-50 text-terracotta font-bold'
                      : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                  }`}
                >
                  <Database className="size-4 shrink-0" />
                  <span>Hierarki Tenant &amp; Support</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleItemClick(() => openView('org_users'))}
                  className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
                    activeView === 'org_users'
                      ? 'bg-amber-50 text-terracotta font-bold'
                      : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
                  }`}
                >
                  <Users className="size-4 shrink-0" />
                  <span>Buat Akun &amp; Daftar Mitra</span>
                </button>
              </>
            )}
            <span className="block px-3.5 pt-2 pb-1 text-[10px] font-black uppercase tracking-wider text-terracotta">
              Platform Internal Developer Sales OS
            </span>
            <button
              type="button"
              onClick={() => handleItemClick(() => setShowSuperadminModal(true))}
              className="w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer bg-amber-500/10 text-terracotta font-extrabold border border-amber-300/60"
            >
              <ShieldCheck className="size-4 shrink-0 text-terracotta" />
              <span>Panel Superadmin Multi-Tenant</span>
            </button>
          </div>
        )}

        {SIMPLE_LAYOUT_ROLES.includes(role) && (
          <div className="pt-2 mt-2 border-t border-warmborder">
            <button
              type="button"
              onClick={() => handleItemClick(() => handleUxModeChange('simple'))}
              className="w-full flex items-center gap-2 h-9 px-3.5 rounded-xl text-[11px] font-semibold text-warmmuted hover:bg-sandstone hover:text-espresso cursor-pointer"
              title="Kembali ke tampilan sederhana: menu awam, maksimal 6 entri"
            >
              <LayoutDashboard className="size-3.5 shrink-0" />
              <span>Kembali ke Tampilan Sederhana</span>
            </button>
          </div>
        )}
      </nav>
    );
  };

  return (
    <div className={`min-h-screen md:h-[100dvh] md:overflow-hidden md:flex bg-sandstone text-espresso font-sans antialiased min-h-0 forest-role-theme glassy-shell-backdrop ${role === 'SE' ? 'se-role-theme' : ''}`}>
      {/* Sidebar Desktop (Botanical Green Glassmorphism + Claymorphism Floating Sidebar) */}
      <aside
        aria-label="Sidebar Navigasi Dasbor"
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className="glassy-sidebar hidden md:flex md:shrink-0 md:flex-col h-[100dvh] bg-white border-r border-warmborder z-30 min-h-0"
      >
        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className="glassy-sidebar-toggle"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
        </button>

        {/* Top Fixed Section (Fixed 44px left spine at px-4 = 16px) */}
        <div className="shrink-0 pt-4 pb-3 px-4 border-b border-emerald-900/10 dark:border-emerald-300/15 min-h-0">
          {/* Logo & OS Header — locked to left spine */}
          <div className="flex items-center pb-3 border-b border-emerald-900/10 dark:border-emerald-300/15">
            <div className="size-11 rounded-full grid place-items-center shrink-0 overflow-hidden glassy-clay-orb">
              <img src="/brand/d-mark.svg" alt="" className="w-full h-full object-contain p-1" aria-hidden="true" />
            </div>
            <div className="min-w-0 pl-3 glassy-inline-label">
              <p className="font-extrabold text-sm tracking-tight text-espresso truncate">Developer Sales OS</p>
              <p className="text-[10px] text-[#1f5135]/75 dark:text-[#9cb4a3] truncate">Multi-Tenant Ecosystem</p>
            </div>
          </div>

          {/* Universal Project Switcher — Hydraulic collapse (zero layout jump) */}
          {role !== 'REFERRAL_PARTNER' && role !== 'SALES_PARTNER' && role !== 'CLIPPER' && role !== 'LANDOWNER' && (
          <div className="mt-3 glassy-hydraulic">
            <div className="glassy-hydraulic-inner">
            {!isPlatformSuperadmin ? (
              <>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-warmmuted">
                    Proyek Aktif
                  </label>
                  <div className="flex items-center gap-2">
                    {canDeleteProject && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextStatus = activeProject.status === 'sold_out' ? 'aktif' : 'sold_out';
                          updateProjectStatus(activeProject.id, nextStatus);
                          setProjects((prev) =>
                            prev.map((p) => (p.id === activeProject.id ? { ...p, status: nextStatus } : p))
                          );
                          setToast(
                            nextStatus === 'sold_out'
                              ? `Proyek "${activeProject.nama}" ditandai SOLD OUT / Arsip.`
                              : `Proyek "${activeProject.nama}" diaktifkan kembali.`
                          );
                        }}
                        className={`text-[10px] font-bold hover:underline cursor-pointer ${
                          activeProject.status === 'sold_out' ? 'text-olive' : 'text-amber-700'
                        }`}
                        title="Tandai Proyek Selesai / Sold Out"
                      >
                        {activeProject.status === 'sold_out' ? 'Aktifkan' : 'Sold Out'}
                      </button>
                    )}
                    {canDeleteProject && projects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteActiveProject()}
                        className="text-[10px] font-bold text-rose-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                        title={`Hapus Proyek ${activeProject.nama}`}
                      >
                        <Trash2 className="size-3" /> Hapus
                      </button>
                    )}
                    {canAddProject && (
                      <button
                        type="button"
                        onClick={() => setShowNewProjectModal(true)}
                        className="text-[10px] font-bold text-terracotta hover:underline flex items-center gap-0.5 cursor-pointer"
                        title="Tambah Proyek Baru"
                      >
                        <Plus className="size-3" /> Tambah
                      </button>
                    )}
                  </div>
                </div>
                <CustomDropdown
                  ariaLabel="Pilih Proyek Aktif di Sidebar"
                  value={activeProjectId}
                  onChange={(val) => handleSelectProject(val)}
                  variant="compact"
                  icon={<Building2 className="size-3.5" aria-hidden="true" />}
                  options={projects.map((proj) => ({
                    value: proj.id,
                    label: proj.nama,
                    sublabel: `${proj.tipe}${proj.status === 'sold_out' ? ' · SOLD OUT' : ''}`,
                  }))}
                />
              </>
            ) : (
              <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 shadow-2xs">
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[9px] font-black uppercase tracking-wider text-terracotta">
                    Cakupan Akses
                  </span>
                  <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-terracotta text-white">
                    Global Core
                  </span>
                </div>
                <p className="text-[11px] font-bold text-espresso flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="truncate">Lintas Semua Developer</span>
                </p>
              </div>
            )}
            </div>
          </div>
          )}

          {/* Quick Action Button — morphs smoothly between full clay pill & 44x44 circle on fixed left spine */}
          {role === 'SE' && (
            <button
              onClick={() => openView('pipeline', 'new')}
              aria-label="Input Lead Baru"
              aria-disabled={seSupervisorLocked ? 'true' : undefined}
              title={seSupervisorLocked ? 'Pilih SM terlebih dahulu' : 'Input Lead & Pipeline'}
              className={`mt-3 glassy-cta-btn text-xs font-bold flex items-center cursor-pointer ${
                seSupervisorLocked ? 'opacity-40 saturate-0 cursor-not-allowed' : ''
              }`}
            >
              <span className="w-11 h-11 shrink-0 grid place-items-center">
                <Plus className="size-4 text-[#9bf6bc]" aria-hidden="true" />
              </span>
              <span className="glassy-inline-label pr-4">Input Lead Baru</span>
            </button>
          )}

          {role === 'DIGITAL_MARKETING' && (
            <button
              onClick={() => openDashboardSection('kampanye-iklan')}
              title="Input Biaya Iklan (CPL)"
              className="mt-3 glassy-cta-btn text-xs font-semibold flex items-center cursor-pointer"
            >
              <span className="w-11 h-11 shrink-0 grid place-items-center">
                <Plus className="size-4 text-amber-300" aria-hidden="true" />
              </span>
              <span className="glassy-inline-label pr-4">Input Biaya Iklan (CPL)</span>
            </button>
          )}

          {role === 'SM' && (
            <button
              onClick={() => {
                setEditingUnit(null);
                setShowUnitModal(true);
              }}
              title="Tambah Unit Proyek"
              className="mt-3 glassy-cta-btn text-xs font-semibold flex items-center cursor-pointer"
            >
              <span className="w-11 h-11 shrink-0 grid place-items-center">
                <Plus className="size-4 text-[#9bf6bc]" aria-hidden="true" />
              </span>
              <span className="glassy-inline-label pr-4">Tambah Unit Proyek</span>
            </button>
          )}

          {role === 'DIREKSI' && (
            <button
              onClick={() => openView('control_tower')}
              title="Proyeksi Akhir Bulan"
              className="mt-3 glassy-cta-btn text-xs font-semibold flex items-center cursor-pointer"
            >
              <span className="w-11 h-11 shrink-0 grid place-items-center">
                <TrendingUp className="size-4 text-amber-300" aria-hidden="true" />
              </span>
              <span className="glassy-inline-label pr-4">Proyeksi Akhir Bulan</span>
            </button>
          )}

          {isPlatformSuperadmin && (
            <button
              onClick={() => setShowSuperadminModal(true)}
              title="Superadmin Multi-Tenant"
              className="mt-3 glassy-cta-btn text-xs font-bold flex items-center cursor-pointer"
            >
              <span className="w-11 h-11 shrink-0 grid place-items-center">
                <Sparkles className="size-4 text-[#9bf6bc]" aria-hidden="true" />
              </span>
              <span className="glassy-inline-label pr-4">Superadmin Multi-Tenant</span>
            </button>
          )}
        </div>

        {/* Scrollable Navigation List with Gliding Clay+Glass Active/Hover Pills & Portal Tooltips */}
        <GlassySidebarNavHost
          collapsed={sidebarCollapsed}
          locked={seSupervisorLocked}
          activeKey={`${activeView}:${activeTab || ''}:${activeSection || ''}:${role}:${simpleLayoutActive}`}
        >
          {simpleLayoutActive ? (
            <SimpleSidebarNav
              role={role}
              activeView={activeView}
              activeTab={activeTab}
              collapsed={sidebarCollapsed}
              onNavigate={(view, tab) => openView(view, tab)}
              onOpenAdvanced={() => {
                if (seSupervisorLocked) {
                  setSeSupervisorGateOpen(true);
                  return;
                }
                handleUxModeChange('advanced');
              }}
              onOpenSuperAdmin={isPlatformSuperadmin ? () => setShowSuperadminModal(true) : undefined}
            />
          ) : (
            renderSidebarNav()
          )}
        </GlassySidebarNavHost>

        {/* User Badge Footer (Fixed shrink-0, aligned to 44px left spine, zero overlap!) */}
        <div className="shrink-0 border-t border-emerald-900/10 dark:border-emerald-300/15 min-h-0 px-4 py-3.5 bg-transparent">
          <div className="glassy-footer-card">
            <button
              type="button"
              onClick={() => openView('profile')}
              className="w-full text-left flex items-center rounded-full hover:opacity-95 transition-opacity cursor-pointer"
              title={`${displayName} · Pengaturan Profil & 2FA`}
            >
              <div className="relative size-11 rounded-full grid place-items-center text-xs font-extrabold shrink-0 glassy-clay-orb">
                <div className="w-full h-full rounded-full overflow-hidden grid place-items-center">
                  {(authSession as (AuthSession & { avatarUrl?: string }) | null)?.avatarUrl ? (
                    <img
                      src={(authSession as AuthSession & { avatarUrl?: string }).avatarUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    displayAvatarText
                  )}
                </div>
                <span className="glassy-online-dot" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 pl-3 glassy-inline-label">
                <p className="text-xs font-bold text-espresso truncate">{displayName}</p>
                <p className="text-[10px] text-[#1f5135]/75 dark:text-[#9cb4a3] truncate">{user.roleLabel} · Profil &amp; 2FA</p>
              </div>
            </button>

            <div className="glassy-hydraulic">
              <div className="glassy-hydraulic-inner">
                <div className="mt-2.5 pt-2 border-t border-emerald-900/10 dark:border-emerald-300/15 items-center justify-between text-[10px] text-warmmuted flex">
                  <span className="font-semibold text-terracotta">{formatRoleDisplay(user.role)}</span>
                  <span className="truncate max-w-[120px] font-semibold text-espresso">
                    {isPlatformSuperadmin ? 'Developer Sales OS' : activeProject.nama}
                  </span>
                </div>
                <div
                  className="mt-2 px-2.5 py-1.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center gap-2 text-[10px] text-[#0B3D2E] dark:text-emerald-200"
                  title="Koneksi dilindungi TLS (HTTPS) dan data sensitif/dokumen dienkripsi AES-256-GCM di server"
                >
                  <ShieldCheck className="size-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span className="font-bold truncate">Terenkripsi TLS &amp; AES-256</span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={isImpersonating() ? 'Kembali ke IT Superadmin' : 'Keluar'}
                  className={`mt-2.5 w-full h-8 rounded-xl text-[11px] font-bold items-center justify-center gap-1.5 transition-colors cursor-pointer border flex ${
                    isImpersonating()
                      ? 'bg-amber-400 hover:bg-amber-300 text-espresso border-amber-500 font-black shadow-xs'
                      : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500 shadow-xs'
                  }`}
                >
                  {isImpersonating() ? (
                    <>
                      <ArrowRight className="size-3.5 rotate-180" />
                      <span>Kembali ke IT Superadmin</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="size-3.5" />
                      <span>Keluar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area (Separately scrollable in desktop) */}
      <main
        id="dashboard-scroll-container"
        className="relative flex-1 min-w-0 md:h-[100dvh] md:overflow-y-auto pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-12 min-h-0 focus:outline-none se-console-canvas"
      >
        {/* Silky Emerald Top Wash for Mobile (< md) across all roles */}
        <div
          aria-hidden="true"
          className="se-mobile-header-wash pointer-events-none absolute inset-x-0 top-0 h-[240px] md:hidden"
        />
        {/* Sticky Impersonation Banner untuk Bantuan IT */}
        {isImpersonating() && (
          <div className="bg-espresso text-white px-4 py-2.5 border-b-2 border-amber-400 flex items-center justify-between z-30 sticky top-0 shadow-md">
            <div className="flex items-center gap-2 text-xs">
              <span className="size-2 rounded-full bg-amber-400 shrink-0" />
              <strong className="text-amber-300 font-semibold tracking-wide">Mode Bantuan IT Aktif:</strong>
              <span className="text-stone-300 hidden sm:inline">
                Mengakses dashboard sebagai <strong>{user.name}</strong> ({user.roleLabel}) &middot; Proyek: {activeProject.nama}
              </span>
            </div>
            <button
              type="button"
              onClick={handleExitImpersonation}
              className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-espresso font-semibold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0"
            >
              <ArrowRight className="size-3.5 rotate-180" />
              <span>Kembali ke IT Superadmin</span>
            </button>
          </div>
        )}

        {role === 'SE' && seSupervisorStatus && !seSupervisorStatus.connected && (
          <div className="mx-4 md:mx-6 lg:mx-8 mt-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-950 space-y-3 shadow-sm">
            <div>
              <p className="text-sm font-extrabold">Akun SE belum terhubung ke Sales Manager (SM)</p>
              <p className="text-xs mt-0.5 leading-relaxed">
                SM adalah supervisor Anda. Semua input lead, aktivitas, absen, dan laporan dikunci sampai akun terhubung ke SM yang aktif. Masukkan kode SM atau pilih SM di bawah, atau minta SM mengundang kode SE Anda.
              </p>
            </div>
            <OrgTeamCodeCard
              role="SE"
              onLinked={() => setSeSupervisorRefreshTick((v) => v + 1)}
            />
          </div>
        )}

        {/* Header Desktop */}
        <header className="se-dashboard-desktop-header hidden md:flex items-center justify-between gap-3 px-4 lg:px-8 py-3.5 lg:py-5 bg-white border-b border-warmborder sticky top-0 z-20">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg lg:text-xl font-extrabold text-espresso tracking-tight truncate">Developer Sales OS</h1>
              <span className="text-[11px] lg:text-xs font-bold px-2 py-0.5 rounded-md bg-amber-50 text-terracotta border border-amber-200 shrink-0">
                {role === 'REFERRAL_PARTNER'
                  ? 'Portal Referral Partner'
                  : role === 'SALES_PARTNER'
                  ? 'Portal Sales Partner'
                  : role === 'CLIPPER'
                  ? 'Portal Afiliator Clipper'
                  : simpleLayoutActive
                  ? plainRole(role)
                  : `Dashboard ${formatRoleDisplay(role)}`} · {simpleLayoutActive ? activeProject.nama : user.roleLabel}
              </span>
            </div>
            <p className="text-xs text-warmmuted mt-0.5 truncate">
              {today} ·{' '}
              {isPlatformSuperadmin ? (
                <span className="font-semibold text-terracotta">
                  Cakupan Seluruh Developer &amp; Proyek Platform
                </span>
              ) : (
                <>
                  <span className="font-semibold text-espresso">{activeProject.nama}</span> ({activeProject.tipe})
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 lg:gap-3 shrink-0">
            {/* Universal Project Pill Dropdown & Tambah Proyek Button persis di sebelahnya (Klien Developer) vs Panel Superadmin (Superadmin), disembunyikan untuk SP/Referral/Clipper */}
            {role !== 'REFERRAL_PARTNER' && role !== 'SALES_PARTNER' && role !== 'CLIPPER' && role !== 'LANDOWNER' && (!isPlatformSuperadmin ? (
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <CustomDropdown
                  ariaLabel="Pilih Proyek Aktif"
                  value={activeProjectId}
                  onChange={(val) => handleSelectProject(val)}
                  variant="pill"
                  className="w-[175px] sm:w-[215px]"
                  icon={<Building2 className="size-4" aria-hidden="true" />}
                  options={projects.map((proj) => ({
                    value: proj.id,
                    label: proj.nama,
                    sublabel: `${proj.tipe}${proj.status === 'sold_out' ? ' · SOLD OUT' : ''}`,
                  }))}
                />

                {canAddProject && (
                  <button
                    type="button"
                    onClick={() => setShowNewProjectModal(true)}
                    className="h-10 px-2.5 sm:px-3.5 rounded-xl bg-terracotta text-white hover:bg-terracotta/90 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer shrink-0"
                    title="Tambah Proyek Baru"
                  >
                    <Plus className="size-4 shrink-0" />
                    <span className="hidden xl:inline">Tambah Proyek</span>
                    <span className="hidden sm:inline xl:hidden">Proyek</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowSuperadminModal(true)}
                className="h-10 px-3.5 rounded-xl bg-amber-500/10 border border-amber-300/80 hover:bg-amber-500/20 text-terracotta text-xs font-extrabold flex items-center gap-2 transition-colors shadow-xs cursor-pointer shrink-0"
                title="Buka Panel Superadmin Multi-Tenant"
              >
                <ShieldCheck className="size-4 text-terracotta shrink-0" />
                <span className="hidden sm:inline">Panel Multi-Tenant Core</span>
              </button>
            ))}
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={isDarkTheme ? 'Aktifkan Light Theme' : 'Aktifkan Dark Theme'}
              title={isDarkTheme ? 'Beralih ke Light Theme' : 'Beralih ke Dark Theme'}
              className="h-10 w-10 rounded-xl border border-warmborder bg-surface hover:bg-sandstone text-espresso flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs"
            >
              {isDarkTheme ? <Sun className="size-4 text-amber-400" /> : <Moon className="size-4 text-espresso" />}
            </button>
            {role === 'SE' ? (
              <div className="shrink-0">
                <SeNotificationBell
                  quickStatus={seRealData?.quickStatus}
                  extra={{
                    leadsTodayValidCount: seRealData?.metrics?.leadsTodayValidCount,
                    leadsDailyTarget: seRealData?.periods?.harian?.leadsTarget,
                    needsCompletionLeadsCount: seRealData?.metrics?.needsCompletionLeadsCount,
                    waConnectionStatus: seRealData?.metrics?.waConnectionStatus,
                    totpEnabled: Boolean(authSession?.totpEnabled),
                  }}
                  externalOpen={isNotifPanelOpen}
                  onExternalOpenChange={setIsNotifPanelOpen}
                  onNavigateTarget={handleSeNotifNavigate}
                />
              </div>
            ) : (
              <RoleNotificationBell
                role={role}
                summary={realSummary}
                escalations={escalations}
                totpEnabled={Boolean(authSession?.totpEnabled)}
                externalOpen={isNotifPanelOpen}
                onExternalOpenChange={setIsNotifPanelOpen}
                onNavigateAction={handleRoleNotifNavigate}
              />
            )}
            <div className="hidden lg:flex items-center gap-2 bg-sandstone px-3 py-1.5 rounded-xl border border-warmborder text-xs shrink-0">
              <span className="size-2 rounded-full bg-olive shrink-0"></span>
              <span className="font-semibold text-espresso">Online</span>
              <span className="text-warmmuted text-[11px] hidden xl:inline">({displayName})</span>
            </div>
          </div>
        </header>

        {/* Mobile Header (Ringkas, navigasi utama di Bottom Bar; Nexa emerald personal header untuk SE) */}
        {role === 'SE' ? (
          <header className="relative z-10 md:hidden px-4 pt-5 pb-3 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => openView('profile')}
                aria-label="Profil dan pengaturan akun"
                className="size-12 rounded-2xl se-glass-chip text-white text-sm font-extrabold tracking-tight flex items-center justify-center shrink-0 overflow-hidden shadow-[0_8px_20px_rgba(0,0,0,0.14)] ring-2 ring-white/30 active:scale-95 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {(authSession as (AuthSession & { avatarUrl?: string }) | null)?.avatarUrl ? (
                  <img
                    src={(authSession as AuthSession & { avatarUrl?: string }).avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  displayAvatarText
                )}
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#DCFCE7] leading-none truncate uppercase tracking-wider">
                  Sales Executive
                </p>
                <p className="se-display text-[17px] font-extrabold leading-tight tracking-tight text-white truncate mt-0.5">
                  {activeView === 'pipeline'
                    ? 'Pipeline Lead'
                    : activeView === 'lapangan'
                    ? 'Absen & GPS'
                    : activeView === 'kinerja_se'
                    ? 'KPI & Laporan'
                    : activeView === 'bank_konten' || activeView === 'kalender'
                    ? 'Bank Konten'
                    : activeView === 'rute'
                    ? 'Rute Harian'
                    : activeView === 'kb'
                    ? 'Brosur & Simulasi'
                    : activeView === 'pricelist'
                    ? 'Pricelist'
                    : activeView === 'profile'
                    ? 'Profil & 2FA'
                    : activeProject.nama}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => toggleTheme(e)}
                aria-label={isDarkTheme ? 'Aktifkan Light Theme' : 'Aktifkan Dark Theme'}
                title={isDarkTheme ? 'Beralih ke Light Theme' : 'Beralih ke Dark Theme'}
                className="size-11 rounded-2xl se-glass-chip text-white flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {isDarkTheme ? <Sun className="size-[19px] text-[#C6F3D5]" aria-hidden="true" /> : <Moon className="size-[19px] text-white" aria-hidden="true" />}
              </button>
              <SeNotificationBell
                variant="glass-dark"
                quickStatus={seRealData?.quickStatus}
                extra={{
                  leadsTodayValidCount: seRealData?.metrics?.leadsTodayValidCount,
                  needsCompletionLeadsCount: seRealData?.metrics?.needsCompletionLeadsCount,
                  waConnectionStatus: seRealData?.metrics?.waConnectionStatus,
                  totpEnabled: Boolean(authSession?.totpEnabled),
                }}
                externalOpen={isNotifPanelOpen}
                onExternalOpenChange={setIsNotifPanelOpen}
                onNavigateTarget={handleSeNotifNavigate}
              />
            </div>
          </header>
        ) : (
        <header className="relative z-10 md:hidden px-4 pt-5 pb-3 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => openView('profile')}
              aria-label="Profil dan pengaturan akun"
              className="size-11 rounded-2xl se-glass-chip text-white text-xs font-extrabold tracking-tight flex items-center justify-center shrink-0 overflow-hidden shadow-[0_8px_20px_rgba(0,0,0,0.14)] ring-2 ring-white/30 active:scale-95 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {(authSession as (AuthSession & { avatarUrl?: string }) | null)?.avatarUrl ? (
                <img
                  src={(authSession as AuthSession & { avatarUrl?: string }).avatarUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                displayAvatarText
              )}
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#DCFCE7] leading-none truncate">
                {formatRoleDisplay(role || 'SE')}
              </p>
              <h1 className="se-display text-[17px] font-extrabold text-white leading-tight truncate mt-0.5">
                {isPlatformSuperadmin ? 'Platform Multi-Tenant' : activeProject.nama}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={isDarkTheme ? 'Aktifkan Light Theme' : 'Aktifkan Dark Theme'}
              title={isDarkTheme ? 'Beralih ke Light Theme' : 'Beralih ke Dark Theme'}
              className="size-11 rounded-2xl se-glass-chip text-white flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isDarkTheme ? <Sun className="size-[19px] text-[#C6F3D5]" aria-hidden="true" /> : <Moon className="size-[19px] text-white" aria-hidden="true" />}
            </button>
            <RoleNotificationBell
              variant="glass-dark"
              role={role}
              summary={realSummary}
              escalations={escalations}
              totpEnabled={Boolean(authSession?.totpEnabled)}
              externalOpen={isNotifPanelOpen}
              onExternalOpenChange={setIsNotifPanelOpen}
              onNavigateAction={handleRoleNotifNavigate}
            />
          </div>
        </header>
        )}

        <div id="dashboard-main" className="relative z-10 max-w-6xl mx-auto px-4 pt-2 md:px-6 lg:px-8 md:pt-6 lg:pt-8 space-y-5 md:space-y-6">
          <Suspense fallback={<PageFallback />}>
          <div key={`${role}-${activeView}-${smDashboardTab}`} className="dsos-page-transition space-y-5 md:space-y-6">
          {['surat_cinta', 'riset', 'target', 'kalender', 'playbook', 'rute'].includes(activeView) && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-warmborder rounded-2xl px-4 py-2.5 shadow-2xs">
              <button
                type="button"
                onClick={() => openView('jalur')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sandstone hover:bg-warmborder text-espresso text-xs font-extrabold cursor-pointer transition-colors"
              >
                <ArrowRight className="size-3.5 rotate-180 text-terracotta" />
                <span>Kembali ke Jalur Proyek</span>
              </button>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
                {[
                  { id: 'playbook' as const, label: 'Playbook' },
                  { id: 'surat_cinta' as const, label: 'Surat Cinta' },
                  { id: 'riset' as const, label: 'Riset Pasar' },
                  { id: 'target' as const, label: 'Target Penjualan' },
                  { id: 'kalender' as const, label: 'Kalender Konten' },
                  { id: 'rute' as const, label: 'Rute Harian' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => openView(sub.id)}
                    className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      activeView === sub.id
                        ? 'bg-terracotta text-white'
                        : 'bg-sandstone/60 hover:bg-sandstone text-espresso'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {/* HALAMAN PENUH UNTUK SETIAP MODUL (Bukan Modal/Popup) */}
          {activeView === 'profile' && (
            <ProfilePage
              onTotpStatusChanged={(enabled) =>
                setAuthSession((prev) => (prev ? { ...prev, totpEnabled: enabled } : prev))
              }
              onProfileUpdated={({ name, avatarUrl }) =>
                setAuthSession((prev) =>
                  prev
                    ? {
                        ...prev,
                        ...(name ? { name } : {}),
                        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
                      }
                    : prev
                )
              }
            />
          )}
          {activeView === 'today' && (
            <TodayPage
              role={role}
              userName={user.name}
              projectId={activeProject.id}
              projectName={activeProject.nama}
              setupDone={countDoneSteps(uxPrefs.setup)}
              setupTotal={SETUP_STEPS.length}
              onNavigate={(view, tab) => openView(view, tab)}
              onQuickAddLead={() => openView('pipeline', 'new')}
              onOpenMore={() => setIsMobileMoreOpen(true)}
              seKpi={
                role === 'SE'
                  ? {
                      dailyKpiScore: realDailyKpiScore,
                      dailyKpiTier: realDailyKpiTier,
                      scorecardTotal: Number(seRealData?.periods?.harian?.score ?? 0),
                      scorecardCategory: String(seRealData?.periods?.harian?.tier ?? 'Belum Ada Aktivitas Hari Ini'),
                      qualifiedProspectsCount: seRealData?.metrics?.qualifiedProspectsCount,
                      hotProspectsCount: seRealData?.metrics?.hotProspectsCount,
                      warmProspectsCount: seRealData?.metrics?.warmProspectsCount,
                      totalWaInteractions: seRealData?.metrics?.totalWaInteractions,
                      waSlaCompliancePercent: seRealData?.metrics?.waSlaCompliancePercent,
                      waConnectionStatus: seRealData?.metrics?.waConnectionStatus,
                      netSalesRevenueIdr: seRealData?.metrics?.netSalesRevenueIdr,
                      activePipelineValueIdr: seRealData?.metrics?.activePipelineValueIdr,
                      monthlyTargetRevenueIdr: seRealData?.metrics?.monthlyTargetRevenueIdr,
                      totalValidLeadsCount: seRealData?.metrics?.totalValidLeadsCount,
                      visitsCount: seRealData?.metrics?.visitsCount,
                      bookingsCount: seRealData?.metrics?.bookingsCount,
                      netSalesCount: seRealData?.metrics?.netSalesCount,
                      needsCompletionLeadsCount: seRealData?.metrics?.needsCompletionLeadsCount,
                      leadsTodayCount: seRealData?.metrics?.leadsTodayValidCount,
                      leadsDailyTarget: seRealData?.periods?.harian?.leadsTarget ?? 8,
                    }
                  : undefined
              }
            />
          )}

          {activeView === 'approvals' && (
            <ApprovalsInboxPage
              canDecide={['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT', 'SALES_MANAGER'].includes(role)}
              onToast={(message) => setToast(message)}
            />
          )}

          {activeView === 'guide' && (
            <GuidePage
              role={role}
              setup={uxPrefs.setup}
              onToggleStep={handleToggleSetupStep}
              onNavigate={(view, tab) => openView(view, tab)}
            />
          )}

          {activeView === 'product' && (
            <ProductSettingsPage
              role={role}
              projectId={activeProject.id}
              projectName={activeProject.nama}
              units={units}
              initialTab={activeTab}
              onAddUnit={() => {
                setEditingUnit(null);
                setShowUnitModal(true);
              }}
              onSyncUnits={() => void handleSyncUnitsToServer()}
              onOpenView={(view, tab) => openView(view, tab)}
            />
          )}

          {activeView === 'files' && (
            <FilesPaymentsPage
              role={role}
              projectId={activeProject.id}
              projectName={activeProject.nama}
              initialTab={activeTab}
              onOpenView={(view, tab) => openView(view, tab)}
            />
          )}

          {activeView === 'settings' && (
            <UxSettingsPage
              role={plainRole(role)}
              rawRole={role}
              projectName={activeProject.nama}
              mode={uxPrefs.mode}
              setup={uxPrefs.setup}
              onChangeMode={handleUxModeChange}
              onToggleStep={handleToggleSetupStep}
              onOpenGuide={() => openView('guide')}
              onOpenProfile={() => openView('profile')}
            />
          )}

          {activeView === 'pipeline' &&
            (simpleLayoutActive && ['SE', 'TL', 'SM'].includes(role) ? (
              <SimplePipelinePage
                role={role}
                projectName={activeProject.nama}
                units={units}
                initialTab={activeTab}
                leadInputLocked={seSupervisorLocked}
                onLeadInputLocked={() => setSeSupervisorGateOpen(true)}
                onOpenExcelImport={() => setExcelMigrationPreset('leads')}
                onOpenEscalation={() => setShowEscalationModal(true)}
              />
            ) : (
              <PipelinePage
                key={activeProject.id}
                user={user}
                role={role}
                projectId={activeProject.id}
                initialFilter={pipelineTargetFilter}
                leadInputLocked={seSupervisorLocked}
                onLeadInputLocked={() => setSeSupervisorGateOpen(true)}
                onDataChanged={fetchSeRealDashboard}
                onOpenExcelImport={() => setExcelMigrationPreset('leads')}
                onOpenEscalation={() => setShowEscalationModal(true)}
              />
            ))}

          {activeView === 'jalur' && (
            <JalurProyek
              variant="page"
              projectName={activeProject.nama}
              project={activeProject}
              userRole={role}
              onProjectUpdated={(updatedProjects) => {
                const byId = new Map(updatedProjects.map((u) => [u.id, u]));
                setProjects((prev) =>
                  prev.map((p) => {
                    const match = byId.get(p.id);
                    if (!match) return p;
                    return {
                      ...p,
                      katalogFile: match.katalogFile ?? p.katalogFile,
                      pricelistFile: match.pricelistFile ?? p.pricelistFile,
                      titikKoordinatList: match.titikKoordinatList ?? p.titikKoordinatList,
                      koordinatGps: match.koordinatGps ?? p.koordinatGps,
                    };
                  })
                );
              }}
              onOpenStage={(stageKey) => {
                if (stageKey === 'surat_cinta_99') openView('surat_cinta');
                else if (stageKey === 'riset_pasar') openView('riset');
                else if (stageKey === 'target_penjualan') openView('target');
                else if (stageKey === 'kalender_konten') openView('kalender');
                else if (stageKey === 'playbook') openView('playbook');
                else if (stageKey === 'rute_harian') openView('rute');
                else if (stageKey === 'website_landing') openView('website');
                else if (stageKey === 'crm_pipeline') openView('crm');
              }}
            />
          )}

          {activeView === 'riset' && (
            <MarketResearchViewer
              variant="page"
              projectId={activeProject.id}
              projectName={activeProject.nama}
              project={activeProject}
              userRole={role}
            />
          )}

          {activeView === 'target' && (
            <SalesTargetViewer
              variant="page"
              projectId={activeProject.id}
              projectName={activeProject.nama}
              totalUnits={activeProject.totalUnit}
              avgPriceIdr={(() => {
                if (activeProject.id === 'andara-village') return 550000000;
                if (activeProject.id === 'griya-andara-asri') return 185000000;
                const matches = activeProject.kisaranHarga.match(/\d+(?:[.,]\d+)?/g);
                if (matches && matches.length > 0) {
                  const nums = matches.map((m) => Number(m.replace(',', '.'))).filter((n) => Number.isFinite(n));
                  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
                  if (/m\b|miliar/i.test(activeProject.kisaranHarga)) return Math.round(avg * 1_000_000_000);
                  if (/jt|juta/i.test(activeProject.kisaranHarga)) return Math.round(avg * 1_000_000);
                }
                if (activeProject.tipe === 'Subsidi') return 166000000;
                if (activeProject.tipe === 'Menengah') return 550000000;
                return 900000000;
              })()}
              seHeadcount={Math.max(1, Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0)}
              userRole={role}
              onScenarioChange={(newScenario) => {
                setActiveScenario(newScenario);
                setToast(`Skenario target proyek diperbarui ke "${newScenario.toUpperCase()}". Ritme kerja SE telah disesuaikan.`);
              }}
            />
          )}

          {activeView === 'bank_konten' && (
            <ContentBankPage
              projectId={activeProject.id}
              projectName={activeProject.nama}
              projects={projects}
              userRole={role}
              userEmail={user.email}
            />
          )}

          {activeView === 'analitik_konten' && (
            <div className="bg-white rounded-3xl border border-warmborder shadow-xs overflow-hidden">
              <ContentAnalyticsPanel
                projectId={activeProject.id}
                projectName={activeProject.nama}
                track={role === 'SE' ? 'SALES_IN_HOUSE' : 'OFFICIAL'}
                userEmail={user.email}
                userRole={role}
                onOpenConnectModal={() => openView('kalender')}
              />
            </div>
          )}

          {activeView === 'kalender' &&
            (simpleLayoutActive && role === 'DIGITAL_MARKETING' ? (
              <SimpleDmContentBankPage
                projectId={activeProject.id}
                projectName={activeProject.nama}
              />
            ) : (
              <ContentCalendarViewer
                variant="page"
                projectId={activeProject.id}
                projectName={activeProject.nama}
                userEmail={user.email}
                userRole={role}
                onDataChanged={fetchSeRealDashboard}
              />
            ))}

          {activeView === 'playbook' && (() => {
            const [latPart, lngPart] = String(activeProject.koordinatGps || '')
              .split(',')
              .map((part) => Number(part.trim()));
            return (
              <PlaybookViewer
                variant="page"
                projectId={activeProject.id}
                projectName={activeProject.nama}
                projectLat={Number.isFinite(latPart) && Math.abs(latPart) > 0.01 ? latPart : undefined}
                projectLng={Number.isFinite(lngPart) && Math.abs(lngPart) > 0.01 ? lngPart : undefined}
                userRole={role}
                userEmail={user.email}
              />
            );
          })()}

          {activeView === 'rute' && (
            <DailyRouteViewer
              variant="page"
              projectId={activeProject.id}
              projectName={activeProject.nama}
              userEmail={user.email}
              userRole={role}
            />
          )}

          {activeView === 'lapangan' &&
            (simpleLayoutActive && role === 'TL' ? (
              <SimpleAttendancePage
                projectId={activeProject.id}
                projectName={activeProject.nama}
                userName={user.name}
                userEmail={user.email}
                onGoHome={() => openView('today')}
                onOpenRoute={() => openView('rute')}
              />
            ) : (
              <FieldOpsModal
                variant="page"
                projectId={activeProject.id}
                project={activeProject}
                projectName={activeProject.nama}
                currentSeName={user.name}
                userEmail={user.email}
                userRole={role}
                userProfile={user}
                hideAiGuide={role === 'SE'}
                planCode={effectivePlanCode}
                onDataChanged={fetchSeRealDashboard}
                onUpgradeRequest={() => {
                  openView('transaksi');
                  setToast('Buka Transaksi & Invoice untuk melihat atau upgrade paket langganan');
                }}
              />
            ))}

          {activeView === 'website' && (
            <ProjectWebsitePreview
              variant="page"
              projectId={activeProject.id}
              projectName={activeProject.nama}
              project={activeProject}
              userRole={role}
              onLeadCaptured={() => {
                setToast('Lead baru berhasil tersimpan ke CRM Proyek!');
              }}
            />
          )}

          {activeView === 'crm' && (
            <CrmPipelineView
              variant="page"
              projectId={activeProject.id}
              projectName={activeProject.nama}
              userRole={role}
            />
          )}

          {activeView === 'komisi' &&
            (simpleLayoutActive && ['SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role) ? (
              <SimpleCommissionCrudPage
                projectId={activeProject.id}
                projectName={activeProject.nama}
                role={role}
              />
            ) : (
              <CommissionSettingsModal
                variant="page"
                projectId={activeProject.id}
                projectName={activeProject.nama}
                onSaved={() => setToast('Aturan komisi berhasil diperbarui')}
              />
            ))}

          {activeView === 'kb' && (
            <KnowledgeBaseViewer
              projectId={activeProject.id}
              projectName={activeProject.nama}
            />
          )}

          {activeView === 'pricelist' && (
            <PartnerPricelistPage
              projectId={activeProject.id}
              projectName={activeProject.nama}
              projectLocation={activeProject.lokasi}
              projectType={activeProject.tipe}
              kisaranHarga={activeProject.kisaranHarga}
              pricelistFile={activeProject.pricelistFile}
              tenantId={authSession?.tenantId}
              fallbackUnits={units}
            />
          )}

          {activeView === 'surat_cinta' && (
            <LoveLetterViewerModal
              variant="page"
              isOpen={true}
              projectId={activeProject.id}
              projectName={activeProject.nama}
              projectLocation={activeProject.lokasi}
              projectType={activeProject.tipe}
              developerName={currentDevCompany}
              userRole={role}
              onClose={() => openView('dashboard')}
            />
          )}

          {activeView === 'vault' && (
            <SecureDocumentVaultPage
              projectName={activeProject.nama}
              projectId={activeProject.id}
              userRole={role}
              onOpenTickets={(leadId, unit, mode) => {
                setQueryParam('leadId', leadId);
                if (unit) setQueryParam('unit', unit);
                setQueryParam('buat', mode === 'new' ? '1' : '0');
                openView('garansi');
              }}
            />
          )}

          {activeView === 'referral' && (
            <ReferralProgramPage
              projectName={activeProject.nama}
              projectId={activeProject.id}
              userRole={role}
              userName={user.name}
              userPhone={user.noWa}
              userEmail={user.email}
              onOpenPricelist={() => openView('pricelist')}
              onSelectProject={(nextProjId, nextTenantId) => {
                if (!nextTenantId || nextTenantId === authSession?.tenantId) {
                  handleSelectProject(nextProjId);
                  setAuthSession((prev) => (prev ? { ...prev, projectId: nextProjId } : prev));
                }
              }}
            />
          )}

          {activeView === 'garansi' && (
            <CustomerComplaintsPage
              projectName={activeProject.nama}
              projectId={activeProject.id}
              userRole={role}
              onNavigate={(view, tab) => openView(view, tab)}
            />
          )}

          {activeView === 'kpr_bank' && (
            <BankSubmissionWorkflowPage
              projectName={activeProject.nama}
              projectId={activeProject.id}
              userRole={role}
            />
          )}

          {activeView === 'control_tower' && (
            <ExecutiveControlTowerPage
              userRole={role}
              portfolioProjects={direksiPortfolioProjects}
            />
          )}

          {activeView === 'org_users' && (
            <OrgUserManagementPage
              projectId={activeProject.id}
              projectName={activeProject.nama}
              projects={projects}
            />
          )}

          {activeView === 'transaksi' && (
            <TransactionsInvoicesPage
              projectId={activeProject.id}
              projectName={activeProject.nama}
              userRole={role}
              onOpenCancelSubscription={() => openView('cancel_subscription')}
              onOpenExcelImport={() => setExcelMigrationPreset('payments')}
              onOpenEscalation={() => setShowEscalationModal(true)}
            />
          )}

          {activeView === 'cancel_subscription' && (
            <CancelSubscriptionPage
              userRole={role}
              onBack={() => openView('transaksi')}
            />
          )}

          {/* ========================================================================= */}
          {/* ROLE: REFERRAL PARTNER & SALES PARTNER DASHBOARD VIEW */}
          {/* ========================================================================= */}
          {activeView === 'kso' && (
            <KsoAgreementAdminPanel
              projectId={activeProject.id}
              projectName={activeProject.nama}
            />
          )}

          {activeView === 'dashboard' && role === 'LANDOWNER' && (
            <LandownerKsoPortalPage
              userName={user.name}
              userEmail={user.email}
            />
          )}

          {activeView === 'dashboard' && role === 'CLIPPER' && (
            <ClipperPortalPage
              projectId={activeProject.id}
              projectName={activeProject.nama}
              userName={user.name}
              userPhone={user.noWa}
            />
          )}

          {activeView === 'dashboard' && (role === 'REFERRAL_PARTNER' || role === 'SALES_PARTNER') && (
            <ReferralProgramPage
              projectName={activeProject.nama}
              projectId={activeProject.id}
              userRole={role}
              userName={user.name}
              userPhone={user.noWa}
              userEmail={user.email}
              onOpenPricelist={() => openView('pricelist')}
              onSelectProject={(nextProjId, nextTenantId) => {
                if (!nextTenantId || nextTenantId === authSession?.tenantId) {
                  handleSelectProject(nextProjId);
                  setAuthSession((prev) => (prev ? { ...prev, projectId: nextProjId } : prev));
                }
              }}
            />
          )}

          {/* ========================================================================= */}
          {/* ROLE 1: SALES EXECUTIVE (SE) DASHBOARD (Dipecah jadi 3 Tab Terfokus) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'SE' && (() => {
            const totalTargetItems = items.filter((r) => r.targetNum !== null).length;
            const targetRevIdr = seRealData?.metrics?.monthlyTargetRevenueIdr || 1700000000;
            const netSalesIdr = seRealData?.metrics?.netSalesRevenueIdr ?? 0;
            const revPct = Math.min(100, Math.round((netSalesIdr / targetRevIdr) * 100));
            const leadPct = Math.min(100, Math.round(((activePeriodData.leadsCount || 0) / Math.max(1, activePeriodData.leadsTarget || 1)) * 100));
            const waOk = seRealData?.metrics?.waConnectionStatus === 'CONNECTED';
            const hotCnt = seRealData?.metrics?.hotProspectsCount ?? 0;
            const incompleteCnt = seRealData?.metrics?.needsCompletionLeadsCount ?? 0;
            const leadTone = leadPct >= 100 ? 'success' : leadPct >= 40 ? 'warning' : 'critical';
            const revTone = revPct >= 80 ? 'success' : revPct >= 30 ? 'warning' : 'critical';
            const gaugeStroke = p.score >= 80 ? '#86EFAC' : p.score >= 40 ? '#FBBF24' : '#FCA5A5';

            const seUrgencyAlerts: Array<{ id: string; tone: 'critical' | 'warning'; title: string; desc: string; cta: string; onClick: () => void }> = [];
            if (!waOk) {
              seUrgencyAlerts.push({
                id: 'wa-off',
                tone: 'critical',
                title: 'WhatsApp belum terhubung',
                desc: 'Pesan calon pembeli belum masuk otomatis ke Pipeline.',
                cta: 'Buka Pipeline',
                onClick: () => openView('pipeline'),
              });
            }
            if (hits < totalTargetItems) {
              const hr = new Date().getHours();
              seUrgencyAlerts.push({
                id: 'report-left',
                tone: hr >= 17 ? 'critical' : 'warning',
                title: `${totalTargetItems - hits} target laporan harian belum hit`,
                desc: 'Lengkapi aktivitas sebelum batas kirim pukul 18.00 WIB.',
                cta: 'Isi Laporan',
                onClick: () => setSeDashboardTab('laporan'),
              });
            }
            if (incompleteCnt > 0) {
              seUrgencyAlerts.push({
                id: 'incomplete',
                tone: 'warning',
                title: `${incompleteCnt} lead perlu dilengkapi`,
                desc: 'Lengkapi data kontak/unit agar skoring AI akurat.',
                cta: 'Lengkapi',
                onClick: () => openView('pipeline'),
              });
            }

            const pillTone = (tone: 'success' | 'warning' | 'critical' | 'neutral') =>
              tone === 'success'
                ? 'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]'
                : tone === 'warning'
                ? 'bg-amber-100 text-[#B45309] border border-amber-300'
                : tone === 'critical'
                ? 'bg-red-100 text-[#B91C1C] border border-red-200'
                : 'bg-[#EBF4EE] text-[#143321] border border-[#D4E4D8]';

            const firstName = (user.name || 'Sales').trim().split(/\s+/)[0];
            const remainingItems = Math.max(0, totalTargetItems - hits);
            const currentHour = new Date().getHours();
            const activeScore = activePeriodScore;
            const activeScoreCategory = activePeriodCategory;
            const activeScoreRows = activePeriodRows;
            const periodLabel = activePeriodLabel;
            const scorecardStatusLabel =
              period === 'harian'
                ? remainingItems === 0
                  ? 'Target Harian Selesai'
                  : 'Batas 18.00 WIB'
                : period === 'minggu'
                ? '7 Hari Terakhir'
                : 'Bulan Ini';
            const scorecardStatusDetail =
              period === 'harian' ? `${hits}/${totalTargetItems} item terisi` : activePeriodData.meta;
            const scorecardStatusDesc =
              period === 'harian'
                ? remainingItems === 0
                  ? 'Semua item laporan otomatis & manual hari ini sudah terpenuhi.'
                  : `${remainingItems} item harian belum tercapai. Tekan Detail untuk mengecek mana yang sudah dan belum terisi.`
                : `Skor ${periodLabel.toLowerCase()} sama dengan kartu dashboard untuk periode yang dipilih.`;
            const scorecardTone = activeScore >= 80 ? 'success' : activeScore >= 40 ? 'warning' : 'critical';
            const scStroke = activeScore >= 80 ? '#86EFAC' : activeScore >= 40 ? '#FBBF24' : '#FCA5A5';
            const scRadius = 40;
            const scCirc = 2 * Math.PI * scRadius;
            const scOffset = scCirc * (1 - Math.min(100, Math.max(0, activeScore)) / 100);
            const deadlineTone =
              remainingItems === 0 ? 'success' : currentHour >= 17 ? 'critical' : currentHour >= 15 ? 'warning' : 'neutral';
            const complaintItem = items.find((r) => r.id === 13);

            return (
            <div className="space-y-4 sm:space-y-5">
              {/* Sapaan putih di BAWAH header (HANYA muncul di Tab Dashboard!) */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="px-0.5">
                  <h2 className="se-display text-2xl sm:text-[26px] font-extrabold tracking-tight leading-tight text-white md:text-[#0E291A] dark:md:text-[#EDF5EE]">
                    {seDashboardTab === 'dashboard' ? `Halo, ${firstName}` : 'Laporan Harian'}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-[#DCFCE7] md:text-[#4F6B59] dark:md:text-[#9CB4A3] mt-0.5">
                    {seDashboardTab === 'dashboard'
                      ? 'Semangat kejar target dan jaga SLA balas hari ini.'
                      : 'Ringkasan scorecard & catatan keluhan hari ini.'}
                  </p>
                </div>

                {/* 2 Tab Glassmorphism (50/50, tanpa geser, klik saja) */}
                <div
                  role="tablist"
                  aria-label="Menu Dashboard SE"
                  className="se-glass-tab-bar grid grid-cols-2 gap-1 rounded-full p-1 w-full md:w-[330px] shrink-0"
                >
                  {(
                    [
                      { id: 'dashboard', label: 'Dashboard' },
                      { id: 'laporan', label: 'Laporan Harian' },
                    ] as const
                  ).map((t) => {
                    const active = seDashboardTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSeDashboardTab(t.id)}
                        className={`min-h-[42px] md:min-h-[38px] px-3 rounded-full text-xs sm:text-[13px] font-extrabold whitespace-nowrap transition cursor-pointer flex items-center justify-center gap-1.5 ${
                          active
                            ? 'bg-white text-[#0E291A] shadow-[0_4px_12px_rgba(14,41,26,0.14)] md:bg-[#143321] md:text-white dark:bg-[#1F8A48] dark:text-[#F0FDF4]'
                            : 'text-[#0E291A] hover:bg-white/40 md:text-[#143321] md:hover:bg-white/65 dark:text-[#CBE0D1] dark:hover:bg-white/10'
                        }`}
                      >
                        <span>{t.label}</span>
                        {t.id === 'laporan' && remainingItems > 0 && (
                          <span
                            className={`inline-flex min-w-[20px] h-[19px] items-center justify-center rounded-full px-1 text-[10px] font-black tabular-nums ${
                              active
                                ? currentHour >= 17
                                  ? 'bg-[#DC2626] text-white'
                                  : 'bg-amber-200 text-[#92400E] md:bg-[#C6F3D5] md:text-[#0E291A]'
                                : currentHour >= 17
                                ? 'bg-[#DC2626] text-white'
                                : 'bg-white/90 text-[#92400E] md:bg-amber-100 md:text-[#B45309]'
                            }`}
                          >
                            {remainingItems}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TAB 1: DASHBOARD (Ringkasan Murni + Urgensi Merah/Kuning/Hijau) */}
              {seDashboardTab === 'dashboard' && (
                <>
                  {/* Tindakan Hari Ini (Mobile Priority Card) */}
                  <SeMobileActionCard
                    hits={hits}
                    totalItems={totalTargetItems}
                    onJumpToReport={() => setSeDashboardTab('laporan')}
                    onExportReport={() => setIsExportReportModalOpen(true)}
                  />

                  {/* Top Split KPI Card & Monthly Revenue */}
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5">
                    <div className="lg:col-span-4 se-m3-hero text-white rounded-[26px] p-5 sm:p-6 flex flex-col justify-between shadow-[0_14px_34px_rgba(14,41,26,0.16)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#86EFAC]">
                          {p.label}
                        </span>
                        <div className="inline-flex rounded-full bg-white/12 p-0.5">
                          {(['harian', 'minggu', 'bulan'] as PeriodKey[]).map((pr) => (
                            <button
                              key={pr}
                              onClick={() => setPeriod(pr)}
                              className={`min-h-[34px] md:min-h-0 px-3 py-1.5 md:px-2.5 md:py-1 text-xs rounded-full transition-all cursor-pointer ${
                                period === pr
                                  ? 'bg-[#C6F3D5] text-[#0E291A] font-extrabold shadow-xs'
                                  : 'text-white/85 font-medium hover:text-white'
                              }`}
                            >
                              {pr.charAt(0).toUpperCase() + pr.slice(1)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="my-4 sm:my-5 flex items-center gap-4 sm:gap-5">
                        <SeKpiGauge
                          score={Number(p.score || 0)}
                          maxScore={p.maxScore}
                          stroke={gaugeStroke}
                          periodKey={period}
                        />
                        <div>
                          <p className="text-base font-bold text-white">{p.tier}</p>
                          <p className="text-xs text-white/80 mt-1 tabular-nums">{p.meta}</p>
                          <span className="inline-block mt-2 text-[10px] bg-white/16 px-2.5 py-0.5 rounded-full text-[#C6F3D5] font-semibold">
                            Aturan Balas &le; 5 Menit
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-white/80 pt-3 border-t border-white/15">
                        Scorecard {periodLabel}: <strong className="text-white tabular-nums"><SeAnimNumber value={Number(activeScore || 0)} decimals={Number.isInteger(Number(activeScore || 0)) ? 0 : 1} resetKey={period} /> Poin ({activeScoreCategory})</strong>
                      </p>
                    </div>

                    <div className="lg:col-span-8 flex flex-col gap-4 md:gap-5">
                      {/* 3 Kartu Ringkasan dengan Urgensi Merah/Kuning/Hijau */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => openView('pipeline')}
                          className="col-span-2 sm:col-span-1 se-clay-tile rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between text-left cursor-pointer transition hover:-translate-y-0.5 min-w-0"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] sm:text-xs font-bold text-warmmuted truncate">
                              {activePeriodData.leadCardTitle}
                            </p>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${pillTone(leadTone)}`}>
                              <SeAnimNumber value={leadPct} resetKey={period} />%
                            </span>
                          </div>
                          <p className="se-display text-xl sm:text-2xl font-extrabold tabular-nums text-espresso mt-1.5 truncate">
                            <SeAnimNumber value={activePeriodData.leadsCount ?? 0} resetKey={period} />
                            <span className="text-xs font-normal text-warmmuted">
                              /{activePeriodData.leadsTarget}
                            </span>
                          </p>
                          <p className="text-[11px] font-medium text-warmmuted mt-2 pt-1.5 border-t border-warmborder/70 truncate">
                            {activePeriodData.leadsSubtext}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => openView('pipeline')}
                          className="se-clay-tile rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between text-left cursor-pointer transition hover:-translate-y-0.5 min-w-0"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="text-[11px] sm:text-xs font-bold text-warmmuted truncate">BANT &ge; 7</p>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${pillTone(hotCnt > 0 ? 'warning' : 'neutral')}`}>
                              <SeAnimNumber value={hotCnt} resetKey={period} /> Hot
                            </span>
                          </div>
                          <p className="se-display text-xl sm:text-2xl font-extrabold tabular-nums text-espresso mt-1.5 truncate">
                            <SeAnimNumber value={seRealData?.metrics?.qualifiedProspectsCount ?? 0} resetKey={period} />
                          </p>
                          <p className="text-[11px] font-medium text-warmmuted mt-2 pt-1.5 border-t border-warmborder/70 truncate">
                            <SeAnimNumber value={seRealData?.metrics?.warmProspectsCount ?? 0} resetKey={period} /> Warm
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => openView('pipeline')}
                          className="se-clay-tile rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between text-left cursor-pointer transition hover:-translate-y-0.5 min-w-0"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="text-[11px] sm:text-xs font-bold text-warmmuted truncate">WA &amp; SLA</p>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${pillTone(waOk ? 'success' : 'critical')}`}>
                              {waOk ? 'Aktif' : 'Putus'}
                            </span>
                          </div>
                          <p className="se-display text-xl sm:text-2xl font-extrabold tabular-nums text-espresso mt-1.5 truncate">
                            <SeAnimNumber value={seRealData?.metrics?.totalWaInteractions ?? 0} resetKey={period} />
                            <span className="text-xs font-semibold text-warmmuted"> · <SeAnimNumber value={seRealData?.metrics?.waSlaCompliancePercent ?? 100} resetKey={period} />%</span>
                          </p>
                          <p className="text-[11px] font-medium text-warmmuted mt-2 pt-1.5 border-t border-warmborder/70 truncate">
                            <SeAnimNumber value={seRealData?.metrics?.waInboundMessages ?? 0} resetKey={period} /> Masuk · <SeAnimNumber value={seRealData?.metrics?.waOutboundMessages ?? 0} resetKey={period} /> Balas
                          </p>
                        </button>
                      </div>

                      {/* Ringkasan Closing Terverifikasi (Ringkas & Bersih) */}
                      <div className="se-clay-card rounded-[24px] p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2.5">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                              Closing Bulan Ini (Net Sales Real)
                            </p>
                            <p className="se-display text-2xl sm:text-3xl font-extrabold tabular-nums text-espresso mt-1">
                              <SeAnimNumber value={netSalesIdr} formatter={rupiah} resetKey={period} />
                            </p>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${pillTone(revTone)}`}>
                            <SeAnimNumber value={revPct} resetKey={period} />% Target
                          </span>
                        </div>

                        <div className="h-2.5 rounded-full bg-[#EBF4EE] overflow-hidden">
                          <SeAnimBar
                            widthPct={Math.max(revPct > 0 ? 6 : 0, revPct)}
                            resetKey={period}
                            className={`h-full rounded-full ${
                              revTone === 'success' ? 'bg-[#16A34A]' : revTone === 'warning' ? 'bg-[#F59E0B]' : 'bg-[#DC2626]'
                            }`}
                          />
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-center pt-1">
                          <div className="rounded-xl bg-[#F5FAF6] py-2 px-1">
                            <p className="text-base font-extrabold tabular-nums text-espresso"><SeAnimNumber value={seRealData?.metrics?.totalValidLeadsCount ?? 0} resetKey={period} /></p>
                            <p className="text-[10px] font-semibold text-warmmuted">Lead</p>
                          </div>
                          <div className="rounded-xl bg-[#F5FAF6] py-2 px-1">
                            <p className="text-base font-extrabold tabular-nums text-espresso"><SeAnimNumber value={seRealData?.metrics?.visitsCount ?? 0} resetKey={period} /></p>
                            <p className="text-[10px] font-semibold text-warmmuted">Survei</p>
                          </div>
                          <div className="rounded-xl bg-[#F5FAF6] py-2 px-1">
                            <p className="text-base font-extrabold tabular-nums text-espresso"><SeAnimNumber value={seRealData?.metrics?.bookingsCount ?? 0} resetKey={period} /></p>
                            <p className="text-[10px] font-semibold text-warmmuted">Booking</p>
                          </div>
                          <div className="rounded-xl bg-[#F5FAF6] py-2 px-1">
                            <p className="text-base font-extrabold tabular-nums text-espresso"><SeAnimNumber value={seRealData?.metrics?.netSalesCount ?? 0} resetKey={period} /></p>
                            <p className="text-[10px] font-semibold text-warmmuted">Closing</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-warmborder/70">
                          <span className="text-xs text-warmmuted">
                            Potensi aktif: <strong className="text-espresso tabular-nums"><SeAnimNumber value={seRealData?.metrics?.activePipelineValueIdr ?? 0} formatter={rupiah} resetKey={period} /></strong>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openView('pipeline')}
                              className="min-h-[38px] px-4 rounded-full bg-[#143321] text-white text-xs font-bold hover:bg-[#15803D] transition cursor-pointer"
                            >
                              Buka Pipeline
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Prioritas Perhatian (Merah / Kuning / Hijau) */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between px-0.5">
                      <h3 className="text-sm font-extrabold text-espresso">Prioritas Perhatian</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${pillTone(
                        seUrgencyAlerts.some((a) => a.tone === 'critical') ? 'critical' : seUrgencyAlerts.length > 0 ? 'warning' : 'success'
                      )}`}>
                        {seUrgencyAlerts.length}
                      </span>
                    </div>
                    {seUrgencyAlerts.length === 0 ? (
                      <div className="flex items-center gap-3 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[#143321] dark:border-emerald-500/25 dark:bg-emerald-950/35 dark:text-emerald-100">
                        <CheckCircle2 className="size-5 text-[#16A34A] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                        <p className="text-xs sm:text-sm font-bold">Semua target &amp; koneksi WA aman.</p>
                      </div>
                    ) : (
                      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {seUrgencyAlerts.map((alert) => (
                          <li
                            key={alert.id}
                            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                              alert.tone === 'critical'
                                ? 'border-red-200 bg-red-50 text-[#7F1D1D] dark:border-red-500/28 dark:bg-red-950/35 dark:text-rose-100'
                                : 'border-amber-300 bg-amber-50 text-[#78350F] dark:border-amber-500/28 dark:bg-amber-950/35 dark:text-amber-100'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-extrabold truncate">{alert.title}</p>
                              <p className="text-[11px] opacity-85 line-clamp-1 mt-0.5">{alert.desc}</p>
                            </div>
                            <button
                              type="button"
                              onClick={alert.onClick}
                              className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold text-white cursor-pointer transition active:scale-95 ${
                                alert.tone === 'critical' ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#B45309] hover:bg-[#92400E]'
                              }`}
                            >
                              {alert.cta}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* 1 Kartu Pintasan Menuju Laporan Harian & Scorecard */}
                  <button
                    type="button"
                    onClick={() => setSeDashboardTab('laporan')}
                    className="w-full se-clay-tile rounded-2xl p-4 flex items-center justify-between gap-3 text-left cursor-pointer transition hover:-translate-y-0.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-warmmuted">Scorecard &amp; Laporan Harian</p>
                      <p className="text-sm font-extrabold text-espresso mt-0.5 tabular-nums">
                        <SeAnimNumber value={Number(activeScore || 0)} decimals={Number.isInteger(Number(activeScore || 0)) ? 0 : 1} resetKey={period} /> Poin · <SeAnimNumber value={hits} resetKey={period} />/{totalTargetItems} target tercapai
                      </p>
                    </div>
                    <span className="min-h-[40px] px-4 rounded-full bg-[#143321] text-white text-xs font-bold inline-flex items-center shrink-0">
                      Buka
                    </span>
                  </button>

                  {/* Tim & Kode SE di tab Dashboard (mode lanjutan) */}
                  <OrgTeamCodeCard role="SE" collapsible />
                </>
              )}

              {/* TAB 2: LAPORAN HARIAN (Scorecard Estetik + Glass Chip + Tombol Detail, Keluhan Hari Ini, Kode SM ringkas) */}
              {seDashboardTab === 'laporan' && (
                <div className="space-y-4 sm:space-y-5">
                  {/* ATAS: Card Scorecard Bulanan (Botanical Hero + Frosted Glass Gauge Chip) */}
                  <section
                    id="scorecard-bulanan"
                    className="se-m3-hero relative overflow-hidden rounded-[28px] p-5 sm:p-6 text-white shadow-[0_18px_42px_rgba(14,41,26,0.20)] space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#86EFAC]">
                          Scorecard {periodLabel}
                        </p>
                        <p className="text-xs text-white/80 mt-0.5">
                          {period === 'harian'
                            ? 'Progres 12 item laporan harian hari ini'
                            : period === 'minggu'
                            ? 'Evaluasi 4 komponen KPI 7 hari terakhir'
                            : 'Evaluasi berbobot SOP Playbook §6.4'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-full bg-white/12 p-0.5">
                          {(['harian', 'minggu', 'bulan'] as PeriodKey[]).map((pr) => (
                            <button
                              key={pr}
                              type="button"
                              onClick={() => setPeriod(pr)}
                              className={`min-h-[32px] md:min-h-0 px-3 py-1 md:px-2.5 md:py-1 text-xs rounded-full transition-all cursor-pointer ${
                                period === pr
                                  ? 'bg-[#C6F3D5] text-[#0E291A] font-extrabold shadow-xs'
                                  : 'text-white/85 font-medium hover:text-white'
                              }`}
                            >
                              {pr.charAt(0).toUpperCase() + pr.slice(1)}
                            </button>
                          ))}
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                            scorecardTone === 'success'
                              ? 'bg-[#C6F3D5] text-[#0E291A]'
                              : scorecardTone === 'warning'
                              ? 'bg-[#FDE68A] text-[#78350F]'
                              : 'bg-[#FECACA] text-[#7F1D1D]'
                          }`}
                        >
                          {activeScoreCategory}
                        </span>
                      </div>
                    </div>

                    {/* Glass Score Panel (Elemen Glass #2 di layar ini, selaras R-10) */}
                    <div className="se-glass-chip rounded-[24px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="relative size-24 shrink-0 self-center sm:self-auto grid place-items-center">
                        <svg viewBox="0 0 96 96" className="size-24 -rotate-90" aria-hidden="true">
                          <circle cx="48" cy="48" r={scRadius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="8" />
                          <circle
                            cx="48"
                            cy="48"
                            r={scRadius}
                            fill="none"
                            stroke={scStroke}
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeDasharray={scCirc}
                            strokeDashoffset={scOffset}
                            className="transition-[stroke-dashoffset] duration-500 ease-out"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="se-display text-2xl font-extrabold tabular-nums text-white leading-none">
                            {activeScore}
                          </span>
                          <span className="text-[10px] font-semibold text-white/75 mt-1">/ 100</span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                              period !== 'harian'
                                ? 'bg-white/18 text-white'
                                : remainingItems === 0
                                ? 'bg-[#C6F3D5] text-[#0E291A]'
                                : deadlineTone === 'critical'
                                ? 'bg-[#DC2626] text-white'
                                : deadlineTone === 'warning'
                                ? 'bg-[#F59E0B] text-[#0E291A]'
                                : 'bg-white/18 text-white'
                            }`}
                          >
                            {scorecardStatusLabel}
                          </span>
                          <span className="text-xs font-semibold text-[#DCFCE7] tabular-nums">
                            {scorecardStatusDetail}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-white/85">
                          {scorecardStatusDesc}
                        </p>
                      </div>
                    </div>

                    {/* Ringkasan Komponen Scorecard (Compact Mini Meters) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {activeScoreRows.map((s: any) => {
                        const bobotMax = parseFloat(String(s.bobot).replace(/[^0-9.]/g, '')) || 10;
                        const poinVal = parseFloat(String(s.poin).replace(/[^0-9.]/g, '')) || 0;
                        const pct = Math.min(100, Math.round((poinVal / Math.max(1, bobotMax)) * 100));
                        return (
                          <div key={s.komponen} className="rounded-2xl bg-white/8 border border-white/12 px-3 py-2.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[11px] font-bold text-white/90 truncate">{s.komponen}</span>
                              <span className="text-[10px] font-extrabold text-[#C6F3D5] tabular-nums shrink-0">{s.poin}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pct >= 80 ? 'bg-[#86EFAC]' : pct >= 40 ? 'bg-[#FBBF24]' : 'bg-[#FCA5A5]'
                                }`}
                                style={{ width: `${Math.max(poinVal > 0 ? 10 : 0, pct)}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-white/65 truncate tabular-nums">Bobot {s.bobot}</p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Tombol Detail (utama) + Export */}
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsSeReportDetailOpen(true)}
                        className="min-h-[46px] px-4 rounded-full bg-[#C6F3D5] hover:bg-white text-[#0E291A] dark:text-[#0A1A11] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
                      >
                        <span>Detail</span>
                        {period === 'harian' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#143321] text-white text-[10px] font-black tabular-nums">
                            {hits}/{totalTargetItems}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsExportReportModalOpen(true)}
                        className="min-h-[46px] px-4 rounded-full bg-white/14 hover:bg-white/22 border border-white/28 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
                      >
                        <Download className="size-4 shrink-0" aria-hidden="true" />
                        <span>Export</span>
                      </button>
                    </div>
                  </section>

                  {/* 2. Rincian Laporan Harian (langsung di bawah Scorecard, di luar Detail) */}
                  <SeDailyReportDetailPanel
                    key={activeProject.id}
                    projectName={activeProject.nama}
                    projectId={activeProject.id}
                    scorecardSummary={{
                      periodLabel: activePeriodLabel,
                      total: activePeriodScore,
                      category: activePeriodCategory,
                      rows: activePeriodRows,
                    }}
                  />

                  {/* 3. Keluhan & Hambatan Hari Ini (2x2 preset grid, tanpa tumpuk 1 kolom) */}
                  {(() => {
                    const rawNote = complaintItem?.catatan || '';
                    const isLoadingPlaceholder = rawNote.trim().toLowerCase().startsWith('memuat data real');
                    const cleanNote = isLoadingPlaceholder ? '' : rawNote;
                    const hasNote = Boolean(cleanNote.trim());
                    const shortPresets = [
                      { short: 'Aman & lancar', full: 'Aman & lancar sesuai target' },
                      { short: 'Bantuan closing SM', full: 'Butuh bantuan closing SM' },
                      { short: 'Materi promo baru', full: 'Butuh materi promo terbaru' },
                      { short: 'Kendala cuaca', full: 'Kendala cuaca saat canvassing' },
                    ];
                    return (
                      <section
                        id="laporan-harian"
                        className="se-clay-card rounded-[24px] p-4 sm:p-5 space-y-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="se-display text-base font-extrabold text-espresso">
                              Keluhan &amp; Hambatan
                            </h3>
                            <p className="text-xs text-warmmuted mt-0.5">
                              Pilih cepat atau tulis kendala lapangan hari ini.
                            </p>
                          </div>
                          <span
                            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              hasNote
                                ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                                : 'bg-amber-100 text-[#B45309] border-amber-300'
                            }`}
                          >
                            {hasNote ? 'Tercatat' : 'Belum diisi'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {shortPresets.map((preset) => {
                            const selected = cleanNote === preset.full;
                            return (
                              <button
                                key={preset.short}
                                type="button"
                                onClick={() => complaintItem && updateItem(complaintItem.id, 'catatan', preset.full)}
                                className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border text-center transition active:scale-[0.97] cursor-pointer leading-tight ${
                                  selected
                                    ? 'bg-[#143321] text-white border-[#143321] shadow-xs'
                                    : 'bg-[#F5FAF6] text-[#143321] border-[#D4E4D8] hover:bg-[#DCFCE7]'
                                }`}
                              >
                                {preset.short}
                              </button>
                            );
                          })}
                        </div>

                        <textarea
                          rows={2}
                          value={cleanNote}
                          onChange={(e) => complaintItem && updateItem(complaintItem.id, 'catatan', e.target.value)}
                          placeholder="Tulis kendala atau bantuan yang dibutuhkan dari SM..."
                          className="w-full rounded-2xl border border-[#D4E4D8] bg-[#F5FAF6] px-3.5 py-2.5 text-sm text-[#0E291A] placeholder:text-[#6B8575] focus:bg-white focus:border-[#15803D] focus:outline-none resize-none"
                        />

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] font-medium text-warmmuted">
                            Tersimpan otomatis
                          </span>
                          <button
                            type="button"
                            onClick={() => void refreshWorkspace(true)}
                            className="min-h-[38px] px-3.5 rounded-full bg-[#EBF4EE] text-[#143321] border border-[#D4E4D8] text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#DCFCE7] cursor-pointer shrink-0"
                          >
                            <RefreshCw className="size-3.5" aria-hidden="true" />
                            <span>Sinkronkan DB</span>
                          </button>
                        </div>
                      </section>
                    );
                  })()}

                  {/* Sheet/Modal Detail (12 Item rapi 2 blok + Checklist Playbook) */}
                  <SeReportDetailSheet
                    isOpen={isSeReportDetailOpen}
                    onClose={() => setIsSeReportDetailOpen(false)}
                    items={list}
                    evalStatus={evalStatus}
                    onUpdateItem={updateItem}
                    renderCustomRealisasi={renderActivityCounterControls}
                    onSyncDb={() => refreshWorkspace(true)}
                    extraSections={<PlaybookDailyChecklist userEmail={user.email} />}
                  />
                </div>
              )}
            </div>
            );
          })()}

          {/* ========================================================================= */}
          {/* ROLE 2: TEAM LEADER (TL) DASHBOARD (AI SM/TL & HUMAN SUPERVISOR) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'TL' && (
            <div className="space-y-6">
              {/* AI Morning Huddle Banner */}
              <div className="se-m3-hero text-white rounded-[26px] p-5 sm:p-6 border border-[#16A34A]/20 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="se-glass-chip inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-[#C6F3D5]">
                      <span className="size-2 rounded-full bg-[#86EFAC]" aria-hidden="true"></span>
                      AI Morning Huddle 07.25
                    </span>
                  </div>
                  <h2 className="se-display text-lg sm:text-xl font-extrabold text-white">Briefing Otomatis ke Tim 3 SE Hari Ini</h2>
                  <p className="text-xs text-[#DCECE1] max-w-2xl leading-relaxed">
                    AI TL telah mengirim pesan briefing pukul 07.25: Target hari ini 2 Prospek BANT ≥7 per SE,
                    prioritas follow-up Hot Prospek, dan monitoring {units.length} unit pada {activeProject.nama}.
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => {
                      const msg = `Briefing AI TL (${activeProject.nama}): Target hari ini 2 Prospek BANT >= 7 per SE, prioritas follow-up Hot Prospek, monitoring ${units.length} unit.`;
                      if (navigator.clipboard?.writeText) {
                        void navigator.clipboard.writeText(msg);
                      }
                      setToast('Teks briefing disalin ke clipboard & membuka Pipeline');
                      openView('pipeline');
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#C6F3D5] text-[#0E291A] text-xs font-extrabold hover:bg-[#DCFCE7] cursor-pointer flex items-center gap-2 shadow-[0_8px_18px_-8px_rgba(198,243,213,0.6)] transition"
                  >
                    <MessageSquare className="size-4" aria-hidden="true" /> Broadcast Ulang WA
                  </button>
                </div>
              </div>

              {/* Laporan Harian Terpadu TL + SE Binaan (sama seperti SM) */}
              <SmDailyReportPanel key={activeProject.id} projectName={activeProject.nama} projectId={activeProject.id} />

              {/* Radar Speed to Lead ≤ 5 Menit */}
              <section id="live-sla" className="se-clay-card rounded-[24px] overflow-hidden">
                <div className="p-5 border-b border-warmborder flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Clock className="size-4 text-terracotta" />
                      <h2 className="text-base font-bold text-espresso">Live Radar Speed-to-Lead (SOP ≤ 5 Menit)</h2>
                    </div>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Lead yang tidak direspons dalam 5 menit otomatis ditegur AI &amp; dialihkan ke SE piket lain.
                    </p>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 bg-amber-50 text-terracotta rounded-lg">
                    Target: ≤ 5 Menit
                  </span>
                </div>

                <div className="divide-y divide-warmborder">
                  {(realSummary?.liveSlaLeads?.length ? realSummary.liveSlaLeads.map((l: any) => ({
                    id: l.id,
                    namaLead: l.namaLead,
                    sumber: l.tahap,
                    noWa: '-',
                    assignedSe: l.seNama,
                    menitBerjalan: l.durasiMenit,
                    status: l.statusSla === 'aman' ? 'Aman' : l.statusSla === 'warning_sla' ? 'Peringatan 5 Mnt' : 'Dialihkan Pool',
                  })) : []).map((l: any) => (
                    <div key={l.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-espresso">{l.namaLead}</span>
                          <span className="text-[11px] text-warmmuted">({l.sumber})</span>
                          <span className="text-[11px] font-mono text-terracotta">{l.noWa}</span>
                        </div>
                        <p className="text-xs text-warmmuted mt-1">
                          Ditugaskan ke: <strong className="text-espresso">{l.assignedSe}</strong> · Berjalan:{' '}
                          <span className="font-bold tabular-nums text-espresso">{l.menitBerjalan} menit</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1 rounded-lg text-xs font-bold ${
                            l.status === 'Aman'
                              ? 'bg-lime-100 text-olive'
                              : l.status === 'Peringatan 5 Mnt'
                              ? 'bg-amber-100 text-terracotta'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {l.status}
                        </span>

                        {l.status !== 'Aman' && (
                          <button
                            onClick={() => {
                              setToast(`Membuka Pipeline untuk alihkan lead ${l.namaLead}`);
                              openView('pipeline');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-espresso text-white text-xs font-semibold cursor-pointer hover:bg-espresso/90"
                          >
                            Alihkan Lead Sekarang
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Aturan Kepemilikan 72 Jam */}
              <section id="aturan-72jam" className="bg-white border border-warmborder rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">Aturan Pool Lead 72 Jam (Playbook §6.5)</h3>
                    <p className="text-xs text-warmmuted mt-1">
                      Lead yang tidak dihubungi dalam 72 jam otomatis lepas dari SE dan masuk ke Pool Umum untuk dibagikan kembali.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      void refreshWorkspace(false).then(() =>
                        setToast('Audit Pool Lead 72 Jam disinkronkan dari server')
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso flex items-center gap-2 cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    <RefreshCw className="size-3.5" /> Jalankan Audit 72 Jam
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(() => {
                    const slaList = Array.isArray(realSummary?.liveSlaLeads) ? realSummary.liveSlaLeads : [];
                    const warningList = slaList.filter((l: any) => l.statusSla === 'warning_sla');
                    const poolList = slaList.filter((l: any) => l.statusSla === 'dialihkan_pool');
                    const compliantCount = Math.max(0, slaList.length - warningList.length - poolList.length);
                    const compliancePct = slaList.length > 0 ? ((compliantCount / slaList.length) * 100).toFixed(1) : '100.0';
                    const warningNames = Array.from(new Set(warningList.map((l: any) => l.seNama).filter(Boolean))).slice(0, 3).join(', ');
                    return (
                      <>
                        <div className="p-4 rounded-xl bg-sandstone/60 border border-warmborder">
                          <p className="text-xs text-warmmuted">Lead Terancam SLA</p>
                          <p className="text-2xl font-extrabold text-terracotta mt-1">{warningList.length} Lead</p>
                          <p className="text-[11px] text-warmmuted mt-1">{warningNames || 'Tidak ada lead melewati batas SLA'}</p>
                        </div>
                        <div className="p-4 rounded-xl bg-sandstone/60 border border-warmborder">
                          <p className="text-xs text-warmmuted">Lead Dikembalikan ke Pool</p>
                          <p className="text-2xl font-extrabold text-espresso mt-1">{poolList.length} Lead</p>
                          <p className="text-[11px] text-warmmuted mt-1">Otomatis didistribusikan ulang</p>
                        </div>
                        <div className="p-4 rounded-xl bg-sandstone/60 border border-warmborder">
                          <p className="text-xs text-warmmuted">Kepatuhan Lead Response</p>
                          <p className="text-2xl font-extrabold text-olive mt-1">{compliancePct}%</p>
                          <p className="text-[11px] text-warmmuted mt-1">Berdasarkan {slaList.length} lead tercatat di DB</p>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </section>

              <R2OperationsWorkbench role={role} projectId={activeProjectId} projectName={activeProject.nama} />
            </div>
          )}

          {/* ========================================================================= */}
          {/* ROLE 3: SALES MANAGER (SM) DASHBOARD (EXECUTIVE OVERVIEW) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'SM' && (
            <div className="space-y-6">
              {/* Tab Switcher Ringkas SM: Glass 2-Tab Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="se-glass-tab-bar grid grid-cols-2 w-full sm:w-auto p-1 rounded-full gap-1">
                  <button
                    type="button"
                    onClick={() => setSmDashboardTab('overview')}
                    className={`min-h-[42px] px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer transition-all whitespace-nowrap ${
                      smDashboardTab === 'overview'
                        ? 'bg-[#143321] text-white shadow-xs dark:bg-[#1F8A48] dark:text-[#F0FDF4]'
                        : 'text-[#143321] md:text-[#2D4F3B] hover:bg-white/60 dark:text-[#CBE0D1] dark:hover:bg-white/10'
                    }`}
                  >
                    Ringkasan &amp; Kerja Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setSmDashboardTab('operations')}
                    className={`min-h-[42px] px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer transition-all whitespace-nowrap ${
                      smDashboardTab === 'operations'
                        ? 'bg-[#143321] text-white shadow-xs dark:bg-[#1F8A48] dark:text-[#F0FDF4]'
                        : 'text-[#143321] md:text-[#2D4F3B] hover:bg-white/60 dark:text-[#CBE0D1] dark:hover:bg-white/10'
                    }`}
                  >
                    Alat Operasional Lanjutan
                  </button>
                </div>
              </div>

              {smDashboardTab === 'operations' ? (
                <R2OperationsWorkbench role={role} projectId={activeProjectId} projectName={activeProject.nama} />
              ) : (
                <>
              {/* Panduan Alur Kerja Cepat SM (3 Langkah Harian) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => openView('pipeline')}
                  className="se-clay-tile p-4 rounded-[22px] hover:border-[#15803D]/40 text-left transition-all cursor-pointer flex items-start justify-between gap-3"
                >
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
                      Langkah 1 · Lead &amp; SLA
                    </span>
                    <p className="text-sm font-extrabold text-[#0E291A] mt-0.5">Cek Lead Masuk &amp; WA AI</p>
                    <p className="text-[11px] text-[#4F6B59] mt-0.5">Pastikan balasan &le; 5 menit</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/30 text-xs font-extrabold shrink-0">
                    {Array.isArray(realSummary?.liveSlaLeads) ? realSummary.liveSlaLeads.length : 0}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openView('kinerja_se')}
                  className="se-clay-tile p-4 rounded-[22px] hover:border-[#15803D]/40 text-left transition-all cursor-pointer flex items-start justify-between gap-3"
                >
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
                      Langkah 2 · Tim SE
                    </span>
                    <p className="text-sm font-extrabold text-[#0E291A] mt-0.5">Pantau Laporan &amp; Rute SE</p>
                    <p className="text-[11px] text-[#4F6B59] mt-0.5">Evaluasi target harian tim</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#ECFDF3] text-[#15803D] border border-[#16A34A]/25 text-xs font-extrabold shrink-0">
                    {(Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance : []).length} SE
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openView('vault')}
                  className="se-clay-tile p-4 rounded-[22px] hover:border-[#15803D]/40 text-left transition-all cursor-pointer flex items-start justify-between gap-3"
                >
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#143321]">
                      Langkah 3 · Booking &amp; KPR
                    </span>
                    <p className="text-sm font-extrabold text-[#0E291A] mt-0.5">Cek Unit &amp; Berkas KPR</p>
                    <p className="text-[11px] text-[#4F6B59] mt-0.5">Verifikasi berkas pembeli</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#EBF4EE] text-[#143321] border border-[#143321]/12 text-xs font-extrabold shrink-0">
                    {units.filter((u) => u.status === 'booking' || u.status === 'hold').length} Unit
                  </span>
                </button>
              </div>

              {/* Info Banner SM */}
              <div className="se-m3-hero text-white border border-[#16A34A]/20 rounded-[26px] p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="se-glass-chip text-[10px] font-extrabold px-2.5 py-0.5 rounded-full text-[#C6F3D5] uppercase tracking-wider">
                      SM Semi-AI
                    </span>
                    <h2 className="se-display text-lg sm:text-xl font-extrabold text-white">Dashboard Sales Manager</h2>
                    <span className="se-glass-chip text-[11px] font-bold px-2.5 py-0.5 rounded-full text-[#ECFDF3]">
                      {isPlatformSuperadmin
                        ? 'Developer Sales OS Platform'
                        : `${activeProject.nama}${activeProject.lokasi ? ` - ${activeProject.lokasi}` : ''}`}
                    </span>
                  </div>
                  <p className="text-xs text-[#DCECE1] mt-1.5 leading-relaxed">
                    Ringkasan eksekutif penjualan {units.length} unit ({activeProject.nama}), supervisi kinerja seluruh SE tenant, dan monitoring pipeline WhatsApp AI.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => openView('org_users')}
                    className="min-h-[42px] px-4 py-2 rounded-full bg-[#C6F3D5] text-[#0E291A] hover:bg-[#DCFCE7] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs transition"
                  >
                    <Users className="size-4" aria-hidden="true" /> Kelola User (6 Role)
                  </button>
                  <button
                    onClick={() => setIsBankAccountsModalOpen(true)}
                    className="se-glass-chip min-h-[42px] px-3.5 py-2 rounded-full !bg-white/14 hover:!bg-white/24 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
                  >
                    <Building2 className="size-4 text-[#C6F3D5]" aria-hidden="true" /> Rekening Resmi
                  </button>
                  <button
                    onClick={() => setIsAuditLogsModalOpen(true)}
                    className="se-glass-chip min-h-[42px] px-3.5 py-2 rounded-full !bg-white/14 hover:!bg-white/24 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
                  >
                    <History className="size-4 text-[#C6F3D5]" aria-hidden="true" /> Riwayat Aktivitas Tim
                  </button>
                  <button
                    onClick={() => openView('unit_park')}
                    className="min-h-[42px] px-4 py-2 rounded-full bg-white text-[#0E291A] hover:bg-[#ECFDF3] text-xs font-extrabold flex items-center gap-2 cursor-pointer shrink-0 shadow-xs transition"
                  >
                    <Home className="size-4 text-[#15803D]" aria-hidden="true" /> Buka {units.length || activeProject.totalUnit} Unit Proyek
                  </button>
                  <button
                    onClick={() => openView('kinerja_se')}
                    className="px-4 py-2.5 rounded-xl bg-sandstone hover:bg-warmborder text-espresso text-xs font-semibold flex items-center gap-2 cursor-pointer shrink-0"
                  >
                    <Users className="size-4 text-terracotta" /> Pantau {Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0} SE
                  </button>
                </div>
              </div>

              {/* Laporan Harian Terpadu SM + Seluruh SE Tenant */}
              <SmDailyReportPanel key={activeProject.id} projectName={activeProject.nama} projectId={activeProject.id} />

              {/* KPI Cards Ringkasan Eksekutif SM */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Total Inventori</p>
                  <p className="text-2xl font-extrabold text-espresso mt-1">30 Unit</p>
                  <p className="text-[11px] text-warmmuted mt-1">
                    {units.filter((u) => u.status === 'tersedia').length} Tersedia · {units.filter((u) => u.status === 'booking').length} Booking · {units.filter((u) => u.status === 'terjual').length} Terjual
                  </p>
                </div>

                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Tim SE Tenant</p>
                  <p className="text-2xl font-extrabold text-espresso mt-1">
                    {Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0} Orang Aktif
                  </p>
                  <p className="text-[11px] text-olive font-semibold mt-1">Zona A, C, dan D</p>
                </div>

                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Rata Respon Pesan</p>
                  <p className="text-2xl font-extrabold text-olive mt-1">5.2 Menit</p>
                  <p className="text-[11px] text-warmmuted mt-1">Target SLA Playbook &le; 5 Menit</p>
                </div>

                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Pencapaian Net Sales</p>
                  <p className="text-2xl font-extrabold text-terracotta mt-1">5 Unit</p>
                  <p className="text-[11px] text-warmmuted mt-1">Dari target 9 unit bulan ini</p>
                </div>
              </div>

              {/* Quick Navigation Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-warmborder rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-50 text-terracotta">
                        Halaman Khusus
                      </span>
                      <Home className="size-5 text-terracotta" />
                    </div>
                    <h3 className="text-base font-bold text-espresso mt-3">
                      {units.length || activeProject.totalUnit} Unit {activeProject.nama} (Inventori &amp; Skema)
                    </h3>
                    <p className="text-xs text-warmmuted mt-1">
                      Manajemen inventori lengkap: cluster {projectClusters.join(', ')}, skema cash keras dan tempo bertahap 6, 12, hingga 24 bulan, status unit, serta penambahan unit baru.
                    </p>
                  </div>
                  <button
                    onClick={() => openView('unit_park')}
                    className="mt-5 w-full py-2.5 rounded-xl bg-sandstone hover:bg-warmborder text-espresso font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>Buka Halaman {units.length || activeProject.totalUnit} Unit {activeProject.nama.split(' ')[0]}</span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>

                <div className="bg-white border border-warmborder rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-lime-50 text-olive">
                        Halaman Khusus
                      </span>
                      <Users className="size-5 text-olive" />
                    </div>
                    <h3 className="text-base font-bold text-espresso mt-3">
                      Pantau Kinerja {Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0} SE Tenant
                    </h3>
                    <p className="text-xs text-warmmuted mt-1">
                      Supervisi real-time personil SE: kepatuhan SLA respons pesan, jumlah lead &amp; prospek, jadwal kunjungan, rekap laporan harian 18.00, serta total poin scorecard.
                    </p>
                  </div>
                  <button
                    onClick={() => openView('kinerja_se')}
                    className="mt-5 w-full py-2.5 rounded-xl bg-sandstone hover:bg-warmborder text-espresso font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>
                      Buka Halaman Pantau Kinerja {Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0} SE
                    </span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              </div>
                </>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* HALAMAN MANDIRI: INVENTORI UNIT PROYEK AKTIF */}
          {/* ========================================================================= */}
          {activeView === 'unit_park' && (
            <div className="space-y-6">
              {/* Header Halaman */}
              <div className="bg-white border border-warmborder rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-terracotta text-white">
                      Inventori Proyek
                    </span>
                    <h2 className="text-lg font-bold text-espresso">{units.length || activeProject.totalUnit} Unit {activeProject.nama}</h2>
                  </div>
                  <p className="text-xs text-warmmuted mt-1">
                    Master inventori unit: cluster {projectClusters.join(', ')}, luas tanah, luas bangunan, skema pembayaran tunai &amp; tempo 6/12/24 bulan, status ketersediaan, serta pengeditan data unit.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 self-start lg:self-center">
                  {['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role) && (
                    <button
                      type="button"
                      onClick={() => setExcelMigrationPreset('units')}
                      className="px-4 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-700/70 bg-emerald-50 text-[#0B3D2E] dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-2 hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="size-4 text-emerald-700 dark:text-emerald-400" /> Impor Excel
                    </button>
                  )}
                  {['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role) && (
                    <button
                      onClick={handleSyncUnitsToServer}
                      className="px-4 py-2.5 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold flex items-center justify-center gap-2 hover:bg-sandstone cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="size-4 text-olive" /> Sinkronkan Unit
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setEditingUnit(null);
                      setShowUnitModal(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-espresso text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-espresso/90 cursor-pointer shadow-sm whitespace-nowrap"
                  >
                    <Plus className="size-4 text-amber-400" /> Tambah Unit Properti
                  </button>
                </div>
              </div>

              {/* Master Inventori Unit CRUD */}
              <section id="master-unit" className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-warmborder flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">Daftar Inventori {units.length || activeProject.totalUnit} Unit</h3>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Pilih filter cluster atau status untuk menyortir ketersediaan unit properti {activeProject.nama}.
                    </p>
                  </div>

                  {/* Filter Cluster & Status */}
                  <div className="flex items-center gap-2">
                    <CustomDropdown
                      ariaLabel="Filter Cluster"
                      value={clusterFilter}
                      onChange={setClusterFilter}
                      variant="compact"
                      className="min-w-[175px]"
                      triggerClassName="bg-[#F5FAF6]"
                      options={[
                        { value: 'all', label: `Semua Cluster (${units.length})` },
                        ...projectClusters.map((cl) => ({
                          value: cl,
                          label: `${cl} (${units.filter((u) => u.cluster === cl).length} Unit)`,
                        })),
                      ]}
                    />

                    <CustomDropdown
                      ariaLabel="Filter Status Unit"
                      value={statusFilter}
                      onChange={setStatusFilter}
                      variant="compact"
                      className="min-w-[140px]"
                      triggerClassName="bg-[#F5FAF6]"
                      options={[
                        { value: 'all', label: 'Semua Status' },
                        { value: 'tersedia', label: 'Tersedia' },
                        { value: 'hold', label: 'Hold' },
                        { value: 'booking', label: 'Booking' },
                        { value: 'terjual', label: 'Terjual' },
                      ]}
                    />
                  </div>
                </div>

                {/* Mobile Card List (< md) */}
                <div className="md:hidden p-3 space-y-3">
                  {filteredUnits.length === 0 ? (
                    <div className="rounded-2xl bg-sandstone border border-warmborder p-5 text-center text-xs text-warmmuted">
                      Belum ada unit yang cocok dengan filter.
                    </div>
                  ) : (
                    filteredUnits.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-2xl bg-white border border-warmborder p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-sm font-extrabold text-espresso truncate">
                              {u.namaUnit}
                            </h4>
                            <p className="text-[11px] text-warmmuted mt-0.5">
                              {u.cluster} · {u.tipeUnit} · LT {u.luasTanah} / LB {u.luasBangunan} m²
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                              u.status === 'tersedia'
                                ? 'bg-lime-100 text-olive'
                                : u.status === 'hold'
                                ? 'bg-amber-100 text-terracotta'
                                : u.status === 'booking'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-espresso text-white'
                            }`}
                          >
                            {u.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] rounded-xl bg-sandstone border border-warmborder/70 p-2.5">
                          <div>
                            <span className="text-warmmuted block">Cash Keras</span>
                            <strong className="text-espresso font-extrabold tabular-nums">
                              {rupiah(u.hargaCashKeras)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-warmmuted block">Cash 6 Bln</span>
                            <span className="text-espresso font-semibold tabular-nums">
                              {rupiah(u.hargaCash6)}
                            </span>
                          </div>
                          <div>
                            <span className="text-warmmuted block">Cash 12 Bln</span>
                            <span className="text-espresso font-semibold tabular-nums">
                              {rupiah(u.hargaCash12)}
                            </span>
                          </div>
                          <div>
                            <span className="text-warmmuted block">Cash 24 Bln</span>
                            <span className="text-espresso font-semibold tabular-nums">
                              {rupiah(u.hargaCash24)}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          {['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role) && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteUnit(u)}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                              <span>Hapus</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUnit(u);
                              setShowUnitModal(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-sandstone hover:bg-warmborder text-espresso text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 className="size-3.5" />
                            <span>Edit Unit</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                        <th className="py-3 px-4">Cluster / Unit</th>
                        <th className="py-3 px-3">Tipe</th>
                        <th className="py-3 px-3">LT / LB</th>
                        <th className="py-3 px-3">Cash Keras</th>
                        <th className="py-3 px-3">Cash 6 Bln</th>
                        <th className="py-3 px-3">Cash 12 Bln</th>
                        <th className="py-3 px-3">Cash 24 Bln</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warmborder text-xs">
                      {filteredUnits.map((u) => (
                        <tr key={u.id} className="hover:bg-sandstone/40">
                          <td className="py-3 px-4">
                            <span className="font-extrabold text-espresso">{u.namaUnit}</span>
                            <span className="block text-[11px] text-warmmuted">{u.cluster}</span>
                          </td>
                          <td className="py-3 px-3 font-semibold text-warmmuted">{u.tipeUnit}</td>
                          <td className="py-3 px-3 tabular-nums">
                            {u.luasTanah} / {u.luasBangunan} m²
                          </td>
                          <td className="py-3 px-3 font-bold text-espresso tabular-nums">{rupiah(u.hargaCashKeras)}</td>
                          <td className="py-3 px-3 text-warmmuted tabular-nums">{rupiah(u.hargaCash6)}</td>
                          <td className="py-3 px-3 text-warmmuted tabular-nums">{rupiah(u.hargaCash12)}</td>
                          <td className="py-3 px-3 text-warmmuted tabular-nums">{rupiah(u.hargaCash24)}</td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                                u.status === 'tersedia'
                                  ? 'bg-lime-100 text-olive'
                                  : u.status === 'hold'
                                  ? 'bg-amber-100 text-terracotta'
                                  : u.status === 'booking'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-espresso text-white'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUnit(u);
                                  setShowUnitModal(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="size-3" /> Edit
                              </button>
                              {['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role) && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteUnit(u)}
                                  title={`Hapus Unit ${u.namaUnit}`}
                                  className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="size-3" /> Hapus
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* ========================================================================= */}
          {/* HALAMAN MANDIRI: PANTAU KINERJA 3 SE */}
          {/* ========================================================================= */}
          {activeView === 'kinerja_se' && simpleLayoutActive && role === 'SE' && (
            <SimpleSeKpiAndReportPage
              projectId={activeProject.id}
              projectName={activeProject.nama}
              userName={user.name}
              userEmail={user.email}
              initialTab={activeTab}
            />
          )}
          {activeView === 'kinerja_se' && !(simpleLayoutActive && role === 'SE') && (
            <div className="space-y-6">
              {activeTab === 'laporan' ? (
                <div className="space-y-5">
                  <div className="bg-white border border-warmborder rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-olive text-white">
                        Laporan Terpadu SM &amp; Tim
                      </span>
                      <h2 className="text-lg font-extrabold text-espresso mt-1.5">
                        Laporan Kinerja Tim SE &amp; Sales Manager — {activeProject.nama}
                      </h2>
                      <p className="text-xs text-warmmuted mt-1">
                        Rekap harian &amp; rentang tanggal performa seluruh SE tenant, aktivitas SM, kunjungan lapangan, dan capaian booking/closing.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openView('pipeline')}
                      className="px-4 py-2.5 rounded-xl bg-espresso text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-espresso/90 cursor-pointer shrink-0 shadow-sm"
                    >
                      <Users className="size-4 text-amber-400" /> Buka Pipeline Tim
                    </button>
                  </div>

                  <SmSeKpiBoard projectName={activeProject.nama} />

                  <SmDailyReportPanel key={activeProject.id} projectName={activeProject.nama} projectId={activeProject.id} />
                </div>
              ) : (
                <>
                  {/* Tab Switcher Halaman Absen & Tim: Absen dulu, lalu Tim & Kinerja SE */}
                  <div className="bg-white border border-warmborder rounded-2xl p-2 flex flex-wrap items-center gap-2 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => openView('kinerja_se', 'absen')}
                      className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                        activeTab === 'absen'
                          ? 'bg-terracotta text-white shadow-xs'
                          : 'text-warmmuted hover:bg-sandstone hover:text-espresso'
                      }`}
                    >
                      <MapPin className="size-4" />
                      <span>Absen &amp; GPS Saya</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openView('kinerja_se', 'tim')}
                      className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                        activeTab !== 'absen'
                          ? 'bg-espresso text-white shadow-xs'
                          : 'text-warmmuted hover:bg-sandstone hover:text-espresso'
                      }`}
                    >
                      <Users className="size-4" />
                      <span>Tim &amp; Kinerja SE</span>
                    </button>
                  </div>

                  {activeTab === 'absen' ? (
                    <FieldOpsModal
                      variant="page"
                      initialTab="absen"
                      projectId={activeProject.id}
                      project={activeProject}
                      projectName={activeProject.nama}
                      currentSeName={user.name}
                      userEmail={user.email}
                      userRole={role}
                      userProfile={user}
                      hideAiGuide
                      planCode={effectivePlanCode}
                      onDataChanged={fetchSeRealDashboard}
                      onUpgradeRequest={() => {
                        openView('transaksi');
                        setToast('Buka Transaksi & Invoice untuk melihat atau upgrade paket langganan');
                      }}
                    />
                  ) : (
                    <>
              {/* Header Halaman */}
              <div className="bg-white border border-warmborder rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-olive text-white">
                      Supervisi Tim
                    </span>
                    <h2 className="text-lg font-bold text-espresso">Pemantauan Kinerja Tim SE Tenant</h2>
                  </div>
                  <p className="text-xs text-warmmuted mt-1">
                    Supervisi real-time {Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0} Sales Executive di tenant ini: SLA respons pesan (≤5 menit), pipeline lead, kunjungan lapangan, closing booking, dan rekap scorecard Playbook §6.4.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openView('kinerja_se', 'absen')}
                    className="px-4 py-2.5 rounded-xl bg-olive text-white text-xs font-bold flex items-center gap-2 hover:bg-olive/90 cursor-pointer shadow-sm"
                  >
                    <MapPin className="size-4" /> Absen Sekarang
                  </button>
                  {/* HANYA ROLE SM & ADMIN YANG BISA TAMBAH SE - DIREKSI TIDAK DISEDIAKAN */}
                  {(role === 'SM' || role === 'ADMIN') && (
                    <button
                      type="button"
                      onClick={() => setIsAddSeModalOpen(true)}
                      className="px-4 py-2.5 rounded-xl bg-terracotta text-white text-xs font-bold flex items-center gap-2 hover:bg-terracotta/90 cursor-pointer shadow-sm"
                    >
                      <UserPlus className="size-4" /> + Tambah SE Baru
                    </button>
                  )}
                  <button
                    onClick={() => openView('pipeline')}
                    className="px-4 py-2.5 rounded-xl bg-espresso text-white text-xs font-semibold flex items-center gap-2 hover:bg-espresso/90 cursor-pointer shrink-0 shadow-sm"
                  >
                    <Users className="size-4 text-amber-400" /> Buka Pipeline &amp; WA AI
                  </button>
                </div>
              </div>

              {role === 'SM' && <OrgTeamCodeCard role="SM" />}

              <SmSeKpiBoard projectName={activeProject.nama} />

              {/* SM Pantau Tim SE Table Section */}
              <section id="tim-se" className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm hidden">
                <div className="p-5 border-b border-warmborder flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">Performa Real-Time &amp; Kepatuhan SLA</h3>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Data real-time SE: Waktu respons, lead terancam 72 jam, status laporan cut-off 18.00, dan scorecard.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-sandstone text-espresso">
                      Tim {(Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance : []).length} SE Aktif
                    </span>
                    {(role === 'SM' || role === 'ADMIN') && (
                      <button
                        type="button"
                        onClick={() => setIsAddSeModalOpen(true)}
                        className="text-xs font-bold px-2.5 py-1 rounded-lg bg-terracotta/10 text-terracotta hover:bg-terracotta/20 cursor-pointer flex items-center gap-1"
                      >
                        <UserPlus className="size-3.5" /> + SE Baru
                      </button>
                    )}
                  </div>
                </div>

                {/* Mobile Card List (< md) */}
                <SeMobileScorecardList rows={Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance : realScorecardRows} />

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                        <th className="py-3 px-5">Nama SE</th>
                        <th className="py-3 px-4">Lead / Prospek</th>
                        <th className="py-3 px-4">Kunjungan</th>
                        <th className="py-3 px-4">Booking / Net</th>
                        <th className="py-3 px-4">Avg Respons</th>
                        <th className="py-3 px-4">Laporan 18.00</th>
                        <th className="py-3 px-5 text-right">Scorecard</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warmborder text-sm">
                      {(() => {
                        const rows = Array.isArray(realSummary?.seTeamPerformance)
                          ? realSummary.seTeamPerformance
                          : [];
                        if (rows.length === 0) {
                          return (
                            <tr>
                              <td colSpan={7} className="py-8 px-5 text-center text-xs text-warmmuted">
                                Belum ada SE binaan di bawah akun SM ini. Klik <strong>+ Tambah SE Baru</strong> untuk menambahkan.
                              </td>
                            </tr>
                          );
                        }
                        return rows.map((se: any) => (
                        <tr key={se.seId} className="hover:bg-sandstone/40">
                          <td className="py-3 px-5">
                            <span className="font-bold text-espresso">{se.nama}</span>
                            <span className="block text-xs text-warmmuted">{se.zonaHariIni}</span>
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold tabular-nums">
                            {se.leadBulanIni} lead / {se.prospekBulanIni} prospek
                          </td>
                          <td className="py-3 px-4 text-xs tabular-nums">{se.kunjunganBulanIni} kunjungan</td>
                          <td className="py-3 px-4 text-xs tabular-nums">
                            <span className="font-bold text-terracotta">{se.bookingBulanIni}</span> booking /{' '}
                            <strong className="text-olive">{se.netSalesBulanIni} net</strong>
                          </td>
                          <td className="py-3 px-4 text-xs tabular-nums">
                            <span
                              className={`font-semibold ${
                                se.rataResponsMenit <= 5 ? 'text-olive' : 'text-rose-600 font-bold'
                              }`}
                            >
                              {se.rataResponsMenit} menit
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                se.laporanHariIni === 'tepat_waktu'
                                  ? 'bg-lime-100 text-olive'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {se.laporanHariIni === 'tepat_waktu' ? 'Terkirim 17:45' : 'Belum Kirim'}
                            </span>
                          </td>
                          <td className="py-3 px-5 text-right font-extrabold text-espresso tabular-nums">
                            {se.scorecardPoin}{' '}
                            <span className="text-[11px] font-normal text-warmmuted">({se.scorecardKategori})</span>
                          </td>
                        </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </section>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* ROLE 4: DIREKSI DASHBOARD (PORTOFOLIO PROYEK, TARGET VS AKTUAL) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'DIREKSI' && (
            <div className="space-y-6">
              {/* Executive Summary Cards with Single Source of Truth Metrics (Menutup Temuan T1) */}
              <div className="bg-emerald-50/80 border border-emerald-200/90 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shadow-xs">
                <div className="flex items-center gap-2.5 text-emerald-950 font-semibold">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <span>
                    Status Data: <strong>Terkonsolidasi Realtime · Terverifikasi Keuangan</strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                  <button
                    type="button"
                    onClick={() => openView('transaksi')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-terracotta text-white font-bold hover:bg-terracotta/90 transition-colors cursor-pointer text-[11px] shadow-2xs"
                  >
                    <FileText className="size-3.5" />
                    Transaksi &amp; Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDireksiGlossaryOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 font-bold hover:bg-emerald-100/50 transition-colors cursor-pointer text-[11px] shadow-2xs"
                  >
                    <BookOpen className="size-3.5" />
                    Glosarium Metrik Tunggal
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Portofolio Aktif</p>
                  <p className="text-2xl font-extrabold text-espresso mt-1">{direksiSummary.totalProjects} Proyek Perumahan</p>
                  <p className="text-[11px] text-warmmuted mt-1 truncate" title={direksiSummary.projectNames}>
                    {direksiSummary.projectNames}
                  </p>
                </div>

                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Capaian Net Sales</p>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Sah SPR</span>
                  </div>
                  <p className="text-2xl font-extrabold text-espresso mt-1">
                    {direksiSummary.totalAktualNetSales}{' '}
                    <span className="text-sm font-normal text-warmmuted">
                      / {direksiSummary.totalTargetNetSales} Unit ({direksiSummary.netSalesPct}%)
                    </span>
                  </p>
                  <div className="mt-2 h-1.5 rounded-full bg-sandstone overflow-hidden">
                    <div
                      className="h-full bg-olive rounded-full transition-all"
                      style={{ width: `${Math.min(100, Number(direksiSummary.netSalesPct))}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Total Realisasi Omzet</p>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Valid</span>
                  </div>
                  <p className="text-2xl font-extrabold text-terracotta mt-1">{rupiah(direksiSummary.totalAktualOmzet)}</p>
                  <p className="text-[11px] text-olive font-semibold mt-1">
                    {direksiSummary.omzetPct}% dari Target {rupiah(direksiSummary.totalTargetOmzet)}
                  </p>
                </div>

                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Eskalasi Menunggu</p>
                  <p className="text-2xl font-extrabold text-rose-600 mt-1">
                    {escalations.filter((x) => x.status === 'Menunggu Review').length} Kasus
                  </p>
                  <p className="text-[11px] text-warmmuted mt-1">Diskon di luar program &amp; refund</p>
                </div>
              </div>

              {/* Portofolio Target vs Aktual per Proyek */}
              <section id="portofolio-proyek" className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-warmborder flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">
                      Target &amp; Aktual Hasil Per Proyek (Portofolio Direksi)
                    </h3>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Dikelompokkan berdasarkan Tipe Proyek: Mewah, Subsidi, dan Menengah.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 overflow-x-auto">
                    <select
                      aria-label="Filter Proyek Portofolio Direksi"
                      value={direksiProjectFilter}
                      onChange={(e) => setDireksiProjectFilter(e.target.value)}
                      className="min-h-[34px] px-3 rounded-lg text-xs font-semibold bg-sandstone text-espresso border border-warmborder cursor-pointer"
                    >
                      <option value="all">Semua Proyek</option>
                      {direksiPortfolioProjects.map((p) => (
                        <option key={p.id || p.kode} value={p.kode}>
                          {p.nama}
                        </option>
                      ))}
                    </select>
                    {[
                      { key: 'all', label: 'Semua Tipe' },
                      { key: 'mewah', label: 'Mewah' },
                      { key: 'subsidi', label: 'Subsidi (FLPP)' },
                      { key: 'menengah', label: 'Menengah' },
                    ].map((t) => (
                      <button
                        key={t.key}
                        onClick={() => setTipeFilter(t.key)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          tipeFilter === t.key
                            ? 'bg-espresso text-white'
                            : 'bg-sandstone text-warmmuted hover:text-espresso'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-warmborder">
                  {filteredProjects.map((proj) => (
                    <div key={proj.kode} className="p-6 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold px-2 py-0.5 bg-espresso text-white rounded">
                              {proj.kode}
                            </span>
                            <h4 className="text-base font-extrabold text-espresso">{proj.nama}</h4>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                proj.tipe === 'mewah'
                                  ? 'bg-amber-100 text-terracotta border border-amber-200'
                                  : proj.tipe === 'subsidi'
                                  ? 'bg-lime-100 text-olive border border-lime-200'
                                  : 'bg-blue-100 text-blue-800 border border-blue-200'
                              }`}
                            >
                              Tipe: {proj.tipe === 'mewah' ? 'Perumahan Mewah' : proj.tipe === 'subsidi' ? 'Rumah Subsidi FLPP' : 'Komersil Menengah'}
                            </span>
                          </div>
                          <p className="text-xs text-warmmuted mt-1">{proj.lokasi}</p>
                        </div>

                        {/* Stok Unit Mini-Bar & Tombol Hapus */}
                        <div className="flex items-center gap-3">
                          <div className="text-xs text-right">
                            <span className="font-bold text-espresso">
                              {proj.unitTerjual + proj.unitBooking} / {proj.totalUnit} Unit Terserap
                            </span>
                            <p className="text-[11px] text-warmmuted">
                              Tersedia: {proj.unitTersedia} · Hold: {proj.unitHold} · Booking: {proj.unitBooking} · Terjual: {proj.unitTerjual}
                            </p>
                          </div>
                          {canDeleteProject && direksiPortfolioProjects.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteProjectById(String(proj.id), String(proj.nama))}
                              title={`Hapus proyek ${proj.nama}`}
                              className="h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                            >
                              <Trash2 className="size-3.5" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Metrik Target vs Aktual */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-xl bg-sandstone/60 border border-warmborder">
                        <div>
                          <p className="text-[11px] text-warmmuted">Leads Masuk</p>
                          <p className="text-lg font-extrabold text-espresso mt-0.5">
                            {proj.aktualLead} <span className="text-xs font-normal text-warmmuted">/ {proj.targetLead}</span>
                          </p>
                          <p className="text-[11px] text-olive font-semibold">
                            {Math.round((proj.aktualLead / proj.targetLead) * 100)}% Capaian
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] text-warmmuted">Booking Masuk</p>
                          <p className="text-lg font-extrabold text-espresso mt-0.5">
                            {proj.aktualBooking} <span className="text-xs font-normal text-warmmuted">/ {proj.targetBooking}</span>
                          </p>
                          <p className="text-[11px] text-olive font-semibold">
                            {Math.round((proj.aktualBooking / proj.targetBooking) * 100)}% Capaian
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] text-warmmuted">Net Sales Bersih</p>
                          <p className="text-lg font-extrabold text-espresso mt-0.5">
                            {proj.aktualNetSales} <span className="text-xs font-normal text-warmmuted">/ {proj.targetNetSales}</span>
                          </p>
                          <p className="text-[11px] text-terracotta font-semibold">
                            {Math.round((proj.aktualNetSales / proj.targetNetSales) * 100)}% Capaian
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] text-warmmuted">Realisasi Omzet</p>
                          <p className="text-lg font-extrabold text-terracotta mt-0.5">{rupiah(proj.aktualOmzet)}</p>
                          <p className="text-[11px] text-warmmuted">Target: {rupiah(proj.targetOmzet)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Eskalasi Persetujuan Khusus Direksi (Modul Q1, S9, S21) */}
              <section id="eskalasi-persetujuan" className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-warmborder flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">
                      Meja Persetujuan Khusus &amp; Eskalasi Direksi
                    </h3>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Pengajuan diskon khusus di luar ketentuan, permohonan pembatalan/refund, dan penanganan kebutuhan khusus pembeli.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-warmmuted">SLA Keputusan: 24 Jam</span>
                </div>

                <div className="divide-y divide-warmborder">
                  {escalations.map((item) => (
                    <div key={item.id} className="p-5 space-y-3">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-terracotta">
                              {formatEscalationJenis(item.jenis)}
                            </span>
                            <h4 className="text-sm font-bold text-espresso">
                              {item.pembeli} · Unit {item.unit}
                            </h4>
                            <span className="text-xs text-warmmuted">({item.proyek})</span>
                          </div>
                          <p className="text-xs font-semibold text-espresso mt-1">{item.nilai}</p>
                        </div>

                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                            item.status === 'Disetujui'
                              ? 'bg-lime-100 text-olive'
                              : item.status === 'Ditolak'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-50 text-terracotta border border-amber-200'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      {/* Rekomendasi AI */}
                      <div className="p-3 bg-sandstone/70 rounded-xl border border-warmborder text-xs text-espresso">
                        <strong className="text-terracotta font-semibold">Rekomendasi AI SM/TL: </strong>
                        {item.rekomendasiAi}
                      </div>

                      {item.status === 'Menunggu Review' ? (
                        <div className="flex items-center justify-end gap-2 pt-2">
                          <button
                            onClick={() => handleEscalationDecision(item.id, 'Ditolak')}
                            className="px-4 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-rose-700 cursor-pointer"
                          >
                            Tolak
                          </button>
                          <button
                            onClick={() => handleEscalationDecision(item.id, 'Disetujui')}
                            className="px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-xs font-bold text-white cursor-pointer"
                          >
                            Setujui Pengajuan
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handleEscalationDecision(item.id, 'Menunggu Review')}
                            className="px-3.5 py-1.5 rounded-xl border border-warmborder bg-sandstone/60 hover:bg-sandstone text-xs font-bold text-espresso cursor-pointer"
                          >
                            Review Ulang
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <R2OperationsWorkbench role={role} projectId={activeProjectId} projectName={activeProject.nama} />
            </div>
          )}

          {/* ========================================================================= */}
          {/* ROLE 5: ADMIN SALES DASHBOARD (DISTRIBUSI LEAD & BOOKING TRANSAKSI) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'ADMIN' && (
            <div className="space-y-6">
              {/* Summary Cards Admin */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Konfirmasi Booking H+1</p>
                  <p className="text-2xl font-extrabold text-espresso mt-1">
                    {Array.isArray(realSummary?.bookingTransactions) ? realSummary.bookingTransactions.length : 0} Transaksi
                  </p>
                  <p className="text-[11px] text-olive font-semibold mt-1">Wajib Rekening Resmi Developer</p>
                </div>
                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Pemberkasan KPR H+7</p>
                  <p className="text-2xl font-extrabold text-terracotta mt-1">
                    {Number(realSummary?.counts?.vaultPending || 0)} Berkas Menunggu
                  </p>
                  <p className="text-[11px] text-warmmuted mt-1">Checklist KTP, NPWP, Rekening Koran</p>
                </div>
                <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                  <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Pengajuan Multi-Bank H+10</p>
                  <p className="text-2xl font-extrabold text-espresso mt-1">
                    {Number(realSummary?.counts?.kprApplications || 0)} Pengajuan Aktif
                  </p>
                  <p className="text-[11px] text-warmmuted mt-1">Terhubung ke proses SLIK &amp; SP3K DB</p>
                </div>
              </div>

              {/* Tabel Booking Pipeline */}
              <section id="booking-pipeline" className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-warmborder flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">Transaksi Booking Masuk &amp; Batas Waktu Pembayaran</h3>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Verifikasi transfer Rp 5.000.000 ke rekening resmi, penguncian hold unit, dan jadwal cash tempo.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddSeModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <UserPlus className="size-3.5" /> + Tambah SE Baru
                    </button>
                    <button
                      type="button"
                      onClick={() => openView('kinerja_se')}
                      className="px-3.5 py-2 rounded-xl bg-olive hover:bg-olive/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Users className="size-3.5" /> Tim SE ({Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => openView('org_users')}
                      className="px-3.5 py-2 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Users className="size-3.5" /> Kelola User (6 Role)
                    </button>
                    <button
                      type="button"
                      onClick={() => openView('transaksi')}
                      className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-terracotta border border-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <FileText className="size-3.5" /> Transaksi &amp; Invoice
                    </button>
                    <button
                      onClick={() => setIsBankAccountsModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-terracotta border border-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Building2 className="size-3.5" /> Rekening Resmi
                    </button>
                    <button
                      onClick={() => setIsAuditLogsModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <History className="size-3.5" /> Riwayat Aktivitas Tim
                    </button>
                    <button
                      onClick={() => {
                        void refreshWorkspace(false).then(() =>
                          setToast('Data transaksi booking diperbarui dari database')
                        );
                      }}
                      className="px-3.5 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="size-3.5" /> Refresh
                    </button>
                  </div>
                </div>

                {/* Mobile Card List (< md) */}
                <SeMobileScorecardList rows={Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance : realScorecardRows} />

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                        <th className="py-3 px-4">ID / Pembeli</th>
                        <th className="py-3 px-4">Unit</th>
                        <th className="py-3 px-4">Skema Bayar</th>
                        <th className="py-3 px-4">Rekening Valid</th>
                        <th className="py-3 px-4">Admin H+1</th>
                        <th className="py-3 px-4">Dokumen H+7</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warmborder text-xs">
                      {(realSummary?.bookingTransactions || []).length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-warmmuted">
                            Belum ada transaksi booking unit di database.
                          </td>
                        </tr>
                      ) : (realSummary?.bookingTransactions || []).map((b: any) => (
                        <tr key={b.id} className="hover:bg-sandstone/40">
                          <td className="py-3 px-4">
                            <span className="font-extrabold text-espresso">{b.pembeli}</span>
                            <span className="block text-[11px] text-warmmuted">SE: {b.seName}</span>
                          </td>
                          <td className="py-3 px-4 font-bold text-terracotta">{b.unit}</td>
                          <td className="py-3 px-4">{b.skema}</td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 text-olive font-bold">
                              <CheckCircle2 className="size-3.5" /> {currentDevCompany}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded font-bold ${
                                b.statusAdminH1 === 'Terkonfirmasi'
                                  ? 'bg-lime-100 text-olive'
                                  : 'bg-amber-100 text-terracotta'
                              }`}
                            >
                              {b.statusAdminH1}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-warmmuted">{b.statusKprH7}</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedAdminBooking(b)}
                              className="px-3 py-1.5 rounded-lg bg-espresso text-white font-semibold cursor-pointer"
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {selectedAdminBooking && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                role="dialog"
                aria-modal="true"
                aria-label="Detail Berkas Booking"
              >
                <button
                  type="button"
                  aria-label="Tutup detail booking"
                  onClick={() => setSelectedAdminBooking(null)}
                  className="fixed inset-0 bg-black/50 backdrop-blur-xs cursor-pointer"
                />
                <div className="relative z-10 w-full max-w-lg rounded-2xl border border-warmborder bg-white p-5 shadow-2xl space-y-4">
                  <div className="flex items-start justify-between gap-3 border-b border-warmborder pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                        Detail Berkas Booking · #{String(selectedAdminBooking.id || '-')}
                      </span>
                      <h3 className="text-base font-extrabold text-espresso mt-0.5">
                        {selectedAdminBooking.pembeli || '-'} · {selectedAdminBooking.unit || '-'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAdminBooking(null)}
                      className="px-2.5 py-1 rounded-lg border border-warmborder text-xs font-semibold text-espresso hover:bg-sandstone cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-sandstone/40 p-3 border border-warmborder/60">
                      <span className="text-[11px] text-warmmuted block">Sales Executive</span>
                      <strong className="text-espresso">{selectedAdminBooking.seName || '-'}</strong>
                    </div>
                    <div className="rounded-xl bg-sandstone/40 p-3 border border-warmborder/60">
                      <span className="text-[11px] text-warmmuted block">Skema Bayar</span>
                      <strong className="text-espresso">{selectedAdminBooking.skema || '-'}</strong>
                    </div>
                    <div className="rounded-xl bg-sandstone/40 p-3 border border-warmborder/60">
                      <span className="text-[11px] text-warmmuted block">Status Admin H+1</span>
                      <strong className="text-espresso">{selectedAdminBooking.statusAdminH1 || '-'}</strong>
                    </div>
                    <div className="rounded-xl bg-sandstone/40 p-3 border border-warmborder/60">
                      <span className="text-[11px] text-warmmuted block">Dokumen H+7</span>
                      <strong className="text-espresso">{selectedAdminBooking.statusKprH7 || '-'}</strong>
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 text-xs text-espresso flex items-center justify-between gap-2">
                    <span className="text-warmmuted">Rekening Resmi Valid</span>
                    <strong className="text-olive inline-flex items-center gap-1">
                      <CheckCircle2 className="size-3.5" /> {currentDevCompany}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-warmborder">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAdminBooking(null);
                        openView('vault');
                      }}
                      className="px-3 py-2 rounded-xl border border-warmborder bg-white hover:bg-sandstone text-xs font-bold text-espresso cursor-pointer"
                    >
                      Buka Verifikasi Vault
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAdminBooking(null);
                        openView('kpr_bank');
                      }}
                      className="px-3 py-2 rounded-xl border border-warmborder bg-white hover:bg-sandstone text-xs font-bold text-espresso cursor-pointer"
                    >
                      Pengajuan KPR Multi-Bank
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAdminBooking(null);
                        openView('transaksi');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-espresso text-white text-xs font-bold cursor-pointer"
                    >
                      Transaksi &amp; Invoice
                    </button>
                  </div>
                </div>
              </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* ROLE 6: IT DASHBOARD (MIGRATIONS DEVOS & AUDIT TRAIL LOG 100%) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'IT' && (
            <div className="space-y-6">
              {/* Saldo AIC Perusahaan (IT per Developer) */}
              <section id="it-aic-balance" className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-warmmuted">
                      Saldo AIC Perusahaan ({currentDevCompany})
                    </p>
                    <div className="mt-1 flex items-baseline gap-3">
                      <span className="text-3xl font-extrabold text-espresso tabular-nums">
                        {itAicWallet ? Number(itAicWallet.balance_aic ?? 0).toLocaleString('id-ID') : '...'} AIC
                      </span>
                      {itAicWallet?.plan_code && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-lime-100 text-olive">
                          Paket {String(itAicWallet.plan_code)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-warmmuted mt-1">
                      Direservasi: {itAicWallet ? Number(itAicWallet.reserved_aic ?? 0).toLocaleString('id-ID') : 0} AIC
                      {itAicWallet?.valid_until
                        ? ` · Berlaku s/d ${new Date(itAicWallet.valid_until).toLocaleDateString('id-ID')}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSectionElement('it-topup-aic')}
                    className="px-4 py-2 rounded-xl bg-espresso text-white text-xs font-bold cursor-pointer hover:opacity-90"
                  >
                    + Top-up Saldo AIC
                  </button>
                </div>
              </section>

              {/* Knowledge AI Terpusat + OCR Lokal */}
              <ItKnowledgeAiPanel
                projectId={activeProjectId}
                projectName={activeProject.nama}
              />

              {/* ========================================================================= */}
              {/* IT DEVELOPER: PUSAT MANAJEMEN AKUN & MITRA (DB ASLI)                      */}
              {/* ========================================================================= */}
              <section id="manage-users">
                <OrgUserManagementPage
                  projectId={activeProjectId}
                  projectName={activeProject?.nama || currentDevCompany}
                  projects={projects}
                />
              </section>

              {/* IT DEVELOPER: PERMISSION FITUR PENGGUNA */}
              <section id="it-permissions">
                <PermissionMatrixPanel />
              </section>

              {/* Audit Log 100% */}
              <section id="audit-log" className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-warmborder flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">Audit Log 100% (Pencatatan Riwayat Data)</h3>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Merekam seluruh modifikasi data pengguna, status unit, harga, lead, dan booking.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-warmmuted">Keamanan &amp; Kepatuhan</span>
                </div>

                {/* Mobile Card List (< md) */}
                <div className="md:hidden divide-y divide-warmborder">
                  {(realSummary?.auditLogs?.length ? realSummary.auditLogs.map((a: any) => ({
                    id: String(a.id).slice(0, 6).toUpperCase(),
                    aksi: String(a.action_type || 'UPDATE').slice(0, 10),
                    dataPerubahan: String(a.summary || ''),
                    oleh: `${a.actor_name || 'System'} (${formatRoleDisplay(a.actor_role || '')})`,
                    waktu: a.created_at ? new Date(a.created_at).toLocaleTimeString('id-ID') : '-',
                  })) : []).map((a: any) => (
                    <div key={a.id} className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-warmmuted">{a.id}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                              a.aksi === 'INSERT'
                                ? 'bg-lime-100 text-olive'
                                : a.aksi === 'UPDATE'
                                ? 'bg-amber-100 text-terracotta'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {a.aksi}
                          </span>
                        </div>
                        <span className="text-warmmuted tabular-nums">{a.waktu}</span>
                      </div>
                      <p className="font-mono text-[11px] text-espresso">{a.dataPerubahan}</p>
                      <p className="text-[11px] text-warmmuted">{a.oleh}</p>
                    </div>
                  ))}
                  {!realSummary?.auditLogs?.length && (
                    <p className="p-4 text-xs text-warmmuted text-center">Belum ada catatan audit log.</p>
                  )}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                        <th className="py-3 px-4">ID</th>
                        <th className="py-3 px-3">Aksi</th>
                        <th className="py-3 px-4">Rincian Perubahan Data</th>
                        <th className="py-3 px-4">Diubah Oleh</th>
                        <th className="py-3 px-4 text-right">Waktu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warmborder text-xs">
                      {(realSummary?.auditLogs?.length ? realSummary.auditLogs.map((a: any) => ({
                        id: String(a.id).slice(0, 6).toUpperCase(),
                        aksi: formatHumanLabel(String(a.action_type || 'UPDATE').slice(0, 14)),
                        dataPerubahan: formatHumanLabel(String(a.summary || '')),
                        oleh: `${a.actor_name || 'System'} (${formatRoleDisplay(a.actor_role || '')})`,
                        waktu: a.created_at ? new Date(a.created_at).toLocaleTimeString('id-ID') : '-',
                      })) : []).map((a: any) => (
                        <tr key={a.id} className="hover:bg-sandstone/40">
                          <td className="py-3 px-4 font-mono font-bold text-warmmuted">{a.id}</td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                                a.aksi === 'INSERT'
                                  ? 'bg-lime-100 text-olive'
                                  : a.aksi === 'UPDATE'
                                  ? 'bg-amber-100 text-terracotta'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {a.aksi}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-espresso">{a.dataPerubahan}</td>
                          <td className="py-3 px-4 text-warmmuted">{a.oleh}</td>
                          <td className="py-3 px-4 text-right text-warmmuted tabular-nums">{a.waktu}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <R2OperationsWorkbench role={role} projectId={activeProjectId} projectName={activeProject.nama} />
            </div>
          )}

          {/* ========================================================================= */}
          {/* ROLE 7: DIGITAL MARKETING DASHBOARD (MODUL O, BIAYA IKLAN, CPL, S18) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'DIGITAL_MARKETING' && simpleLayoutActive && (
            <SimpleDmSocialAnalyticsPage
              projectId={activeProject.id}
              projectName={activeProject.nama}
              onGoToBank={() => openView('kalender', 'bank')}
            />
          )}
          {activeView === 'dashboard' && role === 'DIGITAL_MARKETING' && !simpleLayoutActive && (
            <div className="space-y-6">
              {/* Summary Cards Digital Marketing */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {(() => {
                  const campaignsList = Array.isArray(realSummary?.campaigns) ? realSummary.campaigns : [];
                  const totalSpend = campaignsList.reduce((acc: number, c: any) => acc + Number(c.spend_idr || 0), 0);
                  const totalBudget = campaignsList.reduce((acc: number, c: any) => acc + Number(c.budget_idr || 0), 0);
                  const totalLeads = Number(realSummary?.counts?.totalLeads ?? 0);
                  const targetLeads = Math.max(100, (activeProject.totalUnit || 10) * 10);
                  const leadProgress = Math.min(100, Math.round((totalLeads / targetLeads) * 100));
                  const avgCpl = totalLeads > 0 ? Math.round(totalSpend / totalLeads) : 0;
                  const bookingCount = Array.isArray(realSummary?.bookingTransactions) ? realSummary.bookingTransactions.length : 0;
                  const costPerBooking = bookingCount > 0 ? Math.round(totalSpend / bookingCount) : 0;
                  const budgetPct = totalBudget > 0 ? ((totalSpend / totalBudget) * 100).toFixed(1) : '0';
                  return (
                    <>
                      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                        <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Total Belanja Iklan</p>
                        <p className="text-2xl font-extrabold text-espresso mt-1">{rupiah(totalSpend)}</p>
                        <p className="text-[11px] text-warmmuted mt-1">Alokasi Budget: {rupiah(totalBudget)} ({budgetPct}%)</p>
                      </div>

                      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                        <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Total Leads Digital</p>
                        <p className="text-2xl font-extrabold text-espresso mt-1">
                          {totalLeads} <span className="text-sm font-normal text-warmmuted">/ {targetLeads} Leads</span>
                        </p>
                        <div className="mt-2 h-1.5 rounded-full bg-sandstone overflow-hidden">
                          <div className="h-full bg-olive rounded-full" style={{ width: `${leadProgress}%` }}></div>
                        </div>
                      </div>

                      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Rata-Rata CPL</p>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-lime-100 text-olive">
                            {avgCpl <= 60000 ? 'Optimal' : 'Perlu Optimasi'}
                          </span>
                        </div>
                        <p className="text-2xl font-extrabold text-olive mt-1">{rupiah(avgCpl)}</p>
                        <p className="text-[11px] text-warmmuted mt-1">SOP Target: ≤ Rp 60.000 / lead</p>
                      </div>

                      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
                        <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Biaya Per Booking</p>
                        <p className="text-2xl font-extrabold text-terracotta mt-1">{rupiah(costPerBooking)}</p>
                        <p className="text-[11px] text-olive font-semibold mt-1">{bookingCount} Booking tercatat di DB</p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Tabel Kampanye & Kinerja Iklan */}
              <section id="ad-campaigns" className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-warmborder flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-espresso">
                      Kinerja Kampanye Iklan &amp; Biaya per Lead (CPL) per Kanal
                    </h3>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Target: CPL ≤ Rp 60 rb · Lead Valid ≥ 60% · Biaya/Kunjungan ≤ Rp 600 rb · Biaya/Booking ≤ Rp 4 jt.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      void refreshWorkspace(false).then(() =>
                        setToast('Data kampanye iklan disinkronkan dari database')
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="size-3.5" /> Sync Ads API
                  </button>
                </div>

                {/* Mobile Card List (< md) */}
                <SeMobileScorecardList rows={Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance : realScorecardRows} />

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                        <th className="py-3 px-4">Kanal / Kode</th>
                        <th className="py-3 px-3">Belanja</th>
                        <th className="py-3 px-3">Leads</th>
                        <th className="py-3 px-3">% Valid</th>
                        <th className="py-3 px-3">CPL</th>
                        <th className="py-3 px-3">Cost/Visit</th>
                        <th className="py-3 px-3">Cost/Booking</th>
                        <th className="py-3 px-4 text-right">Status AI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warmborder text-xs">
                      {(realSummary?.campaigns || []).length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-warmmuted">
                            Belum ada data kampanye iklan di database.
                          </td>
                        </tr>
                      ) : (realSummary?.campaigns || []).map((raw: any) => {
                        const spend = Number(raw.spend_idr || 0);
                        const leads = Number(raw.leads_count || 0);
                        const valid = Number(raw.qualified_count || 0);
                        const pctValid = leads > 0 ? Math.round((valid / leads) * 100) : 0;
                        const cpl = leads > 0 ? Math.round(spend / leads) : 0;
                        const cpv = valid > 0 ? Math.round(spend / Math.max(1, Math.round(valid * 0.45))) : 0;
                        const cpb = valid > 0 ? Math.round(spend / Math.max(1, Math.round(valid * 0.12))) : 0;
                        const statusAi = String(raw.status || 'AKTIF').toUpperCase() === 'AKTIF' ? 'Optimal' : String(raw.status);
                        return (
                        <tr key={raw.id} className="hover:bg-sandstone/40">
                          <td className="py-3 px-4">
                            <span className="font-extrabold text-espresso">{raw.campaign_name}</span>
                            <span className="block font-mono text-[11px] text-terracotta">
                              {String(raw.platform || 'ADS').toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-semibold tabular-nums text-espresso">
                            {rupiah(spend)}
                          </td>
                          <td className="py-3 px-3 tabular-nums font-bold text-espresso">
                            {leads} <span className="text-[11px] font-normal text-warmmuted">({valid} valid)</span>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`font-bold tabular-nums ${
                                pctValid >= 60 ? 'text-olive' : 'text-rose-600'
                              }`}
                            >
                              {pctValid}%
                            </span>
                          </td>
                          <td className="py-3 px-3 font-bold tabular-nums text-espresso">
                            {rupiah(cpl)}
                          </td>
                          <td className="py-3 px-3 tabular-nums text-warmmuted">
                            {rupiah(cpv)}
                          </td>
                          <td className="py-3 px-3 tabular-nums font-bold text-terracotta">
                            {rupiah(cpb)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                statusAi === 'Optimal'
                                  ? 'bg-lime-100 text-olive'
                                  : 'bg-amber-100 text-terracotta'
                              }`}
                            >
                              {statusAi}
                            </span>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* AI Ad Optimizer Assistant (§S18) */}
              <section id="ai-ad-optimizer" className="bg-espresso text-white rounded-2xl p-6 shadow-sm border border-white/10 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-amber-400" />
                  <h3 className="text-base font-bold text-white">AI Ad Optimizer (§S18 Playbook)</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-400/20 text-amber-300">
                    Audit Otomatis 3 Harian
                  </span>
                </div>
                <p className="text-xs text-white/70 max-w-2xl leading-relaxed">
                  AI mendeteksi materi iklan dengan performa tinggi &amp; rendah, serta menyarankan pergeseran anggaran untuk memaksimalkan jumlah booking.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {(realSummary?.campaigns?.length ? realSummary.campaigns.map((c: any) => ({
                    id: String(c.campaign_code || c.id || '').slice(0, 12),
                    tipe: String(c.platform || c.status || 'Kampanye Iklan'),
                    pesan: `${c.campaign_name || c.title || 'Kampanye'} — ${Number(c.leads_count || 0)} lead masuk`,
                    rekomendasi: String(c.ai_recommendation || 'Pantau CPL dan konversi lead ke booking secara berkala.'),
                    dampak: `CPL Rp ${Number(c.cpl_idr || 0).toLocaleString('id-ID')}`,
                  })) : []).map((ai: any) => (
                    <div key={ai.id} className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300">{ai.tipe}</span>
                        <span className="text-[10px] text-white/50">{ai.id}</span>
                      </div>
                      <p className="text-xs text-white/90">{ai.pesan}</p>
                      <div className="p-2.5 rounded-lg bg-black/30 border border-white/10 text-[11px] text-white/80">
                        <strong className="text-amber-300 font-semibold">Rekomendasi Aksi: </strong>
                        {ai.rekomendasi}
                      </div>
                      <p className="text-[10px] text-lime-300 font-medium">✓ {ai.dampak}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Feedback Kualitas Lead dari SE (Modul O4) & Dayparting (Modul O8) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <section id="se-feedback" className="md:col-span-7 bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-warmborder">
                    <div>
                      <h4 className="text-sm font-bold text-espresso">Umpan Balik Kualitas Lead dari Tim Sales (SE)</h4>
                      <p className="text-[11px] text-warmmuted">Label valid/tidak valid dari SE dibaca digital marketer setiap hari.</p>
                    </div>
                    <span className="text-xs font-bold text-terracotta">Feed Real-time</span>
                  </div>

                  <div className="divide-y divide-warmborder">
                    {(realSummary?.leadFeedbacks?.length ? realSummary.leadFeedbacks.map((fb: any) => ({
                      id: fb.id,
                      leadName: fb.leadName,
                      kodeKonten: fb.quality,
                      alasan: fb.reason,
                      seName: fb.seName,
                      waktu: 'Terbaru',
                      label: fb.quality === 'SPAM' || fb.quality === 'INVALID' ? 'Tidak Valid' : 'Valid',
                    })) : []).map((fb: any) => (
                      <div key={fb.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-espresso">{fb.leadName}</span>
                            <span className="font-mono text-[10px] text-warmmuted">({fb.kodeKonten})</span>
                          </div>
                          <p className="text-warmmuted mt-0.5">{fb.alasan}</p>
                          <span className="text-[10px] text-warmmuted font-semibold mt-1 inline-block">
                            Oleh: {fb.seName} · {fb.waktu}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            fb.label === 'Valid' ? 'bg-lime-100 text-olive' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {fb.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="md:col-span-5 bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-3">
                  <div className="pb-2 border-b border-warmborder">
                    <h4 className="text-sm font-bold text-espresso">Pola Jam Lead Masuk / Dayparting (§O8)</h4>
                    <p className="text-[11px] text-warmmuted">Untuk sinkronisasi alokasi budget &amp; jadwal piket SE.</p>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-warmmuted mb-1">
                        <span>Pukul 08.00 - 12.00 (Pagi)</span>
                        <span className="text-espresso">22% Leads</span>
                      </div>
                      <div className="h-2 rounded-full bg-sandstone overflow-hidden">
                        <div className="h-full bg-terracotta rounded-full" style={{ width: '22%' }}></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-warmmuted mb-1">
                        <span>Pukul 12.00 - 14.00 (Istirahat Siang)</span>
                        <span className="text-espresso">28% Leads (Tinggi)</span>
                      </div>
                      <div className="h-2 rounded-full bg-sandstone overflow-hidden">
                        <div className="h-full bg-olive rounded-full" style={{ width: '28%' }}></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-warmmuted mb-1">
                        <span>Pukul 14.00 - 18.00 (Sore)</span>
                        <span className="text-espresso">15% Leads</span>
                      </div>
                      <div className="h-2 rounded-full bg-sandstone overflow-hidden">
                        <div className="h-full bg-terracotta rounded-full" style={{ width: '15%' }}></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-warmmuted mb-1">
                        <span>Pukul 18.00 - 21.00 (Malam / Piket SE)</span>
                        <span className="text-espresso">35% Leads (Puncak)</span>
                      </div>
                      <div className="h-2 rounded-full bg-sandstone overflow-hidden">
                        <div className="h-full bg-terracotta rounded-full" style={{ width: '35%' }}></div>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-terracotta leading-relaxed mt-2">
                    💡 <strong>Insight AI:</strong> Porsi terbesar (35%) lead masuk pada jam 19.30 - 21.00 WIB. Sangat efektif dialokasikan ke <strong>Piket Malam Tim Sales</strong>.
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* ROLE 7: PLATFORM INTERNAL SUPERADMIN (DIREKSI & IT DEVELOPER SALES OS) */}
          {/* ========================================================================= */}
          {activeView === 'dashboard' && role === 'SUPERADMIN' && (
            <PlatformExecutiveDashboard
              onOpenSuperadminModal={() => setShowSuperadminModal(true)}
            />
          )}

          {activeView === 'dashboard' && role === 'SUPERADMIN_IT' && (
            <div className="space-y-6">
            <ItCommandCenterDashboard
              activeSection={
                activeSection === 'it-permissions'
                  ? 'permissions'
                  : activeSection === 'it-knowledge' || activeSection === 'knowledge-ai'
                  ? 'knowledge'
                  : activeSection === 'it-hierarchy'
                  ? 'hierarchy'
                  : 'dashboard'
              }
              onChangeSection={(sec: ItAdminSection) => {
                if (sec === 'permissions') openDashboardSection('it-permissions');
                else if (sec === 'knowledge') openDashboardSection('it-knowledge');
                else if (sec === 'hierarchy') openDashboardSection('it-hierarchy');
                else openDashboardSection('top');
              }}
              realSummary={realSummary}
              onOpenSuperadminModal={() => setShowSuperadminModal(true)}
              onImpersonateUser={(u, pId, tenantId) => {
                if (authSession) saveImpersonatorBackup(authSession);
                const supportSession: AuthSession = {
                  role: u.role,
                  email: u.email,
                  name: `${u.name} (Bantuan IT)`,
                  token: authSession?.token,
                  tenantId: tenantId || 'andara_rejo_makmur',
                  projectId: pId,
                  loggedInAt: new Date().toISOString(),
                };
                setProjects([]);
                setUnits([]);
                setRealSummary(null);
                saveAuthSession(supportSession);
                setAuthSession(supportSession);
                setRole(u.role);
                if (pId) {
                  saveSelectedProjectId(pId);
                  setActiveProjectId(pId);
                }
                setToast(`Mode Bantuan Aktif: Masuk sebagai ${u.name} (${u.roleLabel})`);
              }}
            />
            </div>
          )}
          </div>
          </Suspense>
        </div>
      </main>

      {/* MODAL EDIT / TAMBAH UNIT UNTUK SM */}
      {showUnitModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto space-y-4 shadow-xl border border-warmborder">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-warmborder">
              <h3 className="text-base font-bold text-espresso">
                {editingUnit ? `Edit Unit ${editingUnit.namaUnit}` : `Tambah Unit Baru — ${activeProject.nama}`}
              </h3>
              <button
                type="button"
                onClick={() => setShowUnitModal(false)}
                className="px-3 py-1.5 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="size-3.5" />
                <span>Tutup</span>
              </button>
            </div>

            <form onSubmit={handleSaveUnit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Cluster</label>
                  <input
                    name="cluster"
                    list="project-cluster-options"
                    defaultValue={editingUnit?.cluster || units[0]?.cluster || 'Cluster Utama'}
                    placeholder="Contoh: Cluster Utama"
                    required
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-sandstone"
                  />
                  <datalist id="project-cluster-options">
                    {Array.from(
                      new Set(
                        [
                          ...units.map((u) => u.cluster),
                          ...(activeProject.titikKoordinatList?.map((c) => c.namaCluster) || []),
                        ].filter(Boolean),
                      ),
                    ).map((clusterName) => (
                      <option key={clusterName} value={clusterName} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Nama Unit</label>
                  <input
                    name="namaUnit"
                    defaultValue={editingUnit?.namaUnit || ''}
                    placeholder="Contoh: A.15"
                    required
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Tipe Unit</label>
                  <input
                    name="tipeUnit"
                    defaultValue={editingUnit?.tipeUnit || 'Diamond'}
                    required
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder"
                  />
                </div>
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Luas Tanah (LT)</label>
                  <input
                    name="luasTanah"
                    type="number"
                    defaultValue={editingUnit?.luasTanah || 90}
                    required
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder"
                  />
                </div>
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Luas Bangunan (LB)</label>
                  <input
                    name="luasBangunan"
                    type="number"
                    defaultValue={editingUnit?.luasBangunan || 75}
                    required
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-warmmuted mb-1">Harga Cash Keras (Rp)</label>
                <input
                  name="hargaCashKeras"
                  type="number"
                  defaultValue={editingUnit?.hargaCashKeras || 830000000}
                  required
                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder font-bold"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Cash 6 Bulan</label>
                  <input
                    name="hargaCash6"
                    type="number"
                    defaultValue={editingUnit?.hargaCash6 || 855000000}
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder"
                  />
                </div>
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Cash 12 Bulan</label>
                  <input
                    name="hargaCash12"
                    type="number"
                    defaultValue={editingUnit?.hargaCash12 || 880000000}
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder"
                  />
                </div>
                <div>
                  <label className="block font-bold text-warmmuted mb-1">Cash 24 Bulan</label>
                  <input
                    name="hargaCash24"
                    type="number"
                    defaultValue={editingUnit?.hargaCash24 || 930000000}
                    className="w-full h-9 px-2.5 rounded-lg border border-warmborder"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-warmmuted mb-1">Status Ketersediaan</label>
                <select
                  name="status"
                  defaultValue={editingUnit?.status || 'tersedia'}
                  className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-sandstone font-bold"
                >
                  <option value="tersedia">Tersedia</option>
                  <option value="hold">Hold (Kunci Sementara)</option>
                  <option value="booking">Booking</option>
                  <option value="terjual">Terjual</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-warmmuted mb-1">Keterangan / Keunggulan</label>
                <textarea
                  name="keterangan"
                  defaultValue={editingUnit?.keterangan || ''}
                  rows={2}
                  placeholder="Deskripsi hook, hadap taman, jumlah KT/KM, carport..."
                  className="w-full p-2.5 rounded-lg border border-warmborder"
                />
              </div>

              <div className="pt-3 border-t border-warmborder flex flex-wrap items-center justify-between gap-2">
                {editingUnit && ['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role) ? (
                  <button
                    type="button"
                    onClick={() => void handleDeleteUnit(editingUnit)}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Hapus Unit</span>
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowUnitModal(false)}
                    className="px-4 py-2 rounded-xl bg-sandstone border border-warmborder font-semibold text-espresso hover:bg-warmborder cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-terracotta text-white font-bold cursor-pointer hover:bg-terracotta/90"
                  >
                    Simpan Unit
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSuperadminModal && (
        <SuperadminPanel
          onClose={() => setShowSuperadminModal(false)}
        />
      )}

      {/* Modal Pilihan Export Laporan Harian SE (PDF / Excel) */}
      {isExportReportModalOpen && (
        <div className="fixed inset-0 z-60 bg-espresso/60 backdrop-blur-xs flex items-start sm:items-center justify-center px-3 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-warmborder w-full sm:max-w-md max-h-[min(78dvh,640px)] overflow-y-auto shadow-2xl mt-1 sm:mt-0">
            <div className="px-5 py-4 bg-sandstone border-b border-warmborder flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-espresso">Export Laporan Harian</h3>
                <p className="text-xs text-warmmuted mt-0.5">
                  Catatan laporan disimpan otomatis ke database sebelum file dibuat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExportReportModalOpen(false)}
                className="size-8 rounded-xl bg-white border border-warmborder text-espresso grid place-items-center cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void handleExportDailyReport('pdf')}
                className="min-h-[56px] p-4 rounded-2xl bg-espresso hover:bg-espresso/90 text-white text-left flex flex-col justify-between gap-1 cursor-pointer shadow-sm"
              >
                <span className="text-xs font-extrabold">Export PDF</span>
                <span className="text-[11px] text-white/75">Dokumen siap cetak / simpan PDF</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportDailyReport('excel')}
                className="min-h-[56px] p-4 rounded-2xl bg-terracotta hover:bg-terracotta/90 text-white text-left flex flex-col justify-between gap-1 cursor-pointer shadow-sm"
              >
                <span className="text-xs font-extrabold">Export Excel (.xls)</span>
                <span className="text-[11px] text-white/85">Spreadsheet Microsoft Excel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Developer Assistant Welcome & Notification Onboarding (Clean Light Surface, Tanpa Warna Coklat) */}
      <AfterPageLoad>
      {authSession && !isNotifPanelOpen && (role === 'SE' ? seRealData?.quickStatus : realSummary) && (
        <ReminderPopups
          key={notificationScope}
          account={JSON.stringify([authSession.tenantId, authSession.email, role])}
          login={authSession.loggedInAt}
          project={activeProjectId}
          view={activeView}
          quickStatus={role === 'SE' ? seRealData.quickStatus : undefined}
          roleItems={role === 'SE' ? undefined : buildRoleGreetingAndNotifications(
            role, realSummary, escalations, Boolean(authSession.totpEnabled)
          ).notifications}
          onNavigate={handleSeNotifNavigate}
        >
        {(dismiss) => (
        <div
          className="fixed inset-0 z-[88] bg-slate-900/45 backdrop-blur-[3px] flex items-center justify-center p-4"
          onClick={dismiss}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-emerald-200 shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Clean Emerald-Tinted Surface Header (Tanpa Garis Tepi Atas) */}
            <div className="p-5 bg-emerald-50/75 border-b border-emerald-200/70 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="size-11 rounded-2xl bg-emerald-600 text-white grid place-items-center shrink-0 shadow-2xs">
                  <Sparkles className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider">
                    <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" />
                    Developer Assistant AI
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1 truncate">
                    {(() => {
                      const h = new Date(Date.now() + 7 * 60 * 60 * 1000).getUTCHours();
                      const sapa = h < 11 ? 'Selamat Pagi' : h < 15 ? 'Selamat Siang' : h < 18 ? 'Selamat Sore' : 'Selamat Malam';
                      return `${sapa}, ${displayName.split(' ')[0]}!`;
                    })()}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={dismiss}
                className="size-9 rounded-xl bg-white/80 hover:bg-white border border-emerald-200/80 text-slate-600 grid place-items-center shrink-0 cursor-pointer transition-colors"
                aria-label="Tutup sapaan asisten"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {(() => {
                if (role === 'SE') {
                  const seNotifCount =
                    buildSeRealtimeNotifications(seRealData?.quickStatus, Date.now(), {
                      leadsTodayValidCount: seRealData?.metrics?.leadsTodayValidCount,
                    leadsDailyTarget: seRealData?.periods?.harian?.leadsTarget,
                      needsCompletionLeadsCount: seRealData?.metrics?.needsCompletionLeadsCount,
                      waConnectionStatus: seRealData?.metrics?.waConnectionStatus,
                      totpEnabled: Boolean(authSession?.totpEnabled),
                    }).length || 0;
                  return (
                    <>
                      <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
                        Halo, saya <strong className="text-slate-900">Developer Assistant</strong> Anda. Seluruh persiapan lapangan, jadwal konten, dan prospek prioritas hari ini sudah saya susun di menu <strong className="text-slate-900">Notifikasi</strong>.
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                          <span className="text-[10px] font-bold text-slate-500 block">Agenda Aktif</span>
                          <strong className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5 block">
                            {seNotifCount}
                          </strong>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                          <span className="text-[10px] font-bold text-slate-500 block">Konten Hari Ini</span>
                          <strong className="text-base font-extrabold text-emerald-600 tabular-nums mt-0.5 block">
                            {seRealData?.quickStatus?.slotsUploadedToday ?? 0}/{seRealData?.quickStatus?.slotsTotalToday ?? 3}
                          </strong>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                          <span className="text-[10px] font-bold text-slate-500 block">Target Lead</span>
                          <strong className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5 block">
                            {seRealData?.metrics?.leadsTodayValidCount ?? 0}/{seRealData?.periods?.harian?.leadsTarget ?? 8}
                          </strong>
                        </div>
                      </div>
                    </>
                  );
                }

                const roleSummary = buildRoleGreetingAndNotifications(
                  role,
                  realSummary,
                  escalations,
                  Boolean(authSession?.totpEnabled)
                );
                return (
                  <>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
                      Halo, saya <strong className="text-slate-900">Developer Assistant</strong> Anda ({formatRoleDisplay(role)}). {roleSummary.subtitle}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {roleSummary.metrics.map((m) => (
                        <div key={m.label} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                          <span className="text-[10px] font-bold text-slate-500 block truncate">{m.label}</span>
                          <strong
                            className={`text-base font-extrabold tabular-nums mt-0.5 block ${
                              m.highlight ? 'text-emerald-600' : 'text-slate-900'
                            }`}
                          >
                            {m.value}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    dismiss();
                    setIsNotifPanelOpen(true);
                  }}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors"
                >
                  <span>Cek Notifikasi Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={dismiss}
                  className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  Nanti
                </button>
              </div>
            </div>
          </div>
        </div>
        )}
        </ReminderPopups>
      )}

      {!['LANDOWNER', 'BANK', 'CLIPPER', 'REFERRAL_PARTNER', 'SALES_PARTNER'].includes(role) &&
        (role === 'SE' ? notificationDataError : summaryDataError) && (
        <div role="status" className="fixed bottom-24 right-4 z-[70] max-w-sm rounded-xl border border-amber-300 bg-white p-3 text-sm text-slate-900 shadow-lg">
          <p>Data pengingat belum dapat diperbarui. Periksa koneksi lalu coba lagi.</p>
          <button type="button" className="mt-2 font-bold text-emerald-800 underline" onClick={() => void refreshWorkspace()}>Coba lagi</button>
        </div>
      )}

      </AfterPageLoad>
      {/* Wizard Impor & Migrasi Data Excel (SM, Admin, Keuangan, IT) */}
      {excelMigrationPreset && (
        <Suspense fallback={null}>
          <ExcelMigrationModal
            isOpen={Boolean(excelMigrationPreset)}
            onClose={() => setExcelMigrationPreset(null)}
            defaultTargetType={excelMigrationPreset}
            projects={projects.map((p) => ({ id: p.id, nama: p.nama }))}
            activeProjectId={activeProject.id}
            onSuccess={(importedType) => {
              setToast(`Sinkronisasi Excel (${importedType}) selesai.`);
              if (importedType === 'units') {
                void fetch(`/api/units?projectId=${encodeURIComponent(activeProject.id)}`, {
                  headers: authSession?.token ? { Authorization: `Bearer ${authSession.token}` } : {},
                })
                  .then((r) => r.json())
                  .then((d) => {
                    if (d?.ok && Array.isArray(d.data)) setUnits(d.data);
                  })
                  .catch(() => {});
              }
              void fetchSeRealDashboard();
            }}
          />
        </Suspense>
      )}

      {showEscalationModal && (
        <Suspense fallback={null}>
          <EscalationRequestModal
            isOpen={showEscalationModal}
            onClose={() => setShowEscalationModal(false)}
            projectId={activeProject.id}
            projectName={activeProject.nama}
            units={units.map((u) => ({ id: u.id, namaUnit: u.namaUnit, cluster: u.cluster }))}
            onSubmitted={(created) => {
              if (created) {
                setEscalations((prev) => [
                  {
                    id: String(created.id || `ESC-${Date.now()}`),
                    jenis: created.jenis || 'Diskon Khusus',
                    pembeli: created.pembeli || '-',
                    unit: created.unit || '-',
                    proyek: created.proyek || activeProject.nama,
                    nilai: created.nilai || '-',
                    rekomendasiAi: created.rekomendasi_ai || '-',
                    status: created.status || 'Menunggu Review',
                  },
                  ...prev,
                ]);
              }
              setToast('Pengajuan eskalasi dikirim ke Meja Persetujuan Direksi');
            }}
          />
        </Suspense>
      )}

      {seSupervisorLocked && seSupervisorGateOpen && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/60 p-4 flex items-center justify-center overflow-y-auto"
          onClick={() => setSeSupervisorGateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="se-supervisor-gate-title"
            className="w-full max-w-lg max-h-[88dvh] overflow-y-auto bg-white border border-warmborder rounded-[24px] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="se-supervisor-gate-title" className="text-lg font-extrabold text-espresso">
                  Pilih Sales Manager (SM) dulu
                </h3>
                <p className="text-xs text-warmmuted mt-1 leading-relaxed">
                  Akun SE belum terhubung ke SM. Menu dan input lead dikunci sampai Anda memilih SM atau memasukkan kode SM.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeSupervisorGateOpen(false)}
                aria-label="Tutup"
                className="size-10 rounded-xl border border-warmborder grid place-items-center shrink-0 cursor-pointer hover:bg-sandstone"
              >
                <X className="size-4" />
              </button>
            </div>
            <OrgTeamCodeCard
              role="SE"
              stacked
              onLinked={() => {
                setSeSupervisorRefreshTick((v) => v + 1);
                setSeSupervisorGateOpen(false);
              }}
            />
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Bottom Navigation & Popup Sheet "Lainnya" */}
      <MobileBottomNav
        role={role}
        simpleMode={simpleLayoutActive}
        activeTab={
          simpleLayoutActive
            ? role === 'DIGITAL_MARKETING'
              ? activeView === 'kalender'
                ? 'kalender'
                : 'dashboard'
              : role === 'SE'
              ? activeView === 'today' || activeView === 'rute' || activeView === 'lapangan' || activeView === 'pipeline'
                ? activeView
                : 'lainnya'
              : role === 'TL'
              ? activeView === 'today' || activeView === 'lapangan' || activeView === 'pipeline' || activeView === 'kinerja_se'
                ? activeView
                : 'lainnya'
              : role === 'SM'
              ? activeView === 'today' || activeView === 'kinerja_se' || activeView === 'komisi' || activeView === 'pipeline'
                ? activeView
                : 'lainnya'
              : role === 'IT'
              ? activeView === 'dashboard' || activeView === 'org_users' || activeView === 'unit_park'
                ? activeView
                : 'lainnya'
              : role === 'LANDOWNER' && activeView === 'dashboard'
              ? 'today'
              : activeView === 'today' || activeView === 'pipeline' || activeView === 'kb' || activeView === 'pricelist' || activeView === 'surat_cinta'
              ? activeView
              : 'lainnya'
            : role === 'SUPERADMIN_IT'
            ? activeView === 'org_users'
              ? 'org_users'
              : activeView === 'dashboard' && activeSection === 'it-hierarchy'
              ? 'it_hierarchy'
              : activeView === 'dashboard'
              ? 'dashboard'
              : 'lainnya'
            : role === 'SUPERADMIN'
            ? activeView === 'control_tower'
              ? 'control_tower'
              : activeView === 'dashboard'
              ? 'dashboard'
              : 'lainnya'
            : role === 'SE'
            ? activeView === 'dashboard' ||
              activeView === 'pipeline' ||
              activeView === 'rute' ||
              activeView === 'lapangan'
              ? activeView
              : 'lainnya'
            : role === 'SALES_PARTNER'
            ? activeView === 'dashboard' ||
              activeView === 'kb' ||
              activeView === 'surat_cinta' ||
              activeView === 'pipeline'
              ? activeView
              : 'lainnya'
            : role === 'REFERRAL_PARTNER' || role === 'CLIPPER'
            ? activeView === 'dashboard' ||
              activeView === 'kb' ||
              activeView === 'pricelist' ||
              activeView === 'surat_cinta'
              ? activeView
              : 'lainnya'
            : activeView === 'dashboard' ||
              activeView === 'jalur' ||
              activeView === 'riset' ||
              activeView === 'pipeline'
            ? activeView
            : 'lainnya'
        }
        isMoreOpen={isMobileMoreOpen}
        isOtherViewActive={
          simpleLayoutActive
            ? role === 'DIGITAL_MARKETING'
              ? false
              : role === 'SE'
              ? !['today', 'rute', 'lapangan', 'pipeline'].includes(activeView)
              : role === 'TL'
              ? !['today', 'lapangan', 'pipeline', 'kinerja_se'].includes(activeView)
              : role === 'SM'
              ? !['today', 'kinerja_se', 'komisi', 'pipeline'].includes(activeView)
              : role === 'LANDOWNER' && activeView === 'dashboard'
              ? false
              : !['today', 'pipeline', 'kb', 'pricelist', 'surat_cinta'].includes(activeView)
            : role === 'SUPERADMIN_IT'
            ? activeView !== 'dashboard' && activeView !== 'org_users'
            : role === 'SUPERADMIN'
            ? activeView !== 'dashboard' && activeView !== 'control_tower'
            : role === 'SE'
            ? activeView !== 'dashboard' &&
              activeView !== 'pipeline' &&
              activeView !== 'rute' &&
              activeView !== 'lapangan'
            : role === 'SALES_PARTNER'
            ? activeView !== 'dashboard' &&
              activeView !== 'kb' &&
              activeView !== 'surat_cinta' &&
              activeView !== 'pipeline'
            : role === 'REFERRAL_PARTNER' || role === 'CLIPPER'
            ? activeView !== 'dashboard' &&
              activeView !== 'kb' &&
              activeView !== 'pricelist' &&
              activeView !== 'surat_cinta'
            : activeView !== 'dashboard' &&
              activeView !== 'jalur' &&
              activeView !== 'riset' &&
              activeView !== 'pipeline'
        }
        onSelectTab={handleMobileTabSelect}
      />

      <MobileMoreSheet
        isOpen={isMobileMoreOpen}
        onClose={() => setIsMobileMoreOpen(false)}
        role={role}
        user={user}
        activeProjectId={activeProjectId}
        projects={projects}
        onSelectProject={handleSelectProject}
        actions={{
          onOpenTarget: () => openView('target'),
          onOpenCalendar: () => openView('kalender'),
          onOpenPlaybook: () => openView('playbook'),
          onOpenDailyRoute: () => openView('rute'),
          onOpenFieldOps: () => openView('lapangan', 'absen'),
          onOpenWebsite: () => openView('website'),
          onOpenCrm: () => openView('pipeline'),
          onOpenCommission: () => openView('komisi'),
          onOpenKb: () => openView('kb'),
          onOpenPricelist: () => openView('pricelist'),
          onOpenLoveLetter: () => openView('surat_cinta'),
          onOpenVault: () => openView('vault'),
          onOpenReferral: () => openView('referral'),
          onOpenGaransi: () => openView('garansi'),
          onOpenKprBank: () => openView('kpr_bank'),
          onOpenKso: () => openView('kso'),
          onOpenControlTower: () => openView('control_tower'),
          onOpenUnitPark: () => openView('unit_park'),
          onOpenKinerjaSe: () => openView('kinerja_se'),
          onOpenLaporan: () => openView('kinerja_se', 'laporan'),
          onOpenOrgUsers: () => openView('org_users'),
          onOpenSuperadmin: () => setShowSuperadminModal(true),
          onGoHomepage: () => setViewMode('homepage'),
          onLogout: handleLogout,
          onNavigateDashboardSection: (secId) => openDashboardSection(secId),
        }}
      />

      {/* MODAL TAMBAH PROYEK BARU DENGAN 6 OUTPUT GENERATOR */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-60 bg-espresso/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-5 sm:p-7 border border-warmborder max-w-2xl w-full shadow-2xl space-y-5 animate-in zoom-in-95 my-auto max-h-[94vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warmborder pb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-terracotta/10 text-terracotta">
                  <Building2 className="size-5" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-espresso">Tambah Proyek Baru &amp; Jalankan 6 Output</h3>
                  <p className="text-[11px] text-warmmuted">
                    Input koordinat GPS, katalog, &amp; pricelist untuk menghasilkan riset 25km, surat cinta, target, kalender, playbook 5 role, dan rute harian.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="text-warmmuted hover:text-espresso p-1.5 rounded-xl hover:bg-sandstone cursor-pointer shrink-0"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewProject} className="space-y-4 text-xs">
              {/* Bagian 1: Identitas & Tipe Proyek */}
              <div className="space-y-3">
                <p className="font-extrabold text-espresso uppercase tracking-wider text-[10px] text-terracotta">
                  1. Identitas &amp; Klasifikasi Proyek
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-8">
                    <label className="font-bold text-espresso block mb-1">Nama Proyek Perumahan *</label>
                    <input
                      required
                      name="namaProyek"
                      placeholder="Contoh: Griya Melati Asri Sukoharjo"
                      className="w-full px-3 py-2 rounded-xl border border-warmborder text-espresso focus:outline-none focus:border-terracotta"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="font-bold text-espresso block mb-1">Kode Proyek</label>
                    <input
                      name="kodeProyek"
                      placeholder="Contoh: GMA"
                      maxLength={5}
                      className="w-full px-3 py-2 rounded-xl border border-warmborder text-espresso focus:outline-none focus:border-terracotta uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-espresso block mb-1">Tipe Proyek *</label>
                    <select
                      name="tipeProyek"
                      defaultValue="Menengah"
                      className="w-full px-3 py-2 rounded-xl border border-warmborder text-espresso focus:outline-none focus:border-terracotta bg-white"
                    >
                      <option value="Mewah">Mewah (Townhouse)</option>
                      <option value="Menengah">Menengah (Komersil)</option>
                      <option value="Subsidi">Subsidi (FLPP)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-espresso block mb-1">Total Unit *</label>
                    <input
                      required
                      type="number"
                      name="totalUnit"
                      defaultValue={35}
                      min={1}
                      max={500}
                      className="w-full px-3 py-2 rounded-xl border border-warmborder text-espresso focus:outline-none focus:border-terracotta"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-espresso block mb-1">Kisaran Harga</label>
                    <input
                      name="kisaranHarga"
                      placeholder="Rp 450 Jt - Rp 750 Jt"
                      defaultValue="Rp 450 Jt - Rp 750 Jt"
                      className="w-full px-3 py-2 rounded-xl border border-warmborder text-espresso focus:outline-none focus:border-terracotta"
                    />
                  </div>
                </div>
              </div>

              {/* Bagian 2: Titik Koordinat GPS & Dokumen Acuan */}
              <div className="space-y-3 pt-3 border-t border-warmborder">
                <p className="font-extrabold text-espresso uppercase tracking-wider text-[10px] text-terracotta">
                  2. Parameter Acuan (Koordinat GPS, Radius 25km, Katalog, Pricelist)
                </p>
                <div className="space-y-2.5 p-3 rounded-xl border border-warmborder bg-sandstone/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-espresso text-xs flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-terracotta" />
                      <span>Titik Koordinat GPS Multi-Cluster (Bisa &gt; 1 Titik)</span>
                    </span>
                    <span className="text-[10px] text-terracotta font-semibold">Mendukung Multi-Cluster</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <label className="text-[10px] font-bold text-espresso block mb-0.5">Nama Titik / Cluster 1 (Utama) *</label>
                      <input
                        name="cluster1Nama"
                        defaultValue="Gerbang Utama & Cluster 1"
                        placeholder="Contoh: Gerbang & Cluster A"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-espresso text-xs"
                      />
                    </div>
                    <div className="sm:col-span-7">
                      <label className="text-[10px] font-bold text-espresso block mb-0.5">Koordinat GPS Titik 1 (Lat, Lng) *</label>
                      <input
                        required
                        name="koordinatGps"
                        defaultValue="-7.673872, 110.843978"
                        placeholder="-7.673872, 110.843978"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-espresso font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <label className="text-[10px] font-medium text-warmmuted block mb-0.5">Nama Cluster 2 (Opsional)</label>
                      <input
                        name="cluster2Nama"
                        placeholder="Contoh: Cluster Osaka (Tahap 2)"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-espresso text-xs"
                      />
                    </div>
                    <div className="sm:col-span-7">
                      <label className="text-[10px] font-medium text-warmmuted block mb-0.5">Koordinat GPS Cluster 2 (Opsional)</label>
                      <input
                        name="cluster2Gps"
                        placeholder="-7.674510, 110.844230"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-espresso font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <label className="text-[10px] font-medium text-warmmuted block mb-0.5">Nama Cluster 3 (Opsional)</label>
                      <input
                        name="cluster3Nama"
                        placeholder="Contoh: Cluster Tokyo (Tahap 3)"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-espresso text-xs"
                      />
                    </div>
                    <div className="sm:col-span-7">
                      <label className="text-[10px] font-medium text-warmmuted block mb-0.5">Koordinat GPS Cluster 3 (Opsional)</label>
                      <input
                        name="cluster3Gps"
                        placeholder="-7.675200, 110.845100"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-espresso font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                    <div className="sm:col-span-5">
                      <label className="text-[10px] font-bold text-espresso block mb-0.5">Radius Riset Pasar (km)</label>
                      <input
                        name="radiusKm"
                        type="number"
                        defaultValue={25}
                        readOnly
                        className="w-full px-2.5 py-1.5 rounded-lg border border-warmborder bg-sandstone/70 text-espresso font-semibold text-xs"
                      />
                    </div>
                    <div className="sm:col-span-7 flex items-end pb-1.5">
                      <span className="text-[10px] text-warmmuted">Standar cincin radius 25km dari koordinat titik acuan proyek</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-espresso block mb-1">Unggah Brosur / Katalog (PDF/Gambar)</label>
                    <input
                      type="file"
                      name="katalogFile"
                      accept=".pdf,.png,.jpg,.jpeg"
                      className="w-full px-3 py-1.5 rounded-xl border border-warmborder text-warmmuted file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-sandstone file:text-espresso"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-espresso block mb-1">Unggah Pricelist &amp; Skema Bertahap (Excel/PDF)</label>
                    <input
                      type="file"
                      name="pricelistFile"
                      accept=".xlsx,.xls,.pdf,.csv"
                      className="w-full px-3 py-1.5 rounded-xl border border-warmborder text-warmmuted file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-sandstone file:text-espresso"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-espresso block mb-1">Lokasi Wilayah &amp; Akses</label>
                  <input
                    required
                    name="lokasiProyek"
                    placeholder="Contoh: Sleman, Yogyakarta"
                    className="w-full px-3 py-2 rounded-xl border border-warmborder text-espresso focus:outline-none focus:border-terracotta"
                  />
                </div>
              </div>

              {/* Bagian 3: Ringkasan 6 Mesin Output yang Langsung Aktif */}
              <div className="p-3.5 bg-sandstone/60 border border-warmborder rounded-2xl space-y-2">
                <p className="font-extrabold text-espresso text-[11px] flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-terracotta" />
                  <span>Otomatisasi 6 Output yang Langsung Dihasilkan:</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-espresso">
                  <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-warmborder/80">
                    <CheckCircle2 className="size-4 text-olive shrink-0" />
                    <span><strong>Surat Cinta Keunggulan</strong> (narasi kurasi)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-warmborder/80">
                    <CheckCircle2 className="size-4 text-olive shrink-0" />
                    <span><strong>Riset Pasar Radius 25km</strong> (titik GPS)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-warmborder/80">
                    <CheckCircle2 className="size-4 text-olive shrink-0" />
                    <span><strong>Target Penjualan 100%</strong> (reverse funnel)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-warmborder/80">
                    <CheckCircle2 className="size-4 text-olive shrink-0" />
                    <span><strong>Kalender Konten 30 Hari</strong> (Akun Official &amp; SE)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-warmborder/80">
                    <CheckCircle2 className="size-4 text-olive shrink-0" />
                    <span><strong>Playbook Sales (5 Role)</strong> (SE, TL, SM, DM, Admin)</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-warmborder/80">
                    <CheckCircle2 className="size-4 text-olive shrink-0" />
                    <span><strong>Rute Harian Kanvasing SE</strong> (GPS gerbang)</span>
                  </div>
                </div>
              </div>

              {/* Kondisi Fisik Lokasi & Legal (Appraisal Lahan Multi-Tenant) */}
              <div className="p-4 rounded-2xl border border-warmborder bg-sandstone/30 space-y-3 text-xs">
                <p className="font-extrabold text-espresso">Kondisi Fisik Lokasi &amp; Legalitas Lahan (Opsional)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-bold text-warmmuted block mb-1">Elevasi Muka Tanah</label>
                    <select
                      name="elevasiLahan"
                      defaultValue="Rata / Sejajar jalan utama"
                      className="w-full h-9 px-2.5 rounded-xl border border-warmborder bg-white text-espresso font-semibold"
                    >
                      <option value="Rata / Sejajar jalan utama">Rata / Sejajar jalan</option>
                      <option value="Lebih rendah 0.5-1.5m (Perlu urugan)">Lebih rendah (Perlu urugan)</option>
                      <option value="Lebih tinggi / Berbukit (Cut & Fill)">Berbukit (Cut &amp; Fill)</option>
                      <option value="Lahan sawah / rawa (Pematangan ekstra)">Sawah / Pematangan ekstra</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-warmmuted block mb-1">Akses Jalan Utama</label>
                    <select
                      name="aksesJalan"
                      defaultValue="Aspal 2 lajur (lebar >= 6m)"
                      className="w-full h-9 px-2.5 rounded-xl border border-warmborder bg-white text-espresso font-semibold"
                    >
                      <option value="Jalan Raya / Provinsi (Lebar >= 10m)">Jalan Raya / Provinsi</option>
                      <option value="Aspal 2 lajur (lebar >= 6m)">Aspal 2 Lajur (&ge;6m)</option>
                      <option value="Jalan lingkungan / paving (4-5m)">Jalan Lingkungan (4–5m)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-warmmuted block mb-1">Kondisi Legal Tanah</label>
                    <select
                      name="kondisiLegal"
                      defaultValue="SHM Induk / Clear & Clean"
                      className="w-full h-9 px-2.5 rounded-xl border border-warmborder bg-white text-espresso font-semibold"
                    >
                      <option value="SHM Induk / Clear & Clean">SHM Induk / Clear</option>
                      <option value="SHGB / Proses Pecah Sertifikat">SHGB / Proses Pecah</option>
                      <option value="Letter C / Girik (Proses Konversi)">Letter C / Girik</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-warmborder">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-warmborder text-warmmuted hover:bg-sandstone font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white font-extrabold flex items-center gap-2 cursor-pointer shadow-md shadow-terracotta/20"
                >
                  <Plus className="size-4" />
                  <span>Buat Proyek &amp; Jalankan 6 Output</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Manajemen User Tim (SM & Admin · 6 Role Dasar) */}
      <OrgUserManagementModal
        isOpen={isUserMgmtModalOpen}
        onClose={() => setIsUserMgmtModalOpen(false)}
        projectId={activeProjectId}
        projectName={activeProject.nama}
      />

      {/* Modal Manajemen Rekening Resmi Perusahaan (SM & Admin) */}
      <CompanyBankAccountsModal
        isOpen={isBankAccountsModalOpen}
        onClose={() => setIsBankAccountsModalOpen(false)}
        user={user}
        role={role}
        projectId={activeProjectId}
        projectName={activeProject.nama}
      />

      {/* Modal Audit Log CRUD Perusahaan */}
      <CompanyAuditLogsModal
        isOpen={isAuditLogsModalOpen}
        onClose={() => setIsAuditLogsModalOpen(false)}
        user={user}
        role={role}
      />

      {/* Modal Glosarium Metrik Tunggal Direksi (Menutup Temuan T1) */}
      {isDireksiGlossaryOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-warmborder shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-warmborder flex flex-wrap items-center justify-between gap-3 bg-sandstone/40">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
                  <BookOpen className="size-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-espresso text-base">Glosarium Metrik Tunggal</h3>
                  <p className="text-[11px] text-warmmuted">Standar Acuan Definisi Angka Eksekutif (Single Source of Truth)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDireksiGlossaryOpen(false)}
                className="size-8 rounded-full hover:bg-sandstone grid place-items-center text-warmmuted cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs text-espresso">
              <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-1">
                <span className="font-bold text-emerald-800 uppercase text-[10px] tracking-wider">1. Net Sales Bersih (Sah SPR)</span>
                <p className="text-warmmuted leading-relaxed">
                  Jumlah unit transaksi closing definitif di mana calon pembeli telah melunasi <strong>Booking Fee / Uang Muka (DP)</strong> dan menandatangani <strong>Surat Pemesanan Rumah (SPR)</strong>. Unit yang masih di tahap prospek, visit, atau hold sementara tidak dihitung sebagai Net Sales.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-1">
                <span className="font-bold text-terracotta uppercase text-[10px] tracking-wider">2. Realisasi Omzet (Tervalidasi Keuangan)</span>
                <p className="text-warmmuted leading-relaxed">
                  Akumulasi nilai transaksi bruto dari unit-unit Net Sales yang pembayarannya telah masuk ke rekening resmi perusahaan dan telah divalidasi oleh Divisi Keuangan. Bukan proyeksi atau taksiran sepihak sales.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-1">
                <span className="font-bold text-blue-800 uppercase text-[10px] tracking-wider">3. Leads Terkualifikasi (Bebas Spam)</span>
                <p className="text-warmmuted leading-relaxed">
                  Kontak masuk yang telah melewati filter penyaring anti-spam (bebas nomor fiktif, pola bot, kata kunci judi/pinjol, atau teks tidak jelas).
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-1">
                <span className="font-bold text-amber-800 uppercase text-[10px] tracking-wider">4. Booking Masuk</span>
                <p className="text-warmmuted leading-relaxed">
                  Konsumen yang telah memilih kavling unit spesifik dan mentransfer tanda jadi awal yang terverifikasi di mutasi rekening resmi perusahaan.
                </p>
              </div>
            </div>
            <div className="p-4 border-t border-warmborder bg-sandstone/20 flex justify-end">
              <button
                type="button"
                onClick={() => setIsDireksiGlossaryOpen(false)}
                className="px-4 py-2 bg-espresso text-white rounded-xl text-xs font-bold hover:bg-espresso/90 cursor-pointer"
              >
                Tutup Panduan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah SE Baru (Otoritas SM & Admin) */}
      <AddSeModal
        isOpen={isAddSeModalOpen}
        onClose={() => setIsAddSeModalOpen(false)}
        onSuccess={(nama) => {
          setToast(`Akun SE ${nama} berhasil dibuat & aktif. Password default: AndaraSE#2026`);
        }}
        projectId={activeProjectId}
      />

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-espresso text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg border border-white/10 animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
}
