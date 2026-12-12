"""
Hermes-style Persistent Memory, Markdown Skill Store, and Evolution Ledger for QuickJob.

Stores:
- Durable multi-turn sessions & messages in SQLite (`quickjob_discovery.db`)
- Per-user and global memories (bounded, curated facts like Hermes MEMORY.md / USER.md)
- Seeded + self-evolved procedural Skills synced to `job_engine/hermes_home/skills/<slug>/SKILL.md`
- An evolution audit log recording when the agent learned preferences or distilled new playbooks
"""

import json
import re
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from db_store import PROJECT_ROOT, get_db_connection

HERMES_HOME_DIR = PROJECT_ROOT / "hermes_home"
HERMES_SKILLS_DIR = HERMES_HOME_DIR / "skills"
HERMES_MEMORIES_DIR = HERMES_HOME_DIR / "memories"

_STORE_LOCK = threading.Lock()
_STORE_INITIALIZED = False

SEEDED_SKILLS: List[Dict[str, str]] = [
    {
        "slug": "quickjob-navigation",
        "name": "QuickJob Website Navigation",
        "description": "Navigate visitors and signed-in candidates seamlessly across overview sections, 4 themes, sign-in, and internal workspace tabs.",
        "trigger_hints": "navigate, go to, open, show me, switch theme, night, lavender, rim, cobalt, pricing, engine, studio, career pages, profile, saved, archive, contact",
        "created_by": "seeded",
        "playbook_md": (
            "# QuickJob Navigation Playbook\n\n"
            "When a user asks to view or open a part of the website, emit typed UI navigation actions directly instead of only giving text instructions:\n"
            "- Landing sections: `#top`, `#engine`, `#studio`, `#comparison`, `#workflow`, `#pricing`, `#boards`, `#faq`, `#contact`.\n"
            "- Themes (`ultraviolet-night` = Night, `ultraviolet-lavender` = Lavender, `rim` = Rim, `cobalt` = Cobalt): call `switch_theme` immediately when asked.\n"
            "- Screens (`landing`, `login`, `dashboard`): switch to `login` for Sign In / Create Account, or `dashboard` if already signed in (if guest asks for internal workspace, take them to `login` and explain workspace access).\n"
            "- Workspace tabs (`discover`, `profiles`, `resume_optimizer`, `career_pages`, `archive`, `saved`, `admin_approvals`): use `switch_workspace_tab` after ensuring screen is `dashboard`."
        ),
    },
    {
        "slug": "profile-job-matching",
        "name": "Profile-Based Direct ATS Job Search",
        "description": "Search QuickJob's 859+ direct ATS feeds and instant cache using a candidate's saved resume profile, target roles, skills, and learned preferences.",
        "trigger_hints": "find jobs, search jobs, match my profile, recommended roles, based on my resume, skills, remote, location, bangalore, pune, developer, engineer",
        "created_by": "seeded",
        "playbook_md": (
            "# Profile-Based Job Matching Playbook\n\n"
            "1. Inspect the user's active profile (`target_roles`, `top_skills`, `primary_domain`, `location`, `total_experience_years`) plus any saved user memory preferences (work mode, city, role exclusions).\n"
            "2. If no signed-in saved profile exists yet, accept inline skills/roles from chat or invite the user to upload a resume in the Profiles tab.\n"
            "3. Call the live QuickJob search tool combining top skills + role keywords and honor explicit location/work_mode filters.\n"
            "4. Present concise matches with company, title, ATS match percentage, missing skills, and offer to open Resume Studio (`tailor_job`) or sync the Discover feed."
        ),
    },
    {
        "slug": "customer-support-triage",
        "name": "Customer Support & Onboarding Triage",
        "description": "Help prospective clients and candidates with pricing, registration/approval, ATS board coverage, and direct escalation to quickjob.ai.finder@gmail.com.",
        "trigger_hints": "help, support, pricing, cost, free, pro, pending approval, login issue, password, contact, email, how does quickjob work, ats",
        "created_by": "seeded",
        "playbook_md": (
            "# Customer Support & Onboarding Playbook\n\n"
            "- **How QuickJob works**: Direct corporate ATS feeds (859+ companies across Greenhouse, Ashby, Lever, SmartRecruiters) + deterministic ATS matching + Gemini Resume Tailoring with factual guardrails.\n"
            "- **Pricing**: Starter (Rs 0/month — core 859+ ATS feeds, deterministic match scoring, save/archive); Pro Workspace (Rs 999/month — unlimited Gemini AI Resume Optimizer, keyword coverage diff, single-column DOCX/PDF export); Team / Agency (Custom — dedicated deployment & custom ATS integrations).\n"
            "- **Access / Login / Approval**: New accounts created via Sign Up may await admin approval unless auto-approved by an admin in Admin Approvals. Visitors needing urgent activation or partnership help can escalate via `#contact` or `quickjob.ai.finder@gmail.com`.\n"
            "- When the user wants to contact support, emit `prefill_contact` and scroll to `#contact` on Landing."
        ),
    },
    {
        "slug": "resume-studio-guidance",
        "name": "Resume Studio & Truthfulness Guide",
        "description": "Guide candidates through uploading resumes, running before/after ATS keyword checks, and exporting single-column DOCX resumes without hallucinated facts.",
        "trigger_hints": "resume, optimize, tailor, docx, ats score, gemini key, contact locked, metrics, pdf",
        "created_by": "seeded",
        "playbook_md": (
            "# Resume Studio Guidance Playbook\n\n"
            "- Accepts PDF, DOCX, TXT, or Markdown resumes (deterministic parser runs first <100ms, followed by dual-key Gemini schema tailoring).\n"
            "- **Fact Guardrails**: Candidate identity (email, phone, links), employers, and dates are locked deterministically; unverified invented metrics are flagged with `[ADD METRIC: ...]` placeholders rather than hallucinated.\n"
            "- To tailor for a specific role, open Discover or match jobs first, then switch to `resume_optimizer` with the job description loaded."
        ),
    },
]


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", (value or "").strip().lower()).strip("-")
    return cleaned[:64] or "custom-skill"


def _write_skill_markdown(skill: Dict[str, Any]) -> None:
    """Writes a portable Hermes SKILL.md file alongside SQLite metadata."""
    try:
        slug = _slugify(skill["slug"])
        skill_dir = HERMES_SKILLS_DIR / slug
        skill_dir.mkdir(parents=True, exist_ok=True)
        frontmatter = [
            "---",
            f"name: {slug}",
            f"title: {json.dumps(skill.get('name', slug))}",
            f"description: {json.dumps(skill.get('description', ''))}",
            f"created_by: {skill.get('created_by', 'agent')}",
            f"version: {int(skill.get('version', 1))}",
            f"updated_at: {json.dumps(skill.get('updated_at', _utc_now()))}",
            "---",
            "",
        ]
        body = (skill.get("playbook_md") or "").strip()
        (skill_dir / "SKILL.md").write_text("\n".join(frontmatter) + body + "\n", encoding="utf-8")
    except Exception as exc:
        print(f"[hermes_agent_store] Could not sync SKILL.md for {skill.get('slug')}: {exc}")


def _write_memory_snapshot_md(subject_key: str, memories: List[Dict[str, Any]]) -> None:
    """Syncs bounded user/global memories to portable Hermes-style markdown snapshots."""
    try:
        HERMES_MEMORIES_DIR.mkdir(parents=True, exist_ok=True)
        safe_key = re.sub(r"[^a-zA-Z0-9_.-]+", "_", subject_key)[:64] or "global"
        path = HERMES_MEMORIES_DIR / f"{safe_key}.md"
        lines = [f"# Hermes Memory Snapshot ({subject_key})", ""]
        for item in memories:
            lines.append(f"- [{item.get('scope', 'user')}] {item.get('memory_text', '')}")
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    except Exception as exc:
        print(f"[hermes_agent_store] Could not sync memory snapshot: {exc}")


def init_hermes_store(force: bool = False) -> None:
    """Creates Hermes agent SQLite tables and seeds default QuickJob skills."""
    global _STORE_INITIALIZED
    if _STORE_INITIALIZED and not force:
        return

    with _STORE_LOCK:
        if _STORE_INITIALIZED and not force:
            return

        HERMES_SKILLS_DIR.mkdir(parents=True, exist_ok=True)
        HERMES_MEMORIES_DIR.mkdir(parents=True, exist_ok=True)

        with get_db_connection() as conn:
            cursor = conn.cursor()

            cursor.execute("""
            CREATE TABLE IF NOT EXISTS agent_sessions (
                id TEXT PRIMARY KEY,
                visitor_id TEXT NOT NULL,
                user_id INTEGER,
                user_email TEXT DEFAULT '',
                last_screen TEXT DEFAULT 'landing',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """)
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_agent_sess_user ON agent_sessions(user_id);")
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_agent_sess_visitor ON agent_sessions(visitor_id);")

            cursor.execute("""
            CREATE TABLE IF NOT EXISTS agent_messages (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                actions_json TEXT DEFAULT '[]',
                jobs_json TEXT DEFAULT '[]',
                skill_used TEXT DEFAULT '',
                feedback TEXT DEFAULT '',
                feedback_note TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (session_id) REFERENCES agent_sessions(id) ON DELETE CASCADE
            );
            """)
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_agent_msg_sess ON agent_messages(session_id, created_at);")

            cursor.execute("""
            CREATE TABLE IF NOT EXISTS agent_memories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                scope TEXT NOT NULL DEFAULT 'user',
                subject_key TEXT NOT NULL,
                memory_text TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'agent',
                confidence REAL DEFAULT 0.9,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """)
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_agent_mem_subject ON agent_memories(subject_key, scope);")

            cursor.execute("""
            CREATE TABLE IF NOT EXISTS agent_skills (
                slug TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL,
                trigger_hints TEXT DEFAULT '',
                playbook_md TEXT NOT NULL,
                created_by TEXT NOT NULL DEFAULT 'agent',
                use_count INTEGER DEFAULT 0,
                helpful_count INTEGER DEFAULT 0,
                unhelpful_count INTEGER DEFAULT 0,
                version INTEGER DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """)

            cursor.execute("""
            CREATE TABLE IF NOT EXISTS agent_evolution_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT DEFAULT '',
                event_type TEXT NOT NULL,
                target_slug TEXT DEFAULT '',
                summary TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """)

            now = _utc_now()
            for skill in SEEDED_SKILLS:
                cursor.execute("SELECT slug, playbook_md, version, created_by FROM agent_skills WHERE slug = ?", (skill["slug"],))
                existing = cursor.fetchone()
                if not existing:
                    cursor.execute(
                        """
                        INSERT INTO agent_skills (
                            slug, name, description, trigger_hints, playbook_md,
                            created_by, use_count, helpful_count, unhelpful_count, version,
                            created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 1, ?, ?)
                        """,
                        (
                            skill["slug"],
                            skill["name"],
                            skill["description"],
                            skill["trigger_hints"],
                            skill["playbook_md"],
                            skill["created_by"],
                            now,
                            now,
                        ),
                    )
                    _write_skill_markdown({**skill, "version": 1, "updated_at": now})
                else:
                    skill_file = HERMES_SKILLS_DIR / skill["slug"] / "SKILL.md"
                    if not skill_file.exists():
                        _write_skill_markdown({**skill, "version": existing["version"], "updated_at": now})

            conn.commit()
        _STORE_INITIALIZED = True


def ensure_agent_session(
    session_id: Optional[str],
    visitor_id: str,
    user_id: Optional[int] = None,
    user_email: str = "",
    screen: str = "landing",
) -> str:
    init_hermes_store()
    clean_sid = (session_id or "").strip()[:80] or f"sess_{visitor_id[:24]}_{int(datetime.now().timestamp())}"
    now = _utc_now()
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT id, user_id, user_email FROM agent_sessions WHERE id = ?", (clean_sid,))
        row = cur.fetchone()
        if row:
            next_uid = user_id if user_id is not None else row["user_id"]
            next_email = user_email or row["user_email"] or ""
            cur.execute(
                "UPDATE agent_sessions SET user_id = ?, user_email = ?, last_screen = ?, updated_at = ? WHERE id = ?",
                (next_uid, next_email, screen or "landing", now, clean_sid),
            )
        else:
            cur.execute(
                """
                INSERT INTO agent_sessions (id, visitor_id, user_id, user_email, last_screen, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (clean_sid, visitor_id[:80], user_id, user_email or "", screen or "landing", now, now),
            )
        conn.commit()
    return clean_sid


def append_agent_message(
    session_id: str,
    msg_id: str,
    role: str,
    content: str,
    actions: Optional[List[Dict[str, Any]]] = None,
    jobs: Optional[List[Dict[str, Any]]] = None,
    skill_used: str = "",
) -> Dict[str, Any]:
    init_hermes_store()
    now = _utc_now()
    actions_list = actions or []
    jobs_list = jobs or []
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO agent_messages (
                id, session_id, role, content, actions_json, jobs_json, skill_used, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                msg_id,
                session_id,
                role,
                content,
                json.dumps(actions_list, ensure_ascii=False),
                json.dumps(jobs_list, ensure_ascii=False),
                skill_used or "",
                now,
            ),
        )
        cur.execute("UPDATE agent_sessions SET updated_at = ? WHERE id = ?", (now, session_id))
        conn.commit()
    return {
        "id": msg_id,
        "session_id": session_id,
        "role": role,
        "content": content,
        "actions": actions_list,
        "jobs": jobs_list,
        "skill_used": skill_used or "",
        "feedback": "",
        "created_at": now,
    }


def list_session_messages(session_id: str, limit: int = 30) -> List[Dict[str, Any]]:
    init_hermes_store()
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT * FROM agent_messages
            WHERE session_id = ?
            ORDER BY rowid DESC
            LIMIT ?
            """,
            (session_id, max(1, min(limit, 100))),
        )
        rows = list(reversed(cur.fetchall()))
    out: List[Dict[str, Any]] = []
    for r in rows:
        try:
            actions = json.loads(r["actions_json"] or "[]")
        except Exception:
            actions = []
        try:
            jobs = json.loads(r["jobs_json"] or "[]")
        except Exception:
            jobs = []
        out.append({
            "id": r["id"],
            "session_id": r["session_id"],
            "role": r["role"],
            "content": r["content"],
            "actions": actions,
            "jobs": jobs,
            "skill_used": r["skill_used"] or "",
            "feedback": r["feedback"] or "",
            "feedback_note": r["feedback_note"] or "",
            "created_at": r["created_at"],
        })
    return out


def get_subject_key(user_id: Optional[int], visitor_id: str) -> str:
    if user_id is not None:
        return f"user:{user_id}"
    clean_v = re.sub(r"[^a-zA-Z0-9_.-]+", "_", (visitor_id or "guest").strip())[:48]
    return f"visitor:{clean_v or 'guest'}"


def list_memories(subject_key: str, include_global: bool = True, limit: int = 20) -> List[Dict[str, Any]]:
    init_hermes_store()
    with get_db_connection() as conn:
        cur = conn.cursor()
        if include_global:
            cur.execute(
                """
                SELECT * FROM agent_memories
                WHERE (scope = 'user' AND subject_key = ?) OR scope = 'global'
                ORDER BY CASE WHEN scope = 'user' THEN 0 ELSE 1 END, id DESC
                LIMIT ?
                """,
                (subject_key, max(1, min(limit, 50))),
            )
        else:
            cur.execute(
                """
                SELECT * FROM agent_memories
                WHERE scope = 'user' AND subject_key = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (subject_key, max(1, min(limit, 50))),
            )
        rows = cur.fetchall()
    return [dict(r) for r in rows]


def save_memory(
    subject_key: str,
    memory_text: str,
    scope: str = "user",
    source: str = "agent",
    confidence: float = 0.9,
) -> Optional[Dict[str, Any]]:
    """Stores a concise, non-duplicate bounded memory entry (Hermes-style)."""
    init_hermes_store()
    clean_text = re.sub(r"\s+", " ", (memory_text or "").strip())[:280]
    if len(clean_text) < 6:
        return None
    clean_scope = "global" if scope == "global" else "user"
    target_key = "global" if clean_scope == "global" else subject_key
    now = _utc_now()

    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT id, memory_text FROM agent_memories WHERE scope = ? AND subject_key = ?",
            (clean_scope, target_key),
        )
        existing = cur.fetchall()
        norm_new = clean_text.lower()
        for row in existing:
            if row["memory_text"].strip().lower() == norm_new:
                cur.execute(
                    "UPDATE agent_memories SET updated_at = ?, confidence = MAX(confidence, ?) WHERE id = ?",
                    (now, confidence, row["id"]),
                )
                conn.commit()
                cur.execute("SELECT * FROM agent_memories WHERE id = ?", (row["id"],))
                return dict(cur.fetchone())

        # Enforce bounded memory count per user/global (evict oldest beyond 14 entries)
        if len(existing) >= 14:
            cur.execute(
                """
                DELETE FROM agent_memories
                WHERE id IN (
                    SELECT id FROM agent_memories
                    WHERE scope = ? AND subject_key = ?
                    ORDER BY id ASC
                    LIMIT ?
                )
                """,
                (clean_scope, target_key, len(existing) - 13),
            )

        cur.execute(
            """
            INSERT INTO agent_memories (scope, subject_key, memory_text, source, confidence, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (clean_scope, target_key, clean_text, source, confidence, now, now),
        )
        mem_id = cur.lastrowid
        conn.commit()
        cur.execute("SELECT * FROM agent_memories WHERE id = ?", (mem_id,))
        saved = dict(cur.fetchone())

    _write_memory_snapshot_md(target_key, list_memories(target_key, include_global=False, limit=15))
    return saved


def delete_memory(memory_id: int, subject_key: str) -> bool:
    init_hermes_store()
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM agent_memories WHERE id = ? AND (subject_key = ? OR scope = 'global')",
            (memory_id, subject_key),
        )
        conn.commit()
        return cur.rowcount > 0


def list_skills(limit: int = 30) -> List[Dict[str, Any]]:
    init_hermes_store()
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT * FROM agent_skills
            ORDER BY CASE WHEN created_by = 'agent' THEN 0 ELSE 1 END,
                     (helpful_count - unhelpful_count) DESC,
                     use_count DESC,
                     updated_at DESC
            LIMIT ?
            """,
            (max(1, min(limit, 60)),),
        )
        rows = cur.fetchall()
    return [dict(r) for r in rows]


def match_relevant_skills(query_text: str, limit: int = 3) -> List[Dict[str, Any]]:
    """Retrieves top Hermes skills relevant to the user's prompt."""
    skills = list_skills(limit=50)
    words = {w for w in re.findall(r"[a-z0-9]{3,}", (query_text or "").lower())}
    scored: List[tuple] = []
    for s in skills:
        hay = f"{s.get('name','')} {s.get('description','')} {s.get('trigger_hints','')}".lower()
        hits = sum(1 for w in words if w in hay)
        quality = (s.get("helpful_count", 0) * 1.5) - (s.get("unhelpful_count", 0) * 2.0)
        evolved_bonus = 0.4 if s.get("created_by") == "agent" else 0.0
        scored.append((hits + (quality * 0.1) + evolved_bonus, s))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [pair[1] for pair in scored[:limit]]


def record_skill_usage(slug: str) -> None:
    if not slug:
        return
    init_hermes_store()
    with get_db_connection() as conn:
        conn.execute("UPDATE agent_skills SET use_count = use_count + 1 WHERE slug = ?", (slug,))
        conn.commit()


def upsert_skill(
    slug: str,
    name: str,
    description: str,
    playbook_md: str,
    trigger_hints: str = "",
    created_by: str = "agent",
    session_id: str = "",
) -> Dict[str, Any]:
    """Creates or evolves a reusable Hermes SKILL.md playbook."""
    init_hermes_store()
    clean_slug = _slugify(slug or name)
    now = _utc_now()
    clean_name = (name or clean_slug).strip()[:120]
    clean_desc = (description or "").strip()[:300]
    clean_hints = (trigger_hints or "").strip()[:300]
    clean_md = (playbook_md or "").strip()[:4000]

    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM agent_skills WHERE slug = ?", (clean_slug,))
        existing = cur.fetchone()
        if existing:
            next_version = int(existing["version"] or 1) + 1
            cur.execute(
                """
                UPDATE agent_skills
                SET name = ?, description = ?, trigger_hints = ?, playbook_md = ?,
                    version = ?, updated_at = ?
                WHERE slug = ?
                """,
                (clean_name, clean_desc, clean_hints or existing["trigger_hints"], clean_md, next_version, now, clean_slug),
            )
            event_type = "skill_patched"
            summary = f"Evolved skill '{clean_name}' to v{next_version}"
        else:
            next_version = 1
            cur.execute(
                """
                INSERT INTO agent_skills (
                    slug, name, description, trigger_hints, playbook_md,
                    created_by, use_count, helpful_count, unhelpful_count, version,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, 1, ?, ?)
                """,
                (clean_slug, clean_name, clean_desc, clean_hints, clean_md, created_by, now, now),
            )
            event_type = "skill_created"
            summary = f"Learned new skill '{clean_name}' ({clean_slug})"

        cur.execute(
            """
            INSERT INTO agent_evolution_log (session_id, event_type, target_slug, summary, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (session_id or "", event_type, clean_slug, summary, now),
        )
        conn.commit()
        cur.execute("SELECT * FROM agent_skills WHERE slug = ?", (clean_slug,))
        saved = dict(cur.fetchone())

    _write_skill_markdown(saved)
    return saved


def log_evolution_event(event_type: str, summary: str, target_slug: str = "", session_id: str = "") -> None:
    init_hermes_store()
    now = _utc_now()
    with get_db_connection() as conn:
        conn.execute(
            """
            INSERT INTO agent_evolution_log (session_id, event_type, target_slug, summary, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (session_id or "", event_type, target_slug or "", summary[:300], now),
        )
        conn.commit()


def list_evolution_log(limit: int = 15) -> List[Dict[str, Any]]:
    init_hermes_store()
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM agent_evolution_log ORDER BY id DESC LIMIT ?",
            (max(1, min(limit, 50)),),
        )
        return [dict(r) for r in cur.fetchall()]


def record_message_feedback(
    message_id: str,
    feedback: str,
    note: str = "",
) -> Optional[Dict[str, Any]]:
    init_hermes_store()
    clean_fb = "helpful" if feedback == "helpful" else "unhelpful"
    clean_note = (note or "").strip()[:500]
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM agent_messages WHERE id = ?", (message_id,))
        row = cur.fetchone()
        if not row:
            return None
        cur.execute(
            "UPDATE agent_messages SET feedback = ?, feedback_note = ? WHERE id = ?",
            (clean_fb, clean_note, message_id),
        )
        skill_used = (row["skill_used"] or "").strip()
        if skill_used:
            col = "helpful_count" if clean_fb == "helpful" else "unhelpful_count"
            cur.execute(f"UPDATE agent_skills SET {col} = {col} + 1 WHERE slug = ?", (skill_used,))
        conn.commit()
        cur.execute("SELECT * FROM agent_messages WHERE id = ?", (message_id,))
        return dict(cur.fetchone())
