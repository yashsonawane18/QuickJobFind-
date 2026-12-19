"""
QuickJob Hermes Copilot Engine (`hermes_agent_engine.py`).

Implements Hermes-style persistent memory recall, procedural skill matching,
website navigation action planning, profile-based direct ATS job discovery,
and closed-loop self-evolution (distilling new SKILL.md playbooks and user
preferences from interactions & feedback).
"""

import asyncio
import json
import re
import uuid
from typing import Any, Awaitable, Callable, Dict, List, Optional

import httpx

from db_store import db_list_user_profiles
from hermes_agent_store import (
    append_agent_message,
    ensure_agent_session,
    get_subject_key,
    list_evolution_log,
    list_memories,
    list_session_messages,
    list_skills,
    log_evolution_event,
    match_relevant_skills,
    record_message_feedback,
    record_skill_usage,
    save_memory,
    upsert_skill,
)
from resume_optimizer import (
    _call_gemini_model,
    _call_nvidia_fallback,
    get_gemini_config,
)

AGENT_PLAN_SCHEMA: Dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "reply": {"type": "STRING", "description": "Helpful, concise response to the user in plain language."},
        "skill_used": {"type": "STRING", "description": "Slug of the main skill used."},
        "actions": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "type": {
                        "type": "STRING",
                        "description": "One of: navigate_screen, scroll_section, switch_theme, switch_workspace_tab, apply_discover_filters, prefill_contact",
                    },
                    "target": {"type": "STRING", "description": "Screen, section anchor (#pricing), themeId, tab name, or contact topic."},
                    "label": {"type": "STRING", "description": "Short human-readable UI badge label."},
                    "payload_json": {"type": "STRING", "description": "Optional JSON object string with extra parameters."},
                },
                "required": ["type", "target", "label"],
            },
        },
        "job_search": {
            "type": "OBJECT",
            "properties": {
                "should_search": {"type": "BOOLEAN"},
                "query": {"type": "STRING"},
                "location": {"type": "STRING"},
                "work_mode": {"type": "STRING"},
                "skills": {"type": "ARRAY", "items": {"type": "STRING"}},
                "sync_discover": {"type": "BOOLEAN"},
            },
            "required": ["should_search"],
        },
        "memory_to_save": {"type": "STRING", "description": "Durable user preference or fact worth remembering across sessions, or empty string."},
        "skill_to_evolve": {
            "type": "OBJECT",
            "properties": {
                "should_evolve": {"type": "BOOLEAN"},
                "slug": {"type": "STRING"},
                "name": {"type": "STRING"},
                "description": {"type": "STRING"},
                "trigger_hints": {"type": "STRING"},
                "playbook_md": {"type": "STRING"},
            },
            "required": ["should_evolve"],
        },
    },
    "required": ["reply", "skill_used", "actions", "job_search", "memory_to_save"],
}

REFLECTION_SCHEMA: Dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "memory_to_save": {"type": "STRING"},
        "memory_scope": {"type": "STRING", "description": "user or global"},
        "should_create_or_update_skill": {"type": "BOOLEAN"},
        "skill_slug": {"type": "STRING"},
        "skill_name": {"type": "STRING"},
        "skill_description": {"type": "STRING"},
        "skill_triggers": {"type": "STRING"},
        "skill_playbook_md": {"type": "STRING"},
        "summary": {"type": "STRING"},
    },
    "required": ["memory_to_save", "should_create_or_update_skill", "summary"],
}

THEME_ALIASES: Dict[str, tuple] = {
    "ultraviolet-night": ("ultraviolet-night", "Night"),
    "night": ("ultraviolet-night", "Night"),
    "dark": ("ultraviolet-night", "Night"),
    "ultraviolet-lavender": ("ultraviolet-lavender", "Lavender"),
    "lavender": ("ultraviolet-lavender", "Lavender"),
    "rim": ("rim", "Rim"),
    "carbon": ("rim", "Rim"),
    "amber": ("rim", "Rim"),
    "cobalt": ("cobalt", "Cobalt"),
    "blue": ("cobalt", "Cobalt"),
    "editorial": ("cobalt", "Cobalt"),
}

SECTION_ALIASES: Dict[str, tuple] = {
    "pricing": ("#pricing", "Pricing tiers"),
    "cost": ("#pricing", "Pricing tiers"),
    "plan": ("#pricing", "Pricing tiers"),
    "engine": ("#engine", "Corporate Job Engine"),
    "studio": ("#studio", "Resume Tailoring Studio"),
    "comparison": ("#comparison", "Comparison"),
    "compare": ("#comparison", "Comparison"),
    "workflow": ("#workflow", "Workflow screens"),
    "boards": ("#boards", "Verified ATS Boards"),
    "ats": ("#boards", "Verified ATS Boards"),
    "faq": ("#faq", "Questions & FAQ"),
    "contact": ("#contact", "Contact QuickJob"),
    "support": ("#contact", "Contact QuickJob"),
    "email": ("#contact", "Contact QuickJob"),
    "top": ("#top", "Top of overview"),
}

TAB_ALIASES: Dict[str, tuple] = {
    "discover": ("discover", "Discover Jobs"),
    "profile": ("profiles", "My Profiles & Resume"),
    "profiles": ("profiles", "My Profiles & Resume"),
    "upload resume": ("profiles", "Upload Resume"),
    "resume studio": ("resume_optimizer", "Resume Optimizer Studio"),
    "resume optimizer": ("resume_optimizer", "Resume Optimizer Studio"),
    "tailor": ("resume_optimizer", "Resume Optimizer Studio"),
    "career pages": ("career_pages", "Career Pages (859+)"),
    "companies": ("career_pages", "Career Pages (859+)"),
    "archive": ("archive", "Job Archive"),
    "saved": ("saved", "Saved Jobs"),
    "admin": ("admin_approvals", "Admin Approvals"),
    "approvals": ("admin_approvals", "Admin Approvals"),
}


async def _run_structured_llm(prompt: str, schema: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Calls Gemini dual-key pool or NVIDIA fallback with a strict time budget so UI never times out."""
    cfg = get_gemini_config()
    api_keys = cfg.get("api_keys") or []
    nvidia_key = cfg.get("nvidia_api_key") or ""
    if not api_keys and not nvidia_key:
        return None

    timeout = httpx.Timeout(connect=4.0, read=8.0, write=6.0, pool=4.0)
    models = (cfg.get("models") or ["gemini-2.5-flash", "gemini-2.5-flash-lite"])[:2]

    async def _attempt() -> Optional[Dict[str, Any]]:
        async with httpx.AsyncClient(timeout=timeout) as client:
            for key in api_keys[:2]:
                for model in models:
                    try:
                        return await _call_gemini_model(client, cfg, key, model, prompt, schema, simple=False)
                    except Exception:
                        continue
            if nvidia_key:
                try:
                    return await _call_nvidia_fallback(client, cfg, prompt)
                except Exception:
                    return None
        return None

    try:
        return await asyncio.wait_for(_attempt(), timeout=11.0)
    except Exception:
        return None


def _resolve_active_profile(
    user_id: Optional[int],
    context: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    """Merges signed-in DB saved profile with live frontend workspace profile."""
    ctx_profile = context.get("resumeProfile")
    if isinstance(ctx_profile, dict) and (ctx_profile.get("skills") or ctx_profile.get("top_skills") or ctx_profile.get("target_roles") or ctx_profile.get("summary")):
        return ctx_profile

    if user_id is not None:
        try:
            saved = db_list_user_profiles(user_id)
            if saved:
                active = next((p for p in saved if p.get("is_active")), saved[0])
                return active
        except Exception as exc:
            print(f"[hermes_agent] Could not load user profiles: {exc}")
    return None


def _extract_location_hint(text: str, memories: List[Dict[str, Any]], profile: Optional[Dict[str, Any]]) -> str:
    lower = text.lower()
    known_cities = [
        ("bengaluru", "Bengaluru, India"),
        ("bangalore", "Bengaluru, India"),
        ("pune", "Pune, India"),
        ("hyderabad", "Hyderabad, India"),
        ("mumbai", "Mumbai, India"),
        ("chennai", "Chennai, India"),
        ("delhi", "Delhi NCR, India"),
        ("noida", "Delhi NCR, India"),
        ("gurgaon", "Delhi NCR, India"),
        ("gurugram", "Delhi NCR, India"),
        ("remote", "Remote"),
    ]
    for token, normalized in known_cities:
        if token in lower:
            return normalized

    for mem in memories:
        mem_l = (mem.get("memory_text") or "").lower()
        for token, normalized in known_cities:
            if token in mem_l:
                return normalized

    if profile and profile.get("location"):
        return str(profile["location"])
    return "All India (Remote & Nationwide)"


def _extract_work_mode_hint(text: str, memories: List[Dict[str, Any]]) -> str:
    msg_l = text.lower()
    if any(k in msg_l for k in ("remote only", "fully remote", "only remote", "specially give the remote", "remote opportunit", "remote role", "remote job", "wfh", "work from home")):
        return "remote_only"
    combined = f"{text} " + " ".join(m.get("memory_text", "") for m in memories[:5])
    lower = combined.lower()
    if "remote only" in lower or "fully remote" in lower or "prefer remote" in lower:
        return "remote_only"
    if "hybrid" in lower:
        return "hybrid"
    if "onsite" in lower or "on-site" in lower:
        return "onsite"
    return "remote_included"


def _build_profile_query(
    message: str,
    profile: Optional[Dict[str, Any]],
    memories: List[Dict[str, Any]],
) -> tuple:
    """Derives search role query & skill list from message, profile, and Hermes memory."""
    lower = message.lower()
    skills: List[str] = []
    if profile:
        raw_skills = profile.get("top_skills") or profile.get("skills") or []
        if isinstance(raw_skills, list):
            skills = [str(s).strip() for s in raw_skills if str(s).strip()][:12]

    role_query = ""
    if profile:
        roles = profile.get("target_roles") or []
        if isinstance(roles, list) and roles:
            role_query = str(roles[0]).strip()
        elif profile.get("primary_domain"):
            role_query = str(profile["primary_domain"]).strip()

    # Check if user explicitly asked for a specific role title in chat (never treat "matching my profile" as a job title)
    role_match = re.search(
        r"(?:find|search|show|get|looking for|match)\s+(?:me\s+)?(?:jobs\s+(?:for|as|in)\s+|roles\s+(?:for|in)\s+)?([a-zA-Z0-9+#.\-/ ]{3,45}?)(?:\s+(?:in|at|with|based|using|remote|hybrid|matching)|$)",
        lower,
    )
    if role_match:
        candidate_q = role_match.group(1).strip()
        generic_fragments = (
            "profile", "resume", "matching", "recommend", "best", "good",
            "jobs", "roles", "openings", "more", "opportunit", "specially",
            "specifically", "give", "fetch", "another", "batch", "remote",
        )
        is_generic = candidate_q in {"me", "jobs", "roles", "more"} or any(frag in candidate_q for frag in generic_fragments)
        if not is_generic and len(candidate_q) >= 3:
            role_query = candidate_q.title()

    if not role_query and skills:
        role_query = f"{skills[0]} {skills[1]}".strip() if len(skills) > 1 else skills[0]

    # Also harvest inline skills if visitor doesn't have a saved profile yet
    if not skills:
        common_tech = [
            "python", "fastapi", "django", "react", "typescript", "javascript", "node.js", "nodejs",
            "java", "spring boot", "go", "golang", "aws", "docker", "kubernetes", "sql", "postgresql",
            "pytorch", "llm", "genai", "langchain", "next.js", "flutter", "devops", "data engineer",
        ]
        found = [t.title() for t in common_tech if t in lower]
        if found:
            skills = found
            if not role_query:
                role_query = f"{found[0]} Engineer"

    if not role_query:
        for mem in memories:
            m_text = mem.get("memory_text") or ""
            m = re.search(r"(?:target role|prefers?|looking for)\s*:?\s*([a-zA-Z0-9+#.\-/ ]{3,40})", m_text, re.I)
            if m:
                role_query = m.group(1).strip()
                break

    return (role_query or "Software Engineer", skills)


def _deterministic_plan(
    message: str,
    context: Dict[str, Any],
    profile: Optional[Dict[str, Any]],
    memories: List[Dict[str, Any]],
    is_authenticated: bool,
) -> Dict[str, Any]:
    """Guaranteed fast plan engine (runs immediately if AI key is unavailable or for instant commands)."""
    lower = message.lower().strip()
    actions: List[Dict[str, Any]] = []
    skill_used = "quickjob-navigation"
    memory_to_save = ""
    reply_parts: List[str] = []

    screen = context.get("screen") or "landing"

    # Explicit "remember ..." capture
    rem_match = re.search(r"\b(?:remember|note|save preference|keep in mind)\s+(?:that\s+)?(.{6,200})", message, re.I)
    if rem_match:
        memory_to_save = rem_match.group(1).strip().rstrip(".")
        reply_parts.append(f"Got it — I saved that to your persistent Hermes memory: **\"{memory_to_save}\"**.")
        skill_used = "profile-job-matching"

    # Theme switching
    if any(k in lower for k in ("theme", "palette", "mode", "color", "switch to ", "cobalt", "lavender", "rim", "night")):
        for alias, (theme_id, label) in THEME_ALIASES.items():
            if re.search(rf"\b{re.escape(alias)}\b", lower):
                actions.append({
                    "type": "switch_theme",
                    "target": theme_id,
                    "label": f"Theme: {label}",
                })
                reply_parts.append(f"Switched QuickJob's theme to **{label}** across both the landing page and workspace.")
                break

    # Internal workspace tab routing (require explicit navigation intent so phrases like "matching my profile" trigger job search instead)
    matched_tab = None
    explicit_nav_verb = any(
        v in lower
        for v in ("open ", "go to ", "show ", "switch to ", "take me to ", "navigate to ", "view ", "upload ")
    )
    for alias, (tab_id, label) in TAB_ALIASES.items():
        if re.search(rf"\b{re.escape(alias)}\b", lower):
            if tab_id == "profiles" and ("job" in lower or "role" in lower or not explicit_nav_verb):
                continue
            matched_tab = (tab_id, label)
            break

    if matched_tab:
        tab_id, tab_label = matched_tab
        if is_authenticated:
            if screen != "dashboard":
                actions.append({"type": "navigate_screen", "target": "dashboard", "label": "Open Workspace"})
            actions.append({"type": "switch_workspace_tab", "target": tab_id, "label": f"Tab: {tab_label}"})
            reply_parts.append(f"Opened **{tab_label}** in your workspace.")
        else:
            actions.append({"type": "navigate_screen", "target": "login", "label": "Sign In for Workspace"})
            reply_parts.append(f"**{tab_label}** lives inside the authenticated workspace — I opened Sign In so you can jump straight in.")

    # Landing section scrolling
    if not matched_tab:
        for alias, (anchor, label) in SECTION_ALIASES.items():
            if re.search(rf"\b{re.escape(alias)}\b", lower) and any(
                verb in lower for verb in ("go", "open", "show", "scroll", "take me", "navigate", "pricing", "contact", "faq", "support", "engine", "studio", "boards")
            ):
                if screen != "landing":
                    actions.append({"type": "navigate_screen", "target": "landing", "label": "Overview"})
                actions.append({"type": "scroll_section", "target": anchor, "label": f"Section: {label}"})
                if anchor == "#contact":
                    actions.append({
                        "type": "prefill_contact",
                        "target": "support",
                        "label": "Prepared support email",
                        "payload": {"topic": "support", "message": message[:300]},
                    })
                    reply_parts.append("I scrolled to **Contact QuickJob** and pre-filled your inquiry for `quickjob.ai.finder@gmail.com`.")
                else:
                    reply_parts.append(f"Navigated to **{label}** (`{anchor}`).")
                break

    # Login / Sign up intent
    if any(k in lower for k in ("sign in", "login", "log in", "sign up", "register", "create account")):
        actions.append({"type": "navigate_screen", "target": "login", "label": "Open Sign In"})
        reply_parts.append("Opened the **QuickJob Sign In / Registration** screen.")

    # Job search based on profile intent
    wants_job_search = any(
        k in lower
        for k in (
            "find job", "find me job", "search job", "match job", "job for me",
            "fetch job", "fetch more", "more job", "more remote", "more role",
            "show more", "next job", "another batch", "get job", "give me job",
            "show job", "remote opportunit", "remote role", "remote job",
            "my profile", "based on my resume", "based on my profile", "recommend job",
            "openings", "vacancies", "hiring", "jobs in ",
        )
    )

    if wants_job_search:
        skill_used = "profile-job-matching"
        role_q, skills = _build_profile_query(message, profile, memories)
        loc = _extract_location_hint(message, memories, profile)
        work_mode = _extract_work_mode_hint(message, memories)
        if is_authenticated and screen == "dashboard":
            actions.append({
                "type": "apply_discover_filters",
                "target": role_q,
                "label": f"Filter: {role_q}",
                "payload": {"query": role_q, "location": loc, "workMode": work_mode, "skills": skills[:8]},
            })
        return {
            "reply": " ".join(reply_parts) if reply_parts else f"Searching direct corporate ATS feeds for **{role_q}** ({loc}) matched to your profile.",
            "skill_used": skill_used,
            "actions": actions,
            "job_search": {
                "should_search": True,
                "query": role_q,
                "location": loc,
                "work_mode": work_mode,
                "skills": skills,
                "sync_discover": bool(is_authenticated and screen == "dashboard"),
            },
            "memory_to_save": memory_to_save,
        }

    # Customer FAQ / support guidance fallback
    if not reply_parts:
        skill_used = "customer-support-triage"
        if "price" in lower or "pricing" in lower or "free" in lower or "cost" in lower or "pro" in lower:
            reply = (
                "QuickJob offers **Starter (`Rs 0/month`)** for direct access to 859+ corporate ATS boards and deterministic skill matching, "
                "**Pro Workspace (`Rs 999/month`)** for unlimited dual-key Gemini Resume Tailoring with keyword diff and DOCX/PDF export, "
                "and **Team / Agency (Custom)** for multi-candidate teams."
            )
        elif "pending" in lower or "approv" in lower:
            reply = (
                "Accounts requiring manual verification show **Pending Approval** until approved by an admin in **Admin Approvals**. "
                "For urgent activation, reach `quickjob.ai.finder@gmail.com` or ask me to take you to **Contact QuickJob**."
            )
        else:
            reply = (
                "I'm **QuickJob Hermes Copilot**. I can:\n"
                "- **Navigate any section or tab** (e.g., *\"Go to Pricing\"*, *\"Switch to Cobalt theme\"*, *\"Open Resume Studio\"*)\n"
                "- **Search direct ATS jobs from your profile** (e.g., *\"Find remote FastAPI jobs matching my profile\"*)\n"
                "- **Learn & evolve over time** — tell me preferences like *\"Remember I prefer Pune or Remote backend roles\"* or rate any reply!"
            )
    else:
        reply = "\n".join(reply_parts)

    return {
        "reply": reply,
        "skill_used": skill_used,
        "actions": actions,
        "job_search": {"should_search": False},
        "memory_to_save": memory_to_save,
    }


def _normalize_actions(raw_actions: Any, is_authenticated: bool) -> List[Dict[str, Any]]:
    cleaned: List[Dict[str, Any]] = []
    if not isinstance(raw_actions, list):
        return cleaned
    allowed_types = {
        "navigate_screen",
        "scroll_section",
        "switch_theme",
        "switch_workspace_tab",
        "apply_discover_filters",
        "prefill_contact",
    }
    for act in raw_actions[:5]:
        if not isinstance(act, dict):
            continue
        a_type = str(act.get("type") or "").strip()
        target = str(act.get("target") or "").strip()
        label = str(act.get("label") or target).strip()
        if a_type not in allowed_types or not target:
            continue
        if a_type == "switch_workspace_tab" and not is_authenticated:
            cleaned.append({"type": "navigate_screen", "target": "login", "label": "Sign In for Workspace"})
            continue
        payload: Dict[str, Any] = {}
        if isinstance(act.get("payload"), dict):
            payload = act["payload"]
        elif isinstance(act.get("payload_json"), str) and act["payload_json"].strip():
            try:
                parsed = json.loads(act["payload_json"])
                if isinstance(parsed, dict):
                    payload = parsed
            except Exception:
                pass
        cleaned.append({"type": a_type, "target": target, "label": label[:48], "payload": payload})
    return cleaned


async def run_agent_turn(
    message: str,
    visitor_id: str,
    session_id: Optional[str],
    context: Dict[str, Any],
    current_user: Optional[Dict[str, Any]],
    search_jobs_fn: Callable[..., Awaitable[List[Dict[str, Any]]]],
) -> Dict[str, Any]:
    """Executes one full Hermes Copilot turn: recall -> reason/tool -> search -> persist -> evolve."""
    user_id = current_user.get("id") if current_user else None
    user_email = current_user.get("email", "") if current_user else ""
    is_authenticated = bool(current_user and user_id is not None)
    screen = str(context.get("screen") or "landing")

    sid = ensure_agent_session(
        session_id=session_id,
        visitor_id=visitor_id,
        user_id=user_id,
        user_email=user_email,
        screen=screen,
    )
    subject_key = get_subject_key(user_id, visitor_id)

    # Save incoming user turn
    user_msg_id = f"msg_u_{uuid.uuid4().hex[:12]}"
    append_agent_message(sid, user_msg_id, "user", message)

    # 1. Load context snapshot (memories, relevant procedural skills, active profile, recent turns)
    memories = list_memories(subject_key, include_global=True, limit=14)
    matched_skills = match_relevant_skills(message, limit=3)
    profile = _resolve_active_profile(user_id, context)
    recent_msgs = list_session_messages(sid, limit=8)

    # 2. Try LLM structured Hermes planner first, fall back cleanly to deterministic router
    profile_summary = "None loaded yet"
    if profile:
        p_skills = profile.get("top_skills") or profile.get("skills") or []
        p_roles = profile.get("target_roles") or []
        profile_summary = json.dumps({
            "name": profile.get("name"),
            "primary_domain": profile.get("primary_domain"),
            "target_roles": p_roles[:4],
            "top_skills": p_skills[:12],
            "location": profile.get("location"),
            "experience_years": profile.get("total_experience_years"),
        }, ensure_ascii=False)

    memories_text = "\n".join(f"- ({m['scope']}) {m['memory_text']}" for m in memories) or "None yet."
    skills_text = "\n\n".join(
        f"### Skill `{s['slug']}` (by {s['created_by']}, score {s['helpful_count'] - s['unhelpful_count']}):\n{s['playbook_md'][:700]}"
        for s in matched_skills
    )
    history_text = "\n".join(f"{m['role'].upper()}: {m['content'][:350]}" for m in recent_msgs[:-1]) or "New session."

    prompt = (
        "You are QuickJob Hermes Copilot — an embedded website navigation, customer support, and profile-based job search agent "
        "powered by Hermes persistent memory and self-evolving SKILL.md playbooks.\n\n"
        f"## LIVE UI CONTEXT\n"
        f"- Current screen: {screen} (authenticated={is_authenticated})\n"
        f"- Active theme: {context.get('themeId', 'ultraviolet-night')}\n"
        f"- Active workspace tab: {context.get('activeTab', 'N/A')}\n"
        f"- Support contact email: quickjob.ai.finder@gmail.com\n"
        f"- Landing anchors: #top, #engine, #studio, #comparison, #workflow, #pricing, #boards, #faq, #contact\n"
        f"- Themes: ultraviolet-night (Night), ultraviolet-lavender (Lavender), rim (Rim), cobalt (Cobalt)\n"
        f"- Dashboard tabs: discover, profiles, resume_optimizer, career_pages, archive, saved, admin_approvals\n\n"
        f"## ACTIVE CANDIDATE PROFILE\n{profile_summary}\n\n"
        f"## HERMES PERSISTENT MEMORY\n{memories_text}\n\n"
        f"## MATCHED HERMES SKILLS (FOLLOW THESE PROCEDURES)\n{skills_text}\n\n"
        f"## RECENT CONVERSATION\n{history_text}\n\n"
        f"## USER MESSAGE\n{message}\n\n"
        "Instructions:\n"
        "1. Be concise, accurate, and actionable. Never invent job listings — set job_search.should_search=true to fetch real jobs.\n"
        "2. Emit typed `actions` whenever the user wants to navigate, change theme, open tabs, sign in, or prepare a contact email.\n"
        "3. If the user reveals a durable preference (location, remote rule, role focus, salary) or explicitly asks to remember something, put one crisp sentence in `memory_to_save`.\n"
        "4. Only set `skill_to_evolve.should_evolve=true` if you discover a genuinely reusable NEW customer-support or job-search procedure not already covered above.\n"
    )

    llm_plan = await _run_structured_llm(prompt, AGENT_PLAN_SCHEMA)
    det_plan = _deterministic_plan(message, context, profile, memories, is_authenticated)

    if isinstance(llm_plan, dict) and str(llm_plan.get("reply") or "").strip():
        plan = llm_plan
        # Merge deterministic navigation/search safety if LLM missed an explicit UI action
        llm_actions = _normalize_actions(plan.get("actions"), is_authenticated)
        if not llm_actions and det_plan.get("actions"):
            llm_actions = _normalize_actions(det_plan.get("actions"), is_authenticated)
        plan["actions"] = llm_actions
        if det_plan.get("job_search", {}).get("should_search") and not (plan.get("job_search") or {}).get("should_search"):
            plan["job_search"] = det_plan["job_search"]
    else:
        plan = det_plan
        plan["actions"] = _normalize_actions(plan.get("actions"), is_authenticated)

    skill_used = str(plan.get("skill_used") or (matched_skills[0]["slug"] if matched_skills else "customer-support-triage")).strip()
    record_skill_usage(skill_used)

    # 3. Persist any newly learned memory or self-evolved skill
    evolved_events: List[str] = []
    mem_note = str(plan.get("memory_to_save") or "").strip()
    if mem_note:
        saved_mem = save_memory(subject_key, mem_note, scope="user", source="agent")
        if saved_mem:
            log_evolution_event("memory_saved", f"Remembered: {mem_note}", session_id=sid)
            evolved_events.append(f"Remembered: {mem_note}")

    skill_ev = plan.get("skill_to_evolve")
    if isinstance(skill_ev, dict) and skill_ev.get("should_evolve") and skill_ev.get("playbook_md"):
        ev_saved = upsert_skill(
            slug=str(skill_ev.get("slug") or skill_ev.get("name") or "evolved-playbook"),
            name=str(skill_ev.get("name") or "Evolved QuickJob Playbook"),
            description=str(skill_ev.get("description") or "Autonomous skill learned by Hermes Copilot."),
            playbook_md=str(skill_ev.get("playbook_md") or ""),
            trigger_hints=str(skill_ev.get("trigger_hints") or ""),
            created_by="agent",
            session_id=sid,
        )
        evolved_events.append(f"Evolved skill `{ev_saved['slug']}` (v{ev_saved['version']})")

    # 4. Run real profile-based job search tool if requested
    matched_jobs: List[Dict[str, Any]] = []
    js = plan.get("job_search") or {}
    if isinstance(js, dict) and js.get("should_search"):
        default_q, default_skills = _build_profile_query(message, profile, memories)
        query = str(js.get("query") or default_q).strip() or default_q
        location = str(js.get("location") or _extract_location_hint(message, memories, profile)).strip()
        work_mode = str(js.get("work_mode") or _extract_work_mode_hint(message, memories)).strip()
        skills_list = js.get("skills") if isinstance(js.get("skills"), list) and js.get("skills") else default_skills

        # Exclude jobs already shown earlier in this conversation so "fetch more jobs" returns fresh roles
        seen_ids: List[str] = []
        for prev_msg in recent_msgs:
            for pj in (prev_msg.get("jobs") or []):
                jid = pj.get("id") if isinstance(pj, dict) else None
                if jid and str(jid) not in seen_ids:
                    seen_ids.append(str(jid))

        try:
            raw_jobs = await asyncio.wait_for(
                search_jobs_fn(
                    query=query,
                    location=location,
                    work_mode=work_mode,
                    skills=[str(s) for s in skills_list],
                    profile=profile,
                    user_email=user_email,
                    limit=6,
                    exclude_ids=seen_ids,
                ),
                timeout=12.0,
            )
            matched_jobs = raw_jobs[:6]
        except Exception as search_exc:
            print(f"[hermes_agent] Profile search tool error: {search_exc}")

    reply_text = str(plan.get("reply") or "").strip()
    if js.get("should_search"):
        if matched_jobs:
            profile_tag = f" for **{profile.get('name')}**" if profile and profile.get("name") else ""
            reply_text = (
                f"{reply_text}\n\n"
                f"Found **{len(matched_jobs)} direct ATS matches**{profile_tag} "
                f"(highest fit **{matched_jobs[0].get('ats_score', 85)}%** at {matched_jobs[0].get('company', 'Verified Employer')}). "
                f"Click any role below to inspect, apply directly, or tailor your resume in Studio."
            ).strip()
        else:
            reply_text = (
                f"{reply_text}\n\n"
                "No instant cached hits matched that exact filter — try switching to **All India (Remote & Nationwide)** or uploading your latest resume in **Profiles**."
            ).strip()

    assistant_msg_id = f"msg_a_{uuid.uuid4().hex[:12]}"
    saved_assistant = append_agent_message(
        session_id=sid,
        msg_id=assistant_msg_id,
        role="assistant",
        content=reply_text,
        actions=plan.get("actions") or [],
        jobs=matched_jobs,
        skill_used=skill_used,
    )

    return {
        "success": True,
        "session_id": sid,
        "message": saved_assistant,
        "evolved": evolved_events,
        "memories": list_memories(subject_key, include_global=True, limit=14),
        "skills": list_skills(limit=25),
        "evolution_log": list_evolution_log(limit=12),
    }


async def evolve_from_feedback_or_session(
    session_id: str,
    visitor_id: str,
    user_id: Optional[int],
    message_id: Optional[str] = None,
    feedback: Optional[str] = None,
    note: str = "",
) -> Dict[str, Any]:
    """Closed-loop Hermes evolution: updates skill scores and distills improved playbooks."""
    subject_key = get_subject_key(user_id, visitor_id)
    updated_msg = None
    if message_id and feedback in ("helpful", "unhelpful"):
        updated_msg = record_message_feedback(message_id, feedback, note)

    messages = list_session_messages(session_id, limit=12)
    skills = list_skills(limit=15)
    memories = list_memories(subject_key, include_global=True, limit=10)

    transcript = "\n".join(f"[{m['role']}] {m['content'][:400]}" for m in messages)
    skills_brief = "\n".join(f"- {s['slug']}: {s['description']} (score={s['helpful_count'] - s['unhelpful_count']})" for s in skills[:8])

    reflect_prompt = (
        "You are Hermes Self-Evolution Curator for QuickJob.\n"
        "Inspect this interaction, existing skills, and any user feedback/correction, and decide whether to:\n"
        "1. Save one concise durable preference/insight to persistent memory (`memory_to_save`), AND/OR\n"
        "2. Create a new reusable procedural `SKILL.md` playbook OR patch an existing skill so future customer/job interactions handle this better.\n\n"
        f"## FEEDBACK CONTEXT\n- rating: {feedback or 'manual_distill'}\n- correction_note: {note or 'None'}\n\n"
        f"## EXISTING SKILLS\n{skills_brief}\n\n"
        f"## CURRENT MEMORIES\n" + "\n".join(f"- {m['memory_text']}" for m in memories) + "\n\n"
        f"## RECENT TRANSCRIPT\n{transcript}\n"
    )

    reflection = await _run_structured_llm(reflect_prompt, REFLECTION_SCHEMA)
    evolved_items: List[str] = []

    if isinstance(reflection, dict):
        mem_text = str(reflection.get("memory_to_save") or "").strip()
        if mem_text:
            mem_scope = "global" if reflection.get("memory_scope") == "global" else "user"
            saved_m = save_memory(subject_key, mem_text, scope=mem_scope, source="evolution")
            if saved_m:
                evolved_items.append(f"Saved {mem_scope} memory: {mem_text}")
                log_evolution_event("memory_distilled", mem_text, session_id=session_id)

        if reflection.get("should_create_or_update_skill") and reflection.get("skill_playbook_md"):
            ev_s = upsert_skill(
                slug=str(reflection.get("skill_slug") or reflection.get("skill_name") or "customer-resolution-playbook"),
                name=str(reflection.get("skill_name") or "Evolved Customer Playbook"),
                description=str(reflection.get("skill_description") or "Self-evolved QuickJob procedure."),
                playbook_md=str(reflection.get("skill_playbook_md") or ""),
                trigger_hints=str(reflection.get("skill_triggers") or ""),
                created_by="agent",
                session_id=session_id,
            )
            evolved_items.append(f"Skill `{ev_s['slug']}` v{ev_s['version']}")
    elif note.strip():
        # Deterministic evolution guarantee even if LLM quota is exhausted
        saved_m = save_memory(subject_key, note.strip(), scope="user", source="feedback")
        if saved_m:
            evolved_items.append(f"Recorded preference from feedback: {note.strip()[:120]}")
            log_evolution_event("feedback_learned", note.strip()[:200], session_id=session_id)

    return {
        "success": True,
        "updated_message": updated_msg,
        "evolved": evolved_items,
        "memories": list_memories(subject_key, include_global=True, limit=14),
        "skills": list_skills(limit=25),
        "evolution_log": list_evolution_log(limit=12),
    }
