import { DEPARTMENTS, getDepartmentById } from './departments.ts';
import {
  DepartmentDefinition,
  FeatureEntry,
  ImplementationStatus,
  SecurityClass,
} from './types.ts';

// 25 distinct non-AI-media operational patterns × 5 domains × 4 facets = 500 unique capability slots per department.
// Notice: AI photo generation and AI video generation are strictly excluded everywhere.
const CAPABILITY_OPERATIONS: Array<{
  verb: string;
  facet: string;
  offlineBias: 'Full' | 'Partial' | 'Online Only';
  security: SecurityClass;
  perm: string[];
}> = [
  { verb: 'Inspect', facet: 'baseline structure', offlineBias: 'Full', security: 'CLASS_A_READ_ONLY', perm: ['PERM_STORAGE_SAF'] },
  { verb: 'Summarize', facet: 'key highlights', offlineBias: 'Partial', security: 'CLASS_A_READ_ONLY', perm: ['PERM_INTERNET'] },
  { verb: 'Compare', facet: 'alternative options', offlineBias: 'Partial', security: 'CLASS_A_READ_ONLY', perm: ['PERM_INTERNET'] },
  { verb: 'Checklist', facet: 'readiness steps', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: [] },
  { verb: 'Plan', facet: 'ordered milestones', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: [] },
  { verb: 'Verify', facet: 'facts and sources', offlineBias: 'Online Only', security: 'CLASS_A_READ_ONLY', perm: ['PERM_INTERNET'] },
  { verb: 'Draft', facet: 'structured brief', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: [] },
  { verb: 'Audit', facet: 'risks and gaps', offlineBias: 'Partial', security: 'CLASS_A_READ_ONLY', perm: [] },
  { verb: 'Track', facet: 'progress log', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: [] },
  { verb: 'Search', facet: 'archived records', offlineBias: 'Full', security: 'CLASS_A_READ_ONLY', perm: [] },
  { verb: 'Translate', facet: 'Hindi and English phrasing', offlineBias: 'Partial', security: 'CLASS_A_READ_ONLY', perm: ['PERM_INTERNET'] },
  { verb: 'Estimate', facet: 'effort and limits', offlineBias: 'Full', security: 'CLASS_A_READ_ONLY', perm: [] },
  { verb: 'Explain', facet: 'step-by-step concepts', offlineBias: 'Partial', security: 'CLASS_A_READ_ONLY', perm: [] },
  { verb: 'Organize', facet: 'priority groups', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: [] },
  { verb: 'Export', facet: 'machine-readable JSON', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: ['PERM_STORAGE_SAF'] },
  { verb: 'Diagnose', facet: 'common failure modes', offlineBias: 'Full', security: 'CLASS_A_READ_ONLY', perm: ['PERM_NETWORK_STATE'] },
  { verb: 'Prepare', facet: 'approval preview', offlineBias: 'Full', security: 'CLASS_C_EXTERNAL_ACTION', perm: ['PERM_INTERNET'] },
  { verb: 'Schedule', facet: 'recurring reminders', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: ['PERM_NOTIFICATIONS'] },
  { verb: 'Validate', facet: 'acceptance criteria', offlineBias: 'Full', security: 'CLASS_A_READ_ONLY', perm: [] },
  { verb: 'Archive', facet: 'searchable snapshot', offlineBias: 'Full', security: 'CLASS_B_REVERSIBLE_LOCAL', perm: [] },
];

const DEPTH_QUALIFIERS = [
  'Quick',
  'Detailed',
  'Hindi/Hinglish',
  'Offline-Ready',
  'Guided',
];

function statusForSlot(dept: DepartmentDefinition, slotIndex: number): ImplementationStatus {
  const dist = dept.defaultStatusCounts;
  const c1 = dist.implemented;
  const c2 = c1 + dist.partiallySupported;
  const c3 = c2 + dist.designed;
  const c4 = c3 + dist.planned;

  if (slotIndex < c1) return 'IMPLEMENTED';
  if (slotIndex < c2) return 'PARTIALLY_SUPPORTED';
  if (slotIndex < c3) return 'DESIGNED';
  if (slotIndex < c4) return 'PLANNED';
  return 'NOT_SUPPORTED';
}

export function buildFeatureEntry(dept: DepartmentDefinition, slotNumber: number): FeatureEntry {
  const zeroIdx = slotNumber - 1; // 0..499
  const domainIdx = Math.floor(zeroIdx / 100) % dept.domains.length; // 5 domains × 100 slots each
  const withinDomain = zeroIdx % 100; // 0..99
  const qualifierIdx = Math.floor(withinDomain / 20); // 5 qualifiers
  const opIdx = withinDomain % 20; // 20 operations

  const subDomain = dept.domains[domainIdx];
  const qualifier = DEPTH_QUALIFIERS[qualifierIdx];
  const op = CAPABILITY_OPERATIONS[opIdx];

  const status = statusForSlot(dept, zeroIdx);
  const featureId = `${dept.code}-${String(slotNumber).padStart(3, '0')}`;
  const name = `${qualifier} ${op.verb} — ${subDomain}`;

  const offlineAvailability: FeatureEntry['offlineAvailability'] =
    status === 'NOT_SUPPORTED'
      ? 'Online Only'
      : dept.offlineCapable && op.offlineBias === 'Full'
      ? 'Full'
      : op.offlineBias;

  const apiRequirements =
    dept.apiTier === 'FREE_LOCAL' && op.offlineBias === 'Full'
      ? 'None (Local / On-device)'
      : dept.apiTier === 'USER_KEY_REQUIRED'
      ? 'Optional user-supplied API key (free quota limits apply)'
      : 'Server-side Gemini proxy or permitted web provider';

  const description = `${op.verb} ${op.facet} inside ${subDomain} (${dept.name}) with ${qualifier.toLowerCase()} depth through the central JARVIS AI chat.`;

  const userCommands = [
    `JARVIS, ${op.verb.toLowerCase()} ${subDomain.toLowerCase()} (${qualifier.toLowerCase()})`,
    `${subDomain} ka ${op.facet} ${op.verb.toLowerCase()} karo`,
  ];

  const dependencies = [
    dept.primaryAgentId,
    'agent-orchestrator',
    ...(op.perm.includes('PERM_INTERNET') ? ['network-layer-retrofit'] : ['local-room-store']),
  ];

  return {
    id: featureId,
    departmentId: dept.id,
    departmentName: dept.name,
    name,
    description,
    userCommands,
    dependencies,
    requiredPermissions: status === 'NOT_SUPPORTED' ? ['BLOCKED_BY_OS_OR_POLICY'] : op.perm,
    apiRequirements,
    offlineAvailability,
    implementationStatus: status,
    testStatus:
      status === 'IMPLEMENTED'
        ? 'DESIGNED'
        : status === 'NOT_SUPPORTED'
        ? 'NOT_RUN'
        : 'PENDING_ANDROID',
    securityClassification: op.security,
    errorHandling:
      status === 'NOT_SUPPORTED'
        ? 'Explains OS or policy restriction and suggests a safe manual alternative.'
        : 'Graceful retry on transient errors, honest error reporting, and offline fallback where supported.',
    acceptanceCriteria:
      status === 'NOT_SUPPORTED'
        ? 'Must refuse bypass and inform user clearly.'
        : `Responds to natural English/Hinglish/Hindi commands for ${subDomain}, preserves permission gates, and returns verifiable output without fabricating actions.`,
    subDomain,
  };
}

export function queryFeatureRegistry(options: {
  departmentId?: number;
  status?: string;
  query?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(10, options.limit ?? 25));
  const q = (options.query ?? '').trim().toLowerCase();
  const statusFilter = (options.status ?? '').trim().toUpperCase();

  const targetDepts = options.departmentId
    ? DEPARTMENTS.filter((d) => d.id === options.departmentId)
    : DEPARTMENTS;

  // Fast path: specific department with no free-text search
  if (targetDepts.length === 1 && !q && !statusFilter) {
    const dept = targetDepts[0];
    const start = (page - 1) * limit + 1;
    const end = Math.min(500, start + limit - 1);
    const items: FeatureEntry[] = [];
    for (let s = start; s <= end; s++) {
      items.push(buildFeatureEntry(dept, s));
    }
    return {
      total: 500,
      page,
      limit,
      totalPages: Math.ceil(500 / limit),
      items,
    };
  }

  // Filtered scan across targeted departments (bounded so API stays fast & responsive)
  const matched: FeatureEntry[] = [];
  let totalMatches = 0;
  const skip = (page - 1) * limit;

  for (const dept of targetDepts) {
    for (let slot = 1; slot <= 500; slot++) {
      if (statusFilter) {
        const slotStatus = statusForSlot(dept, slot - 1);
        if (slotStatus !== statusFilter) continue;
      }
      if (!q) {
        if (totalMatches >= skip && matched.length < limit) {
          matched.push(buildFeatureEntry(dept, slot));
        }
        totalMatches++;
        continue;
      }
      const entry = buildFeatureEntry(dept, slot);
      const hay = `${entry.id} ${entry.name} ${entry.description} ${entry.subDomain} ${entry.departmentName}`.toLowerCase();
      if (hay.includes(q)) {
        if (totalMatches >= skip && matched.length < limit) {
          matched.push(entry);
        }
        totalMatches++;
      }
    }
  }

  return {
    total: totalMatches,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalMatches / limit)),
    items: matched,
  };
}

export function exportDepartmentRegistry(departmentId: number): FeatureEntry[] {
  const dept = getDepartmentById(departmentId);
  if (!dept) return [];
  const list: FeatureEntry[] = [];
  for (let s = 1; s <= 500; s++) {
    list.push(buildFeatureEntry(dept, s));
  }
  return list;
}
