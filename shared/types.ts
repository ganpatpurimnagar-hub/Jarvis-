export type ImplementationStatus =
  | 'IMPLEMENTED'
  | 'PARTIALLY_SUPPORTED'
  | 'DESIGNED'
  | 'PLANNED'
  | 'TESTED'
  | 'VERIFIED'
  | 'BLOCKED'
  | 'NOT_SUPPORTED';

export type SecurityClass = 'CLASS_A_READ_ONLY' | 'CLASS_B_REVERSIBLE_LOCAL' | 'CLASS_C_EXTERNAL_ACTION' | 'CLASS_D_SENSITIVE';

export type TestStatus = 'NOT_RUN' | 'DESIGNED' | 'PASSED_WEB' | 'PENDING_ANDROID';

export interface DepartmentDefinition {
  id: number;
  code: string;
  name: string;
  tier: 'Core 1-20' | 'Intelligence 21-40' | 'Knowledge 41-60' | 'Engineering 61-80' | 'Lifestyle & Future 81-100';
  primaryAgentId: string;
  slotCount: 500;
  summary: string;
  apiTier: 'FREE_LOCAL' | 'FREE_TIER_API' | 'USER_KEY_REQUIRED' | 'PAID_API_POSSIBLE';
  offlineCapable: boolean;
  minAndroidApi: number;
  domains: string[];
  defaultStatusCounts: {
    implemented: number;
    partiallySupported: number;
    designed: number;
    planned: number;
    notSupported: number;
  };
}

export interface FeatureEntry {
  id: string;
  departmentId: number;
  departmentName: string;
  name: string;
  description: string;
  userCommands: string[];
  dependencies: string[];
  requiredPermissions: string[];
  apiRequirements: string;
  offlineAvailability: 'Full' | 'Partial' | 'Online Only';
  implementationStatus: ImplementationStatus;
  testStatus: TestStatus;
  securityClassification: SecurityClass;
  errorHandling: string;
  acceptanceCriteria: string;
  subDomain: string;
}

export interface AgentDefinition {
  id: string;
  number: number;
  name: string;
  role: string;
  departmentIds: number[];
  permissions: string[];
  defaultEnabled: boolean;
  timeoutSeconds: number;
  fallbackAgentId: string;
  description: string;
}

export interface GroundedSource {
  title: string;
  url: string;
  kind: 'web' | 'youtube' | 'docs' | 'news' | 'repo';
  verificationNote: string;
}

export interface ExecutionStep {
  id: string;
  label: string;
  agentId: string;
  agentName: string;
  status: 'completed' | 'needs_approval' | 'failed' | 'skipped' | 'info';
  detail: string;
}

export interface LocalActionCommand {
  id: string;
  type:
    | 'ADD_MEMORY'
    | 'ADD_TASK'
    | 'ADD_NOTE'
    | 'ADD_SHOPPING_ITEM'
    | 'ADD_REMINDER'
    | 'CREATE_TIMETABLE'
    | 'CHECK_DEVICE'
    | 'SET_THEME'
    | 'UPDATE_SETTING'
    | 'NAVIGATE_TAB'
    | 'REQUEST_APPROVAL';
  title: string;
  payload: Record<string, string | string[] | number | boolean>;
  riskClass: SecurityClass;
  requiresApproval: boolean;
}

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  textContent?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  languageDetected?: 'English' | 'Hinglish' | 'Hindi';
  intent?: string;
  riskClass?: SecurityClass;
  departmentIds?: number[];
  agentsUsed?: string[];
  steps?: ExecutionStep[];
  sources?: GroundedSource[];
  proposedActions?: LocalActionCommand[];
  appliedActionIds?: string[];
  dismissedActionIds?: string[];
  attachments?: Array<{ name: string; mimeType: string; size: number }>;
  error?: string;
  verificationSummary?: string;
}

export interface MemoryItem {
  id: string;
  title: string;
  content: string;
  category: 'Preference' | 'Fact' | 'Goal' | 'Project' | 'Study' | 'System';
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  category: 'Task' | 'Reminder' | 'Shopping' | 'Study';
  dueLabel?: string;
  done: boolean;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentRunLog {
  id: string;
  timestamp: string;
  agentId: string;
  agentName: string;
  intent: string;
  status: 'completed' | 'needs_approval' | 'failed';
  durationMs: number;
  summary: string;
}

export interface SavedResearchItem {
  id: string;
  query: string;
  summary: string;
  sources: GroundedSource[];
  savedAt: string;
}
