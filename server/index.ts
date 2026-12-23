// ============================================================================
// DEVELOPER SALES OS - PRODUCTION API SERVER (PORT 3040)
// PostgreSQL sales_os + 9router AI Engine + WhatsApp Baileys Per-SE Isolation
// ============================================================================

import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { URL } from 'node:url';
import { sql } from './db';
import { isValidPipelineDate } from './pipeline-date';
import {
  invalidateProjectAiContextCache,
  resolveProjectAiContext,
} from './project-knowledge-resolver';
import {
  ALL_PROJECT_SCENE_ZONES,
  DEFAULT_PROJECT_ID,
  addProjectReferenceAsset,
  deleteProjectReferenceAsset,
  extractVisualDnaFromImage,
  getProjectBrandKit,
  getProjectReferenceAssetById,
  isProjectOwnedByTenant,
  listProjectReferenceAssets,
  normalizeProjectId,
  resolveProjectFilePath,
  updateProjectReferenceAssetDna,
  upsertProjectBrandKit,
  type ProjectSceneZone,
} from './project-visual-kit';
import {
  appendAuditLog,
  getAicLedgerForTenant,
  getAuditLogsForTenant,
  grantTopupLotAtomic,
  refundAicAtomic,
  reserveAicAtomic,
  settleAicAtomic,
} from './aic-ledger';
import {
  paymentGateway,
  getActivePaymentGateway,
  getMidtransPublicConfig,
  handleMidtransWebhook,
  checkMidtransTransactionStatus,
  type PaymentInvoiceType,
} from './payment-gateway';
import { generateGroundedLoveLetter } from './love-letter-generator';
import {
  buildClaimLedgerFromPoints,
  buildDynamicContentCalendar,
  buildDynamicDailyRoutes,
  buildDynamicMarketResearchReport,
  buildDynamicPlaybookByRole,
  buildProjectFactsBrief,
  enrichContentCalendarWithAi,
  enrichDailyRoutesWithAi,
  enrichMarketResearchWithAi,
  enrichPlaybookWithAi,
  extractTextFromProjectDocs,
  lookupPoisForClusters,
  mapDbUnitsToOnboardingUnits,
  parseCoordString,
  type ProjectClusterInput,
  type ProjectUnitRow,
} from './project-intelligence';
import { startDriveTokenKeepAliveScheduler } from './gdrive-client';
import { handleContentBankRoute } from './content-bank-routes';
import {
  cancelBookingByDocument,
  ensureBookingLifecycleTables,
  ensureDefaultTenantBookingConfig,
  triggerBookingDocumentIssued,
  verifyPaymentScheduleItem,
} from './booking-lifecycle';
import {
  TARGET_FIELDS,
  commitExcelMigration,
  detectTargetTypeFromSheet,
  runStructuredExcelExtractor,
  suggestColumnMapping,
  type DuplicateMode,
  type MigrationTargetType,
} from './excel-migration';
import {
  getCustomerBookingPdf,
  getCustomerConsentedBookings,
  getCustomerFromRequest,
  listCustomerLinks,
  loginCustomerByPhone,
  markCustomerReminderRead,
  syncAndGetCustomerReminders,
  updateCustomerLinkConsent,
  uploadCustomerPaymentProof,
} from './customer-portal';
import {
  addBankStaff,
  blockTenantByBank,
  consentKprBankApplication,
  getBankActorContext,
  getBankSettingsAndSummary,
  getPlatformKprOverview,
  isBankDashboardEnabled,
  listBankIncomingApplications,
  listBankStaff,
  listPublicBankDirectory,
  onboardBankApplication,
  overwriteKprApplicationByPlatformAdmin,
  reviewBankDocumentShare,
  setTenantBankFavorite,
  submitMultiBankKprApplication,
  unblockTenantByBank,
  updateBankApplicationStage,
  updateBankSettings,
  verifyBankByPlatformAdmin,
  viewBankSignedDocument,
  isBankRequestAllowed,
} from './bank-portal';

const CORE_PROJECT_AI_STAGES = [
  'surat_cinta_99',
  'riset_pasar',
  'kalender_konten',
  'playbook',
  'rute_harian',
] as const;

const activeProjectStageJobs = new Set<string>();

export async function runProjectStagesGeneration(params: {
  tenantId: string;
  projectId: string;
  actorEmail: string;
  stages?: string[];
  useAi?: boolean;
  calendarStartDay?: number;
  calendarEndDay?: number;
}) {
  const { tenantId, projectId, actorEmail } = params;
  const useAi = params.useAi !== false;
  const requestedStages =
    Array.isArray(params.stages) && params.stages.length > 0
      ? params.stages.map((s) => String(s))
      : [...CORE_PROJECT_AI_STAGES];

  const projRows = await sql`
    SELECT p.project_id, p.project_name,
           COALESCE(NULLIF(p.location_label, ''), p.city) AS city,
           p.province,
           p.project_type AS segment,
           p.cluster_coords, p.total_units, p.facilities,
           COALESCE(NULLIF(p.developer_name, ''), t.company_name) AS company_name
    FROM sales_os.projects_registry p
    LEFT JOIN sales_os.tenants t ON t.tenant_id = p.tenant_id
    WHERE p.tenant_id = ${tenantId} AND p.project_id = ${projectId}
    LIMIT 1
  `;
  if (projRows.length === 0) {
    return { ok: false as const, error: 'Proyek tidak ditemukan untuk tenant ini.' };
  }
  const proj = projRows[0];
  const rawClusterCoords =
    typeof proj.cluster_coords === 'string'
      ? (() => {
          try {
            return JSON.parse(proj.cluster_coords);
          } catch {
            return [];
          }
        })()
      : proj.cluster_coords;
  const clusters: ProjectClusterInput[] = Array.isArray(rawClusterCoords)
    ? (rawClusterCoords as ProjectClusterInput[])
    : [];
  const [unitRows, docRows, existingStageRows] = await Promise.all([
    sql`
      SELECT unit_code, unit_type, cluster AS cluster_name, lt_sqm, lb_sqm,
             price_cash AS price_cash_keras, price_kpr, status
      FROM sales_os.project_units
      WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
      ORDER BY unit_code ASC
    `.catch(() => []),
    sql`
      SELECT doc_type, filename, storage_path
      FROM sales_os.project_documents
      WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
    `.catch(() => []),
    sql`
      SELECT stage_key, version
      FROM sales_os.project_stage_outputs
      WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
        AND stage_key IN ('surat_cinta_99', 'riset_pasar', 'kalender_konten', 'playbook', 'rute_harian')
    `.catch(() => []),
  ]);

  const versionByStage = new Map<string, number>();
  for (const r of existingStageRows) {
    versionByStage.set(String(r.stage_key), Number(r.version || 0));
  }

  const [extractedText, pois] = await Promise.all([
    extractTextFromProjectDocs(docRows as Array<{ doc_type?: string; filename?: string; storage_path?: string }>),
    lookupPoisForClusters(clusters),
  ]);

  const projectName = String(proj.project_name || projectId);
  const city = String(proj.city || 'Lokasi Proyek');
  const province = String(proj.province || '');
  const segment = String(proj.segment || 'Menengah');
  const facilities = String(proj.facilities || 'Keamanan 24 Jam, One Gate System, Akses Jalan Utama');
  const developerName = String(proj.company_name || 'Pengembang Resmi');
  const facts = buildProjectFactsBrief({
    projectName,
    city,
    province,
    segment,
    facilities,
    units: unitRows as ProjectUnitRow[],
    pois,
    extractedText,
  });

  const saveStageJsonb = async (stageKey: string, payloadObj: unknown): Promise<number> => {
    const jsonText = JSON.stringify(payloadObj);
    const saved = await sql`
      INSERT INTO sales_os.project_stage_outputs (
        tenant_id, project_id, stage_key, status, version, payload, updated_by, updated_at
      ) VALUES (
        ${tenantId}, ${projectId}, ${stageKey}, 'COMPLETED', 1,
        (${jsonText}::text)::jsonb, ${actorEmail}, NOW()
      )
      ON CONFLICT (tenant_id, project_id, stage_key) DO UPDATE SET
        status = 'COMPLETED',
        version = sales_os.project_stage_outputs.version + 1,
        payload = EXCLUDED.payload,
        updated_by = EXCLUDED.updated_by,
        updated_at = NOW()
      RETURNING version
    `;
    invalidateProjectAiContextCache(tenantId, projectId);
    return Number(saved[0]?.version || (versionByStage.get(stageKey) || 0) + 1);
  };

  let suratCintaResult: { points: unknown[]; claims: Record<number, unknown>; version: number } | null = null;
  let risetPasarResult: { report: unknown; version: number } | null = null;
  let kalenderKontenResult: { calendar: unknown; version: number } | null = null;
  let playbookResult: { byRole: unknown; version: number } | null = null;
  let ruteHarianResult: { routes: unknown; version: number } | null = null;
  const stageErrors: Record<string, string> = {};

  if (requestedStages.includes('surat_cinta_99')) {
    try {
      const mappedClusters = clusters
        .map((c) => {
          const p = parseCoordString(c.koordinat);
          return p
            ? { name: String(c.namaCluster || 'Cluster Utama'), lat: String(p.lat), lng: String(p.lng) }
            : null;
        })
        .filter((x): x is { name: string; lat: string; lng: string } => Boolean(x));

      const ll = await generateGroundedLoveLetter({
        developerName,
        projectName,
        city,
        province,
        facilities,
        clusters: mappedClusters,
        verifiedUnits: mapDbUnitsToOnboardingUnits(unitRows as ProjectUnitRow[]),
        extractedText,
        nearbyPois: pois,
        skipExternalLookup: true,
        useAiEditorial: useAi,
      });
      const claims = buildClaimLedgerFromPoints(ll.points);
      const version = await saveStageJsonb('surat_cinta_99', { points: ll.points, claims });
      suratCintaResult = { points: ll.points, claims, version };
    } catch (err) {
      stageErrors.surat_cinta_99 = err instanceof Error ? err.message : String(err);
    }
  }

  if (requestedStages.includes('riset_pasar')) {
    try {
      const nextVer = (versionByStage.get('riset_pasar') || 0) + 1;
      const baseReport = buildDynamicMarketResearchReport({
        projectId,
        projectName,
        city,
        province,
        segment,
        totalUnits: Number(proj.total_units || unitRows.length || 1),
        facilities,
        clusters,
        units: unitRows as ProjectUnitRow[],
        pois,
        extractedText,
        version: nextVer,
      });
      const report = useAi ? await enrichMarketResearchWithAi(baseReport, facts) : baseReport;
      const version = await saveStageJsonb('riset_pasar', { report });
      risetPasarResult = { report, version };
    } catch (err) {
      stageErrors.riset_pasar = err instanceof Error ? err.message : String(err);
    }
  }

  if (requestedStages.includes('kalender_konten')) {
    try {
      const nextVer = (versionByStage.get('kalender_konten') || 0) + 1;
      const baseCal = buildDynamicContentCalendar({
        projectId,
        projectName,
        city,
        segment,
        units: unitRows as ProjectUnitRow[],
        pois,
        version: nextVer,
        startDay: params.calendarStartDay,
        endDay: params.calendarEndDay,
      });
      const calendar = useAi ? await enrichContentCalendarWithAi(baseCal, facts) : baseCal;
      const version = await saveStageJsonb('kalender_konten', { calendar });
      kalenderKontenResult = { calendar, version };
    } catch (err) {
      stageErrors.kalender_konten = err instanceof Error ? err.message : String(err);
    }
  }

  if (requestedStages.includes('playbook')) {
    try {
      const basePb = buildDynamicPlaybookByRole({
        projectId,
        projectName,
        city,
        segment,
        units: unitRows as ProjectUnitRow[],
        totalUnits: Number(proj.total_units || unitRows.length || 4),
      });
      const byRole = useAi ? await enrichPlaybookWithAi(basePb, facts) : basePb;
      const version = await saveStageJsonb('playbook', { byRole });
      playbookResult = { byRole, version };
    } catch (err) {
      stageErrors.playbook = err instanceof Error ? err.message : String(err);
    }
  }

  if (requestedStages.includes('rute_harian')) {
    try {
      const baseRoutes = buildDynamicDailyRoutes({
        projectId,
        projectName,
        city,
        clusters,
        pois,
      });
      const routes = useAi ? await enrichDailyRoutesWithAi(baseRoutes, facts) : baseRoutes;
      const version = await saveStageJsonb('rute_harian', { routes });
      ruteHarianResult = { routes, version };
    } catch (err) {
      stageErrors.rute_harian = err instanceof Error ? err.message : String(err);
    }
  }

  return {
    ok: true as const,
    poisCount: pois.length,
    extractedChars: extractedText.length,
    suratCinta: suratCintaResult,
    risetPasar: risetPasarResult,
    kalenderKonten: kalenderKontenResult,
    playbook: playbookResult,
    ruteHarian: ruteHarianResult,
    stageErrors,
  };
}

function scheduleAutoGenerateProjectStages(
  tenantId: string,
  projectId: string,
  actorEmail: string,
  stages?: string[]
): boolean {
  const key = `${tenantId}:${projectId}`;
  if (activeProjectStageJobs.has(key)) return false;
  activeProjectStageJobs.add(key);
  void (async () => {
    try {
      const res = await runProjectStagesGeneration({ tenantId, projectId, actorEmail, stages, useAi: true });
      console.log(
        `[auto-stages] ${projectId} selesai (ok=${res.ok}, pois=${res.ok ? res.poisCount : 0}, chars=${res.ok ? res.extractedChars : 0})`
      );
    } catch (err) {
      console.error(`[auto-stages] ${projectId} gagal:`, err instanceof Error ? err.message : err);
    } finally {
      activeProjectStageJobs.delete(key);
    }
  })();
  return true;
}
import { fetchNearbyPoisFromOsm, haversineDistanceKm } from './poi-lookup';
import {
  checkCreatorOriginality,
  generateLiveCopilotCue,
} from './creator-advanced-engine';
import {
  activateOnboardingWithDummyPayment,
  checkTenantProjectQuota,
  checkTenantUserQuota,
  createOnboardingCheckout,
  finalizeOnboardingAfterPayment,
  generateUniqueSlug,
  generateUniqueTenantId,
  getIsolatedStorageDir,
  CrossTenantViolationError,
  PLAN_CATALOG_CONFIG,
  PLAN_QUOTA_LIMITS,
  SEAT_ADDON_MAX_EXTRA,
  SEAT_ADDON_PRICE_PER_3M,
  calculateProratedSeatPricePerSeat,
  clampExtraSeatsForPlan,
  resolveEffectiveTenantPlan,
  resolveStrictTenantId,
  resolveTenantByProjectSlug,
  runOnboardingExtraction,
  type OnboardingPlanCode,
} from './tenant-guard';
import {
  PROJECT_DOC_MAX_BYTES,
  isAllowedProjectDocFilename,
  normalizeClusterCoords,
  normalizeProjectDocType,
  projectDocStorageFileName,
  resolveProjectDocMime,
  sanitizeUploadFilename,
} from './project-assets';
import {
  canWriteProjectStage,
  normalizeProjectStageKey,
  normalizeProjectStagePayload,
  normalizeProjectStageStatus,
} from './project-stages';
import {
  createDisputeAndHoldCommission,
  createWorkspaceItem,
  deleteWorkspaceItem,
  listWorkspaceItems,
  pickNextRoundRobinSe,
  propagateTruthChangeToWorkspaceAssets,
  registerEventRsvpToLead,
  spawnLegalMilestoneOnAkad,
  updateWorkspaceItem,
} from './workspace-couplings';
import {
  answerFaqGrounded,
  approveServerRequest,
  createApprovalRequest,
  enqueueDurableOutbox,
  propagateStaleAssets,
} from './security-ops';
import {
  calculatePlanProrationAndInvoice,
  createAppointmentAtomic,
  dispatchRegisteredAgent,
  processOfflineSyncBatch,
} from './runtime-governance';
import {
  buildComparisonExportPack,
  createClaimLedgerEntry,
  createCobrokeDeal,
  deleteWithLegalHoldGuard,
  searchScopedKnowledgeIndex,
  upsertProjectPoiRisk,
} from './r2-domain-services';
import {
  normalizeAndQuarantineListings,
  validateAndBuildStp,
  validateAndBuildSwotAction,
} from '../src/lib/market-research/m02-strategy-engine';
import {
  buildContentAttributionReport,
  evaluateAssetRights,
  matchPersonaToUnits,
  processPublishQueueJob,
  validateAndBuildPitchKit,
  validateVideoTemplate,
} from '../src/lib/content/r2-content-saleskit-engine';
import {
  assignLeadRoundRobinSla,
  buildAcquisitionPlan,
  deduplicateAndMergeContacts,
  evaluateBantFit,
  evaluateRoleplayCertification,
  summarizeFieldCheckins,
  validateBookingHoldConfirmation,
} from '../src/lib/crm/r2-crm-field-engine';
import {
  auditConversationQuality,
  buildRetargetingSuppressionList,
  evaluateBidPacingOptimizer,
  launchOfficialCampaign,
  validateSearchDemandCluster,
} from '../src/lib/ads/r3-ads-coaching-engine';
import {
  buildCroExperiment,
  evaluateCreativeBrandQa,
  evaluateDiscountMarginProposal,
  processAppointmentReminder,
  scheduleVirtualTour,
  validateLocalSeoWorkflow,
  validateVoiceoverLocalization,
} from '../src/lib/operations/r3-wave4-creative-ops-engine';
import {
  buildLifecycleReactivationCohort,
  deployMultiProjectWebBatch,
  runBulkCreativeBatch,
  simulatePortfolioBudgetAllocation,
  validateOptInAiVoiceQualifier,
} from '../src/lib/operations/r4-wave5-automation-engine';
import {
  executeFinal15Feature,
  FINAL_15_META,
  type Final15FeatureId,
} from '../src/lib/operations/final-15-features-engine';
import { getR1ConnectorsHealth } from './r1-connectors';
import { getExtendedConnectorsHealth } from './r2-r4-connectors';
import { createServiceWorkOrder } from '../src/lib/operations/mob-ops-services-engine';
import { STANDARD_AIC_RATES } from '../src/lib/aic/meter-engine';
import {
  calculateKantongAAmount,
  calculatePph21Estimate,
  type ContentSubmissionType,
} from '../src/lib/creator/creator-desk-store';
import {
  authenticateRequest,
  BASIC_ORG_ROLES,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  changeUserPassword,
  createTenantUser,
  deleteTenantUser,
  disableUserTotp,
  distributePoolHMinusOneLeads,
  enableUserTotp,
  ensureAuthTablesAndSeeds,
  getOrCreateTeamCode,
  getUserProfile,
  hashPassword,
  linkSmSeByCode,
  listArchivedTenantUsers,
  listTenantUsers,
  registerUserAccount,
  registerPartnerAccount,
  revokeSession,
  setupUserTotp,
  startLogin,
  unlinkOrReassignSeFromSm,
  updateTenantUser,
  updateTenantUserStatus,
  updateUserProfile,
  verifyMfaAndCreateSession,
} from './auth';
import {
  ensurePermissionTables,
  getEffectivePermissionsForUser,
  getScopePermissionMatrix,
  PLATFORM_FEATURES,
  saveScopePermissions,
} from './permissions';
import { isExternalPartnerRole, isPartnerRequestAllowed } from './partner-access';
import {
  getKsoProjectLegalMilestones,
  getKsoProjectSettlements,
  getKsoProjectSiteplan,
  getKsoProjectSummary,
  isLandownerRequestAllowed,
  isLandownerRole,
  listKsoAgreements,
  recordKsoSettlement,
  revertKsoSettlement,
  upsertKsoUnitAllocation,
  syncPipelineLeadToUnitStatus,
  upsertKsoAgreement,
  upsertKsoLegalMilestone,
} from './kso';
import {
  createUnitQuote,
  ensureUnitInventoryTablesAndSeeds,
  listUnits,
  transitionUnitStatus,
  type PaymentScheme,
  type UnitStatus,
} from './units-quotes';
import {
  ensureTruthTables,
  getCentralAiKnowledge,
  ingestSourceDocument,
  rebuildCentralKnowledgeFromDocs,
  saveCentralAiKnowledge,
} from './truth-engine';
import {
  ensureNurtureTablesAndSeeds,
  createSurveyConfirmJob,
  executeNurtureJobSend,
  getNurtureJobsForLead,
  getRecentLeadTurnsForNurture,
  listCadenceTemplates,
  regenerateAllNurtureDraftsForLead,
  regenerateNurtureJobDraft,
  rescheduleAnchorForLead,
  scheduleNurtureForLead,
  startNurtureScheduler,
  updateCadenceTemplate,
  updateNurtureJob,
  type NurtureTone,
} from './wa-nurture';
import { analyzeLeadWithAi, summarizeCallReportWithAi } from './ai-engine';
import { getTurns, getTurnsForLeads } from './wa-conversation';
import { isOptOutMessage } from './wa-consent';
import {
  MEDIA_OUTPUT_DIR,
  generateUniqueDaySlotsWithAi,
  generateWeekSlotsForSe,
  enqueueSlotMediaViaHermes,
  getHermesHealth,
  getWibClock,
  formatWibDateForDay,
  SE_EMAILS,
  getManualLock,
  getQueuePositionInfo,
  isSlotDueNowWib,
  startContentMediaScheduler,
} from './content-media-worker';
import {
  ACCOUNTS_PER_KEY_LIMIT,
  ZERNIO_PLATFORMS,
  fetchZernioAccountsForProfile,
  fetchZernioPostUrl,
  getOrCreateZernioProfile,
  getZernioConnectUrl,
  getZernioKeys,
  mapCalendarPlatformToZernio,
  publishSlotViaZernio,
  type ZernioPlatform,
} from './zernio-client';
import {
  buildContentAnalyticsPayload,
  type FieldLogPostLink,
  type SlotMetadataBinding,
  type SocialAccountBinding,
} from './content-analytics-engine';
import {
  startBaileysForSe,
  disconnectBaileysForSe,
  getWaStatusForSe,
  processInboundWaMessageForSe,
  recordOutboundWaReplyForSe,
  sendOutboundWaMessageForSe,
  normalizePhoneWa,
  resumeActiveWaSessionsOnStartup,
  isLeadCurrentlyAnalyzing,
} from './wa-baileys';
import {
  evaluatePlaybookBant,
  PLAYBOOK_UNIT_CATALOG,
  type PersonaCode,
  type PipelineStageCode,
} from '../src/lib/kb/playbook-v1-2-knowledge';
import { USERS_BY_ROLE, type RoleKey } from '../src/data';
import { screenLeadQuality } from '../src/lib/leads/dev26-screening';

const PORT = Number(process.env.API_PORT || 3040);

async function recordAuditLog(params: {
  tenantId?: string;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'CLAIM' | 'REASSIGN';
  targetEntity: 'LEAD' | 'BANK_ACCOUNT' | 'UNIT' | 'ATTENDANCE' | 'SYSTEM' | 'COMPLAINT' | 'AFTER_SALES_ELIGIBILITY';
  targetId: string;
  summary: string;
  details?: Record<string, any>;
}): Promise<void> {
  try {
    const tenantId = params.tenantId || 'andara_rejo_makmur';
    await sql`
      INSERT INTO sales_os.activity_audit_logs (
        tenant_id, actor_email, actor_name, actor_role, action, target_entity, target_id, summary, details
      ) VALUES (
        ${tenantId},
        ${params.actorEmail},
        ${params.actorName},
        ${params.actorRole},
        ${params.action},
        ${params.targetEntity},
        ${params.targetId},
        ${params.summary},
        ${sql.json((params.details || {}) as any)}
      )
    `;
  } catch (err) {
    console.warn('[AuditLog] Gagal merekam aktivitas:', err);
  }
}

async function getVerifiedCompanyBankAccounts(tenantId: string = 'andara_rejo_makmur'): Promise<Array<{ bankName: string; accountNumber: string; accountHolder: string }>> {
  try {
    const rows = await sql`
      SELECT bank_name, account_number, account_holder
      FROM sales_os.company_bank_accounts
      WHERE is_active = true AND tenant_id = ${tenantId}
      ORDER BY is_primary DESC, created_at ASC
    `;
    if (rows.length > 0) {
      return rows.map((r: any) => ({
        bankName: String(r.bank_name),
        accountNumber: String(r.account_number),
        accountHolder: String(r.account_holder),
      }));
    }
  } catch (err) {
    console.warn('[getVerifiedCompanyBankAccounts] gagal memuat rekening tenant:', err);
  }
  return [];
}

// ============================================================================
// KEPATUHAN UU PDP NO. 27/2022 & WA PRIVACY SUPPRESSION (Temuan T3 / F92)
// ============================================================================
function isOptOutKeyword(text: string): boolean {
  return isOptOutMessage(text);
}

function cleanPhoneWa(phone: string): string {
  let cleaned = String(phone || '').replace(/\D/g, '');
  if (cleaned.startsWith('0')) cleaned = '62' + cleaned.slice(1);
  return cleaned;
}

async function isPhoneSuppressed(phone: string, tenantId: string): Promise<boolean> {
  const cleaned = cleanPhoneWa(phone);
  if (!cleaned) return false;
  try {
    const rows = await sql`
      SELECT id FROM sales_os.wa_suppression_list
      WHERE tenant_id = ${tenantId}
        AND (phone_number = ${cleaned} OR phone_number = ${phone})
      LIMIT 1
    `;
    return rows.length > 0;
  } catch {
    return false;
  }
}

async function addPhoneToSuppression(params: {
  tenantId: string;
  phoneNumber: string;
  leadId?: string;
  leadName?: string;
  reason?: string;
  notes?: string;
}): Promise<void> {
  const cleaned = cleanPhoneWa(params.phoneNumber);
  if (!cleaned) return;
  try {
    await sql`
      INSERT INTO sales_os.wa_suppression_list (
        tenant_id, phone_number, lead_id, lead_name, reason, notes, opted_out_at
      ) VALUES (
        ${params.tenantId}, ${cleaned}, ${params.leadId || null}, ${params.leadName || null},
        ${params.reason || 'USER_OPT_OUT'}, ${params.notes || 'Dicatat otomatis oleh sistem'}, NOW()
      )
      ON CONFLICT (tenant_id, phone_number) DO UPDATE SET
        reason = EXCLUDED.reason,
        notes = EXCLUDED.notes,
        opted_out_at = NOW()
    `;
  } catch (err) {
    console.warn('[Suppression] Gagal menambahkan nomor ke daftar:', err);
  }
}

async function removePhoneFromSuppression(phoneNumber: string, tenantId: string): Promise<void> {
  const cleaned = cleanPhoneWa(phoneNumber);
  try {
    await sql`
      DELETE FROM sales_os.wa_suppression_list
      WHERE tenant_id = ${tenantId}
        AND (phone_number = ${cleaned} OR phone_number = ${phoneNumber})
    `;
  } catch (err) {
    console.warn('[Suppression] Gagal menghapus nomor:', err);
  }
}

// ============================================================================
// MESIN FINOPS AIC METERING & BUDGET CAPPING (Temuan T7 / F93 / Bab 11)
// ============================================================================
async function getTenantAicWallet(tenantId: string = 'andara_rejo_makmur'): Promise<{
  tenantId: string;
  planCode: string;
  totalAicGranted: number;
  balanceAic: number;
  reservedAic: number;
  validUntil: string;
  isThrottled: boolean;
}> {
  try {
    const rows = await sql`
      SELECT * FROM sales_os.tenant_aic_wallets
      WHERE tenant_id = ${tenantId}
      LIMIT 1
    `;
    if (rows.length > 0) {
      const r = rows[0] as any;
      return {
        tenantId: String(r.tenant_id),
        planCode: String(r.plan_code),
        totalAicGranted: Number(r.total_aic_granted),
        balanceAic: Number(r.balance_aic),
        reservedAic: Number(r.reserved_aic || 0),
        validUntil: new Date(r.valid_until).toISOString(),
        isThrottled: Boolean(r.is_throttled || r.balance_aic <= 0),
      };
    }
  } catch (err) {
    console.warn('[AIC] Gagal membaca wallet tenant:', err);
  }
  return {
    tenantId,
    planCode: 'platinum',
    totalAicGranted: 5000,
    balanceAic: 5000,
    reservedAic: 0,
    validUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
    isThrottled: false,
  };
}

async function deductAicFromWallet(params: {
  tenantId?: string;
  featureId: string;
  featureName: string;
  amountAic: number;
  tokensUsed?: number;
  referenceId?: string;
}): Promise<{ balanceAfter: number; isThrottled: boolean }> {
  const tenantId = params.tenantId || 'andara_rejo_makmur';
  const wallet = await getTenantAicWallet(tenantId);

  if (wallet.isThrottled || wallet.balanceAic < params.amountAic) {
    throw new Error(
      `INSUFFICIENT_AIC: Saldo AI Credit (${wallet.balanceAic} AIC) tidak mencukupi untuk fitur ${params.featureId} (butuh ${params.amountAic} AIC). Silakan top-up paket.`
    );
  }

  const balanceAfter = Math.max(0, wallet.balanceAic - params.amountAic);
  const isThrottled = balanceAfter <= 0;

  try {
    await sql`
      UPDATE sales_os.tenant_aic_wallets
      SET balance_aic = ${balanceAfter},
          is_throttled = ${isThrottled},
          updated_at = NOW()
      WHERE tenant_id = ${tenantId}
    `;

    await sql`
      INSERT INTO sales_os.aic_transactions (
        tenant_id, feature_id, feature_name, amount_aic, tokens_used, balance_after, action_type, reference_id
      ) VALUES (
        ${tenantId}, ${params.featureId}, ${params.featureName}, ${params.amountAic},
        ${params.tokensUsed || 0}, ${balanceAfter}, 'DEDUCT', ${params.referenceId || null}
      )
    `;
  } catch (err) {
    console.warn('[AIC] Gagal mencatat mutasi AIC:', err);
  }

  return { balanceAfter, isThrottled };
}

async function topUpTenantAic(params: {
  tenantId?: string;
  amountAic: number;
  adminEmail: string;
  notes?: string;
}): Promise<number> {
  const tenantId = params.tenantId || 'andara_rejo_makmur';
  const wallet = await getTenantAicWallet(tenantId);
  const newBalance = wallet.balanceAic + params.amountAic;
  const newTotal = wallet.totalAicGranted + params.amountAic;

  await sql`
    UPDATE sales_os.tenant_aic_wallets
    SET balance_aic = ${newBalance},
        total_aic_granted = ${newTotal},
        is_throttled = false,
        updated_at = NOW()
    WHERE tenant_id = ${tenantId}
  `;

  await sql`
    INSERT INTO sales_os.aic_transactions (
      tenant_id, feature_id, feature_name, amount_aic, balance_after, action_type, reference_id
    ) VALUES (
      ${tenantId}, 'TOPUP', ${'Top-Up AI Credit (' + (params.notes || 'Admin') + ')'},
      ${params.amountAic}, ${newBalance}, 'TOPUP', ${params.adminEmail}
    )
  `;

  return newBalance;
}

async function readJsonBody(req: http.IncomingMessage, maxBytes = 25 * 1024 * 1024): Promise<Record<string, any>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      req.destroy();
      throw Object.assign(new Error('Ukuran payload melebihi batas maksimum.'), { statusCode: 413 });
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw Object.assign(new Error('Payload JSON harus berupa objek.'), { statusCode: 400 });
    }
    return parsed as Record<string, any>;
  } catch (err: any) {
    if (err?.statusCode === 400) throw err;
    throw Object.assign(new Error('Format JSON tidak valid.'), { statusCode: 400 });
  }
}

const ALLOWED_CORS_ORIGINS = new Set([
  ...(process.env.NODE_ENV !== 'production'
    ? [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:3040',
        'http://127.0.0.1:3040',
      ]
    : []),
  'https://developerproperti.giivepro.com',
  'https://demo.giivepro.com',
  'https://sedemo.giivepro.com',
]);

const loginFailureTracker = new Map<string, { count: number; resetAt: number }>();

function sendJson(
  res: http.ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders: Record<string, string | string[]> = {}
): void {
  const body = JSON.stringify(payload);
  const existingOrigin = res.getHeader('access-control-allow-origin');
  const fallbackOrigin =
    process.env.NODE_ENV === 'production'
      ? String(process.env.PUBLIC_APP_URL || 'https://developerproperti.giivepro.com').replace(/\/+$/, '')
      : 'http://localhost:5173';
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    ...(existingOrigin ? {} : { 'access-control-allow-origin': fallbackOrigin }),
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'access-control-allow-headers': 'Content-Type, Authorization, X-User-Email, X-User-Role',
    ...extraHeaders,
  });
  res.end(body);
}

function toWibDateStr(d: Date | string = new Date()): string {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(dateObj.getTime())) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(dateObj);
}

/**
 * Menghitung 100% indikator Dashboard SE, Scorecard Bulanan (§6.4), & 13 Item Laporan Harian (§13.1)
 * secara real & otomatis dari database PostgreSQL sales_os.
 */
async function buildRealSeDashboardData(seEmail: string, seName: string) {
  const leads = await sql`
    SELECT * FROM sales_os.pipeline_leads
    WHERE owner_se_email = ${seEmail}
    ORDER BY created_at DESC
  `;

  const waStatus = await getWaStatusForSe(seEmail, seName);

  const todayStr = toWibDateStr(new Date());
  const weekAgoDate = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  const weekStartStr = toWibDateStr(weekAgoDate);
  const monthPrefix = todayStr.slice(0, 7);

  const dailyRows = await sql`
    SELECT * FROM sales_os.se_daily_notes
    WHERE se_email = ${seEmail} AND report_date = ${todayStr}::date
    LIMIT 1
  `;
  const recentDailyRows = await sql`
    SELECT * FROM sales_os.se_daily_notes
    WHERE se_email = ${seEmail} AND report_date >= (${todayStr}::date - INTERVAL '30 days')
    ORDER BY report_date DESC
  `;

  const daily = dailyRows[0] || recentDailyRows[0] || {
    dial_count: 0,
    connected_call_count: 0,
    canvassing_contacts: 0,
    canvassing_brochures: 0,
    canvassing_leads: 0,
    posted_reels: 0,
    posted_wa_status: 0,
    posted_stories: 0,
    hambatan_bantuan: '',
    item_notes: {},
  };

  const validLeads = leads.filter((l) => l.validity_status === 'VALID');
  const activeValidLeads = validLeads.filter((l) => String(l.stage) !== 'CLOSED_LOST');
  const needsCompletionLeads = leads.filter((l) => l.validity_status === 'PERLU_DILENGKAPI');

  const getLeadWibDate = (l: any) => toWibDateStr(String(l.created_at));
  const getLeadUpdatedWibDate = (l: any) => toWibDateStr(String(l.updated_at || l.created_at));

  const leadsTodayValid = validLeads.filter(
    (l) => getLeadWibDate(l) === todayStr || getLeadUpdatedWibDate(l) === todayStr
  );
  const leadsCreatedTodayValid = validLeads.filter((l) => getLeadWibDate(l) === todayStr);
  const leadsWeekValid = validLeads.filter((l) => getLeadWibDate(l) >= weekStartStr);
  const leadsMonthValid = validLeads.filter((l) => getLeadWibDate(l).startsWith(monthPrefix));

  const isQualifiedLead = (l: any) =>
    Number(l.bant_total) >= 7 ||
    ['QUALIFIED', 'APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(
      String(l.stage)
    );

  const qualifiedProspects = validLeads.filter(isQualifiedLead);
  const qualifiedToday = leadsTodayValid.filter(isQualifiedLead);
  const qualifiedWeek = leadsWeekValid.filter(isQualifiedLead);
  const qualifiedMonth = leadsMonthValid.filter(isQualifiedLead);

  const appointments = validLeads.filter(
    (l) =>
      Boolean(l.appointment_at) ||
      ['APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(
        String(l.stage)
      )
  );

  const visits = validLeads.filter(
    (l) =>
      Boolean(l.visited_at) ||
      ['VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(l.stage))
  );

  const writtenOffers = validLeads.filter(
    (l) =>
      Boolean(l.written_offer_sent) ||
      ['HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(l.stage))
  );

  const hotProspects = validLeads.filter(
    (l) =>
      String(l.grade) === 'A' ||
      ['HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(l.stage))
  );

  const warmProspects = validLeads.filter(
    (l) =>
      !hotProspects.some((h) => h.id === l.id) &&
      (String(l.grade) === 'B' || Number(l.bant_total) >= 7)
  );

  const bookings = validLeads.filter(
    (l) =>
      Boolean(l.booking_fee_paid) ||
      ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(l.stage))
  );

  const netSales = validLeads.filter(
    (l) => Boolean(l.dp_or_sp3k_verified) || String(l.stage) === 'PPJB_AKAD'
  );

  const netSalesRevenueIdr = netSales.reduce(
    (sum, l) => sum + Number(l.unit_price_idr || 650000000),
    0
  );

  const activePipelineValueIdr = activeValidLeads.reduce(
    (sum, l) => sum + Number(l.unit_price_idr || 650000000),
    0
  );

  const referrals = validLeads.filter((l) =>
    String(l.source || '').toLowerCase().includes('referral')
  );

  const dayNamesId = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const todayDayName = dayNamesId[wibNow.getUTCDay()] || 'Senin';

  const [todayFieldRows, todayRouteRows, todaySlotRows, todayManualRows] = await Promise.all([
    sql`
      SELECT log_type, created_at
      FROM sales_os.se_field_logs
      WHERE se_email = ${seEmail}
        AND (created_at AT TIME ZONE 'Asia/Jakarta')::date = ${todayStr}::date
      ORDER BY created_at DESC
    `.catch(() => [] as any[]),
    sql`
      SELECT waypoints
      FROM sales_os.se_custom_routes
      WHERE se_email = ${seEmail} AND day_name = ${todayDayName}
      LIMIT 1
    `.catch(() => [] as any[]),
    sql`
      SELECT status, day_number, media_status, platform, format
      FROM sales_os.se_content_slots
      WHERE se_email = ${seEmail}
        AND (report_date = ${todayStr}::date OR day_number = ${getWibClock().dayOfMonth})
    `.catch(() => [] as any[]),
    sql`
      SELECT category, activity_note
      FROM sales_os.daily_manual_activities
      WHERE LOWER(user_email) = LOWER(${seEmail})
        AND activity_date = ${todayStr}::date
    `.catch(() => [] as any[]),
  ]);

  const checkInRow = todayFieldRows.find((r: any) => r.log_type === 'CHECK_IN');
  const checkOutRow = todayFieldRows.find((r: any) => r.log_type === 'CHECK_OUT');
  const routeWps: any[] = Array.isArray(todayRouteRows[0]?.waypoints) ? todayRouteRows[0].waypoints : [];
  const routeVisitedCount = routeWps.filter((w) => Boolean(w?.visited)).length;
  const uploadedSlotRows = todaySlotRows.filter((s: any) => s.status === 'SUDAH_POSTING');
  const slotsUploadedToday = uploadedSlotRows.length;
  const slotsReadyToPostToday = todaySlotRows.filter(
    (s: any) => s.media_status === 'READY' && s.status !== 'SUDAH_POSTING'
  ).length;

  const canvassingPipelineLeads = validLeads.filter((l) =>
    /canvassing|kanvasing|ott/i.test(String(l.source || ''))
  );
  const autoCanvassingContacts =
    routeVisitedCount +
    todayFieldRows.filter((r: any) => /canvass|visit|field/i.test(String(r.log_type || ''))).length +
    todayManualRows.filter((a: any) => /canvass|kanvasing/i.test(String(a.category || ''))).length;
  const autoCanvassingBrochures = todayManualRows.filter((a: any) =>
    /brosur|brochure/i.test(String(a.category || ''))
  ).length;
  const autoCanvassingLeads = canvassingPipelineLeads.length;

  const totalCanvassingContacts = autoCanvassingContacts + Number(daily.canvassing_contacts || 0);
  const totalCanvassingBrochures = autoCanvassingBrochures + Number(daily.canvassing_brochures || 0);
  const totalCanvassingLeads = autoCanvassingLeads + Number(daily.canvassing_leads || 0);

  let autoReels = 0;
  let autoWaStatus = 0;
  let autoStories = 0;
  for (const s of uploadedSlotRows) {
    const pf = `${String(s.platform || '')} ${String(s.format || '')}`.toLowerCase();
    if (/reel|tiktok|youtube|shorts|video/.test(pf)) autoReels += 1;
    else if (/wa|whatsapp|status/.test(pf)) autoWaStatus += 1;
    else autoStories += 1;
  }
  for (const a of todayManualRows) {
    const cat = `${String(a.category || '')} ${String(a.activity_note || '')}`.toLowerCase();
    if (/reel|tiktok|shorts/.test(cat)) autoReels += 1;
    else if (/wa status|whatsapp status/.test(cat)) autoWaStatus += 1;
    else if (/post|konten|story|ig/.test(cat)) autoStories += 1;
  }

  const totalPostedReels = autoReels + Number(daily.posted_reels || 0);
  const totalPostedWaStatus = autoWaStatus + Number(daily.posted_wa_status || 0);
  const totalPostedStories = autoStories + Number(daily.posted_stories || 0);
  const totalPostingToday = totalPostedReels + totalPostedWaStatus + totalPostedStories;

  const pipelineWaOutboundCount = leads.filter(
    (l) => Boolean(l.last_sales_message) || Number(l.interaction_count || 0) > 1
  ).length;
  const pipelineWaInboundCount = leads.filter(
    (l) => String(l.lead_origin) === 'WA_BAILEYS' || Boolean(l.last_customer_message)
  ).length;

  const effectiveWaInbound = Math.max(
    waStatus.metrics.totalInboundMessages,
    pipelineWaInboundCount
  );
  const effectiveWaOutbound = Math.max(
    waStatus.metrics.totalOutboundMessages,
    pipelineWaOutboundCount
  );
  const totalWaChats = Math.max(
    effectiveWaInbound + effectiveWaOutbound,
    validLeads.length
  );

  // Scorecard Bulanan Resmi 7 Komponen (Playbook §6.4 Hal. 17)
  const capPct = (val: number, target: number, maxPct = 150) =>
    target > 0 ? Math.min(maxPct, Math.round((val / target) * 100)) : 0;

  const bookingPct = capPct(bookings.length, 2, 150);
  const bookingPoints = Number(((bookingPct / 100) * 35).toFixed(1));

  const netSalesPct = capPct(netSales.length, 1, 150);
  const netSalesPoints = Number(((netSalesPct / 100) * 20).toFixed(1));

  const visitPct = capPct(visits.length, 15, 150);
  const visitPoints = Number(((visitPct / 100) * 15).toFixed(1));

  const prospectPct = capPct(qualifiedProspects.length, 50, 150);
  const prospectPoints = Number(((prospectPct / 100) * 10).toFixed(1));

  // Kepatuhan aktivitas harian (rata-rata progres 5 aktivitas inti)
  const actCompliancePct = Math.min(
    100,
    Math.round(
      (Math.min(1, validLeads.length / 8) * 25 +
        Math.min(1, totalWaChats / 10) * 25 +
        Math.min(1, Number(daily.dial_count || 0) / 30) * 20 +
        Math.min(1, totalCanvassingContacts / 30) * 15 +
        Math.min(1, totalPostingToday / 9) * 15)
    )
  );
  const actPoints = Number(((actCompliancePct / 100) * 10).toFixed(1));

  const crmQualityPct =
    leads.length > 0
      ? Math.round(
          ((validLeads.length / leads.length) * 0.5 +
            (waStatus.metrics.slaCompliancePercent / 100) * 0.5) *
            100
        )
      : 100;
  const crmPoints = Number(((crmQualityPct / 100) * 5).toFixed(1));

  const referralPct = capPct(referrals.length, 12, 100);
  const referralPoints = Number(((referralPct / 100) * 5).toFixed(1));

  const totalScorecardPoints = Number(
    (
      bookingPoints +
      netSalesPoints +
      visitPoints +
      prospectPoints +
      actPoints +
      crmPoints +
      referralPoints
    ).toFixed(1)
  );

  const scorecardCategory =
    totalScorecardPoints >= 120
      ? 'Bintang (≥ 120 · Bonus Prestasi & Prioritas Lead Premium)'
      : totalScorecardPoints >= 100
      ? 'Tercapai (100–119 · Insentif Penuh)'
      : totalScorecardPoints >= 80
      ? 'Mendekati (80–99 · Coaching Mingguan)'
      : totalScorecardPoints >= 60
      ? 'Di Bawah Target (60–79 · Pendampingan SM)'
      : 'Tahap Awal / Perlu Akselerasi (< 60 Poin)';

  const scorecardRows = [
    {
      komponen: 'Booking (Closing Awal Rp5 Juta)',
      bobot: '35%',
      target: '2 unit',
      capaian: `${bookings.length} unit (${bookingPct}%)`,
      poin: bookingPoints.toFixed(1),
      note: 'Maks. 150% · Sumber: Pipeline tahap Booking',
    },
    {
      komponen: 'Net Sales (DP Lunas / SP3K Akad)',
      bobot: '20%',
      target: '1 unit',
      capaian: `${netSales.length} unit (${netSalesPct}%)`,
      poin: netSalesPoints.toFixed(1),
      note: 'Sumber: Pipeline tahap PPJB/Akad',
    },
    {
      komponen: 'Kunjungan Lokasi / Video-Call Tour',
      bobot: '15%',
      target: '15 kunjungan',
      capaian: `${visits.length} (${visitPct}%)`,
      poin: visitPoints.toFixed(1),
      note: 'Sumber: Pipeline tahap Visited',
    },
    {
      komponen: 'Prospek Terkualifikasi (BANT ≥ 7/12)',
      bobot: '10%',
      target: '50 prospek',
      capaian: `${qualifiedProspects.length} (${prospectPct}%)`,
      poin: prospectPoints.toFixed(1),
      note:
        qualifiedProspects.length > 0
          ? `Tercatat: ${qualifiedProspects.map((q) => `${q.full_name} (BANT ${q.bant_total})`).slice(0, 2).join(', ')}`
          : 'Sumber: Lead Valid dengan BANT ≥ 7',
    },
    {
      komponen: 'Kepatuhan Aktivitas (Call, Chat, Canvassing, Posting)',
      bobot: '10%',
      target: '≥ 90% patuh',
      capaian: `${actCompliancePct}% indeks`,
      poin: actPoints.toFixed(1),
      note: 'Dihitung otomatis dari aktivitas harian SE',
    },
    {
      komponen: 'Kualitas CRM & Waktu Respons WA ≤ 5 Menit',
      bobot: '5%',
      target: '100% & ≤ 5 mnt',
      capaian: `${crmQualityPct}% (SLA ${waStatus.metrics.slaCompliancePercent}%)`,
      poin: crmPoints.toFixed(1),
      note:
        waStatus.metrics.avgResponseSeconds !== null
          ? `Rata-rata balas WA: ${waStatus.metrics.avgResponseSeconds} dtk`
          : `${validLeads.length}/${leads.length || 1} lead lengkap & tervalidasi AI`,
    },
    {
      komponen: 'Referral Diperoleh & Kepuasan Pelanggan',
      bobot: '5%',
      target: '12 nama',
      capaian: `${referrals.length} nama (${referralPct}%)`,
      poin: referralPoints.toFixed(1),
      note: 'Sumber: Lead dengan kanal Referral',
    },
  ];

  const itemNotes = (daily.item_notes || {}) as Record<string, string>;
  const latestValidLeadSummary =
    validLeads.length > 0
      ? validLeads
          .slice(0, 2)
          .map((l) => `${l.full_name} (${l.source}${l.content_code ? ' · ' + l.content_code : ''})`)
          .join(', ')
      : 'Belum ada lead di pipeline';

  // 13 Item Laporan Harian SE Resmi (Playbook §13.1 Hal. 30) - Otomatis Terisi dari Pipeline & Aktivitas
  const dailyReportItems = [
    {
      id: 1,
      cat: 'prospek',
      item: '1. Lead baru valid (sumber + kode konten)',
      target: '8 lead',
      targetNum: 8,
      realisasi:
        leadsTodayValid.length > 0
          ? `${leadsTodayValid.length} lead`
          : `${validLeads.length} di pipeline (${leadsCreatedTodayValid.length} baru hari ini)`,
      catatan:
        itemNotes['1'] ||
        (needsCompletionLeads.length > 0
          ? `${validLeads.length} valid (${latestValidLeadSummary}), ${needsCompletionLeads.length} perlu dilengkapi`
          : `Tercatat: ${latestValidLeadSummary}`),
    },
    {
      id: 2,
      cat: 'outreach',
      item: '2. Dial / percakapan telepon tersambung',
      target: '30 / 12',
      targetNum: 30,
      realisasi: `${Number(daily.dial_count || 0)} / ${Number(daily.connected_call_count || 0)}`,
      catatan: itemNotes['2'] || 'Klik tombol + untuk mencatat panggilan telepon hari ini',
    },
    {
      id: 3,
      cat: 'outreach',
      item: '3. Chat WA personal / follow-up (Baileys)',
      target: '50 / 20',
      targetNum: 50,
      realisasi: `${totalWaChats} / ${effectiveWaOutbound}`,
      catatan:
        itemNotes['3'] ||
        `Lead aktif: ${validLeads.length} · Masuk: ${effectiveWaInbound} · Follow-Up: ${effectiveWaOutbound} · SLA ≤5m: ${waStatus.metrics.slaCompliancePercent}%`,
    },
    {
      id: 4,
      cat: 'outreach',
      item: '4. Canvassing: kontak / brosur / lead berizin',
      target: '30 / 50 / 5',
      targetNum: 30,
      realisasi: `${totalCanvassingContacts} / ${totalCanvassingBrochures} / ${totalCanvassingLeads}`,
      catatan:
        itemNotes['4'] ||
        `Auto DB: ${autoCanvassingContacts} rute/kunjungan, ${autoCanvassingLeads} lead · Manual: ${Number(daily.canvassing_contacts || 0)}/${Number(daily.canvassing_brochures || 0)}/${Number(daily.canvassing_leads || 0)}`,
    },
    {
      id: 5,
      cat: 'outreach',
      item: '5. Posting pribadi: Reel / WA Status / Story',
      target: '1 / 5 / 3',
      targetNum: 9,
      realisasi: `${totalPostedReels} / ${totalPostedWaStatus} / ${totalPostedStories}`,
      catatan:
        itemNotes['5'] ||
        `Total ${totalPostingToday}/9 konten · Auto DB: ${autoReels + autoWaStatus + autoStories} · Manual: ${Number(daily.posted_reels || 0) + Number(daily.posted_wa_status || 0) + Number(daily.posted_stories || 0)}`,
    },
    {
      id: 6,
      cat: 'prospek',
      item: '6. Prospek baru terkualifikasi (BANT ≥ 7/12)',
      target: '2 prospek',
      targetNum: 2,
      realisasi: String(qualifiedProspects.length),
      catatan:
        itemNotes['6'] ||
        (qualifiedProspects.length > 0
          ? qualifiedProspects
              .slice(0, 2)
              .map((q) => `${q.full_name} (BANT ${q.bant_total}/12 · Grade ${q.grade})`)
              .join(', ')
          : 'Belum ada prospek BANT ≥ 7 di Pipeline'),
    },
    {
      id: 7,
      cat: 'prospek',
      item: '7. Appointment dibuat (janji tanggal & jam pasti)',
      target: '1 janji',
      targetNum: 1,
      realisasi: String(appointments.length),
      catatan:
        itemNotes['7'] ||
        (appointments.length > 0
          ? appointments.map((a) => `${a.full_name} (${a.unit_interest})`).slice(0, 2).join(', ')
          : 'Tercatat otomatis saat tahap lead diubah ke Appointment'),
    },
    {
      id: 8,
      cat: 'prospek',
      item: '8. Kunjungan lokasi / video-call tour hari ini',
      target: '1 kunjungan',
      targetNum: 1,
      realisasi: String(visits.length),
      catatan:
        itemNotes['8'] ||
        (visits.length > 0
          ? visits.map((v) => `${v.full_name} (${v.unit_interest})`).slice(0, 2).join(', ')
          : 'Tercatat otomatis saat tahap lead diubah ke Visited'),
    },
    {
      id: 9,
      cat: 'closing',
      item: '9. Penawaran / simulasi tertulis terkirim',
      target: '2 penawaran',
      targetNum: 2,
      realisasi: String(writtenOffers.length),
      catatan:
        itemNotes['9'] ||
        (writtenOffers.length > 0
          ? writtenOffers.map((w) => `${w.full_name} (${w.payment_scheme})`).slice(0, 2).join(', ')
          : 'Tercatat otomatis saat tombol Penawaran Tertulis dicentang di Pipeline'),
    },
    {
      id: 10,
      cat: 'closing',
      item: '10. Hot prospek (BANT ≥ 10/12 · Grade A)',
      target: '2 hot',
      targetNum: 2,
      realisasi: String(hotProspects.length),
      catatan:
        itemNotes['10'] ||
        (hotProspects.length > 0
          ? hotProspects.map((h) => `${h.full_name} (${h.unit_interest})`).slice(0, 2).join(', ')
          : warmProspects.length > 0
          ? `${warmProspects.length} Prospek Grade B siap dinaikkan ke Grade A (${warmProspects[0].full_name})`
          : 'Belum ada hot prospek Grade A'),
    },
    {
      id: 11,
      cat: 'closing',
      item: '11. Booking (Rp5 jt) / proses dokumen KPR',
      target: '1 booking',
      targetNum: 1,
      realisasi: String(bookings.length),
      catatan:
        itemNotes['11'] ||
        (bookings.length > 0
          ? `${bookings.length} unit booking (${bookings.map((b) => b.full_name).slice(0, 2).join(', ')}), ${netSales.length} Net Sales`
          : 'Belum ada booking terverifikasi'),
    },
    {
      id: 12,
      cat: 'prospek',
      item: '12. Nama referral diperoleh',
      target: '1 nama',
      targetNum: 1,
      realisasi: String(referrals.length),
      catatan:
        itemNotes['12'] ||
        (referrals.length > 0
          ? referrals.map((r) => r.full_name).slice(0, 3).join(', ')
          : 'Tercatat otomatis untuk lead dengan sumber Referral'),
    },
    {
      id: 13,
      cat: 'closing',
      item: '13. Hambatan & bantuan yang dibutuhkan dari TL/SM',
      target: 'Catatan',
      targetNum: null,
      realisasi: daily.hambatan_bantuan || itemNotes['13'] ? 'Terisi' : '-',
      catatan: daily.hambatan_bantuan || itemNotes['13'] || '',
    },
  ];

  // Hitung Skor KPI Harian & Mingguan secara terpisah agar switch Harian / Minggu / Bulan akurat
  const dailyTrackableItems = dailyReportItems.filter((item) => item.targetNum !== null && item.targetNum > 0);
  const dailyProgressSum = dailyTrackableItems.reduce((sum, item) => {
    const val = Number(item.realisasi) || 0;
    const tgt = Number(item.targetNum) || 1;
    return sum + Math.min(1, val / tgt);
  }, 0);
  const dailyKpiScore =
    dailyTrackableItems.length > 0
      ? Number(((dailyProgressSum / dailyTrackableItems.length) * 100).toFixed(1))
      : 0;
  const dailyTier =
    dailyKpiScore >= 85
      ? 'Target Harian Tercapai'
      : dailyKpiScore >= 50
      ? 'Progres Harian Baik'
      : dailyKpiScore > 0
      ? 'Perlu Akselerasi Hari Ini'
      : 'Belum Ada Aktivitas Hari Ini';

  const weeklyLeadRatio = Math.min(1, leadsWeekValid.length / 48);
  const weeklyQualRatio = Math.min(1, qualifiedWeek.length / 12);
  const weeklyVisitRatio = Math.min(1, visits.length / 4);
  const weeklyBookingRatio = Math.min(1, bookings.length / 1);
  const weeklyKpiScore = Number(
    (
      weeklyLeadRatio * 35 +
      weeklyQualRatio * 25 +
      weeklyVisitRatio * 20 +
      weeklyBookingRatio * 20
    ).toFixed(1)
  );
  const weeklyTier =
    weeklyKpiScore >= 85
      ? 'Target Mingguan Tercapai'
      : weeklyKpiScore >= 50
      ? 'Progres Mingguan Baik'
      : weeklyKpiScore > 0
      ? 'Tahap Awal Minggu Ini'
      : 'Belum Ada Aktivitas Minggu Ini';

  // Ringkasan per Periode (Harian, Minggu, Bulan) agar tombol switch di Kartu KPI berfungsi real
  const periods = {
    harian: {
      title: 'Skor KPI Harian',
      leadCardTitle: 'Lead Aktif & Baru Hari Ini',
      leadsCount: leadsTodayValid.length,
      leadsTarget: 8,
      leadsSubtext: `Total Pipeline Aktif: ${validLeads.length} Lead Valid${
        needsCompletionLeads.length > 0 ? ` · ${needsCompletionLeads.length} Perlu Dilengkapi` : ''
      }`,
      qualifiedCount: qualifiedProspects.length,
      hotCount: hotProspects.length,
      warmCount: warmProspects.length,
      bookingsCount: bookings.length,
      score: dailyKpiScore,
      maxScore: 100,
      tier: dailyTier,
      meta: `${leadsTodayValid.length} Baru Hari Ini (${validLeads.length} Aktif) · ${qualifiedProspects.length} Prospek BANT ≥ 7 · ${bookings.length} Booking`,
    },
    minggu: {
      title: 'Skor KPI Mingguan (7 Hari)',
      leadCardTitle: 'Lead Valid Minggu Ini',
      leadsCount: leadsWeekValid.length,
      leadsTarget: 48,
      leadsSubtext: `7 Hari Terakhir (WIB) · Total Aktif: ${validLeads.length} Lead Valid`,
      qualifiedCount: qualifiedWeek.length,
      hotCount: hotProspects.length,
      warmCount: warmProspects.length,
      bookingsCount: bookings.length,
      score: weeklyKpiScore,
      maxScore: 100,
      tier: weeklyTier,
      meta: `${leadsWeekValid.length} Lead Minggu Ini · ${qualifiedWeek.length} Prospek BANT ≥ 7 · ${bookings.length} Booking`,
    },
    bulan: {
      title: 'Skor KPI Bulanan',
      leadCardTitle: 'Lead Valid Bulan Ini',
      leadsCount: leadsMonthValid.length,
      leadsTarget: 200,
      leadsSubtext: `Bulan ${monthPrefix} · Total Aktif: ${validLeads.length} Lead Valid`,
      qualifiedCount: qualifiedMonth.length,
      hotCount: hotProspects.length,
      warmCount: warmProspects.length,
      bookingsCount: bookings.length,
      score: totalScorecardPoints,
      maxScore: 100,
      tier: scorecardCategory,
      meta: `${leadsMonthValid.length} Lead Bulan Ini · ${qualifiedMonth.length} Prospek BANT ≥ 7 · ${bookings.length} Booking`,
    },
  };

  // Quick Status Harian SE (menggunakan hasil query DB di atas)

  const urgentLeads = validLeads.filter((l: any) => {
    const isWa =
      l.lead_origin === 'WA_BAILEYS' || /whatsapp inbound|baileys/i.test(String(l.source || ''));
    const noReplyYet = !String(l.last_sales_message || '').trim();
    return (isWa && noReplyYet) || (l.stage === 'NEW' && noReplyYet);
  });

  return {
    seEmail,
    seName,
    todayWib: todayStr,
    quickStatus: {
      checkedIn: Boolean(checkInRow),
      checkedOut: Boolean(checkOutRow),
      checkInTime: checkInRow?.created_at || null,
      routeDayName: todayDayName,
      routeVisitedCount,
      routeTotalCount: routeWps.length,
      slotsUploadedToday,
      slotsTotalToday: Math.max(3, todaySlotRows.length > 0 ? Math.min(3, todaySlotRows.length) : 3),
      slotsReadyToPostToday,
      urgentLeadsCount: urgentLeads.length,
      urgentLeadPreviews: urgentLeads.slice(0, 3).map((l: any) => ({
        id: String(l.id),
        fullName: String(l.full_name || 'Prospek'),
        phoneWa: String(l.phone_wa || ''),
        unitInterest: String(l.unit_interest || ''),
      })),
      reportSavedAt: daily.updated_at || null,
    },
    periods,
    metrics: {
      leadsTodayValidCount: leadsTodayValid.length,
      leadsCreatedTodayValidCount: leadsCreatedTodayValid.length,
      leadsWeekValidCount: leadsWeekValid.length,
      leadsMonthValidCount: leadsMonthValid.length,
      totalValidLeadsCount: validLeads.length,
      needsCompletionLeadsCount: needsCompletionLeads.length,
      qualifiedProspectsCount: qualifiedProspects.length,
      warmProspectsCount: warmProspects.length,
      appointmentsCount: appointments.length,
      visitsCount: visits.length,
      writtenOffersCount: writtenOffers.length,
      hotProspectsCount: hotProspects.length,
      bookingsCount: bookings.length,
      netSalesCount: netSales.length,
      netSalesRevenueIdr,
      activePipelineValueIdr,
      monthlyTargetRevenueIdr: 1700000000, // Target 2 unit/SE (~Rp1,7 Miliar)
      referralsCount: referrals.length,
      canvassingLeadsCount: totalCanvassingLeads,
      totalPostingToday,
      targetPostingToday: 9,
      waInboundMessages: effectiveWaInbound,
      waOutboundMessages: effectiveWaOutbound,
      totalWaInteractions: totalWaChats,
      waAvgResponseSeconds: waStatus.metrics.avgResponseSeconds,
      waSlaCompliancePercent: waStatus.metrics.slaCompliancePercent,
      waConnectionStatus: waStatus.status,
      waConnectedPhone: waStatus.phoneNumber,
    },
    scorecard: {
      totalPoints: totalScorecardPoints,
      category: scorecardCategory,
      rows: scorecardRows,
    },
    dailyReportItems,
    dailyActivityCounters: {
      dialCount: Number(daily.dial_count || 0),
      connectedCallCount: Number(daily.connected_call_count || 0),
      canvassingContacts: Number(daily.canvassing_contacts || 0),
      canvassingBrochures: Number(daily.canvassing_brochures || 0),
      canvassingLeads: Number(daily.canvassing_leads || 0),
      postedReels: Number(daily.posted_reels || 0),
      postedWaStatus: Number(daily.posted_wa_status || 0),
      postedStories: Number(daily.posted_stories || 0),
      hambatanBantuan: String(daily.hambatan_bantuan || ''),
    },
  };
}

// In-memory store ringan untuk Live Location SE (ala ShopeeFood / WA Live Location)
type LiveSeLocationEntry = {
  tenantId: string;
  seEmail: string;
  seName: string;
  role: string;
  lat: number;
  lng: number;
  accuracy?: number;
  heading?: number;
  speedMps?: number;
  source?: string;
  locationLabel: string;
  updatedAt: string;
  timestamp: number;
};

const liveSeLocationsMap = new Map<string, LiveSeLocationEntry>();
const liveLocationSseClients = new Map<string, Set<http.ServerResponse>>();
const lastPersistedTrailPointMap = new Map<string, { lat: number; lng: number; timestamp: number }>();
const seAutoCheckpointStateMap = new Map<
  string,
  {
    anchorLat: number;
    anchorLng: number;
    anchorAt: number;
    stationaryLoggedAt?: number;
    lastPeriodicAt: number;
    lastAutoRecordedAt: number;
  }
>();

const STRAVA_SE_PALETTE = [
  '#FC4C02', // Oranye Strava
  '#2563EB', // Biru Elektrik
  '#9333EA', // Ungu
  '#059669', // Hijau Emerald
  '#DB2777', // Magenta
  '#0891B2', // Cyan
  '#CA8A04', // Amber Emas
];

const ANDROID_APP_LATEST = {
  versionCode: 4,
  versionName: '1.3.0',
  apkUrl: '/download/DeveloperSalesOS.apk',
  releaseNotes:
    'Logo resmi Developer Sales OS, notifikasi tunggal gradien biru-teal ala Spotify dengan nama jalan asli real-time + koordinat.',
};

function broadcastLiveLocationSse(tenantId: string, eventName: string, data: unknown): void {
  const clients = liveLocationSseClients.get(tenantId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const clientRes of clients) {
    try {
      clientRes.write(payload);
    } catch {
      clients.delete(clientRes);
    }
  }
}

// Cache 60 detik untuk agregasi beranda "Hari Ini" (per tenant+peran+proyek).
const todayTasksCache = new Map<string, { at: number; data: unknown }>();

function unwrapStatePayload(raw: unknown): unknown {
  let cur: any = raw;
  for (let i = 0; i < 20; i++) {
    if (typeof cur !== 'string') break;
    const t = cur.trim();
    if (!(t.startsWith('"') && t.endsWith('"'))) break;
    try {
      cur = JSON.parse(t);
    } catch {
      break;
    }
  }
  return cur;
}

// Normalisasi config skema mitra: unwrap string JSON berlapis dan pulihkan nilai
// yang tersimpan sebagai peta karakter ({"0":"{","1":"\""}) akibat payload string di-spread.
function normalizeSchemeConfig(raw: unknown): Record<string, any> | null {
  let cur: any = raw;
  for (let i = 0; i < 5 && typeof cur === 'string'; i++) {
    try {
      cur = JSON.parse(cur);
    } catch {
      return null;
    }
  }
  if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return null;
  const keys = Object.keys(cur);
  const numericKeys = keys.filter((k) => /^\d+$/.test(k));
  if (numericKeys.length > 2) {
    const rebuilt = numericKeys
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => String(cur[k]))
      .join('');
    try {
      const parsed = JSON.parse(rebuilt);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
      // lanjut pakai objek apa adanya
    }
  }
  return cur;
}

const server = http.createServer(async (req, res) => {
  const reqOrigin = String(req.headers.origin || '').trim();
  if (reqOrigin && ALLOWED_CORS_ORIGINS.has(reqOrigin)) {
    res.setHeader('access-control-allow-origin', reqOrigin);
    res.setHeader('access-control-allow-credentials', 'true');
    res.setHeader('vary', 'Origin');
  } else {
    res.setHeader('access-control-allow-origin', 'https://developerproperti.giivepro.com');
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true });
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  try {
    // 0A. CUSTOMER PORTAL ENDPOINTS (Fase 2: Login Nomor HP + Persetujuan Tautan Developer)
    if (pathname === '/api/customer/login' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const clientIp = String(req.socket?.remoteAddress || 'unknown');
      const result = await loginCustomerByPhone({
        phoneRaw: String(body.phone || ''),
        ipAddress: clientIp,
        userAgent: String(req.headers['user-agent'] || ''),
      });
      if (!result.ok) {
        sendJson(res, result.statusCode, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/customer/me' && req.method === 'GET') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid atau telah berakhir.' });
        return;
      }
      sendJson(res, 200, { ok: true, customer });
      return;
    }

    if (pathname === '/api/customer/links' && req.method === 'GET') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const links = await listCustomerLinks(customer.id);
      sendJson(res, 200, { ok: true, links });
      return;
    }

    if (pathname === '/api/customer/links/consent' && req.method === 'POST') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      const linkId = String(body.linkId || '').trim();
      const action = String(body.action || 'CONSENT').trim().toUpperCase();
      if (!linkId || !['CONSENT', 'REVOKE', 'WRONG_OWNER'].includes(action)) {
        sendJson(res, 400, { ok: false, error: 'linkId dan action (CONSENT / REVOKE / WRONG_OWNER) wajib valid.' });
        return;
      }
      const resConsent = await updateCustomerLinkConsent({
        customerId: customer.id,
        linkId,
        action: action as 'CONSENT' | 'REVOKE' | 'WRONG_OWNER',
        note: body.note ? String(body.note) : undefined,
      });
      if (!resConsent.ok) {
        sendJson(res, 404, { ok: false, error: resConsent.error });
        return;
      }
      sendJson(res, 200, { ok: true, link: resConsent.link });
      return;
    }

    if (pathname === '/api/customer/bookings' && req.method === 'GET') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const bookings = await getCustomerConsentedBookings(customer.id);
      sendJson(res, 200, { ok: true, bookings });
      return;
    }

    const pdfMatch = pathname.match(/^\/api\/customer\/bookings\/([^/]+)\/document\.pdf$/);
    if (pdfMatch && req.method === 'GET') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const bookingId = decodeURIComponent(pdfMatch[1] || '');
      const pdfRes = await getCustomerBookingPdf(customer.id, bookingId);
      if (!pdfRes.ok) {
        sendJson(res, 404, { ok: false, error: pdfRes.error });
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${pdfRes.filename}"`,
        'Content-Length': String(pdfRes.buffer.length),
      });
      res.end(pdfRes.buffer);
      return;
    }

    if (pathname === '/api/customer/payments/proof' && req.method === 'POST') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      const scheduleId = String(body.scheduleId || '').trim();
      const fileDataUrl = String(body.fileDataUrl || '').trim();
      if (!scheduleId || !fileDataUrl) {
        sendJson(res, 400, { ok: false, error: 'scheduleId dan file bukti transfer wajib diisi.' });
        return;
      }
      const uploadRes = await uploadCustomerPaymentProof({
        customerId: customer.id,
        scheduleId,
        fileDataUrl,
        mimeType: body.mimeType ? String(body.mimeType) : undefined,
        notes: body.notes ? String(body.notes) : undefined,
      });
      if (!uploadRes.ok) {
        sendJson(res, 400, { ok: false, error: uploadRes.error });
        return;
      }
      sendJson(res, 200, { ok: true, schedule: uploadRes.schedule });
      return;
    }

    if (pathname === '/api/customer/reminders' && req.method === 'GET') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const reminders = await syncAndGetCustomerReminders(customer.id);
      sendJson(res, 200, { ok: true, reminders });
      return;
    }

    if (pathname === '/api/customer/reminders/read' && req.method === 'POST') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      if (body.reminderId) {
        await markCustomerReminderRead(customer.id, String(body.reminderId));
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/customer/kpr-consents' && req.method === 'GET') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const apps = await sql`
        SELECT ka.id, ka.booking_id, ka.tenant_id, ka.unit_code, ka.plafond_idr, ka.status,
               ka.bank_stage, ka.customer_consent_at, ka.is_selected_by_customer,
               bk.name AS bank_name, bk.bank_type, t.company_name AS developer_name
        FROM sales_os.kpr_applications ka
        JOIN sales_os.customer_links cl
          ON cl.booking_id = ka.booking_id
         AND cl.customer_id = ${customer.id}::uuid
         AND cl.consent_at IS NOT NULL
         AND cl.revoked_at IS NULL
        JOIN sales_os.banks bk ON bk.id = ka.bank_id
        LEFT JOIN sales_os.tenants t ON t.tenant_id = ka.tenant_id
        ORDER BY ka.submitted_at DESC
      `;
      sendJson(res, 200, { ok: true, applications: apps });
      return;
    }

    if (pathname === '/api/customer/kpr-consents' && req.method === 'POST') {
      const customer = await getCustomerFromRequest(req);
      if (!customer) {
        sendJson(res, 401, { ok: false, error: 'Sesi pelanggan tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      const resConsent = await consentKprBankApplication({
        customerId: customer.id,
        applicationId: String(body.applicationId || '').trim(),
        approve: Boolean(body.approve),
      });
      if (!resConsent.ok) {
        sendJson(res, 400, { ok: false, error: resConsent.error });
        return;
      }
      sendJson(res, 200, { ok: true, application: resConsent.application });
      return;
    }

    if (pathname === '/api/banks/onboard' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const resOnboard = await onboardBankApplication({
        bankCode: String(body.bankCode || ''),
        name: String(body.name || ''),
        bankType: (String(body.bankType || 'BANK_UMUM').toUpperCase() as any),
        serviceAreas: Array.isArray(body.serviceAreas) ? body.serviceAreas.map(String) : ['Nasional'],
        kprProducts: Array.isArray(body.kprProducts) ? body.kprProducts.map(String) : ['KPR Komersial'],
        officialContact: String(body.officialContact || ''),
        licenseNumber: String(body.licenseNumber || ''),
        adminName: String(body.adminName || ''),
        adminEmail: String(body.adminEmail || ''),
        adminPassword: String(body.adminPassword || ''),
      });
      if (!resOnboard.ok) {
        sendJson(res, 400, { ok: false, error: resOnboard.error });
        return;
      }
      sendJson(res, 200, { ok: true, bank: resOnboard.bank });
      return;
    }

    // 0. AUTHENTICATION ENDPOINTS (Server-side session + TOTP 2FA, F91)
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const forwardedFor = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const realIp = String(req.headers['x-real-ip'] || '').trim();
      const clientIp = realIp || forwardedFor || String(req.socket?.remoteAddress || 'unknown');
      const normalizedEmail = String(body.email || '').trim().toLowerCase();
      const emailKey = `email:${normalizedEmail}`;
      const ipKey = `ip:${clientIp}`;
      const now = Date.now();
      if (loginFailureTracker.size > 10_000) {
        for (const [k, v] of loginFailureTracker.entries()) {
          if (v.resetAt <= now) loginFailureTracker.delete(k);
        }
      }
      const recEmail = loginFailureTracker.get(emailKey);
      const recIp = loginFailureTracker.get(ipKey);
      if ((recEmail && recEmail.resetAt > now && recEmail.count >= 5) || (recIp && recIp.resetAt > now && recIp.count >= 25)) {
        const lockResetAt = Math.max(recEmail?.resetAt || 0, recIp?.resetAt || 0);
        const retryAfterSeconds = Math.max(1, Math.ceil((lockResetAt - now) / 1000));
        sendJson(res, 429, {
          ok: false,
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${retryAfterSeconds} detik.`,
          remainingAttempts: 0,
          maxAttempts: 5,
          isLastAttempt: false,
          retryAfterSeconds,
        });
        return;
      }

      const resAuth = await startLogin(String(body.email || ''), String(body.password || ''), {
        userAgent: String(req.headers['user-agent'] || ''),
        ipAddress: clientIp,
      });
      if (!resAuth.ok) {
        const windowEnd = now + 5 * 60 * 1000;
        const nextEmail = recEmail && recEmail.resetAt > now ? { count: recEmail.count + 1, resetAt: recEmail.resetAt } : { count: 1, resetAt: windowEnd };
        const nextIp = recIp && recIp.resetAt > now ? { count: recIp.count + 1, resetAt: recIp.resetAt } : { count: 1, resetAt: windowEnd };
        loginFailureTracker.set(emailKey, nextEmail);
        loginFailureTracker.set(ipKey, nextIp);
        const remainingAttempts = Math.max(0, 5 - nextEmail.count);
        const isLastAttempt = remainingAttempts === 1;
        const msg = isLastAttempt
          ? `${resAuth.error} Peringatan: sisa 1 kesempatan terakhir sebelum dikunci 5 menit!`
          : `${resAuth.error} (Sisa ${remainingAttempts} dari 5 percobaan)`;
        sendJson(res, 401, {
          ok: false,
          error: msg,
          remainingAttempts,
          maxAttempts: 5,
          isLastAttempt,
        });
        return;
      }
      loginFailureTracker.delete(emailKey);
      if (!resAuth.requiresMfa) {
        sendJson(
          res,
          200,
          {
            ok: true,
            requiresMfa: false,
            token: resAuth.token,
            expiresAt: resAuth.expiresAt,
            session: {
              role: resAuth.user.role,
              email: resAuth.user.email,
              name: resAuth.user.name,
              tenantId: resAuth.user.tenantId,
              projectId: resAuth.user.projectId,
              totpEnabled: Boolean(resAuth.user.totpEnabled),
              token: resAuth.token,
              loggedInAt: new Date().toISOString(),
              mfaVerified: false,
            },
          },
          { 'Set-Cookie': buildSessionCookieHeader(resAuth.token) }
        );
        return;
      }
      sendJson(res, 200, {
        ok: true,
        requiresMfa: true,
        mfaType: resAuth.mfaType,
        challengeId: resAuth.challengeId,
        email: resAuth.email,
        role: resAuth.role,
        name: resAuth.name,
      });
      return;
    }

    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const resReg = await registerUserAccount(
        {
          companyName: String(body.companyName || ''),
          name: String(body.name || ''),
          email: String(body.email || ''),
          phone: String(body.phone || ''),
          password: String(body.password || ''),
        },
        {
          userAgent: String(req.headers['user-agent'] || ''),
          ipAddress: String(req.socket?.remoteAddress || ''),
        }
      );
      if (!resReg.ok) {
        sendJson(res, 400, { ok: false, error: resReg.error });
        return;
      }
      sendJson(
        res,
        201,
        {
          ok: true,
          requiresMfa: false,
          token: resReg.token,
          expiresAt: resReg.expiresAt,
          session: {
            role: resReg.user.role,
            email: resReg.user.email,
            name: resReg.user.name,
            tenantId: resReg.user.tenantId,
            projectId: resReg.user.projectId,
            totpEnabled: false,
            token: resReg.token,
            loggedInAt: new Date().toISOString(),
            mfaVerified: false,
          },
        },
        { 'Set-Cookie': buildSessionCookieHeader(resReg.token) }
      );
      return;
    }

    if (pathname === '/api/auth/register-partner' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const partnerRole =
        String(body.partnerRole || '').trim().toUpperCase() === 'REFERRAL_PARTNER'
          ? 'REFERRAL_PARTNER'
          : 'SALES_PARTNER';
      const resReg = await registerPartnerAccount(
        {
          partnerRole,
          name: String(body.name || ''),
          email: String(body.email || ''),
          phone: String(body.phone || ''),
          password: String(body.password || ''),
          seTeamCode: body.seTeamCode ? String(body.seTeamCode) : undefined,
        },
        {
          userAgent: String(req.headers['user-agent'] || ''),
          ipAddress: String(req.socket?.remoteAddress || ''),
        }
      );
      if (!resReg.ok) {
        sendJson(res, 400, { ok: false, error: resReg.error });
        return;
      }
      await recordAuditLog({
        tenantId: resReg.user.tenantId,
        actorEmail: resReg.user.email,
        actorName: resReg.user.name,
        actorRole: resReg.user.role,
        action: 'CREATE',
        targetEntity: 'PARTNER_REGISTER',
        targetId: resReg.user.email,
        afterData: { role: resReg.user.role, seTeamCode: body.seTeamCode || null },
      });
      sendJson(
        res,
        201,
        {
          ok: true,
          requiresMfa: false,
          token: resReg.token,
          expiresAt: resReg.expiresAt,
          session: {
            role: resReg.user.role,
            email: resReg.user.email,
            name: resReg.user.name,
            tenantId: resReg.user.tenantId,
            projectId: resReg.user.projectId,
            totpEnabled: false,
            token: resReg.token,
            loggedInAt: new Date().toISOString(),
            mfaVerified: false,
          },
        },
        { 'Set-Cookie': buildSessionCookieHeader(resReg.token) }
      );
      return;
    }

    if (pathname === '/api/auth/verify-mfa' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const resMfa = await verifyMfaAndCreateSession(
        String(body.challengeId || ''),
        String(body.code || ''),
        {
          userAgent: String(req.headers['user-agent'] || ''),
          ipAddress: String(req.socket?.remoteAddress || ''),
        }
      );
      if (!resMfa.ok) {
        sendJson(res, 401, { ok: false, error: resMfa.error });
        return;
      }
      sendJson(
        res,
        200,
        {
          ok: true,
          token: resMfa.token,
          expiresAt: resMfa.expiresAt,
          session: {
            role: resMfa.user.role,
            email: resMfa.user.email,
            name: resMfa.user.name,
            tenantId: resMfa.user.tenantId,
            projectId: resMfa.user.projectId,
            totpEnabled: true,
            token: resMfa.token,
            loggedInAt: new Date().toISOString(),
            mfaVerified: true,
            mfaMethod: 'AUTHENTICATOR_APP',
          },
        },
        { 'Set-Cookie': buildSessionCookieHeader(resMfa.token) }
      );
      return;
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      await revokeSession(req);
      sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildClearSessionCookieHeader() }
      );
      return;
    }

    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const authed = await authenticateRequest(req);
      if (!authed) {
        sendJson(res, 401, { ok: false, error: 'Sesi tidak valid atau telah berakhir.' });
        return;
      }
      const permissions = await getEffectivePermissionsForUser(
        authed.tenantId,
        authed.userId,
        authed.role
      );
      sendJson(res, 200, { ok: true, user: authed, permissions });
      return;
    }

    // 1. HEALTH CHECK
    if (pathname === '/api/health' && req.method === 'GET') {
      const dbCheck = await sql`SELECT NOW() AS now`;
      sendJson(res, 200, {
        ok: true,
        dbConnected: dbCheck.length > 0,
        aiConfigured: Boolean(process.env.AI_ROUTER_API_KEY),
        model: process.env.AI_ROUTER_MODEL || 'andararejomakmurjosjis',
      });
      return;
    }

    // 1b. ANDROID APK VERSION CHECK (untuk auto-prompt update di APK v1.0+)
    if (pathname === '/api/app/android-version' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, ...ANDROID_APP_LATEST });
      return;
    }

    // PUBLIC ROUTES (tidak butuh login dashboard)
    const isPublicRoute =
      pathname.startsWith('/api/public/') ||
      pathname.startsWith('/api/onboarding/') ||
      pathname.startsWith('/c/') ||
      pathname.startsWith('/api/se/media/') ||
      /^\/api\/projects\/[^/]+\/(brand-kit\/logo|reference-assets\/[^/]+\/image|reference-assets\/file\/[^/]+|reference-assets\/legacy\/[^/]+)$/.test(pathname) ||
      pathname === '/api/se/social/callback' ||
      pathname === '/api/content-bank/oauth/callback' ||
      pathname.startsWith('/api/payments/checkout/') ||
      (pathname === '/api/payments/midtrans/webhook' && req.method === 'POST') ||
      pathname === '/api/creators/f104/metrics-webhook';

    let user: {
      userId?: string;
      email: string;
      name: string;
      role: RoleKey;
      tenantId: string;
      projectId?: string;
    };

    if (isPublicRoute) {
      user = {
        email: 'public@andararejomakmur.co.id',
        name: 'Public Visitor',
        role: 'SE',
        tenantId: 'andara_rejo_makmur',
        projectId: 'the-park-sukoharjo',
      };
    } else {
      const authedUser = await authenticateRequest(req);
      if (!authedUser) {
        sendJson(res, 401, { ok: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
        return;
      }
      user = authedUser;
      if (!isPartnerRequestAllowed(user.role, pathname, req.method)) {
        sendJson(res, 403, { ok: false, error: 'Akses ditolak untuk akun mitra eksternal.' });
        return;
      }
      if (!isLandownerRequestAllowed(user.role, pathname, req.method)) {
        sendJson(res, 403, { ok: false, error: 'Akun Pemilik Lahan KSO bersifat Read-Only (hanya baca).' });
        return;
      }
      if (!isBankRequestAllowed(user.role, pathname, req.method)) {
        sendJson(res, 403, { ok: false, error: 'Akses ditolak untuk akun portal bank.' });
        return;
      }
    }

    // 1c. BANK KONTEN (GOOGLE DRIVE BYOS)
    if (pathname.startsWith('/api/content-bank/')) {
      const handled = await handleContentBankRoute({
        req,
        res,
        url: parsedUrl,
        pathname,
        user,
        sql,
        sendJson,
        readJsonBody,
      });
      if (handled) return;
    }

    // 2. DASHBOARD SE REAL DATA
    if (pathname === '/api/tenant/projects' && req.method === 'GET') {
      const rows = await sql`
        SELECT p.*,
          COALESCE((SELECT COUNT(*)::int FROM sales_os.project_units u WHERE u.tenant_id = p.tenant_id AND u.project_id = p.project_id), 0) AS unit_count,
          COALESCE((SELECT COUNT(*)::int FROM sales_os.project_units u WHERE u.tenant_id = p.tenant_id AND u.project_id = p.project_id AND u.status = 'sold'), 0) AS sold_count
        FROM sales_os.projects_registry p
        WHERE p.tenant_id = ${user.tenantId}
        ORDER BY p.created_at DESC
      `;
      sendJson(res, 200, { ok: true, tenantId: user.tenantId, projects: rows });
      return;
    }

    if (pathname === '/api/tenant/projects/documents' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || '').trim();
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT doc_type, filename, mime_type, size_bytes, updated_at
        FROM sales_os.project_documents
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY doc_type ASC
      `;
      sendJson(res, 200, {
        ok: true,
        projectId,
        documents: rows.map((row) => ({
          docType: String(row.doc_type || ''),
          filename: String(row.filename || ''),
          mimeType: String(row.mime_type || 'application/octet-stream'),
          sizeBytes: Number(row.size_bytes || 0),
          updatedAt: row.updated_at || null,
        })),
      });
      return;
    }

    if (pathname === '/api/tenant/projects/pipeline-stages' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || '').trim();
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT stage_key, status, version, payload, updated_by, updated_at
        FROM sales_os.project_stage_outputs
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY stage_key ASC
      `;
      const mappedStages = rows.map((row) => {
        let parsedPayload: Record<string, unknown> = {};
        if (row.payload && typeof row.payload === 'object') {
          parsedPayload = row.payload as Record<string, unknown>;
        } else if (typeof row.payload === 'string' && row.payload.trim().startsWith('{')) {
          try {
            const p = JSON.parse(row.payload);
            if (p && typeof p === 'object') parsedPayload = p as Record<string, unknown>;
          } catch {
            parsedPayload = {};
          }
        }
        return {
          stageKey: String(row.stage_key || ''),
          status: String(row.status || 'READY'),
          version: Number(row.version || 1),
          payload: parsedPayload,
          updatedBy: row.updated_by ? String(row.updated_by) : null,
          updatedAt: row.updated_at || null,
        };
      });

      // Auto-heal di background jika proyek non-Park sudah punya dokumen/unit tetapi masih ada stage inti yang kosong
      const isParkProject = projectId === 'the-park-sukoharjo' || projectId === 'proj-the-park-01';
      const jobKey = `${user.tenantId}:${projectId}`;
      if (!isParkProject && !activeProjectStageJobs.has(jobKey)) {
        const missingStages = CORE_PROJECT_AI_STAGES.filter((sk) => {
          const found = mappedStages.find((m) => m.stageKey === sk);
          return !found || found.status !== 'COMPLETED' || Object.keys(found.payload || {}).length === 0;
        });
        if (missingStages.length > 0) {
          void (async () => {
            try {
              const docCnt = await sql`
                SELECT COUNT(*)::int AS cnt FROM sales_os.project_documents
                WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
              `;
              if (Number(docCnt[0]?.cnt || 0) > 0) {
                scheduleAutoGenerateProjectStages(user.tenantId, projectId, user.email, missingStages);
              }
            } catch {
              // ignore
            }
          })();
        }
      }

      sendJson(res, 200, {
        ok: true,
        projectId,
        generating: activeProjectStageJobs.has(jobKey),
        stages: mappedStages,
      });
      return;
    }

    if (pathname === '/api/tenant/projects/pipeline-stages' && req.method === 'PUT') {
      if (!canWriteProjectStage(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM, ADMIN, dan DIREKSI yang dapat mengubah tahap proyek.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || '').trim();
      const stageKey = normalizeProjectStageKey(body.stageKey);
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      if (!stageKey) {
        sendJson(res, 400, { ok: false, error: 'stageKey tidak valid.' });
        return;
      }
      const payloadCheck = normalizeProjectStagePayload(body.payload);
      if (!payloadCheck.ok) {
        sendJson(res, 400, { ok: false, error: payloadCheck.error });
        return;
      }
      const status = normalizeProjectStageStatus(body.status) || 'COMPLETED';
      const bumpVersion = body.bumpVersion === true;
      const hasPayload = body.payload !== undefined;
      const projectRows = await sql`
        SELECT project_id FROM sales_os.projects_registry
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        LIMIT 1
      `;
      if (projectRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Proyek tidak ditemukan untuk tenant ini.' });
        return;
      }
      const saved = await sql`
        INSERT INTO sales_os.project_stage_outputs (
          tenant_id, project_id, stage_key, status, version, payload, updated_by, updated_at
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${stageKey}, ${status}, 1,
          ${JSON.stringify(payloadCheck.payload)}::jsonb, ${user.email}, NOW()
        )
        ON CONFLICT (tenant_id, project_id, stage_key) DO UPDATE SET
          status = EXCLUDED.status,
          version = CASE
            WHEN ${bumpVersion} THEN sales_os.project_stage_outputs.version + 1
            ELSE sales_os.project_stage_outputs.version
          END,
          payload = CASE
            WHEN ${hasPayload} THEN EXCLUDED.payload
            ELSE sales_os.project_stage_outputs.payload
          END,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
        RETURNING stage_key, status, version, payload, updated_by, updated_at
      `;
      const row = saved[0];
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: `${projectId}:${stageKey}`,
        summary: `Perbarui tahap proyek ${stageKey} (${status}).`,
        details: { projectId, stageKey, status, version: Number(row.version || 1), bumpVersion },
      }).catch(() => {});
      sendJson(res, 200, {
        ok: true,
        stage: {
          stageKey: String(row.stage_key || stageKey),
          status: String(row.status || status),
          version: Number(row.version || 1),
          payload: row.payload && typeof row.payload === 'object' ? row.payload : {},
          updatedBy: row.updated_by ? String(row.updated_by) : null,
          updatedAt: row.updated_at || null,
        },
      });
      return;
    }

    if (pathname === '/api/tenant/projects/generate-stages' && req.method === 'POST') {
      if (!canWriteProjectStage(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM, ADMIN, dan DIREKSI yang dapat menghasilkan riset & surat cinta.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || '').trim();
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      const requestedStages = Array.isArray(body.stages) && body.stages.length > 0
        ? body.stages.map((s: unknown) => String(s))
        : [...CORE_PROJECT_AI_STAGES];

      const genRes = await runProjectStagesGeneration({
        tenantId: user.tenantId,
        projectId,
        actorEmail: user.email,
        stages: requestedStages,
        useAi: body.useAi !== false,
        calendarStartDay: Number.isFinite(Number(body.calendarStartDay)) ? Number(body.calendarStartDay) : undefined,
        calendarEndDay: Number.isFinite(Number(body.calendarEndDay)) ? Number(body.calendarEndDay) : undefined,
      });
      if (!genRes.ok) {
        sendJson(res, 404, { ok: false, error: genRes.error });
        return;
      }

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: `${projectId}:generate-stages`,
        summary: `Generate Grounded-AI ${requestedStages.join(' & ')} dari pricelist/brosur & GPS (${genRes.poisCount} POI).`,
        details: { projectId, stages: requestedStages, poisCount: genRes.poisCount, extractedChars: genRes.extractedChars, stageErrors: genRes.stageErrors },
      }).catch(() => {});

      sendJson(res, 200, genRes);
      return;
    }

    if (pathname === '/api/tenant/projects/documents' && req.method === 'POST') {
      if (!canWriteProjectStage(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM, ADMIN, dan DIREKSI yang dapat mengunggah dokumen proyek.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || '').trim();
      const docType = normalizeProjectDocType(body.docType);
      const filename = sanitizeUploadFilename(body.filename);
      const contentBase64 = String(body.contentBase64 || '').trim();
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      if (!docType) {
        sendJson(res, 400, { ok: false, error: 'docType harus brosur atau pricelist.' });
        return;
      }
      if (!contentBase64) {
        sendJson(res, 400, { ok: false, error: 'contentBase64 wajib diisi.' });
        return;
      }
      if (!isAllowedProjectDocFilename(docType, filename)) {
        sendJson(res, 400, { ok: false, error: 'Tipe berkas tidak sesuai untuk dokumen ini.' });
        return;
      }
      const cleanB64 = contentBase64.includes(',') ? contentBase64.split(',')[1] : contentBase64;
      const fileBuffer = Buffer.from(cleanB64, 'base64');
      if (fileBuffer.length === 0) {
        sendJson(res, 400, { ok: false, error: 'Berkas kosong/tidak valid.' });
        return;
      }
      if (fileBuffer.length > PROJECT_DOC_MAX_BYTES) {
        sendJson(res, 400, { ok: false, error: 'Ukuran berkas maksimal 15 MB.' });
        return;
      }
      const projectRows = await sql`
        SELECT project_id FROM sales_os.projects_registry
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        LIMIT 1
      `;
      if (projectRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Proyek tidak ditemukan untuk tenant ini.' });
        return;
      }
      const dir = path.join(getIsolatedStorageDir(user.tenantId, projectId), 'project-docs');
      await fs.mkdir(dir, { recursive: true });
      const storageAbsPath = path.join(dir, projectDocStorageFileName(docType, filename));
      const previous = await sql`
        SELECT storage_path FROM sales_os.project_documents
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId} AND doc_type = ${docType}
        LIMIT 1
      `;
      await fs.writeFile(storageAbsPath, fileBuffer);
      const storagePath = path.relative(process.cwd(), storageAbsPath);
      const mimeType = resolveProjectDocMime(filename, body.mimeType);
      const saved = await sql`
        INSERT INTO sales_os.project_documents (
          tenant_id, project_id, doc_type, filename, mime_type, size_bytes, storage_path, uploaded_by, updated_at
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${docType}, ${filename}, ${mimeType},
          ${fileBuffer.length}, ${storagePath}, ${user.email}, NOW()
        )
        ON CONFLICT (tenant_id, project_id, doc_type) DO UPDATE SET
          filename = EXCLUDED.filename,
          mime_type = EXCLUDED.mime_type,
          size_bytes = EXCLUDED.size_bytes,
          storage_path = EXCLUDED.storage_path,
          uploaded_by = EXCLUDED.uploaded_by,
          updated_at = NOW()
        RETURNING doc_type, filename, mime_type, size_bytes, updated_at
      `;
      const prevPath = previous[0]?.storage_path ? path.resolve(process.cwd(), String(previous[0].storage_path)) : '';
      if (prevPath && prevPath !== path.resolve(storageAbsPath)) {
        await fs.unlink(prevPath).catch(() => {});
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: `${projectId}:${docType}`,
        summary: `Unggah dokumen proyek ${docType} (${filename}).`,
        details: { projectId, docType, filename, sizeBytes: fileBuffer.length },
      }).catch(() => {});
      const doc = saved[0];
      // Otomatis memicu Grounded-AI di background server tiap kali pricelist/brosur diunggah
      const autoTriggered =
        docType === 'pricelist' || docType === 'brosur'
          ? scheduleAutoGenerateProjectStages(user.tenantId, projectId, user.email)
          : false;
      sendJson(res, 201, {
        ok: true,
        autoGenerateTriggered: autoTriggered,
        document: {
          docType: String(doc.doc_type || docType),
          filename: String(doc.filename || filename),
          mimeType: String(doc.mime_type || mimeType),
          sizeBytes: Number(doc.size_bytes || fileBuffer.length),
          updatedAt: doc.updated_at || null,
        },
      });
      return;
    }

    if (pathname === '/api/tenant/projects/documents/download' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || '').trim();
      const docType = normalizeProjectDocType(parsedUrl.searchParams.get('docType'));
      if (!projectId || !docType) {
        sendJson(res, 400, { ok: false, error: 'projectId dan docType wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT filename, mime_type, storage_path
        FROM sales_os.project_documents
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId} AND doc_type = ${docType}
        LIMIT 1
      `;
      if (rows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Dokumen belum diunggah.' });
        return;
      }
      const root = getIsolatedStorageDir(user.tenantId, projectId);
      const filePath = path.resolve(process.cwd(), String(rows[0].storage_path || ''));
      if (!filePath.startsWith(root + path.sep) || !fsSync.existsSync(filePath)) {
        sendJson(res, 404, { ok: false, error: 'Berkas dokumen tidak ditemukan di penyimpanan.' });
        return;
      }
      const stat = await fs.stat(filePath);
      const safeDownloadName = sanitizeUploadFilename(rows[0].filename) || `${docType}.bin`;
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': String(rows[0].mime_type || 'application/octet-stream'),
        'Content-Disposition': `attachment; filename="${safeDownloadName}"`,
        'Cache-Control': 'private, no-store',
      });
      fsSync.createReadStream(filePath).pipe(res);
      return;
    }

    if (pathname === '/api/tenant/projects/cluster-coords' && req.method === 'PATCH') {
      if (!canWriteProjectStage(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM, ADMIN, dan DIREKSI yang dapat mengubah titik koordinat proyek.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || '').trim();
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      const normalized = normalizeClusterCoords(body.clusterCoords);
      if (!normalized.ok) {
        sendJson(res, 400, { ok: false, error: normalized.error });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.projects_registry
        SET cluster_coords = ${sql.json(normalized.coords as any)},
            updated_at = NOW()
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        RETURNING project_id
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Proyek tidak ditemukan untuk tenant ini.' });
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: `${projectId}:cluster-coords`,
        summary: `Perbarui ${normalized.coords.length} titik koordinat cluster proyek.`,
        details: { projectId, total: normalized.coords.length },
      }).catch(() => {});
      sendJson(res, 200, { ok: true, clusterCoords: normalized.coords });
      return;
    }

    if (pathname === '/api/projects/pricelist' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || '').trim();
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      let targetTenantId = user.tenantId;
      const requestedTenant = String(parsedUrl.searchParams.get('tenantId') || '').trim();
      if (requestedTenant && requestedTenant !== user.tenantId && isExternalPartnerRole(user.role)) {
        const tenantCheck = await sql`
          SELECT tenant_id FROM sales_os.tenants
          WHERE tenant_id = ${requestedTenant} AND status = 'ACTIVE'
          LIMIT 1
        `;
        if (tenantCheck[0]) {
          targetTenantId = String(tenantCheck[0].tenant_id);
        }
      }
      const [projRows, unitRows, docRows] = await Promise.all([
        sql`
          SELECT project_id, project_name, location_label AS lokasi, project_type AS tipe, total_units AS total_unit
          FROM sales_os.projects_registry
          WHERE tenant_id = ${targetTenantId} AND project_id = ${projectId}
          LIMIT 1
        `,
        sql`
          SELECT id, unit_code, cluster, unit_type AS type_name, lt_sqm AS lt_m2, lb_sqm AS lb_m2, price_cash AS price_idr, price_kpr, status
          FROM sales_os.project_units
          WHERE tenant_id = ${targetTenantId} AND project_id = ${projectId}
          ORDER BY cluster ASC, unit_code ASC
        `,
        sql`
          SELECT id, filename, version, extracted_markdown, created_at
          FROM sales_os.source_documents
          WHERE tenant_id = ${targetTenantId}
            AND project_id = ${projectId}
            AND status = 'active'
            AND doc_type = 'pricelist'
          ORDER BY created_at DESC
          LIMIT 5
        `,
      ]);
      sendJson(res, 200, {
        ok: true,
        tenantId: targetTenantId,
        projectId,
        project: projRows[0] || null,
        units: unitRows,
        pricelistDocs: docRows,
      });
      return;
    }

    // M20: LANDOWNER KSO PORTAL & TRANSPARENCY DASHBOARD (F125-F132)
    if (pathname === '/api/v2/kso/projects' && req.method === 'GET') {
      const agreements = await listKsoAgreements({
        tenantId: user.tenantId,
        role: user.role,
        email: user.email,
        projectId: parsedUrl.searchParams.get('projectId') || undefined,
      });
      sendJson(res, 200, { ok: true, agreements });
      return;
    }

    const ksoProjectMatch = pathname.match(/^\/api\/v2\/kso\/projects\/([^/]+)\/(summary|siteplan|settlements|legal-milestones)$/);
    if (ksoProjectMatch && req.method === 'GET') {
      const projectId = decodeURIComponent(ksoProjectMatch[1]);
      const action = ksoProjectMatch[2];
      if (action === 'summary') {
        const data = await getKsoProjectSummary({ tenantId: user.tenantId, projectId, role: user.role, email: user.email });
        if (!data) {
          sendJson(res, 403, { ok: false, error: 'Proyek KSO tidak terdaftar untuk akun Anda.' });
          return;
        }
        await recordAuditLog({
          tenantId: user.tenantId,
          actorEmail: user.email,
          actorName: user.name,
          actorRole: user.role,
          action: 'READ',
          targetEntity: 'KSO_SUMMARY',
          targetId: projectId,
          afterData: { role: user.role },
        }).catch(() => {});
        sendJson(res, 200, { ok: true, ...data });
        return;
      }
      if (action === 'siteplan') {
        const data = await getKsoProjectSiteplan({ tenantId: user.tenantId, projectId, role: user.role, email: user.email });
        if (!data) {
          sendJson(res, 403, { ok: false, error: 'Siteplan KSO tidak terdaftar untuk akun Anda.' });
          return;
        }
        sendJson(res, 200, { ok: true, ...data });
        return;
      }
      if (action === 'settlements') {
        const data = await getKsoProjectSettlements({ tenantId: user.tenantId, projectId, role: user.role, email: user.email });
        if (!data) {
          sendJson(res, 403, { ok: false, error: 'Mutasi bagi hasil KSO tidak terdaftar untuk akun Anda.' });
          return;
        }
        sendJson(res, 200, { ok: true, ...data });
        return;
      }
      if (action === 'legal-milestones') {
        const data = await getKsoProjectLegalMilestones({ tenantId: user.tenantId, projectId, role: user.role, email: user.email });
        if (!data) {
          sendJson(res, 403, { ok: false, error: 'Milestone legal KSO tidak terdaftar untuk akun Anda.' });
          return;
        }
        sendJson(res, 200, { ok: true, ...data });
        return;
      }
    }

    if (pathname === '/api/v2/kso/agreements' && req.method === 'POST') {
      if (!['SM', 'ADMIN', 'IT', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role) || isLandownerRole(user.role)) {
        sendJson(res, 403, {
          ok: false,
          error: 'Hanya SM, Admin, IT Developer, Direksi, atau Superadmin yang dapat mengatur kontrak dan skema KSO.',
        });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || '').trim();
      const landownerEmail = String(body.landownerEmail || '').trim().toLowerCase();
      const landownerName = String(body.landownerName || 'Pemilik Lahan KSO').trim();
      if (!projectId || !landownerEmail) {
        sendJson(res, 400, { ok: false, error: 'projectId dan landownerEmail wajib diisi.' });
        return;
      }
      const agreementResult = await upsertKsoAgreement({
        tenantId: user.tenantId,
        projectId,
        landownerEmail,
        landownerName,
        schemeType: (String(body.schemeType || 'REV_SHARE_NET') as any),
        sharePercentage: Number(body.sharePercentage ?? 35),
        agreedLandPricePerSqm: Number(body.agreedLandPricePerSqm ?? 0),
        deductionRules: body.deductionRules as any,
        effectiveDate: body.effectiveDate ? String(body.effectiveDate) : undefined,
        status: (String(body.status || 'ACTIVE') as any),
        notes: body.notes ? String(body.notes) : '',
        password: body.password ? String(body.password) : undefined,
        actorEmail: user.email,
      }).catch((err: any) => {
        sendJson(res, 400, { ok: false, error: err?.message || 'Gagal menyimpan kontrak KSO.' });
        return null;
      });
      if (!agreementResult) return;
      const agreement = agreementResult.agreement;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPSERT',
        targetEntity: 'KSO_AGREEMENT',
        targetId: String(agreement.id),
        afterData: { projectId, landownerEmail, schemeType: agreement.scheme_type },
      }).catch(() => {});
      sendJson(res, 200, { ok: true, agreement, accountCreated: agreementResult.accountCreated });
      return;
    }

    if (pathname === '/api/v2/kso/settlements' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi yang dapat mencatat termin bagi hasil KSO.' });
        return;
      }
      const body = await readJsonBody(req);
      const settlement = await recordKsoSettlement({
        tenantId: user.tenantId,
        agreementId: String(body.agreementId || ''),
        projectId: String(body.projectId || ''),
        unitCode: String(body.unitCode || '-'),
        paymentMilestone: (String(body.paymentMilestone || 'DP') as any),
        grossInflow: Number(body.grossInflow || 0),
        deductionsTotal: body.deductionsTotal !== undefined ? Number(body.deductionsTotal) : undefined,
        disbursementStatus: (String(body.disbursementStatus || 'ESCROW') as any),
        transferReceiptUrl: body.transferReceiptUrl ? String(body.transferReceiptUrl) : '',
        notes: body.notes ? String(body.notes) : '',
        leadId: body.leadId ? String(body.leadId) : undefined,
        buyerName: body.buyerName ? String(body.buyerName) : undefined,
        actorEmail: user.email,
      });
      sendJson(res, 201, { ok: true, settlement });
      return;
    }

    if (pathname.startsWith('/api/v2/kso/settlements/') && req.method === 'DELETE') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi yang dapat membatalkan mutasi KSO.' });
        return;
      }
      const settlementId = decodeURIComponent(pathname.replace('/api/v2/kso/settlements/', '').trim());
      if (!settlementId) {
        sendJson(res, 400, { ok: false, error: 'ID mutasi KSO wajib diisi.' });
        return;
      }
      try {
        const result = await revertKsoSettlement({
          tenantId: user.tenantId,
          settlementId,
        });
        await recordAuditLog({
          tenantId: user.tenantId,
          actorEmail: user.email,
          actorName: user.name,
          actorRole: user.role,
          action: 'DELETE',
          targetEntity: 'KSO_SETTLEMENT',
          targetId: settlementId,
          afterData: {
            unitCode: result.deleted.unit_code,
            projectId: result.deleted.project_id,
            nextUnitStatus: result.nextUnitStatus,
          },
        });
        sendJson(res, 200, { ok: true, ...result });
      } catch (err: any) {
        sendJson(res, 404, { ok: false, error: err?.message || 'Gagal membatalkan mutasi KSO.' });
      }
      return;
    }

    if (pathname === '/api/v2/kso/legal-milestones' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi/IT yang dapat memperbarui milestone legal KSO.' });
        return;
      }
      const body = await readJsonBody(req);
      const milestone = await upsertKsoLegalMilestone({
        tenantId: user.tenantId,
        projectId: String(body.projectId || ''),
        milestoneCode: (String(body.milestoneCode || 'KKPR') as any),
        title: String(body.title || 'Izin Lahan'),
        targetDate: body.targetDate ? String(body.targetDate) : undefined,
        completedDate: body.completedDate ? String(body.completedDate) : undefined,
        status: (String(body.status || 'IN_PROGRESS') as any),
        documentUrl: body.documentUrl ? String(body.documentUrl) : '',
        documentName: body.documentName ? String(body.documentName) : '',
        actorEmail: user.email,
      });
      sendJson(res, 200, { ok: true, milestone });
      return;
    }

    if (pathname === '/api/v2/kso/unit-allocations' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM/Admin/Direksi yang dapat mengatur jatah kavling pemilik lahan.' });
        return;
      }
      const body = await readJsonBody(req);
      const agreementId = String(body.agreementId || '').trim();
      const projectId = String(body.projectId || '').trim();
      const unitCode = String(body.unitCode || '').trim();
      const allocationOwner = String(body.allocationOwner || '').toUpperCase() === 'LANDOWNER' ? 'LANDOWNER' : 'DEVELOPER';
      if (!agreementId || !projectId || !unitCode) {
        sendJson(res, 400, { ok: false, error: 'agreementId, projectId, dan unitCode wajib diisi.' });
        return;
      }
      const allocation = await upsertKsoUnitAllocation({
        tenantId: user.tenantId,
        agreementId,
        projectId,
        unitCode,
        allocationOwner,
      });
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'KSO_UNIT_ALLOCATION',
        targetId: `${projectId}:${unitCode}`,
        afterData: { allocationOwner },
      });
      sendJson(res, 200, { ok: true, allocation });
      return;
    }

    if (pathname === '/api/tenant/projects' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak diizinkan membuat proyek baru.' });
        return;
      }
      const quota = await checkTenantProjectQuota(user.tenantId);
      if (!quota.allowed) {
        sendJson(res, 403, { ok: false, error: quota.error, quotaExceeded: true });
        return;
      }
      const body = await readJsonBody(req);
      const projectName = String(body.projectName || body.nama || '').trim();
      const developerName = String(body.developerName || 'Developer Properti').trim();
      if (!projectName) {
        sendJson(res, 400, { ok: false, error: 'Nama proyek wajib diisi.' });
        return;
      }
      const slug = generateUniqueSlug(projectName);
      // projectId dari frontend dipakai agar id lokal & DB sama; hanya karakter aman, slug tetap unik global.
      const projectId = String(body.projectId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64) || slug;
      const projectType = String(body.projectType || body.tipe || 'Mewah').trim();
      const totalUnits = Math.max(0, Number(body.totalUnits || body.totalUnit || 0) || 0);
      const inserted = await sql`
        INSERT INTO sales_os.projects_registry (
          tenant_id, project_id, slug, project_name, developer_name, city, province, location_label, project_type, total_units
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${slug}, ${projectName}, ${developerName},
          ${String(body.city || '')}, ${String(body.province || '')},
          ${String(body.locationLabel || `${body.city || 'Indonesia'}`)}, ${projectType}, ${totalUnits}
        )
        ON CONFLICT (tenant_id, project_id) DO UPDATE SET
          project_name = EXCLUDED.project_name,
          location_label = EXCLUDED.location_label,
          project_type = EXCLUDED.project_type,
          total_units = EXCLUDED.total_units
        RETURNING *
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'PROJECT',
        targetId: projectId,
        afterData: { projectName, projectType, totalUnits },
      });
      sendJson(res, 201, { ok: true, project: inserted[0] });
      return;
    }

    if (pathname === '/api/tenant/projects' && req.method === 'DELETE') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Direksi, SM, atau Admin yang dapat menghapus proyek.' });
        return;
      }
      const queryId = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const body = queryId ? {} : await readJsonBody(req).catch(() => ({}));
      const projectId = queryId || String((body as Record<string, unknown>).projectId || '').trim();
      if (!projectId) {
        sendJson(res, 400, { ok: false, error: 'projectId wajib diisi.' });
        return;
      }
      const countRows = await sql`
        SELECT COUNT(*)::int AS total FROM sales_os.projects_registry
        WHERE tenant_id = ${user.tenantId}
      `;
      if (Number(countRows[0]?.total || 0) <= 1) {
        sendJson(res, 400, { ok: false, error: 'Minimal harus ada 1 proyek aktif di perusahaan Anda.' });
        return;
      }
      const deleted = await sql`
        DELETE FROM sales_os.projects_registry
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        RETURNING project_id, project_name
      `;
      if (deleted.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Proyek tidak ditemukan.' });
        return;
      }
      await sql`
        DELETE FROM sales_os.project_units
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'DELETE',
        targetEntity: 'PROJECT',
        targetId: projectId,
        afterData: { projectName: deleted[0].project_name },
      });
      sendJson(res, 200, { ok: true, deletedProjectId: projectId, projectName: deleted[0].project_name });
      return;
    }

    if (pathname === '/api/tenant/projects/branding' && req.method === 'PATCH') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/Direksi/IT yang dapat mengubah branding proyek.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const customDomain = String(body.customDomain || '').trim().toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 120);
      const brandLogoUrl = String(body.brandLogoUrl || '').trim().slice(0, 300);
      if (brandLogoUrl && !/^(\/|https?:\/\/)/i.test(brandLogoUrl)) {
        sendJson(res, 400, { ok: false, error: 'URL logo harus diawali / atau https://' });
        return;
      }
      const rawColor = String(body.brandPrimaryColor || '#B45309').trim();
      const brandPrimaryColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#B45309';
      const updated = await sql`
        UPDATE sales_os.projects_registry
        SET custom_domain = ${customDomain},
            brand_logo_url = ${brandLogoUrl},
            brand_primary_color = ${brandPrimaryColor}
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        RETURNING *
      `;
      sendJson(res, 200, { ok: true, project: updated[0] || null });
      return;
    }

    if (pathname === '/api/se/dashboard' && req.method === 'GET') {
      const data = await buildRealSeDashboardData(user.email, user.name);
      sendJson(res, 200, { ok: true, data });
      return;
    }

    // 3. UPDATE LOG AKTIVITAS HARIAN & CATATAN LAPORAN SE
    if (pathname === '/api/se/daily-activity' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const todayStr = toWibDateStr(new Date());
      const existing = await sql`
        SELECT * FROM sales_os.se_daily_notes
        WHERE se_email = ${user.email} AND report_date = ${todayStr}::date
        LIMIT 1
      `;
      const prev = existing[0] || {};
      const nextNotes = {
        ...(prev.item_notes || {}),
        ...(body.itemNotes || {}),
      };

      await sql`
        INSERT INTO sales_os.se_daily_notes (
          se_email, report_date, dial_count, connected_call_count,
          canvassing_contacts, canvassing_brochures, canvassing_leads,
          posted_reels, posted_wa_status, posted_stories, hambatan_bantuan, item_notes, updated_at
        ) VALUES (
          ${user.email},
          ${todayStr}::date,
          ${Number(body.dialCount ?? prev.dial_count ?? 0)},
          ${Number(body.connectedCallCount ?? prev.connected_call_count ?? 0)},
          ${Number(body.canvassingContacts ?? prev.canvassing_contacts ?? 0)},
          ${Number(body.canvassingBrochures ?? prev.canvassing_brochures ?? 0)},
          ${Number(body.canvassingLeads ?? prev.canvassing_leads ?? 0)},
          ${Number(body.postedReels ?? prev.posted_reels ?? 0)},
          ${Number(body.postedWaStatus ?? prev.posted_wa_status ?? 0)},
          ${Number(body.postedStories ?? prev.posted_stories ?? 0)},
          ${String(body.hambatanBantuan ?? prev.hambatan_bantuan ?? '')},
          ${sql.json(nextNotes)},
          NOW()
        )
        ON CONFLICT (se_email, report_date) DO UPDATE SET
          dial_count = EXCLUDED.dial_count,
          connected_call_count = EXCLUDED.connected_call_count,
          canvassing_contacts = EXCLUDED.canvassing_contacts,
          canvassing_brochures = EXCLUDED.canvassing_brochures,
          canvassing_leads = EXCLUDED.canvassing_leads,
          posted_reels = EXCLUDED.posted_reels,
          posted_wa_status = EXCLUDED.posted_wa_status,
          posted_stories = EXCLUDED.posted_stories,
          hambatan_bantuan = EXCLUDED.hambatan_bantuan,
          item_notes = EXCLUDED.item_notes,
          updated_at = NOW()
      `;

      const data = await buildRealSeDashboardData(user.email, user.name);
      sendJson(res, 200, { ok: true, data });
      return;
    }

    // ==========================================
    // COMPANY BANK ACCOUNTS (SM & ADMIN CRUD)
    // ==========================================
    if (pathname === '/api/company/bank-accounts' && req.method === 'GET') {
      const isSuperadminAll = user.role === 'SUPERADMIN_IT' && !req.headers['x-tenant-id'];
      const rows = isSuperadminAll
        ? await sql`
            SELECT * FROM sales_os.company_bank_accounts
            ORDER BY is_primary DESC, created_at ASC
          `
        : await sql`
            SELECT * FROM sales_os.company_bank_accounts
            WHERE tenant_id = ${user.tenantId}
            ORDER BY is_primary DESC, created_at ASC
          `;
      sendJson(res, 200, { ok: true, data: rows });
      return;
    }

    if (pathname === '/api/company/bank-accounts' && req.method === 'POST') {
      if (!['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya role SM dan Admin yang berhak menambah rekening perusahaan.' });
        return;
      }
      const body = await readJsonBody(req);
      const bankName = String(body.bankName || '').trim();
      const accountNumber = String(body.accountNumber || '').trim();
      const accountHolder = String(body.accountHolder || '').trim();
      const projectId = String(body.projectId || '').trim();
      const isPrimary = Boolean(body.isPrimary);
      const notes = String(body.notes || '').trim();

      if (!bankName || !accountNumber || !accountHolder) {
        sendJson(res, 400, { ok: false, error: 'Nama Bank, Nomor Rekening, dan Atas Nama Rekening wajib diisi.' });
        return;
      }

      if (isPrimary) {
        await sql`UPDATE sales_os.company_bank_accounts SET is_primary = false WHERE project_id = ${projectId} AND tenant_id = ${user.tenantId}`;
      }

      const inserted = await sql`
        INSERT INTO sales_os.company_bank_accounts (
          tenant_id, project_id, bank_name, account_number, account_holder, is_primary, is_active, notes, created_by
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${bankName}, ${accountNumber}, ${accountHolder}, ${isPrimary}, true, ${notes}, ${user.email}
        )
        RETURNING *
      `;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'BANK_ACCOUNT',
        targetId: String(inserted[0].id),
        summary: `${user.name} (${user.role}) menambahkan rekening ${bankName} (${accountNumber}) a.n ${accountHolder}`,
        details: inserted[0],
      });

      sendJson(res, 201, { ok: true, data: inserted[0] });
      return;
    }

    if (pathname === '/api/company/bank-accounts' && req.method === 'PUT') {
      if (!['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya role SM dan Admin yang berhak mengubah rekening perusahaan.' });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID rekening wajib disertakan.' });
        return;
      }
      const bankName = String(body.bankName || '').trim();
      const accountNumber = String(body.accountNumber || '').trim();
      const accountHolder = String(body.accountHolder || '').trim();
      const isPrimary = Boolean(body.isPrimary);
      const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;
      const notes = String(body.notes || '').trim();

      if (isPrimary) {
        await sql`UPDATE sales_os.company_bank_accounts SET is_primary = false WHERE id != ${id} AND tenant_id = ${user.tenantId}`;
      }

      const updated = await sql`
        UPDATE sales_os.company_bank_accounts
        SET bank_name = COALESCE(NULLIF(${bankName}, ''), bank_name),
            account_number = COALESCE(NULLIF(${accountNumber}, ''), account_number),
            account_holder = COALESCE(NULLIF(${accountHolder}, ''), account_holder),
            is_primary = ${isPrimary},
            is_active = ${isActive},
            notes = ${notes},
            updated_at = NOW()
        WHERE id = ${id} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;

      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Rekening tidak ditemukan atau bukan milik tenant Anda.' });
        return;
      }

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'BANK_ACCOUNT',
        targetId: id,
        summary: `${user.name} (${user.role}) memperbarui rekening ${updated[0].bank_name} (${updated[0].account_number})`,
        details: updated[0],
      });

      sendJson(res, 200, { ok: true, data: updated[0] });
      return;
    }

    if (pathname === '/api/company/bank-accounts' && req.method === 'DELETE') {
      if (!['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya role SM dan Admin yang berhak menghapus rekening perusahaan.' });
        return;
      }
      const id = parsedUrl.searchParams.get('id') || (await readJsonBody(req)).id;
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID rekening wajib disertakan.' });
        return;
      }
      const deleted = await sql`
        DELETE FROM sales_os.company_bank_accounts
        WHERE id = ${id} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;
      if (deleted.length > 0) {
        await recordAuditLog({
          tenantId: user.tenantId,
          actorEmail: user.email,
          actorName: user.name,
          actorRole: user.role,
          action: 'DELETE',
          targetEntity: 'BANK_ACCOUNT',
          targetId: String(id),
          summary: `${user.name} (${user.role}) menghapus rekening ${deleted[0].bank_name} (${deleted[0].account_number})`,
          details: deleted[0],
        });
      }
      sendJson(res, 200, { ok: true, message: 'Rekening berhasil dihapus.' });
      return;
    }

    // ==========================================
    // AUDIT LOGS AKTIVITAS CRUD PERUSAHAAN
    // ==========================================
    if (pathname === '/api/company/audit-logs' && req.method === 'GET') {
      const entity = parsedUrl.searchParams.get('entity');
      const action = parsedUrl.searchParams.get('action');
      const actorRole = parsedUrl.searchParams.get('actorRole');
      const actorEmail = parsedUrl.searchParams.get('actorEmail');
      const limit = Math.min(Number(parsedUrl.searchParams.get('limit') || 100), 200);
      const isSuperadminAll = user.role === 'SUPERADMIN_IT' && !req.headers['x-tenant-id'];

      const logs = await sql`
        SELECT
          a.*,
          COALESCE(u.name, a.actor_name) AS resolved_actor_name,
          COALESCE(u.role, a.actor_role) AS resolved_actor_role,
          u.project_id AS actor_project_id
        FROM sales_os.activity_audit_logs a
        LEFT JOIN sales_os.app_users u
          ON LOWER(u.email) = LOWER(a.actor_email)
         AND u.tenant_id = a.tenant_id
        WHERE 1=1
          ${isSuperadminAll ? sql`` : sql`AND a.tenant_id = ${user.tenantId}`}
          ${isSuperadminAll ? sql`` : sql`AND NOT EXISTS (SELECT 1 FROM sales_os.app_users uo WHERE LOWER(uo.email) = LOWER(a.actor_email) AND uo.tenant_id <> ${user.tenantId} AND uo.role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT'))`}
          ${entity ? sql`AND a.target_entity = ${entity}` : sql``}
          ${action ? sql`AND a.action = ${action}` : sql``}
          ${actorRole ? sql`AND UPPER(COALESCE(u.role, a.actor_role)) = ${actorRole.toUpperCase()}` : sql``}
          ${actorEmail ? sql`AND LOWER(a.actor_email) = ${actorEmail.toLowerCase()}` : sql``}
        ORDER BY a.created_at DESC
        LIMIT ${limit}
      `;

      const teamMembers = await sql`
        SELECT id, name, email, role, project_id, is_active
        FROM sales_os.app_users
        WHERE tenant_id = ${user.tenantId}
          AND role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT')
        ORDER BY role ASC, name ASC
      `;

      sendJson(res, 200, { ok: true, data: logs, teamMembers });
      return;
    }

    if (pathname === '/api/company/audit-logs' && req.method === 'POST') {
      const body = await readJsonBody(req);
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: body.action || 'UPDATE',
        targetEntity: body.targetEntity || 'SYSTEM',
        targetId: body.targetId || 'general',
        summary: body.summary || `${user.name} melakukan pembaruan sistem`,
        details: body.details,
      });
      sendJson(res, 201, { ok: true });
      return;
    }

    // ==========================================
    // WHATSAPP SUPPRESSION LIST (UU PDP No. 27/2022 / T3)
    // ==========================================
    if (pathname === '/api/wa/suppression-list' && req.method === 'GET') {
      const rows = await sql`
        SELECT * FROM sales_os.wa_suppression_list
        WHERE tenant_id = ${user.tenantId}
        ORDER BY opted_out_at DESC
        LIMIT 100
      `;
      sendJson(res, 200, { ok: true, data: rows });
      return;
    }

    if (pathname === '/api/wa/suppression-list' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const action = String(body.action || 'ADD').toUpperCase();
      const phoneNumber = cleanPhoneWa(String(body.phoneNumber || ''));

      if (!phoneNumber) {
        sendJson(res, 400, { ok: false, error: 'phoneNumber wajib disertakan.' });
        return;
      }

      if (action === 'REMOVE') {
        if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
          sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi/IT yang dapat menghapus nomor dari suppression list.' });
          return;
        }
        await removePhoneFromSuppression(phoneNumber, user.tenantId);
        await recordAuditLog({
          tenantId: user.tenantId,
          actorEmail: user.email,
          actorName: user.name,
          actorRole: user.role,
          action: 'DELETE',
          targetEntity: 'LEAD',
          targetId: phoneNumber,
          summary: `${user.name} menghapus nomor ${phoneNumber} dari WA Suppression List`,
        });
        sendJson(res, 200, { ok: true, message: 'Nomor dihapus dari suppression list' });
        return;
      }

      await addPhoneToSuppression({
        tenantId: user.tenantId,
        phoneNumber,
        leadName: body.leadName,
        reason: body.reason || 'MANUAL_ADMIN_ADD',
        notes: body.notes || `Ditambahkan oleh ${user.name}`,
      });

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'LEAD',
        targetId: phoneNumber,
        summary: `${user.name} menambahkan nomor ${phoneNumber} ke WA Suppression List (UU PDP)`,
      });

      sendJson(res, 201, { ok: true, message: 'Nomor berhasil masuk suppression list' });
      return;
    }

    // ==========================================
    // AIC FINOPS METERING & WALLET (T7 / F93 / Bab 11)
    // ==========================================
    if (pathname === '/api/aic/wallet' && req.method === 'GET') {
      const tenantId = resolveStrictTenantId({
        sessionTenantId: user.tenantId,
        actorRole: user.role,
        requestedTenantId: parsedUrl.searchParams.get('tenantId'),
      });
      const wallet = await getTenantAicWallet(tenantId);
      const recentTx = await sql`
        SELECT * FROM sales_os.aic_transactions
        WHERE tenant_id = ${tenantId}
        ORDER BY created_at DESC
        LIMIT 20
      `;
      sendJson(res, 200, { ok: true, data: { wallet, transactions: recentTx } });
      return;
    }

    if (pathname === '/api/aic/top-up' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const amount = Number(body.amountAic || 1000);
      if (user.role !== 'SUPERADMIN' && user.role !== 'SUPERADMIN_IT') {
        sendJson(res, 403, { ok: false, error: 'Top-up AIC manual hanya dapat dilakukan oleh Superadmin Platform/IT. Gunakan checkout invoice pembayaran.' });
        return;
      }
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000) {
        sendJson(res, 400, { ok: false, error: 'amountAic harus bilangan bulat positif (1–1.000.000).' });
        return;
      }
      const notes = String(body.notes || 'Top-up Kuota AI');
      const targetTenantId = resolveStrictTenantId({
        sessionTenantId: user.tenantId,
        actorRole: user.role,
        requestedTenantId: body.tenantId ? String(body.tenantId) : null,
      });
      const newBalance = await topUpTenantAic({
        tenantId: targetTenantId,
        amountAic: amount,
        adminEmail: user.email,
        notes,
      });

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: 'tenant_aic_wallets',
        summary: `${user.name} melakukan Top-Up ${amount} AIC (Saldo Baru: ${newBalance} AIC)`,
      });

      sendJson(res, 200, { ok: true, balanceAic: newBalance });
      return;
    }

    // ==========================================
    // SE ACTIVITY COPILOT LOG (M17 F100)
    // ==========================================
    if (pathname === '/api/se/activity-guide/log' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const activityKey = String(body.activityKey || 'site_visit');
      const activityLabel = String(body.activityLabel || 'Site Visit');
      const notes = String(body.notes || '');
      const locationLabel = String(body.locationLabel || 'Lokasi Proyek');
      const completedSteps = Array.isArray(body.completedSteps) ? body.completedSteps : [];

      // Debet 5 AIC tarif F100
      const aicResult = await deductAicFromWallet({
        tenantId: user.tenantId,
        featureId: 'F100',
        featureName: `AI Activity Copilot: ${activityLabel}`,
        amountAic: 5,
      });

      await sql`
        INSERT INTO sales_os.se_field_logs (
          se_email, se_name, log_type, title, location_label, outcome, notes, payload
        ) VALUES (
          ${user.email}, ${user.name}, 'AI_ACTIVITY_GUIDE',
          ${'Eksekusi Copilot: ' + activityLabel},
          ${locationLabel},
          'SUCCESS',
          ${notes || ('Menyelesaikan panduan aktivitas SE: ' + activityLabel)},
          ${sql.json({ completedSteps, activityKey, aicDebited: 5, balanceAfter: aicResult.balanceAfter })}
        )
      `;

      sendJson(res, 201, {
        ok: true,
        message: `Aktivitas ${activityLabel} berhasil dicatat (5 AIC didebet).`,
        balanceAic: aicResult.balanceAfter,
      });
      return;
    }

    // ==========================================
    // LEAD POOL: CLAIM, REASSIGN, RELEASE
    // ==========================================
    if (pathname === '/api/pipeline/leads/claim' && req.method === 'POST') {
      if (!['SE', 'TL', 'SM', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak diizinkan mengklaim lead dari pool.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '');
      if (!leadId) {
        sendJson(res, 400, { ok: false, error: 'leadId wajib disertakan.' });
        return;
      }
      const existing = await sql`
        SELECT * FROM sales_os.pipeline_leads WHERE id = ${leadId} AND tenant_id = ${user.tenantId} LIMIT 1
      `;
      if (existing.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan atau bukan milik tenant Anda.' });
        return;
      }
      const lead = existing[0];
      if (!lead.is_in_pool) {
        sendJson(res, 409, { ok: false, error: 'Lead ini sudah dimiliki SE aktif dan tidak berada di Lead Pool.' });
        return;
      }
      const prevOwner = lead.owner_se_name || lead.owner_se_email;

      const updated = await sql`
        UPDATE sales_os.pipeline_leads
        SET owner_se_email = ${user.email},
            owner_se_name = ${user.name},
            is_in_pool = false,
            pool_reason = '',
            last_activity_at = NOW(),
            updated_at = NOW()
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId} AND is_in_pool = true
        RETURNING *
      `;
      if (updated.length === 0) {
        sendJson(res, 409, { ok: false, error: 'Lead sudah diklaim oleh rekan lain.' });
        return;
      }

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CLAIM',
        targetEntity: 'LEAD',
        targetId: leadId,
        summary: `SE ${user.name} mengklaim lead "${lead.full_name}" dari Lead Pool (sebelumnya: ${prevOwner})`,
        details: { prevOwner, newOwner: user.name, lead: updated[0] },
      });

      sendJson(res, 200, { ok: true, lead: updated[0] });
      return;
    }

    if (pathname === '/api/pipeline/leads/call-report/ai-summarize' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const transcript = String(body.transcript || '').trim();
      const rawCtx = String(body.interactionContext || 'WhatsApp').trim();
      const interactionContext = (['Perkenalan', 'WhatsApp', 'Survei Lapangan', 'Lainnya'].includes(rawCtx)
        ? rawCtx
        : 'WhatsApp') as 'Perkenalan' | 'WhatsApp' | 'Survei Lapangan' | 'Lainnya';

      if (!leadId) {
        sendJson(res, 400, { ok: false, error: 'leadId wajib diisi.' });
        return;
      }
      if (!transcript || transcript.length < 3) {
        sendJson(res, 400, { ok: false, error: 'Cerita atau hasil rekaman minimal 3 karakter.' });
        return;
      }

      await sql`
        ALTER TABLE sales_os.pipeline_leads
          ADD COLUMN IF NOT EXISTS call_report JSONB NOT NULL DEFAULT '{}'::jsonb
      `.catch(() => {});

      const existingRows = await sql`
        SELECT id, tenant_id, owner_se_email, full_name, phone_wa, domicile, source, lead_origin,
               stage, payment_scheme, created_at, response_time_seconds, call_report
        FROM sales_os.pipeline_leads
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const lead = existingRows[0];
      if (!lead) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      if (!isWideRole && String(lead.owner_se_email || '').toLowerCase() !== user.email.toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'Anda tidak memiliki akses ke lead ini.' });
        return;
      }

      const existingReport =
        lead.call_report && typeof lead.call_report === 'object' ? lead.call_report : {};

      const result = await summarizeCallReportWithAi({
        transcript,
        interactionContext,
        lead: {
          fullName: String(lead.full_name || ''),
          phoneWa: String(lead.phone_wa || ''),
          domicile: String(lead.domicile || ''),
          source: String(lead.source || ''),
          leadOrigin: lead.lead_origin ? String(lead.lead_origin) : undefined,
          stage: String(lead.stage || ''),
          paymentScheme: String(lead.payment_scheme || ''),
          createdAt: String(lead.created_at || new Date().toISOString()),
          responseTimeSeconds:
            typeof lead.response_time_seconds === 'number' ? lead.response_time_seconds : null,
        },
        existingReport: body.existingReport && typeof body.existingReport === 'object' ? body.existingReport : existingReport,
      });

      sendJson(res, 200, { ok: true, callReport: result.callReport, model: result.model });
      return;
    }

    if (pathname === '/api/pipeline/leads/call-report' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const callReport = body.callReport && typeof body.callReport === 'object' ? body.callReport : null;
      if (!leadId || !callReport) {
        sendJson(res, 400, { ok: false, error: 'leadId dan data callReport wajib diisi.' });
        return;
      }

      await sql`
        ALTER TABLE sales_os.pipeline_leads
          ADD COLUMN IF NOT EXISTS call_report JSONB NOT NULL DEFAULT '{}'::jsonb
      `.catch(() => {});

      const existingRows = await sql`
        SELECT id, tenant_id, owner_se_email, full_name
        FROM sales_os.pipeline_leads
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const lead = existingRows[0];
      if (!lead) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      if (!isWideRole && String(lead.owner_se_email || '').toLowerCase() !== user.email.toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'Anda tidak memiliki akses mengubah Call Report lead ini.' });
        return;
      }

      const payload = {
        ...callReport,
        updatedAt: new Date().toISOString(),
      };
      const jsonText = JSON.stringify(payload);
      const nextDomicile = String(callReport.domicile || '').trim();

      const updated = await sql`
        UPDATE sales_os.pipeline_leads
        SET call_report = (${jsonText}::text)::jsonb,
            domicile = COALESCE(NULLIF(${nextDomicile}, ''), domicile),
            updated_at = NOW()
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'LEAD_CALL_REPORT',
        targetId: leadId,
        summary: `${user.name} (${user.role}) memperbarui Call Report untuk "${lead.full_name}"`,
        details: { context: payload.interactionContext, status: payload.leadStatus },
      });

      const normalizedLead = updated[0] ? { ...updated[0], call_report: payload } : null;
      sendJson(res, 200, { ok: true, lead: normalizedLead, callReport: payload });
      return;
    }

    if (pathname === '/api/pipeline/leads/reassign' && req.method === 'POST') {
      if (!['TL', 'SM', 'ADMIN', 'DIREKSI', 'IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM, TL, dan Admin yang berhak menugaskan lead.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '');
      const targetSeEmail = String(body.targetSeEmail || '').trim().toLowerCase();
      const targetSeName = String(body.targetSeName || '').trim();

      if (!leadId || !targetSeEmail || !targetSeName) {
        sendJson(res, 400, { ok: false, error: 'leadId, targetSeEmail, dan targetSeName wajib diisi.' });
        return;
      }

      const existing = await sql`SELECT * FROM sales_os.pipeline_leads WHERE id = ${leadId} AND tenant_id = ${user.tenantId} LIMIT 1`;
      if (existing.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan atau bukan milik tenant Anda.' });
        return;
      }
      const lead = existing[0];
      const isManagerRelease = ['TL', 'SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const isOwnerRelease = String(lead.owner_se_email || '').trim().toLowerCase() === user.email.trim().toLowerCase();
      if (!isManagerRelease && !isOwnerRelease) {
        sendJson(res, 403, { ok: false, error: 'Anda hanya dapat melepas lead milik Anda sendiri ke Lead Pool.' });
        return;
      }

      const updated = await sql`
        UPDATE sales_os.pipeline_leads
        SET owner_se_email = ${targetSeEmail},
            owner_se_name = ${targetSeName},
            is_in_pool = false,
            pool_reason = '',
            last_activity_at = NOW(),
            updated_at = NOW()
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'REASSIGN',
        targetEntity: 'LEAD',
        targetId: leadId,
        summary: `${user.name} (${user.role}) menugaskan lead "${lead.full_name}" ke ${targetSeName} (${targetSeEmail})`,
        details: { prevOwner: lead.owner_se_name, targetSeName, targetSeEmail },
      });

      sendJson(res, 200, { ok: true, lead: updated[0] });
      return;
    }

    if (pathname === '/api/pipeline/leads/call-report/ai-summarize' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const transcript = String(body.transcript || '').trim();
      const rawCtx = String(body.interactionContext || 'WhatsApp').trim();
      const interactionContext = (['Perkenalan', 'WhatsApp', 'Survei Lapangan', 'Lainnya'].includes(rawCtx)
        ? rawCtx
        : 'WhatsApp') as 'Perkenalan' | 'WhatsApp' | 'Survei Lapangan' | 'Lainnya';

      if (!leadId) {
        sendJson(res, 400, { ok: false, error: 'leadId wajib diisi.' });
        return;
      }
      if (!transcript || transcript.length < 3) {
        sendJson(res, 400, { ok: false, error: 'Cerita atau hasil rekaman minimal 3 karakter.' });
        return;
      }

      await sql`
        ALTER TABLE sales_os.pipeline_leads
          ADD COLUMN IF NOT EXISTS call_report JSONB NOT NULL DEFAULT '{}'::jsonb
      `.catch(() => {});

      const existingRows = await sql`
        SELECT id, tenant_id, owner_se_email, full_name, phone_wa, domicile, source, lead_origin,
               stage, payment_scheme, created_at, response_time_seconds, call_report
        FROM sales_os.pipeline_leads
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const lead = existingRows[0];
      if (!lead) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      if (!isWideRole && String(lead.owner_se_email || '').toLowerCase() !== user.email.toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'Anda tidak memiliki akses ke lead ini.' });
        return;
      }

      const existingReport =
        lead.call_report && typeof lead.call_report === 'object' ? lead.call_report : {};

      const result = await summarizeCallReportWithAi({
        transcript,
        interactionContext,
        lead: {
          fullName: String(lead.full_name || ''),
          phoneWa: String(lead.phone_wa || ''),
          domicile: String(lead.domicile || ''),
          source: String(lead.source || ''),
          leadOrigin: lead.lead_origin ? String(lead.lead_origin) : undefined,
          stage: String(lead.stage || ''),
          paymentScheme: String(lead.payment_scheme || ''),
          createdAt: String(lead.created_at || new Date().toISOString()),
          responseTimeSeconds:
            typeof lead.response_time_seconds === 'number' ? lead.response_time_seconds : null,
        },
        existingReport: body.existingReport && typeof body.existingReport === 'object' ? body.existingReport : existingReport,
      });

      sendJson(res, 200, { ok: true, callReport: result.callReport, model: result.model });
      return;
    }

    if (pathname === '/api/pipeline/leads/call-report' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const callReport = body.callReport && typeof body.callReport === 'object' ? body.callReport : null;
      if (!leadId || !callReport) {
        sendJson(res, 400, { ok: false, error: 'leadId dan data callReport wajib diisi.' });
        return;
      }

      await sql`
        ALTER TABLE sales_os.pipeline_leads
          ADD COLUMN IF NOT EXISTS call_report JSONB NOT NULL DEFAULT '{}'::jsonb
      `.catch(() => {});

      const existingRows = await sql`
        SELECT id, tenant_id, owner_se_email, full_name
        FROM sales_os.pipeline_leads
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const lead = existingRows[0];
      if (!lead) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      if (!isWideRole && String(lead.owner_se_email || '').toLowerCase() !== user.email.toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'Anda tidak memiliki akses mengubah Call Report lead ini.' });
        return;
      }

      const payload = {
        ...callReport,
        updatedAt: new Date().toISOString(),
      };
      const jsonText = JSON.stringify(payload);
      const nextDomicile = String(callReport.domicile || '').trim();

      const updated = await sql`
        UPDATE sales_os.pipeline_leads
        SET call_report = (${jsonText}::text)::jsonb,
            domicile = COALESCE(NULLIF(${nextDomicile}, ''), domicile),
            updated_at = NOW()
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'LEAD_CALL_REPORT',
        targetId: leadId,
        summary: `${user.name} (${user.role}) memperbarui Call Report untuk "${lead.full_name}"`,
        details: { context: payload.interactionContext, status: payload.leadStatus },
      });

      const normalizedLead = updated[0] ? { ...updated[0], call_report: payload } : null;
      sendJson(res, 200, { ok: true, lead: normalizedLead, callReport: payload });
      return;
    }

    if (pathname === '/api/pipeline/leads/release-to-pool' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '');
      const reason = String(body.reason || 'Dilepas ke pool umum / tidak ada respons > 24 jam').trim();

      const existing = await sql`SELECT * FROM sales_os.pipeline_leads WHERE id = ${leadId} AND tenant_id = ${user.tenantId} LIMIT 1`;
      if (existing.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan atau bukan milik tenant Anda.' });
        return;
      }
      const lead = existing[0];
      const isManagerRelease = ['TL', 'SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const isOwnerRelease = String(lead.owner_se_email || '').trim().toLowerCase() === user.email.trim().toLowerCase();
      if (!isManagerRelease && !isOwnerRelease) {
        sendJson(res, 403, { ok: false, error: 'Anda hanya dapat melepas lead milik Anda sendiri ke Lead Pool.' });
        return;
      }

      const updated = await sql`
        UPDATE sales_os.pipeline_leads
        SET is_in_pool = true,
            pool_reason = ${reason},
            updated_at = NOW()
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'LEAD',
        targetId: leadId,
        summary: `${user.name} (${user.role}) mengembalikan lead "${lead.full_name}" ke Lead Pool (${reason})`,
        details: { reason, previousOwner: lead.owner_se_name },
      });

      sendJson(res, 200, { ok: true, lead: updated[0] });
      return;
    }

    if (pathname === '/api/pipeline/leads/call-report/ai-summarize' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const transcript = String(body.transcript || '').trim();
      const rawCtx = String(body.interactionContext || 'WhatsApp').trim();
      const interactionContext = (['Perkenalan', 'WhatsApp', 'Survei Lapangan', 'Lainnya'].includes(rawCtx)
        ? rawCtx
        : 'WhatsApp') as 'Perkenalan' | 'WhatsApp' | 'Survei Lapangan' | 'Lainnya';

      if (!leadId) {
        sendJson(res, 400, { ok: false, error: 'leadId wajib diisi.' });
        return;
      }
      if (!transcript || transcript.length < 3) {
        sendJson(res, 400, { ok: false, error: 'Cerita atau hasil rekaman minimal 3 karakter.' });
        return;
      }

      await sql`
        ALTER TABLE sales_os.pipeline_leads
          ADD COLUMN IF NOT EXISTS call_report JSONB NOT NULL DEFAULT '{}'::jsonb
      `.catch(() => {});

      const existingRows = await sql`
        SELECT id, tenant_id, owner_se_email, full_name, phone_wa, domicile, source, lead_origin,
               stage, payment_scheme, created_at, response_time_seconds, call_report
        FROM sales_os.pipeline_leads
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const lead = existingRows[0];
      if (!lead) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      if (!isWideRole && String(lead.owner_se_email || '').toLowerCase() !== user.email.toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'Anda tidak memiliki akses ke lead ini.' });
        return;
      }

      const existingReport =
        lead.call_report && typeof lead.call_report === 'object' ? lead.call_report : {};

      const result = await summarizeCallReportWithAi({
        transcript,
        interactionContext,
        lead: {
          fullName: String(lead.full_name || ''),
          phoneWa: String(lead.phone_wa || ''),
          domicile: String(lead.domicile || ''),
          source: String(lead.source || ''),
          leadOrigin: lead.lead_origin ? String(lead.lead_origin) : undefined,
          stage: String(lead.stage || ''),
          paymentScheme: String(lead.payment_scheme || ''),
          createdAt: String(lead.created_at || new Date().toISOString()),
          responseTimeSeconds:
            typeof lead.response_time_seconds === 'number' ? lead.response_time_seconds : null,
        },
        existingReport: body.existingReport && typeof body.existingReport === 'object' ? body.existingReport : existingReport,
      });

      sendJson(res, 200, { ok: true, callReport: result.callReport, model: result.model });
      return;
    }

    if (pathname === '/api/pipeline/leads/call-report' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const callReport = body.callReport && typeof body.callReport === 'object' ? body.callReport : null;
      if (!leadId || !callReport) {
        sendJson(res, 400, { ok: false, error: 'leadId dan data callReport wajib diisi.' });
        return;
      }

      await sql`
        ALTER TABLE sales_os.pipeline_leads
          ADD COLUMN IF NOT EXISTS call_report JSONB NOT NULL DEFAULT '{}'::jsonb
      `.catch(() => {});

      const existingRows = await sql`
        SELECT id, tenant_id, owner_se_email, full_name
        FROM sales_os.pipeline_leads
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const lead = existingRows[0];
      if (!lead) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      if (!isWideRole && String(lead.owner_se_email || '').toLowerCase() !== user.email.toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'Anda tidak memiliki akses mengubah Call Report lead ini.' });
        return;
      }

      const payload = {
        ...callReport,
        updatedAt: new Date().toISOString(),
      };
      const jsonText = JSON.stringify(payload);
      const nextDomicile = String(callReport.domicile || '').trim();

      const updated = await sql`
        UPDATE sales_os.pipeline_leads
        SET call_report = (${jsonText}::text)::jsonb,
            domicile = COALESCE(NULLIF(${nextDomicile}, ''), domicile),
            updated_at = NOW()
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'LEAD_CALL_REPORT',
        targetId: leadId,
        summary: `${user.name} (${user.role}) memperbarui Call Report untuk "${lead.full_name}"`,
        details: { context: payload.interactionContext, status: payload.leadStatus },
      });

      const normalizedLead = updated[0] ? { ...updated[0], call_report: payload } : null;
      sendJson(res, 200, { ok: true, lead: normalizedLead, callReport: payload });
      return;
    }

    // 4. GET PIPELINE LEADS (Terisolasi ketat untuk SE yang login & per Tenant; TL/SM/DIREKSI dapat melihat tim di tenantnya)
    if (pathname === '/api/pipeline/leads' && req.method === 'GET') {
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT'].includes(user.role);
      const isSuperadminAll = user.role === 'SUPERADMIN_IT' && !req.headers['x-tenant-id'];
      const mineOnly = parsedUrl.searchParams.get('mineOnly') === '1';
      const filterProjectId = String(parsedUrl.searchParams.get('projectId') || '').trim();
      if (!isSuperadminAll && user.tenantId) {
        await distributePoolHMinusOneLeads(user.tenantId).catch(() => 0);
      }

      const rawLeads = isSuperadminAll
        ? await sql`
            SELECT l.*,
              (
                SELECT row_to_json(a)
                FROM sales_os.lead_ai_analyses a
                WHERE a.lead_id = l.id
                ORDER BY a.created_at DESC
                LIMIT 1
              ) AS latest_analysis
            FROM sales_os.pipeline_leads l
            ORDER BY l.created_at DESC
          `
        : isWideRole
        ? await sql`
            SELECT l.*,
              (
                SELECT row_to_json(a)
                FROM sales_os.lead_ai_analyses a
                WHERE a.lead_id = l.id
                ORDER BY a.created_at DESC
                LIMIT 1
              ) AS latest_analysis
            FROM sales_os.pipeline_leads l
            WHERE l.tenant_id = ${user.tenantId}
            ORDER BY l.created_at DESC
          `
        : mineOnly
        ? await sql`
            SELECT l.*,
              (
                SELECT row_to_json(a)
                FROM sales_os.lead_ai_analyses a
                WHERE a.lead_id = l.id
                ORDER BY a.created_at DESC
                LIMIT 1
              ) AS latest_analysis
            FROM sales_os.pipeline_leads l
            WHERE l.tenant_id = ${user.tenantId}
              AND LOWER(l.owner_se_email) = LOWER(${user.email})
            ORDER BY l.created_at DESC
          `
        : await sql`
            SELECT l.*,
              (
                SELECT row_to_json(a)
                FROM sales_os.lead_ai_analyses a
                WHERE a.lead_id = l.id
                ORDER BY a.created_at DESC
                LIMIT 1
              ) AS latest_analysis
            FROM sales_os.pipeline_leads l
            WHERE l.tenant_id = ${user.tenantId}
              AND (
                l.owner_se_email = ${user.email}
                OR (l.is_in_pool = true AND ${!isExternalPartnerRole(user.role)}::boolean)
                OR (
                  ${user.role === 'SE'}::boolean
                  AND EXISTS (
                    SELECT 1 FROM sales_os.app_users pu
                    WHERE LOWER(pu.email) = LOWER(l.owner_se_email)
                      AND pu.tenant_id = l.tenant_id
                      AND LOWER(pu.supervisor_se_email) = LOWER(${user.email})
                  )
                )
              )
            ORDER BY l.created_at DESC
          `;
      const leads = filterProjectId
        ? (rawLeads as any[]).filter((l) => String(l.project_id || '') === filterProjectId)
        : rawLeads;

      // Lookup nama proyek dari projects_registry agar badge proyek di Pipeline selalu akurat
      const projectRegistryRows = await sql`
        SELECT project_id, project_name
        FROM sales_os.projects_registry
        WHERE tenant_id = ${user.tenantId}
      `.catch(() => [] as any[]);
      const projectNameById = new Map<string, string>();
      for (const pr of projectRegistryRows as any[]) {
        if (pr.project_id && pr.project_name) {
          projectNameById.set(String(pr.project_id), String(pr.project_name));
        }
      }

      // Lookup kode SE & TL dari app_users agar label Pipeline seragam: "nama lead (SE 001 Nefa - TL 001 Nefa)"
      const tenantStaffRows = await sql`
        SELECT LOWER(email) AS email_lower, name, role, COALESCE(staff_code, '') AS staff_code,
               LOWER(COALESCE(team_leader_email, '')) AS team_leader_email
        FROM sales_os.app_users
        WHERE tenant_id = ${user.tenantId}
      `.catch(() => [] as any[]);
      const staffByEmail = new Map<string, any>();
      for (const s of tenantStaffRows as any[]) {
        staffByEmail.set(String(s.email_lower || ''), s);
      }

      // Riwayat chat baru dibuka bila login sudah diverifikasi server (API masih memercayai header klien).
      const turnsByLead =
        process.env.WA_HISTORY_API === 'on' ? await getTurnsForLeads(leads as any[]).catch(() => new Map()) : new Map();
      const enrichedLeads = leads.map((l: any) => {
        const seEmail = String(l.owner_se_email || '').toLowerCase();
        const seUser = staffByEmail.get(seEmail);
        const tlEmail = String(seUser?.team_leader_email || '').toLowerCase();
        const tlUser = tlEmail ? staffByEmail.get(tlEmail) : null;
        let parsedCallReport: Record<string, unknown> = {};
        let rawCr: unknown = l.call_report;
        for (let i = 0; i < 2 && typeof rawCr === 'string'; i++) {
          try {
            rawCr = JSON.parse(rawCr);
          } catch {
            break;
          }
        }
        if (rawCr && typeof rawCr === 'object' && !Array.isArray(rawCr)) {
          parsedCallReport = rawCr as Record<string, unknown>;
        }
        return {
          ...l,
          project_name: l.project_id ? projectNameById.get(String(l.project_id)) || null : null,
          call_report: parsedCallReport,
          owner_se_code: String(seUser?.staff_code || ''),
          owner_tl_name: String(tlUser?.name || ''),
          owner_tl_code: String(tlUser?.staff_code || ''),
          chat_turns: turnsByLead.get(`${seEmail}|${l.phone_wa}`) || [],
          is_ai_analyzing: isLeadCurrentlyAnalyzing(String(l.id)),
        };
      });

      sendJson(res, 200, { ok: true, leads: enrichedLeads });
      return;
    }

    // 5. CREATE NEW LEAD + PERSONA + AI ANALYSIS
    if (pathname === '/api/pipeline/leads' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const fullName = String(body.fullName || '').trim();
      const phoneWa = normalizePhoneWa(String(body.phoneWa || ''));
      if (!phoneWa) {
        sendJson(res, 400, { ok: false, error: 'Nomor WhatsApp wajib diisi dengan format yang benar.' });
        return;
      }

      if (isExternalPartnerRole(user.role)) {
        const conflictLeads = await sql`
          SELECT owner_se_email, owner_se_name
          FROM sales_os.pipeline_leads
          WHERE tenant_id = ${user.tenantId}
            AND phone_wa = ${phoneWa}
            AND LOWER(owner_se_email) <> LOWER(${user.email})
            AND COALESCE(last_activity_at, created_at) >= NOW() - INTERVAL '30 days'
          ORDER BY created_at DESC
          LIMIT 1
        `;
        if (conflictLeads[0]) {
          sendJson(res, 409, {
            ok: false,
            error: `Konflik Proteksi 30 Hari: Nomor WhatsApp ini sudah ditangani aktif oleh ${conflictLeads[0].owner_se_name || conflictLeads[0].owner_se_email} dalam 30 hari terakhir.`,
          });
          return;
        }
      }

      const domicile = String(body.domicile || '').trim();
      const source = String(body.source || 'Input Manual SE').trim();
      const contentCode = String(body.contentCode || '').trim();
      const stage = (body.stage || 'NEW') as PipelineStageCode;
      const personaCode = (body.personaCode || 'P1') as PersonaCode;
      const personaProfile = (body.personaProfile || {}) as Record<string, string>;
      const unitInterest = String(body.unitInterest || PLAYBOOK_UNIT_CATALOG[0].label);
      const matchedUnit = PLAYBOOK_UNIT_CATALOG.find((u) => u.label === unitInterest);
      const unitPriceIdr = Number(body.unitPriceIdr || matchedUnit?.priceCashIdr || 650000000);
      const clusterInterest = matchedUnit?.cluster || String(body.clusterInterest || 'Nagoya');
      const paymentScheme = String(body.paymentScheme || 'KPR');
      const salesNotes = String(body.salesNotes || '').trim();
      const nextAction = String(body.nextAction || '').trim();
      const nextActionDate = body.nextActionDate == null || body.nextActionDate === '' ? null : String(body.nextActionDate);
      if (nextActionDate && !isValidPipelineDate(nextActionDate)) {
        sendJson(res, 400, { ok: false, error: 'Tanggal tindak lanjut tidak valid.' });
        return;
      }

      const bantEval = evaluatePlaybookBant(
        Number(body.bantB ?? 1),
        Number(body.bantA ?? 1),
        Number(body.bantN ?? 2),
        Number(body.bantT ?? 1)
      );

      const leadOrigin =
        /whatsapp inbound|baileys/i.test(source) || body.leadOrigin === 'WA_BAILEYS'
          ? 'WA_BAILEYS'
          : 'MANUAL';
      const lastCustomerMessage = String(body.lastCustomerMessage || '').trim();
      const lastSalesMessage = String(body.lastSalesMessage || '').trim();

      // Screening Kualitas Lead & Anti-Spam (DEV-26 / Blueprint F45)
      const screening = screenLeadQuality({
        fullName,
        phoneWa,
        source,
        messageText: lastCustomerMessage,
        domicile,
      });
      const leadQuality = screening.quality;
      const spamReason = screening.isSpam ? screening.reason : '';
      const isInPool = Boolean(body.isInPool) || false;
      const poolReason = String(body.poolReason || (isInPool ? 'Lead Baru Siap Diambil Alih' : '')).trim();

      // Kepatuhan UU PDP (Temuan T3 / F92): Deteksi Opt-Out pada pesan masuk & suppression list
      const customerOptedOut = isOptOutKeyword(lastCustomerMessage);
      const isSuppressed = (await isPhoneSuppressed(phoneWa, user.tenantId)) || customerOptedOut;
      const waConsent = customerOptedOut ? 'REVOKED' : isSuppressed ? 'REVOKED' : 'PENDING';

      if (customerOptedOut) {
        await addPhoneToSuppression({
          tenantId: user.tenantId,
          phoneNumber: phoneWa,
          leadName: fullName,
          reason: 'USER_OPT_OUT',
          notes: 'Konsumen mengirimkan kata kunci opt-out (STOP) pada pesan awal',
        });
      }

      // FinOps AIC Metering (Temuan T7 / F93): Verifikasi Saldo & Hard Budget Capping
      const wallet = await getTenantAicWallet(user.tenantId);
      if (wallet.isThrottled || wallet.balanceAic < 2) {
        sendJson(res, 402, {
          ok: false,
          error: 'INSUFFICIENT_AIC',
          message: 'Saldo AI Credit (AIC) telah habis. Layanan analisis generatif AI dihentikan sementara hingga top-up dilakukan.',
        });
        return;
      }

      // Jalankan Analisis AI (9router + Knowledge Terisolasi Per Proyek)
      const requestedProjectId = String(
        body.projectId ||
          req.headers['x-project-id'] ||
          user.projectId ||
          (user.tenantId === 'andara_rejo_makmur' ? 'the-park-sukoharjo' : 'default')
      ).trim();
      const [verifiedBanks, projectCtx] = await Promise.all([
        getVerifiedCompanyBankAccounts(user.tenantId),
        resolveProjectAiContext(user.tenantId, requestedProjectId),
      ]);
      const aiResult = await analyzeLeadWithAi({
        fullName,
        phoneWa,
        domicile,
        source,
        contentCode,
        stage,
        personaCode,
        personaProfile,
        unitInterest,
        paymentScheme,
        bantB: bantEval.b,
        bantA: bantEval.a,
        bantN: bantEval.n,
        bantT: bantEval.t,
        salesNotes,
        leadOrigin,
        lastCustomerMessage,
        lastSalesMessage,
        interactionCount: 1,
        seName: user.name,
        tenantId: user.tenantId,
        tenantName: projectCtx.tenantName,
        projectId: projectCtx.projectId,
        projectName: projectCtx.projectName,
        projectLocation: projectCtx.projectLocation,
        companyBankAccounts: verifiedBanks.length > 0 ? verifiedBanks : projectCtx.verifiedBanks,
        projectContext: projectCtx,
        isSuppressed,
        waConsent,
      });

      // Potong 2 AIC untuk analisis lead F45
      await deductAicFromWallet({
        tenantId: user.tenantId,
        featureId: 'F45',
        featureName: `Analisis AI Lead: ${fullName}`,
        amountAic: 2,
        tokensUsed: (aiResult.prompt_tokens || 0) + (aiResult.completion_tokens || 0),
      });

      const validityStatus =
        aiResult.clarity_status === 'PERLU_DILENGKAPI' ? 'PERLU_DILENGKAPI' : 'VALID';

      const finalBant = evaluatePlaybookBant(
        Number(body.bantB ?? aiResult.recommended_bant.b),
        Number(body.bantA ?? aiResult.recommended_bant.a),
        Number(body.bantN ?? aiResult.recommended_bant.n),
        Number(body.bantT ?? aiResult.recommended_bant.t)
      );

      const initialWrittenOffer =
        body.writtenOfferSent !== undefined
          ? Boolean(body.writtenOfferSent)
          : ['HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(stage);
      const initialBookingPaid =
        body.bookingFeePaid !== undefined
          ? Boolean(body.bookingFeePaid)
          : ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(stage);
      const initialDpVerified =
        body.dpOrSp3kVerified !== undefined
          ? Boolean(body.dpOrSp3kVerified)
          : stage === 'PPJB_AKAD';
      const initialAppointmentAt =
        ['APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(stage)
          ? new Date().toISOString()
          : null;
      const initialVisitedAt =
        ['VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(stage)
          ? new Date().toISOString()
          : null;

      const upserted = await sql`
        INSERT INTO sales_os.pipeline_leads (
          tenant_id, project_id, owner_se_email, owner_se_name, full_name, phone_wa, domicile, source, content_code,
          stage, validity_status, persona_code, persona_profile,
          bant_b, bant_a, bant_n, bant_t, bant_total, grade,
          cluster_interest, unit_interest, unit_price_idr, payment_scheme,
          written_offer_sent, booking_fee_paid, dp_or_sp3k_verified, appointment_at, visited_at,
          sales_notes, next_action, next_action_date, lead_origin, last_customer_message, last_sales_message, interaction_count,
          lead_quality, spam_reason, is_in_pool, pool_reason, last_activity_at
        ) VALUES (
          ${user.tenantId},
          ${projectCtx.projectId},
          ${user.email},
          ${user.name},
          ${fullName || `Prospek ${phoneWa.slice(-4)}`},
          ${phoneWa},
          ${domicile},
          ${source},
          ${contentCode},
          ${stage},
          ${validityStatus},
          ${personaCode},
          ${sql.json(personaProfile)},
          ${finalBant.b},
          ${finalBant.a},
          ${finalBant.n},
          ${finalBant.t},
          ${finalBant.total},
          ${finalBant.grade},
          ${clusterInterest},
          ${unitInterest},
          ${unitPriceIdr},
          ${paymentScheme},
          ${initialWrittenOffer},
          ${initialBookingPaid},
          ${initialDpVerified},
          ${initialAppointmentAt},
          ${initialVisitedAt},
          ${salesNotes},
          ${nextAction || aiResult.rekomendasi[0] || finalBant.seAction},
          ${nextActionDate},
          ${leadOrigin},
          ${lastCustomerMessage},
          ${lastSalesMessage},
          ${1},
          ${leadQuality},
          ${spamReason},
          ${isInPool},
          ${poolReason},
          NOW()
        )
        ON CONFLICT (tenant_id, owner_se_email, phone_wa) DO UPDATE SET
          full_name = EXCLUDED.full_name,
          domicile = EXCLUDED.domicile,
          source = EXCLUDED.source,
          content_code = EXCLUDED.content_code,
          stage = EXCLUDED.stage,
          validity_status = EXCLUDED.validity_status,
          persona_code = EXCLUDED.persona_code,
          persona_profile = EXCLUDED.persona_profile,
          bant_b = EXCLUDED.bant_b,
          bant_a = EXCLUDED.bant_a,
          bant_n = EXCLUDED.bant_n,
          bant_t = EXCLUDED.bant_t,
          bant_total = EXCLUDED.bant_total,
          grade = EXCLUDED.grade,
          cluster_interest = EXCLUDED.cluster_interest,
          unit_interest = EXCLUDED.unit_interest,
          unit_price_idr = EXCLUDED.unit_price_idr,
          payment_scheme = EXCLUDED.payment_scheme,
          written_offer_sent = COALESCE(sales_os.pipeline_leads.written_offer_sent, FALSE) OR EXCLUDED.written_offer_sent,
          booking_fee_paid = COALESCE(sales_os.pipeline_leads.booking_fee_paid, FALSE) OR EXCLUDED.booking_fee_paid,
          dp_or_sp3k_verified = COALESCE(sales_os.pipeline_leads.dp_or_sp3k_verified, FALSE) OR EXCLUDED.dp_or_sp3k_verified,
          appointment_at = COALESCE(sales_os.pipeline_leads.appointment_at, EXCLUDED.appointment_at),
          visited_at = COALESCE(sales_os.pipeline_leads.visited_at, EXCLUDED.visited_at),
          sales_notes = EXCLUDED.sales_notes,
          next_action = EXCLUDED.next_action,
          next_action_date = COALESCE(EXCLUDED.next_action_date, sales_os.pipeline_leads.next_action_date),
          lead_origin = EXCLUDED.lead_origin,
          lead_quality = EXCLUDED.lead_quality,
          spam_reason = EXCLUDED.spam_reason,
          is_in_pool = EXCLUDED.is_in_pool,
          pool_reason = EXCLUDED.pool_reason,
          last_activity_at = NOW(),
          updated_at = NOW()
        RETURNING *
      `;

      const leadRow = upserted[0];
      await syncPipelineLeadToUnitStatus(user.tenantId, unitInterest, stage);

      const analysisRow = await sql`
        INSERT INTO sales_os.lead_ai_analyses (
          lead_id, owner_se_email, skor, label, clarity_status, unclear_parts, ringkas,
          poin_kuat, poin_lemah, perlu_dicek_ulang, rekomendasi, recommended_persona,
          recommended_bant, followup_draft_message, model, prompt_tokens, completion_tokens
        ) VALUES (
          ${leadRow.id},
          ${user.email},
          ${aiResult.skor},
          ${aiResult.label},
          ${aiResult.clarity_status},
          ${sql.json(aiResult.unclear_parts as any)},
          ${aiResult.ringkas},
          ${sql.json(aiResult.poin_kuat as any)},
          ${sql.json(aiResult.poin_lemah as any)},
          ${sql.json(aiResult.perlu_dicek_ulang as any)},
          ${sql.json(aiResult.rekomendasi as any)},
          ${aiResult.recommended_persona},
          ${sql.json(aiResult.recommended_bant as any)},
          ${aiResult.followup_draft_message},
          ${aiResult.model},
          ${aiResult.prompt_tokens},
          ${aiResult.completion_tokens}
        )
        RETURNING *
      `;

      await recordAuditLog({
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'LEAD',
        targetId: String(leadRow.id),
        summary: `${user.name} (${user.role}) membuat lead baru "${leadRow.full_name}" (${leadRow.phone_wa}) - Kualitas: ${leadQuality}`,
        details: { lead: leadRow, screening },
      });

      sendJson(res, 201, {
        ok: true,
        lead: { ...leadRow, latest_analysis: analysisRow[0] },
      });
      return;
    }

    // 6. UPDATE LEAD (Tahap Pipeline, BANT, Persona, Catatan, Penawaran, Booking, Alasan Kalah)
    const patchMatch = pathname.match(/^\/api\/pipeline\/leads\/([0-9a-fA-F-]+)$/);
    if (patchMatch && req.method === 'PATCH') {
      const leadId = patchMatch[1];
      const body = await readJsonBody(req);

      const existingRows = await sql`
        SELECT * FROM sales_os.pipeline_leads WHERE id = ${leadId} LIMIT 1
      `;
      if (existingRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Data lead tidak ditemukan.' });
        return;
      }
      const prev = existingRows[0];
      if (prev.tenant_id && prev.tenant_id !== user.tenantId && user.role !== 'SUPERADMIN_IT') {
        sendJson(res, 403, { ok: false, error: 'Akses ditolak: Lead ini milik tenant lain.' });
        return;
      }
      let isSupervisedPartnerLead = false;
      if (user.role === 'SE' && prev.owner_se_email !== user.email) {
        const supCheck = await sql`
          SELECT 1 FROM sales_os.app_users
          WHERE LOWER(email) = LOWER(${String(prev.owner_se_email)})
            AND tenant_id = ${user.tenantId}
            AND LOWER(supervisor_se_email) = LOWER(${user.email})
          LIMIT 1
        `;
        isSupervisedPartnerLead = supCheck.length > 0;
      }
      if (prev.owner_se_email !== user.email && !isSupervisedPartnerLead && !['TL', 'SM', 'DIREKSI'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Akses ditolak: Lead ini milik SE lain.' });
        return;
      }

      const nextStage = String(body.stage ?? prev.stage) as PipelineStageCode;
      const nextActionDate = body.nextActionDate === undefined ? prev.next_action_date : body.nextActionDate === null || body.nextActionDate === '' ? null : String(body.nextActionDate);
      if (typeof nextActionDate === 'string' && !isValidPipelineDate(nextActionDate)) {
        sendJson(res, 400, { ok: false, error: 'Tanggal tindak lanjut tidak valid.' });
        return;
      }
      const nextLostReason = body.lostReason !== undefined ? String(body.lostReason) : prev.lost_reason;

      if (nextStage === 'CLOSED_LOST' && !nextLostReason) {
        sendJson(res, 400, {
          ok: false,
          error: 'Tahap Closed-Lost wajib memilih alasan kalah standar (Playbook §13.4).',
        });
        return;
      }

      const nextBant = evaluatePlaybookBant(
        Number(body.bantB ?? prev.bant_b),
        Number(body.bantA ?? prev.bant_a),
        Number(body.bantN ?? prev.bant_n),
        Number(body.bantT ?? prev.bant_t)
      );

      const nextUnitInterest = String(body.unitInterest ?? prev.unit_interest);
      const matchedUnit = PLAYBOOK_UNIT_CATALOG.find((u) => u.label === nextUnitInterest);
      const nextUnitPrice = Number(body.unitPriceIdr ?? matchedUnit?.priceCashIdr ?? prev.unit_price_idr);
      const nextCluster = matchedUnit?.cluster || String(body.clusterInterest ?? prev.cluster_interest);

      const nextFullName = String(body.fullName ?? prev.full_name).trim();
      const nextDomicile = String(body.domicile ?? prev.domicile).trim();
      const nextNotes = String(body.salesNotes ?? prev.sales_notes).trim();
      const nextPersona = (body.personaCode ?? prev.persona_code) as PersonaCode;
      const nextPersonaProfile = body.personaProfile ?? prev.persona_profile ?? {};
      const nextPaymentScheme = String(body.paymentScheme ?? prev.payment_scheme);

      const writtenOfferSent =
        body.writtenOfferSent !== undefined
          ? Boolean(body.writtenOfferSent)
          : ['HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(nextStage)
          ? true
          : Boolean(prev.written_offer_sent);

      const bookingFeePaid =
        body.bookingFeePaid !== undefined
          ? Boolean(body.bookingFeePaid)
          : ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(nextStage)
          ? true
          : Boolean(prev.booking_fee_paid);

      const dpVerified =
        body.dpOrSp3kVerified !== undefined
          ? Boolean(body.dpOrSp3kVerified)
          : nextStage === 'PPJB_AKAD'
          ? true
          : Boolean(prev.dp_or_sp3k_verified);

      const appointmentAt =
        nextStage === 'APPOINTMENT' && !prev.appointment_at
          ? new Date().toISOString()
          : prev.appointment_at;

      const visitedAt =
        ['VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(nextStage) &&
        !prev.visited_at
          ? new Date().toISOString()
          : prev.visited_at;

      // Jika data dilengkapi, tahap/unit/skema/BANT berubah, atau diminta reanalyze, jalankan AI lagi
      let validityStatus = String(prev.validity_status);
      let latestAnalysis = null;

      const nextProjectId = String(
        body.projectId ||
          prev.project_id ||
          req.headers['x-project-id'] ||
          user.projectId ||
          (user.tenantId === 'andara_rejo_makmur' ? 'the-park-sukoharjo' : 'default')
      ).trim();
      const projectIdChanged =
        body.projectId !== undefined && nextProjectId !== String(prev.project_id || '');

      const stageChanged = body.stage !== undefined && nextStage !== String(prev.stage);
      const unitOrSchemeChanged =
        (body.unitInterest !== undefined && nextUnitInterest !== String(prev.unit_interest)) ||
        (body.paymentScheme !== undefined && nextPaymentScheme !== String(prev.payment_scheme));
      const personaOrBantChanged =
        (body.personaCode !== undefined && nextPersona !== String(prev.persona_code)) ||
        nextBant.total !== Number(prev.bant_total);

      if (
        body.reanalyze ||
        projectIdChanged ||
        prev.validity_status === 'PERLU_DILENGKAPI' ||
        stageChanged ||
        unitOrSchemeChanged ||
        personaOrBantChanged ||
        body.salesNotes !== undefined ||
        body.fullName !== undefined ||
        body.domicile !== undefined
      ) {
        const nextSource = String(body.source ?? prev.source);
        const resolvedOrigin =
          prev.lead_origin === 'WA_BAILEYS' || /whatsapp inbound|baileys/i.test(nextSource)
            ? 'WA_BAILEYS'
            : 'MANUAL';

        const prevAnalysisRows = await sql`
          SELECT ringkas, rekomendasi, followup_draft_message
          FROM sales_os.lead_ai_analyses
          WHERE lead_id = ${leadId}
          ORDER BY created_at DESC
          LIMIT 1
        `;
        const prevAnalysis = prevAnalysisRows[0]
          ? {
              ringkas: String(prevAnalysisRows[0].ringkas || ''),
              rekomendasi: Array.isArray(prevAnalysisRows[0].rekomendasi)
                ? (prevAnalysisRows[0].rekomendasi as string[])
                : [],
              followup_draft_message: String(prevAnalysisRows[0].followup_draft_message || ''),
            }
          : undefined;

        // Kepatuhan UU PDP (Temuan T3 / F92): Deteksi Opt-Out pada update/chat baru
        const incomingOptOut = isOptOutKeyword(String(body.lastCustomerMessage || ''));
        const isSuppressed = (await isPhoneSuppressed(String(prev.phone_wa), user.tenantId)) || incomingOptOut;
        const nextWaConsent = incomingOptOut ? 'REVOKED' : isSuppressed ? 'REVOKED' : (prev.wa_consent || 'PENDING');

        if (incomingOptOut) {
          await addPhoneToSuppression({
            tenantId: user.tenantId,
            phoneNumber: String(prev.phone_wa),
            leadId: String(prev.id),
            leadName: nextFullName,
            reason: 'USER_OPT_OUT',
            notes: 'Konsumen mengirimkan kata kunci opt-out (STOP/Berhenti)',
          });
        }

        // FinOps AIC Metering (Temuan T7 / F93): Verifikasi Saldo & Hard Budget Capping
        const wallet = await getTenantAicWallet(user.tenantId);
        if (wallet.isThrottled || wallet.balanceAic < 2) {
          sendJson(res, 402, {
            ok: false,
            error: 'INSUFFICIENT_AIC',
            message: 'Saldo AI Credit (AIC) telah habis. Layanan analisis generatif AI dihentikan sementara hingga top-up dilakukan.',
          });
          return;
        }

        const [verifiedBanks, projectCtx] = await Promise.all([
          getVerifiedCompanyBankAccounts(user.tenantId),
          resolveProjectAiContext(user.tenantId, nextProjectId),
        ]);
        const aiResult = await analyzeLeadWithAi({
          fullName: nextFullName,
          phoneWa: String(prev.phone_wa),
          domicile: nextDomicile,
          source: nextSource,
          contentCode: String(body.contentCode ?? prev.content_code),
          stage: nextStage,
          personaCode: nextPersona,
          personaProfile: nextPersonaProfile,
          unitInterest: nextUnitInterest,
          paymentScheme: nextPaymentScheme,
          bantB: nextBant.b,
          bantA: nextBant.a,
          bantN: nextBant.n,
          bantT: nextBant.t,
          salesNotes: nextNotes,
          leadOrigin: resolvedOrigin,
          lastCustomerMessage: String(body.lastCustomerMessage ?? prev.last_customer_message ?? ''),
          lastSalesMessage: String(body.lastSalesMessage ?? prev.last_sales_message ?? ''),
          interactionCount: Number(prev.interaction_count || 1),
          turns: await getTurns(String(prev.owner_se_email).toLowerCase(), String(prev.phone_wa)).catch(() => []),
          seName: String(prev.owner_se_name || user.name),
          tenantId: user.tenantId,
          tenantName: projectCtx.tenantName,
          projectId: projectCtx.projectId,
          projectName: projectCtx.projectName,
          projectLocation: projectCtx.projectLocation,
          projectContext: projectCtx,
          isReanalyze: Boolean(body.reanalyze),
          previousAnalysis: prevAnalysis,
          companyBankAccounts: verifiedBanks.length > 0 ? verifiedBanks : projectCtx.verifiedBanks,
          isSuppressed,
          waConsent: nextWaConsent,
        });

        // Potong 2 AIC untuk analisis ulang / update F45
        await deductAicFromWallet({
          tenantId: user.tenantId,
          featureId: 'F45',
          featureName: `Re-Analisis AI Lead: ${nextFullName}`,
          amountAic: 2,
          tokensUsed: (aiResult.prompt_tokens || 0) + (aiResult.completion_tokens || 0),
        });

        validityStatus =
          aiResult.clarity_status === 'PERLU_DILENGKAPI' ? 'PERLU_DILENGKAPI' : 'VALID';

        const insertedAnalysis = await sql`
          INSERT INTO sales_os.lead_ai_analyses (
            lead_id, owner_se_email, skor, label, clarity_status, unclear_parts, ringkas,
            poin_kuat, poin_lemah, perlu_dicek_ulang, rekomendasi, recommended_persona,
            recommended_bant, followup_draft_message, reply_mode, reply_reason, strategy_note, reply_attachment, chat_score, chat_score_detail, model, prompt_tokens, completion_tokens
          ) VALUES (
            ${leadId},
            ${prev.owner_se_email},
            ${aiResult.skor},
            ${aiResult.label},
            ${aiResult.clarity_status},
            ${sql.json(aiResult.unclear_parts as any)},
            ${aiResult.ringkas},
            ${sql.json(aiResult.poin_kuat as any)},
            ${sql.json(aiResult.poin_lemah as any)},
            ${sql.json(aiResult.perlu_dicek_ulang as any)},
            ${sql.json(aiResult.rekomendasi as any)},
            ${aiResult.recommended_persona},
            ${sql.json(aiResult.recommended_bant as any)},
            ${aiResult.followup_draft_message},
            ${aiResult.reply_mode || null},
            ${aiResult.reply_reason || null},
            ${aiResult.strategy_note || null},
            ${aiResult.reply_attachment || null},
            ${aiResult.chat_score?.score ?? null},
            ${aiResult.chat_score ? sql.json(aiResult.chat_score as any) : null},
            ${aiResult.model},
            ${aiResult.prompt_tokens},
            ${aiResult.completion_tokens}
          )
          RETURNING *
        `;
        latestAnalysis = insertedAnalysis[0];
      }

      const nextLastSalesMessage = body.reanalyze
        ? ''
        : String(body.lastSalesMessage ?? prev.last_sales_message ?? '');

      const updatedRows = await sql`
        UPDATE sales_os.pipeline_leads
        SET project_id = ${nextProjectId},
            full_name = ${nextFullName},
            domicile = ${nextDomicile},
            source = ${String(body.source ?? prev.source)},
            content_code = ${String(body.contentCode ?? prev.content_code)},
            stage = ${nextStage},
            validity_status = ${validityStatus},
            persona_code = ${nextPersona},
            persona_profile = ${sql.json(nextPersonaProfile)},
            bant_b = ${nextBant.b},
            bant_a = ${nextBant.a},
            bant_n = ${nextBant.n},
            bant_t = ${nextBant.t},
            bant_total = ${nextBant.total},
            grade = ${nextBant.grade},
            cluster_interest = ${nextCluster},
            unit_interest = ${nextUnitInterest},
            unit_price_idr = ${nextUnitPrice},
            payment_scheme = ${nextPaymentScheme},
            written_offer_sent = ${writtenOfferSent},
            booking_fee_paid = ${bookingFeePaid},
            dp_or_sp3k_verified = ${dpVerified},
            appointment_at = ${appointmentAt},
            visited_at = ${visitedAt},
            sales_notes = ${nextNotes},
            next_action = ${String(body.nextAction ?? prev.next_action)},
            next_action_date = ${nextActionDate},
            last_sales_message = ${nextLastSalesMessage},
            lost_reason = ${nextLostReason || null},
            updated_at = NOW()
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;

      if (!latestAnalysis) {
        const lastRows = await sql`
          SELECT * FROM sales_os.lead_ai_analyses
          WHERE lead_id = ${leadId}
          ORDER BY created_at DESC
          LIMIT 1
        `;
        latestAnalysis = lastRows[0] || null;
      }

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'LEAD',
        targetId: leadId,
        summary: `${user.name} (${user.role}) memperbarui data lead "${nextFullName}" (Tahap: ${nextStage}, BANT: ${nextBant.total}/12)`,
        details: { stage: nextStage, bantTotal: nextBant.total, lostReason: nextLostReason },
      });
      await syncPipelineLeadToUnitStatus(user.tenantId, nextUnitInterest, nextStage);

      // Otomasi Kantong B Kreator saat lead beratribusi creator_code naik tahap (idempoten per lead + entry_type)
      const leadCreatorCode = String(updatedRows[0]?.creator_code || prev.creator_code || '').trim().toUpperCase();
      if (stageChanged && leadCreatorCode) {
        const pocketBMap: Record<string, { entryType: string; grossIdr: number; label: string }> = {
          QUALIFIED: { entryType: 'QL_BONUS', grossIdr: 50000, label: 'Bonus Lead Terkualifikasi (QL)' },
          VISITED: { entryType: 'VISIT_BONUS', grossIdr: 150000, label: 'Bonus Kunjungan Lokasi (Visit)' },
          PPJB_AKAD: { entryType: 'SOURCE_FEE', grossIdr: 1500000, label: 'Fee Sumber Penjualan (Akad)' },
        };
        const rule = pocketBMap[nextStage];
        if (rule) {
          try {
            const dup = await sql`
              SELECT id FROM sales_os.creator_ledger_entries
              WHERE tenant_id = ${user.tenantId} AND reference_id = ${leadId} AND entry_type = ${rule.entryType}
              LIMIT 1
            `;
            if (dup.length === 0) {
              const { taxIdr, netIdr } = calculatePph21Estimate(rule.grossIdr);
              await sql`
                INSERT INTO sales_os.creator_ledger_entries (
                  tenant_id, project_id, creator_code, pocket, entry_type,
                  reference_id, description, gross_amount_idr, tax_pph_idr, net_amount_idr, status
                ) VALUES (
                  ${user.tenantId}, ${String(prev.project_id || 'the-park-sukoharjo')}, ${leadCreatorCode}, 'B', ${rule.entryType},
                  ${leadId}, ${`${rule.label} · ${leadCreatorCode}`},
                  ${rule.grossIdr}, ${taxIdr}, ${netIdr}, ${nextStage === 'PPJB_AKAD' ? 'ACCRUED' : 'PENDING'}
                )
              `;
            }
          } catch (err) {
            console.warn('[Creator Kantong B] skip insert:', err);
          }
        }
      }

      // Sinkronisasi otomatis status Pipeline -> Dashboard Mitra (sales_os.referral_leads) + SLA respon SE
      const mappedReferralStatus =
        nextStage === 'PPJB_AKAD'
          ? 'AKAD_SELESAI'
          : ['BOOKING', 'DP_KPR_PROCESS'].includes(nextStage)
          ? 'BOOKING'
          : ['APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION'].includes(nextStage)
          ? 'SURVEI_LOKASI'
          : nextStage === 'CLOSED_LOST'
          ? 'BATAL'
          : 'TERDAFTAR';
      const isInternalResponder = !isExternalPartnerRole(user.role);
      await sql`
        UPDATE sales_os.referral_leads
        SET
          status = ${mappedReferralStatus},
          reward_status = CASE
            WHEN ${mappedReferralStatus} = 'AKAD_SELESAI' AND reward_status = 'PENDING_AKAD' THEN 'SIAP_CAIR'
            ELSE reward_status
          END,
          first_response_at = CASE
            WHEN ${isInternalResponder}::boolean AND first_response_at IS NULL THEN NOW()
            ELSE first_response_at
          END,
          lead_response_minutes = CASE
            WHEN ${isInternalResponder}::boolean AND first_response_at IS NULL
              THEN GREATEST(0, ROUND(EXTRACT(EPOCH FROM (NOW() - created_at)) / 60))::int
            ELSE lead_response_minutes
          END,
          sla_breach = CASE
            WHEN ${isInternalResponder}::boolean AND first_response_at IS NULL
              THEN (EXTRACT(EPOCH FROM (NOW() - created_at)) / 60) > 15
            ELSE sla_breach
          END,
          updated_at = NOW()
        WHERE lead_id = ${leadId}::uuid AND tenant_id = ${user.tenantId}
      `;

      sendJson(res, 200, {
        ok: true,
        lead: { ...updatedRows[0], latest_analysis: latestAnalysis },
      });
      return;
    }

    // 7. DELETE LEAD
    if (patchMatch && req.method === 'DELETE') {
      const leadId = patchMatch[1];
      const isManagerOrAdmin = ['TL', 'SM', 'SALES_MANAGER', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const deletedRows = isManagerOrAdmin
        ? await sql`DELETE FROM sales_os.pipeline_leads WHERE id = ${leadId} AND tenant_id = ${user.tenantId} RETURNING *`
        : await sql`DELETE FROM sales_os.pipeline_leads WHERE id = ${leadId} AND LOWER(owner_se_email) = LOWER(${user.email}) AND tenant_id = ${user.tenantId} RETURNING *`;

      if (deletedRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan atau bukan milik Anda.' });
        return;
      }

      todayTasksCache.clear();
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'DELETE',
        targetEntity: 'LEAD',
        targetId: leadId,
        summary: `${user.name} (${user.role}) menghapus data lead "${deletedRows[0].full_name}" (${deletedRows[0].phone_wa})`,
        details: deletedRows[0],
      });
      sendJson(res, 200, { ok: true, deletedId: leadId });
      return;
    }

    // 8. WHATSAPP BAILEYS ENDPOINTS (Terisolasi ketat per akun SE yang login)
    if (pathname === '/api/wa/status' && req.method === 'GET') {
      const status = await getWaStatusForSe(user.email, user.name);
      sendJson(res, 200, { ok: true, data: status });
      return;
    }

    if (pathname === '/api/wa/connect' && req.method === 'POST') {
      const { planCode } = await resolveEffectiveTenantPlan(user.tenantId);
      if (planCode === 'gold') {
        sendJson(res, 403, {
          ok: false,
          error: 'Automasi WhatsApp & AI Copilot tersedia mulai paket Platinum & Diamond. Upgrade paket di /transaksi.',
          planRequired: 'platinum',
        });
        return;
      }
      const body = await readJsonBody(req).catch(() => ({}));
      const conn = await startBaileysForSe(user.email, user.name, Boolean(body.forceFresh));
      const status = await getWaStatusForSe(user.email, user.name);
      sendJson(res, 200, { ok: true, connection: conn, data: status });
      return;
    }

    if (pathname === '/api/wa/disconnect' && req.method === 'POST') {
      await disconnectBaileysForSe(user.email);
      const status = await getWaStatusForSe(user.email, user.name);
      sendJson(res, 200, { ok: true, data: status });
      return;
    }

    // Webhook / Ingest Pesan Masuk ke Nomor WA SE (untuk integrasi Baileys & pengujian pesan masuk)
    if (pathname === '/api/wa/ingest-inbound' && req.method === 'POST') {
      const { planCode } = await resolveEffectiveTenantPlan(user.tenantId);
      if (planCode === 'gold') {
        sendJson(res, 403, {
          ok: false,
          error: 'Automasi WhatsApp & AI Copilot tersedia mulai paket Platinum & Diamond. Upgrade paket di /transaksi.',
          planRequired: 'platinum',
        });
        return;
      }
      const body = await readJsonBody(req);
      const messages = Array.isArray(body.messages)
        ? body.messages
        : [
            {
              contactPhone: body.contactPhone,
              contactName: body.contactName,
              messageText: body.messageText,
            },
          ];

      const results = [];
      for (const item of messages) {
        if (!item?.contactPhone || !item?.messageText) continue;
        const r = await processInboundWaMessageForSe({
          seEmail: user.email,
          seName: user.name,
          contactPhone: String(item.contactPhone),
          contactName: String(item.contactName || ''),
          messageText: String(item.messageText),
        });
        results.push(r);
      }

      const status = await getWaStatusForSe(user.email, user.name);
      sendJson(res, 200, { ok: true, processedCount: results.length, results, waStatus: status });
      return;
    }

    // Kirim Pesan Follow-Up Otomatis Langsung melalui Nomor WA SE yang Terhubung (Baileys)
    if (pathname === '/api/wa/send-message' && req.method === 'POST') {
      const { planCode } = await resolveEffectiveTenantPlan(user.tenantId);
      if (planCode === 'gold') {
        sendJson(res, 403, {
          ok: false,
          error: 'Automasi WhatsApp & AI Copilot tersedia mulai paket Platinum & Diamond. Upgrade paket di /transaksi.',
          planRequired: 'platinum',
        });
        return;
      }
      const body = await readJsonBody(req);
      const sendRes = await sendOutboundWaMessageForSe({
        seEmail: user.email,
        seName: user.name,
        contactPhone: String(body.contactPhone || ''),
        messageText: String(body.messageText || ''),
        attachmentKey: body.attachmentKey ? String(body.attachmentKey) : undefined,
      });
      if (!sendRes.sent) {
        const statusCode = sendRes.code === 'WA_NOT_CONNECTED' ? 409 : 400;
        sendJson(res, statusCode, { ok: false, ...sendRes });
        return;
      }
      sendJson(res, 200, { ok: true, ...sendRes });
      return;
    }

    // Catat Follow-Up / Balasan SE (ketika tombol Follow Up via WA ditekan)
    if (pathname === '/api/wa/record-reply' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const replyRes = await recordOutboundWaReplyForSe({
        seEmail: user.email,
        contactPhone: String(body.contactPhone || ''),
        messageText: String(body.messageText || ''),
      });
      sendJson(res, 200, { ok: true, ...replyRes });
      return;
    }

    // 9. FIELD OPS (ABSEN, GPS + FOTO, LOG PANGGILAN, LIVE TRACKING & RUTE STRAVA) -> REAL POSTGRESQL sales_os
    // Endpoint SSE real-time untuk SM memantau pergerakan SE (ala ShopeeFood)
    if (pathname === '/api/se/live-location/stream' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });

      const snapshot = Array.from(liveSeLocationsMap.values()).filter(
        (loc) => loc.tenantId === user.tenantId
      );
      res.write(`event: snapshot\ndata: ${JSON.stringify({ locations: snapshot })}\n\n`);

      let clients = liveLocationSseClients.get(user.tenantId);
      if (!clients) {
        clients = new Set();
        liveLocationSseClients.set(user.tenantId, clients);
      }
      clients.add(res);

      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(heartbeat);
          clients?.delete(res);
        }
      }, 25000);

      req.on('close', () => {
        clearInterval(heartbeat);
        clients?.delete(res);
      });
      return;
    }

    // Endpoint ringan in-memory untuk Live Location SE (ala WA Live Location, tanpa mengotori counter canvassing)
    if (pathname === '/api/se/live-location' && req.method === 'GET') {
      let locations = Array.from(liveSeLocationsMap.values()).filter(
        (loc) => loc.tenantId === user.tenantId
      );
      if (user.role === 'SM') {
        const supervisedRows = await sql`
          SELECT LOWER(email) AS email
          FROM sales_os.app_users
          WHERE tenant_id = ${user.tenantId}
            AND role = 'SE'
            AND is_active = TRUE
            AND LOWER(COALESCE(supervisor_email, '')) = LOWER(${user.email})
        `;
        const allowedSet = new Set(supervisedRows.map((r: any) => String(r.email)));
        locations = locations.filter((loc) => allowedSet.has(String(loc.seEmail || '').toLowerCase()));
      }
      sendJson(res, 200, { ok: true, locations });
      return;
    }

    if (pathname === '/api/se/live-location' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        sendJson(res, 400, { ok: false, error: 'Koordinat lat/lng tidak valid.' });
        return;
      }
      const accuracy = body.accuracy !== undefined ? Number(body.accuracy) : undefined;
      const heading =
        body.heading !== undefined && Number.isFinite(Number(body.heading))
          ? Number(body.heading)
          : undefined;
      const speedMps =
        body.speedMps !== undefined && Number.isFinite(Number(body.speedMps))
          ? Number(body.speedMps)
          : undefined;
      const source = String(body.source || 'WEB').slice(0, 24);
      const nowMs = Date.now();

      const entry: LiveSeLocationEntry = {
        tenantId: user.tenantId,
        seEmail: user.email.toLowerCase(),
        seName: user.name,
        role: user.role,
        lat,
        lng,
        accuracy,
        heading,
        speedMps,
        source,
        locationLabel: String(body.locationLabel || ''),
        updatedAt: new Date(nowMs).toLocaleTimeString('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        timestamp: nowMs,
      };
      liveSeLocationsMap.set(entry.seEmail, entry);
      broadcastLiveLocationSse(user.tenantId, 'location', entry);

      // Rekam jejak garis rute harian ala Strava ke PostgreSQL (filter akurasi buruk & throttle >= 15m atau >= 30s)
      const isGoodAccuracy = accuracy === undefined || !Number.isFinite(accuracy) || accuracy <= 80;
      if (isGoodAccuracy) {
        const trailKey = `${user.tenantId}:${entry.seEmail}`;
        const prev = lastPersistedTrailPointMap.get(trailKey);
        const movedKm = prev ? haversineDistanceKm(prev.lat, prev.lng, lat, lng) : 999;
        const elapsedMs = prev ? nowMs - prev.timestamp : 999_999;
        if (movedKm >= 0.015 || elapsedMs >= 30_000) {
          lastPersistedTrailPointMap.set(trailKey, { lat, lng, timestamp: nowMs });
          const todayWib = toWibDateStr(new Date(nowMs));
          sql`
            INSERT INTO sales_os.se_route_points (
              tenant_id, se_email, se_name, track_date, lat, lng, accuracy, speed_mps, heading, location_label, source
            ) VALUES (
              ${user.tenantId}::uuid,
              ${entry.seEmail},
              ${user.name},
              ${todayWib}::date,
              ${lat},
              ${lng},
              ${accuracy ?? null},
              ${speedMps ?? null},
              ${heading ?? null},
              ${entry.locationLabel},
              ${source}
            )
          `.catch(() => {
            /* non-blocking trail persistence */
          });
        }

        // Auto-checkpoint ke se_field_logs (TANPA mengotori counter canvassing manual):
        // 1) SE diam >= 5 menit di titik yang sama (radius <= 35m)
        // 2) Setiap 30 menit setelah SE melakukan Check-In
        const cpKey = `${user.tenantId}:${entry.seEmail}`;
        const cp = seAutoCheckpointStateMap.get(cpKey);
        if (!cp) {
          seAutoCheckpointStateMap.set(cpKey, {
            anchorLat: lat,
            anchorLng: lng,
            anchorAt: nowMs,
            lastPeriodicAt: nowMs,
            lastAutoRecordedAt: 0,
          });
        } else {
          const distFromAnchorKm = haversineDistanceKm(cp.anchorLat, cp.anchorLng, lat, lng);
          if (distFromAnchorKm > 0.035) {
            cp.anchorLat = lat;
            cp.anchorLng = lng;
            cp.anchorAt = nowMs;
            cp.stationaryLoggedAt = undefined;
          } else if (
            nowMs - cp.anchorAt >= 5 * 60 * 1000 &&
            (!cp.stationaryLoggedAt || nowMs - cp.stationaryLoggedAt >= 30 * 60 * 1000)
          ) {
            cp.stationaryLoggedAt = nowMs;
            cp.lastAutoRecordedAt = nowMs;
            const stayLabel = entry.locationLabel || `Koordinat ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            sql`
              INSERT INTO sales_os.se_field_logs (
                se_email, se_name, log_type, title, location_label, lat, lng, notes, payload
              ) VALUES (
                ${entry.seEmail},
                ${user.name},
                'GPS',
                'Berhenti ≥5 Menit di Lokasi',
                ${stayLabel},
                ${lat},
                ${lng},
                'Pencatatan otomatis: SE berada di titik ini selama ≥5 menit.',
                ${sql.json({ autoRecorded: true, reason: 'STATIONARY_5M' })}
              )
            `.catch(() => {});
          }

          if (
            nowMs - cp.lastPeriodicAt >= 30 * 60 * 1000 &&
            nowMs - cp.lastAutoRecordedAt >= 25 * 60 * 1000
          ) {
            cp.lastPeriodicAt = nowMs;
            cp.lastAutoRecordedAt = nowMs;
            const todayWibCp = toWibDateStr(new Date(nowMs));
            const periodicLabel = entry.locationLabel || `Koordinat ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            (async () => {
              const attRows = await sql`
                SELECT log_type FROM sales_os.se_field_logs
                WHERE LOWER(se_email) = ${entry.seEmail}
                  AND (created_at AT TIME ZONE 'Asia/Jakarta')::date = ${todayWibCp}::date
                  AND log_type IN ('CHECK_IN', 'CHECK_OUT')
                ORDER BY created_at DESC
                LIMIT 1
              `;
              if (attRows[0]?.log_type === 'CHECK_IN') {
                await sql`
                  INSERT INTO sales_os.se_field_logs (
                    se_email, se_name, log_type, title, location_label, lat, lng, notes, payload
                  ) VALUES (
                    ${entry.seEmail},
                    ${user.name},
                    'GPS',
                    'Checkpoint Berkala 30 Menit',
                    ${periodicLabel},
                    ${lat},
                    ${lng},
                    'Pencatatan otomatis berkala setiap 30 menit setelah absen.',
                    ${sql.json({ autoRecorded: true, reason: 'PERIODIC_30M' })}
                  )
                `;
              }
            })().catch(() => {});
          }
        }
      }

      sendJson(res, 200, { ok: true, location: entry });
      return;
    }

    // Riwayat Jejak Rute Strava-style & Pin Absen/Call/GPS (mendukung 1 SE atau SEMUA SE multi-warna)
    if (pathname === '/api/se/route-history' && req.method === 'GET') {
      const targetDate = String(
        parsedUrl.searchParams.get('date') || toWibDateStr(new Date())
      ).slice(0, 10);
      const requestedSe = String(parsedUrl.searchParams.get('seEmail') || '')
        .trim()
        .toLowerCase();
      const isAllMode =
        user.role !== 'SE' && (!requestedSe || requestedSe === 'all' || requestedSe === 'semua');
      const targetSe = user.role === 'SE' ? user.email.toLowerCase() : requestedSe;

      const computeStats = (pts: any[], evs: any[]) => {
        let dist = 0;
        for (let i = 1; i < pts.length; i += 1) {
          const d = haversineDistanceKm(
            Number(pts[i - 1].lat),
            Number(pts[i - 1].lng),
            Number(pts[i].lat),
            Number(pts[i].lng)
          );
          if (d < 5) dist += d;
        }
        const firstTs = pts[0]?.recorded_at ? new Date(pts[0].recorded_at).getTime() : 0;
        const lastTs = pts[pts.length - 1]?.recorded_at
          ? new Date(pts[pts.length - 1].recorded_at).getTime()
          : 0;
        const activeDurationMinutes =
          firstTs && lastTs && lastTs > firstTs ? Math.round((lastTs - firstTs) / 60000) : 0;
        const avgSpeedKmh =
          activeDurationMinutes > 0
            ? Math.round((dist / (activeDurationMinutes / 60)) * 10) / 10
            : 0;
        return {
          totalDistanceKm: Math.round(dist * 100) / 100,
          activeDurationMinutes,
          avgSpeedKmh,
          pointCount: pts.length,
          callCount: evs.filter((e: any) => e.log_type === 'CALL').length,
          gpsCount: evs.filter((e: any) => e.log_type === 'GPS').length,
          checkInCount: evs.filter((e: any) => e.log_type === 'CHECK_IN').length,
          checkOutCount: evs.filter((e: any) => e.log_type === 'CHECK_OUT').length,
        };
      };

      const allPoints = isAllMode
        ? await sql`
            SELECT LOWER(se_email) AS se_email, se_name, lat, lng, accuracy, speed_mps, heading, location_label, source, recorded_at
            FROM sales_os.se_route_points
            WHERE tenant_id = ${user.tenantId}::uuid
              AND track_date = ${targetDate}::date
            ORDER BY recorded_at ASC
            LIMIT 5000
          `
        : targetSe
        ? await sql`
            SELECT LOWER(se_email) AS se_email, se_name, lat, lng, accuracy, speed_mps, heading, location_label, source, recorded_at
            FROM sales_os.se_route_points
            WHERE tenant_id = ${user.tenantId}::uuid
              AND LOWER(se_email) = ${targetSe}
              AND track_date = ${targetDate}::date
            ORDER BY recorded_at ASC
            LIMIT 2500
          `
        : [];

      const allEvents = isAllMode
        ? await sql`
            SELECT id, LOWER(se_email) AS se_email, se_name, log_type, title, location_label, lat, lng,
                   duration_seconds, outcome, notes, created_at,
                   CASE
                     WHEN photo_data_url IS NOT NULL AND photo_data_url <> ''
                     THEN '/api/se/field-logs/' || id::text || '/photo'
                     ELSE NULL
                   END AS photo_data_url
            FROM sales_os.se_field_logs
            WHERE LOWER(se_email) IN (
                SELECT LOWER(email) FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}
              )
              AND (created_at AT TIME ZONE 'Asia/Jakarta')::date = ${targetDate}::date
            ORDER BY created_at ASC
          `
        : targetSe
        ? await sql`
            SELECT id, LOWER(se_email) AS se_email, se_name, log_type, title, location_label, lat, lng,
                   duration_seconds, outcome, notes, created_at,
                   CASE
                     WHEN photo_data_url IS NOT NULL AND photo_data_url <> ''
                     THEN '/api/se/field-logs/' || id::text || '/photo'
                     ELSE NULL
                   END AS photo_data_url
            FROM sales_os.se_field_logs
            WHERE LOWER(se_email) = ${targetSe}
              AND LOWER(se_email) IN (
                SELECT LOWER(email) FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}
              )
              AND (created_at AT TIME ZONE 'Asia/Jakarta')::date = ${targetDate}::date
            ORDER BY created_at ASC
          `
        : [];

      const seEmailsOrder: string[] = [];
      const seNamesMap = new Map<string, string>();
      for (const p of allPoints) {
        const em = String(p.se_email || '').toLowerCase();
        if (em && !seNamesMap.has(em)) {
          seEmailsOrder.push(em);
          seNamesMap.set(em, String(p.se_name || em.split('@')[0]));
        }
      }
      for (const ev of allEvents) {
        const em = String(ev.se_email || '').toLowerCase();
        if (em && !seNamesMap.has(em)) {
          seEmailsOrder.push(em);
          seNamesMap.set(em, String(ev.se_name || em.split('@')[0]));
        }
      }

      const trails = seEmailsOrder.map((em, idx) => {
        const pts = allPoints.filter((p: any) => String(p.se_email || '').toLowerCase() === em);
        const evs = allEvents.filter((e: any) => String(e.se_email || '').toLowerCase() === em);
        return {
          seEmail: em,
          seName: seNamesMap.get(em) || em,
          color: STRAVA_SE_PALETTE[idx % STRAVA_SE_PALETTE.length],
          points: pts,
          events: evs,
          stats: computeStats(pts, evs),
        };
      });

      const combinedStats = computeStats(allPoints, allEvents);
      if (isAllMode) {
        combinedStats.totalDistanceKm =
          Math.round(trails.reduce((acc, t) => acc + t.stats.totalDistanceKm, 0) * 100) / 100;
        combinedStats.activeDurationMinutes = trails.reduce(
          (max, t) => Math.max(max, t.stats.activeDurationMinutes),
          0
        );
      }

      sendJson(res, 200, {
        ok: true,
        date: targetDate,
        seEmail: isAllMode ? 'ALL' : targetSe,
        trails,
        points: allPoints,
        events: allEvents,
        stats: combinedStats,
      });
      return;
    }

    if (pathname.startsWith('/api/se/field-logs/') && pathname.endsWith('/photo') && req.method === 'GET') {
      const logId = decodeURIComponent(
        pathname.replace('/api/se/field-logs/', '').replace(/\/photo$/, '')
      ).trim();
      const rows = await sql`
        SELECT l.photo_data_url
        FROM sales_os.se_field_logs l
        WHERE l.id = ${logId}
          AND LOWER(l.se_email) IN (
            SELECT LOWER(email) FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}
          )
        LIMIT 1
      `;
      const dataUrl = String(rows[0]?.photo_data_url || '');
      if (!dataUrl) {
        sendJson(res, 404, { ok: false, error: 'Foto tidak ditemukan.' });
        return;
      }
      const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
      if (match) {
        const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
        const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': buf.length,
          'Cache-Control': 'private, max-age=86400',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        });
        res.end(buf);
        return;
      }
      sendJson(res, 400, { ok: false, error: 'Format foto tidak valid atau tidak didukung.' });
      return;
    }

    if (pathname === '/api/se/field-logs' && req.method === 'GET') {
      const isManagerRole = user.role !== 'SE';
      const isSmScoped = user.role === 'SM';
      const filterEmail = String(parsedUrl.searchParams.get('seEmail') || '').trim().toLowerCase();
      const [seMemberRows, rows] = await Promise.all([
        isSmScoped
          ? sql`
              SELECT email, name
              FROM sales_os.app_users
              WHERE tenant_id = ${user.tenantId}
                AND role = 'SE'
                AND is_active = TRUE
                AND LOWER(COALESCE(supervisor_email, '')) = LOWER(${user.email})
              ORDER BY name ASC
            `
          : sql`
              SELECT email, name
              FROM sales_os.app_users
              WHERE tenant_id = ${user.tenantId}
                AND role = 'SE'
                AND is_active = TRUE
              ORDER BY name ASC
            `,
        isManagerRole
          ? filterEmail
            ? sql`
                SELECT id, se_email, se_name, log_type, title, location_label,
                       lat, lng, duration_seconds, outcome, notes, created_at,
                       CASE WHEN photo_data_url IS NOT NULL AND photo_data_url <> ''
                            THEN '/api/se/field-logs/' || id::text || '/photo'
                            ELSE NULL END AS photo_data_url
                FROM sales_os.se_field_logs
                WHERE LOWER(se_email) = ${filterEmail}
                  AND LOWER(se_email) IN (
                    SELECT LOWER(email) FROM sales_os.app_users
                    WHERE tenant_id = ${user.tenantId}
                      ${isSmScoped ? sql`AND LOWER(COALESCE(supervisor_email, '')) = LOWER(${user.email})` : sql``}
                  )
                ORDER BY created_at DESC
                LIMIT 200
              `
            : sql`
                SELECT id, se_email, se_name, log_type, title, location_label,
                       lat, lng, duration_seconds, outcome, notes, created_at,
                       CASE WHEN photo_data_url IS NOT NULL AND photo_data_url <> ''
                            THEN '/api/se/field-logs/' || id::text || '/photo'
                            ELSE NULL END AS photo_data_url
                FROM sales_os.se_field_logs
                WHERE LOWER(se_email) IN (
                  SELECT LOWER(email) FROM sales_os.app_users
                  WHERE tenant_id = ${user.tenantId}
                    ${isSmScoped ? sql`AND LOWER(COALESCE(supervisor_email, '')) = LOWER(${user.email})` : sql``}
                )
                ORDER BY created_at DESC
                LIMIT 200
              `
          : sql`
              SELECT id, se_email, se_name, log_type, title, location_label,
                     lat, lng, duration_seconds, outcome, notes, created_at,
                     CASE WHEN photo_data_url IS NOT NULL AND photo_data_url <> ''
                          THEN '/api/se/field-logs/' || id::text || '/photo'
                          ELSE NULL END AS photo_data_url
              FROM sales_os.se_field_logs
              WHERE LOWER(se_email) = ${user.email.toLowerCase()}
              ORDER BY created_at DESC
              LIMIT 80
            `,
      ]);
      const seMembers = seMemberRows.map((u: any) => ({
        email: String(u.email).toLowerCase(),
        name: String(u.name),
      }));
      sendJson(res, 200, { ok: true, logs: rows, seMembers });
      return;
    }

    if (pathname === '/api/se/field-logs' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const photoDataUrl = String(body.photoDataUrl || '').trim();
      const notes = String(body.notes || '').trim();
      const rows = await sql`
        SELECT id, payload FROM sales_os.se_field_logs
        WHERE LOWER(se_email) = LOWER(${user.email})
          AND LOWER(log_type) IN ('attendance', 'checkin', 'absen')
          AND created_at >= CURRENT_DATE
        ORDER BY created_at DESC
        LIMIT 1
      `.catch(() => [] as any[]);
      if (!rows[0]) {
        sendJson(res, 404, { ok: false, error: 'Data absen hari ini tidak ditemukan.' });
        return;
      }
      const nextPayload = {
        ...(rows[0].payload && typeof rows[0].payload === 'object' ? rows[0].payload : {}),
        ...(photoDataUrl ? { photoDataUrl } : {}),
        editedAt: new Date().toISOString(),
      };
      const updated = await sql`
        UPDATE sales_os.se_field_logs
        SET photo_data_url = CASE WHEN ${photoDataUrl} <> '' THEN ${photoDataUrl} ELSE photo_data_url END,
            notes = CASE WHEN ${notes} <> '' THEN ${notes} ELSE notes END,
            payload = ${sql.json(nextPayload)}
        WHERE id = ${rows[0].id}
        RETURNING id, created_at
      `;
      todayTasksCache.clear();
      sendJson(res, 200, { ok: true, updated: updated[0] });
      return;
    }

    if (pathname === '/api/se/field-logs' && req.method === 'DELETE') {
      const deleted = await sql`
        DELETE FROM sales_os.se_field_logs
        WHERE LOWER(se_email) = LOWER(${user.email})
          AND LOWER(log_type) IN ('attendance', 'checkin', 'absen')
          AND created_at >= CURRENT_DATE
        RETURNING id
      `.catch(() => [] as any[]);
      todayTasksCache.clear();
      sendJson(res, 200, { ok: true, deletedCount: deleted.length });
      return;
    }

    if (pathname === '/api/se/field-logs' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const logType = String(body.logType || 'GPS').toUpperCase();
      const payload = (body.payload || {}) as Record<string, any>;
      const todayStr = toWibDateStr(new Date());

      const inserted = await sql`
        INSERT INTO sales_os.se_field_logs (
          se_email, se_name, log_type, title, location_label,
          lat, lng, photo_data_url, duration_seconds, outcome, notes, payload
        ) VALUES (
          ${user.email},
          ${user.name},
          ${logType},
          ${String(body.title || logType)},
          ${String(body.locationLabel || '')},
          ${body.lat !== undefined ? Number(body.lat) : null},
          ${body.lng !== undefined ? Number(body.lng) : null},
          ${body.photoDataUrl || payload?.photoDataUrl ? String(body.photoDataUrl || payload.photoDataUrl) : null},
          ${body.durationSeconds !== undefined ? Number(body.durationSeconds) : null},
          ${body.outcome ? String(body.outcome) : null},
          ${String(body.notes || '')},
          ${sql.json(payload)}
        )
        RETURNING *
      `;
      todayTasksCache.clear();

      // Sinkronkan otomatis ke counter Laporan Harian SE (Item 2 Telepon / Item 4 Canvassing manual saja)
      const isAutoRecorded = Boolean(payload?.autoRecorded);
      if (logType === 'CALL' || (logType === 'GPS' && !isAutoRecorded)) {
        const existing = await sql`
          SELECT * FROM sales_os.se_daily_notes
          WHERE se_email = ${user.email} AND report_date = ${todayStr}::date
          LIMIT 1
        `;
        const prev = existing[0] || {};
        const isConnectedCall =
          logType === 'CALL' &&
          !['TIDAK_ANGKAT', 'NOMOR_TIDAK_AKTIF'].includes(String(body.outcome || ''));

        const nextDial = Number(prev.dial_count || 0) + (logType === 'CALL' ? 1 : 0);
        const nextConnected =
          Number(prev.connected_call_count || 0) + (isConnectedCall ? 1 : 0);
        const nextCanvassing =
          Number(prev.canvassing_contacts || 0) + (logType === 'GPS' ? 1 : 0);

        await sql`
          INSERT INTO sales_os.se_daily_notes (
            se_email, report_date, dial_count, connected_call_count,
            canvassing_contacts, updated_at
          ) VALUES (
            ${user.email},
            ${todayStr}::date,
            ${nextDial},
            ${nextConnected},
            ${nextCanvassing},
            NOW()
          )
          ON CONFLICT (se_email, report_date) DO UPDATE SET
            dial_count = EXCLUDED.dial_count,
            connected_call_count = EXCLUDED.connected_call_count,
            canvassing_contacts = EXCLUDED.canvassing_contacts,
            updated_at = NOW()
        `;
      }

      sendJson(res, 201, { ok: true, log: inserted[0] });
      return;
    }

    // 10. RUTE HARIAN CANVASSING KUSTOM SE -> REAL POSTGRESQL sales_os
    if (pathname === '/api/se/routes' && req.method === 'GET') {
      const dayName = parsedUrl.searchParams.get('day') || 'Senin';
      const rows = await sql`
        SELECT waypoints, updated_at FROM sales_os.se_custom_routes
        WHERE se_email = ${user.email} AND day_name = ${dayName}
        LIMIT 1
      `;
      sendJson(res, 200, {
        ok: true,
        dayName,
        waypoints: rows[0]?.waypoints ?? null,
      });
      return;
    }

    if (pathname === '/api/se/routes' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const dayName = String(body.dayName || 'Senin');
      const waypoints = Array.isArray(body.waypoints) ? body.waypoints : [];
      await sql`
        INSERT INTO sales_os.se_custom_routes (se_email, day_name, waypoints, updated_at)
        VALUES (${user.email}, ${dayName}, ${sql.json(waypoints)}, NOW())
        ON CONFLICT (se_email, day_name) DO UPDATE SET
          waypoints = EXCLUDED.waypoints,
          updated_at = NOW()
      `;
      sendJson(res, 200, { ok: true, dayName, waypoints });
      return;
    }

    // 11. KALENDER KONTEN POSTING SYNC -> REAL POSTGRESQL sales_os
    if (pathname === '/api/se/content-posting' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const platform = String(body.platform || '').toLowerCase();
      const todayStr = toWibDateStr(new Date());

      const existing = await sql`
        SELECT * FROM sales_os.se_daily_notes
        WHERE se_email = ${user.email} AND report_date = ${todayStr}::date
        LIMIT 1
      `;
      const prev = existing[0] || {};
      const addReel = platform.includes('tiktok') || platform.includes('reels') ? 1 : 0;
      const addWa = platform.includes('whatsapp') || platform.includes('wa') ? 1 : 0;
      const addStory = !addReel && !addWa ? 1 : 0;

      await sql`
        INSERT INTO sales_os.se_daily_notes (
          se_email, report_date, posted_reels, posted_wa_status, posted_stories, updated_at
        ) VALUES (
          ${user.email},
          ${todayStr}::date,
          ${Number(prev.posted_reels || 0) + addReel},
          ${Number(prev.posted_wa_status || 0) + addWa},
          ${Number(prev.posted_stories || 0) + addStory},
          NOW()
        )
        ON CONFLICT (se_email, report_date) DO UPDATE SET
          posted_reels = EXCLUDED.posted_reels,
          posted_wa_status = EXCLUDED.posted_wa_status,
          posted_stories = EXCLUDED.posted_stories,
          updated_at = NOW()
      `;

      sendJson(res, 200, { ok: true });
      return;
    }

    // 11b. MULTI-PROJECT VISUAL KIT (BRAND KIT + LOGO KHUSUS PROYEK + FOTO REFERENSI POV)
    {
      const serveImageFile = (fileAbsPath: string, cacheControl = 'private, max-age=300') => {
        if (!fileAbsPath || !fsSync.existsSync(fileAbsPath)) {
          sendJson(res, 404, { ok: false, error: 'Berkas gambar tidak ditemukan.' });
          return;
        }
        const ext = path.extname(fileAbsPath).toLowerCase();
        const contentType =
          ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg';
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': cacheControl,
          'X-Content-Type-Options': 'nosniff',
        });
        fsSync.createReadStream(fileAbsPath).pipe(res);
      };

      const logoMatch = pathname.match(/^\/api\/projects\/([^/]+)\/brand-kit\/logo$/);
      if (logoMatch && req.method === 'GET') {
        const projectId = normalizeProjectId(decodeURIComponent(logoMatch[1]));
        const brandKit = await getProjectBrandKit(projectId);
        let logoAbs = brandKit.logoFilePath ? resolveProjectFilePath(brandKit.logoFilePath) : '';
        if (!logoAbs || !fsSync.existsSync(logoAbs)) {
          const fallback = path.resolve(process.cwd(), 'public', 'brand', 'logo-the-park.png');
          if (projectId === DEFAULT_PROJECT_ID && fsSync.existsSync(fallback)) logoAbs = fallback;
        }
        serveImageFile(logoAbs, 'no-store');
        return;
      }

      const brandKitMatch = pathname.match(/^\/api\/projects\/([^/]+)\/brand-kit$/);
      if (brandKitMatch) {
        const projectId = normalizeProjectId(decodeURIComponent(brandKitMatch[1]));
        const ownedBrandProject = await isProjectOwnedByTenant(user.tenantId, projectId);
        if (!ownedBrandProject) {
          sendJson(res, 403, { ok: false, error: 'Proyek bukan milik tenant Anda.' });
          return;
        }
        if (req.method === 'GET') {
          const brandKit = await getProjectBrandKit(projectId);
          sendJson(res, 200, {
            ok: true,
            projectId,
            isDefaultThePark: projectId === DEFAULT_PROJECT_ID && user.tenantId === 'andara_rejo_makmur',
            brandKit: {
              ...brandKit,
              logoUrl: brandKit.logoUrl || (brandKit.logoFilePath ? `/api/projects/${encodeURIComponent(projectId)}/brand-kit/logo` : ''),
            },
          });
          return;
        }
        if (req.method === 'PUT') {
          if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'DIGITAL_MARKETING', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
            sendJson(res, 403, { ok: false, error: 'Hanya Admin/DM/SM/IT/Direksi yang dapat mengubah Brand Kit proyek.' });
            return;
          }
          const body = await readJsonBody(req);
          let logoUrl = body.logoUrl !== undefined ? String(body.logoUrl || '') : undefined;
          // SEC-001: Jangan pernah menerima logoFilePath arbitrer dari body JSON klien.
          let logoFilePath: string | undefined = undefined;

          const logoBase64Raw = String(body.logoBase64 || '').trim();
          if (logoBase64Raw) {
            const cleanB64 = logoBase64Raw.includes(',') ? logoBase64Raw.split(',')[1] : logoBase64Raw;
            const logoBuffer = Buffer.from(cleanB64, 'base64');
            if (logoBuffer.length === 0) {
              sendJson(res, 400, { ok: false, error: 'Berkas logo kosong/tidak valid.' });
              return;
            }
            if (logoBuffer.length > 5 * 1024 * 1024) {
              sendJson(res, 400, { ok: false, error: 'Ukuran logo maksimal 5 MB.' });
              return;
            }
            const origName = String(body.logoFilename || 'logo.png').toLowerCase();
            let ext = path.extname(origName);
            if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
              ext = logoBuffer[0] === 0x89 ? '.png' : logoBuffer[0] === 0xff ? '.jpg' : '.png';
            }
            const logoDir = path.resolve(process.cwd(), 'public', 'brand', 'project-logos');
            await fs.mkdir(logoDir, { recursive: true });
            const prevBrandKit = await getProjectBrandKit(projectId);
            const slug = projectId.replace(/[^a-z0-9_-]/g, '_');
            const fileName = `proj_${slug}_logo_${Date.now()}${ext}`;
            const absPath = path.join(logoDir, fileName);
            await fs.writeFile(absPath, logoBuffer);
            const relPath = path.relative(process.cwd(), absPath).replace(/\\/g, '/');
            if (
              prevBrandKit.logoFilePath &&
              prevBrandKit.logoFilePath.replace(/\\/g, '/').startsWith('public/brand/project-logos/')
            ) {
              const prevAbs = resolveProjectFilePath(prevBrandKit.logoFilePath);
              if (prevAbs && prevAbs !== absPath) await fs.unlink(prevAbs).catch(() => {});
            }
            logoFilePath = relPath;
            logoUrl = `/api/projects/${encodeURIComponent(projectId)}/brand-kit/logo?v=${Date.now()}`;
          }

          const saved = await upsertProjectBrandKit(projectId, {
            ...(body.brandName !== undefined ? { brandName: String(body.brandName || '') } : {}),
            ...(body.tagline !== undefined ? { tagline: String(body.tagline || '') } : {}),
            ...(logoUrl !== undefined ? { logoUrl } : {}),
            ...(logoFilePath !== undefined ? { logoFilePath } : {}),
            ...(body.primaryHex !== undefined ? { primaryHex: String(body.primaryHex || '') } : {}),
            ...(body.accentHex !== undefined ? { accentHex: String(body.accentHex || '') } : {}),
            ...(body.whatsappNumber !== undefined ? { whatsappNumber: String(body.whatsappNumber || '') } : {}),
            ...(body.whatsappName !== undefined ? { whatsappName: String(body.whatsappName || '') } : {}),
            ...(body.instagramHandle !== undefined ? { instagramHandle: String(body.instagramHandle || '') } : {}),
            ...(body.galleryAddress !== undefined ? { galleryAddress: String(body.galleryAddress || '') } : {}),
            ...(body.priceSegment !== undefined ? { priceSegment: String(body.priceSegment || 'PREMIUM') as any } : {}),
          });
          sendJson(res, 200, {
            ok: true,
            projectId,
            brandKit: {
              ...saved,
              logoUrl: saved.logoUrl || (saved.logoFilePath ? `/api/projects/${encodeURIComponent(projectId)}/brand-kit/logo` : ''),
            },
          });
          return;
        }
      }

      const refFileMatch = pathname.match(/^\/api\/projects\/([^/]+)\/reference-assets\/file\/([^/]+)$/);
      if (refFileMatch && req.method === 'GET') {
        const fileName = path.basename(decodeURIComponent(refFileMatch[2]));
        if (!/^proj_[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(fileName)) {
          sendJson(res, 400, { ok: false, error: 'Nama berkas referensi tidak valid.' });
          return;
        }
        const abs = path.resolve(process.cwd(), 'public', 'brand', 'project-refs', fileName);
        serveImageFile(abs, 'private, max-age=86400');
        return;
      }

      const refLegacyMatch = pathname.match(/^\/api\/projects\/([^/]+)\/reference-assets\/legacy\/([^/]+)$/);
      if (refLegacyMatch && req.method === 'GET') {
        const fileName = path.basename(decodeURIComponent(refLegacyMatch[2]));
        if (!/^rv2-[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(fileName)) {
          sendJson(res, 400, { ok: false, error: 'Nama berkas referensi tidak valid.' });
          return;
        }
        const abs = path.resolve(process.cwd(), 'public', 'brand', 'ref-pack-v2', 'rv2', fileName);
        serveImageFile(abs, 'private, max-age=86400');
        return;
      }

      const refImageMatch = pathname.match(/^\/api\/projects\/([^/]+)\/reference-assets\/([^/]+)\/image$/);
      if (refImageMatch && req.method === 'GET') {
        const projectId = normalizeProjectId(decodeURIComponent(refImageMatch[1]));
        const assetId = decodeURIComponent(refImageMatch[2]);
        const asset = await getProjectReferenceAssetById(projectId, assetId);
        if (!asset) {
          sendJson(res, 404, { ok: false, error: 'Aset referensi tidak ditemukan.' });
          return;
        }
        serveImageFile(resolveProjectFilePath(asset.filePath), 'private, max-age=86400');
        return;
      }

      const refMatch = pathname.match(/^\/api\/projects\/([^/]+)\/reference-assets$/);
      if (refMatch) {
        const projectId = normalizeProjectId(decodeURIComponent(refMatch[1]));
        const ownedRefProject = await isProjectOwnedByTenant(user.tenantId, projectId);
        if (!ownedRefProject) {
          sendJson(res, 403, { ok: false, error: 'Proyek bukan milik tenant Anda.' });
          return;
        }
        if (req.method === 'GET') {
          const assets = await listProjectReferenceAssets(projectId);
          sendJson(res, 200, {
            ok: true,
            projectId,
            isDefaultThePark: projectId === DEFAULT_PROJECT_ID && user.tenantId === 'andara_rejo_makmur',
            assets,
          });
          return;
        }
        if (req.method === 'POST') {
          if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'DIGITAL_MARKETING', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
            sendJson(res, 403, { ok: false, error: 'Hanya Admin/DM/SM/IT/Direksi yang dapat mengunggah aset referensi proyek.' });
            return;
          }
          const body = await readJsonBody(req);
          const sceneZone = String(body.sceneZone || '').trim().toUpperCase() as ProjectSceneZone;
          if (!ALL_PROJECT_SCENE_ZONES.includes(sceneZone)) {
            sendJson(res, 400, {
              ok: false,
              error: `sceneZone harus salah satu dari: ${ALL_PROJECT_SCENE_ZONES.join(', ')}.`,
            });
            return;
          }
          const contentBase64Raw = String(body.contentBase64 || '').trim();
          if (!contentBase64Raw) {
            sendJson(res, 400, { ok: false, error: 'contentBase64 wajib diisi.' });
            return;
          }
          const cleanB64 = contentBase64Raw.includes(',') ? contentBase64Raw.split(',')[1] : contentBase64Raw;
          const fileBuffer = Buffer.from(cleanB64, 'base64');
          if (fileBuffer.length === 0) {
            sendJson(res, 400, { ok: false, error: 'Berkas kosong/tidak valid.' });
            return;
          }
          if (fileBuffer.length > 12 * 1024 * 1024) {
            sendJson(res, 400, { ok: false, error: 'Ukuran foto referensi maksimal 12 MB.' });
            return;
          }
          const origName = String(body.fileName || 'ref.jpg').toLowerCase();
          let ext = path.extname(origName);
          if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
            ext = fileBuffer[0] === 0x89 ? '.png' : fileBuffer[0] === 0x52 ? '.webp' : '.jpg';
          }
          const refDir = path.resolve(process.cwd(), 'public', 'brand', 'project-refs');
          await fs.mkdir(refDir, { recursive: true });
          const slug = projectId.replace(/[^a-z0-9_-]/g, '_');
          const fileName = `proj_${slug}_${sceneZone.toLowerCase()}_${Date.now()}${ext}`;
          const absPath = path.join(refDir, fileName);
          await fs.writeFile(absPath, fileBuffer);
          const relPath = path.relative(process.cwd(), absPath).replace(/\\/g, '/');
          const orientation = String(body.orientation || '').toLowerCase() === 'landscape' ? 'landscape' : 'portrait';
          const visualDna = await extractVisualDnaFromImage(absPath);
          const savedAsset = await addProjectReferenceAsset({
            projectId,
            sceneZone,
            fileName,
            filePath: relPath,
            publicUrl: `/api/projects/${encodeURIComponent(projectId)}/reference-assets/file/${encodeURIComponent(fileName)}`,
            extractedVisualDna: visualDna,
            orientation,
          });
          sendJson(res, 201, { ok: true, projectId, asset: savedAsset });
          return;
        }
      }

      const refItemMatch = pathname.match(/^\/api\/projects\/([^/]+)\/reference-assets\/([^/]+)$/);
      if (refItemMatch) {
        const projectId = normalizeProjectId(decodeURIComponent(refItemMatch[1]));
        const ownedItemProject = await isProjectOwnedByTenant(user.tenantId, projectId);
        if (!ownedItemProject) {
          sendJson(res, 403, { ok: false, error: 'Proyek bukan milik tenant Anda.' });
          return;
        }
        if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'DIGITAL_MARKETING', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
          sendJson(res, 403, { ok: false, error: 'Hanya Admin/DM/SM/IT/Direksi yang dapat mengubah/menghapus aset referensi proyek.' });
          return;
        }
        const assetId = decodeURIComponent(refItemMatch[2]);
        if (req.method === 'PATCH') {
          const body = await readJsonBody(req);
          const updated = await updateProjectReferenceAssetDna(
            projectId,
            assetId,
            String(body.extractedVisualDna || '')
          );
          if (!updated) {
            sendJson(res, 404, { ok: false, error: 'Aset referensi tidak ditemukan.' });
            return;
          }
          sendJson(res, 200, { ok: true, asset: updated });
          return;
        }
        if (req.method === 'DELETE') {
          const deleted = await deleteProjectReferenceAsset(projectId, assetId);
          if (!deleted) {
            sendJson(res, 404, { ok: false, error: 'Aset referensi tidak ditemukan.' });
            return;
          }
          if (deleted.filePath) {
            const abs = resolveProjectFilePath(deleted.filePath);
            if (abs.replace(/\\/g, '/').includes('/public/brand/project-refs/')) {
              await fs.unlink(abs).catch(() => {});
            }
          }
          sendJson(res, 200, { ok: true, deletedId: assetId });
          return;
        }
      }
    }

    // 12. KALENDER KONTEN UNIK PER SE + HERMES MEDIA WORKER -> REAL POSTGRESQL sales_os
    if (pathname.startsWith('/api/se/media/') && req.method === 'GET') {
      const fileName = path.basename(decodeURIComponent(pathname.replace('/api/se/media/', '')));
      const mediaRoot = path.resolve(MEDIA_OUTPUT_DIR);
      const filePath = path.resolve(mediaRoot, fileName);
      if (!filePath.startsWith(mediaRoot + path.sep) || !fsSync.existsSync(filePath)) {
        sendJson(res, 404, { ok: false, error: 'File media tidak ditemukan.' });
        return;
      }
      const stat = await fs.stat(filePath);
      const ext = path.extname(fileName).toLowerCase();
      const contentType =
        ext === '.mp4' ? 'video/mp4' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
      const range = req.headers.range;
      if (range && ext === '.mp4') {
        const match = String(range).match(/^bytes=(\d*)-(\d*)$/);
        if (!match) {
          res.writeHead(416, { 'Content-Range': `bytes */${stat.size}`, 'X-Content-Type-Options': 'nosniff' });
          res.end();
          return;
        }
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? parseInt(match[2], 10) : stat.size - 1;
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= stat.size) {
          res.writeHead(416, { 'Content-Range': `bytes */${stat.size}`, 'X-Content-Type-Options': 'nosniff' });
          res.end();
          return;
        }
        const safeEnd = Math.min(end, stat.size - 1);
        const chunksize = safeEnd - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${safeEnd}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunksize,
          'Content-Type': contentType,
          'X-Content-Type-Options': 'nosniff',
        });
        fsSync.createReadStream(filePath, { start, end: safeEnd }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Content-Type': contentType,
          'Accept-Ranges': 'bytes',
          'X-Content-Type-Options': 'nosniff',
        });
        fsSync.createReadStream(filePath).pipe(res);
      }
      return;
    }

    if (pathname === '/api/se/content-slots' && req.method === 'GET') {
      const projectId = normalizeProjectId(parsedUrl.searchParams.get('projectId'));
      const rows = await sql`
        SELECT slot_id, project_id, status, posted_url, day_number, slot_order, scheduled_time,
               funnel_stage, platform, format, title, brief, visual_prompt, caption,
               hashtags, cta, duration_seconds, persona_code, slide_deck,
               media_status, media_urls, media_error,
               target_media_count, hermes_job_ids, generated_at, updated_at
        FROM sales_os.se_content_slots
        WHERE se_email = ${user.email} AND project_id = ${projectId}
      `;
      sendJson(res, 200, { ok: true, projectId, slots: rows });
      return;
    }

    if (pathname === '/api/se/content-slots/generate-week' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = normalizeProjectId(body.projectId);
      const weekNumber = Math.max(1, Math.min(5, Number(body.weekNumber || 1)));
      const savedCount = await generateWeekSlotsForSe(user.email, user.name, weekNumber, projectId);
      const rows = await sql`
        SELECT slot_id, project_id, status, posted_url, day_number, slot_order, scheduled_time,
               funnel_stage, platform, format, title, brief, visual_prompt, caption,
               hashtags, cta, duration_seconds, persona_code, slide_deck,
               media_status, media_urls, media_error,
               target_media_count, hermes_job_ids, generated_at, updated_at
        FROM sales_os.se_content_slots
        WHERE se_email = ${user.email} AND project_id = ${projectId}
        ORDER BY day_number ASC, slot_order ASC
      `;
      sendJson(res, 200, { ok: true, projectId, weekNumber, savedCount, slots: rows });
      return;
    }

    if (pathname === '/api/se/content-slots/status' && req.method === 'GET') {
      const slotId = parsedUrl.searchParams.get('slotId') || '';
      const projectId = normalizeProjectId(parsedUrl.searchParams.get('projectId'));
      const { minutesOfDay } = getWibClock();
      const busyWindow = await getManualLock(minutesOfDay);
      const [rows, hermesHealth, queueCountRows, queueInfo] = await Promise.all([
        slotId
          ? sql`
              SELECT slot_id, project_id, status, posted_url, day_number, slot_order, scheduled_time,
                     funnel_stage, platform, format, title, brief, visual_prompt, caption,
                     hashtags, cta, duration_seconds, persona_code, slide_deck,
                     media_status, media_urls, media_error,
                     target_media_count, hermes_job_ids, generated_at, updated_at
              FROM sales_os.se_content_slots
              WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId}
              LIMIT 1
            `
          : Promise.resolve([]),
        getHermesHealth(),
        sql`
          SELECT COUNT(*)::int AS cnt
          FROM sales_os.media_render_queue
          WHERE status IN ('PENDING', 'PROCESSING')
        `.catch(() => [{ cnt: 0 }]),
        getQueuePositionInfo(user.email, slotId, projectId),
      ]);

      // Jika sudah auto-publish via Zernio tapi posted_url masih kosong/link profil, sinkronkan permalink spesifik
      const slotRow = rows[0] || null;
      if (slotRow && slotRow.status === 'SUDAH_POSTING') {
        const curUrl = String(slotRow.posted_url || '').trim();
        let needsPostUrlSync = !curUrl;
        if (curUrl) {
          try {
            const parsed = new URL(curUrl);
            needsPostUrlSync = parsed.pathname.split('/').filter(Boolean).length <= 1 && !parsed.search;
          } catch {
            needsPostUrlSync = true;
          }
        }
        if (needsPostUrlSync) {
          const logRows = await sql`
            SELECT payload FROM sales_os.se_field_logs
            WHERE se_email = ${user.email}
              AND log_type = 'CONTENT_POSTING'
              AND payload->>'slotId' = ${slotId}
              AND payload->>'postId' IS NOT NULL
            ORDER BY id DESC
            LIMIT 1
          `.catch(() => []);
          const p = logRows[0]?.payload as any;
          if (p?.postId && p?.platform) {
            const resolvedUrl = await fetchZernioPostUrl(
              Number(p.keyIndex || 0),
              String(p.postId),
              mapCalendarPlatformToZernio(String(p.platform))
            );
            if (resolvedUrl) {
              slotRow.posted_url = resolvedUrl;
              await sql`
                UPDATE sales_os.se_content_slots
                SET posted_url = ${resolvedUrl}, updated_at = NOW()
                WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId}
              `.catch(() => {});
            }
          }
        }
      }

      sendJson(res, 200, {
        ok: true,
        slot: slotRow,
        hermesHealth,
        busyWindow,
        globalQueuePending: Number(queueCountRows[0]?.cnt || 0),
        queueInfo,
      });
      return;
    }

    if (pathname === '/api/se/content-slots/init-day' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = normalizeProjectId(body.projectId);
      const { minutesOfDay, dayOfMonth, daysInMonth } = getWibClock();
      const dayNumber = Math.max(1, Math.min(daysInMonth, Number(body.dayNumber || dayOfMonth)));
      const targetDateStr = formatWibDateForDay(dayNumber);

      const existing = await sql`
        SELECT * FROM sales_os.se_content_slots
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND day_number = ${dayNumber}
        ORDER BY slot_order ASC
      `;

      if (existing.length >= 3 && existing[0]?.visual_prompt) {
        sendJson(res, 200, { ok: true, projectId, slots: existing, source: 'cache' });
        return;
      }

      const aiSlots = await generateUniqueDaySlotsWithAi(user.email, user.name, dayNumber, projectId);
      for (const s of aiSlots) {
        const slotId = `slot-d${dayNumber}-s${s.slotOrder}-sales_in_house`;
        await sql`
          INSERT INTO sales_os.se_content_slots (
            se_email, project_id, slot_id, status, posted_url, day_number, slot_order,
            scheduled_time, funnel_stage, platform, format, title, brief,
            visual_prompt, caption, hashtags, cta, duration_seconds,
            persona_code, slide_deck, media_status, report_date, updated_at
          ) VALUES (
            ${user.email}, ${projectId}, ${slotId}, 'SIAP', '', ${dayNumber}, ${s.slotOrder},
            ${s.scheduledTime}, ${s.funnelStage}, ${s.platform}, ${s.format},
            ${s.title}, ${s.brief}, ${s.visualPrompt}, ${s.caption},
            ${sql.json(s.hashtags)}, ${s.cta}, ${s.durationSeconds},
            ${s.personaCode || 'P1'}, ${sql.json(s.slideDeck || [])}, 'SCHEDULED', ${targetDateStr}::date, NOW()
          )
          ON CONFLICT (se_email, project_id, slot_id) DO UPDATE SET
            day_number = EXCLUDED.day_number,
            slot_order = EXCLUDED.slot_order,
            scheduled_time = EXCLUDED.scheduled_time,
            funnel_stage = EXCLUDED.funnel_stage,
            platform = EXCLUDED.platform,
            format = EXCLUDED.format,
            title = EXCLUDED.title,
            brief = EXCLUDED.brief,
            visual_prompt = EXCLUDED.visual_prompt,
            caption = EXCLUDED.caption,
            hashtags = EXCLUDED.hashtags,
            cta = EXCLUDED.cta,
            duration_seconds = EXCLUDED.duration_seconds,
            persona_code = EXCLUDED.persona_code,
            slide_deck = EXCLUDED.slide_deck,
            report_date = EXCLUDED.report_date,
            updated_at = NOW()
        `;
      }

      // Trigger hanya slot yang jamnya sudah jatuh tempo hari ini (jika dayNumber === dayOfMonth / tanggal hari ini)
      const savedRows = await sql`
        SELECT * FROM sales_os.se_content_slots
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND day_number = ${dayNumber}
        ORDER BY slot_order ASC
      `;

      // Non-blocking: jika ada 1 slot yang due sekarang di tanggal aktif hari ini, enqueue ke Hermes tanpa memblokir UI
      const dueSlot = savedRows.find(
        (r) => r.media_status === 'SCHEDULED' && isSlotDueNowWib(Number(r.slot_order), minutesOfDay)
      );
      if (dueSlot && dayNumber === dayOfMonth) {
        void (async () => {
          try {
            const enq = await enqueueSlotMediaViaHermes({
              seEmail: user.email,
              projectId,
              slotId: String(dueSlot.slot_id),
              format: String(dueSlot.format),
              funnelStage: String(dueSlot.funnel_stage || 'TOFU'),
              title: String(dueSlot.title),
              brief: String(dueSlot.brief),
              visualPrompt: String(dueSlot.visual_prompt),
              durationSeconds: Number(dueSlot.duration_seconds || 15),
              slideDeck: Array.isArray(dueSlot.slide_deck) ? dueSlot.slide_deck : undefined,
            });
            await sql`
              UPDATE sales_os.se_content_slots
              SET media_status = ${enq.ok ? 'GENERATING' : 'FAILED'},
                  target_media_count = ${enq.targetCount},
                  hermes_job_ids = ${sql.json(enq.jobs)},
                  media_error = ${enq.error || null},
                  updated_at = NOW()
              WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${dueSlot.slot_id}
            `;
          } catch {
            /* ignore */
          }
        })();
      }

      sendJson(res, 200, { ok: true, projectId, slots: savedRows, source: 'ai' });
      return;
    }

    if (pathname === '/api/se/content-slots/generate-media' && req.method === 'POST') {
      if (!SE_EMAILS.includes(user.email)) {
        sendJson(res, 403, { ok: false, error: 'Generate konten hanya untuk akun Sales Executive.' });
        return;
      }
      const { minutesOfDay } = getWibClock();
      const busyWindow = await getManualLock(minutesOfDay);
      if (busyWindow.busy) {
        sendJson(res, 423, {
          ok: false,
          busyWindow,
          error: busyWindow.reason,
        });
        return;
      }

      const body = await readJsonBody(req);
      const slotId = String(body.slotId || '');
      const projectId = normalizeProjectId(body.projectId);
      if (!slotId) {
        sendJson(res, 400, { ok: false, error: 'slotId wajib diisi.' });
        return;
      }

      // Guard 1: 1 SE hanya boleh menjalankan 1 kalender konten dalam satu waktu (fokus selesai dulu)
      const queueBefore = await getQueuePositionInfo(user.email, slotId, projectId);
      if (queueBefore.activeOtherSlotForUser) {
        const active = queueBefore.activeOtherSlotForUser;
        sendJson(res, 409, {
          ok: false,
          code: 'USER_ALREADY_GENERATING',
          activeSlot: active,
          queueInfo: queueBefore,
          error: `Anda masih memiliki proses generate yang sedang berjalan pada "${active.title}"${active.scheduledTime ? ` (${active.scheduledTime})` : ''}. Fokus selesaikan generate tersebut terlebih dahulu sebelum memulai kalender konten lain.`,
        });
        return;
      }

      // Guard 2: Cegah klik ganda / interupsi pada slot yang sama saat masih antri/berjalan
      const sameSlotActive = await sql`
        SELECT COUNT(*)::int AS cnt
        FROM sales_os.media_render_queue
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId} AND status IN ('PENDING', 'PROCESSING')
      `;
      if (Number(sameSlotActive[0]?.cnt || 0) > 0) {
        sendJson(res, 409, {
          ok: false,
          code: 'SLOT_ALREADY_IN_QUEUE',
          queueInfo: queueBefore,
          error: 'Proses generate untuk slot ini sedang berjalan / dalam antrean FIFO. Mohon tunggu hingga selesai.',
        });
        return;
      }

      const existing = await sql`
        SELECT * FROM sales_os.se_content_slots
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId}
        LIMIT 1
      `;
      const row = existing[0];
      const format = String(body.format || row?.format || 'Carousel Edukasi');
      const title = String(body.title || row?.title || (projectId === DEFAULT_PROJECT_ID ? 'Konten The Park Townhouse' : 'Konten Proyek'));
      const brief = String(body.brief || row?.brief || '');
      const visualPrompt = String(body.visualPrompt || row?.visual_prompt || brief);
      const durationSeconds = Number(body.durationSeconds ?? row?.duration_seconds ?? 15);

      const enq = await enqueueSlotMediaViaHermes({
        seEmail: user.email,
        projectId,
        slotId,
        format,
        funnelStage: String(body.funnelStage || row?.funnel_stage || 'TOFU'),
        title,
        brief,
        visualPrompt,
        durationSeconds,
        slideDeck: Array.isArray(body.slideDeck)
          ? body.slideDeck
          : Array.isArray(row?.slide_deck)
          ? row.slide_deck
          : undefined,
      });

      const queueAfter = await getQueuePositionInfo(user.email, slotId, projectId);

      const updated = await sql`
        INSERT INTO sales_os.se_content_slots (
          se_email, project_id, slot_id, format, title, brief, visual_prompt, duration_seconds,
          media_status, target_media_count, hermes_job_ids, media_urls, media_error, updated_at
        ) VALUES (
          ${user.email}, ${projectId}, ${slotId}, ${format}, ${title}, ${brief}, ${visualPrompt}, ${durationSeconds},
          ${enq.ok ? 'GENERATING' : 'FAILED'}, ${enq.targetCount}, ${sql.json(enq.jobs)}, '[]'::jsonb, ${enq.error || null}, NOW()
        )
        ON CONFLICT (se_email, project_id, slot_id) DO UPDATE SET
          format = EXCLUDED.format,
          title = EXCLUDED.title,
          brief = EXCLUDED.brief,
          visual_prompt = EXCLUDED.visual_prompt,
          duration_seconds = EXCLUDED.duration_seconds,
          media_status = EXCLUDED.media_status,
          target_media_count = EXCLUDED.target_media_count,
          hermes_job_ids = EXCLUDED.hermes_job_ids,
          media_urls = '[]'::jsonb,
          media_error = EXCLUDED.media_error,
          updated_at = NOW()
        RETURNING *
      `;

      sendJson(res, enq.ok ? 200 : 500, {
        ok: enq.ok,
        projectId,
        slot: updated[0],
        queueInfo: queueAfter,
        queuedBehindOthers: queueAfter.itemsAhead > 0,
        error: enq.error,
      });
      return;
    }

    if (pathname === '/api/se/content-slots/regenerate-brief' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const slotId = String(body.slotId || '');
      const projectId = normalizeProjectId(body.projectId);
      if (!slotId) {
        sendJson(res, 400, { ok: false, error: 'slotId wajib diisi.' });
        return;
      }
      const existing = await sql`
        SELECT day_number, slot_order FROM sales_os.se_content_slots
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId}
        LIMIT 1
      `;
      const dayNum = Number(existing[0]?.day_number || 1);
      const slotOrder = Number(existing[0]?.slot_order || 1);
      const aiSlots = await generateUniqueDaySlotsWithAi(user.email, user.name, dayNum, projectId);
      const picked = aiSlots.find((s) => s.slotOrder === slotOrder) || aiSlots[0];
      const updated = await sql`
        UPDATE sales_os.se_content_slots
        SET title = ${picked.title},
            brief = ${picked.brief},
            visual_prompt = ${picked.visualPrompt},
            caption = ${picked.caption},
            hashtags = ${sql.json(picked.hashtags)},
            cta = ${picked.cta},
            slide_deck = ${sql.json(picked.slideDeck || [])},
            updated_at = NOW()
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId}
        RETURNING *
      `;
      sendJson(res, 200, { ok: true, slot: updated[0], generated: picked });
      return;
    }

    if (pathname === '/api/se/content-slots' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const slotId = String(body.slotId || '');
      const projectId = normalizeProjectId(body.projectId);
      const status = String(body.status || 'SUDAH_POSTING');
      const postedUrl = String(body.postedUrl || '');
      if (!slotId) {
        sendJson(res, 400, { ok: false, error: 'slotId wajib diisi.' });
        return;
      }
      await sql`
        INSERT INTO sales_os.se_content_slots (se_email, project_id, slot_id, status, posted_url, updated_at)
        VALUES (${user.email}, ${projectId}, ${slotId}, ${status}, ${postedUrl}, NOW())
        ON CONFLICT (se_email, project_id, slot_id) DO UPDATE SET
          status = EXCLUDED.status,
          posted_url = EXCLUDED.posted_url,
          updated_at = NOW()
      `;
      sendJson(res, 200, { ok: true, projectId, slotId, status, postedUrl });
      return;
    }

    // =========================================================================
    // ZERNIO SOCIAL MEDIA INTEGRATION (Independen: Official per Proyek vs Pribadi SM/SE)
    // =========================================================================
    const getSocialStateSecret = (): string => {
      const secret = process.env.SOCIAL_OAUTH_STATE_SECRET || process.env.WA_ENCRYPTION_SECRET || process.env.SESSION_SECRET;
      if (!secret) {
        if (process.env.NODE_ENV === 'production') {
          throw new Error('SOCIAL_OAUTH_STATE_SECRET / WA_ENCRYPTION_SECRET wajib dikonfigurasi di produksi.');
        }
        return 'devos-social-oauth-state-key';
      }
      return secret;
    };
    const signSocialState = (payload: Record<string, unknown>): string => {
      const secret = getSocialStateSecret();
      const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
      const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
      return `${data}.${sig}`;
    };
    const verifySocialState = (token: string): Record<string, any> | null => {
      const parts = String(token || '').split('.');
      if (parts.length !== 2) return null;
      const [data, sig] = parts;
      const secret = getSocialStateSecret();
      const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
      if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        return null;
      }
      try {
        const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
        if (!parsed || Number(parsed.exp || 0) < Date.now()) return null;
        return parsed;
      } catch {
        return null;
      }
    };
    const escapeHtmlInline = (val: string): string =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    const resolveSocialOwner = async (trackRaw?: unknown, projectIdRaw?: unknown) => {
      const cleanTrack = String(trackRaw || '').trim().toUpperCase();
      const cleanProjectId = String(projectIdRaw || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const isSeOnly = String(user?.role || '').toUpperCase() === 'SE';
      if (!isSeOnly && cleanTrack === 'OFFICIAL' && cleanProjectId) {
        const owned = await sql`
          SELECT project_id FROM sales_os.projects_registry
          WHERE project_id = ${cleanProjectId} AND tenant_id = ${user.tenantId}
          LIMIT 1
        `;
        if (owned.length === 0) {
          throw new Error('CROSS_TENANT_PROJECT');
        }
        return {
          ownerKey: `official:${user.tenantId}:${cleanProjectId}`,
          scope: 'OFFICIAL' as const,
          profileName: `Official ${cleanProjectId}`,
        };
      }
      return {
        ownerKey: String(user?.email || '').trim().toLowerCase(),
        scope: 'PERSONAL' as const,
        profileName: String(user?.name || user?.email || 'SE'),
      };
    };

    const DEFAULT_SOCIAL_ACCOUNTS_PER_SE = 2;
    const SOCIAL_SLOT_ADDON_PRICE_IDR = 32_000; // ~$2 USD per akun tambahan
    const getSocialOwnerQuota = async (ownerKey: string, poolMax: number) => {
      const qRows = await sql`
        SELECT COALESCE(extra_slots, 0)::int AS extra_slots
        FROM sales_os.se_social_quotas
        WHERE owner_key = ${ownerKey}
        LIMIT 1
      `.catch(() => []);
      const extraSlots = Math.max(0, Number(qRows[0]?.extra_slots || 0));
      const effectiveMax = Math.min(Math.max(DEFAULT_SOCIAL_ACCOUNTS_PER_SE, poolMax), DEFAULT_SOCIAL_ACCOUNTS_PER_SE + extraSlots);
      return {
        baseMaxAccounts: DEFAULT_SOCIAL_ACCOUNTS_PER_SE,
        extraSlots,
        maxAccounts: effectiveMax,
      };
    };

    if (pathname === '/api/se/social/accounts' && req.method === 'GET') {
      const keys = getZernioKeys();
      let owner: Awaited<ReturnType<typeof resolveSocialOwner>>;
      try {
        owner = await resolveSocialOwner(
          parsedUrl.searchParams.get('track'),
          parsedUrl.searchParams.get('projectId')
        );
      } catch {
        sendJson(res, 403, { ok: false, error: 'Proyek bukan milik tenant Anda.' });
        return;
      }
      const poolMax = keys.length * ACCOUNTS_PER_KEY_LIMIT;
      const [rows, quota] = await Promise.all([
        sql`
          SELECT platform, zernio_key_index, zernio_profile_id, zernio_account_id, account_username, status, connected_at
          FROM sales_os.se_social_accounts
          WHERE se_email = ${owner.ownerKey} AND status = 'CONNECTED'
          ORDER BY connected_at ASC
        `,
        getSocialOwnerQuota(owner.ownerKey, poolMax),
      ]);
      sendJson(res, 200, {
        ok: true,
        scope: owner.scope,
        accounts: rows,
        maxAccounts: quota.maxAccounts,
        baseMaxAccounts: quota.baseMaxAccounts,
        extraSlots: quota.extraSlots,
        addonPriceIdr: SOCIAL_SLOT_ADDON_PRICE_IDR,
        poolMaxAccounts: poolMax,
        configuredKeysCount: keys.length,
        platforms: ZERNIO_PLATFORMS,
      });
      return;
    }

    if (pathname === '/api/se/social/buy-slot' && req.method === 'POST') {
      const body = await readJsonBody(req);
      let owner: Awaited<ReturnType<typeof resolveSocialOwner>>;
      try {
        owner = await resolveSocialOwner(body.track, body.projectId);
      } catch {
        sendJson(res, 403, { ok: false, error: 'Proyek bukan milik tenant Anda.' });
        return;
      }
      const slotCount = Math.max(1, Math.min(8, Math.round(Number(body.slotCount || 1))));
      const keys = getZernioKeys();
      const poolMax = Math.max(DEFAULT_SOCIAL_ACCOUNTS_PER_SE, keys.length * ACCOUNTS_PER_KEY_LIMIT);
      const quota = await getSocialOwnerQuota(owner.ownerKey, poolMax);
      const maxBuyable = Math.max(0, Math.min(8, poolMax) - quota.maxAccounts);
      if (maxBuyable <= 0) {
        sendJson(res, 400, { ok: false, error: 'Kapasitas maksimal slot akun sosial media sudah tercapai.' });
        return;
      }
      const finalCount = Math.min(slotCount, maxBuyable);
      const amountIdr = finalCount * SOCIAL_SLOT_ADDON_PRICE_IDR;
      const tenantRows = await sql`
        SELECT company_name, tax_npwp FROM sales_os.tenants WHERE tenant_id = ${user.tenantId} LIMIT 1
      `;
      const companyName = String(tenantRows[0]?.company_name || 'Developer Properti');
      const buyerNpwp = String(tenantRows[0]?.tax_npwp || '').trim() || undefined;
      const gateway = getActivePaymentGateway();
      const created = await gateway.createInvoice({
        tenantId: user.tenantId,
        projectId: String(body.projectId || user.projectId || 'the-park-sukoharjo'),
        invoiceType: 'SOCIAL_SLOT_ADDON',
        referenceCode: `SOCIAL-SLOT-${finalCount}`,
        description: `Tambah ${finalCount} Slot Akun Sosmed (~$2/akun · ${user.name || user.email})`,
        amountIdr,
        includePpn: true,
        buyerNpwp,
        extraSeats: finalCount,
        unitCode: owner.ownerKey,
        customerName: String(user.name || companyName),
        createdBy: user.email,
      });
      sendJson(res, 201, {
        ok: true,
        slotCount: finalCount,
        unitPriceIdr: SOCIAL_SLOT_ADDON_PRICE_IDR,
        amountIdr,
        invoice: created,
        checkoutPath: `/checkout/${encodeURIComponent(String(created.invoice_no))}`,
      });
      return;
    }

    if (pathname === '/api/se/social/connect' && req.method === 'GET') {
      const platformParam = String(parsedUrl.searchParams.get('platform') || '').toLowerCase() as ZernioPlatform;
      if (
        !['instagram', 'tiktok', 'facebook', 'youtube', 'twitter', 'threads', 'linkedin', 'pinterest'].includes(
          platformParam
        )
      ) {
        sendJson(res, 400, { ok: false, error: 'Platform social media tidak valid.' });
        return;
      }
      const keys = getZernioKeys();
      if (keys.length === 0) {
        sendJson(res, 500, { ok: false, error: 'ZERNIO_API_KEY belum dikonfigurasi di server.' });
        return;
      }

      let owner: Awaited<ReturnType<typeof resolveSocialOwner>>;
      try {
        owner = await resolveSocialOwner(
          parsedUrl.searchParams.get('track'),
          parsedUrl.searchParams.get('projectId')
        );
      } catch {
        sendJson(res, 403, { ok: false, error: 'Proyek bukan milik tenant Anda.' });
        return;
      }
      const existingRows = await sql`
        SELECT platform, zernio_key_index, zernio_profile_id
        FROM sales_os.se_social_accounts
        WHERE se_email = ${owner.ownerKey} AND status = 'CONNECTED'
      `;
      const allConnectedRows = await sql`
        SELECT zernio_key_index
        FROM sales_os.se_social_accounts
        WHERE status = 'CONNECTED'
      `;
      const existingSamePlatform = existingRows.find((r: any) => r.platform === platformParam);
      const quota = await getSocialOwnerQuota(owner.ownerKey, keys.length * ACCOUNTS_PER_KEY_LIMIT);
      if (!existingSamePlatform && existingRows.length >= quota.maxAccounts) {
        sendJson(res, 402, {
          ok: false,
          quotaExceeded: true,
          maxAccounts: quota.maxAccounts,
          addonPriceIdr: SOCIAL_SLOT_ADDON_PRICE_IDR,
          error: `Batas ${quota.maxAccounts} akun sosial media per SE sudah penuh. Beli slot tambahan Rp${SOCIAL_SLOT_ADDON_PRICE_IDR.toLocaleString('id-ID')} (~$2 USD)/akun untuk menautkan akun baru.`,
        });
        return;
      }

      // Susun kandidat keyIndex: jika reconnect platform yang sama, utamakan keyIndex lamanya dulu;
      // selain itu pilih keyIndex global yang jumlah koneksinya < ACCOUNTS_PER_KEY_LIMIT (2 koneksi/key).
      const candidateKeyIndices: number[] = [];
      if (existingSamePlatform) {
        candidateKeyIndices.push(Number(existingSamePlatform.zernio_key_index || 0));
      } else {
        for (let i = 0; i < keys.length; i++) {
          const usedOnKey = allConnectedRows.filter((r: any) => Number(r.zernio_key_index) === i).length;
          if (usedOnKey < ACCOUNTS_PER_KEY_LIMIT) {
            candidateKeyIndices.push(i);
          }
        }
        if (candidateKeyIndices.length === 0) {
          sendJson(res, 400, {
            ok: false,
            error: `Semua ${keys.length} API Key Zernio (${keys.length * ACCOUNTS_PER_KEY_LIMIT} slot koneksi) sudah penuh. Putuskan salah satu akun atau tambah API key baru.`,
          });
          return;
        }
      }

      const hostHeader = String(req.headers.host || 'localhost:3040');
      const proto = String(req.headers['x-forwarded-proto'] || (hostHeader.includes('localhost') || hostHeader.includes('127.0.0.1') ? 'http' : 'https'));
      const originBase = (process.env.PUBLIC_APP_URL && !hostHeader.includes('localhost') && !hostHeader.includes('127.0.0.1'))
        ? process.env.PUBLIC_APP_URL.replace(/\/+$/, '')
        : `${proto}://${hostHeader}`;

      let chosenKeyIndex = candidateKeyIndices[0];
      let authUrl = '';
      let lastErr: any = null;

      for (const candidateIdx of candidateKeyIndices) {
        try {
          const profileId =
            (existingSamePlatform && Number(existingSamePlatform.zernio_key_index) === candidateIdx
              ? existingSamePlatform.zernio_profile_id
              : null) || (await getOrCreateZernioProfile(candidateIdx, owner.ownerKey, owner.profileName));

          const callbackUrl = new URL(`${originBase}/api/se/social/callback`);
          callbackUrl.searchParams.set(
            'state',
            signSocialState({
              seEmail: owner.ownerKey,
              platform: platformParam,
              keyIndex: candidateIdx,
              profileId,
              origin: originBase,
              exp: Date.now() + 15 * 60 * 1000,
            })
          );

          authUrl = await getZernioConnectUrl({
            keyIndex: candidateIdx,
            profileId,
            platform: platformParam,
            redirectUrl: callbackUrl.toString(),
          });
          chosenKeyIndex = candidateIdx;
          break;
        } catch (err: any) {
          lastErr = err;
          const msg = String(err?.message || '').toLowerCase();
          const isQuotaOrLimit = /limit|quota|maximum|max|plan|upgrade|402|403|429/.test(msg);
          if (!isQuotaOrLimit && candidateIdx === candidateKeyIndices[candidateKeyIndices.length - 1]) {
            throw err;
          }
        }
      }

      if (!authUrl) {
        throw lastErr || new Error('Gagal mendapatkan URL koneksi Zernio dari seluruh pool API key.');
      }

      sendJson(res, 200, { ok: true, authUrl, platform: platformParam, keyIndex: chosenKeyIndex });
      return;
    }

    if (pathname === '/api/se/social/callback' && req.method === 'GET') {
      const verifiedState = verifySocialState(String(parsedUrl.searchParams.get('state') || ''));
      if (!verifiedState) {
        res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('State OAuth tidak valid atau sudah kedaluwarsa.');
        return;
      }
      const seEmail = String(verifiedState.seEmail || '').trim().toLowerCase();
      const platformParam = String(verifiedState.platform || '').toLowerCase();
      if (!ZERNIO_PLATFORMS.some((p: any) => String(p?.id || p).toLowerCase() === platformParam)) {
        res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Platform social media tidak valid.');
        return;
      }
      const keyIndex = Number(verifiedState.keyIndex || 0);
      const profileId = String(verifiedState.profileId || '');
      const allowedOrigin = String(verifiedState.origin || 'https://developerproperti.giivepro.com');
      let accountId = String(
        parsedUrl.searchParams.get('accountId') ||
          parsedUrl.searchParams.get('account_id') ||
          parsedUrl.searchParams.get('id') ||
          ''
      );
      let username = String(
        parsedUrl.searchParams.get('username') ||
          parsedUrl.searchParams.get('account_username') ||
          parsedUrl.searchParams.get('name') ||
          ''
      );

      if ((!accountId || !username) && profileId) {
        const remoteAccounts = await fetchZernioAccountsForProfile(keyIndex, profileId);
        const match =
          remoteAccounts.find((a) => String(a.platform).toLowerCase() === platformParam) ||
          remoteAccounts[remoteAccounts.length - 1];
        if (match) {
          if (!accountId) accountId = String(match._id);
          if (!username) username = String(match.username || match.displayName || platformParam);
        }
      }

      if (seEmail && platformParam && accountId) {
        await sql`
          INSERT INTO sales_os.se_social_accounts (
            se_email, platform, zernio_key_index, zernio_profile_id, zernio_account_id,
            account_username, status, connected_at, updated_at
          ) VALUES (
            ${seEmail}, ${platformParam}, ${keyIndex}, ${profileId}, ${accountId},
            ${username || platformParam}, 'CONNECTED', NOW(), NOW()
          )
          ON CONFLICT (se_email, platform) DO UPDATE SET
            zernio_key_index = EXCLUDED.zernio_key_index,
            zernio_profile_id = EXCLUDED.zernio_profile_id,
            zernio_account_id = EXCLUDED.zernio_account_id,
            account_username = EXCLUDED.account_username,
            status = 'CONNECTED',
            updated_at = NOW()
        `;
      }

      const safePlatform = escapeHtmlInline(platformParam.toUpperCase());
      const safeUsername = escapeHtmlInline(username);
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><title>Akun Sosmed Terhubung</title></head>
<body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#FBF9F5;color:#2C1E16;">
  <div style="background:#fff;border:1px solid #E8DFD1;border-radius:20px;padding:28px;max-width:420px;text-align:center;">
    <h2 style="margin:0 0 8px;">${accountId ? 'Akun Berhasil Terhubung!' : 'Koneksi Diproses'}</h2>
    <p style="font-size:14px;color:#6E5D52;margin:0 0 18px;">
      Platform <strong>${safePlatform}</strong> ${safeUsername ? `(@${safeUsername})` : ''} siap dipakai untuk posting 1-klik.
    </p>
    <button onclick="window.close(); window.location.href='/kalender';" style="background:#C2593F;color:#fff;border:none;border-radius:12px;padding:10px 18px;font-weight:700;cursor:pointer;">
      Kembali ke Kalender Konten
    </button>
  </div>
  <script>
    try {
      if (window.opener) {
        window.opener.postMessage({ type: 'ZERNIO_CONNECTED', platform: ${JSON.stringify(platformParam)}, username: ${JSON.stringify(username)} }, ${JSON.stringify(allowedOrigin)});
        setTimeout(() => window.close(), 900);
      } else {
        setTimeout(() => { window.location.href = '/kalender?social_connected=${encodeURIComponent(platformParam)}'; }, 1200);
      }
    } catch (e) {}
  </script>
</body></html>`);
      return;
    }

    if (pathname === '/api/se/social/accounts' && req.method === 'DELETE') {
      const platformParam = String(parsedUrl.searchParams.get('platform') || '').toLowerCase();
      if (!platformParam) {
        sendJson(res, 400, { ok: false, error: 'Parameter platform wajib diisi.' });
        return;
      }
      let owner: Awaited<ReturnType<typeof resolveSocialOwner>>;
      try {
        owner = await resolveSocialOwner(
          parsedUrl.searchParams.get('track'),
          parsedUrl.searchParams.get('projectId')
        );
      } catch {
        sendJson(res, 403, { ok: false, error: 'Proyek bukan milik tenant Anda.' });
        return;
      }
      await sql`
        DELETE FROM sales_os.se_social_accounts
        WHERE se_email = ${owner.ownerKey} AND platform = ${platformParam}
      `;
      sendJson(res, 200, { ok: true, platform: platformParam, scope: owner.scope });
      return;
    }

    if (pathname === '/api/se/content-slots/publish' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const slotId = String(body.slotId || '');
      const projectId = normalizeProjectId(body.projectId);
      if (!slotId) {
        sendJson(res, 400, { ok: false, error: 'slotId wajib diisi.' });
        return;
      }

      const slotRows = await sql`
        SELECT * FROM sales_os.se_content_slots
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId}
        LIMIT 1
      `;
      const row = slotRows[0];
      if (!row) {
        sendJson(res, 404, { ok: false, error: 'Slot konten tidak ditemukan di database.' });
        return;
      }

      const mediaUrls: string[] = Array.isArray(row.media_urls) ? row.media_urls : [];
      if (mediaUrls.length === 0) {
        sendJson(res, 400, { ok: false, error: 'Media konten belum siap. Generate media terlebih dahulu.' });
        return;
      }

      const requestedPlatformsRaw: string[] = Array.isArray(body.platforms) && body.platforms.length > 0
        ? body.platforms.map((p: unknown) => String(p || '').trim()).filter(Boolean)
        : [String(body.platform || row.platform || 'Instagram')];
      const targetPlatforms = Array.from(
        new Set(requestedPlatformsRaw.map((p) => mapCalendarPlatformToZernio(p)))
      );

      const owner = await resolveSocialOwner(body.track, body.projectId);
      const connectedRows = await sql`
        SELECT * FROM sales_os.se_social_accounts
        WHERE se_email = ${owner.ownerKey} AND status = 'CONNECTED'
      `;
      const matchedAccounts = targetPlatforms
        .map((tp) => connectedRows.find((a) => String(a.platform) === tp))
        .filter((a): a is NonNullable<typeof a> => Boolean(a));

      if (matchedAccounts.length === 0) {
        const firstTarget = targetPlatforms[0] || 'instagram';
        sendJson(res, 400, {
          ok: false,
          code: 'SOCIAL_NOT_CONNECTED',
          platform: firstTarget,
          scope: owner.scope,
          error: `Akun ${firstTarget.toUpperCase()} (${owner.scope === 'OFFICIAL' ? 'Official Proyek' : 'Pribadi'}) belum terhubung. Hubungkan akun Anda di menu "Akun Sosmed Terhubung".`,
        });
        return;
      }

      const hashtagsArr: string[] = Array.isArray(row.hashtags) ? row.hashtags : [];
      const fullContent = [
        String(row.caption || row.title || ''),
        String(row.cta || ''),
        hashtagsArr.join(' '),
      ]
        .filter((s) => s.trim().length > 0)
        .join('\n\n');

      const isVideo =
        String(row.format || '').toLowerCase().includes('reels') ||
        String(row.format || '').toLowerCase().includes('video') ||
        mediaUrls.some((u) => /\.mp4(\?|$)/i.test(u));

      const hostHeader = String(req.headers.host || 'developerproperti.giivepro.com');
      const proto = String(req.headers['x-forwarded-proto'] || 'https');
      const todayStr = toWibDateStr(new Date());
      const postingCat = isVideo ? 'REEL' : 'STORY';

      const publishResults: Array<{
        platform: string;
        username: string;
        postId: string;
        postUrl: string;
        status: string;
        error?: string;
      }> = [];

      for (const acc of matchedAccounts) {
        const plat = mapCalendarPlatformToZernio(String(acc.platform));
        try {
          const pubResult = await publishSlotViaZernio({
            keyIndex: Number(acc.zernio_key_index || 0),
            accountId: String(acc.zernio_account_id),
            platform: plat,
            content: fullContent,
            mediaUrls,
            isVideo,
            requestOrigin: `${proto}://${hostHeader}`,
          });
          const urlOut = pubResult.postUrl || '';
          publishResults.push({
            platform: plat,
            username: String(acc.account_username || ''),
            postId: pubResult.postId,
            postUrl: urlOut,
            status: pubResult.status,
          });
          await sql`
            INSERT INTO sales_os.se_field_logs (
              se_email, se_name, log_type, title, location_label, notes, payload
            ) VALUES (
              ${user.email}, ${user.name}, 'CONTENT_POSTING',
              ${`Auto-Publish ${plat.toUpperCase()} (${slotId})`},
              ${urlOut || `post:${pubResult.postId}`},
              ${`Diposting via Zernio ke @${acc.account_username || plat}`},
              ${sql.json({ slotId, platform: plat, postId: pubResult.postId, keyIndex: Number(acc.zernio_key_index || 0), postUrl: urlOut, postingCat, reportDate: todayStr })}
            )
          `.catch(() => {});
        } catch (err) {
          publishResults.push({
            platform: plat,
            username: String(acc.account_username || ''),
            postId: '',
            postUrl: '',
            status: 'failed',
            error: err instanceof Error ? err.message : 'Gagal memposting',
          });
        }
      }

      const succeeded = publishResults.filter((r) => r.status !== 'failed');
      if (succeeded.length === 0) {
        sendJson(res, 502, {
          ok: false,
          error: publishResults[0]?.error || 'Gagal memposting ke social media.',
          results: publishResults,
        });
        return;
      }

      const primary = succeeded.find((r) => r.postUrl) || succeeded[0];
      const finalPostUrl = primary.postUrl || '';

      await sql`
        UPDATE sales_os.se_content_slots
        SET status = 'SUDAH_POSTING',
            posted_url = CASE WHEN ${finalPostUrl} <> '' THEN ${finalPostUrl} ELSE posted_url END,
            updated_at = NOW()
        WHERE se_email = ${user.email} AND project_id = ${projectId} AND slot_id = ${slotId}
      `;

      sendJson(res, 200, {
        ok: true,
        slotId,
        platform: primary.platform,
        username: primary.username,
        postId: primary.postId,
        postUrl: finalPostUrl,
        status: 'SUDAH_POSTING',
        results: publishResults,
      });
      return;
    }

    // =========================================================================
    // CONTENT ANALYTICS MULTI-PLATFORM (SE & SM — READ-ONLY ZERNIO + AUDIT ENGINE)
    // =========================================================================
    if (
      (pathname === '/api/se/content-analytics' ||
        pathname === '/api/se/content-analytics/slots-map') &&
      req.method === 'GET'
    ) {
      const roleUpper = String(user?.role || '').toUpperCase();
      const canViewTeamOrOfficial = [
        'SM',
        'ADMIN',
        'DIREKSI',
        'IT',
        'SUPERADMIN',
        'SUPERADMIN_IT',
      ].includes(roleUpper);

      const requestedScope = String(parsedUrl.searchParams.get('scope') || '').toLowerCase();
      const trackParam = parsedUrl.searchParams.get('track');
      const projectIdParam = parsedUrl.searchParams.get('projectId');
      const platformParam = String(parsedUrl.searchParams.get('platform') || 'all').toLowerCase();
      const daysParam = Math.max(7, Math.min(365, Number(parsedUrl.searchParams.get('days') || 30)));
      const forceRefresh = parsedUrl.searchParams.get('refresh') === '1';

      let effectiveScope: 'PERSONAL' | 'OFFICIAL' | 'TEAM' = 'PERSONAL';
      let ownerKeys: string[] = [];

      if (requestedScope === 'team' && canViewTeamOrOfficial) {
        effectiveScope = 'TEAM';
      } else if (
        (requestedScope === 'official' || String(trackParam || '').toUpperCase() === 'OFFICIAL') &&
        canViewTeamOrOfficial &&
        projectIdParam
      ) {
        const owner = await resolveSocialOwner('OFFICIAL', projectIdParam);
        effectiveScope = owner.scope;
        ownerKeys = [owner.ownerKey];
      } else {
        effectiveScope = 'PERSONAL';
        ownerKeys = [String(user?.email || '').trim().toLowerCase()];
      }

      const accRows =
        effectiveScope === 'TEAM'
          ? await sql`
              SELECT sa.se_email, sa.platform, sa.zernio_key_index, sa.zernio_profile_id, sa.zernio_account_id, sa.account_username
              FROM sales_os.se_social_accounts sa
              WHERE sa.status = 'CONNECTED'
                AND (
                  sa.se_email LIKE ${`official:${user.tenantId}:%`}
                  OR LOWER(sa.se_email) IN (
                    SELECT LOWER(email) FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}
                  )
                )
              ORDER BY sa.connected_at ASC
            `
          : await sql`
              SELECT se_email, platform, zernio_key_index, zernio_profile_id, zernio_account_id, account_username
              FROM sales_os.se_social_accounts
              WHERE se_email = ANY(${ownerKeys}) AND status = 'CONNECTED'
              ORDER BY connected_at ASC
            `;

      const accounts: SocialAccountBinding[] = accRows.map((r: any) => ({
        se_email: String(r.se_email || '').toLowerCase(),
        platform: String(r.platform || 'instagram').toLowerCase(),
        zernio_key_index: Number(r.zernio_key_index || 0),
        zernio_profile_id: String(r.zernio_profile_id || ''),
        zernio_account_id: String(r.zernio_account_id || ''),
        account_username: r.account_username ? String(r.account_username) : '',
      }));

      const relevantOwners = Array.from(
        new Set(
          [
            ...ownerKeys,
            ...accounts.map((a) => a.se_email),
            String(user?.email || '').trim().toLowerCase(),
          ].filter(Boolean)
        )
      );

      const slotRows =
        effectiveScope === 'TEAM'
          ? await sql`
              SELECT cs.se_email, cs.slot_id, cs.title, cs.funnel_stage, cs.format, cs.platform, cs.posted_url, cs.status
              FROM sales_os.se_content_slots cs
              WHERE (cs.status = 'SUDAH_POSTING' OR cs.posted_url IS NOT NULL)
                AND LOWER(cs.se_email) IN (
                  SELECT LOWER(email) FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}
                )
              ORDER BY cs.updated_at DESC
              LIMIT 500
            `
          : await sql`
              SELECT se_email, slot_id, title, funnel_stage, format, platform, posted_url, status
              FROM sales_os.se_content_slots
              WHERE LOWER(se_email) = ANY(${relevantOwners})
              ORDER BY updated_at DESC
              LIMIT 300
            `;

      const slots: SlotMetadataBinding[] = slotRows.map((r: any) => ({
        se_email: String(r.se_email || '').toLowerCase(),
        slot_id: String(r.slot_id || ''),
        title: r.title ? String(r.title) : null,
        funnel_stage: r.funnel_stage ? String(r.funnel_stage) : null,
        format: r.format ? String(r.format) : null,
        platform: r.platform ? String(r.platform) : null,
        posted_url: r.posted_url ? String(r.posted_url) : null,
        status: r.status ? String(r.status) : null,
      }));

      const logRows =
        effectiveScope === 'TEAM'
          ? await sql`
              SELECT fl.se_email, fl.se_name, fl.location_label, fl.payload
              FROM sales_os.se_field_logs fl
              WHERE fl.log_type = 'CONTENT_POSTING'
                AND LOWER(fl.se_email) IN (
                  SELECT LOWER(email) FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}
                )
              ORDER BY fl.created_at DESC
              LIMIT 500
            `
          : await sql`
              SELECT se_email, se_name, location_label, payload
              FROM sales_os.se_field_logs
              WHERE log_type = 'CONTENT_POSTING' AND LOWER(se_email) = ANY(${relevantOwners})
              ORDER BY created_at DESC
              LIMIT 200
            `;

      const ownerLabels: Record<string, string> = {};
      if (user?.email && user?.name) {
        ownerLabels[String(user.email).toLowerCase()] = String(user.name);
      }
      const fieldLogs: FieldLogPostLink[] = logRows.map((r: any) => {
        const email = String(r.se_email || '').toLowerCase();
        if (email && r.se_name && !ownerLabels[email]) {
          ownerLabels[email] = String(r.se_name);
        }
        const p = r.payload && typeof r.payload === 'object' ? r.payload : {};
        return {
          se_email: email,
          se_name: r.se_name ? String(r.se_name) : null,
          slotId: p.slotId ? String(p.slotId) : undefined,
          postId: p.postId ? String(p.postId) : undefined,
          postUrl: p.postUrl ? String(p.postUrl) : r.location_label ? String(r.location_label) : undefined,
          platform: p.platform ? String(p.platform) : undefined,
          keyIndex: p.keyIndex !== undefined ? Number(p.keyIndex) : undefined,
        };
      });

      const payload = await buildContentAnalyticsPayload({
        scope: effectiveScope,
        platformFilter: platformParam,
        days: daysParam,
        forceRefresh,
        accounts,
        slots,
        fieldLogs,
        ownerLabels,
      });

      if (pathname === '/api/se/content-analytics/slots-map') {
        sendJson(res, 200, {
          ok: true,
          scope: payload.scope,
          syncedAt: payload.syncedAt,
          fromCache: payload.fromCache,
          slotMetricsMap: payload.slotMetricsMap,
        });
        return;
      }

      sendJson(res, 200, payload);
      return;
    }

    // 14. UNIT INVENTORY STATE MACHINE & QUOTES (F67, F68, F69)
    if (pathname === '/api/units' && req.method === 'GET') {
      const projectId = parsedUrl.searchParams.get('projectId') || undefined;
      const units = await listUnits(user.tenantId, projectId);
      sendJson(res, 200, { ok: true, data: units });
      return;
    }

    if (pathname === '/api/units/sync' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi/IT yang dapat menyinkronkan unit ke server.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || '').trim();
      const units = Array.isArray(body.units) ? body.units.slice(0, 500) : [];
      if (!projectId || units.length === 0) {
        sendJson(res, 400, { ok: false, error: 'projectId dan units wajib diisi.' });
        return;
      }
      const projectRows = await sql`
        SELECT project_id FROM sales_os.projects_registry
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        LIMIT 1
      `;
      if (projectRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Proyek tidak terdaftar untuk akun Anda.' });
        return;
      }
      const statusMap: Record<string, string> = {
        tersedia: 'available',
        available: 'available',
        hold: 'hold',
        booking: 'booked',
        booked: 'booked',
        terjual: 'sold',
        sold: 'sold',
      };
      let synced = 0;
      for (const u of units as Array<Record<string, unknown>>) {
        const unitCode = String(u.unitCode || u.namaUnit || '').trim().slice(0, 40);
        if (!unitCode) continue;
        const cash = Math.max(0, Math.floor(Number(u.priceCash ?? u.hargaCashKeras ?? 0)));
        const kpr = Math.max(0, Math.floor(Number(u.priceKpr ?? u.hargaCash24 ?? cash)));
        const status = statusMap[String(u.status || '').toLowerCase()] || 'available';
        await sql`
          INSERT INTO sales_os.project_units (
            tenant_id, project_id, unit_code, cluster, unit_type, lt_sqm, lb_sqm,
            price_cash, price_kpr, status, updated_by, updated_at
          ) VALUES (
            ${user.tenantId}, ${projectId}, ${unitCode},
            ${String(u.cluster || 'Utama').slice(0, 80)}, ${String(u.unitType || u.tipeUnit || 'Standard').slice(0, 80)},
            ${Number(u.ltSqm ?? u.luasTanah ?? 0)}, ${Number(u.lbSqm ?? u.luasBangunan ?? 0)},
            ${cash}, ${kpr}, ${status}, ${user.email}, NOW()
          )
          ON CONFLICT (tenant_id, project_id, unit_code) DO UPDATE SET
            cluster = EXCLUDED.cluster,
            unit_type = EXCLUDED.unit_type,
            lt_sqm = EXCLUDED.lt_sqm,
            lb_sqm = EXCLUDED.lb_sqm,
            price_cash = EXCLUDED.price_cash,
            price_kpr = EXCLUDED.price_kpr,
            status = EXCLUDED.status,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        `;
        synced++;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'UNIT',
        targetId: projectId,
        summary: `${synced} unit disinkronkan ke inventori server`,
        details: { synced },
      }).catch(() => {});
      sendJson(res, 200, { ok: true, synced });
      return;
    }

    if (pathname === '/api/units/delete' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi/IT yang dapat menghapus unit.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || '').trim();
      const unitId = String(body.unitId || '').trim();
      const unitCode = String(body.unitCode || '').trim();
      if (!projectId || (!unitId && !unitCode)) {
        sendJson(res, 400, { ok: false, error: 'projectId dan unitId/unitCode wajib diisi.' });
        return;
      }
      if (unitCode) {
        const activeBookings = await sql`
          SELECT id FROM sales_os.bookings
          WHERE tenant_id = ${user.tenantId}
            AND project_id = ${projectId}
            AND LOWER(unit_code) = LOWER(${unitCode})
            AND status = 'ACTIVE'
          LIMIT 1
        `.catch(() => []);
        if (activeBookings.length > 0) {
          sendJson(res, 400, {
            ok: false,
            error: 'Unit memiliki booking aktif. Batalkan booking terlebih dahulu sebelum menghapus unit.',
          });
          return;
        }
      }
      const deleted = await sql`
        DELETE FROM sales_os.project_units
        WHERE tenant_id = ${user.tenantId}
          AND project_id = ${projectId}
          AND (
            (${unitId} <> '' AND id::text = ${unitId})
            OR (${unitCode} <> '' AND LOWER(unit_code) = LOWER(${unitCode}))
          )
        RETURNING id, unit_code
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'DELETE',
        targetEntity: 'UNIT',
        targetId: unitCode || unitId,
        summary: `Menghapus unit ${unitCode || unitId} dari proyek ${projectId}`,
        details: { projectId, unitId, unitCode, deletedCount: deleted.length },
      }).catch(() => {});
      sendJson(res, 200, { ok: true, deletedCount: deleted.length });
      return;
    }

    if (pathname === '/api/migration/excel/preview' && req.method === 'POST') {
      const EXCEL_MIGRATION_ROLES = ['IT', 'SM', 'ADMIN', 'KEUANGAN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'];
      if (!EXCEL_MIGRATION_ROLES.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Akses impor Excel hanya untuk IT, SM, Admin, Keuangan, atau Direksi.' });
        return;
      }
      const body = await readJsonBody(req);
      const fileName = String(body.fileName || 'upload.xlsx').trim();
      const fileBase64 = String(body.fileBase64 || '').trim();
      const requestedType = (['units', 'leads', 'bookings', 'payments', 'auto'].includes(String(body.targetType || ''))
        ? String(body.targetType)
        : 'auto') as MigrationTargetType | 'auto';
      if (!fileBase64) {
        sendJson(res, 400, { ok: false, error: 'File Excel/CSV wajib diunggah.' });
        return;
      }
      const ext = path.extname(fileName).toLowerCase();
      if (!['.xlsx', '.xlsm', '.csv'].includes(ext)) {
        sendJson(res, 400, { ok: false, error: 'Format file harus .xlsx, .xlsm, atau .csv.' });
        return;
      }
      const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',').pop() || '' : fileBase64;
      const buf = Buffer.from(cleanBase64, 'base64');
      if (buf.length > 12 * 1024 * 1024) {
        sendJson(res, 400, { ok: false, error: 'Ukuran file maksimal 12 MB.' });
        return;
      }
      const tmpDir = path.join(process.cwd(), 'data', 'tmp_migration');
      await fs.mkdir(tmpDir, { recursive: true });
      const tmpPath = path.join(tmpDir, `${Date.now()}-${crypto.randomUUID()}${ext}`);
      try {
        await fs.writeFile(tmpPath, buf);
        const extracted = await runStructuredExcelExtractor(tmpPath);
        if (!extracted.ok || !extracted.sheets || extracted.sheets.length === 0) {
          sendJson(res, 400, { ok: false, error: extracted.error || 'Tidak ada sheet atau baris data yang terbaca.' });
          return;
        }
        const sheets = extracted.sheets.map((sheet) => {
          const detectedType = detectTargetTypeFromSheet(sheet.headers, sheet.name, requestedType);
          return {
            name: sheet.name,
            headerRowIndex: sheet.headerRowIndex,
            headers: sheet.headers,
            totalRows: sheet.totalRows,
            rows: sheet.rows.slice(0, 1000),
            detectedType,
            suggestedMapping: suggestColumnMapping(sheet.headers, detectedType),
          };
        });
        sendJson(res, 200, { ok: true, sheets, targetFields: TARGET_FIELDS });
      } finally {
        await fs.unlink(tmpPath).catch(() => {});
      }
      return;
    }

    if (pathname === '/api/migration/excel/commit' && req.method === 'POST') {
      const EXCEL_MIGRATION_ROLES = ['IT', 'SM', 'ADMIN', 'KEUANGAN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'];
      if (!EXCEL_MIGRATION_ROLES.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Akses impor Excel hanya untuk IT, SM, Admin, Keuangan, atau Direksi.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || '').trim();
      const targetType = String(body.targetType || '').trim() as MigrationTargetType;
      const duplicateMode = (body.duplicateMode === 'skip' ? 'skip' : 'upsert') as DuplicateMode;
      const historicalMode = Boolean(body.historicalMode);
      const mapping = (body.mapping && typeof body.mapping === 'object' ? body.mapping : {}) as Record<string, string>;
      const rows = Array.isArray(body.rows) ? (body.rows as Record<string, unknown>[]) : [];

      if (!projectId || !['units', 'leads', 'bookings', 'payments'].includes(targetType) || rows.length === 0) {
        sendJson(res, 400, { ok: false, error: 'projectId, targetType, dan rows wajib diisi.' });
        return;
      }
      const projectRows = await sql`
        SELECT project_id FROM sales_os.projects_registry
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        LIMIT 1
      `;
      if (projectRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Proyek tidak terdaftar untuk tenant Anda.' });
        return;
      }
      const result = await commitExcelMigration({
        tenantId: user.tenantId,
        projectId,
        actorEmail: user.email,
        actorName: user.name,
        targetType,
        duplicateMode,
        historicalMode,
        mapping,
        rows,
      });
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'IMPORT',
        targetEntity: 'EXCEL_MIGRATION',
        targetId: projectId,
        summary: `Impor Excel (${targetType}): ${result.summary.inserted} baru, ${result.summary.updated} diperbarui, ${result.summary.skipped} dilewati, ${result.summary.failed} gagal`,
        details: { targetType, duplicateMode, historicalMode, ...result.summary },
      }).catch(() => {});
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/units/transition' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const unitId = String(body.unitId || '').trim();
      const toStatus = String(body.toStatus || '').trim() as UnitStatus;
      if (!unitId || !toStatus) {
        sendJson(res, 400, { ok: false, error: 'unitId dan toStatus wajib diisi.' });
        return;
      }
      const result = await transitionUnitStatus({
        unitId,
        tenantId: user.tenantId,
        toStatus,
        actorEmail: user.email,
        actorRole: user.role,
        leadId: body.leadId ? String(body.leadId) : undefined,
        reason: body.reason ? String(body.reason) : undefined,
        holdHours: body.holdHours ? Number(body.holdHours) : undefined,
      });
      if (!result.ok) {
        sendJson(res, result.statusCode, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, unit: result.unit });
      return;
    }

    if (pathname === '/api/quotes' && req.method === 'GET') {
      const quotes = await sql`
        SELECT q.*, u.unit_code, u.cluster
        FROM sales_os.unit_quotes q
        JOIN sales_os.project_units u ON u.id = q.unit_id
        WHERE q.tenant_id = ${user.tenantId}
        ORDER BY q.created_at DESC
        LIMIT 50
      `;
      sendJson(res, 200, { ok: true, data: quotes });
      return;
    }

    if (pathname === '/api/quotes' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const unitId = String(body.unitId || '').trim();
      const scheme = String(body.scheme || 'KPR').trim().toUpperCase() as PaymentScheme;
      if (!unitId || !['CK', 'CT12', 'CT24', 'KPR'].includes(scheme)) {
        sendJson(res, 400, { ok: false, error: 'unitId dan scheme (CK/CT12/CT24/KPR) wajib valid.' });
        return;
      }
      const result = await createUnitQuote({
        tenantId: user.tenantId,
        unitId,
        leadId: body.leadId ? String(body.leadId) : undefined,
        scheme,
        dpPercent: body.dpPercent !== undefined ? Number(body.dpPercent) : undefined,
        tenorYears: body.tenorYears !== undefined ? Number(body.tenorYears) : undefined,
        interestRateAnnual: body.interestRateAnnual !== undefined ? Number(body.interestRateAnnual) : undefined,
        createdBy: user.email,
      });
      if (!result.ok) {
        sendJson(res, 404, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 201, { ok: true, quote: result.quote, unit: result.unit });
      return;
    }

    // 14B. MIDTRANS SANDBOX/PROD WEBHOOK NOTIFICATION (PUBLIC, VERIFIED BY SHA-512 SIGNATURE)
    if (pathname === '/api/payments/midtrans/webhook' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const result = await handleMidtransWebhook(body);
        if (result.ok && result.invoice?.invoice_no && result.invoice?.status === 'PAID') {
          await finalizeOnboardingAfterPayment(String(result.invoice.invoice_no)).catch((e) =>
            console.warn('[Midtrans Webhook] finalizeOnboardingAfterPayment error:', e)
          );
        }
        sendJson(res, result.status || 200, result);
      } catch (err: any) {
        sendJson(res, 400, { ok: false, error: err?.message || 'Webhook Midtrans gagal diproses.' });
      }
      return;
    }

    // 14C. PUBLIC DEDICATED CHECKOUT PAGE DATA & STATUS SYNC (/checkout/:invoiceNo)
    if (pathname.startsWith('/api/payments/checkout/') && req.method === 'GET') {
      const invoiceNo = decodeURIComponent(pathname.replace('/api/payments/checkout/', '')).trim();
      const invRows = await sql`
        SELECT invoice_no, provider, invoice_type, reference_code, description,
               amount_idr, aic_amount, unit_code, customer_name,
               status, checkout_url, paid_at, created_at, project_id
        FROM sales_os.payment_invoices
        WHERE invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      if (invRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Invoice pembayaran tidak ditemukan.' });
        return;
      }
      const inv = invRows[0];
      const sessRows = await sql`
        SELECT id, selected_plan, company_name, project_name, slug, city, province,
               status, activated_tenant_id, love_letter_points
        FROM sales_os.onboarding_sessions
        WHERE invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      const sess = sessRows[0] || null;
      const isPaid = inv.status === 'PAID';
      sendJson(res, 200, {
        ok: true,
        invoice: inv,
        onboarding: sess
          ? {
              sessionId: sess.id,
              selectedPlan: sess.selected_plan,
              companyName: sess.company_name,
              projectName: sess.project_name,
              slug: sess.slug,
              city: sess.city,
              province: sess.province,
              status: sess.status,
              activatedTenantId: isPaid ? sess.activated_tenant_id : null,
              pointsCount: Array.isArray(sess.love_letter_points) ? sess.love_letter_points.length : 0,
              loveLetterPoints: isPaid ? sess.love_letter_points : [],
            }
          : null,
      });
      return;
    }

    if (pathname.startsWith('/api/payments/checkout/') && pathname.endsWith('/sync') && req.method === 'POST') {
      const invoiceNo = decodeURIComponent(
        pathname.replace('/api/payments/checkout/', '').replace(/\/sync$/, '')
      ).trim();
      const invRows = await sql`
        SELECT tenant_id, invoice_no, status FROM sales_os.payment_invoices WHERE invoice_no = ${invoiceNo} LIMIT 1
      `;
      if (invRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Invoice tidak ditemukan.' });
        return;
      }
      const inv = invRows[0];
      let syncRes: any = { ok: true, pending: inv.status === 'PENDING' };
      if (inv.status !== 'PAID') {
        syncRes = await checkMidtransTransactionStatus(String(inv.tenant_id), invoiceNo);
      }
      const activation = await finalizeOnboardingAfterPayment(invoiceNo);
      const updatedInvRows = await sql`
        SELECT invoice_no, provider, invoice_type, reference_code, description,
               amount_idr, aic_amount, unit_code, customer_name,
               status, checkout_url, paid_at, created_at, project_id
        FROM sales_os.payment_invoices
        WHERE invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      sendJson(res, 200, {
        ok: true,
        invoice: updatedInvRows[0] || null,
        pending: updatedInvRows[0]?.status !== 'PAID',
        midtransStatus: syncRes?.midtransStatus || updatedInvRows[0]?.status,
        activation: activation.paid ? activation : null,
      });
      return;
    }

    // 15. PUBLIC WEBSITE LIVE FEED & LEAD CAPTURE (F31, F32, F33) + SHORTLINK REDIRECTOR (/c/:code)
    if (pathname.startsWith('/c/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const shortCode = decodeURIComponent(pathname.replace('/c/', '')).trim();
      if (!shortCode) {
        res.writeHead(302, { Location: 'https://theparktownhouse.com/' });
        res.end();
        return;
      }
      try {
        const rows = await sql`
          SELECT * FROM sales_os.smart_links
          WHERE short_code = ${shortCode}
          LIMIT 1
        `;
        if (rows.length > 0) {
          const link = rows[0];
          if (req.method === 'GET') {
            const ua = String(req.headers['user-agent'] || '');
            const uaHash = ua ? crypto.createHash('sha256').update(ua).digest('hex').slice(0, 16) : null;
            const referrer = String(req.headers.referer || req.headers.referrer || '').slice(0, 255) || null;
            await sql`
              INSERT INTO sales_os.link_touches (
                tenant_id, project_id, short_code, creator_code, content_code, touch_type, referrer, user_agent_hash
              ) VALUES (
                ${link.tenant_id}, ${link.project_id}, ${shortCode}, ${link.creator_code},
                ${link.content_code || null}, 'CLICK', ${referrer}, ${uaHash}
              )
            `;
            await sql`
              UPDATE sales_os.smart_links
              SET click_count = click_count + 1
              WHERE id = ${link.id}
            `;
          }
          const rawTarget = String(link.target_url || '');
          const finalLocation =
            !rawTarget || rawTarget.startsWith('/site/')
              ? `https://theparktownhouse.com/?k=${encodeURIComponent(String(link.creator_code || ''))}&p=${encodeURIComponent(String(link.persona_code || 'keluarga'))}`
              : rawTarget;
          res.writeHead(302, { Location: finalLocation });
          res.end();
          return;
        }
      } catch (err) {
        console.warn('[SmartLink /c/:code] error:', err);
      }
      res.writeHead(302, { Location: `https://theparktownhouse.com/?c=${encodeURIComponent(shortCode)}` });
      res.end();
      return;
    }

    // ONBOARDING OCR + AI + DUMMY PAYMENT GATEWAY (MULTI-TENANT ISOLATION)
    if (pathname === '/api/onboarding/extract' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const selectedPlan = (['gold', 'platinum', 'diamond'].includes(String(body.selectedPlan || '').toLowerCase())
        ? String(body.selectedPlan).toLowerCase()
        : 'platinum') as OnboardingPlanCode;
      const companyName = String(body.companyName || '').trim();
      const projectName = String(body.projectName || '').trim();
      if (!companyName || !projectName) {
        sendJson(res, 400, { ok: false, error: 'Nama Developer/PT dan Nama Proyek wajib diisi.' });
        return;
      }
      const result = await runOnboardingExtraction({
        selectedPlan,
        companyName,
        projectName,
        city: String(body.city || '').trim(),
        province: String(body.province || '').trim(),
        facilities: String(body.facilities || '').trim(),
        files: Array.isArray(body.files) ? body.files : [],
      });
      sendJson(res, 200, { ok: true, ...result });
      return;
    }

    if (pathname === '/api/onboarding/create-checkout' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const sessionId = String(body.sessionId || '').trim();
      const ownerEmail = String(body.ownerEmail || '').trim();
      if (!sessionId || !ownerEmail) {
        sendJson(res, 400, { ok: false, error: 'sessionId dan ownerEmail wajib diisi.' });
        return;
      }
      try {
        const result = await createOnboardingCheckout({
          sessionId,
          ownerEmail,
          ownerName: String(body.ownerName || 'Admin IT Tim'),
          ownerPassword: String(body.ownerPassword || ''),
          extraSeats: Number(body.extraSeats || 0),
          clusterCoords: Array.isArray(body.clusterCoords) ? body.clusterCoords : [],
          verifiedUnits: Array.isArray(body.verifiedUnits) ? body.verifiedUnits : [],
          loveLetterPoints: Array.isArray(body.loveLetterPoints) ? body.loveLetterPoints : [],
        });
        sendJson(res, result.ok ? 200 : 400, result);
      } catch (err: any) {
        sendJson(res, 502, { ok: false, error: err?.message || 'Gagal membuat checkout Midtrans.' });
      }
      return;
    }

    if (pathname === '/api/onboarding/activate' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const sessionId = String(body.sessionId || '').trim();
      const ownerEmail = String(body.ownerEmail || '').trim();
      if (!sessionId || !ownerEmail) {
        sendJson(res, 400, { ok: false, error: 'sessionId dan ownerEmail wajib diisi.' });
        return;
      }
      const result = await activateOnboardingWithDummyPayment({
        sessionId,
        ownerEmail,
        ownerName: String(body.ownerName || 'Admin IT Tim'),
        ownerPassword: String(body.ownerPassword || 'Andara2026!'),
        clusterCoords: Array.isArray(body.clusterCoords) ? body.clusterCoords : [],
        verifiedUnits: Array.isArray(body.verifiedUnits) ? body.verifiedUnits : [],
        loveLetterPoints: Array.isArray(body.loveLetterPoints) ? body.loveLetterPoints : [],
      });
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }

    if (pathname === '/api/onboarding/activate-trial' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const companyName = String(body.companyName || '').trim();
      const projectName = String(body.projectName || '').trim();
      const ownerEmail = String(body.ownerEmail || '').trim().toLowerCase();
      if (!companyName || !projectName || !ownerEmail) {
        sendJson(res, 400, { ok: false, error: 'companyName, projectName, dan ownerEmail wajib diisi untuk Trial 14 Hari.' });
        return;
      }
      const tenantId = generateUniqueTenantId(companyName);
      const slug = generateUniqueSlug(projectName);
      await sql`
        INSERT INTO sales_os.tenants (tenant_id, company_name, plan_code, status, is_trial, plan_expires_at, owner_email)
        VALUES (${tenantId}, ${companyName}, 'gold', 'ACTIVE', true, NOW() + INTERVAL '14 days', ${ownerEmail})
      `;
      await sql`
        INSERT INTO sales_os.projects_registry (
          tenant_id, project_id, slug, project_name, developer_name, city, province, location_label
        ) VALUES (
          ${tenantId}, ${slug}, ${slug}, ${projectName}, ${companyName},
          ${String(body.city || 'Indonesia')}, ${String(body.province || '')}, ${String(body.city || 'Indonesia')}
        )
      `;
      await sql`
        INSERT INTO sales_os.tenant_aic_wallets (tenant_id, balance_aic, total_aic_granted)
        VALUES (${tenantId}, 250, 250)
        ON CONFLICT (tenant_id) DO NOTHING
      `;
      sendJson(res, 201, {
        ok: true,
        isTrial: true,
        trialDays: 14,
        tenantId,
        slug,
        initialAic: 250,
      });
      return;
    }

    if (pathname === '/api/onboarding/generate-love-letter' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await generateGroundedLoveLetter({
        developerName: String(body.developerName || 'Pengembang Resmi'),
        projectName: String(body.projectName || 'Proyek Hunian'),
        city: String(body.city || 'Indonesia'),
        province: String(body.province || ''),
        facilities: String(body.facilities || ''),
        clusters: Array.isArray(body.clusters) ? body.clusters : [],
        verifiedUnits: Array.isArray(body.verifiedUnits) ? body.verifiedUnits : [],
        extractedText: String(body.extractedText || ''),
        useAiEditorial: body.useAiEditorial !== false,
      });
      sendJson(res, 200, { ok: true, ...result });
      return;
    }

    if (pathname.startsWith('/api/public/live/') && req.method === 'GET') {
      const slug = decodeURIComponent(pathname.replace('/api/public/live/', '')).trim().toLowerCase() || 'the-park-sukoharjo';
      const resolved = await resolveTenantByProjectSlug(slug);
      let sessions: any[] = [];
      if (resolved) {
        try {
          sessions = await sql`
            SELECT id, title, starts_at, ends_at, location_label, status, notes
            FROM sales_os.appointments
            WHERE tenant_id = ${resolved.tenantId}
              AND project_id = ${resolved.projectId}
              AND (title ILIKE '%live%' OR location_label ILIKE '%live%' OR notes ILIKE '%live%')
            ORDER BY starts_at ASC
            LIMIT 20
          `;
        } catch {
          sessions = [];
        }
      }
      sendJson(res, 200, { ok: true, slug, sessions });
      return;
    }

    if (pathname.startsWith('/api/public/site/') && req.method === 'GET') {
      const slug = decodeURIComponent(pathname.replace('/api/public/site/', '')).trim().toLowerCase() || 'the-park-sukoharjo';
      const resolved = await resolveTenantByProjectSlug(slug);
      if (!resolved) {
        sendJson(res, 404, { ok: false, error: 'Proyek publik tidak ditemukan.' });
        return;
      }
      const units = await listUnits(resolved.tenantId, resolved.projectId);
      const visibleUnits = units.filter(
        (u: Record<string, any>) => !['sold', 'terjual'].includes(String(u.status || '').trim().toLowerCase())
      );
      // Harga cash tempo (6/12/24) hanya ada di state unit editor, bukan kolom project_units.
      const tempoByUnit: Record<string, { c6?: number; c12?: number; c24?: number }> = {};
      const stateRows = await sql`
        SELECT payload FROM sales_os.app_state_kv
        WHERE tenant_id = ${resolved.tenantId}
          AND state_key = ${`devos_units_${resolved.projectId}`}
        LIMIT 1
      `.catch(() => []);
      let statePayload: unknown = stateRows[0]?.payload;
      for (let i = 0; i < 5 && typeof statePayload === 'string'; i++) {
        try {
          statePayload = JSON.parse(statePayload);
        } catch {
          break;
        }
      }
      if (Array.isArray(statePayload)) {
        for (const raw of statePayload as Array<Record<string, any>>) {
          const code = String(raw?.namaUnit || '').trim().toUpperCase();
          if (!code) continue;
          tempoByUnit[code] = {
            c6: Number(raw?.hargaCash6) || 0,
            c12: Number(raw?.hargaCash12) || 0,
            c24: Number(raw?.hargaCash24) || 0,
          };
        }
      }
      sendJson(res, 200, {
        ok: true,
        site: {
          slug: resolved.slug,
          projectId: resolved.projectId,
          projectName: resolved.projectName,
          developer: resolved.developerName,
          location: resolved.locationLabel || 'Indonesia',
          updatedAt: new Date().toISOString(),
          feedHealthy: true,
        },
        units: visibleUnits.map((u: Record<string, any>) => {
          const cash = Number(u.price_cash) || 0;
          const kpr = Number(u.price_kpr) || 0;
          const tempo = tempoByUnit[String(u.unit_code || '').trim().toUpperCase()] || {};
          return {
            id: u.id,
            unitCode: u.unit_code,
            cluster: u.cluster,
            unitType: u.unit_type,
            ltSqm: Number(u.lt_sqm),
            lbSqm: Number(u.lb_sqm),
            priceCash: cash,
            priceKpr: kpr,
            priceCash6: tempo.c6 || Math.round(cash * 1.03),
            priceCash12: tempo.c12 || kpr || Math.round(cash * 1.06),
            priceCash24: tempo.c24 || Math.round(cash * 1.12),
            status: u.status,
          };
        }),
      });
      return;
    }

    if (pathname === '/api/public/leads' && req.method === 'POST') {
      const body = await readJsonBody(req);
      // Anti-bot honeypot check
      if (body.website_hp && String(body.website_hp).trim() !== '') {
        sendJson(res, 400, { ok: false, error: 'Permintaan ditolak oleh filter anti-bot.' });
        return;
      }
      const name = String(body.name || '').trim();
      const phoneRaw = String(body.phone || '').trim();
      const consentAccepted = Boolean(body.consentAccepted);
      if (!name || !phoneRaw) {
        sendJson(res, 400, { ok: false, error: 'Nama lengkap dan nomor WhatsApp wajib diisi.' });
        return;
      }
      if (!consentAccepted) {
        sendJson(res, 400, { ok: false, error: 'Persetujuan kontak (consent) wajib dicentang.' });
        return;
      }

      const phoneWa = normalizePhoneWa(phoneRaw);
      if (phoneWa.length < 10) {
        sendJson(res, 400, { ok: false, error: 'Format nomor WhatsApp tidak valid.' });
        return;
      }

      const slug = String(body.slug || 'the-park-sukoharjo').trim().toLowerCase();
      const resolved = await resolveTenantByProjectSlug(slug);
      if (!resolved) {
        sendJson(res, 404, { ok: false, error: 'Proyek tujuan tidak ditemukan.' });
        return;
      }
      const targetTenantId = resolved.tenantId;
      const seRef = String(body.seRef || '').trim().toLowerCase();
      const intent = String(body.intent || 'BROSUR').toUpperCase() === 'RESERVASI' ? 'RESERVASI' : 'BROSUR';
      const creatorCode = String(body.creatorCode || '').trim().toUpperCase().slice(0, 32);
      const contentCode = String(body.contentCode || '').trim().slice(0, 64);
      const personaCode = String(body.personaCode || '').trim().slice(0, 40);
      const utmSource = creatorCode
        ? `Kreator ${creatorCode}`
        : String(body.utmSource || 'Website Publik').trim().slice(0, 120);
      const unitInterest = String(body.unitCode || 'Unit Proyek').trim().slice(0, 80);

      // Lead dari link mitra (k=) diarahkan ke SE penanggung jawab (supervisor) mitra tersebut.
      let partnerOwnedSe = '';
      if (creatorCode) {
        const partnerRows = await sql`
          SELECT created_by FROM sales_os.smart_links
          WHERE tenant_id = ${targetTenantId} AND creator_code = ${creatorCode}
          LIMIT 1
        `;
        const partnerEmail = String(partnerRows[0]?.created_by || '').trim().toLowerCase();
        if (partnerEmail) {
          const supRows = await sql`
            SELECT p.supervisor_se_email
            FROM sales_os.app_users p
            JOIN sales_os.app_users se
              ON LOWER(se.email) = LOWER(p.supervisor_se_email)
             AND se.tenant_id = p.tenant_id
             AND se.is_active = TRUE
            WHERE p.tenant_id = ${targetTenantId}
              AND LOWER(p.email) = ${partnerEmail}
              AND p.role IN ('SALES_PARTNER', 'REFERRAL_PARTNER')
              AND p.is_active = TRUE
            LIMIT 1
          `;
          if (supRows[0]?.supervisor_se_email) {
            partnerOwnedSe = String(supRows[0].supervisor_se_email).toLowerCase();
          }
        }
      }
      const assignedSe =
        partnerOwnedSe ||
        (seRef && SE_EMAILS.includes(seRef)
          ? seRef
          : await pickNextRoundRobinSe({
              tenantId: targetTenantId,
              projectId: resolved.projectId,
              fallbackEmails: SE_EMAILS,
            }));

      // Deduplikasi nomor WA HANYA di dalam tenant aktif (tidak bocor lintas tenant!)
      const existing = await sql`
        SELECT id, full_name, owner_se_email FROM sales_os.pipeline_leads
        WHERE tenant_id = ${targetTenantId} AND phone_wa = ${phoneWa}
        LIMIT 1
      `;

      if (existing.length > 0) {
        sendJson(res, 200, {
          ok: true,
          deduplicated: true,
          leadId: existing[0].id,
          message: 'Terima kasih! Data Anda sudah terdaftar dan tim konsultan kami akan segera menghubungi Anda.',
        });
        return;
      }

      const ownerSeName = assignedSe.split('@')[0] || 'Sales Executive';
      const leadStage = intent === 'RESERVASI' ? 'BOOKING' : 'NEW';
      const salesNotes =
        intent === 'RESERVASI'
          ? `Permintaan reservasi ${unitInterest} dari website publik`
          : 'Form Website Publik (Consent v1.0)';
      const inserted = await sql`
        INSERT INTO sales_os.pipeline_leads (
          tenant_id, project_id, owner_se_email, owner_se_name, full_name, phone_wa, source, stage,
          unit_interest, sales_notes, wa_consent, wa_consent_updated_at, lead_quality, last_activity_at,
          creator_code, content_code, persona_code
        ) VALUES (
          ${targetTenantId}, ${resolved.projectId}, ${assignedSe}, ${ownerSeName}, ${name}, ${phoneWa}, ${utmSource}, ${leadStage},
          ${unitInterest}, ${salesNotes}, 'OPT_IN', NOW(), 'WARM', NOW(),
          ${creatorCode || null}, ${contentCode || ''}, ${personaCode || 'P1'}
        )
        RETURNING id
      `;

      sendJson(res, 201, {
        ok: true,
        deduplicated: false,
        leadId: inserted[0].id,
        message: 'Terima kasih! Konsultan resmi kami akan segera menghubungi Anda via WhatsApp.',
      });
      return;
    }

    // 16. DOCUMENT TRUTH, EXTRACTOR & CONFLICT INBOX (F01, F02, F04, F05, F06)
    if (pathname === '/api/truth/upload' && req.method === 'POST') {
      if (!['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi/IT yang dapat mengunggah dokumen kebenaran proyek.' });
        return;
      }
      const body = await readJsonBody(req);
      const filename = String(body.filename || '').trim();
      const contentBase64 = String(body.contentBase64 || '').trim();
      if (!filename || !contentBase64) {
        sendJson(res, 400, { ok: false, error: 'filename dan contentBase64 wajib diisi.' });
        return;
      }
      const cleanB64 = contentBase64.includes(',') ? contentBase64.split(',')[1] : contentBase64;
      const fileBuffer = Buffer.from(cleanB64, 'base64');
      if (fileBuffer.length === 0 || fileBuffer.length > 20 * 1024 * 1024) {
        sendJson(res, 400, { ok: false, error: 'Ukuran file harus > 0 dan maksimal 20 MB.' });
        return;
      }
      const result = await ingestSourceDocument({
        tenantId: user.tenantId,
        projectId: String(body.projectId || user.projectId || 'the-park-sukoharjo'),
        docType: String(body.docType || 'pricelist'),
        filename,
        fileBuffer,
        uploadedBy: user.email,
      });
      if (!result.ok) {
        sendJson(res, 422, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 201, result);
      return;
    }

    if (pathname === '/api/truth/documents' && req.method === 'GET') {
      const docs = await sql`
        SELECT id, project_id, doc_type, filename, file_hash, version, effective_at, status, uploaded_by, created_at
        FROM sales_os.source_documents
        WHERE tenant_id = ${user.tenantId}
        ORDER BY created_at DESC
        LIMIT 50
      `;
      sendJson(res, 200, { ok: true, data: docs });
      return;
    }

    if (pathname === '/api/truth/conflicts' && req.method === 'GET') {
      const conflicts = await sql`
        SELECT * FROM sales_os.truth_conflicts
        WHERE tenant_id = ${user.tenantId}
        ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC
        LIMIT 50
      `;
      sendJson(res, 200, { ok: true, data: conflicts });
      return;
    }

    if (pathname === '/api/truth/conflicts/resolve' && req.method === 'POST') {
      if (!['ADMIN', 'SM', 'DIREKSI', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi yang dapat memutuskan konflik fakta.' });
        return;
      }
      const body = await readJsonBody(req);
      const conflictId = String(body.conflictId || '').trim();
      const action = String(body.action || 'accept').trim();
      if (!conflictId) {
        sendJson(res, 400, { ok: false, error: 'conflictId wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT * FROM sales_os.truth_conflicts
        WHERE id = ${conflictId}::uuid AND tenant_id = ${user.tenantId} AND status = 'open'
        LIMIT 1
      `;
      if (rows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Konflik tidak ditemukan atau sudah diselesaikan.' });
        return;
      }
      const c = rows[0];
      if (action === 'accept' && c.unit_code && c.fact_key === 'price_cash') {
        await sql`
          UPDATE sales_os.project_units
          SET price_cash = ${Number(c.new_value)}, version = version + 1, updated_by = ${user.email}, updated_at = NOW()
          WHERE tenant_id = ${user.tenantId} AND project_id = ${c.project_id} AND unit_code = ${c.unit_code}
        `;
      }
      await sql`
        UPDATE sales_os.truth_conflicts
        SET status = ${action === 'accept' ? 'accepted' : 'rejected'},
            resolved_by = ${user.email},
            resolution_note = ${String(body.note || '')},
            resolved_at = NOW()
        WHERE id = ${conflictId}::uuid
      `;
      sendJson(res, 200, { ok: true, conflictId, resolution: action });
      return;
    }

    // 17. AI NURTURE CADENCE (F55: Jadwal fleksibel, AI draft, edit penuh SE, Baileys)
    if (pathname === '/api/nurture/templates' && req.method === 'GET') {
      const templates = await listCadenceTemplates(user.tenantId);
      sendJson(res, 200, { ok: true, data: templates });
      return;
    }

    if (pathname === '/api/nurture/templates' && req.method === 'PUT') {
      const body = await readJsonBody(req);
      const stepCode = String(body.stepCode || '').trim();
      if (!stepCode) {
        sendJson(res, 400, { ok: false, error: 'stepCode wajib diisi.' });
        return;
      }
      const updated = await updateCadenceTemplate({
        tenantId: user.tenantId,
        stepCode,
        delayHours: body.delayHours !== undefined ? Number(body.delayHours) : undefined,
        stepLabel: body.stepLabel !== undefined ? String(body.stepLabel) : undefined,
        stepGoal: body.stepGoal !== undefined ? String(body.stepGoal) : undefined,
        autoSend: body.autoSend !== undefined ? Boolean(body.autoSend) : undefined,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : undefined,
        updatedBy: user.email,
      });
      if (!updated) {
        sendJson(res, 404, { ok: false, error: 'Template cadence tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, { ok: true, template: updated });
      return;
    }

    if (pathname === '/api/nurture/jobs' && req.method === 'GET') {
      const leadId = String(parsedUrl.searchParams.get('leadId') || '').trim();
      if (!leadId) {
        sendJson(res, 400, { ok: false, error: 'leadId wajib diisi.' });
        return;
      }
      let jobs = await getNurtureJobsForLead(leadId, user.tenantId);
      if (jobs.length === 0) {
        jobs = await scheduleNurtureForLead({ leadId, tenantId: user.tenantId, generateInitialDrafts: false });
      }
      const recentTurns = await getRecentLeadTurnsForNurture(
        leadId,
        3,
        user.tenantId,
        user.role === 'SE' ? user.email : undefined
      );
      sendJson(res, 200, { ok: true, data: jobs, recentTurns });
      return;
    }

    if (pathname === '/api/nurture/jobs/generate' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const jobId = String(body.jobId || '').trim();
      if (!jobId) {
        sendJson(res, 400, { ok: false, error: 'jobId wajib diisi.' });
        return;
      }
      const tone = body.tone ? (String(body.tone) as NurtureTone) : undefined;
      const result = await regenerateNurtureJobDraft(jobId, user.tenantId, Boolean(body.force ?? true), tone);
      if (!result.ok) {
        sendJson(res, 400, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, job: result.job });
      return;
    }

    if (pathname === '/api/nurture/jobs/regenerate-all' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      if (!leadId) {
        sendJson(res, 400, { ok: false, error: 'leadId wajib diisi.' });
        return;
      }
      const tone = body.tone ? (String(body.tone) as NurtureTone) : undefined;
      const result = await regenerateAllNurtureDraftsForLead(leadId, user.tenantId, tone);
      if (!result.ok) {
        sendJson(res, 400, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, data: result.data });
      return;
    }

    if (pathname === '/api/nurture/jobs/update' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const jobId = String(body.jobId || '').trim();
      if (!jobId) {
        sendJson(res, 400, { ok: false, error: 'jobId wajib diisi.' });
        return;
      }
      const result = await updateNurtureJob({
        jobId,
        tenantId: user.tenantId,
        draftMessage: body.draftMessage !== undefined ? String(body.draftMessage) : undefined,
        scheduledAt: body.scheduledAt !== undefined ? String(body.scheduledAt) : undefined,
        status: body.status,
      });
      if (!result.ok) {
        sendJson(res, 400, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, job: result.job });
      return;
    }

    if (pathname === '/api/nurture/jobs/send-now' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const jobId = String(body.jobId || '').trim();
      if (!jobId) {
        sendJson(res, 400, { ok: false, error: 'jobId wajib diisi.' });
        return;
      }
      const result = await executeNurtureJobSend(jobId, user.tenantId, user.name);
      if (!result.ok) {
        sendJson(res, 409, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/nurture/jobs/survey-confirm' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      if (!leadId || typeof body.available !== 'boolean') {
        sendJson(res, 400, { ok: false, error: 'leadId dan available (true/false) wajib diisi.' });
        return;
      }
      const result = await createSurveyConfirmJob({ leadId, tenantId: user.tenantId, available: body.available });
      if (!result.ok) {
        sendJson(res, 404, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, job: result.job });
      return;
    }

    if (pathname === '/api/nurture/jobs/reschedule-anchor' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const anchorAt = String(body.anchorAt || '').trim();
      if (!leadId || !anchorAt) {
        sendJson(res, 400, { ok: false, error: 'leadId dan anchorAt wajib diisi.' });
        return;
      }
      const result = await rescheduleAnchorForLead({ leadId, tenantId: user.tenantId, anchorAt });
      if (!result.ok) {
        sendJson(res, 400, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, result);
      return;
    }

    // 18. PROFIL PENGGUNA & KONFIGURASI 2FA TOTP
    if (pathname === '/api/profile' && req.method === 'GET') {
      if (!user.userId) {
        sendJson(res, 401, { ok: false, error: 'Sesi pengguna tidak valid.' });
        return;
      }
      const profile = await getUserProfile(user.userId);
      sendJson(res, 200, { ok: true, data: profile });
      return;
    }

    if (pathname === '/api/profile' && req.method === 'PATCH') {
      if (!user.userId) {
        sendJson(res, 401, { ok: false, error: 'Sesi pengguna tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      const updated = await updateUserProfile(user.userId, {
        name: body.name ? String(body.name) : undefined,
        phone: body.phone !== undefined ? String(body.phone) : undefined,
        avatarUrl: body.avatarUrl !== undefined ? String(body.avatarUrl) : undefined,
      });
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'PROFILE',
        targetId: user.email,
        afterData: {
          name: body.name ? String(body.name) : undefined,
          phone: body.phone !== undefined ? String(body.phone) : undefined,
          avatarUpdated: body.avatarUrl !== undefined,
        },
      });
      sendJson(res, 200, { ok: true, data: updated });
      return;
    }

    if (pathname === '/api/profile/password' && req.method === 'POST') {
      if (!user.userId) {
        sendJson(res, 401, { ok: false, error: 'Sesi pengguna tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      const result = await changeUserPassword({
        userId: user.userId,
        currentPassword: String(body.currentPassword || ''),
        newPassword: String(body.newPassword || ''),
      });
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'PROFILE_PASSWORD',
        targetId: user.email,
        afterData: { changedByUser: true },
      });
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/profile/totp/setup' && req.method === 'POST') {
      if (!user.userId) {
        sendJson(res, 401, { ok: false, error: 'Sesi pengguna tidak valid.' });
        return;
      }
      const setup = await setupUserTotp(user.userId);
      if (!setup.ok) {
        sendJson(res, 400, setup);
        return;
      }
      sendJson(res, 200, setup);
      return;
    }

    if (pathname === '/api/profile/totp/enable' && req.method === 'POST') {
      if (!user.userId) {
        sendJson(res, 401, { ok: false, error: 'Sesi pengguna tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      const result = await enableUserTotp(user.userId, String(body.code || ''));
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/profile/totp/disable' && req.method === 'POST') {
      if (!user.userId) {
        sendJson(res, 401, { ok: false, error: 'Sesi pengguna tidak valid.' });
        return;
      }
      const body = await readJsonBody(req);
      const result = await disableUserTotp(user.userId, String(body.codeOrPassword || ''));
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      sendJson(res, 200, result);
      return;
    }

    // ORG USERS MANAGEMENT (ADMIN & SM)
    if (pathname === '/api/org/users' && req.method === 'GET') {
      if (!['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin, Sales Manager, Direksi, dan IT yang dapat melihat daftar user tim.' });
        return;
      }
      const reqTenantId = String(parsedUrl.searchParams.get('tenantId') || '').trim();
      const targetTenant =
        ['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role) ? reqTenantId || 'ALL' : user.tenantId;
      const users = await listTenantUsers(targetTenant, user);
      sendJson(res, 200, { ok: true, users, allowedRoles: BASIC_ORG_ROLES });
      return;
    }

    if (pathname === '/api/org/users/archived' && req.method === 'GET') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Khusus IT, Admin, atau Direksi.' });
        return;
      }
      const archived = await listArchivedTenantUsers(user);
      sendJson(res, 200, { ok: true, users: archived });
      return;
    }

    if (pathname === '/api/org/users' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const targetTenantId =
        ['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role) && body.tenantId
          ? String(body.tenantId).trim()
          : user.tenantId;
      const userQuota = await checkTenantUserQuota(targetTenantId);
      if (!userQuota.allowed) {
        sendJson(res, 403, { ok: false, error: userQuota.error, quotaExceeded: true });
        return;
      }
      const result = await createTenantUser(user, {
        name: String(body.name || ''),
        email: String(body.email || ''),
        phone: body.phone ? String(body.phone) : undefined,
        role: String(body.role || ''),
        password: String(body.password || ''),
        projectId: body.projectId ? String(body.projectId) : undefined,
        tenantId: targetTenantId,
        supervisorEmail: body.supervisorEmail ? String(body.supervisorEmail) : undefined,
      });
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'ORG_USER',
        targetId: result.user.email,
        afterData: { name: result.user.name, role: result.user.role, projectId: result.user.projectId },
      });
      sendJson(res, 201, result);
      return;
    }

    if (pathname === '/api/org/users' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const targetUserId = String(body.userId || body.id || '').trim();
      if (!targetUserId) {
        sendJson(res, 400, { ok: false, error: 'userId wajib diisi.' });
        return;
      }
      const result = await updateTenantUser(user, targetUserId, {
        name: body.name !== undefined ? String(body.name) : undefined,
        email: body.email !== undefined ? String(body.email) : undefined,
        phone: body.phone !== undefined ? (body.phone ? String(body.phone) : null) : undefined,
        role: body.role !== undefined ? String(body.role) : undefined,
        projectId: body.projectId !== undefined ? String(body.projectId) : undefined,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : undefined,
        password: body.password !== undefined ? String(body.password) : undefined,
        tenantId: body.tenantId !== undefined ? String(body.tenantId) : undefined,
      });
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'ORG_USER',
        targetId: result.user.email,
        afterData: {
          name: result.user.name,
          role: result.user.role,
          projectId: result.user.projectId,
          isActive: result.user.isActive,
          passwordChanged: Boolean(body.password),
          releasedToPoolCount: result.releasedToPoolCount || 0,
          distributedRoundRobinCount: result.distributedRoundRobinCount || 0,
        },
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/org/users' && req.method === 'DELETE') {
      const targetUserId = String(parsedUrl.searchParams.get('id') || parsedUrl.searchParams.get('userId') || '').trim();
      if (!targetUserId) {
        sendJson(res, 400, { ok: false, error: 'ID user wajib diisi.' });
        return;
      }
      const targetTenantId = String(parsedUrl.searchParams.get('tenantId') || '').trim() || undefined;
      const result = await deleteTenantUser(user, targetUserId, targetTenantId);
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'DELETE',
        targetEntity: 'ORG_USER',
        targetId: result.deletedEmail || targetUserId,
        afterData: {
          archived: true,
          deletedName: result.deletedName,
          deletedRole: result.deletedRole,
          releasedToPoolCount: result.releasedToPoolCount || 0,
          distributedRoundRobinCount: result.distributedRoundRobinCount || 0,
        },
      });
      sendJson(res, 200, result);
      return;
    }

    // KODE UNIK TIM SM <-> SE (JOIN & INVITE ANTAR-AKUN)
    if (pathname === '/api/org/team-code' && req.method === 'GET') {
      const info = await getOrCreateTeamCode(user);
      sendJson(res, 200, { ok: true, role: user.role, ...info });
      return;
    }

    if ((pathname === '/api/org/join-sm' || pathname === '/api/org/invite-se') && req.method === 'POST') {
      const body = await readJsonBody(req);
      const mode = pathname === '/api/org/join-sm' ? 'SE_JOIN_SM' : 'SM_INVITE_SE';
      const result = await linkSmSeByCode({
        actor: user,
        targetCode: String(body.code || body.teamCode || ''),
        mode,
      });
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'TEAM_HIERARCHY',
        targetId: result.seEmail,
        afterData: { seEmail: result.seEmail, smEmail: result.smEmail, code: result.targetCode },
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/org/unlink-sm' && req.method === 'POST') {
      const body = await readJsonBody(req).catch(() => ({}));
      const result = await unlinkOrReassignSeFromSm({
        actor: user,
        seEmail: body.seEmail ? String(body.seEmail) : undefined,
        nextSmEmail: body.nextSmEmail ? String(body.nextSmEmail) : undefined,
      });
      if (!result.ok) {
        sendJson(res, 400, result);
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'TEAM_HIERARCHY',
        targetId: result.seEmail,
        afterData: { seEmail: result.seEmail, nextSmEmail: result.nextSmEmail || null },
      });
      sendJson(res, 200, result);
      return;
    }

    // DOKUMEN VAULT KPR (REAL DB)
    if (pathname === '/api/vault/documents' && req.method === 'GET') {
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const leadIdParam = String(parsedUrl.searchParams.get('leadId') || '').trim();
      const unitParam = String(parsedUrl.searchParams.get('unit') || '').trim();
      if (leadIdParam && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leadIdParam)) {
        sendJson(res, 400, { ok: false, error: 'leadId tidak valid.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const rows = isWideRole
        ? await sql`
            SELECT d.*, l.full_name AS lead_full_name, l.phone_wa AS lead_phone_wa
            FROM sales_os.vault_documents d
            LEFT JOIN sales_os.pipeline_leads l ON l.id = d.lead_id
            WHERE d.tenant_id = ${user.tenantId}
              ${projectIdParam ? sql`AND d.project_id = ${projectIdParam}` : sql``}
              ${leadIdParam ? sql`AND d.lead_id = ${leadIdParam}::uuid` : sql``}
              ${unitParam ? sql`AND (d.unit_interest = '' OR d.unit_interest ILIKE ${'%' + unitParam + '%'})` : sql``}
            ORDER BY d.created_at DESC
          `
        : await sql`
            SELECT d.*, l.full_name AS lead_full_name, l.phone_wa AS lead_phone_wa
            FROM sales_os.vault_documents d
            LEFT JOIN sales_os.pipeline_leads l ON l.id = d.lead_id
            WHERE d.tenant_id = ${user.tenantId}
              ${projectIdParam ? sql`AND d.project_id = ${projectIdParam}` : sql``}
              ${leadIdParam ? sql`AND d.lead_id = ${leadIdParam}::uuid` : sql``}
              ${unitParam ? sql`AND (d.unit_interest = '' OR d.unit_interest ILIKE ${'%' + unitParam + '%'})` : sql``}
              AND (d.owner_se_email = ${user.email} OR l.owner_se_email = ${user.email})
            ORDER BY d.created_at DESC
          `;
      sendJson(res, 200, { ok: true, documents: rows });
      return;
    }

    const VAULT_DOC_TYPES = [
      'KTP', 'KK', 'NPWP', 'SLIP_GAJI', 'REKENING_KORAN', 'SURAT_NIKAH', 'SPT_TAHUNAN',
      'SPKB', 'PPJB', 'AJB', 'BAST', 'GARANSI', 'LAINNYA',
    ];
    const VAULT_REQUIRED_DOCS = ['SPKB', 'PPJB', 'AJB', 'BAST'];
    const vaultWarrantyStatus = (expiresAt: string | null): 'AKTIF' | 'HABIS' | 'BELUM_DIKETAHUI' => {
      if (!expiresAt) return 'BELUM_DIKETAHUI';
      const end = new Date(`${expiresAt}T23:59:59`).getTime();
      if (Number.isNaN(end)) return 'BELUM_DIKETAHUI';
      return end >= Date.now() ? 'AKTIF' : 'HABIS';
    };
    const normalizeVaultWarrantyDate = (raw: unknown): string | null => {
      const val = String(raw || '').trim();
      if (!val) return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return null;
      return val;
    };
    const buildVaultConsumerRef = (leadId: string | null, leadName: string) =>
      leadId ? `LEAD:${leadId}` : `MANUAL:${leadName.trim().toLowerCase().replace(/\s+/g, ' ')}`;

    async function summarizeVaultForLead(tenantId: string, leadId: string | null, unitCode?: string | null) {
      if (!leadId) {
        return {
          docTypes: [] as string[],
          warrantyStatus: 'BELUM_DIKETAHUI' as 'AKTIF' | 'HABIS' | 'BELUM_DIKETAHUI',
          warrantyExpiresAt: null as string | null,
        };
      }
      const unitFilter = String(unitCode || '').trim();
      const docs: any[] = await sql`
        SELECT doc_type, warranty_expires_at::text AS warranty_expires_at FROM sales_os.vault_documents
        WHERE tenant_id = ${tenantId} AND lead_id = ${leadId}::uuid
          ${unitFilter ? sql`AND (unit_interest = '' OR unit_interest ILIKE ${'%' + unitFilter + '%'})` : sql``}
      `;
      const spkbRows: any[] = await sql`
        SELECT units_snapshot FROM sales_os.spkb_documents
        WHERE tenant_id = ${tenantId} AND lead_id = ${leadId} AND status = 'ISSUED'
        LIMIT 1
      `.catch(() => []);
      const spkbMatchesUnit =
        !unitFilter ||
        (Array.isArray(spkbRows[0]?.units_snapshot) &&
          spkbRows[0].units_snapshot.some((u: any) => {
            const code = String(u?.unitCode || '').toLowerCase();
            return code && (code.includes(unitFilter.toLowerCase()) || unitFilter.toLowerCase().includes(code));
          }));
      const docTypes = Array.from(
        new Set([
          ...docs.map((d) => String(d.doc_type || '')).filter(Boolean),
          ...(spkbRows.length && spkbMatchesUnit ? ['SPKB'] : []),
        ])
      );
      const warrantyDates = docs
        .map((d) => (d.warranty_expires_at ? String(d.warranty_expires_at).slice(0, 10) : ''))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();
      const warrantyExpiresAt = warrantyDates.length ? warrantyDates[warrantyDates.length - 1] : null;
      return { docTypes, warrantyStatus: vaultWarrantyStatus(warrantyExpiresAt), warrantyExpiresAt };
    }

    if (pathname === '/api/vault/eligibility' && req.method === 'GET') {
      const leadId = String(parsedUrl.searchParams.get('leadId') || '').trim();
      const unit = String(parsedUrl.searchParams.get('unit') || '').trim();
      if (!leadId && !unit) {
        sendJson(res, 400, { ok: false, error: 'Parameter leadId atau unit wajib diisi.' });
        return;
      }
      const rows: any[] = await sql`
        SELECT id, lead_id, lead_name, unit_interest, doc_type, status, file_name,
               payment_method, warranty_expires_at::text AS warranty_expires_at, created_at
        FROM sales_os.vault_documents
        WHERE tenant_id = ${user.tenantId}
          ${leadId ? sql`AND lead_id = ${leadId}::uuid` : sql``}
          ${unit ? sql`AND unit_interest ILIKE ${'%' + unit + '%'}` : sql``}
        ORDER BY created_at DESC
      `;
      const presentTypes = Array.from(new Set(rows.map((r) => String(r.doc_type || '').toUpperCase())));
      const spkbRows: any[] = leadId
        ? await sql`
            SELECT units_snapshot FROM sales_os.spkb_documents
            WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId} AND status = 'ISSUED'
            LIMIT 1
          `.catch(() => [])
        : [];
      const spkbMatchesUnit =
        !unit ||
        (Array.isArray(spkbRows[0]?.units_snapshot) &&
          spkbRows[0].units_snapshot.some((u: any) => {
            const code = String(u?.unitCode || '').toLowerCase();
            return code && (code.includes(unit.toLowerCase()) || unit.toLowerCase().includes(code));
          }));
      if (spkbRows.length && spkbMatchesUnit && !presentTypes.includes('SPKB')) presentTypes.push('SPKB');
      const requiredPresent = VAULT_REQUIRED_DOCS.filter((t) => presentTypes.includes(t));
      const missingRequired = VAULT_REQUIRED_DOCS.filter((t) => !presentTypes.includes(t));
      const warrantyDates = rows
        .map((r) => (r.warranty_expires_at ? String(r.warranty_expires_at).slice(0, 10) : ''))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();
      const warrantyExpiresAt = warrantyDates.length ? warrantyDates[warrantyDates.length - 1] : null;
      sendJson(res, 200, {
        ok: true,
        documents: rows.map((r) => ({
          id: String(r.id),
          leadId: r.lead_id ? String(r.lead_id) : null,
          leadName: String(r.lead_name || ''),
          unitInterest: String(r.unit_interest || ''),
          docType: String(r.doc_type || ''),
          status: String(r.status || ''),
          fileName: String(r.file_name || ''),
          paymentMethod: r.payment_method ? String(r.payment_method) : null,
          warrantyExpiresAt: r.warranty_expires_at ? String(r.warranty_expires_at).slice(0, 10) : null,
        })),
        presentTypes,
        requiredPresent,
        missingRequired,
        verifiedDocTypes: Array.from(
          new Set(rows.filter((r) => String(r.status) === 'TERVERIFIKASI').map((r) => String(r.doc_type)))
        ),
        warrantyStatus: vaultWarrantyStatus(warrantyExpiresAt),
        warrantyExpiresAt,
      });
      return;
    }

    if (pathname === '/api/vault/documents' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const leadIdRaw = body.leadId ? String(body.leadId).trim() : '';
      let leadName = String(body.leadName || '').trim();
      let unitInterest = String(body.unitInterest || '').trim();
      let ownerSeEmail = user.email;
      let resolvedLeadId: string | null = null;

      if (leadIdRaw) {
        const leadRows = await sql`
          SELECT id, full_name, unit_interest, owner_se_email
          FROM sales_os.pipeline_leads
          WHERE id = ${leadIdRaw}::uuid AND tenant_id = ${user.tenantId}
          LIMIT 1
        `;
        if (leadRows.length === 0) {
          sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan pada proyek/tenant ini.' });
          return;
        }
        resolvedLeadId = String(leadRows[0].id);
        leadName = String(leadRows[0].full_name);
        if (!unitInterest) unitInterest = String(leadRows[0].unit_interest || '');
        ownerSeEmail = String(leadRows[0].owner_se_email || user.email);
      }

      if (!leadName) {
        sendJson(res, 400, { ok: false, error: 'Nama lead / debitur wajib dipilih atau diisi.' });
        return;
      }

      const itemsRaw = Array.isArray(body.documents) && body.documents.length > 0
        ? body.documents
        : [
            {
              docType: body.docType,
              fileName: body.fileName,
              fileSize: body.fileSize,
              accessGrantedBanks: body.accessGrantedBanks,
            },
          ];

      const inserted: any[] = [];
      const consumerRef = buildVaultConsumerRef(resolvedLeadId, leadName);
      const rawPaymentMethod = String(body.paymentMethod || '').trim().toUpperCase();
      const paymentMethod = ['CASH_KERAS', 'CASH_TEMPO', 'KPR', 'LAINNYA'].includes(rawPaymentMethod)
        ? rawPaymentMethod
        : null;
      for (const item of itemsRaw) {
        const docType = String(item.docType || 'KTP').trim().toUpperCase();
        if (!VAULT_DOC_TYPES.includes(docType)) {
          sendJson(res, 400, { ok: false, error: `Tipe dokumen ${docType} tidak dikenal.` });
          return;
        }
        const fileName = String(item.fileName || '').trim();
        if (!fileName) continue;
        const fileSize = String(item.fileSize || '1.0 MB').trim();
        const fileDataUrl = item.fileDataUrl ? String(item.fileDataUrl) : null;
        const mimeType = item.mimeType ? String(item.mimeType).slice(0, 120) : null;
        const banks = Array.isArray(item.accessGrantedBanks) ? item.accessGrantedBanks : [];
        const warrantyExpiresAt = normalizeVaultWarrantyDate(item.warrantyExpiresAt || body.warrantyExpiresAt);
        const rows = await sql`
          INSERT INTO sales_os.vault_documents (
            tenant_id, project_id, lead_id, owner_se_email, lead_name, unit_interest,
            doc_type, file_name, file_size, file_data_url, mime_type, status, access_granted_banks,
            consumer_ref, payment_method, warranty_expires_at
          ) VALUES (
            ${user.tenantId}, ${projectId}, ${resolvedLeadId}::uuid, ${ownerSeEmail}, ${leadName},
            ${unitInterest}, ${docType}, ${fileName}, ${fileSize}, ${fileDataUrl}, ${mimeType}, 'PERLU_REVIEW', ${JSON.stringify(banks)}::jsonb,
            ${consumerRef}, ${paymentMethod}, ${warrantyExpiresAt}::date
          )
          RETURNING *
        `;
        if (rows[0]) inserted.push(rows[0]);
      }

      if (inserted.length === 0) {
        sendJson(res, 400, { ok: false, error: 'Minimal 1 berkas dokumen valid wajib diunggah.' });
        return;
      }
      sendJson(res, 201, { ok: true, documents: inserted });
      return;
    }

    if (pathname === '/api/vault/documents' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID dokumen wajib diisi.' });
        return;
      }
      const nextStatus = body.status ? String(body.status).trim().toUpperCase() : null;
      if (nextStatus && !['TERVERIFIKASI', 'PERLU_REVIEW', 'DITOLAK', 'EXPIRED'].includes(nextStatus)) {
        sendJson(res, 400, { ok: false, error: 'Status dokumen tidak valid.' });
        return;
      }
      if (nextStatus && !['SM', 'ADMIN', 'TL', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM, Admin, TL, atau Direksi yang dapat menyetujui/menolak dokumen.' });
        return;
      }
      const banks = Array.isArray(body.accessGrantedBanks) ? body.accessGrantedBanks : null;
      const reviewNotes = body.reviewNotes !== undefined ? String(body.reviewNotes) : null;
      const docType = body.docType ? String(body.docType).trim().toUpperCase() : null;
      if (docType && !VAULT_DOC_TYPES.includes(docType)) {
        sendJson(res, 400, { ok: false, error: `Tipe dokumen ${docType} tidak dikenal.` });
        return;
      }
      const rawPaymentMethod = body.paymentMethod !== undefined ? String(body.paymentMethod || '').trim().toUpperCase() : null;
      const paymentMethod =
        rawPaymentMethod === null
          ? null
          : ['CASH_KERAS', 'CASH_TEMPO', 'KPR', 'LAINNYA'].includes(rawPaymentMethod)
            ? rawPaymentMethod
            : null;
      const warrantyExpiresAt =
        body.warrantyExpiresAt !== undefined ? normalizeVaultWarrantyDate(body.warrantyExpiresAt) : null;
      const fileName = body.fileName ? String(body.fileName).trim() : null;
      const fileSize = body.fileSize ? String(body.fileSize).trim() : null;
      const unitInterest = body.unitInterest !== undefined ? String(body.unitInterest).trim() : null;
      const leadName = body.leadName ? String(body.leadName).trim() : null;
      const isWideRole = ['SM', 'ADMIN', 'TL', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);

      const updated = isWideRole
        ? await sql`
            UPDATE sales_os.vault_documents
            SET
              status = COALESCE(${nextStatus}, status),
              reviewed_by = COALESCE(${nextStatus ? user.name : null}::text, reviewed_by),
              review_notes = COALESCE(${reviewNotes}, review_notes),
              access_granted_banks = COALESCE(${banks ? JSON.stringify(banks) : null}::jsonb, access_granted_banks),
              payment_method = COALESCE(${paymentMethod}, payment_method),
              warranty_expires_at = COALESCE(${warrantyExpiresAt}::date, warranty_expires_at),
              doc_type = COALESCE(${docType}, doc_type),
              file_name = COALESCE(${fileName}, file_name),
              file_size = COALESCE(${fileSize}, file_size),
              unit_interest = COALESCE(${unitInterest}, unit_interest),
              lead_name = COALESCE(${leadName}, lead_name),
              updated_at = NOW()
            WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
            RETURNING *
          `
        : await sql`
            UPDATE sales_os.vault_documents
            SET
              access_granted_banks = COALESCE(${banks ? JSON.stringify(banks) : null}::jsonb, access_granted_banks),
              payment_method = COALESCE(${paymentMethod}, payment_method),
              warranty_expires_at = COALESCE(${warrantyExpiresAt}::date, warranty_expires_at),
              doc_type = COALESCE(${docType}, doc_type),
              file_name = COALESCE(${fileName}, file_name),
              file_size = COALESCE(${fileSize}, file_size),
              unit_interest = COALESCE(${unitInterest}, unit_interest),
              lead_name = COALESCE(${leadName}, lead_name),
              updated_at = NOW()
            WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId} AND owner_se_email = ${user.email}
            RETURNING *
          `;
      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Dokumen tidak ditemukan atau tidak memiliki akses ubah.' });
        return;
      }
      sendJson(res, 200, { ok: true, document: updated[0] });
      return;
    }

    if (pathname === '/api/vault/documents' && req.method === 'DELETE') {
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID dokumen wajib diisi.' });
        return;
      }
      const isWideRole = ['SM', 'ADMIN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const deleted = isWideRole
        ? await sql`DELETE FROM sales_os.vault_documents WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId} RETURNING id`
        : await sql`
            DELETE FROM sales_os.vault_documents d
            WHERE d.id = ${id}::uuid
              AND d.tenant_id = ${user.tenantId}
              AND (
                d.owner_se_email = ${user.email}
                OR EXISTS (
                  SELECT 1 FROM sales_os.pipeline_leads l
                  WHERE l.id = d.lead_id AND l.owner_se_email = ${user.email}
                )
              )
            RETURNING d.id
          `;
      if (deleted.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Dokumen tidak ditemukan atau tidak memiliki akses hapus.' });
        return;
      }
      sendJson(res, 200, { ok: true, id });
      return;
    }

    // PENGAJUAN KPR BANK (REAL DB + AUTO-SYNC LEAD KPR)
    if (pathname === '/api/kpr/applications' && req.method === 'GET') {
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);

      const kprLeads = isWideRole
        ? await sql`
            SELECT l.id, l.project_id, l.owner_se_email, l.full_name, l.phone_wa, l.unit_interest, l.cluster_interest, l.unit_price_idr
            FROM sales_os.pipeline_leads l
            WHERE l.tenant_id = ${user.tenantId}
              ${projectIdParam ? sql`AND l.project_id = ${projectIdParam}` : sql``}
              AND (
                l.stage = 'DP_KPR_PROCESS'
                OR (l.stage = 'BOOKING' AND UPPER(COALESCE(l.payment_scheme, '')) LIKE '%KPR%')
              )
              AND NOT EXISTS (
                SELECT 1 FROM sales_os.bank_applications b
                WHERE b.lead_id = l.id AND b.tenant_id = l.tenant_id
              )
          `
        : await sql`
            SELECT l.id, l.project_id, l.owner_se_email, l.full_name, l.phone_wa, l.unit_interest, l.cluster_interest, l.unit_price_idr
            FROM sales_os.pipeline_leads l
            WHERE l.tenant_id = ${user.tenantId}
              ${projectIdParam ? sql`AND l.project_id = ${projectIdParam}` : sql``}
              AND l.owner_se_email = ${user.email}
              AND (
                l.stage = 'DP_KPR_PROCESS'
                OR (l.stage = 'BOOKING' AND UPPER(COALESCE(l.payment_scheme, '')) LIKE '%KPR%')
              )
              AND NOT EXISTS (
                SELECT 1 FROM sales_os.bank_applications b
                WHERE b.lead_id = l.id AND b.tenant_id = l.tenant_id
              )
          `;

      for (const lead of kprLeads) {
        const estPlafond = Math.round(Number(lead.unit_price_idr || 650000000) * 0.8);
        await sql`
          INSERT INTO sales_os.bank_applications (
            tenant_id, project_id, lead_id, owner_se_email, applicant_name, applicant_phone,
            unit_code, cluster, target_bank, plafond_amount, status, status_notes, source_mode
          ) VALUES (
            ${user.tenantId},
            ${String(lead.project_id || projectIdParam || user.projectId || 'the-park-sukoharjo')},
            ${lead.id}::uuid,
            ${String(lead.owner_se_email)},
            ${String(lead.full_name)},
            ${String(lead.phone_wa || '')},
            ${String(lead.unit_interest || 'Unit KPR')},
            ${String(lead.cluster_interest || '')},
            'Bank BSI',
            ${estPlafond},
            'SUBMITTED_TO_BANK',
            'Otomatis masuk dari Lead kategori KPR. Silakan sesuaikan bank tujuan, plafond & progres berkas.',
            'LEAD_AUTO'
          )
        `;
      }

      const rows = isWideRole
        ? await sql`
            SELECT * FROM sales_os.bank_applications
            WHERE tenant_id = ${user.tenantId}
              ${projectIdParam ? sql`AND project_id = ${projectIdParam}` : sql``}
            ORDER BY created_at DESC
          `
        : await sql`
            SELECT * FROM sales_os.bank_applications
            WHERE tenant_id = ${user.tenantId}
              ${projectIdParam ? sql`AND project_id = ${projectIdParam}` : sql``}
              AND owner_se_email = ${user.email}
            ORDER BY created_at DESC
          `;
      sendJson(res, 200, { ok: true, applications: rows });
      return;
    }

    if (pathname === '/api/kpr/applications' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const leadIdRaw = body.leadId ? String(body.leadId).trim() : '';
      let resolvedLeadId: string | null = null;
      let applicantName = String(body.applicantName || '').trim();
      let applicantPhone = String(body.applicantPhone || '').trim();
      let unitCode = String(body.unitCode || '').trim();
      let cluster = String(body.cluster || '').trim();
      let ownerSeEmail = user.email;
      let sourceMode = 'MANUAL';

      if (leadIdRaw) {
        const leadRows = await sql`
          SELECT id, full_name, phone_wa, unit_interest, cluster_interest, owner_se_email
          FROM sales_os.pipeline_leads
          WHERE id = ${leadIdRaw}::uuid AND tenant_id = ${user.tenantId}
          LIMIT 1
        `;
        if (leadRows.length === 0) {
          sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan.' });
          return;
        }
        resolvedLeadId = String(leadRows[0].id);
        applicantName = applicantName || String(leadRows[0].full_name);
        applicantPhone = applicantPhone || String(leadRows[0].phone_wa || '');
        unitCode = unitCode || String(leadRows[0].unit_interest || '');
        cluster = cluster || String(leadRows[0].cluster_interest || '');
        ownerSeEmail = String(leadRows[0].owner_se_email || user.email);
        sourceMode = 'LEAD_SELECTED';
      }

      if (!applicantName || !unitCode) {
        sendJson(res, 400, { ok: false, error: 'Nama pemohon dan unit wajib diisi.' });
        return;
      }

      const targetBank = String(body.targetBank || 'Bank BSI').trim();
      const plafondAmount = Math.max(0, Number(body.plafondAmount || 0));
      const statusNotes = String(body.statusNotes || 'Pengajuan KPR baru ditambahkan.').trim();
      const assignedAnalyst = body.assignedAnalyst ? String(body.assignedAnalyst).trim() : null;
      if (!cluster) {
        cluster = unitCode.toLowerCase().includes('nagoya')
          ? 'Nagoya'
          : unitCode.toLowerCase().includes('osaka')
          ? 'Osaka'
          : unitCode.toLowerCase().includes('tokyo')
          ? 'Tokyo'
          : 'Umum';
      }

      const inserted = await sql`
        INSERT INTO sales_os.bank_applications (
          tenant_id, project_id, lead_id, owner_se_email, applicant_name, applicant_phone,
          unit_code, cluster, target_bank, plafond_amount, status, status_notes, assigned_analyst, source_mode
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${resolvedLeadId}::uuid, ${ownerSeEmail}, ${applicantName},
          ${applicantPhone}, ${unitCode}, ${cluster}, ${targetBank}, ${plafondAmount},
          'SUBMITTED_TO_BANK', ${statusNotes}, ${assignedAnalyst}, ${sourceMode}
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, application: inserted[0] });
      return;
    }

    if (pathname === '/api/kpr/applications' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID pengajuan KPR wajib diisi.' });
        return;
      }
      const nextStatus = body.status ? String(body.status).trim() : null;
      const targetBank = body.targetBank ? String(body.targetBank).trim() : null;
      const plafondAmount = body.plafondAmount !== undefined ? Number(body.plafondAmount) : null;
      const statusNotes = body.statusNotes !== undefined ? String(body.statusNotes) : null;
      const assignedAnalyst = body.assignedAnalyst !== undefined ? String(body.assignedAnalyst) : null;
      const applicantName = body.applicantName ? String(body.applicantName).trim() : null;
      const applicantPhone = body.applicantPhone !== undefined ? String(body.applicantPhone).trim() : null;
      const unitCode = body.unitCode ? String(body.unitCode).trim() : null;
      const cluster = body.cluster ? String(body.cluster).trim() : null;
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);

      const updated = isWideRole
        ? await sql`
            UPDATE sales_os.bank_applications
            SET
              status = COALESCE(${nextStatus}, status),
              target_bank = COALESCE(${targetBank}, target_bank),
              plafond_amount = COALESCE(${plafondAmount}, plafond_amount),
              status_notes = COALESCE(${statusNotes}, status_notes),
              assigned_analyst = COALESCE(${assignedAnalyst}, assigned_analyst),
              applicant_name = COALESCE(${applicantName}, applicant_name),
              applicant_phone = COALESCE(${applicantPhone}, applicant_phone),
              unit_code = COALESCE(${unitCode}, unit_code),
              cluster = COALESCE(${cluster}, cluster),
              sp3k_expiry_date = CASE WHEN ${nextStatus} = 'SP3K_TERBIT' AND sp3k_expiry_date IS NULL THEN (CURRENT_DATE + INTERVAL '30 days')::date ELSE sp3k_expiry_date END,
              updated_at = NOW()
            WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
            RETURNING *
          `
        : await sql`
            UPDATE sales_os.bank_applications
            SET
              status = COALESCE(${nextStatus}, status),
              target_bank = COALESCE(${targetBank}, target_bank),
              plafond_amount = COALESCE(${plafondAmount}, plafond_amount),
              status_notes = COALESCE(${statusNotes}, status_notes),
              assigned_analyst = COALESCE(${assignedAnalyst}, assigned_analyst),
              applicant_name = COALESCE(${applicantName}, applicant_name),
              applicant_phone = COALESCE(${applicantPhone}, applicant_phone),
              unit_code = COALESCE(${unitCode}, unit_code),
              cluster = COALESCE(${cluster}, cluster),
              sp3k_expiry_date = CASE WHEN ${nextStatus} = 'SP3K_TERBIT' AND sp3k_expiry_date IS NULL THEN (CURRENT_DATE + INTERVAL '30 days')::date ELSE sp3k_expiry_date END,
              updated_at = NOW()
            WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId} AND owner_se_email = ${user.email}
            RETURNING *
          `;
      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Pengajuan KPR tidak ditemukan atau tidak memiliki akses ubah.' });
        return;
      }
      if (String(updated[0].status) === 'AKAD_KREDIT') {
        await spawnLegalMilestoneOnAkad({
          tenantId: user.tenantId,
          projectId: String(updated[0].project_id || 'the-park-sukoharjo'),
          kprAppId: String(updated[0].id),
          applicantName: String(updated[0].applicant_name || 'Pembeli'),
          unitCode: String(updated[0].unit_code || 'Unit'),
          actorEmail: user.email,
        }).catch(() => {});
      }
      sendJson(res, 200, { ok: true, application: updated[0] });
      return;
    }

    if (pathname === '/api/kpr/applications' && req.method === 'DELETE') {
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID pengajuan KPR wajib diisi.' });
        return;
      }
      const isWideRole = ['TL', 'SM', 'DIREKSI', 'ADMIN', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const deleted = isWideRole
        ? await sql`DELETE FROM sales_os.bank_applications WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId} RETURNING id`
        : await sql`DELETE FROM sales_os.bank_applications WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId} AND owner_se_email = ${user.email} RETURNING id`;
      if (deleted.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Pengajuan KPR tidak ditemukan atau tidak memiliki akses hapus.' });
        return;
      }
      sendJson(res, 200, { ok: true, id });
      return;
    }

    // PERMISSIONS (USER & ROLE MATRIX)
    if (pathname === '/api/permissions/me' && req.method === 'GET') {
      const permissions = await getEffectivePermissionsForUser(
        user.tenantId,
        user.userId,
        user.role
      );
      sendJson(res, 200, { ok: true, permissions, features: PLATFORM_FEATURES });
      return;
    }

    if (pathname === '/api/superadmin/permissions' && req.method === 'GET') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN', 'ADMIN', 'SM', 'IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Akses ditolak untuk manajemen permission.' });
        return;
      }
      const scopeType = (parsedUrl.searchParams.get('scopeType') || 'USER').toUpperCase() as 'USER' | 'ROLE';
      const targetUserId = parsedUrl.searchParams.get('targetUserId') || undefined;
      const targetRole = parsedUrl.searchParams.get('targetRole') || undefined;
      const users = await listTenantUsers(user.tenantId);
      const matrix = await getScopePermissionMatrix(user.tenantId, scopeType, targetUserId, targetRole);
      sendJson(res, 200, {
        ok: true,
        features: PLATFORM_FEATURES,
        allowedRoles: BASIC_ORG_ROLES,
        users,
        matrix,
      });
      return;
    }

    if (pathname === '/api/superadmin/permissions' && req.method === 'PUT') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN', 'ADMIN', 'IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Superadmin IT / Superadmin / Admin / IT yang dapat menyimpan permission.' });
        return;
      }
      const body = await readJsonBody(req);
      const scopeType = String(body.scopeType || 'USER').toUpperCase() === 'ROLE' ? 'ROLE' : 'USER';
      const targetUserId = body.targetUserId ? String(body.targetUserId) : undefined;
      const targetRole = body.targetRole ? String(body.targetRole) : undefined;
      const permissions = (body.permissions || {}) as Record<string, any>;
      await saveScopePermissions({
        tenantId: user.tenantId,
        scopeType,
        targetUserId,
        targetRole,
        permissions,
        updatedBy: user.email,
      });
      sendJson(res, 200, { ok: true });
      return;
    }

    // BERANDA "HARI INI": daftar tugas ringkas sesuai peran (cache 60 detik)
    if (pathname === '/api/today-tasks' && req.method === 'GET') {
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const emailLower = String(user.email || '').toLowerCase();
      const cacheKey = `${user.tenantId}|${user.role}|${emailLower}|${projectIdParam}`;
      const cached = todayTasksCache.get(cacheKey);
      if (cached && Date.now() - cached.at < 60000) {
        sendJson(res, 200, cached.data);
        return;
      }

      const bookingStages = ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'];
      const openStages = ['NEW', 'CONTACTED'];
      const projectFilter = projectIdParam ? sql`AND project_id = ${projectIdParam}` : sql``;
      const [leadRows, userRows, vaultRows, kprRows, invoiceRows, escRows, unitRows, logRows, approvalRows, complaintRows, commRuleRows] =
        await Promise.all([
          sql`SELECT id, full_name, phone_wa, owner_se_email, owner_se_name, stage, response_time_seconds, is_in_pool, next_action_date, created_at FROM sales_os.pipeline_leads WHERE tenant_id = ${user.tenantId}`.catch(() => []),
          sql`SELECT id, name, email, role, supervisor_email, COALESCE(staff_code, '') AS staff_code, COALESCE(team_leader_email, '') AS team_leader_email, COALESCE(sales_manager_email, '') AS sales_manager_email, is_active FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}`.catch(() => []),
          sql`SELECT id, status FROM sales_os.vault_documents WHERE tenant_id = ${user.tenantId} ${projectFilter}`.catch(() => []),
          sql`SELECT id, status FROM sales_os.bank_applications WHERE tenant_id = ${user.tenantId} ${projectFilter}`.catch(() => []),
          sql`SELECT id, status FROM sales_os.payment_invoices WHERE tenant_id = ${user.tenantId}`.catch(() => []),
          sql`SELECT id, status FROM sales_os.escalation_requests WHERE tenant_id = ${user.tenantId}`.catch(() => []),
          sql`SELECT id, unit_code, status, price_cash FROM sales_os.project_units WHERE tenant_id = ${user.tenantId} ${projectFilter}`.catch(() => []),
          sql`SELECT se_email, se_name, log_type, payload, created_at FROM sales_os.se_field_logs WHERE created_at >= CURRENT_DATE ORDER BY created_at DESC`.catch(() => []),
          sql`SELECT id, status FROM sales_os.server_approvals WHERE tenant_id = ${user.tenantId} AND status IN ('PENDING', 'APPROVED_1')`.catch(() => []),
          sql`SELECT id, status, reported_at, sla_target_hours FROM sales_os.complaint_tickets WHERE tenant_id = ${user.tenantId} AND closed_at IS NULL ${projectFilter}`.catch(() => []),
          sql`SELECT COALESCE(company_commission_cap_percent, 3.50) AS cap_pct FROM sales_os.commission_rules WHERE tenant_id = ${user.tenantId} ORDER BY updated_at DESC LIMIT 1`.catch(() => []),
        ]);

      const seList = userRows.filter((u: any) => u.role === 'SE' && u.is_active);
      const teamOfRequester = seList.filter(
        (u: any) => String(u.supervisor_email || '').toLowerCase() === emailLower
      );
      const scopedEmails = new Set<string>(
        user.role === 'SE'
          ? [emailLower]
          : (user.role === 'TL' || user.role === 'SM') && teamOfRequester.length > 0
          ? teamOfRequester.map((u: any) => String(u.email).toLowerCase())
          : seList.map((u: any) => String(u.email).toLowerCase())
      );
      const isSeScope = user.role === 'SE';
      const scopedLeads = leadRows.filter((l: any) => {
        if (isSeScope) return String(l.owner_se_email || '').toLowerCase() === emailLower;
        if (scopedEmails.size === 0) return true;
        return scopedEmails.has(String(l.owner_se_email || '').toLowerCase());
      });
      const teamScopedLeads = isSeScope
        ? leadRows.filter((l: any) => scopedEmails.has(String(l.owner_se_email || '').toLowerCase()))
        : scopedLeads;

      const countBy = (rows: any[], predicate: (row: any) => boolean) => rows.filter(predicate).length;
      const todayIso = new Date().toISOString().slice(0, 10);

      const needResponse = countBy(
        scopedLeads,
        (l: any) =>
          openStages.includes(String(l.stage)) &&
          !l.is_in_pool &&
          (l.response_time_seconds === null || l.response_time_seconds === undefined || Number(l.response_time_seconds) > 300)
      );
      const followUpToday = countBy(
        scopedLeads,
        (l: any) =>
          !bookingStages.includes(String(l.stage)) &&
          Boolean(l.next_action_date) &&
          String(l.next_action_date).slice(0, 10) <= todayIso
      );
      const myBookings = countBy(scopedLeads, (l: any) => bookingStages.includes(String(l.stage)));
      const teamNeedResponse = countBy(
        teamScopedLeads,
        (l: any) =>
          openStages.includes(String(l.stage)) &&
          !l.is_in_pool &&
          (l.response_time_seconds === null || l.response_time_seconds === undefined || Number(l.response_time_seconds) > 300)
      );
      const pooledLeads = countBy(teamScopedLeads, (l: any) => Boolean(l.is_in_pool));
      const pendingApprovals = approvalRows.length;
      const vaultPending = countBy(vaultRows, (v: any) => String(v.status) === 'PERLU_REVIEW');
      const kprProgress = countBy(kprRows, (b: any) => ['SUBMITTED_TO_BANK', 'ANALYST_REVIEW'].includes(String(b.status)));
      const invoicePending = countBy(invoiceRows, (i: any) => String(i.status) === 'PENDING');
      const escalationPending = countBy(escRows, (e: any) => String(e.status).toLowerCase().includes('menunggu'));
      const unitNoPrice = countBy(unitRows, (u: any) => !u.price_cash || Number(u.price_cash) <= 0);
      const complaintsOpen = complaintRows.length;
      const nowMs = Date.now();
      const complaintsOverdue = countBy(complaintRows, (c: any) => {
        const reported = new Date(c.reported_at).getTime();
        const targetHours = Number(c.sla_target_hours || 24);
        return Number.isFinite(reported) && reported + targetHours * 3600 * 1000 < nowMs;
      });
      const reportsIn = new Set(logRows.map((l: any) => String(l.se_email || '').toLowerCase()));
      const teamReportMissing =
        user.role === 'TL' || user.role === 'SM'
          ? (teamOfRequester.length > 0 ? teamOfRequester : seList).filter(
              (u: any) => !reportsIn.has(String(u.email).toLowerCase())
            ).length
          : 0;

      type TodayTask = {
        id: string;
        title: string;
        hint: string;
        count: number;
        ctaLabel: string;
        targetView: string;
        targetTab?: string;
        tone: 'urgent' | 'warn' | 'info';
      };
      const tasks: TodayTask[] = [];
      const push = (task: TodayTask) => tasks.push(task);

      if (isSeScope) {
        push({ id: 'lead-need-response', title: 'Lead butuh respons', hint: 'Balas sebelum 5 menit agar tidak dialihkan otomatis.', count: needResponse, ctaLabel: 'Tangani', targetView: 'pipeline', tone: needResponse > 0 ? 'urgent' : 'info' });
        push({ id: 'follow-up-today', title: 'Follow-up hari ini', hint: 'Lead yang sudah dijadwalkan untuk dihubungi.', count: followUpToday, ctaLabel: 'Lihat daftar', targetView: 'pipeline', tone: followUpToday > 0 ? 'warn' : 'info' });
        push({ id: 'my-bookings', title: 'Booking saya', hint: 'Lead yang sudah booking sampai akad.', count: myBookings, ctaLabel: 'Lihat booking', targetView: 'files', targetTab: 'booking', tone: 'info' });
      }

      if (user.role === 'TL') {
        push({ id: 'team-need-response', title: 'Lead belum direspons tim', hint: 'Cek SE yang belum membalas lead baru.', count: teamNeedResponse, ctaLabel: 'Lihat tim', targetView: 'kinerja_se', tone: teamNeedResponse > 0 ? 'urgent' : 'info' });
        push({ id: 'pooled-leads', title: 'Lead siap dialihkan', hint: 'Lead yang sudah masuk pool pembagian.', count: pooledLeads, ctaLabel: 'Atur lead', targetView: 'pipeline', tone: pooledLeads > 0 ? 'warn' : 'info' });
        push({ id: 'pending-approvals', title: 'Persetujuan menunggu', hint: 'Diskon, refund, atau skema mitra menunggu keputusan.', count: pendingApprovals, ctaLabel: 'Setujui', targetView: 'approvals', tone: pendingApprovals > 0 ? 'urgent' : 'info' });
        push({ id: 'report-missing', title: 'Laporan harian SE belum masuk', hint: 'SE yang belum mengirim laporan hari ini.', count: teamReportMissing, ctaLabel: 'Lihat laporan', targetView: 'kinerja_se', tone: teamReportMissing > 0 ? 'warn' : 'info' });
      }

      if (user.role === 'SM') {
        push({ id: 'pending-approvals', title: 'Persetujuan menunggu', hint: 'Diskon, refund, skema mitra, atau bank menunggu keputusan Anda.', count: pendingApprovals, ctaLabel: 'Setujui', targetView: 'approvals', tone: pendingApprovals > 0 ? 'urgent' : 'info' });
        push({ id: 'booking-verify', title: 'Booking perlu verifikasi', hint: 'Booking baru yang menunggu konfirmasi H+1.', count: myBookings, ctaLabel: 'Verifikasi', targetView: 'files', targetTab: 'booking', tone: myBookings > 0 ? 'urgent' : 'info' });
        push({ id: 'vault-pending', title: 'Berkas pembeli kurang', hint: 'Dokumen KPR yang belum diperiksa.', count: vaultPending, ctaLabel: 'Periksa berkas', targetView: 'files', targetTab: 'berkas', tone: vaultPending > 0 ? 'warn' : 'info' });
        push({ id: 'unit-no-price', title: 'Unit belum punya harga', hint: 'Lengkapi harga agar unit muncul di website.', count: unitNoPrice, ctaLabel: 'Lengkapi', targetView: 'product', targetTab: 'unit', tone: unitNoPrice > 0 ? 'warn' : 'info' });
        push({ id: 'team-attention', title: 'Anggota tim perlu perhatian', hint: 'SE dengan lead baru yang belum direspons.', count: teamNeedResponse, ctaLabel: 'Lihat tim', targetView: 'kinerja_se', tone: teamNeedResponse > 0 ? 'warn' : 'info' });
        push({ id: 'complaints-sla', title: 'Keluhan terbuka', hint: `${complaintsOverdue} lewat SLA. Tindak lanjuti tiket garansi.`, count: complaintsOpen, ctaLabel: 'Lihat tiket', targetView: 'garansi', tone: complaintsOverdue > 0 ? 'urgent' : complaintsOpen > 0 ? 'warn' : 'info' });
      }

      if (user.role === 'ADMIN' || user.role === 'IT') {
        push({ id: 'booking-verify', title: 'Booking perlu verifikasi', hint: 'Booking baru yang menunggu konfirmasi H+1.', count: myBookings, ctaLabel: 'Verifikasi', targetView: 'files', targetTab: 'booking', tone: myBookings > 0 ? 'urgent' : 'info' });
        push({ id: 'vault-pending', title: 'Berkas pembeli menunggu', hint: 'Dokumen yang menunggu pemeriksaan admin.', count: vaultPending, ctaLabel: 'Periksa berkas', targetView: 'files', targetTab: 'berkas', tone: vaultPending > 0 ? 'warn' : 'info' });
        push({ id: 'kpr-progress', title: 'Pengajuan bank berjalan', hint: 'Pengajuan KPR yang masih diproses bank.', count: kprProgress, ctaLabel: 'Lihat pengajuan', targetView: 'files', targetTab: 'bank', tone: 'info' });
        push({ id: 'invoice-pending', title: 'Tagihan belum dibayar', hint: 'Invoice yang masih menunggu pembayaran.', count: invoicePending, ctaLabel: 'Lihat tagihan', targetView: 'files', targetTab: 'pembayaran', tone: invoicePending > 0 ? 'warn' : 'info' });
        push({ id: 'unit-no-price', title: 'Unit belum punya harga', hint: 'Lengkapi harga agar unit muncul di website.', count: unitNoPrice, ctaLabel: 'Lengkapi', targetView: 'product', targetTab: 'unit', tone: unitNoPrice > 0 ? 'warn' : 'info' });
        push({ id: 'complaints-sla', title: 'Keluhan terbuka', hint: `${complaintsOverdue} lewat SLA. Tindak lanjuti tiket garansi.`, count: complaintsOpen, ctaLabel: 'Lihat tiket', targetView: 'garansi', tone: complaintsOverdue > 0 ? 'urgent' : complaintsOpen > 0 ? 'warn' : 'info' });
      }

      if (user.role === 'DIREKSI') {
        push({ id: 'pending-approvals', title: 'Persetujuan di atas plafon', hint: 'Pengajuan yang butuh persetujuan direksi.', count: pendingApprovals, ctaLabel: 'Setujui', targetView: 'approvals', tone: pendingApprovals > 0 ? 'urgent' : 'info' });
        push({ id: 'escalations', title: 'Eskalasi berjalan', hint: 'Permintaan khusus dari tim lapangan.', count: escalationPending, ctaLabel: 'Tinjau', targetView: 'approvals', tone: escalationPending > 0 ? 'warn' : 'info' });
        push({ id: 'bookings', title: 'Booking aktif', hint: 'Total booking sampai akad di semua proyek.', count: myBookings, ctaLabel: 'Lihat', targetView: 'files', targetTab: 'booking', tone: 'info' });
        push({ id: 'invoice-pending', title: 'Tagihan belum dibayar', hint: 'Invoice yang masih menunggu pembayaran.', count: invoicePending, ctaLabel: 'Lihat tagihan', targetView: 'files', targetTab: 'pembayaran', tone: invoicePending > 0 ? 'warn' : 'info' });
      }

      if (user.role === 'DIGITAL_MARKETING') {
        const [leadStats, campaignStats, contentStats] = await Promise.all([
          sql`SELECT COUNT(*)::int AS leads_week FROM sales_os.pipeline_leads WHERE tenant_id = ${user.tenantId} AND created_at >= NOW() - INTERVAL '7 days'`.catch(() => []),
          sql`SELECT COUNT(*)::int AS aktif FROM sales_os.ad_campaigns WHERE tenant_id = ${user.tenantId} AND status = 'AKTIF'`.catch(() => []),
          sql`SELECT COUNT(*)::int AS review FROM sales_os.creator_content_metrics WHERE tenant_id = ${user.tenantId} AND audit_status = 'UNDER_REVIEW'`.catch(() => []),
        ]);
        const leadsWeek = Number((leadStats as any[])[0]?.leads_week || 0);
        const campaignActive = Number((campaignStats as any[])[0]?.aktif || 0);
        const contentReview = Number((contentStats as any[])[0]?.review || 0);
        const needResponseAll = countBy(
          leadRows,
          (l: any) =>
            openStages.includes(String(l.stage)) &&
            !l.is_in_pool &&
            (l.response_time_seconds === null || l.response_time_seconds === undefined || Number(l.response_time_seconds) > 300)
        );
        push({ id: 'marketing-leads', title: 'Lead baru 7 hari', hint: 'Pembeli yang masuk dari kampanye dan konten minggu ini.', count: leadsWeek, ctaLabel: 'Lihat lead', targetView: 'pipeline', tone: leadsWeek > 0 ? 'warn' : 'info' });
        push({ id: 'marketing-unanswered', title: 'Lead belum direspons', hint: 'Lead baru yang belum dibalas tim sales.', count: needResponseAll, ctaLabel: 'Pantau', targetView: 'pipeline', tone: needResponseAll > 0 ? 'urgent' : 'info' });
        push({ id: 'marketing-campaign', title: 'Kampanye aktif', hint: 'Kampanye iklan yang sedang berjalan.', count: campaignActive, ctaLabel: 'Lihat kampanye', targetView: 'dashboard', tone: 'info' });
        push({ id: 'marketing-content', title: 'Konten menunggu verifikasi', hint: 'Konten kreator yang belum diverifikasi admin.', count: contentReview, ctaLabel: 'Periksa konten', targetView: 'dashboard', tone: contentReview > 0 ? 'warn' : 'info' });
      }

      if (user.role === 'SALES_PARTNER' || user.role === 'REFERRAL_PARTNER') {
        const [refRows, withdrawRows] = await Promise.all([
          sql`SELECT id, status, reward_status, created_at FROM sales_os.referral_leads WHERE tenant_id = ${user.tenantId} AND LOWER(partner_email) = ${emailLower}`.catch(() => []),
          sql`SELECT id, status, amount_idr FROM sales_os.partner_withdrawals WHERE tenant_id = ${user.tenantId} AND LOWER(user_email) = ${emailLower}`.catch(() => []),
        ]);
        const weekAgo = Date.now() - 7 * 86400000;
        const referralNew = (refRows as any[]).filter((r: any) => r.created_at && new Date(r.created_at).getTime() >= weekAgo).length;
        const referralTotal = (refRows as any[]).length;
        const withdrawPending = (withdrawRows as any[]).filter(
          (r: any) => !['paid', 'selesai', 'ditransfer', 'rejected', 'ditolak'].includes(String(r.status || '').toLowerCase())
        ).length;
        push({ id: 'referral-new', title: 'Lead dari link Anda (7 hari)', hint: 'Pembeli yang masuk lewat link referral Anda minggu ini.', count: referralNew, ctaLabel: 'Lihat lead', targetView: user.role === 'SALES_PARTNER' ? 'pipeline' : 'dashboard', tone: referralNew > 0 ? 'warn' : 'info' });
        push({ id: 'referral-total', title: 'Total lead referral', hint: 'Semua pembeli yang pernah masuk lewat link Anda.', count: referralTotal, ctaLabel: 'Lihat riwayat', targetView: 'dashboard', tone: 'info' });
        push({ id: 'komisi-pending', title: 'Pencairan komisi diproses', hint: 'Pengajuan pencairan komisi yang belum selesai.', count: withdrawPending, ctaLabel: 'Cek komisi', targetView: 'dashboard', tone: withdrawPending > 0 ? 'urgent' : 'info' });
      }

      if (user.role === 'CLIPPER') {
        const [metricRows, viewRows] = await Promise.all([
          sql`SELECT id, audit_status FROM sales_os.creator_content_metrics WHERE tenant_id = ${user.tenantId}`.catch(() => []),
          sql`SELECT id, verification_status FROM sales_os.clipper_view_logs WHERE tenant_id = ${user.tenantId} AND LOWER(user_email) = ${emailLower}`.catch(() => []),
        ]);
        const underReview = countBy(metricRows as any[], (m: any) => String(m.audit_status) === 'UNDER_REVIEW');
        const pendingViews = countBy(
          viewRows as any[],
          (v: any) => !['VERIFIED', 'APPROVED', 'VALID'].includes(String(v.verification_status || '').toUpperCase())
        );
        push({ id: 'konten-review', title: 'Konten menunggu verifikasi', hint: 'Klip atau live yang belum diverifikasi admin.', count: underReview, ctaLabel: 'Lihat konten', targetView: 'dashboard', tone: underReview > 0 ? 'warn' : 'info' });
        push({ id: 'tayangan-review', title: 'Tayangan belum divalidasi', hint: 'Laporan tayangan yang menunggu verifikasi.', count: pendingViews, ctaLabel: 'Upload bukti', targetView: 'dashboard', tone: pendingViews > 0 ? 'warn' : 'info' });
      }

      if (user.role === 'LANDOWNER') {
        const [agreementRows, settlementRows, milestoneRows] = await Promise.all([
          sql`SELECT id FROM sales_os.kso_agreements WHERE tenant_id = ${user.tenantId} AND LOWER(landowner_email) = ${emailLower}`.catch(() => []),
          sql`
            SELECT s.id, s.disbursement_status FROM sales_os.kso_settlements s
            JOIN sales_os.kso_agreements a ON a.id = s.agreement_id
            WHERE s.tenant_id = ${user.tenantId} AND LOWER(a.landowner_email) = ${emailLower}
          `.catch(() => []),
          sql`SELECT id, status, target_date FROM sales_os.kso_legal_milestones WHERE tenant_id = ${user.tenantId}`.catch(() => []),
        ]);
        const unpaidSettlements = countBy(
          settlementRows as any[],
          (s: any) => !['paid', 'dibayar', 'selesai', 'transferred'].includes(String(s.disbursement_status || '').toLowerCase())
        );
        const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
        const milestoneDue = countBy(
          milestoneRows as any[],
          (m: any) =>
            String(m.status || '').toLowerCase() !== 'selesai' &&
            Boolean(m.target_date) &&
            String(m.target_date).slice(0, 10) <= in30
        );
        push({ id: 'settlement-pending', title: 'Bagi hasil belum dibayar', hint: 'Settlement yang menunggu pembayaran developer.', count: unpaidSettlements, ctaLabel: 'Lihat settlement', targetView: 'dashboard', tone: unpaidSettlements > 0 ? 'urgent' : 'info' });
        push({ id: 'milestone-due', title: 'Target legal mendekat', hint: 'Target atau dokumen yang jatuh tempo dalam 30 hari.', count: milestoneDue, ctaLabel: 'Periksa', targetView: 'dashboard', tone: milestoneDue > 0 ? 'warn' : 'info' });
        push({ id: 'agreement-total', title: 'Perjanjian KSO aktif', hint: 'Dokumen kerja sama yang tercatat atas nama Anda.', count: (agreementRows as any[]).length, ctaLabel: 'Lihat', targetView: 'dashboard', tone: 'info' });
      }

      if (user.role === 'SUPERADMIN' || user.role === 'SUPERADMIN_IT') {
        const projectStats = await sql`
          SELECT COUNT(*)::int AS total FROM sales_os.projects_registry WHERE tenant_id = ${user.tenantId}
        `.catch(() => []);
        const projectTotal = Number((projectStats as any[])[0]?.total || 0);
        const activeUsers = (userRows as any[]).filter((u: any) => u.is_active).length;
        push({ id: 'pending-approvals', title: 'Persetujuan menunggu', hint: 'Pengajuan tenant yang menunggu keputusan.', count: pendingApprovals, ctaLabel: 'Setujui', targetView: 'approvals', tone: pendingApprovals > 0 ? 'urgent' : 'info' });
        push({ id: 'projects', title: 'Proyek terdaftar', hint: 'Proyek dalam tenant yang sedang Anda kelola.', count: projectTotal, ctaLabel: 'Ringkasan', targetView: 'control_tower', tone: 'info' });
        push({ id: 'users', title: 'Pengguna aktif', hint: 'Akun aktif di tenant ini.', count: activeUsers, ctaLabel: 'Kelola pengguna', targetView: 'org_users', tone: 'info' });
      }

      // Ringkasan terarah untuk Tampilan Sederhana (SE, TL, SM)
      const userByEmail = new Map<string, any>();
      for (const u of userRows as any[]) {
        userByEmail.set(String(u.email || '').toLowerCase(), u);
      }
      const attendanceLogsToday = (logRows as any[]).filter((l: any) => {
        const lt = String(l.log_type || '').toLowerCase();
        return lt === 'attendance' || lt === 'checkin' || lt === 'absen';
      });
      const latestAttendanceByEmail = new Map<string, any>();
      for (const l of attendanceLogsToday) {
        const em = String(l.se_email || '').toLowerCase();
        if (!em || latestAttendanceByEmail.has(em)) continue;
        const p = l.payload && typeof l.payload === 'object' ? l.payload : {};
        const checkInTime = String(p.checkInTime || p.check_in_at || l.created_at || '');
        const photoUrl = String(p.photoDataUrl || p.photoUrl || p.photo_url || '');
        latestAttendanceByEmail.set(em, {
          email: em,
          name: String(l.se_name || userByEmail.get(em)?.name || em),
          checkInAt: checkInTime,
          photoUrl,
        });
      }
      const myAttendance = latestAttendanceByEmail.get(emailLower) || null;
      const isAiBotAccount = (u: any) => {
        const em = String(u?.email || '').toLowerCase();
        const nm = String(u?.name || '').toLowerCase();
        return (
          em.startsWith('ai-') ||
          em.startsWith('ai.') ||
          em.includes('autonomous') ||
          nm.includes('ai team leader') ||
          nm.includes('(autonomous)')
        );
      };
      const teamMembersForSummary = (userRows as any[])
        .filter(
          (u: any) =>
            u.is_active &&
            ['SE', 'TL'].includes(String(u.role || '').toUpperCase()) &&
            !isAiBotAccount(u)
        )
        .filter((u: any) => {
          if (user.role === 'TL') {
            return (
              String(u.team_leader_email || '').toLowerCase() === emailLower ||
              String(u.supervisor_email || '').toLowerCase() === emailLower
            );
          }
          return true;
        });
      const teamAttendanceList = teamMembersForSummary.map((m: any) => {
        const em = String(m.email || '').toLowerCase();
        const att = latestAttendanceByEmail.get(em);
        return {
          email: em,
          name: String(m.name || em),
          role: String(m.role || 'SE'),
          staffCode: String(m.staff_code || ''),
          checkedIn: Boolean(att),
          checkInAt: att?.checkInAt || null,
          photoUrl: att?.photoUrl || '',
        };
      });
      const dueFollowupList = scopedLeads
        .filter(
          (l: any) =>
            !bookingStages.includes(String(l.stage)) &&
            Boolean(l.next_action_date) &&
            String(l.next_action_date).slice(0, 10) <= todayIso
        )
        .slice(0, 6)
        .map((l: any) => {
          const seU = userByEmail.get(String(l.owner_se_email || '').toLowerCase());
          const tlU = seU?.team_leader_email
            ? userByEmail.get(String(seU.team_leader_email).toLowerCase())
            : null;
          return {
            id: String(l.id),
            full_name: String(l.full_name || ''),
            phone_wa: String(l.phone_wa || ''),
            stage: String(l.stage || 'NEW'),
            next_action_date: String(l.next_action_date || '').slice(0, 10),
            owner_se_name: String(l.owner_se_name || seU?.name || ''),
            owner_se_code: String(seU?.staff_code || ''),
            owner_tl_name: String(tlU?.name || ''),
            owner_tl_code: String(tlU?.staff_code || ''),
          };
        });
      const leadsAddedToday = scopedLeads.filter(
        (l: any) => l.created_at && String(l.created_at).slice(0, 10) === todayIso
      ).length;
      const commissionCapPercent = Number((commRuleRows as any[])[0]?.cap_pct || 3.5);

      tasks.sort((a, b) => b.count - a.count);
      const payload = {
        ok: true,
        role: user.role,
        generatedAt: new Date().toISOString(),
        tasks,
        simpleSummary: {
          todayIso,
          leadsAddedToday,
          targetLeadsDaily: 3,
          dueFollowupCount: followUpToday,
          dueFollowupList,
          needResponseCount: needResponse,
          myBookingsCount: myBookings,
          myAttendance,
          teamAttendanceList,
          commissionCapPercent,
        },
      };
      todayTasksCache.set(cacheKey, { at: Date.now(), data: payload });
      sendJson(res, 200, payload);
      return;
    }

    // DAFTAR PENGAJUAN UNTUK HALAMAN PERSETUJUAN
    if (pathname === '/api/approvals' && req.method === 'GET') {
      const approverRoles = ['SUPERADMIN', 'SUPERADMIN_IT', 'DIREKSI', 'ADMIN', 'SALES_MANAGER', 'SM'];
      if (!approverRoles.includes(user.role)) {
        sendJson(res, 200, { ok: true, approvals: [] });
        return;
      }
      const rows = await sql`
        SELECT id, approval_type, resource_type, resource_id, payload_json, requires_dual,
               requested_by, approver_1, status, expires_at, created_at
        FROM sales_os.server_approvals
        WHERE tenant_id = ${user.tenantId} AND status IN ('PENDING', 'APPROVED_1')
        ORDER BY created_at DESC
        LIMIT 50
      `.catch(() => []);
      const approvals = rows.map((row: any) => ({
        id: String(row.id),
        approvalType: String(row.approval_type || 'GENERAL'),
        resourceType: String(row.resource_type || ''),
        resourceId: String(row.resource_id || ''),
        payload: unwrapStatePayload(row.payload_json) ?? {},
        requiresDual: Boolean(row.requires_dual),
        requestedBy: String(row.requested_by || ''),
        approver1: row.approver_1 ? String(row.approver_1) : null,
        status: String(row.status || 'PENDING'),
        expiresAt: row.expires_at ?? null,
        createdAt: row.created_at ?? null,
      }));
      sendJson(res, 200, { ok: true, approvals });
      return;
    }

    // PREFERENSI UX: mode sederhana/lanjutan + progres wizard setup
    if (pathname === '/api/ux-progress' && req.method === 'GET') {
      const rows = await sql`
        SELECT payload, updated_at FROM sales_os.app_state_kv
        WHERE tenant_id = ${user.tenantId} AND project_id = '__global__' AND state_key = 'ux_prefs'
        LIMIT 1
      `.catch(() => []);
      sendJson(res, 200, { ok: true, progress: unwrapStatePayload(rows[0]?.payload ?? null) ?? null });
      return;
    }

    if (pathname === '/api/ux-progress' && req.method === 'PUT') {
      const body = await readJsonBody(req);
      const setup = body.setup && typeof body.setup === 'object' && !Array.isArray(body.setup) ? body.setup : {};
      const payload = {
        mode: body.mode === 'advanced' ? 'advanced' : 'simple',
        setup,
        updatedAt: new Date().toISOString(),
        updatedBy: user.email,
      };
      await sql`
        INSERT INTO sales_os.app_state_kv (tenant_id, project_id, state_key, payload, updated_by, updated_at)
        VALUES (${user.tenantId}, '__global__', 'ux_prefs', ${sql.json(payload as any)}, ${user.email}, NOW())
        ON CONFLICT (tenant_id, project_id, state_key) DO UPDATE SET
          payload = EXCLUDED.payload,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
      `;
      sendJson(res, 200, { ok: true, progress: payload });
      return;
    }

    // DASHBOARD SUMMARY AGREGASI NYATA
    if (pathname === '/api/dashboard/summary' && req.method === 'GET') {
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const [usersRows, leadsRows, unitsRows, allTenantUnits, projectsRows, kprRows, vaultRows, fieldRows, escRows, auditRows, campaignRows] =
        await Promise.all([
          sql`SELECT id, name, email, role, supervisor_email, is_active FROM sales_os.app_users WHERE tenant_id = ${user.tenantId}`,
          sql`SELECT id, owner_se_email, owner_se_name, full_name, phone_wa, stage, grade, unit_interest, unit_price_idr, payment_scheme, lead_quality, spam_reason, is_in_pool, response_time_seconds, created_at, updated_at FROM sales_os.pipeline_leads WHERE tenant_id = ${user.tenantId} ORDER BY created_at DESC`,
          sql`SELECT id, unit_code, cluster, status, price_cash AS price_idr FROM sales_os.project_units WHERE tenant_id = ${user.tenantId} ${projectIdParam ? sql`AND project_id = ${projectIdParam}` : sql``}`,
          sql`SELECT project_id, unit_code, cluster, status, price_cash FROM sales_os.project_units WHERE tenant_id = ${user.tenantId}`,
          sql`SELECT project_id, project_name, project_type, location_label, total_units FROM sales_os.projects_registry WHERE tenant_id = ${user.tenantId} ORDER BY created_at DESC`,
          sql`SELECT id, applicant_name, unit_code, target_bank, plafond_amount, status, created_at FROM sales_os.bank_applications WHERE tenant_id = ${user.tenantId}`,
          sql`SELECT id, lead_name, doc_type, status FROM sales_os.vault_documents WHERE tenant_id = ${user.tenantId}`,
          sql`SELECT l.id, l.se_email, l.se_name, l.log_type, l.location_label, l.created_at FROM sales_os.se_field_logs l WHERE EXISTS (SELECT 1 FROM sales_os.app_users u WHERE LOWER(u.email) = LOWER(l.se_email) AND u.tenant_id = ${user.tenantId}) ORDER BY l.created_at DESC LIMIT 200`,
          sql`SELECT * FROM sales_os.escalation_requests WHERE tenant_id = ${user.tenantId} ORDER BY created_at DESC`,
          sql`SELECT id, actor_name, actor_role, summary, action AS action_type, created_at FROM sales_os.activity_audit_logs WHERE tenant_id = ${user.tenantId} ORDER BY created_at DESC LIMIT 30`,
          sql`SELECT * FROM sales_os.ad_campaigns WHERE tenant_id = ${user.tenantId} ORDER BY created_at DESC`,
        ]);

      const isSmScoped = user.role === 'SM';
      const smEmailLower = user.email.toLowerCase();
      const seUsers = usersRows.filter(
        (u: any) =>
          u.role === 'SE' &&
          u.is_active &&
          (!isSmScoped || String(u.supervisor_email || '').toLowerCase() === smEmailLower)
      );
      const seTeamPerformance = seUsers.map((se: any) => {
        const email = String(se.email).toLowerCase();
        const myLeads = leadsRows.filter((l: any) => String(l.owner_se_email).toLowerCase() === email);
        const myVisits = myLeads.filter((l: any) => ['VISITED', 'HOT_NEGOTIATION', 'BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(l.stage)).length;
        const myBookings = myLeads.filter((l: any) => ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(l.stage)).length;
        const myNet = myLeads.filter((l: any) => l.stage === 'PPJB_AKAD').length;
        const respTimes = myLeads.map((l: any) => Number(l.response_time_seconds || 0)).filter((n: number) => n > 0);
        const avgRespMin = respTimes.length > 0 ? Math.round(respTimes.reduce((a: number, b: number) => a + b, 0) / respTimes.length / 60) : 3;
        const myLogs = fieldRows.filter((f: any) => String(f.se_email).toLowerCase() === email);
        const latestZone = myLogs[0]?.location_label || 'Lapangan / Kantor';
        const score = Math.min(100, 40 + myLeads.length * 4 + myVisits * 6 + myBookings * 12);
        return {
          seId: String(se.id),
          nama: String(se.name),
          email,
          zonaHariIni: String(latestZone),
          leadBulanIni: myLeads.length,
          prospekBulanIni: myLeads.filter((l: any) => l.grade === 'A' || l.grade === 'B').length,
          kunjunganBulanIni: myVisits,
          bookingBulanIni: myBookings,
          netSalesBulanIni: myNet,
          rataResponsMenit: avgRespMin,
          laporanHariIni: myLogs.length > 0 ? 'tepat_waktu' : 'belum_kirim',
          scorecardPoin: score,
          scorecardKategori: score >= 85 ? 'Sangat Baik' : score >= 70 ? 'Baik' : 'Perlu Ditingkatkan',
        };
      });

      const liveSlaLeads = leadsRows.slice(0, 12).map((l: any) => {
        const respSec = Number(l.response_time_seconds || 180);
        return {
          id: String(l.id),
          namaLead: String(l.full_name),
          seNama: String(l.owner_se_name || l.owner_se_email),
          durasiMenit: Math.max(1, Math.round(respSec / 60)),
          statusSla: l.is_in_pool ? 'dialihkan_pool' : respSec > 300 ? 'warning_sla' : 'aman',
          tahap: String(l.stage),
        };
      });

      const bookingLeads = leadsRows.filter((l: any) => ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(l.stage));
      const bookingTransactions = bookingLeads.map((l: any) => ({
        id: String(l.id).slice(0, 8).toUpperCase(),
        pembeli: String(l.full_name),
        seName: String(l.owner_se_name || l.owner_se_email),
        unit: String(l.unit_interest || '-'),
        skema: String(l.payment_scheme || 'KPR'),
        statusAdminH1: l.stage === 'PPJB_AKAD' || l.stage === 'DP_KPR_PROCESS' ? 'Terkonfirmasi' : 'Menunggu Verifikasi',
        statusKprH7: `${vaultRows.filter((v: any) => String(v.lead_name).toLowerCase() === String(l.full_name).toLowerCase()).length} Berkas Vault`,
      }));

      const leadFeedbacks = leadsRows
        .filter((l: any) => l.lead_quality || l.spam_reason)
        .slice(0, 12)
        .map((l: any) => ({
          id: String(l.id),
          leadName: String(l.full_name),
          seName: String(l.owner_se_name || l.owner_se_email),
          quality: String(l.lead_quality || 'WARM'),
          reason: String(l.spam_reason || l.unit_interest || 'Kualitas sesuai target'),
        }));

      const portfolioProjects = projectsRows.map((p: any) => {
        const pid = String(p.project_id);
        const pUnits = allTenantUnits.filter((u: any) => String(u.project_id) === pid);
        const unitTersedia = pUnits.filter((u: any) => u.status === 'tersedia').length;
        const unitHold = pUnits.filter((u: any) => u.status === 'hold').length;
        const unitBooking = pUnits.filter((u: any) => u.status === 'booking').length;
        const unitTerjual = pUnits.filter((u: any) => u.status === 'terjual').length;
        const totalUnit = Math.max(Number(p.total_units || 0), pUnits.length);
        const rawType = String(p.project_type || '').toLowerCase();
        const tipe = rawType.includes('subsidi') ? 'subsidi' : rawType.includes('mewah') ? 'mewah' : 'menengah';
        const avgPrice = pUnits.length > 0
          ? Math.round(pUnits.reduce((acc: number, u: any) => acc + Number(u.price_cash || 0), 0) / pUnits.length)
          : tipe === 'subsidi' ? 166000000 : tipe === 'mewah' ? 900000000 : 550000000;
        const aktualOmzet = pUnits
          .filter((u: any) => u.status === 'terjual' || u.status === 'booking')
          .reduce((acc: number, u: any) => acc + Number(u.price_cash || 0), 0);
        const pNameLower = String(p.project_name || '').toLowerCase();
        const pClusters = new Set(pUnits.map((u: any) => String(u.cluster || '').toLowerCase()).filter(Boolean));
        const pLeads = leadsRows.filter((l: any) => {
          const ui = String(l.unit_interest || '').toLowerCase();
          if (!ui) return projectsRows.length === 1;
          if (ui.includes(pNameLower)) return true;
          for (const cl of pClusters) {
            if (cl && ui.includes(cl)) return true;
          }
          return false;
        });
        const targetLead = Math.max(10, totalUnit * 4);
        const targetBooking = Math.max(2, Math.ceil(totalUnit * 0.25));
        const targetNetSales = Math.max(1, Math.ceil(totalUnit * 0.2));
        const targetOmzet = targetNetSales * avgPrice;
        return {
          id: pid,
          kode: pid.slice(0, 8).toUpperCase(),
          nama: String(p.project_name),
          tipe,
          lokasi: String(p.location_label || '-'),
          totalUnit,
          unitTersedia: pUnits.length > 0 ? unitTersedia : totalUnit,
          unitHold,
          unitBooking,
          unitTerjual,
          targetLead,
          aktualLead: pLeads.length,
          targetBooking,
          aktualBooking: pLeads.filter((l: any) => ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(l.stage)).length + unitBooking,
          targetNetSales,
          aktualNetSales: pLeads.filter((l: any) => l.stage === 'PPJB_AKAD').length + unitTerjual,
          targetOmzet,
          aktualOmzet,
        };
      });

      sendJson(res, 200, {
        ok: true,
        seTeamPerformance,
        liveSlaLeads,
        bookingTransactions,
        escalations: escRows,
        auditLogs: auditRows,
        campaigns: campaignRows,
        leadFeedbacks,
        portfolioProjects,
        counts: {
          totalUnits: unitsRows.length,
          availableUnits: unitsRows.filter((u: any) => u.status === 'tersedia').length,
          bookingUnits: unitsRows.filter((u: any) => u.status === 'booking').length,
          soldUnits: unitsRows.filter((u: any) => u.status === 'terjual').length,
          totalLeads: leadsRows.length,
          kprApplications: kprRows.length,
          vaultPending: vaultRows.filter((v: any) => v.status === 'PERLU_REVIEW').length,
        },
      });
      return;
    }

    // ESCALATIONS (SE/SM -> DIREKSI)
    if (pathname === '/api/escalations' && req.method === 'GET') {
      const rows = await sql`
        SELECT * FROM sales_os.escalation_requests
        WHERE tenant_id = ${user.tenantId}
        ORDER BY created_at DESC
      `;
      sendJson(res, 200, { ok: true, escalations: rows });
      return;
    }

    if (pathname === '/api/escalations' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const jenis = String(body.jenis || 'Diskon Khusus').trim();
      const pembeli = String(body.pembeli || '').trim();
      const unit = String(body.unit || '').trim();
      const proyek = String(body.proyek || 'The Park Townhouse Sukoharjo').trim();
      const nilai = String(body.nilai || '').trim();
      if (!pembeli || !unit || !nilai) {
        sendJson(res, 400, { ok: false, error: 'Pembeli, unit, dan nilai eskalasi wajib diisi.' });
        return;
      }
      const inserted = await sql`
        INSERT INTO sales_os.escalation_requests (
          tenant_id, project_id, jenis, pembeli, unit, proyek, nilai, rekomendasi_ai, requested_by
        ) VALUES (
          ${user.tenantId}, ${String(body.projectId || user.projectId || 'the-park-sukoharjo')},
          ${jenis}, ${pembeli}, ${unit}, ${proyek}, ${nilai},
          ${String(body.rekomendasiAi || 'Menunggu evaluasi margin oleh Direksi.')},
          ${user.email}
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, escalation: inserted[0] });
      return;
    }

    if (pathname === '/api/escalations' && req.method === 'PATCH') {
      if (!['DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Direksi / SM yang dapat memutuskan eskalasi.' });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !['Disetujui', 'Ditolak', 'Menunggu Review'].includes(status)) {
        sendJson(res, 400, {
          ok: false,
          error: 'ID dan status valid (Disetujui / Ditolak / Menunggu Review) wajib diisi.',
        });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.escalation_requests
        SET status = ${status},
            decided_by = ${status === 'Menunggu Review' ? null : user.name},
            decided_at = ${status === 'Menunggu Review' ? null : sql`NOW()`}
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
        RETURNING *
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Eskalasi tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'ESCALATION_REQUEST',
        targetId: id,
        afterData: {
          status,
          pembeli: updated[0].pembeli,
          unit: updated[0].unit,
          proyek: updated[0].proyek,
        },
      });
      sendJson(res, 200, { ok: true, escalation: updated[0] });
      return;
    }

    // ROSTER MITRA & PEMETAAN SE PEMBINA
    if (pathname === '/api/partners/roster' && req.method === 'GET') {
      if (isExternalPartnerRole(user.role)) {
        const selfRows = await sql`
          SELECT p.supervisor_se_email, se.name AS supervisor_se_name, se.phone AS supervisor_se_phone
          FROM sales_os.app_users p
          LEFT JOIN sales_os.app_users se
            ON LOWER(se.email) = LOWER(p.supervisor_se_email) AND se.tenant_id = p.tenant_id
          WHERE LOWER(p.email) = LOWER(${user.email}) AND p.tenant_id = ${user.tenantId}
          LIMIT 1
        `;
        sendJson(res, 200, {
          ok: true,
          partners: [],
          supervisors: [],
          supervisor: selfRows[0] || null,
        });
        return;
      }

      const partnerRows = await sql`
        SELECT
          u.email, u.name, u.role, u.phone, u.tenant_id, u.project_id, u.supervisor_se_email, u.is_active,
          se.name AS supervisor_se_name,
          COUNT(r.id)::int AS total_leads,
          COUNT(r.id) FILTER (WHERE r.status NOT IN ('AKAD_SELESAI', 'BATAL'))::int AS active_leads,
          COUNT(r.id) FILTER (WHERE r.status = 'AKAD_SELESAI')::int AS closed_leads,
          COALESCE(SUM(r.reward_amount) FILTER (WHERE r.status = 'AKAD_SELESAI'), 0)::bigint AS total_reward_idr
        FROM sales_os.app_users u
        LEFT JOIN sales_os.app_users se
          ON LOWER(se.email) = LOWER(u.supervisor_se_email) AND se.tenant_id = u.tenant_id
        LEFT JOIN sales_os.referral_leads r
          ON r.tenant_id = u.tenant_id
          AND (LOWER(r.partner_email) = LOWER(u.email) OR (r.partner_email IS NULL AND LOWER(r.advocate_name) = LOWER(u.name)))
        WHERE u.tenant_id = ${user.tenantId}
          AND u.role IN ('SALES_PARTNER', 'REFERRAL_PARTNER')
          AND u.deleted_at IS NULL
        GROUP BY u.email, u.name, u.role, u.phone, u.tenant_id, u.project_id, u.supervisor_se_email, u.is_active, se.name
        ORDER BY u.role DESC, u.name ASC
      `;
      const supervisorRows = await sql`
        SELECT email, name, phone, team_code, tenant_id, project_id
        FROM sales_os.app_users
        WHERE tenant_id = ${user.tenantId} AND role = 'SE' AND is_active = TRUE AND deleted_at IS NULL
        ORDER BY name ASC
      `;
      const seTeamInfo = user.role === 'SE' ? await getOrCreateTeamCode(user) : null;
      sendJson(res, 200, {
        ok: true,
        tenantId: user.tenantId,
        partners: partnerRows,
        supervisors: supervisorRows,
        supervisor: null,
        seTeamCode: seTeamInfo?.teamCode || null,
      });
      return;
    }

    if (pathname === '/api/partners/link-se-code' && req.method === 'POST') {
      if (user.role !== 'SALES_PARTNER' && user.role !== 'REFERRAL_PARTNER') {
        sendJson(res, 403, { ok: false, error: 'Hanya Sales Partner atau Referral Partner yang dapat menautkan kode SE.' });
        return;
      }
      const body = await readJsonBody(req);
      const seCode = String(body.seCode || '').trim().toUpperCase();
      if (!seCode) {
        sendJson(res, 400, { ok: false, error: 'Kode SE pembina wajib diisi.' });
        return;
      }
      const seRows = await sql`
        SELECT email, name, phone
        FROM sales_os.app_users
        WHERE tenant_id = ${user.tenantId}
          AND role = 'SE'
          AND is_active = TRUE
          AND UPPER(COALESCE(team_code, '')) = ${seCode}
        LIMIT 1
      `;
      if (seRows.length === 0) {
        sendJson(res, 404, { ok: false, error: `Kode SE "${seCode}" tidak ditemukan atau akun SE sedang nonaktif.` });
        return;
      }
      const se = seRows[0];
      const seEmail = String(se.email).trim().toLowerCase();
      await sql`
        UPDATE sales_os.app_users
        SET supervisor_se_email = ${seEmail}, updated_at = NOW()
        WHERE LOWER(email) = LOWER(${user.email}) AND tenant_id = ${user.tenantId}
      `;
      await sql`
        UPDATE sales_os.referral_leads
        SET supervisor_se_email = ${seEmail}, updated_at = NOW()
        WHERE LOWER(partner_email) = LOWER(${user.email})
          AND tenant_id = ${user.tenantId}
          AND (supervisor_se_email IS NULL OR supervisor_se_email = '')
      `;
      sendJson(res, 200, {
        ok: true,
        supervisor: {
          supervisor_se_email: seEmail,
          supervisor_se_name: String(se.name),
          supervisor_se_phone: se.phone ? String(se.phone) : null,
        },
      });
      return;
    }

    if (pathname === '/api/partners/marketplace-tenants' && req.method === 'GET') {
      const tenantRows = await sql`
        SELECT
          t.tenant_id,
          t.company_name,
          t.status,
          COALESCE(
            (
              SELECT json_agg(
                json_build_object(
                  'project_id', p.project_id,
                  'project_name', p.project_name,
                  'unit_count', COALESCE((SELECT COUNT(*)::int FROM sales_os.project_units u WHERE u.tenant_id = p.tenant_id AND u.project_id = p.project_id), 0)
                )
                ORDER BY p.created_at DESC
              )
              FROM sales_os.projects_registry p
              WHERE p.tenant_id = t.tenant_id
            ),
            '[]'::json
          ) AS projects,
          COALESCE(
            (
              SELECT json_agg(
                json_build_object(
                  'name', se.name
                )
                ORDER BY se.name ASC
              )
              FROM sales_os.app_users se
              WHERE se.tenant_id = t.tenant_id
                AND se.role = 'SE'
                AND se.is_active = TRUE
                AND se.deleted_at IS NULL
            ),
            '[]'::json
          ) AS supervisors
        FROM sales_os.tenants t
        WHERE t.status = 'ACTIVE'
          AND (t.tenant_id = ${user.tenantId} OR t.plan_code IN ('gold', 'platinum', 'diamond'))
        ORDER BY (t.tenant_id = ${user.tenantId}) DESC, t.company_name ASC
      `;
      sendJson(res, 200, {
        ok: true,
        currentTenantId: user.tenantId,
        currentProjectId: user.projectId,
        tenants: tenantRows,
      });
      return;
    }

    if (pathname === '/api/partners/switch-tenant' && req.method === 'POST') {
      if (user.role !== 'SALES_PARTNER' && user.role !== 'REFERRAL_PARTNER') {
        sendJson(res, 403, { ok: false, error: 'Hanya Sales Partner atau Referral Partner yang dapat berpindah tenant developer.' });
        return;
      }
      const body = await readJsonBody(req);
      const targetTenantId = String(body.targetTenantId || '').trim();
      const requestedProjectId = String(body.targetProjectId || '').trim();
      const requestedSeEmail = String(body.supervisorSeEmail || '').trim().toLowerCase();
      if (!targetTenantId) {
        sendJson(res, 400, { ok: false, error: 'targetTenantId wajib diisi.' });
        return;
      }

      const tenantCheck = await sql`
        SELECT tenant_id, company_name FROM sales_os.tenants
        WHERE tenant_id = ${targetTenantId} AND status = 'ACTIVE'
        LIMIT 1
      `;
      if (tenantCheck.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Developer / tenant tidak ditemukan atau sedang nonaktif.' });
        return;
      }

      let resolvedProjectId = requestedProjectId;
      if (!resolvedProjectId) {
        const projRows = await sql`
          SELECT project_id FROM sales_os.projects_registry
          WHERE tenant_id = ${targetTenantId}
          ORDER BY created_at DESC
          LIMIT 1
        `;
        resolvedProjectId = projRows[0]?.project_id ? String(projRows[0].project_id) : 'the-park-sukoharjo';
      }

      let nextSeEmail: string | null = null;
      let nextSeName: string | null = null;
      if (requestedSeEmail) {
        const seCheck = await sql`
          SELECT email, name FROM sales_os.app_users
          WHERE tenant_id = ${targetTenantId} AND LOWER(email) = ${requestedSeEmail} AND role = 'SE' AND is_active = TRUE
          LIMIT 1
        `;
        if (seCheck[0]) {
          nextSeEmail = String(seCheck[0].email).toLowerCase();
          nextSeName = String(seCheck[0].name);
        }
      }

      await sql`
        UPDATE sales_os.app_users
        SET
          tenant_id = ${targetTenantId},
          project_id = ${resolvedProjectId},
          supervisor_se_email = ${nextSeEmail},
          updated_at = NOW()
        WHERE LOWER(email) = LOWER(${user.email})
      `;

      sendJson(res, 200, {
        ok: true,
        tenantId: targetTenantId,
        companyName: String(tenantCheck[0].company_name),
        projectId: resolvedProjectId,
        supervisorSeEmail: nextSeEmail,
        supervisorSeName: nextSeName,
      });
      return;
    }

    if (pathname === '/api/partners/assign-se' && req.method === 'POST') {
      if (isExternalPartnerRole(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SE / Manajer internal yang dapat mengatur pembina mitra.' });
        return;
      }
      const body = await readJsonBody(req);
      const partnerEmail = String(body.partnerEmail || '').trim().toLowerCase();
      const supervisorSeEmail = String(body.supervisorSeEmail || (user.role === 'SE' ? user.email : '')).trim().toLowerCase();
      if (!partnerEmail || !supervisorSeEmail) {
        sendJson(res, 400, { ok: false, error: 'partnerEmail dan supervisorSeEmail wajib diisi.' });
        return;
      }
      await sql`
        UPDATE sales_os.app_users
        SET supervisor_se_email = ${supervisorSeEmail}, updated_at = NOW()
        WHERE LOWER(email) = ${partnerEmail}
          AND tenant_id = ${user.tenantId}
          AND role IN ('SALES_PARTNER', 'REFERRAL_PARTNER')
      `;
      await sql`
        UPDATE sales_os.referral_leads
        SET supervisor_se_email = ${supervisorSeEmail}, updated_at = NOW()
        WHERE LOWER(partner_email) = ${partnerEmail}
          AND tenant_id = ${user.tenantId}
          AND (supervisor_se_email IS NULL OR supervisor_se_email = '')
      `;
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/partners/unlink-se' && req.method === 'POST') {
      const body = await readJsonBody(req).catch(() => ({}));
      const isPartnerInitiated = user.role === 'SALES_PARTNER' || user.role === 'REFERRAL_PARTNER';

      if (isPartnerInitiated) {
        // Mitra memutus tautan: lead lama TETAP ditangani oleh SE lama
        await sql`
          UPDATE sales_os.app_users
          SET supervisor_se_email = NULL, updated_at = NOW()
          WHERE LOWER(email) = LOWER(${user.email})
            AND tenant_id = ${user.tenantId}
        `;
        sendJson(res, 200, {
          ok: true,
          initiatedBy: 'PARTNER',
          message: 'Tautan SE Pembina dilepas. Lead sebelumnya tetap ditangani oleh SE lama.',
        });
        return;
      }

      if (isExternalPartnerRole(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak diizinkan melepas mitra.' });
        return;
      }

      const partnerEmail = String(body.partnerEmail || '').trim().toLowerCase();
      if (!partnerEmail) {
        sendJson(res, 400, { ok: false, error: 'partnerEmail wajib diisi.' });
        return;
      }

      const partnerRows = await sql`
        SELECT email, name, supervisor_se_email
        FROM sales_os.app_users
        WHERE LOWER(email) = ${partnerEmail}
          AND tenant_id = ${user.tenantId}
          AND role IN ('SALES_PARTNER', 'REFERRAL_PARTNER')
        LIMIT 1
      `;
      if (partnerRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Mitra tidak ditemukan di tenant ini.' });
        return;
      }
      const partner = partnerRows[0];
      if (
        user.role === 'SE' &&
        String(partner.supervisor_se_email || '').trim().toLowerCase() !== user.email.trim().toLowerCase()
      ) {
        sendJson(res, 403, { ok: false, error: 'Anda hanya dapat melepas mitra yang berada di bawah pengawasan Anda.' });
        return;
      }

      // SE memutuskan mitra: relasi dilepas & lead aktif dibawa kembali oleh mitra
      await sql`
        UPDATE sales_os.app_users
        SET supervisor_se_email = NULL, updated_at = NOW()
        WHERE LOWER(email) = ${partnerEmail}
          AND tenant_id = ${user.tenantId}
      `;
      await sql`
        UPDATE sales_os.referral_leads
        SET supervisor_se_email = NULL, updated_at = NOW()
        WHERE LOWER(partner_email) = ${partnerEmail}
          AND tenant_id = ${user.tenantId}
          AND status NOT IN ('AKAD_SELESAI', 'BATAL')
      `;
      await sql`
        UPDATE sales_os.pipeline_leads pl
        SET owner_se_email = ${partnerEmail},
            owner_se_name = ${String(partner.name)},
            updated_at = NOW()
        FROM sales_os.referral_leads rl
        WHERE rl.lead_id = pl.id
          AND rl.tenant_id = ${user.tenantId}
          AND pl.tenant_id = ${user.tenantId}
          AND LOWER(rl.partner_email) = ${partnerEmail}
          AND rl.status NOT IN ('AKAD_SELESAI', 'BATAL')
          AND LOWER(pl.owner_se_email) <> ${partnerEmail}
      `;

      sendJson(res, 200, {
        ok: true,
        initiatedBy: 'SE',
        message: `Mitra ${String(partner.name)} dilepas. Lead aktif dibawa kembali oleh mitra.`,
      });
      return;
    }

    // REFERRAL PROGRAM & PARTNER SCHEME CONFIG
    if (pathname === '/api/referrals' && req.method === 'GET') {
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const rows = await sql`
        SELECT
          r.*,
          pl.stage AS pipeline_stage,
          pl.bant_total,
          pl.grade,
          pl.domicile,
          pl.next_action,
          CASE
            WHEN r.first_response_at IS NULL AND r.status = 'TERDAFTAR'
              THEN GREATEST(0, ROUND(EXTRACT(EPOCH FROM (NOW() - r.created_at)) / 60))::int
            ELSE r.lead_response_minutes
          END AS effective_response_minutes,
          CASE
            WHEN r.first_response_at IS NULL AND r.status = 'TERDAFTAR'
              THEN (EXTRACT(EPOCH FROM (NOW() - r.created_at)) / 60) > 15
            ELSE r.sla_breach
          END AS effective_sla_breach
        FROM sales_os.referral_leads r
        LEFT JOIN sales_os.pipeline_leads pl ON pl.id = r.lead_id
        WHERE r.tenant_id = ${user.tenantId}
          ${projectIdParam ? sql`AND r.project_id = ${projectIdParam}` : sql``}
          ${isExternalPartnerRole(user.role)
            ? sql`AND (LOWER(r.partner_email) = LOWER(${user.email}) OR (r.partner_email IS NULL AND LOWER(r.advocate_name) = LOWER(${user.name})))`
            : user.role === 'SE'
            ? sql`AND LOWER(COALESCE(r.supervisor_se_email, '')) = LOWER(${user.email})`
            : sql``}
        ORDER BY r.created_at DESC
      `;

      let combinedRows: any[] = rows as any[];
      if (user.role === 'SALES_PARTNER') {
        const linkedLeadIds = new Set(
          rows.map((r: any) => (r.lead_id ? String(r.lead_id) : '')).filter(Boolean)
        );
        const spPipelineRows = await sql`
          SELECT id, owner_se_name, full_name, phone_wa, domicile, stage, bant_total, grade,
                 unit_interest, unit_price_idr, next_action, created_at, updated_at
          FROM sales_os.pipeline_leads
          WHERE tenant_id = ${user.tenantId}
            AND LOWER(owner_se_email) = LOWER(${user.email})
          ORDER BY created_at DESC
        `;
        const extraFromPipeline = spPipelineRows
          .filter((pl: any) => !linkedLeadIds.has(String(pl.id)))
          .map((pl: any) => {
            const st = String(pl.stage || 'NEW');
            const mappedStatus =
              st === 'PPJB_AKAD'
                ? 'AKAD_SELESAI'
                : ['BOOKING', 'DP_KPR_PROCESS'].includes(st)
                ? 'BOOKING'
                : ['APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION'].includes(st)
                ? 'SURVEI_LOKASI'
                : st === 'CLOSED_LOST'
                ? 'BATAL'
                : 'TERDAFTAR';
            const unitPrice = Number(pl.unit_price_idr || 650000000);
            return {
              id: String(pl.id),
              lead_id: String(pl.id),
              advocate_name: String(pl.owner_se_name || user.name),
              advocate_phone: user.phone || '',
              advocate_type: 'AGENT_EXTERNAL',
              referred_friend_name: String(pl.full_name || '-'),
              referred_friend_phone: String(pl.phone_wa || ''),
              unit_interest: String(pl.unit_interest || ''),
              status: mappedStatus,
              reward_amount: Math.round(unitPrice * 0.0175),
              reward_status: st === 'PPJB_AKAD' ? 'SIAP_CAIR' : 'PENDING_AKAD',
              registered_at: pl.created_at ? new Date(pl.created_at).toISOString().slice(0, 10) : '-',
              partner_role: 'SALES_PARTNER',
              lead_response_minutes: null,
              sla_breach: false,
              pipeline_stage: st,
              bant_total: pl.bant_total !== null && pl.bant_total !== undefined ? Number(pl.bant_total) : undefined,
              grade: pl.grade ? String(pl.grade) : undefined,
              domicile: pl.domicile ? String(pl.domicile) : undefined,
              next_action: pl.next_action ? String(pl.next_action) : undefined,
              from_pipeline: true,
            };
          });
        combinedRows = [...rows, ...extraFromPipeline];
      }

      sendJson(res, 200, { ok: true, referrals: combinedRows });
      return;
    }

    if (pathname === '/api/referrals' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const advocateName = String(body.advocateName || user.name).trim();
      const referredFriendName = String(body.referredFriendName || '').trim();
      const referredFriendPhone = String(body.referredFriendPhone || '').trim();
      if (!referredFriendName) {
        sendJson(res, 400, { ok: false, error: 'Nama teman/prospek referral wajib diisi.' });
        return;
      }

      const partnerEmail = isExternalPartnerRole(user.role)
        ? user.email.trim().toLowerCase()
        : String(body.partnerEmail || '').trim().toLowerCase() || null;

      let supervisorSeEmail: string | null = null;
      let supervisorSeName: string | null = null;
      if (partnerEmail) {
        const supRows = await sql`
          SELECT p.supervisor_se_email, se.name AS supervisor_se_name
          FROM sales_os.app_users p
          LEFT JOIN sales_os.app_users se
            ON LOWER(se.email) = LOWER(p.supervisor_se_email) AND se.tenant_id = p.tenant_id
          WHERE LOWER(p.email) = ${partnerEmail} AND p.tenant_id = ${user.tenantId}
          LIMIT 1
        `;
        supervisorSeEmail = supRows[0]?.supervisor_se_email ? String(supRows[0].supervisor_se_email) : null;
        supervisorSeName = supRows[0]?.supervisor_se_name ? String(supRows[0].supervisor_se_name) : null;
      }
      if (!supervisorSeEmail && user.role === 'SE') {
        supervisorSeEmail = user.email;
        supervisorSeName = user.name;
      }

      let linkedLeadId: string | null = null;
      if (referredFriendPhone) {
        const normalizedPhone = normalizePhoneWa(referredFriendPhone);
        if (normalizedPhone) {
          const existingLead = await sql`
            SELECT id, owner_se_email, owner_se_name, created_at, last_activity_at
            FROM sales_os.pipeline_leads
            WHERE tenant_id = ${user.tenantId} AND phone_wa = ${normalizedPhone}
            ORDER BY created_at DESC
            LIMIT 1
          `;
          if (existingLead[0]) {
            const isOwnPartnerLead =
              String(existingLead[0].owner_se_email || '').trim().toLowerCase() === user.email.trim().toLowerCase();
            const within30Days =
              Date.now() - new Date(existingLead[0].last_activity_at || existingLead[0].created_at).getTime() <=
              30 * 24 * 60 * 60 * 1000;
            if (isExternalPartnerRole(user.role) && !isOwnPartnerLead && within30Days) {
              sendJson(res, 409, {
                ok: false,
                error: `Konflik Proteksi 30 Hari: Nomor WhatsApp ini sudah terdaftar aktif di Pipeline ${existingLead[0].owner_se_name || existingLead[0].owner_se_email} dalam 30 hari terakhir.`,
              });
              return;
            }
            linkedLeadId = String(existingLead[0].id);
          } else {
            const assignSeEmail = supervisorSeEmail || user.email;
            const assignSeName = supervisorSeName || user.name;
            const newLead = await sql`
              INSERT INTO sales_os.pipeline_leads (
                tenant_id, project_id, owner_se_email, owner_se_name, full_name, phone_wa,
                source, stage, unit_interest, lead_origin
              ) VALUES (
                ${user.tenantId}, ${projectId}, ${assignSeEmail}, ${assignSeName},
                ${referredFriendName}, ${normalizedPhone},
                ${`Referral: ${advocateName}`}, 'NEW', ${String(body.unitInterest || 'Unit Pilihan')}, 'REFERRAL'
              )
              RETURNING id
            `;
            if (newLead[0]) linkedLeadId = String(newLead[0].id);
          }
        }
      }

      const inserted = await sql`
        INSERT INTO sales_os.referral_leads (
          tenant_id, project_id, lead_id, advocate_name, advocate_phone, advocate_type,
          referred_friend_name, referred_friend_phone, unit_interest, reward_amount, partner_role,
          supervisor_se_email, partner_email
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${linkedLeadId}::uuid, ${advocateName},
          ${String(body.advocatePhone || '')}, ${String(body.advocateType || 'KONSUMEN_PEMILIK')},
          ${referredFriendName}, ${referredFriendPhone}, ${String(body.unitInterest || '')},
          ${Number(body.rewardAmount || 5000000)}, ${String(body.partnerRole || 'REFERRAL_PARTNER')},
          ${supervisorSeEmail}, ${partnerEmail}
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, referral: inserted[0] });
      return;
    }

    if (pathname === '/api/referrals' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID referral wajib diisi.' });
        return;
      }
      const canManageReferralFinance = ['ADMIN', 'KEUANGAN', 'SM', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const isPartnerRole = ['REFERRAL_PARTNER', 'SALES_PARTNER', 'CLIPPER'].includes(user.role);
      if (!canManageReferralFinance && (body.status !== undefined || body.rewardStatus !== undefined || body.rewardAmount !== undefined)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/Keuangan/SM/Direksi yang dapat mengubah status atau nominal reward referral.' });
        return;
      }
      const nextStatus = canManageReferralFinance && body.status ? String(body.status) : null;
      const nextRewardStatus = canManageReferralFinance && body.rewardStatus ? String(body.rewardStatus) : null;
      const advocateName = body.advocateName ? String(body.advocateName).trim() : null;
      const advocatePhone = body.advocatePhone !== undefined ? String(body.advocatePhone).trim() : null;
      const advocateType = body.advocateType ? String(body.advocateType).trim() : null;
      const referredFriendName = body.referredFriendName ? String(body.referredFriendName).trim() : null;
      const referredFriendPhone = body.referredFriendPhone !== undefined ? String(body.referredFriendPhone).trim() : null;
      const unitInterest = body.unitInterest !== undefined ? String(body.unitInterest).trim() : null;
      const rewardAmount = canManageReferralFinance && body.rewardAmount !== undefined ? Number(body.rewardAmount) : null;
      const partnerRole = canManageReferralFinance && body.partnerRole ? String(body.partnerRole).trim() : null;
      const updated = isPartnerRole
        ? await sql`
            UPDATE sales_os.referral_leads
            SET
              advocate_name = COALESCE(${advocateName}, advocate_name),
              advocate_phone = COALESCE(${advocatePhone}, advocate_phone),
              advocate_type = COALESCE(${advocateType}, advocate_type),
              referred_friend_name = COALESCE(${referredFriendName}, referred_friend_name),
              referred_friend_phone = COALESCE(${referredFriendPhone}, referred_friend_phone),
              unit_interest = COALESCE(${unitInterest}, unit_interest),
              updated_at = NOW()
            WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
              AND LOWER(COALESCE(partner_email, '')) = LOWER(${user.email})
            RETURNING *
          `
        : await sql`
            UPDATE sales_os.referral_leads
            SET
              status = COALESCE(${nextStatus}, status),
              reward_status = COALESCE(${nextRewardStatus}, reward_status),
              advocate_name = COALESCE(${advocateName}, advocate_name),
              advocate_phone = COALESCE(${advocatePhone}, advocate_phone),
              advocate_type = COALESCE(${advocateType}, advocate_type),
              referred_friend_name = COALESCE(${referredFriendName}, referred_friend_name),
              referred_friend_phone = COALESCE(${referredFriendPhone}, referred_friend_phone),
              unit_interest = COALESCE(${unitInterest}, unit_interest),
              reward_amount = COALESCE(${rewardAmount}, reward_amount),
              partner_role = COALESCE(${partnerRole}, partner_role),
              updated_at = NOW()
            WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
            RETURNING *
          `;
      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Referral tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, { ok: true, referral: updated[0] });
      return;
    }

    if (pathname === '/api/referrals' && req.method === 'DELETE') {
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID referral wajib diisi.' });
        return;
      }
      const deleted = await sql`
        DELETE FROM sales_os.referral_leads
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
        RETURNING id
      `;
      if (deleted.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Referral tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, { ok: true, id });
      return;
    }

    if (pathname === '/api/billing/aic/ledger' && req.method === 'GET') {
      const limit = Number(parsedUrl.searchParams.get('limit') || 50);
      const data = await getAicLedgerForTenant(user.tenantId, limit);
      sendJson(res, 200, { ok: true, ...data });
      return;
    }

    if (pathname === '/api/billing/aic/reserve' && req.method === 'POST') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Operasi ledger AIC internal dibatasi untuk Superadmin.' });
        return;
      }
      const body = await readJsonBody(req);
      const result = await reserveAicAtomic({
        tenantId: user.tenantId,
        billableEventId: String(body.billableEventId || ''),
        featureId: String(body.featureId || 'GENERAL'),
        amountAic: Number(body.amountAic || 0),
        actorEmail: user.email,
        actorRole: user.role,
        reason: typeof body.reason === 'string' ? body.reason : undefined,
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/billing/aic/settle' && req.method === 'POST') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Operasi ledger AIC internal dibatasi untuk Superadmin.' });
        return;
      }
      const body = await readJsonBody(req);
      const result = await settleAicAtomic({
        tenantId: user.tenantId,
        billableEventId: String(body.billableEventId || ''),
        actorEmail: user.email,
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/billing/aic/refund' && req.method === 'POST') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Operasi ledger AIC internal dibatasi untuk Superadmin.' });
        return;
      }
      const body = await readJsonBody(req);
      const result = await refundAicAtomic({
        tenantId: user.tenantId,
        billableEventId: String(body.billableEventId || ''),
        actorEmail: user.email,
        reason: typeof body.reason === 'string' ? body.reason : undefined,
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/billing/aic/topup' && req.method === 'POST') {
      if (user.role !== 'SUPERADMIN' && user.role !== 'SUPERADMIN_IT') {
        sendJson(res, 403, { ok: false, error: 'Top-up AIC manual hanya dapat dilakukan oleh Superadmin Platform/IT. Gunakan checkout invoice pembayaran.' });
        return;
      }
      const body = await readJsonBody(req);
      const expiresAt = body.expiresAt
        ? String(body.expiresAt)
        : new Date(Date.now() + 90 * 86400000).toISOString();
      const result = await grantTopupLotAtomic({
        tenantId: user.tenantId,
        billableEventId: String(body.billableEventId || `topup_${Date.now()}`),
        lotCode: String(body.lotCode || 'TOPUP_90D'),
        amountAic: Number(body.amountAic || 0),
        expiresAt,
        actorEmail: user.email,
        actorRole: user.role,
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/audit/events' && req.method === 'GET') {
      if (user.role !== 'SUPERADMIN' && user.role !== 'SUPERADMIN_IT' && user.role !== 'DIREKSI' && user.role !== 'ADMIN' && user.role !== 'IT') {
        sendJson(res, 403, { ok: false, error: 'Akses audit log dibatasi untuk Admin/IT/Direksi/Superadmin.' });
        return;
      }
      const limit = Number(parsedUrl.searchParams.get('limit') || 50);
      const events = await getAuditLogsForTenant(user.tenantId, limit);
      sendJson(res, 200, { ok: true, events });
      return;
    }

    if (pathname === '/api/approvals' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const approval = await createApprovalRequest({
        tenantId: user.tenantId,
        approvalType: String(body.approvalType || 'GENERAL'),
        resourceType: String(body.resourceType || 'RESOURCE'),
        resourceId: String(body.resourceId || ''),
        payload: (body.payload && typeof body.payload === 'object' ? body.payload : {}) as Record<string, unknown>,
        requestedBy: user.email,
        requiresDual: body.requiresDual === true ? true : undefined,
        ttlHours: body.ttlHours !== undefined ? Number(body.ttlHours) : undefined,
      });
      sendJson(res, 201, { ok: true, approval });
      return;
    }

    if (pathname === '/api/approvals/approve' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const approvalId = String(body.approvalId || '');
      const result = await approveServerRequest({
        tenantId: user.tenantId,
        approvalId,
        approverEmail: user.email,
        approverRole: String(user.role || 'USER'),
      });
      // Approve skema mitra dari SE -> terapkan config yang diajukan.
      if (result.ok && result.status === 'APPROVED' && approvalId) {
        const approvalRows = await sql`
          SELECT resource_type, resource_id, payload_json
          FROM sales_os.server_approvals
          WHERE id = ${approvalId}::uuid AND tenant_id = ${user.tenantId}
          LIMIT 1
        `.catch(() => []);
        const reqRow = approvalRows[0];
        if (reqRow && String(reqRow.resource_type) === 'PARTNER_SCHEME_CONFIG') {
          const approvalPayload = normalizeSchemeConfig(reqRow.payload_json);
          const cfg = normalizeSchemeConfig(approvalPayload?.config) || {};
          await sql`
            INSERT INTO sales_os.partner_scheme_configs (project_id, tenant_id, config_json, updated_by, updated_at)
            VALUES (${String(reqRow.resource_id)}, ${user.tenantId}, ${sql.json(cfg as any)}, ${user.email}, NOW())
            ON CONFLICT (project_id) DO UPDATE SET
              config_json = EXCLUDED.config_json,
              updated_by = EXCLUDED.updated_by,
              updated_at = NOW()
            WHERE sales_os.partner_scheme_configs.tenant_id = ${user.tenantId}
          `;
          await recordAuditLog({
            tenantId: user.tenantId,
            actorEmail: user.email,
            actorName: user.name,
            actorRole: user.role,
            action: 'UPDATE',
            targetEntity: 'SYSTEM',
            targetId: String(reqRow.resource_id),
            summary: 'Skema komisi mitra disetujui & diterapkan',
            details: { approvalId },
          }).catch(() => {});
        }
      }
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }

    if (pathname === '/api/approvals/reject' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM/Admin yang dapat menolak pengajuan.' });
        return;
      }
      const body = await readJsonBody(req);
      const approvalId = String(body.approvalId || '');
      if (!approvalId) {
        sendJson(res, 400, { ok: false, error: 'approvalId wajib diisi.' });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.server_approvals
        SET status = 'REJECTED',
            approver_1 = COALESCE(approver_1, ${user.email}),
            approved_1_at = COALESCE(approved_1_at, NOW()),
            updated_at = NOW()
        WHERE id = ${approvalId}::uuid
          AND tenant_id = ${user.tenantId}
          AND status IN ('PENDING', 'APPROVED_1')
          AND LOWER(requested_by) <> LOWER(${user.email})
          AND (expires_at IS NULL OR expires_at > NOW())
        RETURNING id
      `.catch(() => []);
      if (updated.length === 0) {
        sendJson(res, 400, { ok: false, error: 'Pengajuan tidak ditemukan atau sudah diproses.' });
        return;
      }
      sendJson(res, 200, { ok: true, status: 'REJECTED' });
      return;
    }

    if (pathname === '/api/outbox/enqueue' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await enqueueDurableOutbox({
        tenantId: user.tenantId,
        idempotencyKey: String(body.idempotencyKey || ''),
        jobType: String(body.jobType || 'GENERIC'),
        payload: (body.payload && typeof body.payload === 'object' ? body.payload : {}) as Record<string, unknown>,
        maxAttempts: body.maxAttempts !== undefined ? Number(body.maxAttempts) : undefined,
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/truth/propagate-stale' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo');
      const reason = String(body.reason || 'Pembaruan data proyek');
      const result = await propagateStaleAssets({
        tenantId: user.tenantId,
        projectId,
        triggerSource: String(body.triggerSource || 'MANUAL'),
        reason,
        actorEmail: user.email,
        assetTypes: Array.isArray(body.assetTypes) ? body.assetTypes.map(String) : undefined,
      });
      const flaggedWorkspace = await propagateTruthChangeToWorkspaceAssets({
        tenantId: user.tenantId,
        projectId,
        reason,
        actorEmail: user.email,
      });
      sendJson(res, 200, { ok: true, ...result, flaggedWorkspaceCount: flaggedWorkspace.length });
      return;
    }

    if (pathname === '/api/faq/grounded' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await answerFaqGrounded({
        question: String(body.question || ''),
        projectId: body.projectId ? String(body.projectId) : undefined,
      });
      sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/appointments' && req.method === 'GET') {
      const seEmail = parsedUrl.searchParams.get('seEmail');
      const rows = seEmail
        ? await sql`
            SELECT * FROM sales_os.appointments
            WHERE tenant_id = ${user.tenantId} AND LOWER(se_email) = LOWER(${seEmail})
            ORDER BY scheduled_start ASC
            LIMIT 100
          `
        : await sql`
            SELECT * FROM sales_os.appointments
            WHERE tenant_id = ${user.tenantId}
            ORDER BY scheduled_start ASC
            LIMIT 100
          `;
      sendJson(res, 200, { ok: true, appointments: rows });
      return;
    }

    if (pathname === '/api/appointments' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await createAppointmentAtomic({
        tenantId: user.tenantId,
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        seEmail: String(body.seEmail || user.email),
        leadId: body.leadId ? String(body.leadId) : undefined,
        customerName: String(body.customerName || ''),
        customerPhone: body.customerPhone ? String(body.customerPhone) : undefined,
        scheduledStartIso: String(body.scheduledStartIso || ''),
        scheduledEndIso: String(body.scheduledEndIso || ''),
        notes: body.notes ? String(body.notes) : undefined,
        createdBy: user.email,
      });
      sendJson(res, result.ok ? 201 : 409, result);
      return;
    }

    if (pathname === '/api/offline-sync/push' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      const result = await processOfflineSyncBatch({
        tenantId: user.tenantId,
        deviceId: String(body.deviceId || 'web-client'),
        actorEmail: user.email,
        items,
      });
      sendJson(res, 200, { ok: true, ...result });
      return;
    }

    if (pathname === '/api/agents/dispatch' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await dispatchRegisteredAgent({
        tenantId: user.tenantId,
        agentId: String(body.agentId || ''),
        actorEmail: user.email,
        inputText: String(body.inputText || ''),
        externalUrl: body.externalUrl ? String(body.externalUrl) : undefined,
        outputJson: body.outputJson,
        requiredJsonKeys: Array.isArray(body.requiredJsonKeys) ? body.requiredJsonKeys.map(String) : undefined,
        allowedJsonKeys: Array.isArray(body.allowedJsonKeys) ? body.allowedJsonKeys.map(String) : undefined,
      });
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }

    if (pathname === '/api/billing/prorate-preview' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = calculatePlanProrationAndInvoice({
        currentMonthlyIdr: Number(body.currentMonthlyIdr || 0),
        targetMonthlyIdr: Number(body.targetMonthlyIdr || 0),
        daysRemaining: Number(body.daysRemaining || 0),
        totalCycleDays: Number(body.totalCycleDays || 30),
        remainingAic: Number(body.remainingAic || 0),
        monthlyAicQuota: Number(body.monthlyAicQuota || 0),
      });
      sendJson(res, 200, { ok: true, ...result });
      return;
    }

    if (pathname === '/api/poi/nearby' && req.method === 'GET') {
      const lat = Number(parsedUrl.searchParams.get('lat'));
      const lng = Number(parsedUrl.searchParams.get('lng'));
      const radiusMeters = Math.min(8000, Math.max(500, Number(parsedUrl.searchParams.get('radius') || 3000)));
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        sendJson(res, 400, { ok: false, error: 'Koordinat lat & lng wajib valid.' });
        return;
      }
      const pois = await fetchNearbyPoisFromOsm(lat, lng, radiusMeters);
      let areaLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      const geoKey = String(process.env.GEOAPIFY_API_KEY || '').trim();
      if (geoKey) {
        try {
          const revRes = await fetch(
            `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&lang=id&apiKey=${encodeURIComponent(geoKey)}`,
            { signal: AbortSignal.timeout(4500) }
          );
          if (revRes.ok) {
            const revJson = (await revRes.json()) as {
              features?: Array<{
                properties?: {
                  suburb?: string;
                  district?: string;
                  city?: string;
                  street?: string;
                  formatted?: string;
                };
              }>;
            };
            const p = revJson.features?.[0]?.properties;
            if (p) {
              const parts = [p.street, p.suburb || p.district, p.city].filter(Boolean);
              if (parts.length > 0) areaLabel = parts.join(', ');
              else if (p.formatted) areaLabel = p.formatted;
            }
          }
        } catch {
          // fallback ke koordinat atau nama POI terdekat
        }
      }
      if (areaLabel === `${lat.toFixed(4)}, ${lng.toFixed(4)}` && pois.length > 0) {
        areaLabel = `Sekitar ${pois[0].name}`;
      }
      sendJson(res, 200, { ok: true, areaLabel, pois });
      return;
    }

    if (pathname === '/api/projects/poi-risk' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.project_poi_risks
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY distance_meters ASC, created_at DESC
        LIMIT 100
      `;
      sendJson(res, 200, { ok: true, items: rows });
      return;
    }

    if (pathname === '/api/projects/poi-risk' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const row = await upsertProjectPoiRisk({
        tenantId: user.tenantId,
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        category: String(body.category || 'AKSES'),
        title: String(body.title || ''),
        distanceMeters: Number(body.distanceMeters || 0),
        riskLevel: body.riskLevel as 'LOW' | 'MEDIUM' | 'HIGH' | undefined,
        sourceCitation: body.sourceCitation ? String(body.sourceCitation) : undefined,
      });
      sendJson(res, 201, { ok: true, poiRisk: row });
      return;
    }

    if (pathname === '/api/claims/ledger' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.claim_ledger_entries
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 100
      `;
      sendJson(res, 200, { ok: true, claims: rows });
      return;
    }

    if (pathname === '/api/claims/ledger' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const row = await createClaimLedgerEntry({
        tenantId: user.tenantId,
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        claimText: String(body.claimText || ''),
        proofGrade: (body.proofGrade || 'B') as 'A' | 'B' | 'C' | 'D',
        sourceCitation: String(body.sourceCitation || 'Dokumen Proyek'),
        verifiedBy: user.email,
      });
      sendJson(res, 201, { ok: true, claim: row });
      return;
    }

    if (pathname === '/api/exports/comparison-pack' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const pack = buildComparisonExportPack({
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        projectName: String(body.projectName || 'The Park Townhouse Sukoharjo'),
        buyerName: String(body.buyerName || 'Calon Pembeli'),
        unitOptions: Array.isArray(body.unitOptions) ? body.unitOptions : [],
      });
      sendJson(res, 200, { ok: true, ...pack });
      return;
    }

    if (pathname === '/api/cobroke/deals' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.cobroke_deals
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 100
      `;
      sendJson(res, 200, { ok: true, deals: rows });
      return;
    }

    if (pathname === '/api/cobroke/deals' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const deal = await createCobrokeDeal({
        tenantId: user.tenantId,
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        unitCode: String(body.unitCode || ''),
        brokerName: String(body.brokerName || ''),
        brokerPhone: body.brokerPhone ? String(body.brokerPhone) : undefined,
        dealValueIdr: Number(body.dealValueIdr || 0),
        commissionPercent: body.commissionPercent !== undefined ? Number(body.commissionPercent) : undefined,
        cobrokeSplitPercent: body.cobrokeSplitPercent !== undefined ? Number(body.cobrokeSplitPercent) : undefined,
        createdBy: user.email,
      });
      sendJson(res, 201, { ok: true, deal });
      return;
    }

    if (pathname === '/api/legal-holds/delete' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await deleteWithLegalHoldGuard({
        tenantId: user.tenantId,
        resourceType: String(body.resourceType || ''),
        resourceId: String(body.resourceId || ''),
        actorEmail: user.email,
      });
      sendJson(res, result.deleted ? 200 : 409, result);
      return;
    }

    if (pathname === '/api/knowledge/scoped-search' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || 'the-park-sukoharjo');
      const query = String(parsedUrl.searchParams.get('q') || '');
      const result = searchScopedKnowledgeIndex({ tenantId: user.tenantId, projectId, query });
      sendJson(res, 200, { ok: true, ...result });
      return;
    }

    if (pathname === '/api/daily-report/manual-activity' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const activityDate = String(body.activityDate || toWibDateStr(new Date())).slice(0, 10);
      const category = String(body.category || 'Kantor / Administrasi').trim().slice(0, 80) || 'Kantor / Administrasi';
      const note = String(body.note || '').trim().slice(0, 1000);
      if (!note) {
        sendJson(res, 400, { ok: false, error: 'Catatan aktivitas harian tidak boleh kosong.' });
        return;
      }
      await sql`
        CREATE TABLE IF NOT EXISTS sales_os.daily_manual_activities (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id TEXT NOT NULL,
          user_email TEXT NOT NULL,
          user_name TEXT NOT NULL,
          user_role TEXT NOT NULL,
          activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
          category TEXT NOT NULL DEFAULT 'Kantor / Administrasi',
          activity_note TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      const inserted = await sql`
        INSERT INTO sales_os.daily_manual_activities (
          tenant_id, user_email, user_name, user_role, activity_date, category, activity_note
        ) VALUES (
          ${user.tenantId}, ${user.email}, ${user.name}, ${user.role}, ${activityDate}::date, ${category}, ${note}
        )
        RETURNING id, activity_date, category, activity_note, created_at
      `;
      sendJson(res, 201, {
        ok: true,
        activity: {
          id: String(inserted[0].id),
          activityDate: String(inserted[0].activity_date).slice(0, 10),
          category: String(inserted[0].category),
          note: String(inserted[0].activity_note),
          createdAt: String(inserted[0].created_at),
        },
      });
      return;
    }

    if (pathname === '/api/daily-report/manual-activity' && req.method === 'DELETE') {
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'Parameter id wajib diisi.' });
        return;
      }
      const deleted = await sql`
        DELETE FROM sales_os.daily_manual_activities
        WHERE id = ${id}::uuid
          AND tenant_id = ${user.tenantId}
          AND LOWER(user_email) = LOWER(${user.email})
        RETURNING id
      `;
      if (deleted.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Catatan aktivitas tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if ((pathname === '/api/sm/daily-report' || pathname === '/api/se/daily-report') && req.method === 'GET') {
      const isSeEndpoint = pathname === '/api/se/daily-report';
      const allowedRoles = isSeEndpoint
        ? ['SE', 'SM', 'TL', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT']
        : ['SM', 'TL', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'];
      if (!allowedRoles.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya role manajemen yang dapat mengakses Laporan Harian SM & Tim SE.' });
        return;
      }
      const todayWib = toWibDateStr(new Date());
      const rawStart = String(parsedUrl.searchParams.get('startDate') || parsedUrl.searchParams.get('date') || todayWib).slice(0, 10);
      const rawEnd = String(parsedUrl.searchParams.get('endDate') || rawStart).slice(0, 10);
      const [startDate, endDate] = rawStart <= rawEnd ? [rawStart, rawEnd] : [rawEnd, rawStart];
      const restrictToSelfSe = isSeEndpoint && user.role === 'SE';

      await sql`
        CREATE TABLE IF NOT EXISTS sales_os.daily_manual_activities (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id TEXT NOT NULL,
          user_email TEXT NOT NULL,
          user_name TEXT NOT NULL,
          user_role TEXT NOT NULL,
          activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
          category TEXT NOT NULL DEFAULT 'Kantor / Administrasi',
          activity_note TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      const [seUsers, dailyNotes, fieldLogs, leadsInRange, smAuditLogs, manualActivities, postingsInRange, leadUpdateLogs] = await Promise.all([
        restrictToSelfSe
          ? sql`
              SELECT email, name, project_id, phone, role,
                     COALESCE(to_jsonb(app_users)->>'staff_code', '') AS staff_code,
                     COALESCE(to_jsonb(app_users)->>'team_leader_email', '') AS team_leader_email
              FROM sales_os.app_users
              WHERE tenant_id = ${user.tenantId}
                AND LOWER(email) = LOWER(${user.email})
                AND is_active = TRUE
              ORDER BY name ASC
            `
          : user.role === 'SM'
          ? sql`
              SELECT email, name, project_id, phone, role,
                     COALESCE(to_jsonb(app_users)->>'staff_code', '') AS staff_code,
                     COALESCE(to_jsonb(app_users)->>'team_leader_email', '') AS team_leader_email
              FROM sales_os.app_users
              WHERE tenant_id = ${user.tenantId}
                AND role = 'SE'
                AND is_active = TRUE
                AND LOWER(COALESCE(supervisor_email, '')) = LOWER(${user.email})
              ORDER BY name ASC
            `
          : sql`
              SELECT email, name, project_id, phone, role,
                     COALESCE(to_jsonb(app_users)->>'staff_code', '') AS staff_code,
                     COALESCE(to_jsonb(app_users)->>'team_leader_email', '') AS team_leader_email
              FROM sales_os.app_users
              WHERE tenant_id = ${user.tenantId}
                AND role = 'SE'
                AND is_active = TRUE
              ORDER BY name ASC
            `,
        restrictToSelfSe
          ? sql`
              SELECT * FROM sales_os.se_daily_notes
              WHERE LOWER(se_email) = LOWER(${user.email})
                AND report_date >= ${startDate}::date
                AND report_date <= ${endDate}::date
            `
          : sql`
              SELECT n.* FROM sales_os.se_daily_notes n
              WHERE n.report_date >= ${startDate}::date
                AND n.report_date <= ${endDate}::date
                AND EXISTS (
                  SELECT 1 FROM sales_os.app_users u
                  WHERE LOWER(u.email) = LOWER(n.se_email) AND u.tenant_id = ${user.tenantId}
                )
            `,
        restrictToSelfSe
          ? sql`
              SELECT se_email, se_name, log_type, title, location_label, lat, lng, photo_data_url, created_at
              FROM sales_os.se_field_logs
              WHERE LOWER(se_email) = LOWER(${user.email})
                AND (created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date
                AND (created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date
              ORDER BY created_at ASC
            `
          : sql`
              SELECT l.se_email, l.se_name, l.log_type, l.title, l.location_label, l.lat, l.lng, l.photo_data_url, l.created_at
              FROM sales_os.se_field_logs l
              WHERE (l.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date
                AND (l.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date
                AND EXISTS (
                  SELECT 1 FROM sales_os.app_users u
                  WHERE LOWER(u.email) = LOWER(l.se_email) AND u.tenant_id = ${user.tenantId}
                )
              ORDER BY l.created_at ASC
            `,
        restrictToSelfSe
          ? sql`
              SELECT l.id, l.owner_se_email, l.owner_se_name, l.full_name, l.phone_wa, l.domicile,
                     l.source, l.stage, l.bant_total, l.booking_fee_paid, l.last_activity_at, l.created_at, l.updated_at,
                     l.project_id, l.unit_interest, l.payment_scheme, l.sales_notes, l.next_action, l.next_action_date,
                     u.role AS owner_role, u.name AS owner_name,
                     COALESCE(to_jsonb(u)->>'staff_code', '') AS owner_staff_code,
                     COALESCE(to_jsonb(u)->>'team_leader_email', '') AS team_leader_email,
                     tl.name AS tl_name, COALESCE(to_jsonb(tl)->>'staff_code', '') AS tl_staff_code,
                     CASE WHEN l.project_id = 'proj-the-park-01' THEN 'The Park Townhouse Sukoharjo'
                          ELSE COALESCE(pr.project_name, l.project_id) END AS project_name
              FROM sales_os.pipeline_leads l
              LEFT JOIN sales_os.app_users u
                ON LOWER(u.email) = LOWER(l.owner_se_email) AND u.tenant_id = l.tenant_id
              LEFT JOIN sales_os.app_users tl
                ON LOWER(tl.email) = LOWER(COALESCE(to_jsonb(u)->>'team_leader_email', '')) AND tl.tenant_id = l.tenant_id
              LEFT JOIN sales_os.projects_registry pr
                ON pr.project_id = l.project_id AND pr.tenant_id = l.tenant_id
              WHERE l.tenant_id = ${user.tenantId}
                AND LOWER(l.owner_se_email) = LOWER(${user.email})
                AND COALESCE(l.validity_status, 'VALID') = 'VALID'
                AND (
                  ((l.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date AND (l.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date)
                  OR ((l.last_activity_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date AND (l.last_activity_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date)
                )
              ORDER BY COALESCE(l.last_activity_at, l.created_at) DESC
            `
          : sql`
              SELECT l.id, l.owner_se_email, l.owner_se_name, l.full_name, l.phone_wa, l.domicile,
                     l.source, l.stage, l.bant_total, l.booking_fee_paid, l.last_activity_at, l.created_at, l.updated_at,
                     l.project_id, l.unit_interest, l.payment_scheme, l.sales_notes, l.next_action, l.next_action_date,
                     u.role AS owner_role, u.name AS owner_name,
                     COALESCE(to_jsonb(u)->>'staff_code', '') AS owner_staff_code,
                     COALESCE(to_jsonb(u)->>'team_leader_email', '') AS team_leader_email,
                     tl.name AS tl_name, COALESCE(to_jsonb(tl)->>'staff_code', '') AS tl_staff_code,
                     CASE WHEN l.project_id = 'proj-the-park-01' THEN 'The Park Townhouse Sukoharjo'
                          ELSE COALESCE(pr.project_name, l.project_id) END AS project_name
              FROM sales_os.pipeline_leads l
              LEFT JOIN sales_os.app_users u
                ON LOWER(u.email) = LOWER(l.owner_se_email) AND u.tenant_id = l.tenant_id
              LEFT JOIN sales_os.app_users tl
                ON LOWER(tl.email) = LOWER(COALESCE(to_jsonb(u)->>'team_leader_email', '')) AND tl.tenant_id = l.tenant_id
              LEFT JOIN sales_os.projects_registry pr
                ON pr.project_id = l.project_id AND pr.tenant_id = l.tenant_id
              WHERE l.tenant_id = ${user.tenantId}
                AND COALESCE(l.validity_status, 'VALID') = 'VALID'
                AND (
                  ((l.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date AND (l.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date)
                  OR ((l.last_activity_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date AND (l.last_activity_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date)
                )
              ORDER BY COALESCE(l.last_activity_at, l.created_at) DESC
            `,
        restrictToSelfSe
          ? Promise.resolve([])
          : sql`
              SELECT action, target_entity AS entity, target_id AS entity_id, summary, details, created_at
              FROM sales_os.activity_audit_logs
              WHERE tenant_id = ${user.tenantId}
                AND LOWER(actor_email) = LOWER(${user.email})
                AND (created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date
                AND (created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date
              ORDER BY created_at DESC
              LIMIT 100
            `,
        restrictToSelfSe
          ? sql`
              SELECT id, user_email, activity_date, category, activity_note, created_at
              FROM sales_os.daily_manual_activities
              WHERE tenant_id = ${user.tenantId}
                AND LOWER(user_email) = LOWER(${user.email})
                AND activity_date >= ${startDate}::date
                AND activity_date <= ${endDate}::date
              ORDER BY activity_date DESC, created_at DESC
            `
          : sql`
              SELECT id, user_email, activity_date, category, activity_note, created_at
              FROM sales_os.daily_manual_activities
              WHERE tenant_id = ${user.tenantId}
                AND activity_date >= ${startDate}::date
                AND activity_date <= ${endDate}::date
              ORDER BY activity_date DESC, created_at DESC
            `,
        restrictToSelfSe
          ? sql`
              SELECT se_email, report_date, platform, posted_url, title, updated_at
              FROM sales_os.se_content_slots
              WHERE LOWER(se_email) = LOWER(${user.email})
                AND status = 'SUDAH_POSTING'
                AND COALESCE(report_date, (updated_at AT TIME ZONE 'Asia/Jakarta')::date) >= ${startDate}::date
                AND COALESCE(report_date, (updated_at AT TIME ZONE 'Asia/Jakarta')::date) <= ${endDate}::date
                AND COALESCE(posted_url, '') <> ''
              ORDER BY COALESCE(report_date, (updated_at AT TIME ZONE 'Asia/Jakarta')::date) ASC, updated_at ASC
            `
          : sql`
              SELECT p.se_email, p.report_date, p.platform, p.posted_url, p.title, p.updated_at
              FROM sales_os.se_content_slots p
              WHERE p.status = 'SUDAH_POSTING'
                AND COALESCE(p.report_date, (p.updated_at AT TIME ZONE 'Asia/Jakarta')::date) >= ${startDate}::date
                AND COALESCE(p.report_date, (p.updated_at AT TIME ZONE 'Asia/Jakarta')::date) <= ${endDate}::date
                AND COALESCE(p.posted_url, '') <> ''
                AND EXISTS (
                  SELECT 1 FROM sales_os.app_users u
                  WHERE LOWER(u.email) = LOWER(p.se_email) AND u.tenant_id = ${user.tenantId}
                )
              ORDER BY COALESCE(p.report_date, (p.updated_at AT TIME ZONE 'Asia/Jakarta')::date) ASC, p.updated_at ASC
            `,
        restrictToSelfSe
          ? Promise.resolve([])
          : sql`
              SELECT target_id, summary, created_at
              FROM sales_os.activity_audit_logs
              WHERE tenant_id = ${user.tenantId}
                AND target_entity = 'LEAD'
                AND action = 'UPDATE'
                AND (created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${startDate}::date
                AND (created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${endDate}::date
              ORDER BY created_at DESC
              LIMIT 500
            `,
      ]);

      const updatesByLeadId = new Map<string, Array<{ summary: string; createdAt: string }>>();
      for (const row of leadUpdateLogs as any[]) {
        const key = String(row.target_id || '');
        if (!key) continue;
        const list = updatesByLeadId.get(key) || [];
        if (list.length < 2) {
          list.push({ summary: String(row.summary || ''), createdAt: String(row.created_at || '') });
          updatesByLeadId.set(key, list);
        }
      }

      const mapLeadDetail = (l: any) => {
        const createdDate = l.created_at ? toWibDateStr(new Date(l.created_at)) : '';
        const isNewInRange = Boolean(createdDate) && createdDate >= startDate && createdDate <= endDate;
        const tlLabel = l.tl_name
          ? `${String(l.tl_name)}${l.tl_staff_code ? ` (${String(l.tl_staff_code)})` : ''}`
          : String(l.team_leader_email || '');
        return {
          id: String(l.id || ''),
          fullName: String(l.full_name || '-'),
          phone: String(l.phone_wa || ''),
          address: String(l.domicile || ''),
          unitInterest: String(l.unit_interest || '-'),
          source: String(l.source || '-'),
          stage: String(l.stage || '-'),
          bantTotal: Number(l.bant_total || 0),
          createdAt: String(l.created_at || ''),
          updatedAt: String(l.updated_at || ''),
          lastActivityAt: String(l.last_activity_at || ''),
          activityKind: isNewInRange ? 'Prospek masuk' : 'Update Prospek',
          activityAt: String(isNewInRange ? (l.created_at || '') : (l.last_activity_at || l.updated_at || l.created_at || '')),
          ownerName: String(l.owner_name || l.owner_se_name || ''),
          ownerEmail: String(l.owner_se_email || ''),
          ownerRole: String(l.owner_role || 'SE'),
          staffCode: String(l.owner_staff_code || ''),
          teamLeader: tlLabel,
          projectId: String(l.project_id || ''),
          projectName: String(l.project_name || l.project_id || ''),
          paymentScheme: String(l.payment_scheme || ''),
          notes: String(l.sales_notes || ''),
          nextAction: String(l.next_action || ''),
          nextActionDate: l.next_action_date ? String(l.next_action_date).slice(0, 10) : '',
          updates: updatesByLeadId.get(String(l.id || '')) || [],
        };
      };

      const mapPostingDetail = (p: any) => ({
        platform: String(p.platform || ''),
        postedUrl: String(p.posted_url || ''),
        title: String(p.title || ''),
        reportDate: p.report_date ? String(p.report_date).slice(0, 10) : '',
        updatedAt: String(p.updated_at || ''),
      });

      const notesByEmail = new Map<string, any>();
      for (const n of dailyNotes) {
        const email = String(n.se_email || '').toLowerCase();
        const prev = notesByEmail.get(email) || {
          dial_count: 0,
          connected_call_count: 0,
          canvassing_contacts: 0,
          canvassing_brochures: 0,
          canvassing_leads: 0,
          posted_reels: 0,
          posted_wa_status: 0,
          posted_stories: 0,
          hambatan_list: [] as string[],
          daily_notes_rows: [] as any[],
        };
        prev.dial_count += Number(n.dial_count || 0);
        prev.connected_call_count += Number(n.connected_call_count || 0);
        prev.canvassing_contacts += Number(n.canvassing_contacts || 0);
        prev.canvassing_brochures += Number(n.canvassing_brochures || 0);
        prev.canvassing_leads += Number(n.canvassing_leads || 0);
        prev.posted_reels += Number(n.posted_reels || 0);
        prev.posted_wa_status += Number(n.posted_wa_status || 0);
        prev.posted_stories += Number(n.posted_stories || 0);
        if (n.hambatan_bantuan && String(n.hambatan_bantuan).trim()) {
          prev.hambatan_list.push(String(n.hambatan_bantuan).trim());
        }
        prev.daily_notes_rows.push({
          reportDate: n.report_date ? String(n.report_date).slice(0, 10) : '',
          dialCount: Number(n.dial_count || 0),
          connectedCallCount: Number(n.connected_call_count || 0),
          canvassingContacts: Number(n.canvassing_contacts || 0),
          canvassingBrochures: Number(n.canvassing_brochures || 0),
          canvassingLeads: Number(n.canvassing_leads || 0),
          postedReels: Number(n.posted_reels || 0),
          postedWaStatus: Number(n.posted_wa_status || 0),
          postedStories: Number(n.posted_stories || 0),
          hambatan: n.hambatan_bantuan ? String(n.hambatan_bantuan).trim() : '',
        });
        notesByEmail.set(email, prev);
      }

      const seReports = seUsers.map((se: any) => {
        const email = String(se.email || '').toLowerCase();
        const note = notesByEmail.get(email) || { hambatan_list: [] };
        const myLogs = fieldLogs.filter((l: any) => String(l.se_email || '').toLowerCase() === email);
        const checkIn = myLogs.find((l: any) => l.log_type === 'CHECK_IN');
        const checkOut = [...myLogs].reverse().find((l: any) => l.log_type === 'CHECK_OUT');
        const gpsLogs = myLogs.filter((l: any) => l.log_type === 'GPS' || l.log_type === 'CHECK_IN');
        const callLogs = myLogs.filter((l: any) => l.log_type === 'CALL');
        const latestGps = gpsLogs[gpsLogs.length - 1];

        const myLeads = leadsInRange.filter((l: any) => String(l.owner_se_email || '').toLowerCase() === email);
        const newLeadsCount = myLeads.filter((l: any) => {
          if (!l.created_at) return false;
          const d = toWibDateStr(new Date(l.created_at));
          return d >= startDate && d <= endDate;
        }).length;
        const qualifiedCount = myLeads.filter((l: any) => Number(l.bant_total || 0) >= 7).length;
        const visitsCount = myLeads.filter((l: any) => String(l.stage || '').toUpperCase() === 'VISITED').length;
        const bookingsCount = myLeads.filter(
          (l: any) =>
            Boolean(l.booking_fee_paid) ||
            ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(l.stage || '').toUpperCase())
        ).length;

        const dialCount = Number(note.dial_count || 0) + callLogs.length;
        const connectedCallCount = Number(note.connected_call_count || 0);
        const canvassingContacts = Number(note.canvassing_contacts || 0);
        const contentPosted =
          Number(note.posted_reels || 0) +
          Number(note.posted_wa_status || 0) +
          Number(note.posted_stories || 0);

        return {
          seName: String(se.name || se.email),
          seEmail: email,
          projectId: String(se.project_id || ''),
          role: String(se.role || 'SE'),
          staffCode: String(se.staff_code || ''),
          teamLeader: String(se.team_leader_email || ''),
          checkInAt: checkIn ? String(checkIn.created_at) : null,
          checkOutAt: checkOut ? String(checkOut.created_at) : null,
          gpsCount: gpsLogs.length,
          latestLocation: latestGps ? String(latestGps.location_label || '') : '',
          callCount: dialCount,
          connectedCallCount,
          canvassingContacts,
          canvassingBrochures: Number(note.canvassing_brochures || 0),
          canvassingLeads: Number(note.canvassing_leads || 0),
          contentPosted,
          leadsToday: newLeadsCount,
          qualifiedCount,
          visitsCount,
          bookingsCount,
          hambatanBantuan: Array.isArray(note.hambatan_list) ? note.hambatan_list.join(' | ') : '',
          details: {
            fieldLogs: [...myLogs].reverse().map((l: any) => ({
              logType: String(l.log_type || ''),
              title: String(l.title || ''),
              locationLabel: String(l.location_label || ''),
              lat: l.lat != null ? Number(l.lat) : null,
              lng: l.lng != null ? Number(l.lng) : null,
              photoDataUrl: l.photo_data_url ? String(l.photo_data_url) : null,
              createdAt: String(l.created_at || ''),
            })),
            leads: myLeads.map(mapLeadDetail),
            postings: postingsInRange
              .filter((p: any) => String(p.se_email || '').toLowerCase() === email)
              .map(mapPostingDetail),
            dailyNotes: Array.isArray(note.daily_notes_rows) ? note.daily_notes_rows : [],
            manualActivities: manualActivities
              .filter((m: any) => String(m.user_email || '').toLowerCase() === email)
              .map((m: any) => ({
                id: String(m.id),
                activityDate: String(m.activity_date).slice(0, 10),
                category: String(m.category || 'Kantor / Administrasi'),
                note: String(m.activity_note || ''),
                createdAt: String(m.created_at || ''),
              })),
          },
        };
      });

      const smManualActivities = manualActivities
        .filter((m: any) => String(m.user_email || '').toLowerCase() === user.email.toLowerCase())
        .map((m: any) => ({
          id: String(m.id),
          activityDate: String(m.activity_date).slice(0, 10),
          category: String(m.category || 'Kantor / Administrasi'),
          note: String(m.activity_note || ''),
          createdAt: String(m.created_at || ''),
        }));
      const smOwnLogs = fieldLogs.filter((l: any) => String(l.se_email || '').toLowerCase() === user.email.toLowerCase());
      const teamTotals = {
        totalSe: seReports.length,
        checkedInCount: seReports.filter((r: any) => Boolean(r.checkInAt)).length,
        totalGpsLogs: seReports.reduce((acc: number, r: any) => acc + r.gpsCount, 0),
        totalCalls: seReports.reduce((acc: number, r: any) => acc + r.callCount, 0),
        totalCanvassing: seReports.reduce((acc: number, r: any) => acc + r.canvassingContacts, 0),
        totalContentPosted: seReports.reduce((acc: number, r: any) => acc + r.contentPosted, 0),
        totalLeadsToday: seReports.reduce((acc: number, r: any) => acc + r.leadsToday, 0),
        totalBookingsToday: seReports.reduce((acc: number, r: any) => acc + r.bookingsCount, 0),
      };

      sendJson(res, 200, {
        ok: true,
        startDate,
        endDate,
        date: startDate === endDate ? startDate : `${startDate} s.d. ${endDate}`,
        ...(isSeEndpoint
          ? {}
          : {
              smSummary: {
                name: user.name,
                email: user.email,
                role: user.role,
                ownActivities: smAuditLogs,
                ownFieldLogs: smOwnLogs,
                manualActivities: smManualActivities,
                ownLeads: leadsInRange
                  .filter((l: any) => String(l.owner_se_email || '').toLowerCase() === user.email.toLowerCase())
                  .map(mapLeadDetail),
                ownPostings: postingsInRange
                  .filter((p: any) => String(p.se_email || '').toLowerCase() === user.email.toLowerCase())
                  .map(mapPostingDetail),
              },
            }),
        teamTotals,
        seReports,
      });
      return;
    }

    if (pathname === '/api/state' && req.method === 'GET') {
      const unwrapJsonPayload = (val: unknown): unknown => {
        let cur = val;
        for (let i = 0; i < 20; i++) {
          if (typeof cur !== 'string') break;
          const t = cur.trim();
          if (!(t.startsWith('"') && t.endsWith('"'))) break;
          try {
            const next = JSON.parse(t);
            if (typeof next === 'string') {
              cur = next;
              continue;
            }
            return next;
          } catch {
            break;
          }
        }
        return cur;
      };
      const requestedTenant = String(parsedUrl.searchParams.get('tenantId') || '').trim();
      const tenantId =
        (user.role === 'SUPERADMIN' || user.role === 'SUPERADMIN_IT') && requestedTenant
          ? requestedTenant
          : user.tenantId;
      const projectId = String(parsedUrl.searchParams.get('projectId') || '__global__').trim() || '__global__';
      const stateKey = String(parsedUrl.searchParams.get('key') || '').trim();
      if (stateKey) {
        const rows = await sql`
          SELECT state_key, payload, updated_at
          FROM sales_os.app_state_kv
          WHERE tenant_id = ${tenantId} AND project_id = ${projectId} AND state_key = ${stateKey}
          LIMIT 1
        `;
        sendJson(res, 200, {
          ok: true,
          key: stateKey,
          projectId,
          payload: unwrapJsonPayload(rows[0]?.payload ?? null),
          updatedAt: rows[0]?.updated_at ?? null,
        });
        return;
      }
      if (!stateKey) {
        if (!['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
          sendJson(res, 403, { ok: false, error: 'Role ini tidak diizinkan membaca seluruh state sekaligus.' });
          return;
        }
      }
      const rows = await sql`
        SELECT state_key, payload, updated_at
        FROM sales_os.app_state_kv
        WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
        ORDER BY state_key ASC
      `;
      const items: Record<string, unknown> = {};
      for (const row of rows) {
        items[String(row.state_key)] = unwrapJsonPayload(row.payload);
      }
      sendJson(res, 200, { ok: true, projectId, items });
      return;
    }

    if (pathname === '/api/state' && req.method === 'PUT') {
      const body = await readJsonBody(req);
      const requestedTenant = String(body.tenantId || '').trim();
      const tenantId =
        (user.role === 'SUPERADMIN' || user.role === 'SUPERADMIN_IT') && requestedTenant
          ? requestedTenant
          : user.tenantId;
      const projectId = String(body.projectId || '__global__').trim() || '__global__';
      const stateKey = String(body.key || '').trim();
      if (!stateKey) {
        sendJson(res, 400, { ok: false, error: 'key wajib diisi.' });
        return;
      }
      const isGlobalOrPriceKey =
        projectId === '__global__' || stateKey.startsWith('devos_units_');
      if (
        isGlobalOrPriceKey &&
        !['ADMIN', 'DIREKSI', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)
      ) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/IT/Direksi yang dapat mengubah state global atau harga unit.' });
        return;
      }
      let cleanPayload: unknown = body.payload ?? null;
      for (let i = 0; i < 20; i++) {
        if (typeof cleanPayload !== 'string') break;
        const t = cleanPayload.trim();
        if (!(t.startsWith('"') && t.endsWith('"'))) break;
        try {
          const next = JSON.parse(t);
          if (typeof next === 'string') {
            cleanPayload = next;
            continue;
          }
          cleanPayload = next;
          break;
        } catch {
          break;
        }
      }
      const payloadJson = JSON.stringify(cleanPayload ?? null);
      await sql`
        INSERT INTO sales_os.app_state_kv (tenant_id, project_id, state_key, payload, updated_by, updated_at)
        VALUES (${tenantId}, ${projectId}, ${stateKey}, ${payloadJson}::jsonb, ${user.email}, NOW())
        ON CONFLICT (tenant_id, project_id, state_key) DO UPDATE SET
          payload = EXCLUDED.payload,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
      `;
      sendJson(res, 200, { ok: true, key: stateKey, projectId });
      return;
    }

    if (pathname === '/api/partner-config' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT config_json FROM sales_os.partner_scheme_configs
        WHERE project_id = ${projectId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const canApproveScheme = ['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const pending = canApproveScheme
        ? await sql`
            SELECT id, payload_json, requested_by, created_at, expires_at
            FROM sales_os.server_approvals
            WHERE tenant_id = ${user.tenantId}
              AND resource_type = 'PARTNER_SCHEME_CONFIG'
              AND resource_id = ${projectId}
              AND status = 'PENDING'
            ORDER BY created_at DESC
            LIMIT 10
          `.catch(() => [])
        : [];
      sendJson(res, 200, { ok: true, config: normalizeSchemeConfig(rows[0]?.config_json), pending });
      return;
    }

    if (pathname === '/api/partner-config' && req.method === 'PUT') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT', 'SM', 'SALES_MANAGER'].includes(user.role)) {
        sendJson(res, 403, {
          ok: false,
          error: 'Hanya Sales Manager, Superadmin Platform, atau Superadmin IT yang dapat mengubah skema komisi mitra.',
        });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
      const configPayload = normalizeSchemeConfig(body.config) || {};
      await sql`
        INSERT INTO sales_os.partner_scheme_configs (project_id, tenant_id, config_json, updated_by, updated_at)
        VALUES (${projectId}, ${user.tenantId}, ${sql.json(configPayload as any)}, ${user.email}, NOW())
        ON CONFLICT (project_id) DO UPDATE SET
          config_json = EXCLUDED.config_json,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
        WHERE sales_os.partner_scheme_configs.tenant_id = ${user.tenantId}
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: projectId,
        summary: `Skema komisi mitra diperbarui oleh ${user.role}`,
        details: { config: configPayload as Record<string, unknown> },
      }).catch(() => {});
      sendJson(res, 200, { ok: true });
      return;
    }

    // PENARIKAN SALDO MITRA (CLIPPER, REFERRAL_PARTNER, SALES_PARTNER)
    if (pathname === '/api/partner-withdrawals' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const isPartner = isExternalPartnerRole(user.role);
      const rows = isPartner
        ? await sql`
            SELECT * FROM sales_os.partner_withdrawals
            WHERE tenant_id = ${user.tenantId}
              AND LOWER(user_email) = LOWER(${user.email})
              ${projectId ? sql`AND project_id = ${projectId}` : sql``}
            ORDER BY created_at DESC
          `
        : await sql`
            SELECT * FROM sales_os.partner_withdrawals
            WHERE tenant_id = ${user.tenantId}
              ${projectId ? sql`AND project_id = ${projectId}` : sql``}
            ORDER BY created_at DESC
          `;
      sendJson(res, 200, { ok: true, withdrawals: rows });
      return;
    }

    if (pathname === '/api/partner-withdrawals' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const amountIdr = Math.floor(Number(body.amountIdr || 0));
      const bankName = String(body.bankName || '').trim();
      const accountNumber = String(body.accountNumber || '').trim();
      const accountHolder = String(body.accountHolder || user.name || '').trim();
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      if (!Number.isFinite(amountIdr) || amountIdr < 1000) {
        sendJson(res, 400, { ok: false, error: 'Nominal penarikan minimal Rp 1.000.' });
        return;
      }
      if (!bankName || !accountNumber || !accountHolder) {
        sendJson(res, 400, { ok: false, error: 'Nama bank/e-wallet, nomor rekening, dan atas nama wajib diisi.' });
        return;
      }
      const inserted = await sql`
        INSERT INTO sales_os.partner_withdrawals (
          tenant_id, project_id, user_email, user_name, partner_role,
          amount_idr, bank_name, account_number, account_holder, status
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${user.email}, ${user.name}, ${user.role},
          ${amountIdr}, ${bankName}, ${accountNumber}, ${accountHolder}, 'MENUNGGU'
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, withdrawal: inserted[0] });
      return;
    }

    if (pathname === '/api/partner-withdrawals' && req.method === 'PATCH') {
      if (!['DIREKSI', 'ADMIN', 'SM', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Direksi/Admin yang dapat memverifikasi penarikan dana.' });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const status = String(body.status || 'DITRANSFER').toUpperCase();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID penarikan wajib diisi.' });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.partner_withdrawals
        SET status = ${status}, updated_at = NOW()
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
        RETURNING *
      `;
      sendJson(res, 200, { ok: true, withdrawal: updated[0] || null });
      return;
    }

    // LOG VIEWS CLIPPER (Rp 3.000 PER 1.000 VIEWS)
    if (pathname === '/api/clipper-views' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const isPartner = isExternalPartnerRole(user.role);
      const rows = isPartner
        ? await sql`
            SELECT * FROM sales_os.clipper_view_logs
            WHERE tenant_id = ${user.tenantId}
              AND LOWER(user_email) = LOWER(${user.email})
              ${projectId ? sql`AND project_id = ${projectId}` : sql``}
            ORDER BY created_at DESC
          `
        : await sql`
            SELECT * FROM sales_os.clipper_view_logs
            WHERE tenant_id = ${user.tenantId}
              ${projectId ? sql`AND project_id = ${projectId}` : sql``}
            ORDER BY created_at DESC
          `;
      sendJson(res, 200, { ok: true, viewLogs: rows });
      return;
    }

    if (pathname === '/api/clipper-views' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const videoUrl = String(body.videoUrl || '').trim();
      const isAllowedVideoUrl = (rawUrl: string): boolean => {
        try {
          const u = new URL(rawUrl);
          if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
          const h = u.hostname.toLowerCase();
          return (
            h === 'youtube.com' ||
            h === 'www.youtube.com' ||
            h === 'm.youtube.com' ||
            h === 'youtu.be' ||
            h === 'tiktok.com' ||
            h === 'www.tiktok.com' ||
            h === 'vm.tiktok.com' ||
            h === 'vt.tiktok.com' ||
            h === 'instagram.com' ||
            h === 'www.instagram.com'
          );
        } catch {
          return false;
        }
      };
      if (!videoUrl || !isAllowedVideoUrl(videoUrl)) {
        sendJson(res, 400, { ok: false, error: 'URL video harus berasal dari YouTube, TikTok, atau Instagram.' });
        return;
      }

      const fetchPublicVideoViews = async (urlStr: string): Promise<{ views: number; status: string }> => {
        if (!isAllowedVideoUrl(urlStr)) return { views: 0, status: 'PERLU_VERIFIKASI_ADMIN' };
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 7000);
          const resp = await fetch(urlStr, {
            signal: ctrl.signal,
            redirect: 'manual',
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
            },
          });
          clearTimeout(timer);
          if (!resp.ok) return { views: 0, status: 'PERLU_VERIFIKASI_ADMIN' };
          const html = await resp.text();
          // YouTube / Shorts
          const ytMatch =
            html.match(/"viewCount"\s*:\s*"(\d+)"/) ||
            html.match(/itemprop="interactionCount"\s+content="(\d+)"/i);
          if (ytMatch?.[1]) {
            return { views: Math.max(0, Number(ytMatch[1]) || 0), status: 'TERVERIFIKASI' };
          }
          // TikTok
          const ttMatch = html.match(/"playCount"\s*:\s*(\d+)/);
          if (ttMatch?.[1]) {
            return { views: Math.max(0, Number(ttMatch[1]) || 0), status: 'TERVERIFIKASI' };
          }
          // Instagram Reels
          const igMatch =
            html.match(/"video_view_count"\s*:\s*(\d+)/) ||
            html.match(/"play_count"\s*:\s*(\d+)/);
          if (igMatch?.[1]) {
            return { views: Math.max(0, Number(igMatch[1]) || 0), status: 'TERVERIFIKASI' };
          }
          return { views: 0, status: 'PERLU_VERIFIKASI_ADMIN' };
        } catch {
          return { views: 0, status: 'PERLU_VERIFIKASI_ADMIN' };
        }
      };

      const detected = await fetchPublicVideoViews(videoUrl);
      // Rp 3.000 per 1.000 views
      const rewardIdr = Math.floor(detected.views / 1000) * 3000;
      const inserted = await sql`
        INSERT INTO sales_os.clipper_view_logs (
          tenant_id, project_id, user_email, user_name, video_url, views_count, reward_idr, verification_status
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${user.email}, ${user.name}, ${videoUrl}, ${detected.views}, ${rewardIdr}, ${detected.status}
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, viewLog: inserted[0] });
      return;
    }

    if (pathname === '/api/clipper-views' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID konten wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT * FROM sales_os.clipper_view_logs
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      if (rows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Konten tidak ditemukan.' });
        return;
      }
      const existing = rows[0];
      const isInternalAdmin = ['DIREKSI', 'ADMIN', 'SM', 'DIGITAL_MARKETING', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      if (!isInternalAdmin && String(existing.user_email || '').toLowerCase() !== user.email.toLowerCase()) {
        sendJson(res, 403, { ok: false, error: 'Tidak berhak memperbarui konten ini.' });
        return;
      }

      let nextViews = Number(existing.views_count || 0);
      let nextStatus = String(existing.verification_status || 'PERLU_VERIFIKASI_ADMIN');
      if (isInternalAdmin && body.viewsCount !== undefined) {
        nextViews = Math.max(0, Math.floor(Number(body.viewsCount || 0)));
        nextStatus = 'TERVERIFIKASI';
      } else {
        let patchUrlOk = false;
        try {
          const u = new URL(String(existing.video_url || ''));
          const h = u.hostname.toLowerCase();
          patchUrlOk =
            (u.protocol === 'https:' || u.protocol === 'http:') &&
            ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'tiktok.com', 'www.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com', 'instagram.com', 'www.instagram.com'].includes(h);
        } catch {
          patchUrlOk = false;
        }
        if (patchUrlOk) {
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 7000);
            const resp = await fetch(String(existing.video_url), {
              signal: ctrl.signal,
              redirect: 'manual',
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              },
            });
            clearTimeout(timer);
            if (resp.ok) {
              const html = await resp.text();
              const m =
                html.match(/"viewCount"\s*:\s*"(\d+)"/) ||
                html.match(/itemprop="interactionCount"\s+content="(\d+)"/i) ||
                html.match(/"playCount"\s*:\s*(\d+)/) ||
                html.match(/"video_view_count"\s*:\s*(\d+)/) ||
                html.match(/"play_count"\s*:\s*(\d+)/);
              if (m?.[1]) {
                nextViews = Math.max(nextViews, Number(m[1]) || 0);
                nextStatus = 'TERVERIFIKASI';
              }
            }
          } catch {
            /* biarkan status tetap */
          }
        }
      }

      const nextReward = Math.floor(nextViews / 1000) * 3000;
      const updated = await sql`
        UPDATE sales_os.clipper_view_logs
        SET views_count = ${nextViews}, reward_idr = ${nextReward}, verification_status = ${nextStatus}
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
        RETURNING *
      `;
      sendJson(res, 200, { ok: true, viewLog: updated[0] });
      return;
    }

    // ATURAN KOMISI PENJUALAN MULTI-TENANT (DESIMAL + PER CARA PEMBAYARAN + PAGU PERUSAHAAN 3,5%)
    if (pathname === '/api/commission-rules' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || '_default').trim() || '_default';
      const rows = await sql`
        SELECT
          company_share_percent,
          sm_share_percent,
          tl_share_percent,
          se_share_percent,
          affiliator_share_percent,
          COALESCE(company_commission_cap_percent, 3.50) AS company_commission_cap_percent,
          payment_rules_json,
          updated_by,
          updated_at
        FROM sales_os.commission_rules
        WHERE tenant_id = ${user.tenantId}
          AND project_id IN (${projectId}, '_default')
        ORDER BY CASE WHEN project_id = ${projectId} THEN 0 ELSE 1 END
        LIMIT 1
      `;
      const row = rows[0];
      sendJson(res, 200, {
        ok: true,
        rule: row
          ? {
              companySharePercent: Number(row.company_share_percent),
              smSharePercent: Number(row.sm_share_percent),
              tlSharePercent: Number(row.tl_share_percent),
              seSharePercent: Number(row.se_share_percent),
              affiliatorSharePercent: Number(row.affiliator_share_percent),
              companyCommissionCapPercent: Number(row.company_commission_cap_percent || 3.5),
              paymentRules: Array.isArray(row.payment_rules_json) ? row.payment_rules_json : [],
              updatedBy: row.updated_by || '',
              updatedAt: row.updated_at || null,
            }
          : null,
      });
      return;
    }

    if (pathname === '/api/commission-rules' && req.method === 'PUT') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT', 'SM', 'SALES_MANAGER'].includes(user.role)) {
        sendJson(res, 403, {
          ok: false,
          error: 'Hanya Sales Manager, Superadmin Platform, atau Superadmin IT yang dapat mengubah aturan komisi.',
        });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || '_default').trim() || '_default';
      const toPct = (v: unknown) => {
        const n = Number(String(v ?? 0).replace(',', '.'));
        return Number.isFinite(n) && n >= 0 ? Math.min(100, Math.round(n * 100) / 100) : 0;
      };
      const isSuperRole = ['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role);
      const companyCommissionCapPercent = isSuperRole && body.companyCommissionCapPercent !== undefined
        ? Math.max(0.5, Math.min(10, toPct(body.companyCommissionCapPercent) || 3.5))
        : 3.5;
      const companySharePercent = toPct(body.companySharePercent);
      const smSharePercent = toPct(body.smSharePercent);
      const tlSharePercent = toPct(body.tlSharePercent);
      const seSharePercent = toPct(body.seSharePercent);
      const affiliatorSharePercent = toPct(body.affiliatorSharePercent);
      const total =
        Math.round((companySharePercent + smSharePercent + tlSharePercent + seSharePercent + affiliatorSharePercent) * 100) / 100;
      if (Math.abs(total - 100) > 0.01) {
        sendJson(res, 400, { ok: false, error: `Total alokasi harus tepat 100% (saat ini ${total}%).` });
        return;
      }
      const rawRules = Array.isArray(body.paymentRules) ? body.paymentRules : [];
      const paymentRules = rawRules
        .map((r: Record<string, unknown>, idx: number) => ({
          id: String(r?.id || `metode_${idx + 1}`).trim() || `metode_${idx + 1}`,
          label: String(r?.label || '').trim(),
          sePercent: toPct(r?.sePercent),
          smPercent: toPct(r?.smPercent),
          tlPercent: toPct(r?.tlPercent),
          affiliatorPercent: toPct(r?.affiliatorPercent),
        }))
        .filter((r: { label: string }) => r.label.length > 0);

      for (const pr of paymentRules) {
        const rowSum = Math.round((pr.sePercent + pr.smPercent + pr.tlPercent + pr.affiliatorPercent) * 100) / 100;
        if (rowSum > companyCommissionCapPercent + 0.001) {
          sendJson(res, 400, {
            ok: false,
            error: `Total komisi "${pr.label}" (${rowSum}%) melebihi pagu komisi perusahaan ${companyCommissionCapPercent}%.`,
          });
          return;
        }
      }

      await sql`
        INSERT INTO sales_os.commission_rules (
          tenant_id, project_id,
          company_share_percent, sm_share_percent, tl_share_percent, se_share_percent, affiliator_share_percent,
          company_commission_cap_percent, payment_rules_json, updated_by, updated_at
        )
        VALUES (
          ${user.tenantId}, ${projectId},
          ${companySharePercent}, ${smSharePercent}, ${tlSharePercent}, ${seSharePercent}, ${affiliatorSharePercent},
          ${companyCommissionCapPercent}, ${JSON.stringify(paymentRules)}::jsonb, ${user.email}, NOW()
        )
        ON CONFLICT (tenant_id, project_id) DO UPDATE SET
          company_share_percent = EXCLUDED.company_share_percent,
          sm_share_percent = EXCLUDED.sm_share_percent,
          tl_share_percent = EXCLUDED.tl_share_percent,
          se_share_percent = EXCLUDED.se_share_percent,
          affiliator_share_percent = EXCLUDED.affiliator_share_percent,
          company_commission_cap_percent = EXCLUDED.company_commission_cap_percent,
          payment_rules_json = EXCLUDED.payment_rules_json,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
      `;
      sendJson(res, 200, { ok: true, companyCommissionCapPercent });
      return;
    }

    // BANK KONTEN MULTI-FILE (Digital Marketing & Tim)
    if (pathname === '/api/content-bank' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || '_default').trim() || '_default';
      const rows = await sql`
        SELECT id, project_id, category, file_name, mime_type, file_size_bytes, public_url, uploaded_by_name, uploaded_by_email, created_at
        FROM sales_os.content_bank_files
        WHERE tenant_id = ${user.tenantId}
          AND (project_id = ${projectId} OR project_id = '_default')
        ORDER BY created_at DESC
        LIMIT 200
      `.catch(() => [] as any[]);
      sendJson(res, 200, { ok: true, files: rows });
      return;
    }

    if (pathname === '/api/content-bank/upload' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || '_default').trim() || '_default';
      const category = String(body.category || 'Umum').trim().slice(0, 60) || 'Umum';
      const rawName = String(body.fileName || 'berkas').trim();
      const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'berkas';
      const mimeType = String(body.mimeType || 'application/octet-stream').trim().toLowerCase().slice(0, 100);
      if (
        /^(?:text\/html|application\/xhtml\+xml|image\/svg\+xml|application\/javascript|text\/javascript|application\/x-httpd-php)/i.test(mimeType) ||
        /\.(?:html?|xhtml|svg|js|mjs|cjs|php|phtml|exe|sh|bat)$/i.test(safeName)
      ) {
        sendJson(res, 400, { ok: false, error: 'Tipe berkas tidak diizinkan untuk diunggah.' });
        return;
      }
      const dataBase64 = String(body.dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
      if (!dataBase64) {
        sendJson(res, 400, { ok: false, error: 'Isi berkas kosong.' });
        return;
      }
      const buf = Buffer.from(dataBase64, 'base64');
      if (buf.length > 20 * 1024 * 1024) {
        sendJson(res, 400, { ok: false, error: 'Ukuran berkas melebihi batas maksimal 20 MB.' });
        return;
      }
      const dir = path.join(process.cwd(), 'storage', 'content-bank', user.tenantId.replace(/[^a-zA-Z0-9_-]/g, '_'));
      fsSync.mkdirSync(dir, { recursive: true });
      const storedFileName = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safeName}`;
      const fullPath = path.join(dir, storedFileName);
      fsSync.writeFileSync(fullPath, buf);

      const inserted = await sql`
        INSERT INTO sales_os.content_bank_files (
          tenant_id, project_id, category, file_name, mime_type, file_size_bytes,
          storage_path, public_url, uploaded_by_email, uploaded_by_name
        )
        VALUES (
          ${user.tenantId}, ${projectId}, ${category}, ${rawName}, ${mimeType}, ${buf.length},
          ${fullPath}, '', ${user.email}, ${user.name || user.email}
        )
        RETURNING id, project_id, category, file_name, mime_type, file_size_bytes, uploaded_by_name, created_at
      `;
      const row = inserted[0];
      const publicUrl = `/api/content-bank/file?id=${encodeURIComponent(String(row.id))}`;
      await sql`UPDATE sales_os.content_bank_files SET public_url = ${publicUrl} WHERE id = ${row.id}`;
      sendJson(res, 201, { ok: true, file: { ...row, public_url: publicUrl } });
      return;
    }

    if (pathname === '/api/content-bank/file' && req.method === 'GET') {
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID berkas wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT file_name, mime_type, storage_path
        FROM sales_os.content_bank_files
        WHERE id = ${id} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `.catch(() => [] as any[]);
      const row = rows[0];
      const tenantStorageRoot = path.resolve(process.cwd(), 'storage', 'content-bank', user.tenantId.replace(/[^a-zA-Z0-9_-]/g, '_'));
      const resolvedPath = row?.storage_path ? path.resolve(String(row.storage_path)) : '';
      if (!row || !resolvedPath || !resolvedPath.startsWith(tenantStorageRoot + path.sep) || !fsSync.existsSync(resolvedPath)) {
        sendJson(res, 404, { ok: false, error: 'Berkas tidak ditemukan.' });
        return;
      }
      const safeInlineMimes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf']);
      const rowMime = String(row.mime_type || 'application/octet-stream').split(';')[0].trim().toLowerCase();
      const disp = safeInlineMimes.has(rowMime) ? 'inline' : 'attachment';
      const safeDispName = String(row.file_name || 'file').replace(/["'\\\r\n;]/g, '_');
      res.writeHead(200, {
        'Content-Type': disp === 'inline' ? rowMime : 'application/octet-stream',
        'Content-Disposition': `${disp}; filename="${safeDispName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
      });
      fsSync.createReadStream(resolvedPath).pipe(res);
      return;
    }

    if (pathname === '/api/content-bank' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const fileName = String(body.fileName || '').trim().slice(0, 140);
      const category = String(body.category || '').trim().slice(0, 60);
      if (!id || !fileName) {
        sendJson(res, 400, { ok: false, error: 'ID dan nama berkas wajib diisi.' });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.content_bank_files
        SET file_name = ${fileName},
            category = CASE WHEN ${category} <> '' THEN ${category} ELSE category END
        WHERE id = ${id} AND tenant_id = ${user.tenantId}
        RETURNING id, project_id, category, file_name, mime_type, file_size_bytes, public_url, uploaded_by_name, created_at
      `.catch(() => [] as any[]);
      if (!updated[0]) {
        sendJson(res, 404, { ok: false, error: 'Berkas tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, { ok: true, file: updated[0] });
      return;
    }

    if (pathname === '/api/content-bank' && req.method === 'DELETE') {
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID berkas wajib diisi.' });
        return;
      }
      const rows = await sql`
        DELETE FROM sales_os.content_bank_files
        WHERE id = ${id} AND tenant_id = ${user.tenantId}
        RETURNING storage_path
      `.catch(() => [] as any[]);
      const tenantStorageRootDel = path.resolve(process.cwd(), 'storage', 'content-bank', user.tenantId.replace(/[^a-zA-Z0-9_-]/g, '_'));
      const resolvedDel = rows[0]?.storage_path ? path.resolve(String(rows[0].storage_path)) : '';
      if (resolvedDel && resolvedDel.startsWith(tenantStorageRootDel + path.sep) && fsSync.existsSync(resolvedDel)) {
        try { fsSync.unlinkSync(resolvedDel); } catch { /* abaikan */ }
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    // CREATOR DESK (AFILIATOR CLIPPER, LIVE, KOL + F104 + LEDGER KANTONG A/B)
    if (pathname === '/api/creators' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.creator_profiles
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY created_at DESC
      `;
      sendJson(res, 200, { ok: true, creators: rows });
      return;
    }

    if (pathname === '/api/creators' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
      const fullName = String(body.fullName || '').trim();
      const roleType = String(body.roleType || 'AFILIATOR_CLIPPER').toUpperCase();
      const prefix = roleType === 'AFILIATOR_LIVE' ? 'AL' : roleType === 'AFILIATOR_KOL' ? 'AK' : 'AC';
      const creatorCode = String(body.creatorCode || `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`)
        .trim()
        .toUpperCase();
      if (!fullName) {
        sendJson(res, 400, { ok: false, error: 'Nama kreator wajib diisi.' });
        return;
      }
      const inserted = await sql`
        INSERT INTO sales_os.creator_profiles (
          tenant_id, project_id, creator_code, full_name, role_type,
          platform, social_handle, phone_wa, monthly_cap_idr
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${creatorCode}, ${fullName}, ${roleType},
          ${String(body.platform || 'TikTok')}, ${String(body.socialHandle || '')},
          ${String(body.phoneWa || '')}, ${Number(body.monthlyCapIdr || 3000000)}
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, creator: inserted[0] });
      return;
    }

    if (pathname === '/api/creator-submissions' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.creator_content_metrics
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 200
      `;
      sendJson(res, 200, { ok: true, submissions: rows });
      return;
    }

    if (pathname === '/api/creator-submissions' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
      const creatorCode = String(body.creatorCode || '').trim().toUpperCase();
      const contentCode = String(body.contentCode || `tpth-${Date.now().toString(36)}`).trim();
      const contentType = String(body.contentType || 'KLIP').toUpperCase() as ContentSubmissionType;
      const contentUrl = String(body.contentUrl || '').trim();
      if (!creatorCode || !contentUrl) {
        sendJson(res, 400, { ok: false, error: 'Kode kreator dan URL karya wajib diisi.' });
        return;
      }
      const inserted = await sql`
        INSERT INTO sales_os.creator_content_metrics (
          tenant_id, project_id, creator_code, content_code, content_type,
          platform, content_url, raw_views, verified_views, session_minutes, flat_fee_idr, audit_status
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${creatorCode}, ${contentCode}, ${contentType},
          ${String(body.platform || 'TikTok')}, ${contentUrl},
          ${Number(body.rawViews || 0)}, ${Number(body.verifiedViews || 0)},
          ${Number(body.sessionMinutes || 0)}, ${Number(body.flatFeeIdr || 0)}, 'UNDER_REVIEW'
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, submission: inserted[0] });
      return;
    }

    if (pathname === '/api/creator-submissions' && req.method === 'PATCH') {
      if (!['SM', 'ADMIN', 'DIREKSI', 'IT', 'DIGITAL_MARKETING', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM/Admin/Marketing/Direksi yang dapat memverifikasi karya.' });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const action = String(body.action || 'VERIFY').toUpperCase();
      const existingRows = await sql`
        SELECT * FROM sales_os.creator_content_metrics
        WHERE id = ${id} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      if (existingRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Pengajuan karya tidak ditemukan.' });
        return;
      }
      const row = existingRows[0];
      if (action === 'REJECT') {
        const updated = await sql`
          UPDATE sales_os.creator_content_metrics
          SET audit_status = 'REJECTED',
              audit_notes = ${String(body.auditNotes || 'Ditolak saat audit')},
              verified_by = ${user.email},
              verified_at = NOW(),
              updated_at = NOW()
          WHERE id = ${id}
          RETURNING *
        `;
        sendJson(res, 200, { ok: true, submission: updated[0] });
        return;
      }

      const verifiedViews = body.verifiedViews !== undefined ? Number(body.verifiedViews) : Number(row.verified_views || row.raw_views || 0);
      const sessionMinutes = body.sessionMinutes !== undefined ? Number(body.sessionMinutes) : Number(row.session_minutes || 0);
      const flatFeeIdr = body.flatFeeIdr !== undefined ? Number(body.flatFeeIdr) : Number(row.flat_fee_idr || 0);
      const calc = calculateKantongAAmount({
        contentType: row.content_type as ContentSubmissionType,
        verifiedViews,
        sessionMinutes,
        flatFeeIdr,
      });
      const updated = await sql`
        UPDATE sales_os.creator_content_metrics
        SET verified_views = ${verifiedViews},
            session_minutes = ${sessionMinutes},
            flat_fee_idr = ${flatFeeIdr},
            audit_status = 'VERIFIED',
            audit_notes = ${String(body.auditNotes || calc.note)},
            gross_amount_idr = ${calc.grossIdr},
            capped_amount_idr = ${calc.cappedIdr},
            verified_by = ${user.email},
            verified_at = NOW(),
            updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `;
      if (calc.cappedIdr > 0) {
        const { taxIdr, netIdr } = calculatePph21Estimate(calc.cappedIdr);
        await sql`
          INSERT INTO sales_os.creator_ledger_entries (
            tenant_id, project_id, creator_code, pocket, entry_type,
            reference_id, description, gross_amount_idr, tax_pph_idr, net_amount_idr, status
          ) VALUES (
            ${user.tenantId}, ${row.project_id}, ${row.creator_code}, 'A', ${calc.entryType},
            ${row.content_code}, ${`Verifikasi ${row.content_type} (${row.content_code})`},
            ${calc.cappedIdr}, ${taxIdr}, ${netIdr}, 'ACCRUED'
          )
        `;
      }
      sendJson(res, 200, { ok: true, submission: updated[0] });
      return;
    }

    if (pathname === '/api/creator-ledger' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.creator_ledger_entries
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 300
      `;
      sendJson(res, 200, { ok: true, entries: rows });
      return;
    }

    if (pathname === '/api/creator-ledger' && req.method === 'PATCH') {
      if (!['SM', 'ADMIN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/SM/Direksi yang dapat mengubah status ledger.' });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const status = String(body.status || '').toUpperCase();
      const allowed = ['ESTIMATE', 'PENDING', 'ACCRUED', 'ON_HOLD', 'APPROVED', 'PAID', 'REVERSED'];
      if (!allowed.includes(status)) {
        sendJson(res, 400, { ok: false, error: 'Status ledger tidak valid.' });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.creator_ledger_entries
        SET status = ${status},
            approved_by = ${['APPROVED', 'PAID'].includes(status) ? user.email : null},
            paid_at = ${status === 'PAID' ? sql`NOW()` : sql`paid_at`},
            updated_at = NOW()
        WHERE id = ${id} AND tenant_id = ${user.tenantId}
        RETURNING *
      `;
      sendJson(res, 200, { ok: true, entry: updated[0] || null });
      return;
    }

    // F107 (Live Co-pilot), F118 (Originality Guard), F123 (Sponsorship Slot) & Webhook F104 Views
    if (pathname === '/api/creators/f107/live-copilot' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
      const viewerQuestion = String(body.viewerQuestion || '').trim();
      if (!viewerQuestion) {
        sendJson(res, 400, { ok: false, error: 'viewerQuestion wajib diisi.' });
        return;
      }
      const cue = await generateLiveCopilotCue({
        tenantId: user.tenantId,
        projectId,
        viewerQuestion,
        unitCode: body.unitCode ? String(body.unitCode) : undefined,
      });
      sendJson(res, 200, { ok: true, ...cue });
      return;
    }

    if (pathname === '/api/creators/f118/originality-check' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
      const contentUrl = String(body.contentUrl || '').trim();
      if (!contentUrl) {
        sendJson(res, 400, { ok: false, error: 'contentUrl wajib diisi.' });
        return;
      }
      const result = await checkCreatorOriginality({
        tenantId: user.tenantId,
        projectId,
        contentUrl,
        captionOrTitle: body.captionOrTitle ? String(body.captionOrTitle) : undefined,
      });
      sendJson(res, 200, { ok: true, ...result });
      return;
    }

    if (pathname === '/api/creators/f123/sponsorship-slots' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.creator_sponsorship_slots
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 50
      `;
      sendJson(res, 200, { ok: true, slots: rows });
      return;
    }

    if (pathname === '/api/creators/f123/sponsorship-slots' && req.method === 'POST') {
      if (!['SM', 'ADMIN', 'DIREKSI', 'IT', 'DIGITAL_MARKETING', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak diizinkan membuat slot sponsorship.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
      const slotTitle = String(body.slotTitle || '').trim();
      const sponsorName = String(body.sponsorName || '').trim();
      if (!slotTitle || !sponsorName) {
        sendJson(res, 400, { ok: false, error: 'slotTitle dan sponsorName wajib diisi.' });
        return;
      }
      const inserted = await sql`
        INSERT INTO sales_os.creator_sponsorship_slots (
          tenant_id, project_id, slot_title, sponsor_name, creator_code, fee_idr, status, created_by
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${slotTitle}, ${sponsorName},
          ${String(body.creatorCode || '').trim().toUpperCase()},
          ${Math.max(0, Number(body.feeIdr || 0))}, 'BOOKED', ${user.email}
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, slot: inserted[0] });
      return;
    }

    if (pathname === '/api/creators/f104/metrics-webhook' && req.method === 'POST') {
      const secret = process.env.CREATOR_WEBHOOK_SECRET || '';
      if (!secret && process.env.NODE_ENV === 'production') {
        sendJson(res, 503, { ok: false, error: 'CREATOR_WEBHOOK_SECRET belum dikonfigurasi pada mode produksi.' });
        return;
      }
      const effectiveSecret = secret || 'devos-creator-metrics-2026';
      const body = await readJsonBody(req);
      const sig = String(req.headers['x-creator-signature'] || '').trim();
      const contentCode = String(body.contentCode || '').trim();
      const rawViews = Math.max(0, Math.round(Number(body.rawViews || 0)));
      const tenantIdPayload = String(body.tenantId || '').trim();
      const payloadToSign = tenantIdPayload ? `${tenantIdPayload}:${contentCode}:${rawViews}` : `${contentCode}:${rawViews}`;
      const expected = crypto.createHmac('sha256', effectiveSecret).update(payloadToSign).digest('hex');
      if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        sendJson(res, 403, { ok: false, error: 'Signature webhook F104 tidak valid.' });
        return;
      }
      const updated = tenantIdPayload
        ? await sql`
            UPDATE sales_os.creator_content_metrics
            SET raw_views = ${rawViews}, updated_at = NOW()
            WHERE content_code = ${contentCode} AND tenant_id = ${tenantIdPayload}
            RETURNING id, content_code, raw_views
          `
        : await sql`
            UPDATE sales_os.creator_content_metrics
            SET raw_views = ${rawViews}, updated_at = NOW()
            WHERE content_code = ${contentCode}
            RETURNING id, content_code, raw_views
          `;
      sendJson(res, 200, { ok: true, updated: updated[0] || null });
      return;
    }

    // SMART LINKS (/c/:code) & TOUCH ATTRIBUTION (Tabel 20, 21, E8)
    if (pathname === '/api/smart-links' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const rows = await sql`
        SELECT * FROM sales_os.smart_links
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 100
      `;
      sendJson(res, 200, { ok: true, links: rows });
      return;
    }

    if (pathname === '/api/smart-links' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const creatorCode = String(body.creatorCode || 'ANDARA-MITRA').trim().toUpperCase().slice(0, 32);
      const contentCode = String(body.contentCode || '').trim().slice(0, 64);
      const personaCode = String(body.personaCode || 'keluarga').trim().slice(0, 40);
      const partnerRole = String(body.partnerRole || 'CREATOR').trim().toUpperCase().slice(0, 32);
      const rawShortCode = String(body.shortCode || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const shortCode = rawShortCode || `${creatorCode.toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`;
      const defaultTarget = `https://theparktownhouse.com/?p=${encodeURIComponent(personaCode)}&k=${encodeURIComponent(creatorCode)}${contentCode ? `&c=${encodeURIComponent(contentCode)}` : ''}`;
      const targetUrl = String(body.targetUrl || defaultTarget).trim();

      if (!/^(\/|https?:\/\/)/i.test(targetUrl)) {
        sendJson(res, 400, { ok: false, error: 'URL tujuan harus diawali /, http://, atau https://' });
        return;
      }

      const inserted = await sql`
        INSERT INTO sales_os.smart_links (
          tenant_id, project_id, short_code, partner_role, creator_code, content_code, persona_code, target_url, created_by
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${shortCode}, ${partnerRole}, ${creatorCode},
          ${contentCode || null}, ${personaCode || null}, ${targetUrl}, ${user.email}
        )
        ON CONFLICT (short_code) DO UPDATE SET
          target_url = EXCLUDED.target_url,
          content_code = EXCLUDED.content_code,
          persona_code = EXCLUDED.persona_code
        WHERE sales_os.smart_links.tenant_id = ${user.tenantId}
        RETURNING *
      `;
      if (!inserted[0]) {
        sendJson(res, 409, { ok: false, error: 'Kode shortlink sudah digunakan oleh tenant lain.' });
        return;
      }
      sendJson(res, 201, { ok: true, link: inserted[0] });
      return;
    }

    // SPKB MULTI-TENANT SETTINGS & DOCUMENTS
    const SPKB_ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const spkbAlnum = (raw: unknown) => String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

    const normalizeSpkbPayment = (raw: unknown, tenor?: unknown) => {
      const up = String(raw ?? '').toUpperCase();
      const tenorNum = Number(tenor);
      const tenorMonths = Number.isFinite(tenorNum) && tenorNum > 0 ? Math.round(tenorNum) : null;
      if (up === 'CASH_KERAS') return { method: 'CASH_KERAS', tenorMonths: null as number | null };
      if (up.startsWith('CASH_TEMPO')) {
        const fromCode = up.match(/(\d+)/);
        return { method: 'CASH_TEMPO', tenorMonths: tenorMonths ?? (fromCode ? Number(fromCode[1]) : 12) };
      }
      if (up === 'KPR') return { method: 'KPR', tenorMonths: null as number | null };
      return { method: 'LAINNYA', tenorMonths };
    };

    // 'Nagoya A.02' -> 'A02', 'B2' -> 'B02' (kode unit untuk nomor surat).
    const spkbUnitCode = (code: unknown, cluster: unknown) => {
      const raw = String(code ?? '').trim();
      const clusterRaw = String(cluster ?? '').trim();
      let core = raw;
      if (clusterRaw && raw.toLowerCase().startsWith(clusterRaw.toLowerCase())) {
        core = raw.slice(clusterRaw.length).trim();
      }
      const parts = spkbAlnum(core).match(/^([A-Z]*)(\d+)([A-Z]*)$/);
      if (parts) return `${parts[1]}${String(Number(parts[2])).padStart(2, '0')}${parts[3]}`;
      return spkbAlnum(core) || 'UNIT';
    };

    const buildSpkbNumber = (opts: {
      projectCode: string;
      cluster: string;
      unitCodes: string[];
      issuedAt: Date;
      seq: number;
    }) => {
      const clusterCode = spkbAlnum(opts.cluster) || 'PUSAT';
      const unitPart = opts.unitCodes.length ? opts.unitCodes.join('+') : 'UNIT';
      return `SPKB/${opts.projectCode}-${clusterCode}-${unitPart}/${SPKB_ROMAN_MONTHS[opts.issuedAt.getMonth()]}/${opts.issuedAt.getFullYear()}/${String(opts.seq).padStart(3, '0')}`;
    };

    // Harga & unit selalu diambil dari master (project_units); payload dari form ditolak bila beda.
    const prepareSpkbDocument = async (input: {
      tenantId: string;
      projectId: string;
      unitCodes: string[];
      docPayload: Record<string, any>;
      tenorMonths?: unknown;
    }) => {
      const codes = Array.from(new Set(input.unitCodes.map((c) => String(c || '').trim()).filter(Boolean)));
      const payment = normalizeSpkbPayment(
        input.docPayload.paymentMethod,
        input.tenorMonths ?? input.docPayload.tenorMonths
      );
      const unitsSnapshot: Array<Record<string, unknown>> = [];
      if (codes.length) {
        const units = await sql`
          SELECT unit_code, cluster, unit_type, lt_sqm, lb_sqm, price_cash, price_kpr
          FROM sales_os.project_units
          WHERE tenant_id = ${input.tenantId} AND project_id = ${input.projectId}
            AND unit_code IN ${sql(codes)}
        `;
        if (units.length !== codes.length) {
          const found = new Set(units.map((u: any) => String(u.unit_code)));
          const missing = codes.filter((c) => !found.has(c));
          return {
            ok: false as const,
            error: `Unit tidak ada di master harga proyek ini: ${missing.join(', ')}. Lengkapi master harga unit dulu, harga tidak boleh diketik di SPKB.`,
          };
        }
        let priceIdr = 0;
        for (const u of units as any[]) {
          const unitPrice = Number(payment.method === 'KPR' ? u.price_kpr : u.price_cash);
          priceIdr += unitPrice;
          unitsSnapshot.push({
            unitCode: String(u.unit_code),
            cluster: String(u.cluster || ''),
            unitType: String(u.unit_type || ''),
            landAreaM2: Number(u.lt_sqm || 0),
            buildingAreaM2: Number(u.lb_sqm || 0),
            priceIdr: unitPrice,
            priceSource: payment.method === 'KPR' ? 'price_kpr' : 'price_cash',
          });
        }
        const submitted = Number(input.docPayload.priceIdr || 0);
        if (submitted !== priceIdr) {
          return {
            ok: false as const,
            error: `Harga SPKB wajib mengikuti master harga unit (Rp ${priceIdr.toLocaleString('id-ID')}). Perubahan harga hanya lewat master harga unit.`,
          };
        }
        const bookingFee = Number(input.docPayload.bookingFeeIdr || 0);
        const dpAmount = Number(input.docPayload.dpAmountIdr || 0);
        const bookingIncluded = input.docPayload.bookingFeeIncludedInDp !== false;
        if (bookingFee < 0 || dpAmount < 0) {
          return { ok: false as const, error: 'Nominal booking fee dan DP tidak boleh negatif.' };
        }
        if (dpAmount > priceIdr) {
          return { ok: false as const, error: 'Nominal DP melebihi harga unit.' };
        }
        if (bookingIncluded && bookingFee > dpAmount) {
          return {
            ok: false as const,
            error: 'Booking fee dianggap bagian DP, jadi tidak boleh lebih besar dari nominal DP.',
          };
        }
        if (!bookingIncluded && bookingFee + dpAmount > priceIdr) {
          return { ok: false as const, error: 'Booking fee + DP melebihi harga unit.' };
        }
        return { ok: true as const, method: payment.method, tenorMonths: payment.tenorMonths, unitsSnapshot, priceIdr, docPayload: input.docPayload };
      }
      if (Number(input.docPayload.priceIdr || 0) > 0) {
        return {
          ok: false as const,
          error: 'Pilih unit dari master harga. Harga tidak boleh diisi manual di form SPKB.',
        };
      }
      return { ok: true as const, method: payment.method, tenorMonths: payment.tenorMonths, unitsSnapshot, priceIdr: 0, docPayload: input.docPayload };
    };

    const collectSpkbUnitCodes = (body: any, docPayload: any): string[] => {
      if (Array.isArray(body?.unitCodes)) return body.unitCodes.map((c: unknown) => String(c));
      if (Array.isArray(docPayload?.units)) return docPayload.units.map((u: any) => String(u?.unitCode || ''));
      return [];
    };

    if (pathname === '/api/spkb/units' && req.method === 'GET') {
      if (isExternalPartnerRole(user.role) || user.role === 'CLIPPER') {
        sendJson(res, 403, { ok: false, error: 'Master unit hanya untuk tim internal developer.' });
        return;
      }
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || '').trim();
      const rows = await sql`
        SELECT unit_code, cluster, unit_type, lt_sqm, lb_sqm, price_cash, price_kpr, status
        FROM sales_os.project_units
        WHERE tenant_id = ${user.tenantId} ${projectId ? sql`AND project_id = ${projectId}` : sql``}
        ORDER BY cluster, unit_code
      `;
      sendJson(res, 200, {
        ok: true,
        projectId: projectId || null,
        units: rows.map((u: any) => ({
          unitCode: String(u.unit_code),
          cluster: String(u.cluster || ''),
          unitType: String(u.unit_type || ''),
          landAreaM2: Number(u.lt_sqm || 0),
          buildingAreaM2: Number(u.lb_sqm || 0),
          priceCashIdr: Number(u.price_cash || 0),
          priceKprIdr: Number(u.price_kpr || 0),
          status: String(u.status || ''),
        })),
      });
      return;
    }

    if (pathname === '/api/spkb/settings' && req.method === 'GET') {
      const [settingRows, bankRows, tenantRows] = await Promise.all([
        sql`SELECT payload, updated_at, updated_by FROM sales_os.spkb_settings WHERE tenant_id = ${user.tenantId} LIMIT 1`,
        sql`SELECT bank_name, account_holder, account_number FROM sales_os.company_bank_accounts WHERE tenant_id = ${user.tenantId} AND is_active = TRUE ORDER BY is_primary DESC, created_at ASC LIMIT 1`,
        sql`SELECT company_name FROM sales_os.tenants WHERE tenant_id = ${user.tenantId} LIMIT 1`,
      ]);
      sendJson(res, 200, {
        ok: true,
        tenantId: user.tenantId,
        companyName: tenantRows[0]?.company_name ? String(tenantRows[0].company_name) : null,
        settings: settingRows[0]?.payload || null,
        primaryBank: bankRows[0] || null,
      });
      return;
    }

    if (pathname === '/api/spkb/settings' && req.method === 'PUT') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin, Direksi, SM, atau IT yang dapat mengubah kop & logo SPKB.' });
        return;
      }
      const body = await readJsonBody(req);
      const settingsPayload = body?.settings && typeof body.settings === 'object' ? body.settings : body;
      await sql`
        INSERT INTO sales_os.spkb_settings (tenant_id, payload, updated_by, updated_at)
        VALUES (${user.tenantId}, ${JSON.stringify(settingsPayload)}::jsonb, ${user.email}, NOW())
        ON CONFLICT (tenant_id) DO UPDATE SET
          payload = EXCLUDED.payload,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: user.tenantId,
        summary: 'Ubah kop & logo SPKB',
        details: {
          entity: 'SPKB_SETTINGS',
          companyName: settingsPayload?.companyName || null,
          projectHeaderName: settingsPayload?.projectHeaderName || null,
        },
      });
      sendJson(res, 200, { ok: true, settings: settingsPayload });
      return;
    }

    if (pathname === '/api/spkb/documents' && req.method === 'GET') {
      if (isExternalPartnerRole(user.role) || user.role === 'CLIPPER') {
        sendJson(res, 403, { ok: false, error: 'SPKB hanya dapat diakses oleh tim internal developer (SE, SM, Admin, Direksi).' });
        return;
      }
      const leadId = String(parsedUrl.searchParams.get('leadId') || '').trim();
      if (leadId) {
        const rows = await sql`
          SELECT id, tenant_id, project_id, lead_id, spkb_number, payload, created_by, updated_by, created_at, updated_at,
                 status, issued_at, issued_by, cancelled_at, cancel_reason, payment_method, tenor_months,
                 sales_in_house_email, submitted_at, submitted_by, approved_at, approved_by, rejected_at, reject_reason,
                 units_snapshot, price_snapshot_idr
          FROM sales_os.spkb_documents
          WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
          LIMIT 1
        `;
        sendJson(res, 200, { ok: true, document: rows[0] || null });
        return;
      }
      const rows = await sql`
        SELECT id, tenant_id, project_id, lead_id, spkb_number, payload, created_by, updated_by, created_at, updated_at,
               status, issued_at, issued_by, cancelled_at, cancel_reason, payment_method, tenor_months,
               sales_in_house_email, submitted_at, submitted_by, approved_at, approved_by, rejected_at, reject_reason,
               units_snapshot, price_snapshot_idr
        FROM sales_os.spkb_documents
        WHERE tenant_id = ${user.tenantId}
        ORDER BY updated_at DESC
        LIMIT 100
      `;
      sendJson(res, 200, { ok: true, documents: rows });
      return;
    }

    if (pathname === '/api/spkb/documents' && req.method === 'POST') {
      if (isExternalPartnerRole(user.role) || user.role === 'CLIPPER') {
        sendJson(res, 403, { ok: false, error: 'Mitra eksternal tidak berhak menerbitkan SPKB resmi.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const projectId = String(body.projectId || user.projectId || 'default').trim();
      const docPayload = body.payload && typeof body.payload === 'object' ? body.payload : null;
      if (!leadId || !docPayload) {
        sendJson(res, 400, { ok: false, error: 'leadId dan payload SPKB wajib diisi.' });
        return;
      }
      const prepared = await prepareSpkbDocument({
        tenantId: user.tenantId,
        projectId,
        unitCodes: collectSpkbUnitCodes(body, docPayload),
        docPayload,
        tenorMonths: body.tenorMonths,
      });
      if (!prepared.ok) {
        sendJson(res, 400, { ok: false, error: prepared.error });
        return;
      }
      const existingRows = await sql`
        SELECT status, spkb_number FROM sales_os.spkb_documents
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
        LIMIT 1
      `;
      if (existingRows[0]?.status === 'ISSUED') {
        sendJson(res, 409, {
          ok: false,
          error: `SPKB ${existingRows[0].spkb_number} sudah diterbitkan dan tidak boleh diubah. Batalkan dulu bila perlu revisi.`,
        });
        return;
      }
      if (existingRows[0]?.status === 'MENUNGGU_PERSETUJUAN') {
        sendJson(res, 409, {
          ok: false,
          error: 'SPKB sedang menunggu persetujuan Sales In-House dan tidak dapat diubah.',
        });
        return;
      }
      const saved = await sql`
        INSERT INTO sales_os.spkb_documents (
          tenant_id, project_id, lead_id, spkb_number, payload, created_by, updated_by,
          status, payment_method, tenor_months, units_snapshot, price_snapshot_idr
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${leadId}, 'DRAFT', ${sql.json(prepared.docPayload)}, ${user.email}, ${user.email},
          'DRAFT', ${prepared.method}, ${prepared.tenorMonths}, ${sql.json(prepared.unitsSnapshot as any)}, ${prepared.priceIdr}
        )
        ON CONFLICT (tenant_id, lead_id) DO UPDATE SET
          project_id = EXCLUDED.project_id,
          spkb_number = 'DRAFT',
          payload = EXCLUDED.payload,
          updated_by = EXCLUDED.updated_by,
          status = 'DRAFT',
          payment_method = EXCLUDED.payment_method,
          tenor_months = EXCLUDED.tenor_months,
          units_snapshot = EXCLUDED.units_snapshot,
          price_snapshot_idr = EXCLUDED.price_snapshot_idr,
          sales_in_house_email = NULL,
          submitted_at = NULL,
          submitted_by = NULL,
          approved_at = NULL,
          approved_by = NULL,
          rejected_at = NULL,
          reject_reason = NULL,
          cancelled_at = NULL,
          cancel_reason = NULL,
          updated_at = NOW()
        RETURNING *
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: leadId,
        summary: 'Simpan draft SPKB',
        details: {
          entity: 'SPKB_DOCUMENT',
          leadId,
          projectId,
          status: 'DRAFT',
          buyerName: docPayload?.buyerName || null,
          priceIdr: prepared.priceIdr,
          paymentMethod: prepared.method,
        },
      });
      sendJson(res, 200, { ok: true, document: saved[0] });
      return;
    }

    // Ajukan SPKB untuk persetujuan Sales In-House (SE pemilik lead). Nomor baru diberikan saat disetujui.
    if (pathname === '/api/spkb/documents/submit' && req.method === 'POST') {
      if (isExternalPartnerRole(user.role) || user.role === 'CLIPPER') {
        sendJson(res, 403, { ok: false, error: 'Mitra eksternal tidak berhak mengajukan SPKB resmi.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const projectId = String(body.projectId || user.projectId || 'default').trim();
      const docPayload = body.payload && typeof body.payload === 'object' ? body.payload : null;
      if (!leadId || !docPayload) {
        sendJson(res, 400, { ok: false, error: 'leadId dan payload SPKB wajib diisi.' });
        return;
      }
      const leadRows = await sql`
        SELECT owner_se_email FROM sales_os.pipeline_leads
        WHERE id = ${leadId} AND tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const salesInHouseEmail = String(leadRows[0]?.owner_se_email || user.email).toLowerCase();
      const prepared = await prepareSpkbDocument({
        tenantId: user.tenantId,
        projectId,
        unitCodes: collectSpkbUnitCodes(body, docPayload),
        docPayload,
        tenorMonths: body.tenorMonths,
      });
      if (!prepared.ok) {
        sendJson(res, 400, { ok: false, error: prepared.error });
        return;
      }
      const existingRows = await sql`
        SELECT * FROM sales_os.spkb_documents
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
        LIMIT 1
      `;
      const existing = existingRows[0];
      if (existing?.status === 'ISSUED') {
        sendJson(res, 200, { ok: true, alreadyIssued: true, document: existing });
        return;
      }
      const pendingPayload = { ...prepared.docPayload, status: 'MENUNGGU_PERSETUJUAN' };
      const saved = await sql`
        INSERT INTO sales_os.spkb_documents (
          tenant_id, project_id, lead_id, spkb_number, payload, created_by, updated_by,
          status, payment_method, tenor_months, units_snapshot, price_snapshot_idr,
          sales_in_house_email, submitted_at, submitted_by
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${leadId}, 'DRAFT', ${sql.json(pendingPayload)}, ${user.email}, ${user.email},
          'MENUNGGU_PERSETUJUAN', ${prepared.method}, ${prepared.tenorMonths}, ${sql.json(prepared.unitsSnapshot as any)}, ${prepared.priceIdr},
          ${salesInHouseEmail}, NOW(), ${user.email}
        )
        ON CONFLICT (tenant_id, lead_id) DO UPDATE SET
          project_id = EXCLUDED.project_id,
          spkb_number = 'DRAFT',
          payload = EXCLUDED.payload,
          updated_by = EXCLUDED.updated_by,
          status = 'MENUNGGU_PERSETUJUAN',
          payment_method = EXCLUDED.payment_method,
          tenor_months = EXCLUDED.tenor_months,
          units_snapshot = EXCLUDED.units_snapshot,
          price_snapshot_idr = EXCLUDED.price_snapshot_idr,
          sales_in_house_email = EXCLUDED.sales_in_house_email,
          submitted_at = NOW(),
          submitted_by = EXCLUDED.submitted_by,
          approved_at = NULL,
          approved_by = NULL,
          rejected_at = NULL,
          reject_reason = NULL,
          cancelled_at = NULL,
          cancel_reason = NULL,
          updated_at = NOW()
        RETURNING *
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: leadId,
        summary: 'Ajukan persetujuan SPKB',
        details: {
          entity: 'SPKB_DOCUMENT',
          leadId,
          projectId,
          status: 'MENUNGGU_PERSETUJUAN',
          approverEmail: salesInHouseEmail,
          buyerName: docPayload?.buyerName || null,
          priceIdr: prepared.priceIdr,
          paymentMethod: prepared.method,
        },
      });
      sendJson(res, 200, { ok: true, document: saved[0], approverEmail: salesInHouseEmail });
      return;
    }

    // Terbitkan SPKB langsung oleh SE/internal (tanpa persetujuan Sales In-House). Nomor final diberikan di sini.
    if (pathname === '/api/spkb/documents/approve' && req.method === 'POST') {
      if (isExternalPartnerRole(user.role) || user.role === 'CLIPPER') {
        sendJson(res, 403, { ok: false, error: 'Mitra eksternal tidak berhak menerbitkan SPKB resmi.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const projectId = String(body.projectId || user.projectId || 'default').trim();
      const docPayload = body.payload && typeof body.payload === 'object' ? body.payload : null;
      if (!leadId || !docPayload) {
        sendJson(res, 400, { ok: false, error: 'leadId dan payload SPKB wajib diisi.' });
        return;
      }
      const existingRows = await sql`
        SELECT * FROM sales_os.spkb_documents
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
        LIMIT 1
      `;
      const existing = existingRows[0];
      if (existing?.status === 'ISSUED') {
        sendJson(res, 200, { ok: true, alreadyIssued: true, document: existing });
        return;
      }
      const prepared = await prepareSpkbDocument({
        tenantId: user.tenantId,
        projectId,
        unitCodes: collectSpkbUnitCodes(body, docPayload),
        docPayload,
        tenorMonths: body.tenorMonths,
      });
      if (!prepared.ok) {
        sendJson(res, 400, { ok: false, error: prepared.error });
        return;
      }
      const settingRows = await sql`
        SELECT payload FROM sales_os.spkb_settings WHERE tenant_id = ${user.tenantId} LIMIT 1
      `;
      const settings = (settingRows[0]?.payload || {}) as Record<string, any>;
      const projectCode =
        spkbAlnum(settings?.projectCode || String(settings?.docPrefix || '').split('/')[1] || 'PRJ') || 'PRJ';
      const issuedAt = new Date();
      const counterRows = await sql`
        INSERT INTO sales_os.spkb_number_counters AS c (tenant_id, last_seq)
        VALUES (${user.tenantId}, 1)
        ON CONFLICT (tenant_id) DO UPDATE SET
          last_seq = c.last_seq + 1,
          updated_at = NOW()
        RETURNING last_seq
      `;
      const seq = Number(counterRows[0]?.last_seq || 1);
      const clusterName = String(prepared.unitsSnapshot[0]?.cluster || docPayload.clusterName || '');
      const unitLabels = prepared.unitsSnapshot.map((u: any) => spkbUnitCode(u.unitCode, u.cluster));
      if (!unitLabels.length && docPayload.blockUnit) {
        unitLabels.push(spkbAlnum(docPayload.blockUnit) || 'UNIT');
      }
      const spkbNumber = buildSpkbNumber({ projectCode, cluster: clusterName, unitCodes: unitLabels, issuedAt, seq });
      const issuedPayload = { ...prepared.docPayload, spkbNumber, issuedAt: issuedAt.toISOString(), status: 'ISSUED' };
      const saved = await sql`
        INSERT INTO sales_os.spkb_documents (
          tenant_id, project_id, lead_id, spkb_number, payload, created_by, updated_by,
          status, issued_seq, issued_at, issued_by, payment_method, tenor_months, units_snapshot, price_snapshot_idr,
          approved_at, approved_by
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${leadId}, ${spkbNumber}, ${sql.json(issuedPayload)}, ${user.email}, ${user.email},
          'ISSUED', ${seq}, ${issuedAt}, ${user.email}, ${prepared.method}, ${prepared.tenorMonths},
          ${sql.json(prepared.unitsSnapshot as any)}, ${prepared.priceIdr},
          ${issuedAt}, ${user.email}
        )
        ON CONFLICT (tenant_id, lead_id) DO UPDATE SET
          project_id = EXCLUDED.project_id,
          spkb_number = EXCLUDED.spkb_number,
          payload = EXCLUDED.payload,
          updated_by = EXCLUDED.updated_by,
          status = 'ISSUED',
          issued_seq = EXCLUDED.issued_seq,
          issued_at = EXCLUDED.issued_at,
          issued_by = EXCLUDED.issued_by,
          payment_method = EXCLUDED.payment_method,
          tenor_months = EXCLUDED.tenor_months,
          units_snapshot = EXCLUDED.units_snapshot,
          price_snapshot_idr = EXCLUDED.price_snapshot_idr,
          approved_at = EXCLUDED.approved_at,
          approved_by = EXCLUDED.approved_by,
          rejected_at = NULL,
          reject_reason = NULL,
          updated_at = NOW()
        RETURNING *
      `;
      const vaultUnitLabel =
        prepared.unitsSnapshot
          .map((u: any) => String(u.unitCode || '').trim())
          .filter(Boolean)
          .join(', ') || String(docPayload.blockUnit || '');
      const vaultLeadName = String(docPayload.buyerName || '').trim() || 'Konsumen';
      const vaultFileName = `SPKB ${spkbNumber}`;
      const existingVaultRows = await sql`
        SELECT id, file_data_url, review_notes FROM sales_os.vault_documents
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}::uuid AND doc_type = 'SPKB'
        LIMIT 1
      `;
      const existingVault = existingVaultRows[0];
      const existingVaultIsAuto =
        !existingVault || (!existingVault.file_data_url && existingVault.review_notes !== 'Diunggah manual');
      if (existingVault && existingVaultIsAuto) {
        await sql`
          UPDATE sales_os.vault_documents
          SET file_name = ${vaultFileName}, status = 'TERVERIFIKASI', reviewed_by = ${user.email},
              review_notes = 'Dibuat otomatis dari SPKB terbit', project_id = ${projectId},
              lead_name = ${vaultLeadName}, unit_interest = ${vaultUnitLabel}, owner_se_email = ${user.email},
              payment_method = ${prepared.method}, updated_at = NOW()
          WHERE id = ${existingVault.id}::uuid
        `;
      } else if (!existingVault) {
        await sql`
          INSERT INTO sales_os.vault_documents (
            tenant_id, project_id, lead_id, owner_se_email, lead_name, unit_interest,
            doc_type, file_name, file_size, status, reviewed_by, review_notes,
            consumer_ref, payment_method, expires_at
          ) VALUES (
            ${user.tenantId}, ${projectId}, ${leadId}::uuid, ${user.email}, ${vaultLeadName}, ${vaultUnitLabel},
            'SPKB', ${vaultFileName}, '-', 'TERVERIFIKASI', ${user.email}, 'Dibuat otomatis dari SPKB terbit',
            ${`LEAD:${leadId}`}, ${prepared.method}, (CURRENT_DATE + INTERVAL '10 years')::date
          )
        `;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'SYSTEM',
        targetId: spkbNumber,
        summary: `Terbitkan SPKB ${spkbNumber}`,
        details: {
          entity: 'SPKB_DOCUMENT',
          leadId,
          projectId,
          spkbNumber,
          seq,
          paymentMethod: prepared.method,
          tenorMonths: prepared.tenorMonths,
          priceIdr: prepared.priceIdr,
          units: prepared.unitsSnapshot.map((u: any) => u.unitCode),
        },
      });
      // Kejadian generik Fase 1: booking_document_issued -> snapshot booking & jadwal pembayaran
      const lifecycleResult = await triggerBookingDocumentIssued({
        tenantId: user.tenantId,
        projectId,
        leadId,
        documentId: String(saved[0].id),
        documentNumber: spkbNumber,
        templateCode: 'BOOKING_DOC',
        unitCode: vaultUnitLabel,
        paymentMethod: prepared.method,
        tenorMonths: prepared.tenorMonths,
        priceSnapshotIdr: prepared.priceIdr,
        buyerName: vaultLeadName,
        buyerPhoneRaw: String(docPayload.buyerPhone || ''),
        buyerNik: String(docPayload.buyerNik || ''),
        buyerAddress: String(docPayload.buyerAddress || ''),
        unitsSnapshot: prepared.unitsSnapshot,
        issuedAt,
        issuedBy: user.email,
      });
      sendJson(res, 200, { ok: true, document: saved[0], lifecycle: lifecycleResult });
      return;
    }

    // Tolak pengajuan SPKB (Sales In-House pemilik lead): kembali ke Draft.
    if (pathname === '/api/spkb/documents/reject' && req.method === 'POST') {
      if (isExternalPartnerRole(user.role) || user.role === 'CLIPPER') {
        sendJson(res, 403, { ok: false, error: 'Mitra eksternal tidak berhak menolak SPKB.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const reason = String(body.reason || '').trim();
      if (!leadId || !reason) {
        sendJson(res, 400, { ok: false, error: 'leadId dan alasan penolakan wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT * FROM sales_os.spkb_documents
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
        LIMIT 1
      `;
      const doc = rows[0];
      if (!doc) {
        sendJson(res, 404, { ok: false, error: 'SPKB untuk lead ini tidak ditemukan.' });
        return;
      }
      const approverEmail = String(doc.sales_in_house_email || '').toLowerCase();
      const emailLower = String(user.email || '').toLowerCase();
      const approverOverrideRoles = ['IT', 'SUPERADMIN', 'SUPERADMIN_IT'];
      if (emailLower !== approverEmail && !approverOverrideRoles.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Sales In-House pemilik lead yang dapat menolak SPKB ini.' });
        return;
      }
      if (doc.status !== 'MENUNGGU_PERSETUJUAN') {
        sendJson(res, 409, { ok: false, error: 'SPKB ini tidak sedang menunggu persetujuan.' });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.spkb_documents
        SET status = 'DRAFT', rejected_at = NOW(), reject_reason = ${reason}, updated_by = ${user.email}, updated_at = NOW()
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
        RETURNING *
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: leadId,
        summary: 'Tolak pengajuan SPKB',
        details: { entity: 'SPKB_DOCUMENT', leadId, reason },
      });
      sendJson(res, 200, { ok: true, document: updated[0] });
      return;
    }

    // Lampiran pembayaran SPKB: status per tahap (manual + saran otomatis dari invoice PAID).
    if (pathname === '/api/spkb/documents/payments' && req.method === 'GET') {
      if (isExternalPartnerRole(user.role) || user.role === 'CLIPPER') {
        sendJson(res, 403, { ok: false, error: 'SPKB hanya untuk tim internal developer.' });
        return;
      }
      const leadId = String(parsedUrl.searchParams.get('leadId') || '').trim();
      if (!leadId) {
        sendJson(res, 400, { ok: false, error: 'leadId wajib diisi.' });
        return;
      }
      const docRows = await sql`
        SELECT spkb_number, status, payment_method, tenor_months, payload
        FROM sales_os.spkb_documents
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
        LIMIT 1
      `;
      const doc = docRows[0];
      if (!doc) {
        sendJson(res, 404, { ok: false, error: 'SPKB untuk lead ini tidak ditemukan.' });
        return;
      }
      const payload = (doc.payload || {}) as Record<string, any>;
      const method = String(doc.payment_method || payload.paymentMethod || '');
      const baseRows: Array<{ stageKey: string; label: string; dueDateLabel: string; amountIdr: number }> = [];
      if (method === 'CASH_TEMPO') {
        const installments = Array.isArray(payload.installments) ? payload.installments : [];
        for (const row of installments) {
          const seq = Number(row?.seq || 0);
          baseRows.push({
            stageKey: `ANG-${seq}`,
            label: `Angsuran ke-${seq}`,
            dueDateLabel: String(row?.dueDateLabel || '-'),
            amountIdr: Number(row?.amountIdr || 0),
          });
        }
      } else if (method === 'CASH_KERAS') {
        baseRows.push({
          stageKey: 'BOOKING',
          label: 'Tanda Jadi (Booking Fee)',
          dueDateLabel: 'Saat pemesanan',
          amountIdr: Number(payload.bookingFeeIdr || 0),
        });
        baseRows.push({
          stageKey: 'DP',
          label: 'Down Payment (DP)',
          dueDateLabel: 'Saat pembayaran DP',
          amountIdr: Number(payload.dpAmountIdr || 0),
        });
        baseRows.push({
          stageKey: 'PELUNASAN',
          label: 'Pelunasan Cash Keras',
          dueDateLabel: String(payload.cashKerasDueDate || 'Maksimal 1 bulan kalender setelah DP'),
          amountIdr: Number(payload.remainingAmountIdr || 0),
        });
      }
      const invoiceRows = await sql`
        SELECT COALESCE(SUM(amount_idr), 0)::bigint AS paid_total
        FROM sales_os.payment_invoices
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}::uuid AND status = 'PAID'
      `.catch(() => [{ paid_total: 0 }]);
      const autoPaidTotal = Number(invoiceRows[0]?.paid_total || 0);
      const markRows = await sql`
        SELECT stage_key, paid, paid_at::text AS paid_at, amount_idr, note
        FROM sales_os.spkb_payment_marks
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}
      `.catch(() => []);
      const marks = new Map<string, any>();
      for (const m of markRows as any[]) marks.set(String(m.stage_key), m);
      let cumulative = 0;
      const rows = baseRows.map((row) => {
        cumulative += row.amountIdr;
        const mark = marks.get(row.stageKey);
        if (mark) {
          return {
            ...row,
            paid: mark.paid === true,
            paidAt: mark.paid_at ? String(mark.paid_at) : null,
            amountIdr: mark.amount_idr != null ? Number(mark.amount_idr) : row.amountIdr,
            note: String(mark.note || ''),
            source: 'MANUAL' as const,
          };
        }
        const autoPaid = autoPaidTotal > 0 && autoPaidTotal >= cumulative;
        return {
          ...row,
          paid: autoPaid,
          paidAt: null as string | null,
          note: '',
          source: autoPaid ? ('AUTO' as const) : ('NONE' as const),
        };
      });
      sendJson(res, 200, {
        ok: true,
        spkbNumber: doc.spkb_number || null,
        status: doc.status,
        paymentMethod: method,
        autoPaidTotal,
        rows,
      });
      return;
    }

    if (pathname === '/api/spkb/documents/payments' && req.method === 'POST') {
      if (!['ADMIN', 'KEUANGAN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/Keuangan/Direksi yang dapat memverifikasi status pembayaran SPKB.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const marks = Array.isArray(body.marks) ? body.marks : [];
      if (!leadId || !marks.length) {
        sendJson(res, 400, { ok: false, error: 'leadId dan marks wajib diisi.' });
        return;
      }
      for (const m of marks) {
        const stageKey = String(m?.stageKey || '').trim();
        if (!stageKey) continue;
        const paidAtRaw = String(m?.paidAt || '').trim();
        const paidAt = paidAtRaw ? paidAtRaw.slice(0, 10) : null;
        await sql`
          INSERT INTO sales_os.spkb_payment_marks (
            tenant_id, lead_id, stage_key, paid, paid_at, amount_idr, note, updated_by, updated_at
          ) VALUES (
            ${user.tenantId}, ${leadId}, ${stageKey}, ${m?.paid === true}, ${paidAt}, ${m?.amountIdr != null ? Number(m.amountIdr) : null}, ${String(m?.note || '')}, ${user.email}, NOW()
          )
          ON CONFLICT (tenant_id, lead_id, stage_key) DO UPDATE SET
            paid = EXCLUDED.paid,
            paid_at = EXCLUDED.paid_at,
            amount_idr = EXCLUDED.amount_idr,
            note = EXCLUDED.note,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        `;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: leadId,
        summary: 'Perbarui status pembayaran lampiran SPKB',
        details: { entity: 'SPKB_PAYMENT_MARKS', leadId, count: marks.length },
      });
      sendJson(res, 200, { ok: true });
      return;
    }

    // Batalkan SPKB terbit. Nomor yang dibatalkan tidak dipakai ulang.
    if (pathname === '/api/spkb/documents/cancel' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin, SM, Direksi, atau IT yang dapat membatalkan SPKB.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const reason = String(body.reason || '').trim();
      if (!leadId || !reason) {
        sendJson(res, 400, { ok: false, error: 'leadId dan alasan pembatalan wajib diisi.' });
        return;
      }
      const rows = await sql`
        UPDATE sales_os.spkb_documents
        SET status = 'CANCELLED', cancelled_at = NOW(), cancel_reason = ${reason}, updated_by = ${user.email}, updated_at = NOW()
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId} AND status = 'ISSUED'
        RETURNING *
      `;
      if (!rows[0]) {
        sendJson(res, 404, { ok: false, error: 'SPKB terbit untuk lead ini tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: String(rows[0].spkb_number || ''),
        summary: `Batalkan SPKB ${String(rows[0].spkb_number || '')}`,
        details: { entity: 'SPKB_DOCUMENT', leadId, reason },
      });
      await cancelBookingByDocument(user.tenantId, leadId, reason);
      sendJson(res, 200, { ok: true, document: rows[0] });
      return;
    }

    // ========================================================================
    // FASE 1: KONFIGURASI MILESTONE, ATURAN JADWAL, BOOKING & VALIDASI BAYAR
    // ========================================================================
    if (pathname === '/api/booking-lifecycle/config' && req.method === 'GET') {
      await ensureDefaultTenantBookingConfig(user.tenantId);
      const [milestones, templates, paymentRules] = await Promise.all([
        sql`
          SELECT tenant_stage, stage_label, canonical_milestone, display_order
          FROM sales_os.tenant_milestone_map
          WHERE tenant_id = ${user.tenantId}
          ORDER BY display_order ASC, tenant_stage ASC
        `,
        sql`
          SELECT id, template_code, template_name, trigger_event, header_config, fields_config, is_active
          FROM sales_os.tenant_document_templates
          WHERE tenant_id = ${user.tenantId}
          ORDER BY created_at ASC
        `,
        sql`
          SELECT id, payment_method, rule_name, schedule_items, reminder_days_before, is_active
          FROM sales_os.tenant_payment_rules
          WHERE tenant_id = ${user.tenantId}
          ORDER BY payment_method ASC
        `,
      ]);
      sendJson(res, 200, { ok: true, milestones, templates, paymentRules });
      return;
    }

    if (pathname === '/api/booking-lifecycle/config' && req.method === 'PUT') {
      if (!['ADMIN', 'KEUANGAN', 'SM', 'DIREKSI', 'IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Tidak memiliki izin mengubah konfigurasi booking.' });
        return;
      }
      await ensureDefaultTenantBookingConfig(user.tenantId);
      const body = await readJsonBody(req);
      if (Array.isArray(body.milestones)) {
        for (const m of body.milestones) {
          const tenantStage = String(m.tenant_stage || m.tenantStage || '').trim();
          const canonical = String(m.canonical_milestone || m.canonicalMilestone || '').trim();
          const stageLabel = String(m.stage_label || m.stageLabel || tenantStage).trim();
          const displayOrder = Number(m.display_order ?? m.displayOrder ?? 0);
          if (!tenantStage || !['pra_booking', 'booking', 'proses_dp_kpr', 'akad_lunas', 'batal'].includes(canonical)) {
            continue;
          }
          await sql`
            INSERT INTO sales_os.tenant_milestone_map (
              tenant_id, tenant_stage, stage_label, canonical_milestone, display_order, updated_by, updated_at
            ) VALUES (
              ${user.tenantId}, ${tenantStage}, ${stageLabel}, ${canonical}, ${displayOrder}, ${user.email}, NOW()
            )
            ON CONFLICT (tenant_id, tenant_stage) DO UPDATE SET
              stage_label = EXCLUDED.stage_label,
              canonical_milestone = EXCLUDED.canonical_milestone,
              display_order = EXCLUDED.display_order,
              updated_by = EXCLUDED.updated_by,
              updated_at = NOW()
          `;
        }
      }
      if (Array.isArray(body.paymentRules)) {
        for (const r of body.paymentRules) {
          const method = String(r.payment_method || r.paymentMethod || '').trim().toUpperCase();
          const ruleName = String(r.rule_name || r.ruleName || method).trim();
          const scheduleItems = Array.isArray(r.schedule_items || r.scheduleItems)
            ? (r.schedule_items || r.scheduleItems)
            : [];
          if (!method) continue;
          await sql`
            INSERT INTO sales_os.tenant_payment_rules (
              tenant_id, payment_method, rule_name, schedule_items, updated_by, updated_at
            ) VALUES (
              ${user.tenantId}, ${method}, ${ruleName}, ${sql.json(scheduleItems)}, ${user.email}, NOW()
            )
            ON CONFLICT (tenant_id, payment_method) DO UPDATE SET
              rule_name = EXCLUDED.rule_name,
              schedule_items = EXCLUDED.schedule_items,
              updated_by = EXCLUDED.updated_by,
              updated_at = NOW()
          `;
        }
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/bookings' && req.method === 'GET') {
      await ensureBookingLifecycleTables();
      const projectIdFilter = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const bookingRows = projectIdFilter
        ? await sql`
            SELECT b.*, pl.stage AS current_pipeline_stage
            FROM sales_os.bookings b
            LEFT JOIN sales_os.pipeline_leads pl
              ON pl.tenant_id = b.tenant_id AND pl.id::text = b.lead_id
            WHERE b.tenant_id = ${user.tenantId} AND b.project_id = ${projectIdFilter}
            ORDER BY b.issued_at DESC
          `
        : await sql`
            SELECT b.*, pl.stage AS current_pipeline_stage
            FROM sales_os.bookings b
            LEFT JOIN sales_os.pipeline_leads pl
              ON pl.tenant_id = b.tenant_id AND pl.id::text = b.lead_id
            WHERE b.tenant_id = ${user.tenantId}
            ORDER BY b.issued_at DESC
          `;
      const bookingIds = bookingRows.map((b) => String(b.id));
      const scheduleRows = bookingIds.length
        ? await sql`
            SELECT * FROM sales_os.payment_schedules
            WHERE tenant_id = ${user.tenantId} AND booking_id = ANY(${bookingIds}::uuid[])
            ORDER BY sequence_no ASC, due_date ASC
          `
        : [];
      const schedulesByBooking = new Map<string, any[]>();
      for (const s of scheduleRows) {
        const bid = String(s.booking_id);
        const list = schedulesByBooking.get(bid) || [];
        list.push(s);
        schedulesByBooking.set(bid, list);
      }
      const items = bookingRows.map((b) => ({
        ...b,
        schedules: schedulesByBooking.get(String(b.id)) || [],
      }));
      sendJson(res, 200, { ok: true, bookings: items });
      return;
    }

    if (pathname === '/api/bookings/payments/verify' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const scheduleId = String(body.scheduleId || '').trim();
      const decision = String(body.decision || '').trim().toUpperCase();
      if (!scheduleId || !['TERVERIFIKASI', 'PERLU_DICEK_ULANG'].includes(decision)) {
        sendJson(res, 400, { ok: false, error: 'scheduleId dan decision (TERVERIFIKASI / PERLU_DICEK_ULANG) wajib diisi.' });
        return;
      }
      const result = await verifyPaymentScheduleItem({
        tenantId: user.tenantId,
        scheduleId,
        decision: decision as 'TERVERIFIKASI' | 'PERLU_DICEK_ULANG',
        paidAmountIdr: body.paidAmountIdr != null ? Number(body.paidAmountIdr) : undefined,
        rejectReason: body.rejectReason ? String(body.rejectReason) : undefined,
        note: body.note ? String(body.note) : undefined,
        actorEmail: user.email,
        actorRole: user.role,
      });
      if (!result.ok) {
        sendJson(res, result.error?.includes('Hanya peran') ? 403 : 400, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, schedule: result.schedule });
      return;
    }

    if (pathname === '/api/platform/feature-flags' && req.method === 'GET') {
      await ensureBookingLifecycleTables();
      const flags = await sql`
        SELECT feature_key, is_enabled, description, updated_by, updated_at
        FROM sales_os.platform_feature_flags
        ORDER BY feature_key ASC
      `;
      sendJson(res, 200, { ok: true, flags });
      return;
    }

    if (pathname === '/api/platform/feature-flags' && req.method === 'PUT') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Superadmin TI / Superadmin yang dapat mengubah toggle fitur platform.' });
        return;
      }
      await ensureBookingLifecycleTables();
      const body = await readJsonBody(req);
      const featureKey = String(body.featureKey || '').trim();
      if (!featureKey) {
        sendJson(res, 400, { ok: false, error: 'featureKey wajib diisi.' });
        return;
      }
      const isEnabled = Boolean(body.isEnabled);
      const rows = await sql`
        UPDATE sales_os.platform_feature_flags
        SET is_enabled = ${isEnabled}, updated_by = ${user.email}, updated_at = NOW()
        WHERE feature_key = ${featureKey}
        RETURNING *
      `;
      if (!rows[0]) {
        sendJson(res, 404, { ok: false, error: 'Feature flag tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, { ok: true, flag: rows[0] });
      return;
    }

    // ========================================================================
    // FASE 4: DIREKTORI BANK GLOBAL, MULTI-BANK KPR, & DASHBOARD BANK
    // ========================================================================
    if (pathname === '/api/banks/directory' && req.method === 'GET') {
      const banks = await listPublicBankDirectory({
        tenantId: user.tenantId,
        bankType: parsedUrl.searchParams.get('bankType') || undefined,
        area: parsedUrl.searchParams.get('area') || undefined,
      });
      const enabled = await isBankDashboardEnabled();
      sendJson(res, 200, { ok: true, enabled, banks });
      return;
    }

    if (pathname === '/api/banks/favorite' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const bankId = String(body.bankId || '').trim();
      if (!bankId) {
        sendJson(res, 400, { ok: false, error: 'bankId wajib diisi.' });
        return;
      }
      await setTenantBankFavorite(user.tenantId, bankId, Boolean(body.isFavorite));
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/kpr/multi-bank' && req.method === 'GET') {
      const projectIdFilter = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const apps = projectIdFilter
        ? await sql`
            SELECT ka.*, bk.name AS bank_name, bk.bank_type
            FROM sales_os.kpr_applications ka
            JOIN sales_os.banks bk ON bk.id = ka.bank_id
            WHERE ka.tenant_id = ${user.tenantId} AND ka.project_id = ${projectIdFilter}
            ORDER BY ka.submitted_at DESC
          `
        : await sql`
            SELECT ka.*, bk.name AS bank_name, bk.bank_type
            FROM sales_os.kpr_applications ka
            JOIN sales_os.banks bk ON bk.id = ka.bank_id
            WHERE ka.tenant_id = ${user.tenantId}
            ORDER BY ka.submitted_at DESC
          `;
      sendJson(res, 200, { ok: true, applications: apps });
      return;
    }

    if (pathname === '/api/kpr/multi-bank/submit' && req.method === 'POST') {
      if (!['ADMIN', 'SM', 'DIREKSI', 'SE'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Peran Anda tidak diizinkan mengajukan KPR ke bank.' });
        return;
      }
      const body = await readJsonBody(req);
      const bookingId = String(body.bookingId || '').trim();
      const bankId = String(body.bankId || '').trim();
      if (!bookingId || !bankId) {
        sendJson(res, 400, { ok: false, error: 'bookingId dan bankId wajib diisi.' });
        return;
      }
      const resSubmit = await submitMultiBankKprApplication({
        tenantId: user.tenantId,
        projectId: String(body.projectId || ''),
        bookingId,
        bankId,
        plafondIdr: body.plafondIdr != null ? Number(body.plafondIdr) : undefined,
        actorEmail: user.email,
        actorRole: user.role,
      });
      if (!resSubmit.ok) {
        sendJson(res, 400, { ok: false, error: resSubmit.error });
        return;
      }
      sendJson(res, 200, { ok: true, application: resSubmit.application, sharedCount: resSubmit.sharedCount });
      return;
    }

    if (pathname === '/api/platform/banks' && req.method === 'GET') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Akses khusus Admin Platform.' });
        return;
      }
      const banks = await sql`
        SELECT id, bank_code, name, bank_type, service_areas, kpr_products, verification_status,
               is_accepting_submissions, official_contact, license_number, verified_by, verified_at, created_at
        FROM sales_os.banks
        ORDER BY created_at DESC
      `;
      sendJson(res, 200, { ok: true, banks });
      return;
    }

    if (pathname === '/api/platform/banks/verify' && req.method === 'POST') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin Platform yang dapat memverifikasi bank.' });
        return;
      }
      const body = await readJsonBody(req);
      const bankId = String(body.bankId || '').trim();
      const status = String(body.status || '').toUpperCase();
      if (!bankId || !['VERIFIED', 'SUSPENDED'].includes(status)) {
        sendJson(res, 400, { ok: false, error: 'bankId dan status (VERIFIED / SUSPENDED) wajib diisi.' });
        return;
      }
      const resVer = await verifyBankByPlatformAdmin({
        bankId,
        status: status as 'VERIFIED' | 'SUSPENDED',
        actorEmail: user.email,
      });
      if (!resVer.ok) {
        sendJson(res, 404, { ok: false, error: 'Bank tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, { ok: true, bank: resVer.bank });
      return;
    }

    if (pathname === '/api/bank-portal/applications' && req.method === 'GET') {
      const enabled = await isBankDashboardEnabled();
      if (!enabled) {
        sendJson(res, 403, { ok: false, error: 'Dashboard Bank sedang dinonaktifkan oleh Superadmin TI.' });
        return;
      }
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor) {
        sendJson(res, 403, { ok: false, error: 'Akun ini tidak terdaftar sebagai staf/admin Bank/BPR.' });
        return;
      }
      const applications = await listBankIncomingApplications(bankActor.bankId);
      sendJson(res, 200, { ok: true, bank: bankActor, applications });
      return;
    }

    if (pathname === '/api/bank-portal/document' && req.method === 'GET') {
      if (!(await isBankDashboardEnabled())) {
        sendJson(res, 403, { ok: false, error: 'Dashboard Bank sedang dinonaktifkan oleh Superadmin TI.' });
        return;
      }
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor) {
        sendJson(res, 403, { ok: false, error: 'Akses ditolak.' });
        return;
      }
      const token = String(parsedUrl.searchParams.get('token') || '').trim();
      if (!token) {
        sendJson(res, 400, { ok: false, error: 'Token dokumen wajib diisi.' });
        return;
      }
      const clientIp = String(req.socket?.remoteAddress || 'unknown');
      const docRes = await viewBankSignedDocument({
        signedToken: token,
        bankId: bankActor.bankId,
        bankName: bankActor.bankName,
        actorEmail: user.email,
        actorRole: bankActor.role,
        ipAddress: clientIp,
      });
      if (!docRes.ok) {
        sendJson(res, 403, { ok: false, error: docRes.error });
        return;
      }
      sendJson(res, 200, { ok: true, document: docRes.document });
      return;
    }

    if (pathname === '/api/bank-portal/review-document' && req.method === 'POST') {
      if (!(await isBankDashboardEnabled())) {
        sendJson(res, 403, { ok: false, error: 'Dashboard Bank sedang dinonaktifkan oleh Superadmin TI.' });
        return;
      }
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor) {
        sendJson(res, 403, { ok: false, error: 'Akses ditolak.' });
        return;
      }
      const body = await readJsonBody(req);
      const shareId = String(body.shareId || '').trim();
      const decision = String(body.decision || '').toUpperCase();
      if (!shareId || !['DITERIMA', 'DITOLAK', 'MINTA_REVISI'].includes(decision)) {
        sendJson(res, 400, { ok: false, error: 'shareId dan decision (DITERIMA / DITOLAK / MINTA_REVISI) wajib valid.' });
        return;
      }
      const revRes = await reviewBankDocumentShare({
        bankId: bankActor.bankId,
        shareId,
        decision: decision as 'DITERIMA' | 'DITOLAK' | 'MINTA_REVISI',
        notes: String(body.notes || ''),
        actorEmail: user.email,
        actorRole: bankActor.role,
      });
      if (!revRes.ok) {
        sendJson(res, 400, { ok: false, error: revRes.error });
        return;
      }
      sendJson(res, 200, { ok: true, review: revRes.review });
      return;
    }

    // FASE 5: TAHAP KPR BANK, PENGATURAN BANK, STAF (MAKS 3), & ADMIN PLATFORM
    if (pathname === '/api/bank-portal/applications/stage' && req.method === 'POST') {
      if (!(await isBankDashboardEnabled())) {
        sendJson(res, 403, { ok: false, error: 'Dashboard Bank sedang dinonaktifkan oleh Superadmin TI.' });
        return;
      }
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor) {
        sendJson(res, 403, { ok: false, error: 'Hanya akun Bank/BPR yang boleh memperbarui tahap KPR.' });
        return;
      }
      const body = await readJsonBody(req);
      const resStage = await updateBankApplicationStage({
        bankId: bankActor.bankId,
        applicationId: String(body.applicationId || '').trim(),
        bankStage: String(body.bankStage || ''),
        status: body.status ? (String(body.status).toUpperCase() as any) : undefined,
        rejectionReason: body.rejectionReason ? String(body.rejectionReason) : undefined,
        actorEmail: user.email,
        actorRole: bankActor.role,
      });
      if (!resStage.ok) {
        sendJson(res, 400, { ok: false, error: resStage.error });
        return;
      }
      sendJson(res, 200, { ok: true, application: resStage.application });
      return;
    }

    if (pathname === '/api/bank-portal/settings' && req.method === 'GET') {
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor) {
        sendJson(res, 403, { ok: false, error: 'Akses khusus akun Bank/BPR.' });
        return;
      }
      const data = await getBankSettingsAndSummary(bankActor.bankId);
      sendJson(res, 200, { ok: true, ...data });
      return;
    }

    if (pathname === '/api/bank-portal/settings' && req.method === 'PUT') {
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor || bankActor.role !== 'BANK_ADMIN') {
        sendJson(res, 403, { ok: false, error: 'Hanya BANK_ADMIN yang dapat mengubah pengaturan bank.' });
        return;
      }
      const body = await readJsonBody(req);
      const resSet = await updateBankSettings({
        bankId: bankActor.bankId,
        isAcceptingSubmissions: body.isAcceptingSubmissions,
        serviceAreas: Array.isArray(body.serviceAreas) ? body.serviceAreas.map(String) : undefined,
        requiredDocTypes: Array.isArray(body.requiredDocTypes) ? body.requiredDocTypes.map(String) : undefined,
        bankStages: Array.isArray(body.bankStages) ? body.bankStages.map(String) : undefined,
      });
      sendJson(res, resSet.ok ? 200 : 404, resSet);
      return;
    }

    if (pathname === '/api/bank-portal/staff' && req.method === 'GET') {
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor || bankActor.role !== 'BANK_ADMIN') {
        sendJson(res, 403, { ok: false, error: 'Hanya BANK_ADMIN yang dapat mengelola staf bank.' });
        return;
      }
      const staff = await listBankStaff(bankActor.bankId);
      sendJson(res, 200, { ok: true, staff });
      return;
    }

    if (pathname === '/api/bank-portal/staff' && req.method === 'POST') {
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor || bankActor.role !== 'BANK_ADMIN') {
        sendJson(res, 403, { ok: false, error: 'Hanya BANK_ADMIN yang dapat menambah staf bank.' });
        return;
      }
      const body = await readJsonBody(req);
      const resAdd = await addBankStaff({
        bankId: bankActor.bankId,
        name: String(body.name || ''),
        email: String(body.email || ''),
        password: String(body.password || ''),
      });
      if (!resAdd.ok) {
        sendJson(res, 400, { ok: false, error: resAdd.error });
        return;
      }
      sendJson(res, 200, { ok: true, staff: resAdd.staff });
      return;
    }

    if (pathname === '/api/bank-portal/blocks' && req.method === 'POST') {
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor || bankActor.role !== 'BANK_ADMIN') {
        sendJson(res, 403, { ok: false, error: 'Hanya BANK_ADMIN yang dapat memblokir tenant.' });
        return;
      }
      const body = await readJsonBody(req);
      const resBlk = await blockTenantByBank({
        bankId: bankActor.bankId,
        tenantId: String(body.tenantId || ''),
        reason: String(body.reason || ''),
        actorEmail: user.email,
      });
      if (!resBlk.ok) {
        sendJson(res, 400, { ok: false, error: resBlk.error });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/bank-portal/blocks' && req.method === 'DELETE') {
      const bankActor = await getBankActorContext(user.email);
      if (!bankActor || bankActor.role !== 'BANK_ADMIN') {
        sendJson(res, 403, { ok: false, error: 'Hanya BANK_ADMIN yang dapat membuka blokir tenant.' });
        return;
      }
      const tenantIdToUnblock = String(parsedUrl.searchParams.get('tenantId') || '').trim();
      await unblockTenantByBank(bankActor.bankId, tenantIdToUnblock, user.email);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/platform/kpr-overview' && req.method === 'GET') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Akses khusus Admin Platform.' });
        return;
      }
      const overview = await getPlatformKprOverview();
      sendJson(res, 200, { ok: true, ...overview });
      return;
    }

    if (pathname === '/api/platform/kpr-overwrite' && req.method === 'POST') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Superadmin TI yang dapat melakukan overwrite sementara.' });
        return;
      }
      const body = await readJsonBody(req);
      const resOw = await overwriteKprApplicationByPlatformAdmin({
        applicationId: String(body.applicationId || '').trim(),
        bankStage: String(body.bankStage || 'Tahap KPR'),
        status: String(body.status || 'DALAM_REVIEW_BANK'),
        note: String(body.note || ''),
        actorEmail: user.email,
        actorRole: user.role,
      });
      if (!resOw.ok) {
        sendJson(res, 400, { ok: false, error: resOw.error });
        return;
      }
      sendJson(res, 200, { ok: true, application: resOw.application });
      return;
    }

    // PAYMENT GATEWAY (MIDTRANS SANDBOX / DUMMY FALLBACK — INT-I12, F65, F67, F77)
    // Kolom daftar invoice tanpa base64 bukti transfer agar respons tetap ringan.
    const PAYMENT_INVOICE_LIST_COLUMNS = sql`
      id, tenant_id, project_id, invoice_no, provider, invoice_type, reference_code, description,
      subtotal_idr, tax_ppn_idr, amount_idr, buyer_npwp, due_at, aic_amount, unit_code,
      customer_name, customer_phone, status, checkout_url, paid_at, created_by, created_at, updated_at,
      lead_id, payment_method, bank_account_id, bank_snapshot, payment_proof_mime,
      payment_proof_uploaded_at, payment_proof_uploaded_by, confirmed_at, confirmed_by, reject_reason,
      (payment_proof_data_url IS NOT NULL) AS has_payment_proof
    `;

    if (pathname === '/api/payments/config' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, ...getMidtransPublicConfig() });
      return;
    }

    if (pathname === '/api/payments/invoices' && req.method === 'GET') {
      const invoiceType = String(parsedUrl.searchParams.get('type') || '').trim().toUpperCase();
      const rows = invoiceType
        ? await sql`
            SELECT ${PAYMENT_INVOICE_LIST_COLUMNS} FROM sales_os.payment_invoices
            WHERE tenant_id = ${user.tenantId} AND invoice_type = ${invoiceType}
            ORDER BY created_at DESC
            LIMIT 50
          `
        : await sql`
            SELECT ${PAYMENT_INVOICE_LIST_COLUMNS} FROM sales_os.payment_invoices
            WHERE tenant_id = ${user.tenantId}
            ORDER BY created_at DESC
            LIMIT 50
          `;
      sendJson(res, 200, { ok: true, invoices: rows, ...getMidtransPublicConfig() });
      return;
    }

    if (pathname === '/api/payments/invoices' && req.method === 'POST') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN', 'DIREKSI', 'SM', 'ADMIN', 'SE'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak diizinkan membuat invoice pembayaran.' });
        return;
      }
      const body = await readJsonBody(req);
      const invoiceType = (String(body.invoiceType || 'AIC_TOPUP').toUpperCase() === 'BOOKING_FEE'
        ? 'BOOKING_FEE'
        : 'AIC_TOPUP') as PaymentInvoiceType;
      if (invoiceType === 'AIC_TOPUP' && !['SUPERADMIN_IT', 'SUPERADMIN', 'DIREKSI', 'ADMIN', 'IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/IT/Direksi yang dapat membuat invoice Top-up AIC.' });
        return;
      }
      const amountIdr = Number(body.amountIdr || 0);
      if (!Number.isFinite(amountIdr) || amountIdr < 1000) {
        sendJson(res, 400, { ok: false, error: 'Nominal invoice minimal Rp 1.000.' });
        return;
      }
      if (invoiceType === 'AIC_TOPUP' && amountIdr < 25_000) {
        sendJson(res, 400, { ok: false, error: 'Nominal Top-up AIC minimal Rp 25.000 (100 AIC).' });
        return;
      }

      // Invoice unit (BOOKING_FEE) TIDAK lewat Midtrans: transfer ke rekening resmi proyek,
      // lalu bukti transfer dikonfirmasi manual oleh SM/Admin.
      if (invoiceType === 'BOOKING_FEE') {
        const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
        const leadIdRaw = String(body.leadId || '').trim();
        let leadId: string | null = null;
        if (leadIdRaw) {
          const leadRows = await sql`
            SELECT id FROM sales_os.pipeline_leads
            WHERE id = ${leadIdRaw}::uuid AND tenant_id = ${user.tenantId}
            LIMIT 1
          `;
          if (!leadRows[0]) {
            sendJson(res, 400, { ok: false, error: 'Lead tidak ditemukan atau bukan milik tenant Anda.' });
            return;
          }
          leadId = leadIdRaw;
        }
        const bankRows = await sql`
          SELECT id, bank_name, account_number, account_holder, branch
          FROM sales_os.company_bank_accounts
          WHERE tenant_id = ${user.tenantId} AND is_active = true
          ORDER BY (project_id IN (${projectId}, 'all')) DESC, is_primary DESC, created_at ASC
          LIMIT 1
        `;
        if (!bankRows[0]) {
          sendJson(res, 400, {
            ok: false,
            error: 'Belum ada rekening resmi aktif. Minta Admin/SM menambahkan rekening proyek di menu Rekening Perusahaan terlebih dahulu.',
          });
          return;
        }
        const bank = bankRows[0];
        const invoiceNo = `INV-UNIT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
        const inserted = await sql`
          INSERT INTO sales_os.payment_invoices (
            tenant_id, project_id, invoice_no, provider, invoice_type, reference_code,
            description, subtotal_idr, tax_ppn_idr, amount_idr, due_at,
            aic_amount, unit_code, customer_name, customer_phone,
            status, checkout_url, created_by, lead_id, payment_method,
            bank_account_id, bank_snapshot
          ) VALUES (
            ${user.tenantId}, ${projectId}, ${invoiceNo}, 'BANK_TRANSFER', 'BOOKING_FEE',
            ${String(body.referenceCode || 'BOOKING-UNIT')},
            ${String(body.description || 'Booking Fee Unit')},
            ${Math.round(amountIdr)}, 0, ${Math.round(amountIdr)}, NOW() + INTERVAL '7 days',
            0, ${body.unitCode ? String(body.unitCode) : null},
            ${body.customerName ? String(body.customerName) : null},
            ${body.customerPhone ? String(body.customerPhone) : null},
            'PENDING', NULL, ${user.email}, ${leadId}::uuid, 'BANK_TRANSFER',
            ${String(bank.id)}::uuid,
            ${sql.json({
              bankName: String(bank.bank_name || ''),
              accountNumber: String(bank.account_number || ''),
              accountHolder: String(bank.account_holder || ''),
              branch: String(bank.branch || ''),
            })}::jsonb
          )
          RETURNING ${PAYMENT_INVOICE_LIST_COLUMNS}
        `;
        await recordAuditLog({
          tenantId: user.tenantId,
          actorEmail: user.email,
          actorName: user.name,
          actorRole: user.role,
          action: 'CREATE',
          targetEntity: 'SYSTEM',
          targetId: invoiceNo,
          summary: `Terbitkan invoice unit ${invoiceNo} via transfer bank (${String(bank.bank_name || '')})`,
          details: {
            entity: 'PAYMENT_INVOICE',
            invoiceType: 'BOOKING_FEE',
            projectId,
            leadId,
            amountIdr: Math.round(amountIdr),
            bankAccountId: String(bank.id),
          },
        });
        sendJson(res, 201, { ok: true, invoice: inserted[0] });
        return;
      }

      try {
        const activeGateway = getActivePaymentGateway();
        const serverComputedAic = Math.max(100, Math.round(amountIdr / 250));
        const inv = await activeGateway.createInvoice({
          tenantId: user.tenantId,
          projectId: String(body.projectId || user.projectId || 'the-park-sukoharjo'),
          invoiceType,
          referenceCode: String(body.referenceCode || (invoiceType === 'AIC_TOPUP' ? 'AIC-TOPUP' : 'BOOKING-UNIT')),
          description: String(body.description || (invoiceType === 'AIC_TOPUP' ? 'Top-up Saldo AIC' : 'Booking Fee Unit')),
          amountIdr,
          aicAmount: invoiceType === 'AIC_TOPUP' ? serverComputedAic : 0,
          unitCode: body.unitCode ? String(body.unitCode) : undefined,
          customerName: body.customerName ? String(body.customerName) : undefined,
          customerPhone: body.customerPhone ? String(body.customerPhone) : undefined,
          createdBy: user.email,
        });
        sendJson(res, 201, { ok: true, invoice: inv });
      } catch (err: any) {
        sendJson(res, 502, { ok: false, error: err?.message || 'Gagal membuat transaksi ke Payment Gateway.' });
      }
      return;
    }

    if (pathname === '/api/payments/check-status' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const invoiceNo = String(body.invoiceNo || '').trim();
      if (!invoiceNo) {
        sendJson(res, 400, { ok: false, error: 'invoiceNo wajib diisi.' });
        return;
      }
      const unitGuard = await sql`
        SELECT provider, payment_method FROM sales_os.payment_invoices
        WHERE tenant_id = ${user.tenantId} AND invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      if (
        unitGuard[0] &&
        (String(unitGuard[0].provider || '') === 'BANK_TRANSFER' ||
          String(unitGuard[0].payment_method || '') === 'BANK_TRANSFER')
      ) {
        sendJson(res, 400, {
          ok: false,
          error: 'Invoice unit memakai transfer bank resmi, bukan Midtrans. Gunakan unggah bukti & Konfirmasi Pembayaran.',
        });
        return;
      }
      const result = await checkMidtransTransactionStatus(user.tenantId, invoiceNo);
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }

    if (pathname === '/api/payments/dummy-settle' && req.method === 'POST') {
      if (process.env.NODE_ENV === 'production') {
        sendJson(res, 403, { ok: false, error: 'Endpoint simulasi pembayaran dinonaktifkan pada mode produksi.' });
        return;
      }
      if (!['SUPERADMIN_IT', 'SUPERADMIN', 'DIREKSI', 'SM', 'ADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya IT/Admin/SM/Direksi yang dapat mensimulasikan settlement.' });
        return;
      }
      const body = await readJsonBody(req);
      const invoiceNo = String(body.invoiceNo || '').trim();
      const targetStatus = String(body.targetStatus || 'PAID').toUpperCase() as 'PAID' | 'EXPIRED' | 'REFUNDED';
      if (!invoiceNo || !['PAID', 'EXPIRED', 'REFUNDED'].includes(targetStatus)) {
        sendJson(res, 400, { ok: false, error: 'invoiceNo dan targetStatus (PAID/EXPIRED/REFUNDED) wajib valid.' });
        return;
      }
      const settleGuard = await sql`
        SELECT provider, payment_method FROM sales_os.payment_invoices
        WHERE tenant_id = ${user.tenantId} AND invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      if (
        settleGuard[0] &&
        (String(settleGuard[0].provider || '') === 'BANK_TRANSFER' ||
          String(settleGuard[0].payment_method || '') === 'BANK_TRANSFER')
      ) {
        sendJson(res, 403, {
          ok: false,
          error: 'Invoice unit transfer bank wajib dikonfirmasi lewat bukti transfer, bukan settlement otomatis.',
        });
        return;
      }
      const settled = await getActivePaymentGateway().settleInvoice({
        tenantId: user.tenantId,
        invoiceNo,
        targetStatus,
        actorEmail: user.email,
      });
      sendJson(res, settled.ok ? 200 : 400, settled);
      return;
    }

    // BUKTI TRANSFER & KONFIRMASI MANUAL INVOICE UNIT (TANPA MIDTRANS)
    if (pathname === '/api/payments/proof' && req.method === 'GET') {
      const invoiceNo = String(parsedUrl.searchParams.get('invoiceNo') || '').trim();
      if (!invoiceNo) {
        sendJson(res, 400, { ok: false, error: 'invoiceNo wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT invoice_no, payment_proof_data_url, payment_proof_mime, reject_reason, status
        FROM sales_os.payment_invoices
        WHERE tenant_id = ${user.tenantId} AND invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      if (!rows[0]) {
        sendJson(res, 404, { ok: false, error: 'Invoice tidak ditemukan.' });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        invoiceNo,
        dataUrl: rows[0].payment_proof_data_url || null,
        mimeType: rows[0].payment_proof_mime || null,
        rejectReason: rows[0].reject_reason || null,
        status: rows[0].status,
      });
      return;
    }

    if (pathname === '/api/payments/proof' && req.method === 'POST') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN', 'DIREKSI', 'SM', 'ADMIN', 'IT', 'SE'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak diizinkan mengunggah bukti transfer.' });
        return;
      }
      const body = await readJsonBody(req);
      const invoiceNo = String(body.invoiceNo || '').trim();
      const dataUrl = String(body.fileDataUrl || '');
      if (!invoiceNo) {
        sendJson(res, 400, { ok: false, error: 'invoiceNo wajib diisi.' });
        return;
      }
      const invoiceRows = await sql`
        SELECT id, provider, payment_method, invoice_type, status
        FROM sales_os.payment_invoices
        WHERE tenant_id = ${user.tenantId} AND invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      const inv = invoiceRows[0];
      if (!inv) {
        sendJson(res, 404, { ok: false, error: 'Invoice tidak ditemukan.' });
        return;
      }
      const isBankTransferUnit =
        String(inv.invoice_type || '') === 'BOOKING_FEE' &&
        (String(inv.provider || '') === 'BANK_TRANSFER' || String(inv.payment_method || '') === 'BANK_TRANSFER');
      if (!isBankTransferUnit) {
        sendJson(res, 400, { ok: false, error: 'Unggah bukti hanya untuk invoice unit transfer bank.' });
        return;
      }
      if (String(inv.status) !== 'PENDING') {
        sendJson(res, 400, { ok: false, error: 'Invoice tidak dalam status PENDING.' });
        return;
      }
      const match = /^data:(image\/jpeg|image\/jpg|image\/png|image\/webp|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        sendJson(res, 400, { ok: false, error: 'Format bukti harus JPG, PNG, WebP, atau PDF.' });
        return;
      }
      if (dataUrl.length > 7_200_000) {
        sendJson(res, 400, { ok: false, error: 'Ukuran bukti maksimal 5 MB.' });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.payment_invoices
        SET payment_proof_data_url = ${dataUrl},
            payment_proof_mime = ${match[1]},
            payment_proof_uploaded_at = NOW(),
            payment_proof_uploaded_by = ${user.email},
            reject_reason = NULL,
            updated_at = NOW()
        WHERE id = ${String(inv.id)}::uuid AND tenant_id = ${user.tenantId}
        RETURNING ${PAYMENT_INVOICE_LIST_COLUMNS}
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: invoiceNo,
        summary: `Unggah bukti transfer invoice ${invoiceNo}`,
        details: { entity: 'PAYMENT_INVOICE', mimeType: match[1], sizeBytes: dataUrl.length },
      });
      sendJson(res, 200, { ok: true, invoice: updated[0] });
      return;
    }

    if (pathname === '/api/payments/confirm' && req.method === 'POST') {
      if (!['ADMIN', 'KEUANGAN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin/Keuangan/Direksi yang dapat mengonfirmasi pembayaran unit.' });
        return;
      }
      const body = await readJsonBody(req);
      const invoiceNo = String(body.invoiceNo || '').trim();
      const action = String(body.action || 'CONFIRM').toUpperCase();
      const reason = String(body.reason || '').trim();
      if (!invoiceNo || !['CONFIRM', 'REJECT'].includes(action)) {
        sendJson(res, 400, { ok: false, error: 'invoiceNo dan action (CONFIRM/REJECT) wajib valid.' });
        return;
      }
      if (action === 'REJECT' && !reason) {
        sendJson(res, 400, { ok: false, error: 'Alasan penolakan bukti wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT id, provider, payment_method, invoice_type, status, unit_code, payment_proof_data_url
        FROM sales_os.payment_invoices
        WHERE tenant_id = ${user.tenantId} AND invoice_no = ${invoiceNo}
        LIMIT 1
      `;
      const inv = rows[0];
      if (!inv) {
        sendJson(res, 404, { ok: false, error: 'Invoice tidak ditemukan.' });
        return;
      }
      const isBankTransferUnit =
        String(inv.invoice_type || '') === 'BOOKING_FEE' &&
        (String(inv.provider || '') === 'BANK_TRANSFER' || String(inv.payment_method || '') === 'BANK_TRANSFER');
      if (!isBankTransferUnit) {
        sendJson(res, 400, { ok: false, error: 'Konfirmasi manual hanya untuk invoice unit transfer bank.' });
        return;
      }
      if (String(inv.status) !== 'PENDING') {
        sendJson(res, 400, { ok: false, error: 'Invoice tidak dalam status PENDING.' });
        return;
      }
      if (action === 'CONFIRM' && !inv.payment_proof_data_url) {
        sendJson(res, 400, { ok: false, error: 'Bukti transfer belum diunggah. Minta bukti sebelum konfirmasi lunas.' });
        return;
      }

      const updated = action === 'CONFIRM'
        ? await sql`
            UPDATE sales_os.payment_invoices
            SET status = 'PAID', paid_at = NOW(), confirmed_at = NOW(), confirmed_by = ${user.email},
                reject_reason = NULL, updated_at = NOW()
            WHERE id = ${String(inv.id)}::uuid AND tenant_id = ${user.tenantId}
            RETURNING ${PAYMENT_INVOICE_LIST_COLUMNS}
          `
        : await sql`
            UPDATE sales_os.payment_invoices
            SET reject_reason = ${reason}, updated_at = NOW()
            WHERE id = ${String(inv.id)}::uuid AND tenant_id = ${user.tenantId}
            RETURNING ${PAYMENT_INVOICE_LIST_COLUMNS}
          `;

      if (action === 'CONFIRM' && inv.unit_code) {
        await sql`
          UPDATE sales_os.project_units
          SET status = 'booked', updated_at = NOW()
          WHERE tenant_id = ${user.tenantId}
            AND project_id = ${String(updated[0].project_id || 'the-park-sukoharjo')}
            AND unit_code = ${String(inv.unit_code)}
        `;
      }

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'SYSTEM',
        targetId: invoiceNo,
        summary:
          action === 'CONFIRM'
            ? `Konfirmasi lunas invoice unit ${invoiceNo}`
            : `Tolak bukti transfer invoice ${invoiceNo}: ${reason}`,
        details: { entity: 'PAYMENT_INVOICE', action, reason: reason || null, unitCode: inv.unit_code || null },
      });
      sendJson(res, 200, { ok: true, invoice: updated[0] });
      return;
    }

    // TRANSAKSI & PEMBELIAN PAKET DEVELOPER (GOLD / PLATINUM / DIAMOND) UNTUK ADMIN & DIREKSI
    const AIC_TOPUP_PACKAGES = [
      { code: 'AIC-1000', label: '1.000 AIC', aicAmount: 1000, priceIdr: 250_000 },
      { code: 'AIC-5000', label: '5.000 AIC', aicAmount: 5000, priceIdr: 1_000_000 },
      { code: 'AIC-12000', label: '12.000 AIC', aicAmount: 12000, priceIdr: 2_000_000 },
    ] as const;

    if (pathname === '/api/billing/summary' && req.method === 'GET') {
      await sql`
        ALTER TABLE sales_os.tenants
          ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT true,
          ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS cancel_reason_code TEXT,
          ADD COLUMN IF NOT EXISTS cancel_reason_note TEXT
      `.catch(() => {});
      const tenantRows = await sql`
        SELECT tenant_id, company_name, plan_code, status, is_trial, plan_expires_at, tax_npwp, updated_at,
               COALESCE(auto_renew, true) AS auto_renew, cancel_requested_at, cancel_reason_code, cancel_reason_note
        FROM sales_os.tenants
        WHERE tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const overrideRows = await sql`
        SELECT overridden_plan
        FROM sales_os.developer_plan_overrides
        WHERE developer_id = ${user.tenantId}
        LIMIT 1
      `.catch(() => []);
      const basePlan = String(tenantRows[0]?.plan_code || 'platinum').toLowerCase();
      const activePlan = overrideRows[0]?.overridden_plan
        ? String(overrideRows[0].overridden_plan).toLowerCase()
        : basePlan;
      const expiresAt = tenantRows[0]?.plan_expires_at ? new Date(tenantRows[0].plan_expires_at) : null;
      const daysRemaining = expiresAt ? Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000) : 90;
      const renewalReminderLevel = daysRemaining <= 1 ? 'CRITICAL_H1' : daysRemaining <= 7 ? 'WARNING_H7' : 'NONE';
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const [invoiceRows, userQuota, projectQuota, brandRows] = await Promise.all([
        sql`
          SELECT ${PAYMENT_INVOICE_LIST_COLUMNS} FROM sales_os.payment_invoices
          WHERE tenant_id = ${user.tenantId}
          ORDER BY created_at DESC
          LIMIT 100
        `,
        checkTenantUserQuota(user.tenantId),
        checkTenantProjectQuota(user.tenantId),
        sql`
          SELECT custom_domain, brand_logo_url, brand_primary_color
          FROM sales_os.projects_registry
          WHERE tenant_id = ${user.tenantId} AND project_id = ${projectIdParam}
          LIMIT 1
        `.catch(() => []),
      ]);
      sendJson(res, 200, {
        ok: true,
        tenant: {
          tenantId: user.tenantId,
          companyName: String(tenantRows[0]?.company_name || 'Developer Sales OS'),
          planCode: activePlan,
          status: String(tenantRows[0]?.status || 'ACTIVE'),
          isTrial: Boolean(tenantRows[0]?.is_trial),
          planExpiresAt: tenantRows[0]?.plan_expires_at || null,
          daysRemaining,
          renewalReminderLevel,
          taxNpwp: String(tenantRows[0]?.tax_npwp || ''),
          autoRenew: tenantRows[0]?.auto_renew !== false,
          cancelRequestedAt: tenantRows[0]?.cancel_requested_at || null,
          cancelReasonCode: String(tenantRows[0]?.cancel_reason_code || ''),
          cancelReasonNote: String(tenantRows[0]?.cancel_reason_note || ''),
        },
        usage: {
          currentUsers: userQuota.currentUsers,
          maxUsers: userQuota.maxUsers,
          baseMaxUsers: userQuota.baseMaxUsers,
          extraSeats: userQuota.extraSeats,
          currentProjects: projectQuota.currentProjects,
          maxProjects: projectQuota.maxProjects,
        },
        seatAddon: {
          pricePer3MonthsIdr: SEAT_ADDON_PRICE_PER_3M,
          proratedPricePerSeatIdr: calculateProratedSeatPricePerSeat(daysRemaining),
          daysRemaining,
          extraSeats: userQuota.extraSeats,
          baseMaxUsers: userQuota.baseMaxUsers,
          maxExtraAllowed: SEAT_ADDON_MAX_EXTRA[activePlan] ?? 0,
        },
        branding: {
          customDomain: String(brandRows[0]?.custom_domain || ''),
          brandLogoUrl: String(brandRows[0]?.brand_logo_url || ''),
          brandPrimaryColor: String(brandRows[0]?.brand_primary_color || '#B45309'),
        },
        plans: Object.entries(PLAN_CATALOG_CONFIG).map(([code, meta]) => ({
          code,
          label: meta.label,
          priceIdr: meta.priceIdr,
          initialAic: meta.initialAic,
        })),
        aicPackages: AIC_TOPUP_PACKAGES,
        invoices: invoiceRows,
      });
      return;
    }

    if (pathname === '/api/billing/tax-profile' && req.method === 'PATCH') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak diizinkan mengubah NPWP perusahaan.' });
        return;
      }
      const body = await readJsonBody(req);
      const taxNpwp = String(body.taxNpwp || '').trim().slice(0, 32);
      await sql`
        UPDATE sales_os.tenants
        SET tax_npwp = ${taxNpwp}, updated_at = NOW()
        WHERE tenant_id = ${user.tenantId}
      `;
      sendJson(res, 200, { ok: true, taxNpwp });
      return;
    }

    if (pathname === '/api/billing/topup-aic' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin, Direksi, atau IT yang dapat membeli saldo AIC.' });
        return;
      }
      const body = await readJsonBody(req);
      const pkgCode = String(body.packageCode || '').trim().toUpperCase();
      const pkg = AIC_TOPUP_PACKAGES.find((p) => p.code === pkgCode);
      if (!pkg) {
        sendJson(res, 400, { ok: false, error: 'Pilih paket AIC valid: AIC-1000, AIC-5000, atau AIC-12000.' });
        return;
      }
      const tenantRows = await sql`
        SELECT company_name, tax_npwp FROM sales_os.tenants WHERE tenant_id = ${user.tenantId} LIMIT 1
      `;
      const companyName = String(tenantRows[0]?.company_name || 'Developer Properti');
      const buyerNpwp = String(tenantRows[0]?.tax_npwp || '').trim() || undefined;
      const gateway = getActivePaymentGateway();
      const created = await gateway.createInvoice({
        tenantId: user.tenantId,
        projectId: String(body.projectId || user.projectId || 'the-park-sukoharjo'),
        invoiceType: 'AIC_TOPUP',
        referenceCode: pkg.code,
        description: `Top-up Saldo ${pkg.label} (${companyName})`,
        amountIdr: pkg.priceIdr,
        includePpn: true,
        buyerNpwp,
        aicAmount: pkg.aicAmount,
        customerName: String(body.customerName || user.name || companyName),
        createdBy: user.email,
      });

      const finalInvoice = created;
      sendJson(res, 201, { ok: true, package: pkg, invoice: finalInvoice });
      return;
    }

    if (pathname === '/api/billing/subscribe-plan' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin, Direksi, atau IT yang dapat membeli paket langganan.' });
        return;
      }
      const body = await readJsonBody(req);
      const rawPlan = String(body.planCode || '').trim().toLowerCase();
      if (!['gold', 'platinum', 'diamond'].includes(rawPlan)) {
        sendJson(res, 400, { ok: false, error: 'Pilih paket valid: gold, platinum, atau diamond.' });
        return;
      }
      const planCode = rawPlan as OnboardingPlanCode;
      const planMeta = PLAN_CATALOG_CONFIG[planCode];
      const [tenantRows, userQuota] = await Promise.all([
        sql`SELECT company_name, tax_npwp, extra_user_seats FROM sales_os.tenants WHERE tenant_id = ${user.tenantId} LIMIT 1`,
        checkTenantUserQuota(user.tenantId),
      ]);
      const requestedExtra =
        body.extraSeats !== undefined
          ? Number(body.extraSeats)
          : Number(tenantRows[0]?.extra_user_seats || 0);
      const extraSeats = clampExtraSeatsForPlan(planCode, requestedExtra);
      const newMaxUsers =
        PLAN_QUOTA_LIMITS[planCode].maxUsers >= 9999
          ? 9999
          : PLAN_QUOTA_LIMITS[planCode].maxUsers + extraSeats;
      if (newMaxUsers < userQuota.currentUsers) {
        sendJson(res, 400, {
          ok: false,
          error: `Total kursi baru (${newMaxUsers}) lebih kecil dari pengguna aktif saat ini (${userQuota.currentUsers}). Nonaktifkan user berlebih atau tambah kursi.`,
        });
        return;
      }
      const totalSubtotalIdr = planMeta.priceIdr + extraSeats * SEAT_ADDON_PRICE_PER_3M;
      const companyName = String(tenantRows[0]?.company_name || body.companyName || 'Developer Properti');
      const buyerNpwp = String(tenantRows[0]?.tax_npwp || '').trim() || undefined;
      const gateway = getActivePaymentGateway();
      const seatSuffix = extraSeats > 0 ? ` + ${extraSeats} Kursi Tambahan` : '';
      const created = await gateway.createInvoice({
        tenantId: user.tenantId,
        projectId: String(body.projectId || user.projectId || 'the-park-sukoharjo'),
        invoiceType: 'PLAN_SUBSCRIPTION',
        referenceCode: `PLAN-${planCode.toUpperCase()}`,
        description: `Pembelian Paket ${planMeta.label}${seatSuffix} · 3 Bulan (${companyName})`,
        amountIdr: totalSubtotalIdr,
        includePpn: true,
        buyerNpwp,
        extraSeats,
        aicAmount: planMeta.initialAic,
        customerName: String(body.customerName || user.name || companyName),
        createdBy: user.email,
      });

      const finalInvoice = created;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'BILLING_PLAN',
        targetId: String(finalInvoice.invoice_no || planCode),
        afterData: {
          planCode,
          extraSeats,
          paymentMethod: 'MIDTRANS_SNAP',
          status: String(finalInvoice.status || 'PENDING'),
          amountIdr: totalSubtotalIdr,
        },
      });

      sendJson(res, 201, {
        ok: true,
        planCode,
        planLabel: planMeta.label,
        extraSeats,
        amountIdr: totalSubtotalIdr,
        initialAic: planMeta.initialAic,
        invoice: finalInvoice,
      });
      return;
    }

    if (pathname === '/api/billing/add-seats' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin, Direksi, atau IT yang dapat menambah kursi user.' });
        return;
      }
      const body = await readJsonBody(req);
      const seatCount = Math.round(Number(body.seatCount || 0));
      if (!Number.isFinite(seatCount) || seatCount < 1) {
        sendJson(res, 400, { ok: false, error: 'Jumlah kursi tambahan minimal 1.' });
        return;
      }
      const [tenantRows, userQuota, planInfo] = await Promise.all([
        sql`SELECT company_name, tax_npwp, plan_expires_at FROM sales_os.tenants WHERE tenant_id = ${user.tenantId} LIMIT 1`,
        checkTenantUserQuota(user.tenantId),
        resolveEffectiveTenantPlan(user.tenantId),
      ]);
      const activePlan = planInfo.planCode;
      const maxExtraAllowed = SEAT_ADDON_MAX_EXTRA[activePlan] ?? 0;
      if (maxExtraAllowed <= 0) {
        sendJson(res, 400, { ok: false, error: 'Paket Diamond sudah memiliki kuota user Unlimited.' });
        return;
      }
      if (userQuota.extraSeats + seatCount > maxExtraAllowed) {
        sendJson(res, 400, {
          ok: false,
          error: `Maksimal kursi tambahan paket ${PLAN_CATALOG_CONFIG[activePlan].label} adalah +${maxExtraAllowed} kursi (saat ini +${userQuota.extraSeats}). Upgrade paket untuk kapasitas lebih besar.`,
        });
        return;
      }
      const expiresAt = tenantRows[0]?.plan_expires_at ? new Date(tenantRows[0].plan_expires_at) : null;
      const daysRemaining = expiresAt ? Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000)) : 90;
      const proratedUnitPrice = calculateProratedSeatPricePerSeat(daysRemaining);
      const totalSubtotalIdr = seatCount * proratedUnitPrice;
      const companyName = String(tenantRows[0]?.company_name || 'Developer Properti');
      const buyerNpwp = String(tenantRows[0]?.tax_npwp || '').trim() || undefined;
      const gateway = getActivePaymentGateway();
      const created = await gateway.createInvoice({
        tenantId: user.tenantId,
        projectId: String(body.projectId || user.projectId || 'the-park-sukoharjo'),
        invoiceType: 'SEAT_ADDON',
        referenceCode: `SEAT-ADDON-${seatCount}`,
        description: `Tambah ${seatCount} Kursi User (Prorata ${daysRemaining} Hari · ${companyName})`,
        amountIdr: totalSubtotalIdr,
        includePpn: true,
        buyerNpwp,
        extraSeats: seatCount,
        customerName: String(body.customerName || user.name || companyName),
        createdBy: user.email,
      });

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'BILLING_SEAT_ADDON',
        targetId: String(created.invoice_no || `SEAT-${seatCount}`),
        afterData: {
          seatCount,
          proratedUnitPrice,
          daysRemaining,
          amountIdr: totalSubtotalIdr,
          status: String(created.status || 'PENDING'),
        },
      });

      sendJson(res, 201, {
        ok: true,
        seatCount,
        proratedUnitPrice,
        daysRemaining,
        amountIdr: totalSubtotalIdr,
        invoice: created,
      });
      return;
    }

    if (pathname === '/api/billing/cancel-subscription' && req.method === 'POST') {
      if (!['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Admin, Direksi, atau IT yang dapat membatalkan langganan.' });
        return;
      }
      const body = await readJsonBody(req);
      const reasonCode = String(body.reasonCode || '').trim().toUpperCase().slice(0, 64);
      const reasonLabel = String(body.reasonLabel || '').trim().slice(0, 160);
      const reasonNote = String(body.reasonNote || '').trim().slice(0, 1000);
      if (!reasonCode || !reasonLabel) {
        sendJson(res, 400, { ok: false, error: 'Pilih alasan pembatalan langganan terlebih dahulu.' });
        return;
      }
      if (reasonCode === 'OTHER' && reasonNote.length < 5) {
        sendJson(res, 400, { ok: false, error: 'Tuliskan detail alasan pembatalan minimal 5 karakter.' });
        return;
      }

      await sql`
        ALTER TABLE sales_os.tenants
          ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT true,
          ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS cancel_reason_code TEXT,
          ADD COLUMN IF NOT EXISTS cancel_reason_note TEXT
      `.catch(() => {});
      await sql`
        CREATE TABLE IF NOT EXISTS sales_os.subscription_cancellations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id TEXT NOT NULL REFERENCES sales_os.tenants(tenant_id) ON DELETE CASCADE,
          plan_code TEXT NOT NULL,
          reason_code TEXT NOT NULL,
          reason_label TEXT NOT NULL,
          reason_note TEXT NOT NULL DEFAULT '',
          requested_by_email TEXT NOT NULL,
          requested_by_name TEXT NOT NULL DEFAULT '',
          requested_by_role TEXT NOT NULL DEFAULT '',
          effective_until TIMESTAMPTZ,
          status TEXT NOT NULL DEFAULT 'CANCELLED' CHECK (status IN ('CANCELLED', 'REACTIVATED')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `.catch(() => {});

      const tenantRows = await sql`
        SELECT tenant_id, company_name, plan_code, plan_expires_at
        FROM sales_os.tenants
        WHERE tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      const activePlan = String(tenantRows[0]?.plan_code || 'platinum').toLowerCase();
      const effectiveUntil = tenantRows[0]?.plan_expires_at || null;

      const inserted = await sql`
        INSERT INTO sales_os.subscription_cancellations (
          tenant_id, plan_code, reason_code, reason_label, reason_note,
          requested_by_email, requested_by_name, requested_by_role, effective_until, status
        )
        VALUES (
          ${user.tenantId}, ${activePlan}, ${reasonCode}, ${reasonLabel}, ${reasonNote},
          ${user.email}, ${user.name || ''}, ${user.role}, ${effectiveUntil}, 'CANCELLED'
        )
        RETURNING id, tenant_id, plan_code, reason_code, reason_label, reason_note, effective_until, status, created_at
      `;

      await sql`
        UPDATE sales_os.tenants
        SET auto_renew = false,
            cancel_requested_at = NOW(),
            cancel_reason_code = ${reasonCode},
            cancel_reason_note = ${reasonNote},
            updated_at = NOW()
        WHERE tenant_id = ${user.tenantId}
      `;

      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'BILLING_SUBSCRIPTION_CANCEL',
        targetId: String(inserted[0]?.id || user.tenantId),
        afterData: {
          planCode: activePlan,
          reasonCode,
          reasonLabel,
          reasonNote,
          effectiveUntil,
          autoRenew: false,
        },
      });

      sendJson(res, 200, {
        ok: true,
        cancellation: inserted[0] || null,
        tenant: {
          autoRenew: false,
          cancelRequestedAt: inserted[0]?.created_at || new Date().toISOString(),
          cancelReasonCode: reasonCode,
          cancelReasonNote: reasonNote,
          effectiveUntil,
        },
      });
      return;
    }

    // SUPERADMIN CROSS-VENDOR BILLING & TENANT LIFECYCLE
    if (pathname === '/api/superadmin/billing' && req.method === 'GET') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Khusus Platform Superadmin.' });
        return;
      }
      const [tenantsRows, invoicesRows] = await Promise.all([
        sql`
          SELECT t.tenant_id, t.company_name, t.plan_code, t.status, t.owner_email, t.plan_expires_at, t.tax_npwp, t.created_at,
            (SELECT COUNT(*)::int FROM sales_os.projects_registry p WHERE p.tenant_id = t.tenant_id) AS projects_count,
            (SELECT COUNT(*)::int FROM sales_os.app_users u WHERE u.tenant_id = t.tenant_id AND u.is_active = true) AS users_count,
            (SELECT COALESCE(balance_aic, 0)::int FROM sales_os.tenant_aic_wallets w WHERE w.tenant_id = t.tenant_id LIMIT 1) AS balance_aic
          FROM sales_os.tenants t
          ORDER BY t.created_at DESC
        `,
        sql`
          SELECT i.*, t.company_name
          FROM sales_os.payment_invoices i
          LEFT JOIN sales_os.tenants t ON t.tenant_id = i.tenant_id
          ORDER BY i.created_at DESC
          LIMIT 200
        `,
      ]);
      const paidRev = invoicesRows
        .filter((r: any) => r.status === 'PAID')
        .reduce((sum: number, r: any) => sum + Number(r.amount_idr || 0), 0);
      const pendingRows = invoicesRows.filter((r: any) => r.status === 'PENDING');
      const pendingAmt = pendingRows.reduce((sum: number, r: any) => sum + Number(r.amount_idr || 0), 0);

      sendJson(res, 200, {
        ok: true,
        summary: {
          totalVendors: tenantsRows.length,
          activeVendors: tenantsRows.filter((t: any) => t.status === 'ACTIVE').length,
          suspendedVendors: tenantsRows.filter((t: any) => t.status !== 'ACTIVE').length,
          totalPaidRevenueIdr: paidRev,
          pendingInvoicesCount: pendingRows.length,
          pendingAmountIdr: pendingAmt,
        },
        tenants: tenantsRows,
        invoices: invoicesRows,
      });
      return;
    }

    if (pathname === '/api/superadmin/platform-overview' && req.method === 'GET') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Khusus Platform Superadmin.' });
        return;
      }

      const [
        tenantsRows,
        overrideRows,
        projectsRows,
        unitsRows,
        usersRows,
        aicTxRows,
        invoiceRows,
        leadsRows,
      ] = await Promise.all([
        sql`SELECT tenant_id, company_name, plan_code, status, owner_email, created_at FROM sales_os.tenants ORDER BY created_at ASC`.catch(() => []),
        sql`SELECT tenant_id, overridden_plan FROM sales_os.developer_plan_overrides`.catch(() => []),
        sql`SELECT tenant_id, project_id, project_name, location_label, city, total_units FROM sales_os.projects_registry`.catch(() => []),
        sql`SELECT tenant_id, project_id, status, price_cash FROM sales_os.project_units`.catch(() => []),
        sql`SELECT tenant_id, role, name, phone, email FROM sales_os.app_users WHERE role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT')`.catch(() => []),
        sql`SELECT tenant_id, delta_aic, tx_type FROM sales_os.aic_transactions`.catch(() => []),
        sql`SELECT tenant_id, invoice_type, amount_idr, status FROM sales_os.payment_invoices`.catch(() => []),
        sql`SELECT tenant_id, source, created_at FROM sales_os.pipeline_leads`.catch(() => []),
      ]);

      const overrideMap = new Map<string, string>();
      for (const o of overrideRows as Array<Record<string, any>>) {
        if (o.tenant_id && o.overridden_plan) {
          overrideMap.set(String(o.tenant_id), String(o.overridden_plan));
        }
      }

      const toPlanKey = (raw: unknown): 'gold' | 'platinum' | 'diamond' => {
        const low = String(raw || '').toLowerCase();
        if (low.includes('diamond')) return 'diamond';
        if (low.includes('platinum')) return 'platinum';
        return 'gold';
      };

      const toStatusLabel = (raw: unknown): 'AKTIF' | 'DEMO' | 'SUSPENDED' => {
        const up = String(raw || '').toUpperCase();
        if (up === 'SUSPENDED' || up === 'INACTIVE' || up === 'CANCELLED') return 'SUSPENDED';
        if (up === 'TRIAL' || up === 'DEMO') return 'DEMO';
        return 'AKTIF';
      };

      const developers = (tenantsRows as Array<Record<string, any>>).map((t) => {
        const tid = String(t.tenant_id);
        const effPlanKey = toPlanKey(overrideMap.get(tid) ?? t.plan_code);
        const planMeta = PLAN_CATALOG_CONFIG[effPlanKey];
        const status = toStatusLabel(t.status);

        const tProjects = (projectsRows as Array<Record<string, any>>).filter((p) => String(p.tenant_id) === tid);
        const tUnits = (unitsRows as Array<Record<string, any>>).filter((u) => String(u.tenant_id) === tid);
        const tUsers = (usersRows as Array<Record<string, any>>).filter((u) => String(u.tenant_id) === tid);
        const ownerUser =
          tUsers.find((u) => u.role === 'DIREKSI') ||
          tUsers.find((u) => String(u.email || '').toLowerCase() === String(t.owner_email || '').toLowerCase()) ||
          tUsers[0];

        const totalUnitsFromRegistry = tProjects.reduce((acc, p) => acc + Number(p.total_units || 0), 0);
        const totalUnits = Math.max(tUnits.length, totalUnitsFromRegistry);
        const gmvSalesIdr = tUnits
          .filter((u) => ['sold', 'terjual', 'booking', 'booked', 'akad'].includes(String(u.status || '').toLowerCase()))
          .reduce((acc, u) => acc + Number(u.price_cash || 0), 0);

        const aicUsed = (aicTxRows as Array<Record<string, any>>)
          .filter((tx) => String(tx.tenant_id) === tid && Number(tx.delta_aic || 0) < 0)
          .reduce((acc, tx) => acc + Math.abs(Number(tx.delta_aic || 0)), 0);

        const monthlyFee = status === 'DEMO' ? 0 : planMeta.priceIdr;
        const aiCostUsd = Number(((aicUsed * 250 / 1000000) * 0.075).toFixed(4));
        const location = String(tProjects[0]?.location_label || tProjects[0]?.city || 'Indonesia');

        return {
          id: tid,
          companyName: String(t.company_name || tid),
          ownerName: String(ownerUser?.name || t.owner_email || '-'),
          phone: String(ownerUser?.phone || '-'),
          location,
          projectsCount: tProjects.length,
          totalUnits,
          activePlan: planMeta.label as 'Gold' | 'Platinum' | 'Diamond',
          status,
          monthlyFee,
          tokenUsed: aicUsed,
          aiCostUsd,
          gmvSalesIdr,
          joinDate: t.created_at ? new Date(t.created_at).toISOString().slice(0, 10) : '-',
        };
      });

      const totalActiveDevelopers = developers.filter((d) => d.status === 'AKTIF').length;
      const totalDemoDevelopers = developers.filter((d) => d.status === 'DEMO').length;
      const totalSuspendedDevelopers = developers.filter((d) => d.status === 'SUSPENDED').length;
      const totalMrr = developers.reduce((acc, d) => acc + d.monthlyFee, 0);
      const totalArr = totalMrr * 12;
      const totalGmv = developers.reduce((acc, d) => acc + d.gmvSalesIdr, 0);
      const totalUnitsManaged = developers.reduce((acc, d) => acc + d.totalUnits, 0);
      const totalAicUsed = developers.reduce((acc, d) => acc + d.tokenUsed, 0);
      const estimatedAiCostUsd = Number(developers.reduce((acc, d) => acc + d.aiCostUsd, 0).toFixed(4));
      const estimatedAiCostIdr = Math.round(estimatedAiCostUsd * 16000);

      const paidBillingIdr = (invoiceRows as Array<Record<string, any>>)
        .filter((inv) => String(inv.status || '').toUpperCase() === 'PAID')
        .reduce((acc, inv) => acc + Number(inv.amount_idr || 0), 0);
      const totalRevenueBasisIdr = paidBillingIdr > 0 ? paidBillingIdr : totalMrr;
      const aiMarginPct =
        totalRevenueBasisIdr > 0
          ? Number(Math.max(0, ((totalRevenueBasisIdr - estimatedAiCostIdr) / totalRevenueBasisIdr) * 100).toFixed(1))
          : 100;
      const retentionPct =
        developers.length > 0
          ? Number((((developers.length - totalSuspendedDevelopers) / developers.length) * 100).toFixed(1))
          : 100;

      const planDistribution = (['Diamond', 'Platinum', 'Gold'] as const).map((label) => {
        const key = label.toLowerCase() as 'diamond' | 'platinum' | 'gold';
        return {
          plan: label,
          count: developers.filter((d) => d.activePlan === label).length,
          priceIdr: PLAN_CATALOG_CONFIG[key].priceIdr,
        };
      });

      const nowMs = Date.now();
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      const allLeads = leadsRows as Array<Record<string, any>>;
      const leads30d = allLeads.filter((l) => {
        const ts = l.created_at ? new Date(l.created_at).getTime() : 0;
        return ts > 0 && nowMs - ts <= thirtyDaysMs;
      });

      let adsCount = 0;
      let seoCount = 0;
      let referralCount = 0;
      let directWaCount = 0;
      for (const l of allLeads) {
        const src = String(l.source || '').toLowerCase();
        if (/meta|fb|ig|tiktok|google|ads/.test(src)) adsCount += 1;
        else if (/seo|organik|web|landing|publik/.test(src)) seoCount += 1;
        else if (/ref|mitra|partner|asosiasi|agent|clipper/.test(src)) referralCount += 1;
        else directWaCount += 1;
      }
      const totalLeadsAll = allLeads.length;
      const toPct = (n: number) => (totalLeadsAll > 0 ? Math.round((n / totalLeadsAll) * 100) : 0);

      sendJson(res, 200, {
        ok: true,
        developers,
        summary: {
          totalActiveDevelopers,
          totalDemoDevelopers,
          totalSuspendedDevelopers,
          totalMrr,
          totalArr,
          totalGmv,
          totalUnitsManaged,
          retentionPct,
          churnCount: totalSuspendedDevelopers,
          totalAicUsed,
          estimatedAiCostUsd,
          estimatedAiCostIdr,
          paidBillingIdr,
          totalRevenueBasisIdr,
          aiMarginPct,
          totalLeadsAll,
          totalLeads30d: leads30d.length,
        },
        planDistribution,
        leadSources: [
          { label: 'Iklan Meta, TikTok & Google Ads', count: adsCount, pct: toPct(adsCount) },
          { label: 'Website Publik & Organik', count: seoCount, pct: toPct(seoCount) },
          { label: 'Mitra, Referral & Asosiasi', count: referralCount, pct: toPct(referralCount) },
          { label: 'WhatsApp & Input Langsung', count: directWaCount, pct: toPct(directWaCount) },
        ],
      });
      return;
    }

    if (pathname === '/api/superadmin/hierarchy' && req.method === 'GET') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Khusus Platform Superadmin.' });
        return;
      }
      const [tenantsRows, projectsRows, usersRows] = await Promise.all([
        sql`
          SELECT tenant_id, company_name, plan_code, status, COALESCE(is_trial, false) AS is_trial, owner_email, created_at
          FROM sales_os.tenants
          ORDER BY created_at ASC
        `,
        sql`
          SELECT p.tenant_id, p.project_id, p.project_name, p.location_label, p.city, p.project_type,
            COALESCE(NULLIF(p.total_units, 0), (SELECT COUNT(*)::int FROM sales_os.project_units u WHERE u.tenant_id = p.tenant_id AND u.project_id = p.project_id), 0) AS total_units
          FROM sales_os.projects_registry p
          ORDER BY p.created_at ASC
        `,
        sql`
          SELECT id, tenant_id, project_id, email, name, phone, role, is_active, updated_at, created_at
          FROM sales_os.app_users
          WHERE role NOT IN ('SUPERADMIN', 'SUPERADMIN_IT')
          ORDER BY created_at ASC
        `,
      ]);

      const ROLE_LABELS: Record<string, string> = {
        DIREKSI: 'Direksi / Owner Developer',
        SM: 'Sales Manager (Semi-AI)',
        TL: 'Team Leader',
        SE: 'Sales Executive Lapangan',
        ADMIN: 'Admin Sales & Transaksi',
        FINANCE: 'Finance & Legal KPR',
        IT: 'IT & System Developer',
        REFERRAL_PARTNER: 'Referral Partner',
        SALES_PARTNER: 'Sales Partner / Agen',
      };

      const toPlan = (code: unknown): 'Diamond' | 'Platinum' | 'Gold' => {
        const up = String(code || '').toUpperCase();
        if (up.includes('PLATINUM')) return 'Platinum';
        if (up.includes('GOLD') || up.includes('TRIAL')) return 'Gold';
        return 'Diamond';
      };

      const toStatus = (st: unknown, isTrial?: boolean): 'AKTIF' | 'DEMO' | 'SUSPENDED' => {
        const up = String(st || '').toUpperCase();
        if (up === 'SUSPENDED' || up === 'INACTIVE') return 'SUSPENDED';
        if (up === 'TRIAL' || up === 'DEMO' || isTrial) return 'DEMO';
        return 'AKTIF';
      };

      const knownTenantIds = new Set(tenantsRows.map((t: any) => String(t.tenant_id)));
      const orphanTenants: any[] = [];
      for (const u of usersRows) {
        const tid = String(u.tenant_id || '').trim();
        if (!tid || knownTenantIds.has(tid)) continue;
        knownTenantIds.add(tid);
        orphanTenants.push({
          tenant_id: tid,
          company_name: tid.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          plan_code: 'gold',
          status: 'TRIAL',
          owner_email: String(u.email || ''),
          created_at: u.created_at,
        });
      }

      const developers = [...tenantsRows, ...orphanTenants].map((t: any) => {
        const tUsers = usersRows.filter((u: any) => u.tenant_id === t.tenant_id);
        const ownerUser =
          tUsers.find((u: any) => u.role === 'DIREKSI') ||
          tUsers.find((u: any) => String(u.email || '').toLowerCase() === String(t.owner_email || '').toLowerCase()) ||
          tUsers[0];
        const tProjects = projectsRows.filter((p: any) => p.tenant_id === t.tenant_id);
        const projectIds = new Set(tProjects.map((p: any) => p.project_id));

        const mappedProjects = (tProjects.length > 0
          ? tProjects
          : [{ project_id: 'default', project_name: 'Proyek Utama', location_label: '-', city: '-', project_type: 'Mewah', total_units: 0 }]
        ).map((p: any, idx: number) => {
          const pUsers = tUsers.filter(
            (u: any) => u.project_id === p.project_id || (idx === 0 && (!u.project_id || !projectIds.has(u.project_id)))
          );
          return {
            id: String(p.project_id),
            name: String(p.project_name || p.project_id),
            location: String(p.location_label || p.city || '-'),
            totalUnits: Number(p.total_units || 0),
            type: /subsidi/i.test(String(p.project_type || ''))
              ? 'Subsidi'
              : /menengah/i.test(String(p.project_type || ''))
              ? 'Menengah'
              : 'Mewah',
            users: pUsers.map((u: any) => ({
              id: String(u.id),
              name: String(u.name || u.email),
              role: u.role,
              roleLabel: ROLE_LABELS[u.role] || String(u.role),
              email: String(u.email),
              phone: String(u.phone || '-'),
              status: u.is_active ? 'ACTIVE' : 'SUSPENDED',
              lastActive: u.updated_at ? new Date(u.updated_at).toLocaleDateString('id-ID') : 'Aktif',
            })),
          };
        });

        return {
          id: String(t.tenant_id),
          companyName: String(t.company_name || t.tenant_id),
          ownerName: String(ownerUser?.name || t.owner_email || '-'),
          ownerPhone: String(ownerUser?.phone || '-'),
          ownerEmail: String(t.owner_email || ownerUser?.email || '-'),
          plan: toPlan(t.plan_code),
          status: toStatus(t.status, Boolean(t.is_trial)),
          waGatewayStatus: 'CONNECTED' as const,
          projects: mappedProjects,
        };
      });

      sendJson(res, 200, { ok: true, developers });
      return;
    }

    if (pathname === '/api/superadmin/tenants/status' && req.method === 'PATCH') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Khusus Platform Superadmin.' });
        return;
      }
      const body = await readJsonBody(req);
      const targetTenantId = String(body.tenantId || '').trim();
      const nextStatus = String(body.status || '').trim().toUpperCase();
      if (!targetTenantId || !['ACTIVE', 'SUSPENDED'].includes(nextStatus)) {
        sendJson(res, 400, { ok: false, error: 'tenantId dan status (ACTIVE/SUSPENDED) wajib valid.' });
        return;
      }
      const updated = await sql`
        UPDATE sales_os.tenants
        SET status = ${nextStatus}, updated_at = NOW()
        WHERE tenant_id = ${targetTenantId}
        RETURNING tenant_id, company_name, plan_code, status, plan_expires_at
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Vendor/tenant tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        tenantId: targetTenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'TENANT',
        targetId: targetTenantId,
        afterData: { status: nextStatus },
      });
      sendJson(res, 200, { ok: true, tenant: updated[0] });
      return;
    }

    if (pathname === '/api/superadmin/preseed-tenant' && req.method === 'POST') {
      if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Khusus Platform Superadmin.' });
        return;
      }
      const body = await readJsonBody(req);
      const devName = String(body.devName || '').trim();
      const ownerName = String(body.ownerName || '').trim();
      const ownerPhone = String(body.ownerPhone || '').trim();
      const projectName = String(body.projectName || '').trim();
      const projectLocation = String(body.projectLocation || '').trim();
      const projectType = String(body.projectType || 'Menengah').trim();
      const totalUnit = Math.max(0, Math.round(Number(body.totalUnit || 0)));
      const gpsCoord = String(body.gpsCoord || '').trim();
      if (!devName || !ownerName || !ownerPhone || !projectName || !projectLocation) {
        sendJson(res, 400, { ok: false, error: 'Nama Developer, Owner, No. WA, Nama Proyek, dan Lokasi wajib diisi.' });
        return;
      }

      const tenantId = generateUniqueTenantId(devName);
      const projectId = await generateUniqueSlug(projectName);
      const phoneSlug = ownerPhone.replace(/\D/g, '').slice(-8) || Date.now().toString(36);
      const rawOwnerEmail = String(body.ownerEmail || '').trim().toLowerCase();
      const ownerEmail = rawOwnerEmail && rawOwnerEmail.includes('@')
        ? rawOwnerEmail
        : `owner.${phoneSlug}@${tenantId.replace(/_/g, '')}.dsos.id`;
      const tempPassword = `Dsos#${crypto.randomBytes(4).toString('hex')}`;
      const passwordHash = hashPassword(tempPassword);
      const clusterCoords = gpsCoord
        ? [{ namaCluster: 'Cluster Utama', koordinat: gpsCoord }]
        : [];

      await sql.begin(async (tx) => {
        await tx`
          INSERT INTO sales_os.tenants (tenant_id, company_name, plan_code, status, is_trial, owner_email, plan_expires_at)
          VALUES (${tenantId}, ${devName}, 'gold', 'ACTIVE', true, ${ownerEmail}, NOW() + INTERVAL '14 days')
        `;
        await tx`
          INSERT INTO sales_os.projects_registry (
            tenant_id, project_id, slug, project_name, developer_name, city, location_label, project_type, total_units, cluster_coords
          ) VALUES (
            ${tenantId}, ${projectId}, ${projectId}, ${projectName}, ${devName},
            ${projectLocation}, ${projectLocation}, ${projectType}, ${totalUnit},
            ${JSON.stringify(clusterCoords)}::jsonb
          )
        `;
        await tx`
          INSERT INTO sales_os.app_users (email, name, phone, role, tenant_id, project_id, password_hash, is_active)
          VALUES (${ownerEmail}, ${ownerName}, ${ownerPhone}, 'DIREKSI', ${tenantId}, ${projectId}, ${passwordHash}, true)
          ON CONFLICT (email) DO NOTHING
        `;
      });

      await fs.mkdir(getIsolatedStorageDir(tenantId, projectId), { recursive: true }).catch(() => {});
      await recordAuditLog({
        tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'TENANT_PRESEED',
        targetId: tenantId,
        afterData: { devName, projectName, ownerEmail, projectId, totalUnit },
      });

      sendJson(res, 201, {
        ok: true,
        tenantId,
        projectId,
        slug: projectId,
        ownerEmail,
        tempPassword,
      });
      return;
    }

    // F44: DEDUPLIKASI & MERGE LEAD GANDA (SM / ADMIN)
    if (pathname === '/api/leads/duplicates' && req.method === 'GET') {
      const rows = await sql`
        SELECT id, full_name, phone_wa, owner_se_name, owner_se_email, stage, unit_interest, created_at
        FROM sales_os.pipeline_leads
        WHERE tenant_id = ${user.tenantId} AND COALESCE(phone_wa, '') <> ''
        ORDER BY created_at DESC
        LIMIT 300
      `;
      const groups: Record<string, any[]> = {};
      for (const r of rows) {
        const norm = String(r.phone_wa).replace(/\D/g, '').replace(/^0/, '62');
        if (!norm) continue;
        groups[norm] = groups[norm] || [];
        groups[norm].push(r);
      }
      const duplicates = Object.entries(groups)
        .filter(([, list]) => list.length > 1)
        .map(([phoneKey, leads]) => ({ phoneKey, leads }));
      sendJson(res, 200, { ok: true, duplicates });
      return;
    }

    if (pathname === '/api/leads/merge' && req.method === 'POST') {
      if (!['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM/Admin yang dapat menggabungkan lead ganda.' });
        return;
      }
      const body = await readJsonBody(req);
      const primaryId = String(body.primaryId || '').trim();
      const duplicateId = String(body.duplicateId || '').trim();
      if (!primaryId || !duplicateId || primaryId === duplicateId) {
        sendJson(res, 400, { ok: false, error: 'primaryId dan duplicateId harus berbeda dan valid.' });
        return;
      }
      await sql`
        UPDATE sales_os.pipeline_leads
        SET notes = COALESCE(notes, '') || ${` [Merged duplicate ${duplicateId} by ${user.email}]`},
            updated_at = NOW()
        WHERE id = ${primaryId} AND tenant_id = ${user.tenantId}
      `;
      await sql`
        DELETE FROM sales_os.pipeline_leads
        WHERE id = ${duplicateId} AND tenant_id = ${user.tenantId}
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'LEAD',
        targetId: primaryId,
        summary: `${user.name} menggabungkan lead ganda ${duplicateId} ke ${primaryId}`,
      });
      sendJson(res, 200, { ok: true, primaryId, mergedOutId: duplicateId });
      return;
    }

    if (pathname === '/api/connectors/health' && req.method === 'GET') {
      if (!['IT', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya IT / Direksi / Superadmin yang dapat melihat health konektor.' });
        return;
      }
      sendJson(res, 200, { ok: true, connectors: [...getR1ConnectorsHealth(), ...getExtendedConnectorsHealth()] });
      return;
    }

    if (pathname === '/api/ops/service-work-order' && req.method === 'POST') {
      if (!['IT', 'ADMIN', 'SM', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin membuat work order layanan (S01-S18).' });
        return;
      }
      const body = await readJsonBody(req);
      const wo = createServiceWorkOrder({
        serviceId: String(body.serviceId || 'S01').toUpperCase(),
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        assignedOperator: String(body.assignedOperator || user.email),
        bookedHours: Number(body.bookedHours) || 8,
        isHandoverBootstrap: Boolean(body.isHandoverBootstrap),
      });
      if (!wo.ok) {
        sendJson(res, 400, { ok: false, error: wo.error });
        return;
      }
      const item = await createWorkspaceItem({
        tenantId: user.tenantId,
        projectId: wo.data.projectId,
        moduleKey: `SERVICE_${wo.data.serviceId}`,
        title: `${wo.data.serviceId} · ${wo.data.serviceName}`,
        status: wo.data.status,
        refId: wo.data.serviceId,
        payload: wo.data,
        createdBy: user.email,
      });
      sendJson(res, 201, { ok: true, item, workOrder: wo.data });
      return;
    }

    // M02 STRATEGI & KOMPETITOR (F08 STP, F09 7P/SWOT/Action Plan, F10 Competitor Watch)
    const M02_EDITOR_ROLES = new Set(['DIREKSI', 'SM', 'TL', 'ADMIN', 'DIGITAL_MARKETING', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT']);
    const M02_REVIEWER_ROLES = new Set(['DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT']);

    const runMeteredM02Save = async (params: {
      featureId: 'F08' | 'F09' | 'F10' | 'F16' | 'F17' | 'F22' | 'F23' | 'F24' | 'F26' | 'F28' | 'F29' | 'F30' | 'F34' | 'F35' | 'F36' | 'F37' | 'F38' | 'F39' | 'F40' | 'F41' | 'F42' | 'F44' | 'F45' | 'F46' | 'F53' | 'F54' | 'F58' | 'F59' | 'F60' | 'F63' | 'F65' | 'F70' | 'F71' | Final15FeatureId;
      moduleKey: string;
      projectId: string;
      title: string;
      status: string;
      refId: string | null;
      payload: Record<string, any>;
      units?: number;
      billableEventId: string;
    }) => {
      const rate = STANDARD_AIC_RATES[params.featureId] || 120;
      const amountAic = rate * Math.max(1, params.units || 1);
      const reserve = await reserveAicAtomic({
        tenantId: user.tenantId,
        billableEventId: params.billableEventId,
        featureId: params.featureId,
        amountAic,
        actorEmail: user.email,
        actorRole: user.role,
        reason: `${params.featureId} · ${params.title}`,
      });
      if (reserve.idempotentReplay) {
        const existing = await listWorkspaceItems({
          tenantId: user.tenantId,
          projectId: params.projectId,
          moduleKey: params.moduleKey,
        });
        const matched = existing.find((x: any) => x.payload?.billableEventId === params.billableEventId) || existing[0] || null;
        return { item: matched, aicCharged: 0, idempotentReplay: true, balanceAfter: reserve.balanceAfter };
      }
      try {
        const item = await createWorkspaceItem({
          tenantId: user.tenantId,
          projectId: params.projectId,
          moduleKey: params.moduleKey,
          title: params.title,
          status: params.status,
          refId: params.refId,
          payload: { ...params.payload, billableEventId: params.billableEventId, aicCharged: amountAic },
          createdBy: user.email,
        });
        const settled = await settleAicAtomic({
          tenantId: user.tenantId,
          billableEventId: params.billableEventId,
          actorEmail: user.email,
        });
        await appendAuditLog({
          tenantId: user.tenantId,
          actorEmail: user.email,
          actorRole: user.role,
          action: `${params.featureId}_CREATED`,
          resourceType: 'workspace_item',
          resourceId: String(item.id),
          after: { projectId: params.projectId, moduleKey: params.moduleKey, amountAic },
        });
        return { item, aicCharged: amountAic, idempotentReplay: false, balanceAfter: settled.balanceAfter };
      } catch (err) {
        await refundAicAtomic({
          tenantId: user.tenantId,
          billableEventId: params.billableEventId,
          actorEmail: user.email,
          reason: `Refund gagal simpan ${params.featureId}`,
        }).catch(() => {});
        throw err;
      }
    };

    if (pathname === '/api/m02/stp' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin membuat analisis STP (F08).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const validated = validateAndBuildStp({
        projectId,
        title: String(body.title || ''),
        segments: Array.isArray(body.segments) ? body.segments : [],
        priorityTargets: Array.isArray(body.priorityTargets) ? body.priorityTargets : [],
        exclusionRationale: Array.isArray(body.exclusionRationale) ? body.exclusionRationale : [],
        positioningStatement: String(body.positioningStatement || ''),
        evidenceRefs: Array.isArray(body.evidenceRefs) ? body.evidenceRefs : [],
      });
      if (!validated.ok) {
        sendJson(res, 400, { ok: false, error: validated.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F08-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F08',
          moduleKey: 'F08_STP_POSITIONING',
          projectId,
          title: validated.data.title,
          status: validated.data.reviewStatus,
          refId: 'F08-STP',
          payload: validated.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal menyimpan STP (F08).' });
      }
      return;
    }

    if (pathname === '/api/m02/stp/review' && req.method === 'PATCH') {
      if (!M02_REVIEWER_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM / Direksi / Superadmin yang dapat menyetujui STP (F08).' });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      const nextStatus = String(body.reviewStatus || '').trim().toUpperCase();
      if (!id || !['REVIEWED', 'APPROVED'].includes(nextStatus)) {
        sendJson(res, 400, { ok: false, error: 'id dan reviewStatus (REVIEWED/APPROVED) wajib valid.' });
        return;
      }
      const existingRows = await sql`
        SELECT * FROM sales_os.tenant_workspace_items
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId} AND module_key = 'F08_STP_POSITIONING'
        LIMIT 1
      `;
      if (existingRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Analisis STP tidak ditemukan atau beda tenant.' });
        return;
      }
      const prev = existingRows[0];
      const updated = await updateWorkspaceItem({
        tenantId: user.tenantId,
        id,
        status: nextStatus,
        payload: {
          ...(prev.payload || {}),
          reviewStatus: nextStatus,
          isAutomatedDecision: false,
          reviewedBy: user.email,
          reviewedAt: new Date().toISOString(),
        },
      });
      await appendAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorRole: user.role,
        action: `F08_${nextStatus}`,
        resourceType: 'workspace_item',
        resourceId: id,
      });
      sendJson(res, 200, { ok: true, item: updated });
      return;
    }

    if (pathname === '/api/m02/swot-action' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin membuat strategi 7P/SWOT (F09).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const validated = validateAndBuildSwotAction({
        projectId,
        title: String(body.title || ''),
        sevenP: body.sevenP || {
          product: '', price: '', place: '', promotion: '', people: '', process: '', physicalEvidence: '',
        },
        swot: body.swot || { strengths: [], weaknesses: [], opportunities: [], threats: [] },
        tows: body.tows || { so: [], wo: [], st: [], wt: [] },
        facts: Array.isArray(body.facts) ? body.facts : [],
        assumptions: Array.isArray(body.assumptions) ? body.assumptions : [],
        actionPlan: Array.isArray(body.actionPlan) ? body.actionPlan : [],
      });
      if (!validated.ok) {
        sendJson(res, 400, { ok: false, error: validated.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F09-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F09',
          moduleKey: 'F09_SWOT_ACTION',
          projectId,
          title: validated.data.title,
          status: 'ACTIVE',
          refId: 'F09-SWOT',
          payload: validated.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal menyimpan strategi 7P/SWOT (F09).' });
      }
      return;
    }

    if (pathname === '/api/m02/competitor-watch' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin menjalankan Competitor Watch (F10).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const listings = Array.isArray(body.listings) ? body.listings : [];
      if (listings.length === 0) {
        sendJson(res, 400, { ok: false, error: 'Minimal 1 listing kompetitor wajib dikirim.' });
        return;
      }
      const watchResult = normalizeAndQuarantineListings({ projectId, listings });
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F10-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F10',
          moduleKey: 'F10_COMPETITOR_WATCH',
          projectId,
          title: String(body.title || `Refresh Kompetitor (${watchResult.activeListings.length} aktif / ${watchResult.quarantinedListings.length} karantina)`),
          status: watchResult.quarantinedListings.length > 0 ? 'NEEDS_REVIEW' : 'ACTIVE',
          refId: 'F10-WATCH',
          payload: watchResult,
          units: watchResult.aicUnitsCharged,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, watchResult, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal menyimpan Competitor Watch (F10).' });
      }
      return;
    }

    // R2 GELOMBANG 1: KONTEN & SALES KIT (F16, F17, F22, F23, F24, F26)
    if (pathname === '/api/r2/f16/pitch-kit' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin membuat Pitch & Objection Kit (F16).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const validated = validateAndBuildPitchKit({
        projectId,
        title: String(body.title || ''),
        pitch30s: String(body.pitch30s || ''),
        pitch60s: String(body.pitch60s || ''),
        pitch180s: String(body.pitch180s || ''),
        objections: Array.isArray(body.objections) ? body.objections : [],
      });
      if (!validated.ok) {
        sendJson(res, 400, { ok: false, error: validated.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F16-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F16',
          moduleKey: 'F16_OBJECTION_KIT',
          projectId,
          title: validated.data.title,
          status: validated.data.escalatedCount > 0 ? 'NEEDS_REVIEW' : 'ACTIVE',
          refId: 'F16-KIT',
          payload: validated.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal menyimpan F16.' });
      }
      return;
    }

    if (pathname === '/api/r2/f17/unit-match' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const budgetMaxIdr = Number(body.budgetMaxIdr) || 1500000000;
      const minBedrooms = body.minBedrooms ? Number(body.minBedrooms) : undefined;
      const unitRows = await sql`
        SELECT unit_code, cluster_name, status, price_cash, bedrooms
        FROM sales_os.project_units
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
        LIMIT 100
      `;
      const units = unitRows.map((u: any) => ({
        unitCode: String(u.unit_code),
        clusterName: String(u.cluster_name || ''),
        status: String(u.status || 'AVAILABLE'),
        priceCashIdr: Number(u.price_cash || 0),
        bedrooms: Number(u.bedrooms || 2),
      }));
      const matched = matchPersonaToUnits({
        projectId,
        statedNeed: String(body.statedNeed || 'Hunian keluarga'),
        budgetMaxIdr,
        minBedrooms,
        units: Array.isArray(body.unitsOverride) && units.length === 0 ? body.unitsOverride : units,
      });
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F17-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F17',
          moduleKey: 'F17_UNIT_MATCH',
          projectId,
          title: `Match Unit: ${matched.statedNeed}`,
          status: 'ACTIVE',
          refId: 'F17-MATCH',
          payload: matched,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, matched, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal menjalankan F17.' });
      }
      return;
    }

    if (pathname === '/api/r2/f22/publish-queue' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin menjadwalkan publish (F22).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const idempotencyKey = String(req.headers['idempotency-key'] || body.idempotencyKey || `F22-${projectId}-${crypto.randomUUID()}`);
      const job = processPublishQueueJob({
        projectId,
        title: String(body.title || 'Konten Terjadwal'),
        channel: String(body.channel || 'Instagram'),
        scheduledAt: String(body.scheduledAt || new Date().toISOString()),
        approvedByHuman: Boolean(body.approvedByHuman),
        apiAvailable: body.apiAvailable !== false,
        idempotencyKey,
      });
      if (!job.ok) {
        sendJson(res, 400, { ok: false, error: job.error });
        return;
      }
      try {
        const result = await runMeteredM02Save({
          featureId: 'F22',
          moduleKey: 'F22_CONTENT_APPROVAL',
          projectId,
          title: job.data.title,
          status: job.data.status,
          refId: job.data.publishReceiptId || 'EXPORT_REMINDER',
          payload: job.data,
          billableEventId: idempotencyKey,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F22.' });
      }
      return;
    }

    if (pathname === '/api/r2/f23/attribution' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin membuat laporan atribusi (F23).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const periodDays = Math.max(1, Number(body.periodDays) || 30);
      const report = buildContentAttributionReport({
        projectId,
        periodDays,
        touches: Array.isArray(body.touches) ? body.touches : [],
      });
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F23-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F23',
          moduleKey: 'F23_CONTENT_ATTRIBUTION',
          projectId,
          title: `Atribusi Konten ${periodDays} Hari`,
          status: 'ACTIVE',
          refId: 'F23-ATTR',
          payload: report,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, report, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F23.' });
      }
      return;
    }

    if (pathname === '/api/r2/f24/asset-rights' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin memeriksa hak aset (F24).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const evaluated = evaluateAssetRights({
        assetName: String(body.assetName || 'Aset Promo'),
        hasLicense: Boolean(body.hasLicense),
        hasModelConsent: Boolean(body.hasModelConsent),
        hasBrandLabel: Boolean(body.hasBrandLabel),
        expiresAt: body.expiresAt ? String(body.expiresAt) : undefined,
        revoked: Boolean(body.revoked),
      });
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F24-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F24',
          moduleKey: 'F24_ASSET_RIGHTS',
          projectId,
          title: evaluated.assetName,
          status: evaluated.status,
          refId: evaluated.auditReason,
          payload: evaluated,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, evaluated, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F24.' });
      }
      return;
    }

    if (pathname === '/api/r2/f26/video-template' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin membuat video template (F26).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const validated = validateVideoTemplate({
        projectId,
        title: String(body.title || 'Video Template 30s'),
        durationSeconds: Number(body.durationSeconds) || 30,
        licensedFootage: Boolean(body.licensedFootage),
        subtitlesVerified: Boolean(body.subtitlesVerified),
        isFakeRealTour: Boolean(body.isFakeRealTour),
        subtitlePriceLabel: body.subtitlePriceLabel ? String(body.subtitlePriceLabel) : undefined,
      });
      if (!validated.ok) {
        sendJson(res, 400, { ok: false, error: validated.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F26-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F26',
          moduleKey: 'F26_VIDEO_TEMPLATE',
          projectId,
          title: validated.data.title,
          status: 'ACTIVE',
          refId: 'F26-VIDEO',
          payload: validated.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F26.' });
      }
      return;
    }

    // R2 GELOMBANG 2: CRM, AKUISISI & LAPANGAN (F37, F44, F45, F46, F63, F65, F71)
    if (pathname === '/api/r2/f37/acquisition-plan' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin membuat acquisition plan (F37).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const plan = buildAcquisitionPlan({
        projectId,
        availableStock: Number(body.availableStock) || 0,
        channels: Array.isArray(body.channels) ? body.channels : [],
      });
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F37-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F37',
          moduleKey: 'F37_ACQUISITION_PLAN',
          projectId,
          title: String(body.title || `Rencana Akuisisi 30 Hari (${plan.projectedLeads} proyeksi lead)`),
          status: 'ACTIVE',
          refId: 'F37-PLAN',
          payload: plan,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, plan, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F37.' });
      }
      return;
    }

    if (pathname === '/api/r2/f44/dedup-merge' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin dedup/merge kontak (F44).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const dedup = deduplicateAndMergeContacts(Array.isArray(body.records) ? body.records : []);
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F44-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F44',
          moduleKey: 'F44_DEDUP_MERGE',
          projectId,
          title: `Dedup ${dedup.totalInputRecords} record (${dedup.conflictCount} konflik)`,
          status: dedup.conflictCount > 0 ? 'NEEDS_REVIEW' : 'ACTIVE',
          refId: 'F44-DEDUP',
          payload: dedup,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, dedup, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F44.' });
      }
      return;
    }

    if (pathname === '/api/r2/f45/bant' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const bant = evaluateBantFit({
        leadId: String(body.leadId || 'lead-1'),
        budget: body.budget || {},
        authority: body.authority || {},
        need: body.need || {},
        timeline: body.timeline || {},
        manualOverrideScore: typeof body.manualOverrideScore === 'number' ? body.manualOverrideScore : undefined,
        usedSensitiveAttribute: Boolean(body.usedSensitiveAttribute),
      });
      if (!bant.ok) {
        sendJson(res, 400, { ok: false, error: bant.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F45-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F45',
          moduleKey: 'F45_BANT_QUALIFICATION',
          projectId,
          title: `BANT ${bant.data.leadId} (Skor ${bant.data.finalScore})`,
          status: 'ACTIVE',
          refId: bant.data.leadId,
          payload: bant.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F45.' });
      }
      return;
    }

    if (pathname === '/api/r2/f46/round-robin' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin round-robin assignment (F46).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const assigned = assignLeadRoundRobinSla({
        leadId: String(body.leadId || 'lead-1'),
        previousOwners: Array.isArray(body.previousOwners) ? body.previousOwners : [],
        candidates: Array.isArray(body.candidates) ? body.candidates : [],
        slaTimeoutMinutes: Number(body.slaTimeoutMinutes) || 30,
      });
      if (!assigned.ok) {
        sendJson(res, 400, { ok: false, error: assigned.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F46-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F46',
          moduleKey: 'F46_ROUND_ROBIN_RULE',
          projectId,
          title: `Assign ${assigned.data.leadId} -> ${assigned.data.assignedTo}`,
          status: 'ACTIVE',
          refId: assigned.data.assignedTo,
          payload: assigned.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F46.' });
      }
      return;
    }

    if (pathname === '/api/r2/f63/checkin-summary' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const summary = summarizeFieldCheckins(Array.isArray(body.events) ? body.events : []);
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F63-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F63',
          moduleKey: 'F63_FIELD_EVIDENCE',
          projectId,
          title: `Ringkasan Check-in (${summary.acceptedCount} valid / ${summary.rejectedCount} ditolak)`,
          status: summary.rejectedCount > 0 ? 'NEEDS_REVIEW' : 'ACTIVE',
          refId: 'F63-SUMMARY',
          payload: summary,
          units: summary.summaryUnits,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, summary, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F63.' });
      }
      return;
    }

    if (pathname === '/api/r2/f65/roleplay-cert' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const cert = evaluateRoleplayCertification({
        seEmail: String(body.seEmail || user.email),
        durationMinutes: Number(body.durationMinutes) || 8,
        factAccuracyScore: Number(body.factAccuracyScore) || 0,
        ethicsCompliance: body.ethicsCompliance !== false,
        newPriceVersionDetected: Boolean(body.newPriceVersionDetected),
      });
      if (!cert.ok) {
        sendJson(res, 400, { ok: false, error: cert.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F65-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F65',
          moduleKey: 'F65_SE_CERTIFICATION',
          projectId,
          title: `Sertifikasi ${cert.data.seEmail} (${cert.data.certified ? 'LULUS' : 'ULANG'})`,
          status: cert.data.certified ? 'ACTIVE' : 'NEEDS_REVIEW',
          refId: cert.data.seEmail,
          payload: cert.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F65.' });
      }
      return;
    }

    if (pathname === '/api/r2/f71/booking-hold' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const webhookEventId = String(req.headers['idempotency-key'] || body.webhookEventId || '');
      const hold = validateBookingHoldConfirmation({
        unitCode: String(body.unitCode || 'A-01'),
        holdFormSigned: Boolean(body.holdFormSigned),
        termsAccepted: Boolean(body.termsAccepted),
        paymentVerifiedByGateway: Boolean(body.paymentVerifiedByGateway),
        screenshotOnly: Boolean(body.screenshotOnly),
        webhookEventId,
      });
      if (!hold.ok) {
        sendJson(res, 400, { ok: false, error: hold.error });
        return;
      }
      try {
        const result = await runMeteredM02Save({
          featureId: 'F71',
          moduleKey: 'F71_BOOKING_HOLD',
          projectId,
          title: `Booking Hold Unit ${hold.data.unitCode}`,
          status: hold.data.status,
          refId: hold.data.unitCode,
          payload: hold.data,
          billableEventId: hold.data.webhookEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F71.' });
      }
      return;
    }

    // GELOMBANG 3: IKLAN RESMI & COACHING QA (F38, F39, F40, F41, F53)
    if (pathname === '/api/r3/f38/ad-launch' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin meluncurkan kampanye iklan (F38).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const launched = launchOfficialCampaign({
        projectId,
        campaignName: String(body.campaignName || 'Kampanye Resmi'),
        officialAccountVerified: Boolean(body.officialAccountVerified),
        budgetApproved: Boolean(body.budgetApproved),
        dailySpendIdr: Number(body.dailySpendIdr) || 0,
        serverCapDailyIdr: Number(body.serverCapDailyIdr) || 500000,
        tokenActive: body.tokenActive !== false,
        adSetsCount: Number(body.adSetsCount) || 1,
      });
      if (!launched.ok) {
        sendJson(res, 400, { ok: false, error: launched.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F38-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F38',
          moduleKey: 'F38_AD_LAUNCHER',
          projectId,
          title: launched.data.campaignName,
          status: launched.data.status,
          refId: 'F38-AD',
          payload: launched.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F38.' });
      }
      return;
    }

    if (pathname === '/api/r3/f39/bid-optimizer' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin evaluasi bid/pacing (F39).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const evalRes = evaluateBidPacingOptimizer({
        accountId: String(body.accountId || 'ACC-01'),
        cpqlIdr: Number(body.cpqlIdr) || 150000,
        siteVisitCount: Number(body.siteVisitCount) || 10,
        seCapacityRemaining: Number(body.seCapacityRemaining) ?? 5,
        proposedDeltaPct: Number(body.proposedDeltaPct) || 0,
        maxCorridorPct: body.maxCorridorPct ? Number(body.maxCorridorPct) : 20,
      });
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F39-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F39',
          moduleKey: 'F39_BID_OPTIMIZER',
          projectId,
          title: `Pacing ${evalRes.accountId} (${evalRes.action})`,
          status: evalRes.requiresHumanApproval ? 'NEEDS_REVIEW' : 'ACTIVE',
          refId: evalRes.accountId,
          payload: evalRes,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, evalRes, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F39.' });
      }
      return;
    }

    if (pathname === '/api/r3/f40/search-demand' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin mengelola search demand (F40).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const validated = validateSearchDemandCluster({
        projectId,
        clusterName: String(body.clusterName || 'Cluster Pencarian Rumah'),
        keywords: Array.isArray(body.keywords) ? body.keywords : [],
        negativeKeywords: Array.isArray(body.negativeKeywords) ? body.negativeKeywords : [],
        landingPageUrl: String(body.landingPageUrl || ''),
        trackingPixelId: String(body.trackingPixelId || ''),
        housingPolicyCompliant: Boolean(body.housingPolicyCompliant),
      });
      if (!validated.ok) {
        sendJson(res, 400, { ok: false, error: validated.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F40-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F40',
          moduleKey: 'F40_SEARCH_DEMAND',
          projectId,
          title: validated.data.clusterName,
          status: 'ACTIVE',
          refId: 'F40-SEM',
          payload: validated.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F40.' });
      }
      return;
    }

    if (pathname === '/api/r3/f41/retargeting-suppression' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin refresh retargeting (F41).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const resSup = buildRetargetingSuppressionList({
        projectId,
        audienceName: String(body.audienceName || 'Retargeting Q4'),
        authorizedAudienceOnly: Boolean(body.authorizedAudienceOnly),
        leads: Array.isArray(body.leads) ? body.leads : [],
      });
      if (!resSup.ok) {
        sendJson(res, 400, { ok: false, error: resSup.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F41-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F41',
          moduleKey: 'F41_RETARGETING_SUPPRESSION',
          projectId,
          title: `${resSup.data.audienceName} (${resSup.data.eligibleIds.length} aktif / ${resSup.data.suppressedIds.length} suppressed)`,
          status: 'ACTIVE',
          refId: 'F41-AUD',
          payload: resSup.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F41.' });
      }
      return;
    }

    if (pathname === '/api/r3/f53/qa-coaching' && req.method === 'POST') {
      if (!M02_REVIEWER_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM / Direksi / Superadmin yang dapat melakukan adjudikasi QA (F53).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const qa = auditConversationQuality({
        seEmail: String(body.seEmail || 'raka@andara.id'),
        sampleTranscripts: Array.isArray(body.sampleTranscripts) ? body.sampleTranscripts : [],
        aiScore: Number(body.aiScore) || 0,
        humanAdjudicatedBy: String(body.humanAdjudicatedBy || user.email),
        coachingNotes: String(body.coachingNotes || ''),
      });
      if (!qa.ok) {
        sendJson(res, 400, { ok: false, error: qa.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F53-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F53',
          moduleKey: 'F53_QA_COACHING',
          projectId,
          title: `QA Coaching ${qa.data.seEmail} (Skor ${qa.data.aiScore})`,
          status: 'ACTIVE',
          refId: qa.data.seEmail,
          payload: qa.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F53.' });
      }
      return;
    }

    // GELOMBANG 4: KREATIF, WEB, APPOINTMENT & MARGIN (F28, F29, F34, F35, F58, F59, F70)
    if (pathname === '/api/r3/f28/voiceover' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin voiceover (F28).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const vo = validateVoiceoverLocalization({
        projectId,
        title: String(body.title || 'Voiceover Promo'),
        language: String(body.language || 'id-ID'),
        durationMinutes: Number(body.durationMinutes) || 1,
        voiceConsentVerified: Boolean(body.voiceConsentVerified),
        isUnauthorizedVoiceClone: Boolean(body.isUnauthorizedVoiceClone),
        priceTermsVerified: Boolean(body.priceTermsVerified),
      });
      if (!vo.ok) {
        sendJson(res, 400, { ok: false, error: vo.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F28-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F28',
          moduleKey: 'F28_VOICEOVER',
          projectId,
          title: vo.data.title,
          status: 'ACTIVE',
          refId: 'F28-VO',
          payload: vo.data,
          units: vo.data.durationMinutes,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F28.' });
      }
      return;
    }

    if (pathname === '/api/r3/f29/brand-qa' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin Brand QA (F29).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const qa = evaluateCreativeBrandQa({
        assetName: String(body.assetName || 'Aset Promo'),
        reviewerName: String(body.reviewerName || user.email),
        logoOk: Boolean(body.logoOk),
        colorContrastOk: Boolean(body.colorContrastOk),
        safeAreaOk: Boolean(body.safeAreaOk),
        spellingOk: Boolean(body.spellingOk),
        priceMatchOk: Boolean(body.priceMatchOk),
      });
      if (!qa.ok) {
        sendJson(res, 400, { ok: false, error: qa.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F29-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F29',
          moduleKey: 'F29_BRAND_QA',
          projectId,
          title: `${qa.data.assetName} (${qa.data.status})`,
          status: qa.data.status,
          refId: 'F29-QA',
          payload: qa.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F29.' });
      }
      return;
    }

    if (pathname === '/api/r3/f34/local-seo' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin Local SEO (F34).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const seo = validateLocalSeoWorkflow({
        projectId,
        profileName: String(body.profileName || 'Google Business Profile'),
        napConsistent: Boolean(body.napConsistent),
        schemaValid: Boolean(body.schemaValid),
        indexable: Boolean(body.indexable),
        ownershipVerified: Boolean(body.ownershipVerified),
        isFakeLocationOrReview: Boolean(body.isFakeLocationOrReview),
      });
      if (!seo.ok) {
        sendJson(res, 400, { ok: false, error: seo.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F34-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F34',
          moduleKey: 'F34_LOCAL_SEO',
          projectId,
          title: seo.data.profileName,
          status: seo.data.status,
          refId: 'F34-SEO',
          payload: seo.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F34.' });
      }
      return;
    }

    if (pathname === '/api/r3/f35/cro-experiment' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin eksperimen CRO (F35).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const cro = buildCroExperiment({
        projectId,
        experimentName: String(body.experimentName || 'CRO Hero Form'),
        variantA: String(body.variantA || 'Form Singkat'),
        variantB: String(body.variantB || 'Form + Simulasi KPR'),
        primaryMetric: String(body.primaryMetric || 'Submit Rate'),
        stopRule: String(body.stopRule || '14 hari atau 500 sesi'),
        randomized: Boolean(body.randomized),
        keyboardAccessible: Boolean(body.keyboardAccessible),
        formErrorAccessible: Boolean(body.formErrorAccessible),
      });
      if (!cro.ok) {
        sendJson(res, 400, { ok: false, error: cro.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F35-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F35',
          moduleKey: 'F35_CRO_EXPERIMENT',
          projectId,
          title: cro.data.experimentName,
          status: 'ACTIVE',
          refId: 'F35-CRO',
          payload: cro.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F35.' });
      }
      return;
    }

    if (pathname === '/api/r3/f58/reminder' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const rem = processAppointmentReminder({
        appointmentId: String(body.appointmentId || 'APT-1'),
        timezone: String(body.timezone || 'Asia/Jakarta'),
        hasConsent: Boolean(body.hasConsent),
        suppressed: Boolean(body.suppressed),
        noShowCount: Number(body.noShowCount) || 0,
      });
      if (!rem.ok) {
        sendJson(res, 400, { ok: false, error: rem.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F58-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F58',
          moduleKey: 'F58_REMINDER_RESCHEDULE',
          projectId,
          title: `Reminder ${rem.data.appointmentId} (${rem.data.status})`,
          status: rem.data.status,
          refId: rem.data.appointmentId,
          payload: rem.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F58.' });
      }
      return;
    }

    if (pathname === '/api/r3/f59/virtual-tour' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const vt = scheduleVirtualTour({
        projectId,
        hostName: String(body.hostName || 'Raka SE'),
        locationName: String(body.locationName || 'Show Unit The Park'),
        agenda: String(body.agenda || 'Tour ruang tamu & legalitas'),
        recordingConsent: Boolean(body.recordingConsent),
        isPreRecorded: Boolean(body.isPreRecorded),
      });
      if (!vt.ok) {
        sendJson(res, 400, { ok: false, error: vt.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F59-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F59',
          moduleKey: 'F59_VIRTUAL_TOUR',
          projectId,
          title: `Virtual Tour · ${vt.data.locationName}`,
          status: vt.data.sessionLabel,
          refId: 'F59-VT',
          payload: vt.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F59.' });
      }
      return;
    }

    if (pathname === '/api/r3/f70/discount-approval' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const prop = evaluateDiscountMarginProposal({
        quoteId: String(body.quoteId || 'Q-001'),
        listPriceIdr: Number(body.listPriceIdr) || 1000000000,
        floorPriceIdr: Number(body.floorPriceIdr) || 950000000,
        proposedPriceIdr: Number(body.proposedPriceIdr) || 960000000,
        usedPreviousApprovalForNewQuote: Boolean(body.usedPreviousApprovalForNewQuote),
      });
      if (!prop.ok) {
        sendJson(res, 400, { ok: false, error: prop.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F70-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F70',
          moduleKey: 'F70_DISCOUNT_APPROVAL',
          projectId,
          title: `Diskon ${prop.data.quoteId} (${prop.data.discountPct}% -> ${prop.data.requiredApproverRole})`,
          status: prop.data.status,
          refId: prop.data.quoteId,
          payload: prop.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F70.' });
      }
      return;
    }

    // GELOMBANG 5: R4 SKALABILITAS & OTOMASI LANJUT (F30, F36, F42, F54, F60)
    if (pathname === '/api/r4/f30/bulk-creative' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin bulk creative (F30).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const batch = runBulkCreativeBatch({
        projectId,
        concurrencyLimit: Number(body.concurrencyLimit) || 5,
        items: Array.isArray(body.items) ? body.items : [],
      });
      if (!batch.ok) {
        sendJson(res, 400, { ok: false, error: batch.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F30-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F30',
          moduleKey: 'F30_BULK_CREATIVE',
          projectId,
          title: `Bulk Creative (${batch.data.succeededCount} ok / ${batch.data.failedCount} gagal)`,
          status: batch.data.failedCount > 0 ? 'NEEDS_REVIEW' : 'ACTIVE',
          refId: 'F30-BULK',
          payload: batch.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F30.' });
      }
      return;
    }

    if (pathname === '/api/r4/f36/multi-web' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin multi-project web deploy (F36).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const dep = deployMultiProjectWebBatch({
        tenantId: user.tenantId,
        sites: Array.isArray(body.sites) ? body.sites : [],
      });
      if (!dep.ok) {
        sendJson(res, 400, { ok: false, error: dep.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F36-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F36',
          moduleKey: 'F36_MULTI_WEB',
          projectId,
          title: `Multi-Web Deploy (${dep.data.results.length} situs)`,
          status: 'ACTIVE',
          refId: 'F36-WEB',
          payload: dep.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F36.' });
      }
      return;
    }

    if (pathname === '/api/r4/f42/portfolio-budget' && req.method === 'POST') {
      if (!M02_REVIEWER_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM / Direksi / Superadmin yang dapat simulasi portofolio (F42).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const sim = simulatePortfolioBudgetAllocation({
        hasCrossProjectPermission: Boolean(body.hasCrossProjectPermission),
        projects: Array.isArray(body.projects) ? body.projects : [],
      });
      if (!sim.ok) {
        sendJson(res, 400, { ok: false, error: sim.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F42-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F42',
          moduleKey: 'F42_PORTFOLIO_BUDGET',
          projectId,
          title: `Simulasi Budget Portofolio (${sim.data.projects.length} proyek)`,
          status: sim.data.status,
          refId: 'F42-PORTFOLIO',
          payload: sim.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F42.' });
      }
      return;
    }

    if (pathname === '/api/r4/f54/voice-qualifier' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const vq = validateOptInAiVoiceQualifier({
        planCode: (body.planCode || 'diamond') as any,
        leadId: String(body.leadId || 'LEAD-1'),
        voiceOptIn: Boolean(body.voiceOptIn),
        aiIdentityDisclosed: Boolean(body.aiIdentityDisclosed),
        withinQuietHoursAllowed: Boolean(body.withinQuietHoursAllowed),
        recordingConsent: Boolean(body.recordingConsent),
        durationMinutes: Number(body.durationMinutes) || 1,
      });
      if (!vq.ok) {
        sendJson(res, 400, { ok: false, error: vq.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F54-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F54',
          moduleKey: 'F54_VOICE_QUALIFIER',
          projectId,
          title: `Voice Qualifier ${vq.data.leadId} (${vq.data.durationMinutes} mnt)`,
          status: 'ACTIVE',
          refId: vq.data.leadId,
          payload: vq.data,
          units: vq.data.durationMinutes,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F54.' });
      }
      return;
    }

    if (pathname === '/api/r4/f60/lifecycle-reactivation' && req.method === 'POST') {
      if (!M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Role tidak memiliki izin reaktivasi lifecycle (F60).' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const coh = buildLifecycleReactivationCohort({
        projectId,
        cohortName: String(body.cohortName || 'Cohort Q4'),
        holdoutPct: Number(body.holdoutPct) || 0,
        stopRule: String(body.stopRule || ''),
        leads: Array.isArray(body.leads) ? body.leads : [],
      });
      if (!coh.ok) {
        sendJson(res, 400, { ok: false, error: coh.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `F60-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId: 'F60',
          moduleKey: 'F60_LIFECYCLE_REACTIVATION',
          projectId,
          title: `${coh.data.cohortName} (${coh.data.eligibleIds.length} eligible / ${coh.data.excludedIds.length} excluded)`,
          status: 'ACTIVE',
          refId: 'F60-COHORT',
          payload: coh.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || 'Gagal memproses F60.' });
      }
      return;
    }

    // FINAL 15 FEATURES UNIFIED METERED ENDPOINT (F72, F73, F76-F78, F81-F84, F87-F89, F94-F96)
    if (pathname === '/api/features/execute' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const featureId = String(body.featureId || '').trim().toUpperCase() as Final15FeatureId;
      const meta = FINAL_15_META[featureId];
      if (!meta) {
        sendJson(res, 400, { ok: false, error: 'featureId tidak valid atau tidak terdaftar.' });
        return;
      }
      if (['F72', 'F76', 'F77', 'F81', 'F88', 'F94', 'F95', 'F96'].includes(featureId) && !M02_EDITOR_ROLES.has(user.role)) {
        sendJson(res, 403, { ok: false, error: `Role tidak memiliki izin menjalankan ${featureId}.` });
        return;
      }
      const projectId = String(body.projectId || 'the-park-sukoharjo').trim();
      const executed = executeFinal15Feature(featureId, body.input || body);
      if (!executed.ok) {
        sendJson(res, 400, { ok: false, error: executed.error });
        return;
      }
      const billableEventId = String(req.headers['idempotency-key'] || body.billableEventId || `${featureId}-${projectId}-${crypto.randomUUID()}`);
      try {
        const result = await runMeteredM02Save({
          featureId,
          moduleKey: meta.moduleKey,
          projectId,
          title: executed.title,
          status: executed.status,
          refId: featureId,
          payload: executed.data,
          billableEventId,
        });
        sendJson(res, 201, { ok: true, ...result });
      } catch (err: any) {
        const isAic = String(err?.message || '').includes('INSUFFICIENT_AIC');
        sendJson(res, isAic ? 402 : 500, { ok: false, error: err?.message || `Gagal memproses ${featureId}.` });
      }
      return;
    }

    // GENERIC WORKSPACE CRUD (F08-F10, F16, F22/F24, F46, F58, F65, F71, F73, F76, F81-F83) + RANTAI GANDENGAN
    if (pathname === '/api/workspace-items' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || 'the-park-sukoharjo');
      const moduleKey = String(parsedUrl.searchParams.get('moduleKey') || '').trim();
      if (!moduleKey) {
        sendJson(res, 400, { ok: false, error: 'moduleKey wajib diisi.' });
        return;
      }
      const items = await listWorkspaceItems({ tenantId: user.tenantId, projectId, moduleKey });
      sendJson(res, 200, { ok: true, items });
      return;
    }

    if (pathname === '/api/workspace-items' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || 'the-park-sukoharjo');
      const moduleKey = String(body.moduleKey || '').trim();
      const title = String(body.title || '').trim();
      if (!moduleKey || !title) {
        sendJson(res, 400, { ok: false, error: 'moduleKey dan title wajib diisi.' });
        return;
      }
      const item = await createWorkspaceItem({
        tenantId: user.tenantId,
        projectId,
        moduleKey,
        title,
        status: body.status ? String(body.status) : undefined,
        refId: body.refId ? String(body.refId) : null,
        payload: body.payload && typeof body.payload === 'object' ? body.payload : {},
        createdBy: user.email,
      });
      sendJson(res, 201, { ok: true, item });
      return;
    }

    if (pathname === '/api/workspace-items' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'id wajib diisi.' });
        return;
      }
      const item = await updateWorkspaceItem({
        tenantId: user.tenantId,
        id,
        title: body.title !== undefined ? String(body.title) : undefined,
        status: body.status !== undefined ? String(body.status) : undefined,
        payload: body.payload && typeof body.payload === 'object' ? body.payload : undefined,
      });
      if (!item) {
        sendJson(res, 404, { ok: false, error: 'Item tidak ditemukan atau beda tenant.' });
        return;
      }
      sendJson(res, 200, { ok: true, item });
      return;
    }

    if (pathname === '/api/workspace-items' && req.method === 'DELETE') {
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'id wajib diisi.' });
        return;
      }
      const deleted = await deleteWorkspaceItem({ tenantId: user.tenantId, id });
      sendJson(res, deleted ? 200 : 404, { ok: deleted });
      return;
    }

    if (pathname === '/api/couplings/dispute' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const creatorOrBrokerCode = String(body.creatorOrBrokerCode || '').trim().toUpperCase();
      const reason = String(body.reason || 'Klaim sengketa komisi').trim();
      if (!creatorOrBrokerCode) {
        sendJson(res, 400, { ok: false, error: 'creatorOrBrokerCode wajib diisi.' });
        return;
      }
      const resDispute = await createDisputeAndHoldCommission({
        tenantId: user.tenantId,
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        creatorOrBrokerCode,
        reason,
        actorEmail: user.email,
      });
      sendJson(res, 201, { ok: true, ...resDispute });
      return;
    }

    if (pathname === '/api/couplings/event-rsvp' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const guestName = String(body.guestName || '').trim();
      const guestPhone = String(body.guestPhone || '').trim();
      if (!guestName || !guestPhone) {
        sendJson(res, 400, { ok: false, error: 'Nama & WhatsApp peserta wajib diisi.' });
        return;
      }
      const assignedSe = await pickNextRoundRobinSe({
        tenantId: user.tenantId,
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        fallbackEmails: SE_EMAILS,
      });
      const rsvp = await registerEventRsvpToLead({
        tenantId: user.tenantId,
        projectId: String(body.projectId || 'the-park-sukoharjo'),
        eventId: String(body.eventId || 'open-house'),
        eventTitle: String(body.eventTitle || 'Open House Proyek'),
        guestName,
        guestPhone,
        assignedSe,
      });
      sendJson(res, 201, { ok: true, assignedSe, ...rsvp });
      return;
    }

    // KELAYAKAN AFTER-SALES
    const AFTER_SALES_ROLES = ['SE', 'TL', 'SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'];
    const AFTER_SALES_VERIFIER_ROLES = ['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'];
    const isUuidStr = (value: string) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

    if (pathname === '/api/after-sales/eligibility' && req.method === 'GET') {
      if (!AFTER_SALES_ROLES.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Kelayakan after-sales hanya untuk tim internal developer.' });
        return;
      }
      const leadId = String(parsedUrl.searchParams.get('leadId') || '').trim();
      const unitId = String(parsedUrl.searchParams.get('unitId') || '').trim();
      if (!isUuidStr(leadId) || !isUuidStr(unitId)) {
        sendJson(res, 400, { ok: false, error: 'leadId dan unitId wajib valid.' });
        return;
      }
      const [leadRows, unitRows] = await Promise.all([
        sql`SELECT id FROM sales_os.pipeline_leads WHERE id = ${leadId}::uuid AND tenant_id = ${user.tenantId} LIMIT 1`,
        sql`SELECT id, unit_code, project_id, cluster FROM sales_os.project_units WHERE id = ${unitId}::uuid AND tenant_id = ${user.tenantId} LIMIT 1`,
      ]);
      if (leadRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan pada tenant ini.' });
        return;
      }
      if (unitRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Unit tidak ditemukan pada tenant ini.' });
        return;
      }
      const unit = unitRows[0] as any;
      const eligibilityRows = await sql`
        SELECT * FROM sales_os.after_sales_eligibility
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}::uuid AND unit_id = ${unitId}::uuid
        LIMIT 1
      `;
      const paidRows: any[] = await sql`
        SELECT COUNT(*)::int AS paid_count, MAX(paid_at)::text AS last_paid_at
        FROM sales_os.payment_invoices
        WHERE tenant_id = ${user.tenantId}
          AND lead_id = ${leadId}::uuid
          AND unit_code = ${String(unit.unit_code)}
          AND status = 'PAID'
      `.catch(() => [{ paid_count: 0, last_paid_at: null }]);
      sendJson(res, 200, {
        ok: true,
        eligibility: eligibilityRows[0] || null,
        unit: {
          id: String(unit.id),
          unitCode: String(unit.unit_code),
          cluster: String(unit.cluster || ''),
          projectId: String(unit.project_id),
        },
        paymentEvidence: {
          paidInvoiceCount: Number(paidRows[0]?.paid_count || 0),
          lastPaidAt: paidRows[0]?.last_paid_at ? String(paidRows[0].last_paid_at) : null,
        },
      });
      return;
    }

    if (pathname === '/api/after-sales/eligibility' && req.method === 'POST') {
      if (!AFTER_SALES_VERIFIER_ROLES.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya SM, Admin, Direksi, atau IT yang dapat memverifikasi kelayakan after-sales.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const unitId = String(body.unitId || '').trim();
      if (!isUuidStr(leadId) || !isUuidStr(unitId)) {
        sendJson(res, 400, { ok: false, error: 'leadId dan unitId wajib valid.' });
        return;
      }
      const rawMethod = String(body.paymentMethod || 'LAINNYA').trim().toUpperCase();
      const paymentMethod = ['CASH_KERAS', 'CASH_TEMPO', 'KPR', 'LAINNYA'].includes(rawMethod) ? rawMethod : 'LAINNYA';
      const [leadRows, unitRows] = await Promise.all([
        sql`SELECT id FROM sales_os.pipeline_leads WHERE id = ${leadId}::uuid AND tenant_id = ${user.tenantId} LIMIT 1`,
        sql`SELECT id, unit_code, project_id FROM sales_os.project_units WHERE id = ${unitId}::uuid AND tenant_id = ${user.tenantId} LIMIT 1`,
      ]);
      if (leadRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan pada tenant ini.' });
        return;
      }
      if (unitRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Unit tidak ditemukan pada tenant ini.' });
        return;
      }
      const unit = unitRows[0] as any;
      const projectId = String(body.projectId || unit.project_id || '').trim();
      if (!projectId || projectId !== String(unit.project_id)) {
        sendJson(res, 400, { ok: false, error: 'Unit bukan milik proyek yang dipilih.' });
        return;
      }
      const existingRows = await sql`
        SELECT id FROM sales_os.after_sales_eligibility
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}::uuid AND unit_id = ${unitId}::uuid
        LIMIT 1
      `;
      const eligible = body.eligible === true;
      const akadVerified = body.akadVerified === true;
      const paymentVerified = body.paymentToDeveloperVerified === true;
      const handoverVerified = body.handoverVerified === true;
      const notes = String(body.notes || '').trim().slice(0, 2000);
      const rows = await sql`
        INSERT INTO sales_os.after_sales_eligibility (
          tenant_id, project_id, lead_id, unit_id, payment_method,
          akad_verified, payment_to_developer_verified, handover_verified,
          eligible, notes, verified_by, verified_at
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${leadId}::uuid, ${unitId}::uuid, ${paymentMethod},
          ${akadVerified}, ${paymentVerified}, ${handoverVerified},
          ${eligible}, ${notes}, ${user.email}, NOW()
        )
        ON CONFLICT (tenant_id, lead_id, unit_id) DO UPDATE SET
          project_id = EXCLUDED.project_id,
          payment_method = EXCLUDED.payment_method,
          akad_verified = EXCLUDED.akad_verified,
          payment_to_developer_verified = EXCLUDED.payment_to_developer_verified,
          handover_verified = EXCLUDED.handover_verified,
          eligible = EXCLUDED.eligible,
          notes = EXCLUDED.notes,
          verified_by = EXCLUDED.verified_by,
          verified_at = NOW(),
          updated_at = NOW()
        RETURNING *
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: existingRows.length ? 'UPDATE' : 'CREATE',
        targetEntity: 'AFTER_SALES_ELIGIBILITY',
        targetId: String(rows[0]?.id || unitId),
        summary: eligible ? 'Verifikasi kelayakan after-sales: layak' : 'Verifikasi kelayakan after-sales: belum layak',
        details: {
          leadId,
          unitId,
          unitCode: String(unit.unit_code),
          paymentMethod,
          akadVerified,
          paymentToDeveloperVerified: paymentVerified,
          handoverVerified,
          eligible,
        },
      });
      sendJson(res, 200, { ok: true, eligibility: rows[0] });
      return;
    }

    // KELUHAN & GARANSI DLP
    if (pathname === '/api/complaints' && req.method === 'GET') {
      if (!AFTER_SALES_ROLES.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Keluhan & garansi hanya untuk tim internal developer.' });
        return;
      }
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const unitIdParam = String(parsedUrl.searchParams.get('unitId') || '').trim();
      const leadIdParam = String(parsedUrl.searchParams.get('leadId') || '').trim();
      if ((unitIdParam && !isUuidStr(unitIdParam)) || (leadIdParam && !isUuidStr(leadIdParam))) {
        sendJson(res, 400, { ok: false, error: 'unitId atau leadId tidak valid.' });
        return;
      }
      const isSeScope = user.role === 'SE';
      const rows = await sql`
        SELECT t.*,
               e.eligible AS eligibility_eligible,
               e.payment_method AS eligibility_payment_method,
               e.akad_verified,
               e.payment_to_developer_verified,
               e.handover_verified,
               e.verified_by AS eligibility_verified_by,
               e.verified_at::text AS eligibility_verified_at,
               e.notes AS eligibility_notes
        FROM sales_os.complaint_tickets t
        LEFT JOIN sales_os.after_sales_eligibility e ON e.id = t.eligibility_id
        WHERE t.tenant_id = ${user.tenantId}
          ${projectIdParam ? sql`AND t.project_id = ${projectIdParam}` : sql``}
          ${unitIdParam ? sql`AND t.unit_id = ${unitIdParam}::uuid` : sql``}
          ${leadIdParam ? sql`AND t.lead_id = ${leadIdParam}::uuid` : sql``}
          ${isSeScope ? sql`AND (t.created_by = ${user.email} OR EXISTS (
              SELECT 1 FROM sales_os.pipeline_leads l
              WHERE l.id = t.lead_id AND lower(l.owner_se_email) = lower(${user.email})
            ))` : sql``}
        ORDER BY t.reported_at DESC
      `;
      sendJson(res, 200, { ok: true, tickets: rows });
      return;
    }

    if (pathname === '/api/complaints' && req.method === 'POST') {
      if (!AFTER_SALES_ROLES.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Keluhan & garansi hanya untuk tim internal developer.' });
        return;
      }
      const body = await readJsonBody(req);
      const leadId = String(body.leadId || '').trim();
      const unitId = String(body.unitId || '').trim();
      const description = String(body.description || '').trim();
      if (!isUuidStr(leadId) || !isUuidStr(unitId)) {
        sendJson(res, 400, { ok: false, error: 'Konsumen (lead) dan unit wajib dipilih.' });
        return;
      }
      if (!description) {
        sendJson(res, 400, { ok: false, error: 'Deskripsi keluhan wajib diisi.' });
        return;
      }
      const rawClaimType = String(body.claimType || 'GARANSI').trim().toUpperCase();
      const claimType = rawClaimType === 'PERBAIKAN_BERBAYAR' ? 'PERBAIKAN_BERBAYAR' : 'GARANSI';
      const [leadRows, unitRows] = await Promise.all([
        sql`
          SELECT id, full_name, phone_wa FROM sales_os.pipeline_leads
          WHERE id = ${leadId}::uuid AND tenant_id = ${user.tenantId}
          LIMIT 1
        `,
        sql`
          SELECT id, unit_code, project_id FROM sales_os.project_units
          WHERE id = ${unitId}::uuid AND tenant_id = ${user.tenantId}
          LIMIT 1
        `,
      ]);
      if (leadRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Konsumen (lead) tidak ditemukan pada tenant ini.' });
        return;
      }
      if (unitRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Unit tidak ditemukan pada tenant ini.' });
        return;
      }
      const lead = leadRows[0] as any;
      const unit = unitRows[0] as any;
      const projectId = String(body.projectId || unit.project_id || '').trim();
      if (!projectId || projectId !== String(unit.project_id)) {
        sendJson(res, 400, { ok: false, error: 'Unit bukan milik proyek yang dipilih.' });
        return;
      }
      const eligibilityRows = await sql`
        SELECT id FROM sales_os.after_sales_eligibility
        WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId}::uuid AND unit_id = ${unitId}::uuid
          AND eligible = TRUE
        LIMIT 1
      `;
      if (eligibilityRows.length === 0) {
        sendJson(res, 409, {
          ok: false,
          error: 'Transaksi ini belum diverifikasi layak after-sales. Minta Admin/SM memverifikasi akad, pembayaran ke developer, dan serah terima/BAST terlebih dahulu.',
        });
        return;
      }
      let residentName = String(body.residentName || '').trim();
      let residentPhone = String(body.residentPhone || '').trim();
      if (!residentName) residentName = String(lead.full_name || '');
      if (!residentPhone) residentPhone = String(lead.phone_wa || '');
      if (!residentName || !residentPhone) {
        const spkbRows = await sql`
          SELECT payload->>'buyerName' AS buyer_name, payload->>'buyerPhone' AS buyer_phone
          FROM sales_os.spkb_documents
          WHERE tenant_id = ${user.tenantId} AND lead_id = ${leadId} AND project_id = ${projectId}
          ORDER BY updated_at DESC
          LIMIT 1
        `;
        if (!residentName && spkbRows[0]?.buyer_name) residentName = String(spkbRows[0].buyer_name);
        if (!residentPhone && spkbRows[0]?.buyer_phone) residentPhone = String(spkbRows[0].buyer_phone);
      }
      if (!residentName) {
        sendJson(res, 400, { ok: false, error: 'Nama penghuni wajib diisi.' });
        return;
      }
      const vaultInfo = await summarizeVaultForLead(user.tenantId, leadId, String(unit.unit_code));
      if (claimType === 'GARANSI' && vaultInfo.warrantyStatus === 'HABIS') {
        sendJson(res, 400, {
          ok: false,
          error: 'Masa garansi sudah habis menurut dokumen Vault. Ubah jenis klaim menjadi Perbaikan Berbayar bila tetap ingin dicatat.',
        });
        return;
      }
      const ticketNo = `DLP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      const inserted = await sql`
        INSERT INTO sales_os.complaint_tickets (
          tenant_id, project_id, ticket_no, unit_block, resident_name, resident_phone,
          category, description, dlp_expiry_date, sla_target_hours, technician_assigned, created_by,
          lead_id, unit_id, eligibility_id, claim_type, vault_doc_types, warranty_status, warranty_expires_at
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${ticketNo}, ${String(unit.unit_code)}, ${residentName},
          ${residentPhone}, ${String(body.category || 'KEBOCORAN_ATAP')},
          ${description}, ${String(body.dlpExpiryDate || 'Masa DLP Aktif')},
          ${Number(body.slaTargetHours || 24)}, ${body.technicianAssigned ? String(body.technicianAssigned) : null},
          ${user.email}, ${leadId}::uuid, ${unitId}::uuid, ${String(eligibilityRows[0].id)}::uuid, ${claimType},
          ${sql.json(vaultInfo.docTypes)}::jsonb, ${vaultInfo.warrantyStatus}, ${vaultInfo.warrantyExpiresAt}::date
        )
        RETURNING *
      `;
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'CREATE',
        targetEntity: 'COMPLAINT',
        targetId: String(inserted[0]?.id || ticketNo),
        summary: `Buat tiket ${claimType} ${ticketNo}`,
        details: {
          leadId,
          unitId,
          unitCode: String(unit.unit_code),
          claimType,
          warrantyStatus: vaultInfo.warrantyStatus,
        },
      });
      sendJson(res, 201, { ok: true, ticket: inserted[0], vault: vaultInfo });
      return;
    }

    if (pathname === '/api/complaints' && req.method === 'PATCH') {
      if (!AFTER_SALES_ROLES.includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Keluhan & garansi hanya untuk tim internal developer.' });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body.id || '').trim();
      if (!isUuidStr(id)) {
        sendJson(res, 400, { ok: false, error: 'ID tiket wajib valid.' });
        return;
      }
      const nextStatus = body.status ? String(body.status) : null;
      const tech = body.technicianAssigned !== undefined ? String(body.technicianAssigned) : null;
      const residentName = body.residentName ? String(body.residentName).trim() : null;
      const residentPhone = body.residentPhone !== undefined ? String(body.residentPhone).trim() : null;
      const category = body.category ? String(body.category).trim() : null;
      const description = body.description ? String(body.description).trim() : null;
      const dlpExpiryDate = body.dlpExpiryDate ? String(body.dlpExpiryDate).trim() : null;
      const slaTargetHours = body.slaTargetHours !== undefined ? Number(body.slaTargetHours) : null;
      const closeTicket = body.close === true;
      const resolutionNote = body.resolutionNote !== undefined ? String(body.resolutionNote).trim() : null;
      if (closeTicket && !resolutionNote) {
        sendJson(res, 400, { ok: false, error: 'Catatan penyelesaian wajib diisi saat menutup tiket.' });
        return;
      }
      const rawClaimType = body.claimType !== undefined ? String(body.claimType || '').trim().toUpperCase() : '';
      const claimType = rawClaimType
        ? (rawClaimType === 'PERBAIKAN_BERBAYAR' ? 'PERBAIKAN_BERBAYAR' : rawClaimType === 'GARANSI' ? 'GARANSI' : null)
        : null;
      if (rawClaimType && !claimType) {
        sendJson(res, 400, { ok: false, error: 'Jenis klaim tidak valid.' });
        return;
      }

      const existingRows = await sql`
        SELECT t.id, t.project_id, t.lead_id, t.unit_id, t.created_by,
               u.unit_code AS unit_code, l.owner_se_email
        FROM sales_os.complaint_tickets t
        LEFT JOIN sales_os.project_units u ON u.id = t.unit_id
        LEFT JOIN sales_os.pipeline_leads l ON l.id = t.lead_id
        WHERE t.id = ${id}::uuid AND t.tenant_id = ${user.tenantId}
        LIMIT 1
      `;
      if (existingRows.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Tiket tidak ditemukan.' });
        return;
      }
      const existing = existingRows[0] as any;
      if (
        user.role === 'SE' &&
        String(existing.created_by || '').toLowerCase() !== String(user.email || '').toLowerCase() &&
        String(existing.owner_se_email || '').toLowerCase() !== String(user.email || '').toLowerCase()
      ) {
        sendJson(res, 403, { ok: false, error: 'Tiket ini bukan milik Anda.' });
        return;
      }

      let newUnitId: string | null = null;
      let newUnitCode: string | null = null;
      if (body.unitId !== undefined) {
        const unitIdRaw = String(body.unitId || '').trim();
        if (unitIdRaw) {
          if (!isUuidStr(unitIdRaw)) {
            sendJson(res, 400, { ok: false, error: 'unitId tidak valid.' });
            return;
          }
          const unitRows = await sql`
            SELECT id, unit_code, project_id FROM sales_os.project_units
            WHERE id = ${unitIdRaw}::uuid AND tenant_id = ${user.tenantId}
            LIMIT 1
          `;
          if (unitRows.length === 0) {
            sendJson(res, 404, { ok: false, error: 'Unit tidak ditemukan pada tenant ini.' });
            return;
          }
          if (String(unitRows[0].project_id) !== String(existing.project_id)) {
            sendJson(res, 400, { ok: false, error: 'Unit bukan milik proyek tiket ini.' });
            return;
          }
          newUnitId = String(unitRows[0].id);
          newUnitCode = String(unitRows[0].unit_code);
        }
      }

      let linkedLeadId: string | null = null;
      let linkUpdate: { leadId: string; docTypes: string[]; warrantyStatus: string; warrantyExpiresAt: string | null } | null = null;
      if (body.leadId !== undefined) {
        const leadIdRaw = String(body.leadId || '').trim();
        if (leadIdRaw) {
          if (!isUuidStr(leadIdRaw)) {
            sendJson(res, 400, { ok: false, error: 'leadId tidak valid.' });
            return;
          }
          const leadRows = await sql`
            SELECT id FROM sales_os.pipeline_leads
            WHERE id = ${leadIdRaw}::uuid AND tenant_id = ${user.tenantId}
            LIMIT 1
          `;
          if (leadRows.length === 0) {
            sendJson(res, 404, { ok: false, error: 'Lead tidak ditemukan pada tenant ini.' });
            return;
          }
          linkedLeadId = leadIdRaw;
          const vaultInfo = await summarizeVaultForLead(
            user.tenantId,
            leadIdRaw,
            newUnitCode || (existing.unit_code ? String(existing.unit_code) : null)
          );
          linkUpdate = {
            leadId: leadIdRaw,
            docTypes: vaultInfo.docTypes,
            warrantyStatus: vaultInfo.warrantyStatus,
            warrantyExpiresAt: vaultInfo.warrantyExpiresAt,
          };
        }
      }

      let eligibilityId: string | null = null;
      if (newUnitId) {
        const effectiveLeadId = linkedLeadId || (existing.lead_id ? String(existing.lead_id) : '');
        if (!effectiveLeadId) {
          sendJson(res, 400, { ok: false, error: 'Tautkan konsumen (lead) dulu sebelum mengganti unit.' });
          return;
        }
        const eligibilityRows = await sql`
          SELECT id FROM sales_os.after_sales_eligibility
          WHERE tenant_id = ${user.tenantId} AND lead_id = ${effectiveLeadId}::uuid AND unit_id = ${newUnitId}::uuid
            AND eligible = TRUE
          LIMIT 1
        `;
        if (eligibilityRows.length === 0) {
          sendJson(res, 409, { ok: false, error: 'Unit baru belum punya verifikasi kelayakan after-sales untuk konsumen ini.' });
          return;
        }
        eligibilityId = String(eligibilityRows[0].id);
      }

      if (claimType === 'GARANSI' && (existing.lead_id || linkedLeadId)) {
        const warrantyInfo = await summarizeVaultForLead(
          user.tenantId,
          linkedLeadId || String(existing.lead_id),
          newUnitCode || (existing.unit_code ? String(existing.unit_code) : null)
        );
        if (warrantyInfo.warrantyStatus === 'HABIS') {
          sendJson(res, 400, { ok: false, error: 'Masa garansi sudah habis. Gunakan jenis klaim Perbaikan Berbayar.' });
          return;
        }
      }

      const updated = await sql`
        UPDATE sales_os.complaint_tickets
        SET
          status = CASE WHEN ${closeTicket} THEN 'SELESAI_BAST' ELSE COALESCE(${nextStatus}, status) END,
          technician_assigned = COALESCE(${tech}, technician_assigned),
          resident_name = COALESCE(${residentName}, resident_name),
          resident_phone = COALESCE(${residentPhone}, resident_phone),
          category = COALESCE(${category}, category),
          description = COALESCE(${description}, description),
          dlp_expiry_date = COALESCE(${dlpExpiryDate}, dlp_expiry_date),
          sla_target_hours = COALESCE(${slaTargetHours}, sla_target_hours),
          unit_id = COALESCE(${newUnitId}::uuid, unit_id),
          unit_block = COALESCE(${newUnitCode}, unit_block),
          eligibility_id = COALESCE(${eligibilityId}::uuid, eligibility_id),
          claim_type = COALESCE(${claimType}, claim_type),
          lead_id = COALESCE(${linkUpdate?.leadId ?? null}::uuid, lead_id),
          vault_doc_types = COALESCE(${linkUpdate ? sql.json(linkUpdate.docTypes) : null}::jsonb, vault_doc_types),
          warranty_status = COALESCE(${linkUpdate?.warrantyStatus ?? null}, warranty_status),
          warranty_expires_at = COALESCE(${linkUpdate?.warrantyExpiresAt ?? null}::date, warranty_expires_at),
          closed_at = CASE WHEN ${closeTicket} THEN NOW() ELSE closed_at END,
          closed_by = CASE WHEN ${closeTicket} THEN ${user.email} ELSE closed_by END,
          resolution_note = COALESCE(${resolutionNote}, resolution_note),
          updated_at = NOW()
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
        RETURNING *
      `;
      if (updated.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Tiket tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'UPDATE',
        targetEntity: 'COMPLAINT',
        targetId: id,
        summary: closeTicket ? `Tutup tiket ${updated[0]?.ticket_no || id}` : `Ubah tiket ${updated[0]?.ticket_no || id}`,
        details: {
          status: String(updated[0]?.status || ''),
          claimType: String(updated[0]?.claim_type || ''),
          unitId: updated[0]?.unit_id ? String(updated[0].unit_id) : null,
          closed: closeTicket,
        },
      });
      sendJson(res, 200, { ok: true, ticket: updated[0] });
      return;
    }

    if (pathname === '/api/complaints' && req.method === 'DELETE') {
      if (!['SM', 'ADMIN', 'IT', 'SUPERADMIN_IT'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hapus tiket hanya untuk SM/Admin/IT. Gunakan Tutup Tiket agar ada jejak audit.' });
        return;
      }
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      if (!isUuidStr(id)) {
        sendJson(res, 400, { ok: false, error: 'ID tiket wajib valid.' });
        return;
      }
      const deleted = await sql`
        DELETE FROM sales_os.complaint_tickets
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
        RETURNING id
      `;
      if (deleted.length === 0) {
        sendJson(res, 404, { ok: false, error: 'Tiket tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        tenantId: user.tenantId,
        actorEmail: user.email,
        actorName: user.name,
        actorRole: user.role,
        action: 'DELETE',
        targetEntity: 'COMPLAINT',
        targetId: id,
        summary: 'Hapus tiket keluhan',
      });
      sendJson(res, 200, { ok: true, id });
      return;
    }

    // DIGITAL MARKETING CAMPAIGNS
    if (pathname === '/api/marketing/campaigns' && req.method === 'GET') {
      const projectIdParam = String(parsedUrl.searchParams.get('projectId') || '').trim();
      const rows = await sql`
        SELECT * FROM sales_os.ad_campaigns
        WHERE tenant_id = ${user.tenantId}
          ${projectIdParam ? sql`AND project_id = ${projectIdParam}` : sql``}
        ORDER BY created_at DESC
      `;
      sendJson(res, 200, { ok: true, campaigns: rows });
      return;
    }

    if (pathname === '/api/marketing/campaigns' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const campaignName = String(body.campaignName || '').trim();
      if (!campaignName) {
        sendJson(res, 400, { ok: false, error: 'Nama kampanye wajib diisi.' });
        return;
      }
      const inserted = await sql`
        INSERT INTO sales_os.ad_campaigns (
          tenant_id, project_id, platform, campaign_name, spend_idr, leads_count, qualified_count, status
        ) VALUES (
          ${user.tenantId}, ${projectId}, ${String(body.platform || 'Meta Ads')},
          ${campaignName}, ${Number(body.spendIdr || 0)}, ${Number(body.leadsCount || 0)},
          ${Number(body.qualifiedCount || 0)}, ${String(body.status || 'AKTIF')}
        )
        RETURNING *
      `;
      sendJson(res, 201, { ok: true, campaign: inserted[0] });
      return;
    }

    // PROJECT MODULE SETTINGS
    if (pathname === '/api/project-settings' && req.method === 'GET') {
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo');
      const moduleKey = String(parsedUrl.searchParams.get('moduleKey') || '').trim();
      if (!moduleKey) {
        sendJson(res, 400, { ok: false, error: 'moduleKey wajib diisi.' });
        return;
      }
      const rows = await sql`
        SELECT payload, updated_at FROM sales_os.project_module_configs
        WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId} AND module_key = ${moduleKey}
        LIMIT 1
      `;
      sendJson(res, 200, { ok: true, payload: rows[0]?.payload || null, updatedAt: rows[0]?.updated_at || null });
      return;
    }

    if (pathname === '/api/project-settings' && req.method === 'PUT') {
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo');
      const moduleKey = String(body.moduleKey || '').trim();
      if (!moduleKey) {
        sendJson(res, 400, { ok: false, error: 'moduleKey wajib diisi.' });
        return;
      }
      await sql`
        INSERT INTO sales_os.project_module_configs (tenant_id, project_id, module_key, payload, updated_by, updated_at)
        VALUES (${user.tenantId}, ${projectId}, ${moduleKey}, ${JSON.stringify(body.payload || {})}::jsonb, ${user.email}, NOW())
        ON CONFLICT (tenant_id, project_id, module_key) DO UPDATE SET
          payload = EXCLUDED.payload,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
      `;
      sendJson(res, 200, { ok: true });
      return;
    }

    // IT PLAN OVERRIDE (GOLD / PLATINUM / DIAMOND) - DB ASLI
    if (pathname === '/api/it/plan-overrides' && req.method === 'GET') {
      const rows =
        user.role === 'SUPERADMIN_IT' || user.role === 'SUPERADMIN'
          ? await sql`SELECT * FROM sales_os.developer_plan_overrides ORDER BY updated_at DESC`
          : await sql`
              SELECT * FROM sales_os.developer_plan_overrides
              WHERE tenant_id = ${user.tenantId}
              ORDER BY updated_at DESC
            `;
      sendJson(res, 200, { ok: true, overrides: rows });
      return;
    }

    if (pathname === '/api/it/plan-overrides' && req.method === 'PUT') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Tim IT Internal (SUPERADMIN_IT) / Superadmin yang dapat mengubah override paket.' });
        return;
      }
      const body = await readJsonBody(req);
      const developerId = String(body.developerId || '').trim();
      const overriddenPlan = String(body.overriddenPlan || '').trim();
      if (!developerId || !['Gold', 'Platinum', 'Diamond'].includes(overriddenPlan)) {
        sendJson(res, 400, { ok: false, error: 'developerId dan overriddenPlan (Gold/Platinum/Diamond) wajib valid.' });
        return;
      }
      const companyName = String(body.companyName || '').trim();
      const originalPlan = String(body.originalPlan || 'Platinum').trim();
      const reason = String(body.reason || 'Override paket oleh IT').trim();
      const validUntil = String(body.validUntil || '30 Hari').trim();
      const tenantId = String(body.tenantId || user.tenantId || 'andara_rejo_makmur').trim();
      const overriddenBy = String(body.overriddenBy || `${user.name} (${user.role})`).trim();

      const saved = await sql`
        INSERT INTO sales_os.developer_plan_overrides (
          developer_id, tenant_id, company_name, original_plan, overridden_plan,
          overridden_by, reason, valid_until, overridden_at, updated_at
        ) VALUES (
          ${developerId}, ${tenantId}, ${companyName}, ${originalPlan}, ${overriddenPlan},
          ${overriddenBy}, ${reason}, ${validUntil}, NOW(), NOW()
        )
        ON CONFLICT (developer_id) DO UPDATE SET
          company_name = EXCLUDED.company_name,
          original_plan = EXCLUDED.original_plan,
          overridden_plan = EXCLUDED.overridden_plan,
          overridden_by = EXCLUDED.overridden_by,
          reason = EXCLUDED.reason,
          valid_until = EXCLUDED.valid_until,
          overridden_at = NOW(),
          updated_at = NOW()
        RETURNING *
      `;
      sendJson(res, 200, { ok: true, override: saved[0] });
      return;
    }

    if (pathname === '/api/it/plan-overrides' && req.method === 'DELETE') {
      if (!['SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Tim IT Internal (SUPERADMIN_IT) / Superadmin yang dapat mereset override paket.' });
        return;
      }
      const developerId = String(parsedUrl.searchParams.get('developerId') || '').trim();
      if (!developerId) {
        sendJson(res, 400, { ok: false, error: 'developerId wajib diisi.' });
        return;
      }
      await sql`DELETE FROM sales_os.developer_plan_overrides WHERE developer_id = ${developerId}`;
      sendJson(res, 200, { ok: true, developerId });
      return;
    }

    // IT KNOWLEDGE AI TERPUSAT (1 SUMBER DATA + OCR LOKAL)
    if (pathname === '/api/it/knowledge-ai' && req.method === 'GET') {
      if (!['IT', 'SUPERADMIN_IT', 'SUPERADMIN', 'ADMIN', 'SM', 'DIREKSI'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Akses Knowledge AI hanya untuk Divisi IT & Manajemen.' });
        return;
      }
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo').trim();
      const [central, docs, conflicts] = await Promise.all([
        getCentralAiKnowledge(user.tenantId, projectId),
        sql`
          SELECT id, project_id, doc_type, filename, version, status, extracted_markdown, uploaded_by, created_at
          FROM sales_os.source_documents
          WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
          ORDER BY created_at DESC
          LIMIT 50
        `,
        sql`
          SELECT * FROM sales_os.truth_conflicts
          WHERE tenant_id = ${user.tenantId} AND project_id = ${projectId}
          ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC
          LIMIT 30
        `,
      ]);
      sendJson(res, 200, { ok: true, central, documents: docs, conflicts });
      return;
    }

    if (pathname === '/api/it/knowledge-ai/upload' && req.method === 'POST') {
      if (!['IT', 'SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Divisi IT yang dapat mengunggah & melatih Knowledge AI.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const filename = String(body.filename || '').trim();
      const contentBase64 = String(body.contentBase64 || '').trim();
      if (!filename || !contentBase64) {
        sendJson(res, 400, { ok: false, error: 'filename dan contentBase64 wajib diisi.' });
        return;
      }
      const cleanB64 = contentBase64.includes(',') ? contentBase64.split(',')[1] : contentBase64;
      const fileBuffer = Buffer.from(cleanB64, 'base64');
      if (fileBuffer.length === 0 || fileBuffer.length > 20 * 1024 * 1024) {
        sendJson(res, 400, { ok: false, error: 'Ukuran file harus > 0 dan maksimal 20 MB.' });
        return;
      }
      const result = await ingestSourceDocument({
        tenantId: user.tenantId,
        projectId,
        docType: String(body.docType || 'brosur_pdf'),
        filename,
        fileBuffer,
        uploadedBy: user.email,
      });
      if (!result.ok) {
        sendJson(res, 422, { ok: false, error: result.error });
        return;
      }
      const central = await rebuildCentralKnowledgeFromDocs(user.tenantId, projectId, user.email);
      sendJson(res, 201, { ...result, central });
      return;
    }

    if (pathname === '/api/it/knowledge-ai' && req.method === 'PUT') {
      if (!['IT', 'SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Divisi IT yang dapat memperbarui Master Knowledge AI.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const masterMarkdown = String(body.masterMarkdown || '');
      const title = body.title ? String(body.title) : undefined;
      const saved = await saveCentralAiKnowledge({
        tenantId: user.tenantId,
        projectId,
        title,
        masterMarkdown,
        updatedBy: user.email,
      });
      invalidateProjectAiContextCache(user.tenantId, projectId);
      sendJson(res, 200, { ok: true, central: saved });
      return;
    }

    if (pathname === '/api/it/knowledge-ai/rebuild' && req.method === 'POST') {
      if (!['IT', 'SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Divisi IT yang dapat merebuild Master Knowledge AI.' });
        return;
      }
      const body = await readJsonBody(req);
      const projectId = String(body.projectId || user.projectId || 'the-park-sukoharjo').trim();
      const central = await rebuildCentralKnowledgeFromDocs(user.tenantId, projectId, user.email);
      invalidateProjectAiContextCache(user.tenantId, projectId);
      sendJson(res, 200, { ok: true, central });
      return;
    }

    if (pathname === '/api/it/knowledge-ai/document' && req.method === 'DELETE') {
      if (!['IT', 'SUPERADMIN_IT', 'SUPERADMIN'].includes(user.role)) {
        sendJson(res, 403, { ok: false, error: 'Hanya Divisi IT yang dapat menghapus dokumen Knowledge AI.' });
        return;
      }
      const id = String(parsedUrl.searchParams.get('id') || '').trim();
      const projectId = String(parsedUrl.searchParams.get('projectId') || user.projectId || 'the-park-sukoharjo').trim();
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'ID dokumen wajib diisi.' });
        return;
      }
      await sql`
        DELETE FROM sales_os.source_documents
        WHERE id = ${id}::uuid AND tenant_id = ${user.tenantId}
      `;
      const central = await rebuildCentralKnowledgeFromDocs(user.tenantId, projectId, user.email);
      sendJson(res, 200, { ok: true, central });
      return;
    }

    sendJson(res, 404, { ok: false, error: `Endpoint tidak ditemukan: ${pathname}` });
  } catch (err: unknown) {
    if (err instanceof CrossTenantViolationError) {
      sendJson(res, 403, { ok: false, error: err.message });
      return;
    }
    if ((err as any)?.statusCode === 400) {
      sendJson(res, 400, { ok: false, error: (err as Error).message || 'Permintaan tidak valid.' });
      return;
    }
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal server.';
    sendJson(res, 500, { ok: false, error: message });
  }
});

async function ensureProjectStageOutputsTable(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.project_stage_outputs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      stage_key TEXT NOT NULL CHECK (stage_key IN (
        'input', 'surat_cinta_99', 'riset_pasar', 'target_penjualan',
        'kalender_konten', 'playbook', 'rute_harian', 'website_landing'
      )),
      status TEXT NOT NULL DEFAULT 'READY' CHECK (status IN ('LOCKED', 'READY', 'IN_PROGRESS', 'COMPLETED')),
      version INTEGER NOT NULL DEFAULT 1,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, project_id, stage_key)
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_project_stage_outputs_lookup
      ON sales_os.project_stage_outputs (tenant_id, project_id, stage_key)
  `;
}

async function ensureProjectDocumentTable(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.project_documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      doc_type TEXT NOT NULL CHECK (doc_type IN ('brosur', 'pricelist')),
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      storage_path TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, project_id, doc_type)
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_project_documents_lookup
      ON sales_os.project_documents (tenant_id, project_id, doc_type)
  `;
}

async function ensureSeOpsTables(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.se_field_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      se_email TEXT NOT NULL,
      se_name TEXT NOT NULL,
      log_type TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      location_label TEXT NOT NULL DEFAULT '',
      lat DOUBLE PRECISION,
      lng DOUBLE PRECISION,
      photo_data_url TEXT,
      duration_seconds INTEGER,
      outcome TEXT,
      notes TEXT NOT NULL DEFAULT '',
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.se_route_points (
      id BIGSERIAL PRIMARY KEY,
      tenant_id UUID NOT NULL,
      se_email TEXT NOT NULL,
      se_name TEXT NOT NULL DEFAULT '',
      track_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::date,
      lat DOUBLE PRECISION NOT NULL,
      lng DOUBLE PRECISION NOT NULL,
      accuracy DOUBLE PRECISION,
      speed_mps DOUBLE PRECISION,
      heading DOUBLE PRECISION,
      location_label TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'WEB',
      recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_se_route_points_tenant_email_date
      ON sales_os.se_route_points (tenant_id, LOWER(se_email), track_date, recorded_at)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.se_custom_routes (
      se_email TEXT NOT NULL,
      day_name TEXT NOT NULL,
      waypoints JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (se_email, day_name)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.se_content_slots (
      se_email TEXT NOT NULL,
      slot_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SIAP_POSTING',
      posted_url TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (se_email, slot_id)
    )
  `;
  await sql`
    ALTER TABLE sales_os.se_content_slots
      ADD COLUMN IF NOT EXISTS day_number INTEGER,
      ADD COLUMN IF NOT EXISTS slot_order INTEGER,
      ADD COLUMN IF NOT EXISTS scheduled_time TEXT,
      ADD COLUMN IF NOT EXISTS funnel_stage TEXT,
      ADD COLUMN IF NOT EXISTS platform TEXT,
      ADD COLUMN IF NOT EXISTS format TEXT,
      ADD COLUMN IF NOT EXISTS title TEXT,
      ADD COLUMN IF NOT EXISTS brief TEXT,
      ADD COLUMN IF NOT EXISTS visual_prompt TEXT,
      ADD COLUMN IF NOT EXISTS caption TEXT,
      ADD COLUMN IF NOT EXISTS hashtags JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS cta TEXT,
      ADD COLUMN IF NOT EXISTS duration_seconds INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS media_status TEXT DEFAULT 'SCHEDULED',
      ADD COLUMN IF NOT EXISTS media_urls JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS media_error TEXT,
      ADD COLUMN IF NOT EXISTS target_media_count INTEGER DEFAULT 5,
      ADD COLUMN IF NOT EXISTS hermes_job_ids JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS persona_code TEXT,
      ADD COLUMN IF NOT EXISTS slide_deck JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS report_date DATE,
      ADD COLUMN IF NOT EXISTS generated_at TIMESTAMPTZ
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.se_social_accounts (
      id SERIAL PRIMARY KEY,
      se_email TEXT NOT NULL,
      platform TEXT NOT NULL,
      zernio_key_index INTEGER NOT NULL DEFAULT 0,
      zernio_profile_id TEXT,
      zernio_account_id TEXT NOT NULL,
      account_username TEXT,
      status TEXT NOT NULL DEFAULT 'CONNECTED',
      connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (se_email, platform)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.media_render_queue (
      id SERIAL PRIMARY KEY,
      se_email TEXT NOT NULL,
      slot_id TEXT NOT NULL,
      slide_index INTEGER NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image',
      aspect_ratio TEXT NOT NULL DEFAULT '3:4',
      prompt TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 20,
      status TEXT NOT NULL DEFAULT 'PENDING',
      hermes_job_id TEXT,
      local_url TEXT,
      error TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      started_at TIMESTAMPTZ,
      finished_at TIMESTAMPTZ
    )
  `;
  await sql`
    ALTER TABLE sales_os.media_render_queue
      ADD COLUMN IF NOT EXISTS render_meta JSONB
  `;
  // Migration 0067 mirror: isolasi kalender konten & aset per project_id
  await sql`
    ALTER TABLE sales_os.se_content_slots
      ADD COLUMN IF NOT EXISTS project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo'
  `;
  await sql`
    ALTER TABLE sales_os.media_render_queue
      ADD COLUMN IF NOT EXISTS project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo'
  `;
  await sql`
    DO $$
    DECLARE
      pk_name TEXT;
      pk_def TEXT;
    BEGIN
      SELECT conname, pg_get_constraintdef(oid)
        INTO pk_name, pk_def
        FROM pg_constraint
       WHERE conrelid = 'sales_os.se_content_slots'::regclass
         AND contype = 'p'
       LIMIT 1;
      IF pk_name IS NOT NULL AND pk_def NOT LIKE '%project_id%' THEN
        EXECUTE format('ALTER TABLE sales_os.se_content_slots DROP CONSTRAINT %I', pk_name);
        ALTER TABLE sales_os.se_content_slots
          ADD CONSTRAINT se_content_slots_pkey PRIMARY KEY (se_email, project_id, slot_id);
      ELSIF pk_name IS NULL THEN
        ALTER TABLE sales_os.se_content_slots
          ADD CONSTRAINT se_content_slots_pkey PRIMARY KEY (se_email, project_id, slot_id);
      END IF;
    END $$;
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_se_content_slots_project_day
      ON sales_os.se_content_slots (se_email, project_id, day_number, slot_order)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_media_render_queue_project
      ON sales_os.media_render_queue (se_email, project_id, slot_id, status)
  `;
  // Migration 0069 mirror: isolasi knowledge AI pipeline_leads per project_id
  await sql`
    ALTER TABLE sales_os.pipeline_leads
      ADD COLUMN IF NOT EXISTS project_id TEXT
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_pipeline_leads_tenant_project
      ON sales_os.pipeline_leads (tenant_id, project_id, created_at DESC)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.project_reference_assets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id TEXT NOT NULL,
      scene_zone TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      public_url TEXT NOT NULL,
      extracted_visual_dna TEXT NOT NULL DEFAULT '',
      orientation TEXT NOT NULL DEFAULT 'portrait',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_project_reference_assets_project_zone
      ON sales_os.project_reference_assets (project_id, scene_zone, is_active, created_at DESC)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.project_brand_kits (
      project_id TEXT PRIMARY KEY,
      brand_name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      logo_url TEXT NOT NULL DEFAULT '',
      logo_file_path TEXT NOT NULL DEFAULT '',
      primary_hex TEXT NOT NULL DEFAULT '#0B3B2E',
      accent_hex TEXT NOT NULL DEFAULT '#D4AF37',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      whatsapp_name TEXT NOT NULL DEFAULT '',
      instagram_handle TEXT NOT NULL DEFAULT '',
      gallery_address TEXT NOT NULL DEFAULT '',
      price_segment TEXT NOT NULL DEFAULT 'PREMIUM',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.wa_conversation_turns (
      id BIGSERIAL PRIMARY KEY,
      se_email TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      direction TEXT NOT NULL CHECK (direction IN ('customer', 'sales')),
      encrypted_text TEXT NOT NULL,
      draft_similarity REAL,
      sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 days'
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_wa_turns_contact ON sales_os.wa_conversation_turns (se_email, contact_phone, sent_at DESC)`;
  await sql`
    ALTER TABLE sales_os.lead_ai_analyses
      ADD COLUMN IF NOT EXISTS reply_mode TEXT,
      ADD COLUMN IF NOT EXISTS reply_reason TEXT,
      ADD COLUMN IF NOT EXISTS strategy_note TEXT,
      ADD COLUMN IF NOT EXISTS reply_attachment TEXT,
      ADD COLUMN IF NOT EXISTS chat_score INTEGER,
      ADD COLUMN IF NOT EXISTS chat_score_detail JSONB
  `;
  await sql`
    ALTER TABLE sales_os.projects_registry
      ADD COLUMN IF NOT EXISTS project_type TEXT NOT NULL DEFAULT 'Mewah',
      ADD COLUMN IF NOT EXISTS total_units INTEGER NOT NULL DEFAULT 0
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.activity_audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_email TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_entity TEXT NOT NULL,
      target_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.company_bank_accounts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bank_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      branch TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_primary BOOLEAN NOT NULL DEFAULT false,
      project_id TEXT NOT NULL DEFAULT 'all',
      notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.referral_leads
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT,
      ADD COLUMN IF NOT EXISTS partner_email TEXT,
      ADD COLUMN IF NOT EXISTS conflict_warning TEXT,
      ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.wa_suppression_list (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      phone_number TEXT NOT NULL UNIQUE,
      lead_id TEXT,
      lead_name TEXT,
      reason TEXT NOT NULL DEFAULT 'USER_OPT_OUT',
      opted_out_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      notes TEXT
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.tenant_aic_wallets (
      tenant_id TEXT PRIMARY KEY,
      plan_code TEXT NOT NULL DEFAULT 'platinum',
      total_aic_granted INTEGER NOT NULL DEFAULT 5000,
      balance_aic INTEGER NOT NULL DEFAULT 5000,
      reserved_aic INTEGER NOT NULL DEFAULT 0,
      valid_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '3 months'),
      is_throttled BOOLEAN NOT NULL DEFAULT false,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    INSERT INTO sales_os.tenant_aic_wallets (tenant_id, plan_code, total_aic_granted, balance_aic)
    VALUES ('andara_rejo_makmur', 'platinum', 5000, 5000)
    ON CONFLICT (tenant_id) DO NOTHING
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.aic_transactions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      feature_id TEXT NOT NULL,
      feature_name TEXT NOT NULL,
      amount_aic INTEGER NOT NULL,
      tokens_used INTEGER NOT NULL DEFAULT 0,
      balance_after INTEGER NOT NULL,
      action_type TEXT NOT NULL,
      reference_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.activity_audit_logs
      ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'andara_rejo_makmur'
  `;
  await sql`
    ALTER TABLE sales_os.company_bank_accounts
      ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'andara_rejo_makmur'
  `;
  await sql`
    ALTER TABLE sales_os.wa_suppression_list
      ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'andara_rejo_makmur'
  `;
  await sql`
    ALTER TABLE sales_os.wa_suppression_list
      DROP CONSTRAINT IF EXISTS wa_suppression_list_phone_number_key
  `;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS wa_suppression_list_tenant_phone_uidx
      ON sales_os.wa_suppression_list (tenant_id, phone_number)
  `;
  await ensureAuthTablesAndSeeds();
  await ensureUnitInventoryTablesAndSeeds();
  await ensureTruthTables();
  await ensureProjectDocumentTable();
  await ensureProjectStageOutputsTable();
  await ensureNurtureTablesAndSeeds();
  await sql`
    ALTER TABLE sales_os.pipeline_leads
      ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'andara_rejo_makmur',
      ADD COLUMN IF NOT EXISTS wa_consent TEXT NOT NULL DEFAULT 'PENDING',
      ADD COLUMN IF NOT EXISTS wa_consent_updated_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS lead_quality TEXT NOT NULL DEFAULT 'WARM',
      ADD COLUMN IF NOT EXISTS spam_reason TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS is_in_pool BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS pool_reason TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ DEFAULT NOW()
  `;
  await ensurePermissionTables();
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.payment_invoices (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo',
      invoice_no TEXT NOT NULL UNIQUE,
      provider TEXT NOT NULL DEFAULT 'SANDBOX_DUMMY_PG',
      invoice_type TEXT NOT NULL CHECK (invoice_type IN ('AIC_TOPUP', 'BOOKING_FEE', 'PLAN_SUBSCRIPTION')),
      reference_code TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      amount_idr BIGINT NOT NULL CHECK (amount_idr > 0),
      aic_amount INTEGER NOT NULL DEFAULT 0,
      unit_code TEXT,
      customer_name TEXT,
      customer_phone TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'EXPIRED', 'REFUNDED')),
      checkout_url TEXT NOT NULL,
      paid_at TIMESTAMPTZ,
      created_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.referral_leads
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT,
      ADD COLUMN IF NOT EXISTS partner_email TEXT,
      ADD COLUMN IF NOT EXISTS conflict_warning TEXT,
      ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ
  `;
  await sql`
    ALTER TABLE sales_os.tenants
      ADD COLUMN IF NOT EXISTS extra_user_seats INTEGER NOT NULL DEFAULT 0
  `;
  await sql`
    ALTER TABLE sales_os.payment_invoices
      ADD COLUMN IF NOT EXISTS extra_seats INTEGER NOT NULL DEFAULT 0
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.se_social_quotas (
      owner_key TEXT PRIMARY KEY,
      extra_slots INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.payment_invoices
      DROP CONSTRAINT IF EXISTS payment_invoices_invoice_type_check
  `;
  await sql`
    ALTER TABLE sales_os.payment_invoices
      ADD CONSTRAINT payment_invoices_invoice_type_check
      CHECK (invoice_type IN ('AIC_TOPUP', 'BOOKING_FEE', 'PLAN_SUBSCRIPTION', 'SEAT_ADDON', 'SOCIAL_SLOT_ADDON'))
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.smart_links (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      short_code TEXT NOT NULL UNIQUE,
      partner_role TEXT NOT NULL DEFAULT 'CREATOR',
      creator_code TEXT NOT NULL,
      content_code TEXT,
      persona_code TEXT,
      target_url TEXT NOT NULL,
      click_count INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.link_touches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      short_code TEXT NOT NULL,
      creator_code TEXT NOT NULL,
      content_code TEXT,
      touch_type TEXT NOT NULL DEFAULT 'CLICK',
      referrer TEXT,
      user_agent_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.developer_plan_overrides (
      developer_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL DEFAULT 'andara_rejo_makmur',
      company_name TEXT NOT NULL DEFAULT '',
      original_plan TEXT NOT NULL DEFAULT 'Platinum',
      overridden_plan TEXT NOT NULL CHECK (overridden_plan IN ('Gold', 'Platinum', 'Diamond')),
      overridden_by TEXT NOT NULL DEFAULT 'Tim IT Internal (SUPERADMIN_IT)',
      reason TEXT NOT NULL DEFAULT '',
      valid_until TEXT NOT NULL DEFAULT '30 Hari',
      overridden_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.vault_documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      lead_id UUID REFERENCES sales_os.pipeline_leads(id) ON DELETE SET NULL,
      owner_se_email TEXT NOT NULL,
      lead_name TEXT NOT NULL,
      unit_interest TEXT NOT NULL DEFAULT '',
      doc_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size TEXT NOT NULL DEFAULT '1.0 MB',
      file_data_url TEXT,
      mime_type TEXT,
      status TEXT NOT NULL DEFAULT 'PERLU_REVIEW',
      reviewed_by TEXT,
      review_notes TEXT,
      access_granted_banks JSONB NOT NULL DEFAULT '[]'::jsonb,
      expires_at DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days')::date,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.referral_leads
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT,
      ADD COLUMN IF NOT EXISTS partner_email TEXT,
      ADD COLUMN IF NOT EXISTS conflict_warning TEXT,
      ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ
  `;
  await sql`
    ALTER TABLE sales_os.vault_documents
      ADD COLUMN IF NOT EXISTS file_data_url TEXT,
      ADD COLUMN IF NOT EXISTS mime_type TEXT,
      ADD COLUMN IF NOT EXISTS consumer_ref TEXT,
      ADD COLUMN IF NOT EXISTS payment_method TEXT,
      ADD COLUMN IF NOT EXISTS warranty_expires_at DATE
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.bank_applications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      lead_id UUID REFERENCES sales_os.pipeline_leads(id) ON DELETE SET NULL,
      owner_se_email TEXT NOT NULL,
      applicant_name TEXT NOT NULL,
      applicant_phone TEXT NOT NULL DEFAULT '',
      unit_code TEXT NOT NULL,
      cluster TEXT NOT NULL DEFAULT '',
      target_bank TEXT NOT NULL DEFAULT 'Bank BSI',
      plafond_amount BIGINT NOT NULL DEFAULT 0,
      submission_date DATE NOT NULL DEFAULT CURRENT_DATE,
      status TEXT NOT NULL DEFAULT 'SUBMITTED_TO_BANK',
      status_notes TEXT NOT NULL DEFAULT '',
      assigned_analyst TEXT,
      sp3k_expiry_date DATE,
      source_mode TEXT NOT NULL DEFAULT 'LEAD_SELECTED',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.referral_leads
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT,
      ADD COLUMN IF NOT EXISTS partner_email TEXT,
      ADD COLUMN IF NOT EXISTS conflict_warning TEXT,
      ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.escalation_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      lead_id UUID REFERENCES sales_os.pipeline_leads(id) ON DELETE SET NULL,
      jenis TEXT NOT NULL,
      pembeli TEXT NOT NULL,
      unit TEXT NOT NULL,
      proyek TEXT NOT NULL,
      nilai TEXT NOT NULL,
      rekomendasi_ai TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Menunggu Review',
      requested_by TEXT NOT NULL,
      decided_by TEXT,
      decided_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.referral_leads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      lead_id UUID REFERENCES sales_os.pipeline_leads(id) ON DELETE SET NULL,
      advocate_name TEXT NOT NULL,
      advocate_phone TEXT NOT NULL DEFAULT '',
      advocate_type TEXT NOT NULL DEFAULT 'KONSUMEN_PEMILIK',
      referred_friend_name TEXT NOT NULL,
      referred_friend_phone TEXT NOT NULL DEFAULT '',
      unit_interest TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'TERDAFTAR',
      reward_amount BIGINT NOT NULL DEFAULT 5000000,
      reward_status TEXT NOT NULL DEFAULT 'PENDING_AKAD',
      partner_role TEXT NOT NULL DEFAULT 'REFERRAL_PARTNER',
      lead_response_minutes INTEGER,
      sla_breach BOOLEAN NOT NULL DEFAULT FALSE,
      registered_at DATE NOT NULL DEFAULT CURRENT_DATE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.referral_leads
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT,
      ADD COLUMN IF NOT EXISTS partner_email TEXT,
      ADD COLUMN IF NOT EXISTS conflict_warning TEXT,
      ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.partner_scheme_configs (
      project_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      config_json JSONB NOT NULL,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.partner_withdrawals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      user_name TEXT NOT NULL,
      partner_role TEXT NOT NULL,
      amount_idr BIGINT NOT NULL,
      bank_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'MENUNGGU',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.referral_leads
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT,
      ADD COLUMN IF NOT EXISTS partner_email TEXT,
      ADD COLUMN IF NOT EXISTS conflict_warning TEXT,
      ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.clipper_view_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      user_name TEXT NOT NULL,
      video_url TEXT NOT NULL,
      views_count INTEGER NOT NULL DEFAULT 0,
      reward_idr BIGINT NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'TERVERIFIKASI',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.clipper_view_logs
      ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'TERVERIFIKASI'
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.complaint_tickets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      ticket_no TEXT NOT NULL,
      unit_block TEXT NOT NULL,
      resident_name TEXT NOT NULL,
      resident_phone TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      dlp_expiry_date TEXT NOT NULL DEFAULT '',
      sla_target_hours INTEGER NOT NULL DEFAULT 24,
      status TEXT NOT NULL DEFAULT 'TIKET_BARU',
      technician_assigned TEXT,
      created_by TEXT,
      lead_id UUID,
      unit_id UUID,
      eligibility_id UUID,
      claim_type TEXT NOT NULL DEFAULT 'GARANSI',
      vault_doc_types JSONB NOT NULL DEFAULT '[]'::jsonb,
      warranty_status TEXT NOT NULL DEFAULT 'BELUM_DIKETAHUI',
      warranty_expires_at DATE,
      closed_at TIMESTAMPTZ,
      closed_by TEXT,
      resolution_note TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.complaint_tickets
      ADD COLUMN IF NOT EXISTS lead_id UUID,
      ADD COLUMN IF NOT EXISTS unit_id UUID,
      ADD COLUMN IF NOT EXISTS eligibility_id UUID,
      ADD COLUMN IF NOT EXISTS claim_type TEXT NOT NULL DEFAULT 'GARANSI',
      ADD COLUMN IF NOT EXISTS vault_doc_types JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS warranty_status TEXT NOT NULL DEFAULT 'BELUM_DIKETAHUI',
      ADD COLUMN IF NOT EXISTS warranty_expires_at DATE,
      ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS closed_by TEXT,
      ADD COLUMN IF NOT EXISTS resolution_note TEXT
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.after_sales_eligibility (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      lead_id UUID NOT NULL,
      unit_id UUID NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'LAINNYA',
      akad_verified BOOLEAN NOT NULL DEFAULT FALSE,
      payment_to_developer_verified BOOLEAN NOT NULL DEFAULT FALSE,
      handover_verified BOOLEAN NOT NULL DEFAULT FALSE,
      eligible BOOLEAN NOT NULL DEFAULT FALSE,
      notes TEXT NOT NULL DEFAULT '',
      verified_by TEXT,
      verified_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, lead_id, unit_id)
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_complaint_tickets_unit
      ON sales_os.complaint_tickets (tenant_id, unit_id)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.ad_campaigns (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      platform TEXT NOT NULL,
      campaign_name TEXT NOT NULL,
      spend_idr BIGINT NOT NULL DEFAULT 0,
      leads_count INTEGER NOT NULL DEFAULT 0,
      qualified_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'AKTIF',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sales_os.referral_leads
      ADD COLUMN IF NOT EXISTS supervisor_se_email TEXT,
      ADD COLUMN IF NOT EXISTS partner_email TEXT,
      ADD COLUMN IF NOT EXISTS conflict_warning TEXT,
      ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.project_module_configs (
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      module_key TEXT NOT NULL,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (tenant_id, project_id, module_key)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.spkb_settings (
      tenant_id TEXT PRIMARY KEY,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.spkb_documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      spkb_number TEXT NOT NULL,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_by TEXT,
      updated_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, lead_id)
    )
  `;
  await sql`
    ALTER TABLE sales_os.spkb_documents
      ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'DRAFT',
      ADD COLUMN IF NOT EXISTS issued_seq BIGINT,
      ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS issued_by TEXT,
      ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS cancel_reason TEXT,
      ADD COLUMN IF NOT EXISTS payment_method TEXT,
      ADD COLUMN IF NOT EXISTS tenor_months INTEGER,
      ADD COLUMN IF NOT EXISTS units_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS price_snapshot_idr BIGINT,
      ADD COLUMN IF NOT EXISTS sales_in_house_email TEXT,
      ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS submitted_by TEXT,
      ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS approved_by TEXT,
      ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS reject_reason TEXT
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.spkb_payment_marks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      stage_key TEXT NOT NULL,
      paid BOOLEAN NOT NULL DEFAULT FALSE,
      paid_at DATE,
      amount_idr BIGINT,
      note TEXT NOT NULL DEFAULT '',
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, lead_id, stage_key)
    )
  `;
  await sql`
    INSERT INTO sales_os.vault_documents (
      tenant_id, project_id, lead_id, owner_se_email, lead_name, unit_interest,
      doc_type, file_name, file_size, status, reviewed_by, review_notes,
      consumer_ref, payment_method, expires_at
    )
    SELECT
      s.tenant_id,
      s.project_id,
      s.lead_id::uuid,
      COALESCE(l.owner_se_email, s.approved_by, s.created_by, 'system'),
      COALESCE(l.full_name, s.payload->>'buyerName', 'Konsumen'),
      COALESCE(s.units_snapshot->0->>'unitCode', s.payload->>'blockUnit', ''),
      'SPKB',
      'SPKB ' || s.spkb_number,
      '-',
      'TERVERIFIKASI',
      s.approved_by,
      'Dibuat otomatis dari SPKB terbit',
      'LEAD:' || s.lead_id,
      s.payment_method,
      (CURRENT_DATE + INTERVAL '10 years')::date
    FROM sales_os.spkb_documents s
    LEFT JOIN sales_os.pipeline_leads l ON l.id = s.lead_id::uuid
    WHERE s.status = 'ISSUED'
      AND s.lead_id ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      AND NOT EXISTS (
        SELECT 1 FROM sales_os.vault_documents v
        WHERE v.tenant_id = s.tenant_id AND v.lead_id = s.lead_id::uuid AND v.doc_type = 'SPKB'
      )
  `;
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[Developer Sales OS API] Berjalan di http://127.0.0.1:${PORT}`);
  ensureSeOpsTables()
    .then(() => {
      startContentMediaScheduler();
      startNurtureScheduler();
      startDriveTokenKeepAliveScheduler(sql);
    })
    .catch((err) => {
      console.error('[DB] Gagal memastikan tabel SE Ops:', err);
    });
  resumeActiveWaSessionsOnStartup().catch(() => {});
});
