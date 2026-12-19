import { DiscoveredJobItem, getJobEngineCandidates, setCachedWorkingEngineUrl } from './quickjobDiscoveryApi';

export interface AgentAction {
  type:
    | 'navigate_screen'
    | 'scroll_section'
    | 'switch_theme'
    | 'switch_workspace_tab'
    | 'apply_discover_filters'
    | 'prefill_contact'
    | 'open_job_detail'
    | 'tailor_job';
  target: string;
  label: string;
  payload?: Record<string, any>;
}

export interface AgentMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  actions: AgentAction[];
  jobs: DiscoveredJobItem[];
  skill_used?: string;
  feedback?: 'helpful' | 'unhelpful' | '';
  feedback_note?: string;
  created_at: string;
}

export interface AgentMemoryItem {
  id: number;
  scope: 'user' | 'global';
  subject_key: string;
  memory_text: string;
  source: string;
  confidence: number;
  updated_at: string;
}

export interface AgentSkillItem {
  slug: string;
  name: string;
  description: string;
  trigger_hints: string;
  playbook_md: string;
  created_by: 'seeded' | 'agent' | 'admin' | string;
  use_count: number;
  helpful_count: number;
  unhelpful_count: number;
  version: number;
  updated_at: string;
}

export interface AgentEvolutionEvent {
  id: number;
  session_id: string;
  event_type: string;
  target_slug: string;
  summary: string;
  created_at: string;
}

export interface AgentActiveProfileSummary {
  id?: number;
  name?: string;
  primary_domain?: string;
  target_roles?: string[];
  top_skills?: string[];
  location?: string;
  total_experience_years?: number;
}

export interface AgentStateResponse {
  success: boolean;
  session_id: string;
  messages: AgentMessage[];
  memories: AgentMemoryItem[];
  skills: AgentSkillItem[];
  evolution_log: AgentEvolutionEvent[];
  active_profile?: AgentActiveProfileSummary | null;
}

export interface AgentChatResponse {
  success: boolean;
  session_id: string;
  message: AgentMessage;
  evolved: string[];
  memories: AgentMemoryItem[];
  skills: AgentSkillItem[];
  evolution_log: AgentEvolutionEvent[];
}

export interface AgentContextPayload {
  screen: 'landing' | 'login' | 'dashboard';
  themeId: string;
  activeTab?: string;
  resumeProfile?: Record<string, any> | null;
  searchQuery?: string;
  location?: string;
  workMode?: string;
}

const VISITOR_STORAGE_KEY = 'quickjob_hermes_visitor_id';
const SESSION_STORAGE_KEY = 'quickjob_hermes_session_id';

export function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing) return existing;
    const generated = `v_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'guest';
  }
}

export function getStoredAgentSessionId(): string | null {
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveStoredAgentSessionId(sid: string): void {
  try {
    if (sid) window.localStorage.setItem(SESSION_STORAGE_KEY, sid);
  } catch {
    // ignore storage errors
  }
}

async function fetchAgentJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const candidates = getJobEngineCandidates();
  let lastError: unknown = null;

  for (const base of candidates) {
    const url = base ? `${base}${path}` : path;
    const isLocal = base.includes('localhost') || base.includes('127.0.0.1');
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) || {}),
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const isSlowMutation = path.includes('/chat') || path.includes('/evolve');
      const timeoutMs = isLocal
        ? isSlowMutation
          ? 28000
          : 15000
        : isSlowMutation
        ? 45000
        : 25000;
      const res = await fetch(url, {
        ...options,
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `HTTP ${res.status}`);
      }
      setCachedWorkingEngineUrl(base);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not reach QuickJob Hermes Copilot.');
}

export async function fetchAgentState(
  visitorId: string,
  sessionId: string | null,
  token?: string | null,
): Promise<AgentStateResponse> {
  const params = new URLSearchParams({ visitor_id: visitorId });
  if (sessionId) params.set('session_id', sessionId);
  return fetchAgentJson<AgentStateResponse>(`/api/agent/state?${params.toString()}`, { method: 'GET' }, token);
}

export async function sendAgentChat(
  payload: {
    message: string;
    visitor_id: string;
    session_id?: string | null;
    context: AgentContextPayload;
  },
  token?: string | null,
): Promise<AgentChatResponse> {
  return fetchAgentJson<AgentChatResponse>(
    '/api/agent/chat',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function sendAgentFeedback(
  payload: {
    session_id: string;
    visitor_id: string;
    message_id: string;
    feedback: 'helpful' | 'unhelpful';
    note?: string;
  },
  token?: string | null,
): Promise<{
  success: boolean;
  evolved: string[];
  memories: AgentMemoryItem[];
  skills: AgentSkillItem[];
  evolution_log: AgentEvolutionEvent[];
}> {
  return fetchAgentJson(
    '/api/agent/feedback',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function triggerAgentEvolution(
  payload: { session_id: string; visitor_id: string; note?: string },
  token?: string | null,
) {
  return fetchAgentJson<{
    success: boolean;
    evolved: string[];
    memories: AgentMemoryItem[];
    skills: AgentSkillItem[];
    evolution_log: AgentEvolutionEvent[];
  }>(
    '/api/agent/evolve',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function addAgentMemory(
  payload: { visitor_id: string; memory_text: string; scope?: 'user' | 'global' },
  token?: string | null,
) {
  return fetchAgentJson<{ success: boolean; memory: AgentMemoryItem; memories: AgentMemoryItem[] }>(
    '/api/agent/memories',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function removeAgentMemory(
  memoryId: number,
  visitorId: string,
  token?: string | null,
) {
  const params = new URLSearchParams({ visitor_id: visitorId });
  return fetchAgentJson<{ success: boolean; memories: AgentMemoryItem[] }>(
    `/api/agent/memories/${memoryId}?${params.toString()}`,
    { method: 'DELETE' },
    token,
  );
}
