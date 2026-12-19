import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Brain,
  Briefcase,
  Check,
  Compass,
  ExternalLink,
  Loader2,
  MessageSquare,
  Palette,
  Plus,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useUser } from '../../contexts/UserContext';
import { DiscoveredJobItem } from '../../lib/quickjobDiscoveryApi';
import { QuickJobHallmarkThemeId } from '../../styles/quickjobThemes';
import { CopyAutoScriptButton } from '../common/CopyAutoScriptButton';
import {
  addAgentMemory,
  AgentAction,
  AgentActiveProfileSummary,
  AgentEvolutionEvent,
  AgentMemoryItem,
  AgentMessage,
  AgentSkillItem,
  fetchAgentState,
  getOrCreateVisitorId,
  getStoredAgentSessionId,
  removeAgentMemory,
  saveStoredAgentSessionId,
  sendAgentChat,
  sendAgentFeedback,
  triggerAgentEvolution,
} from '../../lib/hermesAgentApi';

export interface QuickJobHermesWidgetProps {
  screen: 'landing' | 'login' | 'dashboard';
  themeId: QuickJobHallmarkThemeId;
  activeTab?: string;
  resumeProfile?: Record<string, any> | null;
  onExecuteActions: (actions: AgentAction[], jobs?: DiscoveredJobItem[]) => void;
}

type WidgetTab = 'chat' | 'profile_search' | 'brain';

function renderFormattedLine(line: string, lineKey: string): React.ReactNode {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <React.Fragment key={lineKey}>
      {tokens.map((tok, i) => {
        if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
          return <strong key={i}>{tok.slice(2, -2)}</strong>;
        }
        if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
          return (
            <code
              key={i}
              style={{
                fontFamily: 'var(--font-outlier, monospace)',
                fontSize: '0.76rem',
                padding: '1px 5px',
                borderRadius: '4px',
                background: 'var(--color-paper-3)',
              }}
            >
              {tok.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

function renderFormattedMessage(content: string): React.ReactNode {
  const lines = (content || '').split('\n');
  return lines.map((line, idx) => (
    <React.Fragment key={idx}>
      {renderFormattedLine(line, `line_${idx}`)}
      {idx < lines.length - 1 ? <br /> : null}
    </React.Fragment>
  ));
}

const CALLOUT_DISMISS_STORAGE_KEY = 'quickjob_hermes_callout_dismissed_v1';

interface CalloutQuickAction {
  id: string;
  label: string;
  prompt?: string;
  openTab?: WidgetTab;
  directActions?: AgentAction[];
  primary?: boolean;
  icon: 'briefcase' | 'palette' | 'compass' | 'sparkles' | 'brain';
}

function renderCalloutIcon(kind: CalloutQuickAction['icon']) {
  if (kind === 'briefcase') return <Briefcase size={13} aria-hidden="true" />;
  if (kind === 'palette') return <Palette size={13} aria-hidden="true" />;
  if (kind === 'compass') return <Compass size={13} aria-hidden="true" />;
  if (kind === 'brain') return <Brain size={13} aria-hidden="true" />;
  return <Sparkles size={13} aria-hidden="true" />;
}

export const QuickJobHermesWidget: React.FC<QuickJobHermesWidgetProps> = ({
  screen,
  themeId,
  activeTab,
  resumeProfile,
  onExecuteActions,
}) => {
  const { token, isAuthenticated } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [widgetTab, setWidgetTab] = useState<WidgetTab>('chat');
  const [calloutDismissed, setCalloutDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(CALLOUT_DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [calloutVisible, setCalloutVisible] = useState(false);
  const [hintIdx, setHintIdx] = useState(0);
  const [calloutPaused, setCalloutPaused] = useState(false);

  const visitorId = useMemo(() => getOrCreateVisitorId(), []);
  const [sessionId, setSessionId] = useState<string | null>(() => getStoredAgentSessionId());

  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [memories, setMemories] = useState<AgentMemoryItem[]>([]);
  const [skills, setSkills] = useState<AgentSkillItem[]>([]);
  const [evolutionLog, setEvolutionLog] = useState<AgentEvolutionEvent[]>([]);
  const [backendProfile, setBackendProfile] = useState<AgentActiveProfileSummary | null>(null);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [evolving, setEvolving] = useState(false);
  const [newMemoryText, setNewMemoryText] = useState('');

  // Quick Profile Search form state (works for both guests & signed-in profiles)
  const [quickRole, setQuickRole] = useState('');
  const [quickLocation, setQuickLocation] = useState('All India (Remote & Nationwide)');
  const [quickSkillsText, setQuickSkillsText] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const effectiveProfile = useMemo(() => {
    if (resumeProfile && (resumeProfile.skills?.length || resumeProfile.top_skills?.length || resumeProfile.target_roles?.length)) {
      return resumeProfile;
    }
    return backendProfile;
  }, [resumeProfile, backendProfile]);

  useEffect(() => {
    if (!effectiveProfile) return;
    if (!quickRole && Array.isArray(effectiveProfile.target_roles) && effectiveProfile.target_roles[0]) {
      setQuickRole(String(effectiveProfile.target_roles[0]));
    }
    const skillsArr = (effectiveProfile.top_skills || effectiveProfile.skills || []) as string[];
    if (!quickSkillsText && Array.isArray(skillsArr) && skillsArr.length > 0) {
      setQuickSkillsText(skillsArr.slice(0, 8).join(', '));
    }
    if (effectiveProfile.location && quickLocation === 'All India (Remote & Nationwide)') {
      setQuickLocation(String(effectiveProfile.location));
    }
  }, [effectiveProfile, quickRole, quickSkillsText, quickLocation]);

  const loadState = useCallback(async () => {
    try {
      const state = await fetchAgentState(visitorId, sessionId, token);
      if (state.session_id) {
        setSessionId(state.session_id);
        saveStoredAgentSessionId(state.session_id);
      }
      setMessages(state.messages || []);
      setMemories(state.memories || []);
      setSkills(state.skills || []);
      setEvolutionLog(state.evolution_log || []);
      setBackendProfile(state.active_profile || null);
    } catch {
      // Quietly handle initial offline boot; user can still open and retry on message
    }
  }, [visitorId, sessionId, token]);

  useEffect(() => {
    if (isOpen || isAuthenticated) {
      void loadState();
    }
  }, [isOpen, isAuthenticated, loadState]);

  useEffect(() => {
    if (isOpen && widgetTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, widgetTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const contextualPrompts = useMemo(() => {
    if (screen === 'dashboard') {
      return [
        'Find jobs matching my profile',
        'Open Resume Studio',
        'Switch to Cobalt theme',
        'Remember I prefer remote Python & FastAPI roles',
      ];
    }
    if (screen === 'login') {
      return [
        'Explain account approval status',
        'Take me to Pricing',
        'Switch to Night theme',
        'Find remote FastAPI jobs',
      ];
    }
    return [
      'Take me to Pricing',
      'Switch to Cobalt theme',
      'Find Python & React jobs',
      'Contact QuickJob support',
    ];
  }, [screen]);

  const handleSend = useCallback(
    async (textOverride?: string) => {
      const clean = (textOverride ?? input).trim();
      if (!clean || sending) return;

      if (!textOverride) setInput('');
      setWidgetTab('chat');

      const optimisticUserMsg: AgentMessage = {
        id: `local_${Date.now()}`,
        session_id: sessionId || 'pending',
        role: 'user',
        content: clean,
        actions: [],
        jobs: [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);
      setSending(true);

      try {
        const res = await sendAgentChat(
          {
            message: clean,
            visitor_id: visitorId,
            session_id: sessionId,
            context: {
              screen,
              themeId,
              activeTab,
              resumeProfile: effectiveProfile || null,
            },
          },
          token,
        );

        if (res.session_id) {
          setSessionId(res.session_id);
          saveStoredAgentSessionId(res.session_id);
        }

        setMessages((prev) => [...prev.filter((m) => m.id !== optimisticUserMsg.id), optimisticUserMsg, res.message]);
        if (res.memories) setMemories(res.memories);
        if (res.skills) setSkills(res.skills);
        if (res.evolution_log) setEvolutionLog(res.evolution_log);

        if (res.evolved && res.evolved.length > 0) {
          toast.success(`Hermes evolved: ${res.evolved[0]}`);
        }

        if ((res.message.actions && res.message.actions.length > 0) || (res.message.jobs && res.message.jobs.length > 0)) {
          onExecuteActions(res.message.actions || [], res.message.jobs || []);
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Unable to reach QuickJob Hermes Copilot.';
        const isLocalHost =
          typeof window !== 'undefined' &&
          ['localhost', '127.0.0.1'].includes(window.location.hostname);
        const recoveryHint = isLocalHost
          ? 'Make sure the local FastAPI service on port 5055 is online.'
          : 'The live backend took too long to respond while fetching ATS roles (Render free tier can briefly stall during live scrapes). Please tap Send to retry.';
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            session_id: sessionId || 'err',
            role: 'assistant',
            content: `I couldn't reach the backend engine right now (${errMsg}). ${recoveryHint}`,
            actions: [],
            jobs: [],
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [input, sending, sessionId, visitorId, screen, themeId, activeTab, effectiveProfile, token, onExecuteActions],
  );

  const handleFeedback = async (messageId: string, rating: 'helpful' | 'unhelpful') => {
    if (!sessionId) return;
    let note = '';
    if (rating === 'unhelpful') {
      note = window.prompt('Optional: What should Hermes do differently next time? (Leave blank to just record feedback)') || '';
    }
    try {
      const res = await sendAgentFeedback(
        {
          session_id: sessionId,
          visitor_id: visitorId,
          message_id: messageId,
          feedback: rating,
          note,
        },
        token,
      );
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, feedback: rating, feedback_note: note } : m)));
      if (res.memories) setMemories(res.memories);
      if (res.skills) setSkills(res.skills);
      if (res.evolution_log) setEvolutionLog(res.evolution_log);
      toast.success(res.evolved?.length ? `Hermes learned: ${res.evolved[0]}` : 'Feedback recorded for Hermes learning.');
    } catch {
      toast.error('Could not record feedback right now.');
    }
  };

  const handleManualEvolve = async () => {
    if (!sessionId || evolving) return;
    setEvolving(true);
    try {
      const res = await triggerAgentEvolution({ session_id: sessionId, visitor_id: visitorId }, token);
      if (res.memories) setMemories(res.memories);
      if (res.skills) setSkills(res.skills);
      if (res.evolution_log) setEvolutionLog(res.evolution_log);
      toast.success(
        res.evolved?.length
          ? `Hermes evolved ${res.evolved.length} item(s).`
          : 'Reviewed session — Hermes memory and playbooks are already up to date.',
      );
    } catch {
      toast.error('Evolution pass failed.');
    } finally {
      setEvolving(false);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newMemoryText.trim();
    if (clean.length < 6) {
      toast.error('Please enter at least 6 characters.');
      return;
    }
    try {
      const res = await addAgentMemory({ visitor_id: visitorId, memory_text: clean }, token);
      setMemories(res.memories || []);
      setNewMemoryText('');
      toast.success('Saved to persistent Hermes memory.');
    } catch {
      toast.error('Could not save memory.');
    }
  };

  const handleDeleteMemory = async (id: number) => {
    try {
      const res = await removeAgentMemory(id, visitorId, token);
      setMemories(res.memories || []);
    } catch {
      toast.error('Could not delete memory.');
    }
  };

  const handleRunProfileSearch = () => {
    const rolePart = quickRole.trim() || 'Software Engineer';
    const skillsPart = quickSkillsText.trim();
    const locPart = quickLocation.trim() || 'All India (Remote & Nationwide)';
    const prompt = `Find ${rolePart} jobs in ${locPart}${skillsPart ? ` with skills ${skillsPart}` : ''} matching my profile`;
    void handleSend(prompt);
  };

  // Show greeting callout smoothly after brief initial settle unless dismissed/opened
  useEffect(() => {
    if (isOpen || calloutDismissed) {
      setCalloutVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setCalloutVisible(true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isOpen, calloutDismissed]);

  const calloutSpec = useMemo(() => {
    if (screen === 'dashboard') {
      const actions: CalloutQuickAction[] = [
        {
          id: 'match-profile',
          label: 'Find jobs for my profile',
          prompt: 'Find jobs matching my profile',
          primary: true,
          icon: 'briefcase',
        },
        {
          id: 'resume-studio',
          label: 'Open Resume Studio',
          prompt: 'Open Resume Optimizer',
          icon: 'sparkles',
        },
        {
          id: 'hermes-brain',
          label: 'Inspect Hermes Brain',
          openTab: 'brain',
          icon: 'brain',
        },
      ];
      return {
        headline: 'Hey — want me to match roles to your resume?',
        description:
          'I can search 859+ direct ATS feeds from your saved profile, open Resume Studio, or remember your preferences.',
        rotatingHints: [
          'Match roles to your resume',
          'Jump to Studio or Career Pages',
          'Learns preferences as you go',
        ],
        actions,
      };
    }

    if (screen === 'login') {
      const actions: CalloutQuickAction[] = [
        {
          id: 'approval-help',
          label: 'Approval & access help',
          prompt: 'Explain account approval status',
          primary: true,
          icon: 'sparkles',
        },
        {
          id: 'see-pricing',
          label: 'See plans & features',
          prompt: 'Take me to Pricing',
          icon: 'compass',
        },
      ];
      return {
        headline: 'Hey, how can I help you get started?',
        description:
          'Ask about account approval status, Starter vs. Pro features, or explore QuickJob’s 859+ direct employer feeds.',
        rotatingHints: [
          'Hey, how can I help?',
          'Account approval & access support',
          'Switch between 4 QuickJob themes',
        ],
        actions,
      };
    }

    const actions: CalloutQuickAction[] = [
      {
        id: 'search-profile',
        label: 'Match jobs by skills',
        openTab: 'profile_search',
        primary: true,
        icon: 'briefcase',
      },
      {
        id: 'explore-themes',
        label: 'Try Cobalt theme',
        prompt: 'Switch to Cobalt theme',
        icon: 'palette',
      },
      {
        id: 'pricing-tour',
        label: 'Show Pricing & ATS feeds',
        prompt: 'Take me to Pricing',
        icon: 'compass',
      },
    ];
    return {
      headline: 'Hey — how can I help today?',
      description:
        'Search 859+ direct company ATS jobs by your skills, navigate any section, or switch themes live.',
      rotatingHints: [
        'Hey — how can I help?',
        'Find jobs by your resume profile',
        'Navigate sections & 4 live themes',
      ],
      actions,
    };
  }, [screen]);

  useEffect(() => {
    if (!calloutVisible || isOpen || calloutPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const interval = window.setInterval(() => {
      setHintIdx((prev) => (prev + 1) % calloutSpec.rotatingHints.length);
    }, 4500);
    return () => window.clearInterval(interval);
  }, [calloutVisible, isOpen, calloutPaused, calloutSpec.rotatingHints.length]);

  const handleDismissCallout = () => {
    setCalloutDismissed(true);
    setCalloutVisible(false);
    try {
      window.sessionStorage.setItem(CALLOUT_DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore storage write failure
    }
  };

  const handleOpenDrawer = (tab: WidgetTab = 'chat') => {
    setCalloutDismissed(true);
    setCalloutVisible(false);
    setWidgetTab(tab);
    setIsOpen(true);
  };

  const handleCalloutAction = (item: CalloutQuickAction) => {
    setCalloutDismissed(true);
    setCalloutVisible(false);
    try {
      window.sessionStorage.setItem(CALLOUT_DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setIsOpen(true);
    if (item.openTab) {
      setWidgetTab(item.openTab);
      return;
    }
    setWidgetTab('chat');
    if (item.prompt) {
      void handleSend(item.prompt);
    } else if (item.directActions?.length) {
      onExecuteActions(item.directActions);
    }
  };

  if (!isOpen) {
    return (
      <div className="qj-agent-root">
        {calloutVisible && !calloutDismissed && (
          <section
            className="qj-agent-callout"
            aria-label="QuickJob Hermes quick actions"
            data-testid="qj-hermes-callout"
            onMouseEnter={() => setCalloutPaused(true)}
            onMouseLeave={() => setCalloutPaused(false)}
            onFocus={() => setCalloutPaused(true)}
            onBlur={() => setCalloutPaused(false)}
          >
            <div className="qj-agent-callout__head">
              <div className="qj-agent-callout__title-row">
                <span className="qj-agent-callout__dot" aria-hidden="true" />
                <h3 className="qj-agent-callout__headline">{calloutSpec.headline}</h3>
              </div>
              <button
                type="button"
                className="qj-agent-callout__close"
                onClick={handleDismissCallout}
                aria-label="Dismiss greeting callout"
                data-testid="qj-hermes-callout-dismiss"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>

            <p className="qj-agent-callout__copy">{calloutSpec.description}</p>

            <div className="qj-agent-callout__actions">
              {calloutSpec.actions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`qj-agent-callout__pill ${item.primary ? 'qj-agent-callout__pill--primary' : ''}`}
                  onClick={() => handleCalloutAction(item)}
                >
                  {renderCalloutIcon(item.icon)}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            <div className="qj-agent-callout__foot">
              <span>Self-evolving memory + ATS index</span>
              <button
                type="button"
                className="qj-agent-callout__cta"
                onClick={() => handleOpenDrawer('chat')}
              >
                <span>Open Copilot</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        <button
          type="button"
          className="qj-agent-launcher"
          onClick={() => handleOpenDrawer('chat')}
          aria-label="Open QuickJob Hermes Copilot"
          data-testid="qj-hermes-launcher"
        >
          <span className="qj-agent-launcher__pulse" aria-hidden="true">
            <Sparkles size={15} />
          </span>
          <span className="qj-agent-launcher__text">
            <span className="qj-agent-launcher__title">QuickJob AI · Hermes</span>
            <span className="qj-agent-launcher__sub">
              {calloutSpec.rotatingHints[hintIdx % calloutSpec.rotatingHints.length]}
            </span>
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="qj-agent-root" role="dialog" aria-label="QuickJob Hermes Copilot" data-testid="qj-hermes-drawer">
      <div className="qj-agent-drawer">
        {/* Header */}
        <div className="qj-agent-header">
          <div className="qj-agent-brand">
            <span className="qj-agent-badge-icon" aria-hidden="true">
              <Sparkles size={16} />
            </span>
            <div className="qj-agent-title-wrap">
              <div className="qj-agent-title">QuickJob Hermes Copilot</div>
              <div className="qj-agent-meta">
                {skills.length} skills · {memories.length} memories · {screen}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="qj-agent-icon-btn"
            onClick={() => setIsOpen(false)}
            aria-label="Close QuickJob Hermes Copilot"
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation Tabs inside Agent */}
        <div className="qj-agent-tabs" role="tablist" aria-label="Hermes Copilot modes">
          <button
            type="button"
            role="tab"
            className="qj-agent-tab"
            aria-selected={widgetTab === 'chat'}
            onClick={() => setWidgetTab('chat')}
          >
            <MessageSquare size={13} />
            <span>Copilot</span>
          </button>
          <button
            type="button"
            role="tab"
            className="qj-agent-tab"
            aria-selected={widgetTab === 'profile_search'}
            onClick={() => setWidgetTab('profile_search')}
          >
            <Briefcase size={13} />
            <span>Profile Match</span>
          </button>
          <button
            type="button"
            role="tab"
            className="qj-agent-tab"
            aria-selected={widgetTab === 'brain'}
            onClick={() => setWidgetTab('brain')}
          >
            <Brain size={13} />
            <span>Brain ({skills.length})</span>
          </button>
        </div>

        {/* Tab 1: Chat + Live Actions + Profile Jobs */}
        {widgetTab === 'chat' && (
          <>
            <div className="qj-agent-body">
              {messages.length === 0 && (
                <div className="qj-agent-card">
                  <div className="text-xs font-semibold">How I help on QuickJob</div>
                  <p className="text-xs opacity-80 leading-relaxed m-0">
                    Ask me to navigate pages or switch themes, explain pricing/approvals, search 859+ corporate ATS boards
                    from your profile, or learn preferences across visits.
                  </p>
                </div>
              )}

              <div className="qj-agent-chips">
                {contextualPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="qj-agent-chip"
                    onClick={() => void handleSend(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`qj-agent-msg ${msg.role === 'user' ? 'qj-agent-msg--user' : 'qj-agent-msg--assistant'}`}
                >
                  <div className="qj-agent-bubble">
                    {msg.role === 'assistant' ? renderFormattedMessage(msg.content) : msg.content}
                  </div>

                  {/* Executed UI Navigation Action Pills */}
                  {msg.role === 'assistant' && Array.isArray(msg.actions) && msg.actions.length > 0 && (
                    <div className="qj-agent-actions-row">
                      {msg.actions.map((act, idx) => (
                        <button
                          key={`${msg.id}_act_${idx}`}
                          type="button"
                          className="qj-agent-action-pill"
                          onClick={() => onExecuteActions([act])}
                          title="Run navigation action again"
                        >
                          <Compass size={11} />
                          <span>{act.label || act.target}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Matched Job Cards from Candidate Profile */}
                  {msg.role === 'assistant' && Array.isArray(msg.jobs) && msg.jobs.length > 0 && (
                    <div className="qj-agent-job-list">
                      {msg.jobs.map((job) => (
                        <div key={job.id} className="qj-agent-job-card">
                          <div className="qj-agent-job-head">
                            <div>
                              <div className="qj-agent-job-title">{job.job_title}</div>
                              <div className="qj-agent-job-sub">
                                {job.company} · {job.location}
                              </div>
                            </div>
                            <span className="qj-agent-job-score">{job.ats_score || job.match_score || 85}% ATS</span>
                          </div>
                          {Array.isArray(job.key_skills) && job.key_skills.length > 0 && (
                            <div className="qj-agent-job-sub">
                              Skills: {job.key_skills.slice(0, 5).join(', ')}
                            </div>
                          )}
                          <div className="qj-agent-job-cta">
                            <CopyAutoScriptButton job={job} variant="pill" />
                            {job.application_url && (
                              <a
                                href={job.application_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="qj-agent-mini-btn"
                              >
                                <ExternalLink size={11} />
                                <span>Apply Direct</span>
                              </a>
                            )}
                            {isAuthenticated && (
                              <button
                                type="button"
                                className="qj-agent-mini-btn"
                                onClick={() =>
                                  onExecuteActions([
                                    {
                                      type: 'tailor_job',
                                      target: job.id,
                                      label: 'Tailor in Studio',
                                      payload: { job },
                                    },
                                  ])
                                }
                              >
                                <Wand2 size={11} />
                                <span>Tailor Resume</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Feedback & Evolution Controls */}
                  {msg.role === 'assistant' && !msg.id.startsWith('err_') && (
                    <div className="qj-agent-feedback-bar">
                      <span>{msg.skill_used ? `Skill: ${msg.skill_used}` : 'Hermes Copilot'}</span>
                      <div className="qj-agent-feedback-btns">
                        <button
                          type="button"
                          className="qj-agent-fb-btn"
                          data-active={msg.feedback === 'helpful'}
                          onClick={() => void handleFeedback(msg.id, 'helpful')}
                          title="Helpful — reinforce this Hermes playbook"
                        >
                          <ThumbsUp size={11} />
                        </button>
                        <button
                          type="button"
                          className="qj-agent-fb-btn"
                          data-active={msg.feedback === 'unhelpful'}
                          onClick={() => void handleFeedback(msg.id, 'unhelpful')}
                          title="Improve — teach Hermes how to handle this better"
                        >
                          <ThumbsDown size={11} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="qj-agent-msg qj-agent-msg--assistant">
                  <div className="qj-agent-bubble flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    <span>Thinking with Hermes memory & ATS index...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              className="qj-agent-composer"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
            >
              <textarea
                rows={1}
                className="qj-agent-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Ask Hermes to navigate or match jobs..."
                aria-label="Message QuickJob Hermes Copilot"
              />
              <button
                type="submit"
                className="qj-agent-send"
                disabled={sending || !input.trim()}
                aria-label="Send message"
              >
                <Send size={15} />
              </button>
            </form>
          </>
        )}

        {/* Tab 2: Profile-Based Job Search */}
        {widgetTab === 'profile_search' && (
          <div className="qj-agent-body">
            <div className="qj-agent-card">
              <div className="text-xs font-bold flex items-center justify-between gap-2">
                <span>Active Profile Snapshot</span>
                {effectiveProfile?.name && (
                  <span className="qj-agent-meta">{String(effectiveProfile.name)}</span>
                )}
              </div>
              {effectiveProfile ? (
                <p className="text-xs opacity-80 m-0">
                  Loaded skills & roles from your profile automatically. Tweak below if you want a focused run.
                </p>
              ) : (
                <p className="text-xs opacity-80 m-0">
                  No uploaded resume active yet — enter your role and core skills below or{' '}
                  <button
                    type="button"
                    className="underline font-semibold cursor-pointer"
                    onClick={() =>
                      onExecuteActions([
                        isAuthenticated
                          ? { type: 'switch_workspace_tab', target: 'profiles', label: 'Profiles' }
                          : { type: 'navigate_screen', target: 'login', label: 'Sign In' },
                      ])
                    }
                  >
                    {isAuthenticated ? 'upload in Profiles' : 'sign in to save a profile'}
                  </button>
                  .
                </p>
              )}
            </div>

            <div className="qj-agent-card">
              <label className="text-xs font-semibold" htmlFor="qj-agent-role-input">
                Target Role
              </label>
              <input
                id="qj-agent-role-input"
                type="text"
                className="qj-agent-input"
                value={quickRole}
                onChange={(e) => setQuickRole(e.target.value)}
                placeholder="e.g. Backend Engineer, FastAPI Developer"
              />

              <label className="text-xs font-semibold mt-1" htmlFor="qj-agent-skills-input">
                Skills (comma-separated)
              </label>
              <input
                id="qj-agent-skills-input"
                type="text"
                className="qj-agent-input"
                value={quickSkillsText}
                onChange={(e) => setQuickSkillsText(e.target.value)}
                placeholder="e.g. Python, FastAPI, PostgreSQL, Docker"
              />

              <label className="text-xs font-semibold mt-1" htmlFor="qj-agent-loc-input">
                Preferred Location
              </label>
              <input
                id="qj-agent-loc-input"
                type="text"
                className="qj-agent-input"
                value={quickLocation}
                onChange={(e) => setQuickLocation(e.target.value)}
                placeholder="All India (Remote & Nationwide)"
              />

              <button
                type="button"
                className="qj-agent-send w-full mt-2 gap-2 px-3"
                style={{ width: '100%' }}
                onClick={handleRunProfileSearch}
                disabled={sending}
              >
                <Briefcase size={14} />
                <span className="text-xs font-bold">Find Direct ATS Jobs for My Profile</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Self-Evolving Memory & Skills Inspector */}
        {widgetTab === 'brain' && (
          <div className="qj-agent-body">
            <div className="qj-agent-card">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold">Self-Evolution Loop</div>
                  <div className="text-[11px] opacity-75">
                    Distills conversation patterns into persistent SKILL.md playbooks & preferences.
                  </div>
                </div>
                <button
                  type="button"
                  className="qj-agent-mini-btn"
                  onClick={() => void handleManualEvolve()}
                  disabled={evolving || !sessionId}
                >
                  {evolving ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                  <span>Evolve Now</span>
                </button>
              </div>
            </div>

            <div className="qj-agent-card">
              <div className="text-xs font-bold">Persistent Memory ({memories.length})</div>
              <form className="flex gap-1.5" onSubmit={(e) => void handleAddMemory(e)}>
                <input
                  type="text"
                  className="qj-agent-input"
                  value={newMemoryText}
                  onChange={(e) => setNewMemoryText(e.target.value)}
                  placeholder="Add preference (e.g. Remote Pune Python)..."
                />
                <button type="submit" className="qj-agent-send" aria-label="Save memory">
                  <Plus size={15} />
                </button>
              </form>
              {memories.length === 0 ? (
                <div className="text-xs opacity-70">No saved preferences yet.</div>
              ) : (
                <div className="flex flex-col gap-1.5 mt-1">
                  {memories.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-start justify-between gap-2 text-xs p-2 rounded border"
                      style={{ borderColor: 'var(--color-rule)', background: 'var(--color-paper)' }}
                    >
                      <span>{m.memory_text}</span>
                      <button
                        type="button"
                        className="opacity-70 hover:opacity-100 cursor-pointer"
                        onClick={() => void handleDeleteMemory(m.id)}
                        aria-label="Forget memory"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="qj-agent-card">
              <div className="text-xs font-bold">Learned & Seeded Skills ({skills.length})</div>
              <div className="flex flex-col gap-2">
                {skills.map((s) => (
                  <div
                    key={s.slug}
                    className="text-xs p-2 rounded border flex flex-col gap-1"
                    style={{ borderColor: 'var(--color-rule)', background: 'var(--color-paper)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{s.name}</span>
                      <span className="qj-agent-meta">
                        {s.created_by} · v{s.version} · {s.use_count} uses
                      </span>
                    </div>
                    <div className="opacity-80">{s.description}</div>
                  </div>
                ))}
              </div>
            </div>

            {evolutionLog.length > 0 && (
              <div className="qj-agent-card">
                <div className="text-xs font-bold">Recent Evolution Log</div>
                <div className="flex flex-col gap-1">
                  {evolutionLog.slice(0, 5).map((ev) => (
                    <div key={ev.id} className="text-[11px] opacity-80 flex items-center gap-1.5">
                      <Check size={11} />
                      <span>{ev.summary}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuickJobHermesWidget;
