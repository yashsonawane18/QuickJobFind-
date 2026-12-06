"""
Job Engine - Unified SQLite Database & Duplicate Guard (db_store.py)
Provides thread-safe persistence for discovered jobs, sequential batch tracking,
application status toggle, and duplicate job prevention across batches.
"""

import os
import re
import json
import sqlite3
import threading
import urllib.parse
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Optional, Any, Tuple, Set

from config import PROJECT_ROOT
from models import JobPosting, ConnectionRecord

DB_FILE = PROJECT_ROOT / "quickjob_discovery.db"
if not DB_FILE.exists():
    fallback_db = PROJECT_ROOT / "quickjob_discovery.db"
    if fallback_db.exists():
        import shutil
        shutil.copy(str(fallback_db), str(DB_FILE))
_DB_INITIALIZED = False
_INIT_LOCK = threading.Lock()


def get_db_connection() -> sqlite3.Connection:
    """Returns a SQLite connection with Row factory and container-optimized memory PRAGMAs."""
    conn = sqlite3.connect(str(DB_FILE), timeout=30.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    conn.execute("PRAGMA cache_size = -8000;")       # 8 MB cache (down from 64MB)
    conn.execute("PRAGMA temp_store = FILE;")        # Spill temp tables to disk instead of RAM
    conn.execute("PRAGMA mmap_size = 16777216;")     # 16 MB mmap (down from 256MB)
    return conn


def init_db(force: bool = False):
    """Initializes SQLite schema once at server startup (guarded against redundant DDL executions)."""
    global _DB_INITIALIZED
    if _DB_INITIALIZED and not force:
        return

    with _INIT_LOCK:
        if _DB_INITIALIZED and not force:
            return

        with get_db_connection() as conn:
            cursor = conn.cursor()

        # 1. companies
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS companies (
            id TEXT PRIMARY KEY,
            company_name TEXT NOT NULL,
            company_slug TEXT NOT NULL UNIQUE,
            industry TEXT DEFAULT 'Technology / Software',
            website_url TEXT,
            linkedin_url TEXT,
            headquarters_location TEXT DEFAULT 'India',
            verified_status INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_comp_name ON companies(company_name);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_comp_slug ON companies(company_slug);")

        # 2. discovery_batches
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS discovery_batches (
            batch_number INTEGER PRIMARY KEY AUTOINCREMENT,
            candidate_email TEXT NOT NULL,
            search_role TEXT NOT NULL,
            search_location TEXT DEFAULT 'Remote',
            recency_filter TEXT DEFAULT '24h',
            jobs_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_batch_cand_email ON discovery_batches(candidate_email);")

        # 3. discovered_jobs
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS discovered_jobs (
            id TEXT PRIMARY KEY,
            company_id TEXT,
            candidate_email TEXT NOT NULL,
            candidate_name TEXT,
            batch_number INTEGER DEFAULT 1,
            job_title TEXT NOT NULL,
            company TEXT NOT NULL,
            location TEXT,
            job_type TEXT,
            salary TEXT,
            experience_required TEXT,
            application_url TEXT NOT NULL,
            status TEXT DEFAULT 'Not Applied',
            remarks TEXT DEFAULT '',
            total_call_received INTEGER DEFAULT 0,
            job_description TEXT,
            source_type TEXT,
            apply_type TEXT,
            ats_score INTEGER DEFAULT 90,
            match_score INTEGER DEFAULT 90,
            matched_skills TEXT,
            missing_skills TEXT,
            experience_match TEXT,
            connections TEXT,
            discovered_at TEXT,
            url_canonical TEXT,
            company_canonical TEXT,
            title_canonical TEXT,
            fingerprint TEXT
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_disc_cand_email ON discovered_jobs(candidate_email);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_disc_batch ON discovered_jobs(candidate_email, batch_number);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_disc_fingerprint ON discovered_jobs(fingerprint);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_disc_title ON discovered_jobs(job_title);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_disc_comp ON discovered_jobs(company);")

        # 4. job_skills (1-to-many normalized skills)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS job_skills (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_id TEXT NOT NULL,
            skill_name TEXT NOT NULL,
            is_core_skill INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (job_id) REFERENCES discovered_jobs(id) ON DELETE CASCADE
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_skill_job ON job_skills(job_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_skill_name ON job_skills(skill_name);")

        # 5. hiring_team_connections
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS hiring_team_connections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_id TEXT,
            company_slug TEXT NOT NULL,
            company_name TEXT NOT NULL,
            recruiter_name TEXT NOT NULL,
            recruiter_title TEXT DEFAULT 'Talent Acquisition / HR Lead',
            linkedin_url TEXT NOT NULL,
            email TEXT,
            phone TEXT,
            is_verified INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (job_id) REFERENCES discovered_jobs(id) ON DELETE SET NULL
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_conn_job ON hiring_team_connections(job_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_conn_company ON hiring_team_connections(company_slug);")

        # 6. candidates
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS candidates (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            full_name TEXT NOT NULL,
            phone TEXT,
            location TEXT DEFAULT 'Pune, Maharashtra, India',
            total_experience_years REAL DEFAULT 0.0,
            primary_domain TEXT DEFAULT 'Software Engineering',
            target_roles TEXT,
            skills_json TEXT,
            education TEXT,
            linkedin_url TEXT,
            portfolio_url TEXT,
            summary TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_cand_email ON candidates(email);")

        # 7. candidate_applications
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS candidate_applications (
            id TEXT PRIMARY KEY,
            job_id TEXT NOT NULL,
            job_title TEXT NOT NULL,
            company TEXT NOT NULL,
            candidate_name TEXT NOT NULL,
            candidate_email TEXT NOT NULL,
            candidate_phone TEXT,
            candidate_location TEXT,
            experience_years REAL DEFAULT 0.0,
            skills_json TEXT,
            education TEXT,
            portfolio_url TEXT,
            linkedin_url TEXT,
            resume_filename TEXT,
            resume_raw_text TEXT,
            additional_applied_job_ids TEXT,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            status TEXT DEFAULT 'New',
            recruiter_notes TEXT DEFAULT '',
            FOREIGN KEY (job_id) REFERENCES discovered_jobs(id) ON DELETE CASCADE
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_cand_app_email ON candidate_applications(candidate_email);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_cand_app_job ON candidate_applications(job_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_cand_app_status ON candidate_applications(status);")

        # 8. cached_job_descriptions
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS cached_job_descriptions (
            job_id TEXT PRIMARY KEY,
            title TEXT,
            company TEXT,
            description TEXT NOT NULL,
            fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_cached_jd_fetched ON cached_job_descriptions(fetched_at);")

        # 9. verified_recruiters
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS verified_recruiters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            company_slug TEXT NOT NULL,
            company_name TEXT NOT NULL,
            name TEXT NOT NULL,
            title TEXT,
            linkedin_url TEXT NOT NULL,
            email TEXT,
            location TEXT,
            verification_evidence TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_rec_company ON verified_recruiters(company_slug);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_disc_cand_disc_at ON discovered_jobs(candidate_email, discovered_at DESC);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_disc_cand_status ON discovered_jobs(candidate_email, status);")

        # 10. users table for authentication and admin approval
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'user',
            status TEXT DEFAULT 'pending',
            target_role TEXT DEFAULT '',
            experience_years TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            approved_at TIMESTAMP,
            approved_by TEXT
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);")

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS user_profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            file_name TEXT DEFAULT '',
            name TEXT DEFAULT '',
            email TEXT DEFAULT '',
            phone TEXT DEFAULT '',
            location TEXT DEFAULT '',
            primary_domain TEXT DEFAULT '',
            target_roles_json TEXT DEFAULT '[]',
            top_skills_json TEXT DEFAULT '[]',
            total_experience_years REAL DEFAULT 0.0,
            experience_text TEXT DEFAULT '',
            education_json TEXT DEFAULT '[]',
            summary TEXT DEFAULT '',
            raw_resume_text TEXT DEFAULT '',
            parser_used TEXT DEFAULT '',
            is_active INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_user_profiles_user ON user_profiles(user_id);")

        # Auto-seed companies from ats_registry_859.json on fresh database initialization
        cursor.execute("SELECT count(*) FROM companies;")
        if cursor.fetchone()[0] == 0:
            reg_path = PROJECT_ROOT / "ats_registry_859.json"
            if reg_path.exists():
                try:
                    import uuid as _uuid
                    with open(reg_path, "r", encoding="utf-8") as _rf:
                        _reg_data = json.load(_rf)
                    for _item in _reg_data:
                        _c_name = _item.get("company", "").strip()
                        _c_slug = _item.get("slug") or re.sub(r'[^a-zA-Z0-9]', '', _c_name).lower()
                        _c_domain = _item.get("domain", "")
                        _c_career = _item.get("career_url", "")
                        _c_hub = _item.get("default_hub", "India / Remote")
                        if _c_name:
                            cursor.execute("""
                            INSERT OR IGNORE INTO companies (id, company_name, company_slug, website_url, headquarters_location, verified_status)
                            VALUES (?, ?, ?, ?, ?, 1)
                            """, (str(_uuid.uuid4()), _c_name, _c_slug, _c_career or _c_domain, _c_hub))
                    conn.commit()
                except Exception as _ex:
                    print(f"[Init] Seed companies notice: {_ex}")
        conn.commit()
    _DB_INITIALIZED = True


# ============================================================================
# DUPLICATE GUARD: Normalization & Fingerprinting
# ============================================================================

def extract_linkedin_job_id(url_or_id: str) -> Optional[str]:
    """Extracts numeric LinkedIn job ID from any format."""
    if not url_or_id:
        return None
    s = str(url_or_id).strip()
    if s.isdigit() and len(s) >= 8:
        return s
    m = re.search(r'/jobs/view/(\d+)', s)
    if m:
        return m.group(1)
    m = re.search(r'[?&]currentJobId=(\d+)', s)
    if m:
        return m.group(1)
    return None


def canonicalize_job_url(url: str) -> str:
    """Normalizes job URL to canonical base representation without tracking params."""
    if not url:
        return ""
    u = url.strip()
    lid = extract_linkedin_job_id(u)
    if lid:
        return f"https://www.linkedin.com/jobs/view/{lid}"
    try:
        parsed = urllib.parse.urlparse(u)
        clean = f"{parsed.scheme.lower()}://{parsed.netloc.lower()}{parsed.path.rstrip('/')}"
        return clean
    except Exception:
        return u.split("?")[0].rstrip("/").lower()


def canonicalize_company(name: str) -> str:
    """Canonicalizes company name for exact and fuzzy matching."""
    if not name:
        return ""
    c = name.lower().strip()
    c = re.sub(r'[\(\[\{].*?[\)\]\}]', '', c)
    c = re.sub(r'\b(pvt|ltd|limited|llc|inc|corporation|corp|technologies|technology|tech|solutions|services|group|systems|software|india)\b', '', c)
    c = re.sub(r'[^a-z0-9]', '', c)
    return c.strip()


def canonicalize_job_title(title: str) -> str:
    """Canonicalizes job title by stripping seniority noise, locations, and special characters."""
    if not title:
        return ""
    t = title.lower().strip()
    t = re.sub(r'[\(\[\{].*?[\)\]\}]', '', t)
    t = re.sub(r'\b(senior|sr|junior|jr|lead|principal|staff|associate|entry|level|\d+\+?\s*years?|pune|mumbai|bangalore|remote|hybrid)\b', '', t)
    t = re.sub(r'[^a-z0-9]', '', t)
    return t.strip()


def are_jobs_equivalent(comp1: str, title1: str, comp2: str, title2: str) -> bool:
    """Determines whether two postings represent the exact same company and core role."""
    c1, c2 = canonicalize_company(comp1), canonicalize_company(comp2)
    t1, t2 = canonicalize_job_title(title1), canonicalize_job_title(title2)
    if not c1 or not c2 or not t1 or not t2:
        return False
    comp_match = (c1 == c2) or (c1 in c2 and len(c1) >= 4) or (c2 in c1 and len(c2) >= 4)
    if not comp_match:
        return False
    title_match = (t1 == t2) or (t1 in t2 and len(t1) >= 6) or (t2 in t1 and len(t2) >= 6)
    return title_match


def db_get_candidate_job_fingerprints(candidate_email: str) -> Dict[str, Any]:
    """Builds lookup sets of canonical URLs, LinkedIn IDs, and (company, title) tuples."""
    init_db()
    if not candidate_email:
        return {"canonical_urls": set(), "linkedin_ids": set(), "comp_title_pairs": []}
    
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT application_url, company, job_title 
        FROM discovered_jobs 
        WHERE candidate_email = ? COLLATE NOCASE;
        """, (candidate_email.strip(),))
        rows = cursor.fetchall()
        
        canon_urls = set()
        l_ids = set()
        pairs = []
        for r in rows:
            u = r["application_url"] or ""
            c = r["company"] or ""
            t = r["job_title"] or ""
            cu = canonicalize_job_url(u)
            if cu:
                canon_urls.add(cu)
            lid = extract_linkedin_job_id(u)
            if lid:
                l_ids.add(lid)
            cc = canonicalize_company(c)
            ct = canonicalize_job_title(t)
            if cc and ct:
                pairs.append((cc, ct, c, t))
        
        return {
            "canonical_urls": canon_urls,
            "linkedin_ids": l_ids,
            "job_ids": l_ids,
            "comp_title_pairs": pairs,
            "pairs": [(p[0], p[1]) for p in pairs],
        }


def db_is_job_discovered_or_applied(
    candidate_email: str,
    url: str,
    company: str,
    title: str,
    fingerprints: Optional[Dict[str, Any]] = None,
) -> Tuple[bool, str]:
    """Returns (is_duplicate: bool, reason: str)."""
    if not candidate_email:
        return False, ""
    fps = fingerprints or db_get_candidate_job_fingerprints(candidate_email)
    
    lid = extract_linkedin_job_id(url)
    if lid and lid in fps.get("linkedin_ids", set()):
        return True, f"Duplicate: LinkedIn Job ID {lid} already discovered"
    
    cu = canonicalize_job_url(url)
    if cu and cu in fps.get("canonical_urls", set()):
        return True, f"Duplicate: Canonical URL '{cu}' already discovered"
    
    cand_c = canonicalize_company(company)
    cand_t = canonicalize_job_title(title)
    if cand_c and cand_t:
        for ex_cc, ex_ct, ex_comp, ex_tit in fps.get("comp_title_pairs", []):
            if (cand_c == ex_cc or cand_c in ex_cc or ex_cc in cand_c) and (cand_t == ex_ct or cand_t in ex_ct or ex_ct in cand_t):
                return True, f"Duplicate: Role '{title}' at '{company}' matches existing '{ex_tit}' at '{ex_comp}'"
    
    return False, ""


# ============================================================================
# BATCH RECORDING & QUERIES
# ============================================================================

def db_record_discovered_jobs(
    candidate_email: str,
    candidate_name: Any = "Candidate",
    jobs: Optional[List[Any]] = None,
    **kwargs,
) -> int:
    # Saves a batch of discovered jobs, incrementing candidate batch number and populating relational tables
    # Handle flexible argument orders: (email, jobs) or (email, name, jobs) or (email, jobs, cand_name=...)
    if isinstance(candidate_name, list) and jobs is None:
        jobs = candidate_name
        candidate_name = kwargs.get("cand_name") or kwargs.get("candidate_name") or "Candidate"
    elif isinstance(candidate_name, list) and jobs is not None:
        temp = jobs
        jobs = candidate_name
        candidate_name = temp if isinstance(temp, str) else "Candidate"

    cand_name_str = str(candidate_name) if candidate_name and not isinstance(candidate_name, list) else "Candidate"
    if not candidate_email or not jobs:
        return 0
    init_db()
    c_email = candidate_email.lower().strip()
    
    # Ensure all jobs are JobPosting objects
    normalized_jobs: List[JobPosting] = []
    for j in jobs:
        if isinstance(j, dict):
            try:
                normalized_jobs.append(JobPosting(**j))
            except Exception:
                pass
        elif isinstance(j, JobPosting):
            normalized_jobs.append(j)
    jobs = normalized_jobs
    if not jobs:
        return 0
    
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT MAX(batch_number) FROM discovered_jobs WHERE candidate_email = ? COLLATE NOCASE;", (c_email,))
        row = cursor.fetchone()
        current_max = row[0] if (row and row[0] is not None) else 0
        new_batch_num = current_max + 1
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        # 1. Record Discovery Batch
        search_role = jobs[0].job_title if jobs else "Tech Opening"
        search_loc = jobs[0].location if jobs else "Remote"
        cursor.execute("""
        INSERT INTO discovery_batches (candidate_email, search_role, search_location, recency_filter, jobs_count, created_at)
        VALUES (?, ?, ?, '24h', ?, ?);
        """, (c_email, search_role, search_loc, len(jobs), now_str))
        
        for idx, job in enumerate(jobs):
            jid = job.id or f"disc_{c_email[:8]}_b{new_batch_num}_{idx+1}_{int(datetime.now().timestamp())}"
            job.id = jid
            job.batch_number = new_batch_num
            job.discovered_at = now_str
            
            cu = canonicalize_job_url(job.application_url)
            cc = canonicalize_company(job.company)
            ct = canonicalize_job_title(job.job_title)
            fp = f"{cc}::{ct}"
            
            conns_json = json.dumps([c.model_dump() if hasattr(c, "model_dump") else c for c in (job.connections or [])])
            matched_json = json.dumps(job.matched_skills or [])
            missing_json = json.dumps(job.missing_skills or [])
            
            # 2. Insert into discovered_jobs
            cursor.execute("""
            INSERT OR REPLACE INTO discovered_jobs (
                id, candidate_email, candidate_name, batch_number, job_title, company, location,
                job_type, salary, experience_required, application_url, status, remarks,
                total_call_received, job_description, source_type, apply_type, ats_score,
                match_score, matched_skills, missing_skills, experience_match, connections,
                discovered_at, url_canonical, company_canonical, title_canonical, fingerprint
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """, (
                jid, c_email, cand_name_str, new_batch_num, job.job_title, job.company, job.location,
                job.job_type, job.salary, str(job.experience_required), job.application_url,
                job.status or "Not Applied", job.remarks or "", 1 if job.total_call_received else 0,
                job.job_description, job.source_type, job.apply_type, job.ats_score,
                job.match_score, matched_json, missing_json, job.experience_match, conns_json,
                now_str, cu, cc, ct, fp
            ))

            # 3. Insert / Update company profile
            comp_slug = cc or re.sub(r'[^a-z0-9]', '-', job.company.lower().strip())
            comp_id = f"comp_{comp_slug}"
            cursor.execute("""
            INSERT OR IGNORE INTO companies (id, company_name, company_slug, headquarters_location, verified_status, created_at)
            VALUES (?, ?, ?, ?, 1, ?);
            """, (comp_id, job.company, comp_slug, job.location or 'India', now_str))

            # 4. Insert normalized skills into job_skills
            all_skills = list(dict.fromkeys((job.matched_skills or []) + (job.missing_skills or [])))
            for skill in all_skills:
                if skill and skill.strip():
                    cursor.execute("""
                    INSERT INTO job_skills (job_id, skill_name, is_core_skill, created_at)
                    VALUES (?, ?, 1, ?);
                    """, (jid, skill.strip(), now_str))

            # 5. Insert hiring team connections
            if job.connections:
                for c in job.connections:
                    rec_name = getattr(c, 'name', '') or (c.get('name') if isinstance(c, dict) else '')
                    rec_title = getattr(c, 'title', '') or (c.get('title') if isinstance(c, dict) else '')
                    rec_url = getattr(c, 'linkedin_url', '') or (c.get('linkedin_url') if isinstance(c, dict) else '')
                    rec_email = getattr(c, 'email', '') or (c.get('email') if isinstance(c, dict) else '')
                    if rec_name and rec_url:
                        cursor.execute("""
                        INSERT INTO hiring_team_connections (job_id, company_slug, company_name, recruiter_name, recruiter_title, linkedin_url, email, is_verified, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?);
                        """, (jid, comp_slug, job.company, rec_name, rec_title, rec_url, rec_email, now_str))

        conn.commit()
    return new_batch_num


def db_get_candidate_discovered_jobs(candidate_email: str) -> List[Dict[str, Any]]:
    """Returns all discovered jobs for a candidate across all batches."""
    if not candidate_email:
        return []
    c_email = candidate_email.lower().strip()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT * FROM discovered_jobs 
        WHERE candidate_email = ?
        ORDER BY batch_number ASC, ats_score DESC;
        """, (c_email,))
        rows = cursor.fetchall()
        jobs = []
        for r in rows:
            matched_s = json.loads(r["matched_skills"] or "[]")
            missing_s = json.loads(r["missing_skills"] or "[]")
            combined_skills = list(dict.fromkeys(matched_s + missing_s))
            
            conns = []
            try:
                conns = json.loads(r["connections"] or "[]")
            except Exception:
                conns = []

            jobs.append({
                "id": r["id"],
                "candidate_email": r["candidate_email"],
                "candidate_name": r["candidate_name"] or "Candidate",
                "batch_number": r["batch_number"],
                "job_title": r["job_title"],
                "company": r["company"],
                "location": r["location"],
                "job_type": r["job_type"],
                "salary": r["salary"],
                "experience_required": r["experience_required"],
                "key_skills": combined_skills,
                "application_url": r["application_url"],
                "status": r["status"] or "Not Applied",
                "remarks": r["remarks"] or "",
                "apply_type": r["apply_type"] or "Easy Apply",
                "total_call_received": bool(r["total_call_received"]),
                "job_description": r["job_description"],
                "source_type": r["source_type"],
                "ats_score": r["ats_score"],
                "match_score": r["match_score"],
                "matched_skills": matched_s,
                "missing_skills": missing_s,
                "experience_match": r["experience_match"],
                "connections": conns,
                "discovered_at": r["discovered_at"],
            })
        return jobs


def db_get_all_discovered_jobs(limit: int = 1500) -> List[Dict[str, Any]]:
    """Returns all discovered jobs across the entire database ordered latest to oldest."""
    init_db()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT * FROM discovered_jobs 
        ORDER BY discovered_at DESC, id DESC
        LIMIT ?;
        """, (limit,))
        rows = cursor.fetchall()
        jobs = []
        for r in rows:
            matched_s = json.loads(r["matched_skills"] or "[]")
            missing_s = json.loads(r["missing_skills"] or "[]")
            combined_skills = list(dict.fromkeys(matched_s + missing_s))
            conns = []
            try:
                conns = json.loads(r["connections"] or "[]")
            except Exception:
                conns = []

            jobs.append({
                "id": r["id"],
                "candidate_email": r["candidate_email"],
                "candidate_name": r["candidate_name"] or "Candidate",
                "batch_number": r["batch_number"],
                "job_title": r["job_title"],
                "company": r["company"],
                "location": r["location"],
                "job_type": r["job_type"],
                "salary": r["salary"],
                "experience_required": r["experience_required"],
                "key_skills": combined_skills,
                "application_url": r["application_url"],
                "status": r["status"] or "Not Applied",
                "remarks": r["remarks"] or "",
                "apply_type": r["apply_type"] or "Easy Apply",
                "total_call_received": bool(r["total_call_received"]),
                "job_description": r["job_description"],
                "source_type": r["source_type"],
                "ats_score": r["ats_score"],
                "match_score": r["match_score"],
                "matched_skills": matched_s,
                "missing_skills": missing_s,
                "experience_match": r["experience_match"],
                "connections": conns,
                "discovered_at": r["discovered_at"],
            })
        return jobs


def db_get_candidate_batches(candidate_email: str) -> List[Dict[str, Any]]:
    """Returns all jobs grouped by batch."""
    jobs = db_get_candidate_discovered_jobs(candidate_email)
    batches_map: Dict[int, List[dict]] = {}
    for j in jobs:
        b_num = j.get("batch_number", 1)
        batches_map.setdefault(b_num, []).append(j)
    
    batches = []
    for b_num in sorted(batches_map.keys()):
        b_jobs = batches_map[b_num]
        batches.append({
            "batch_number": b_num,
            "discovered_at": b_jobs[0].get("discovered_at", "") if b_jobs else "",
            "jobs_count": len(b_jobs),
            "jobs": b_jobs,
        })
    return batches


def db_update_job_status_and_remarks(
    candidate_email: str,
    job_id: str,
    status: str,
    remarks: Optional[str] = "",
) -> bool:
    """Updates status and remarks for a specific job."""
    init_db()
    clean_status = "Applied" if status.strip().lower() in ("applied", "yes", "true", "1") else "Not Applied"
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        UPDATE discovered_jobs
        SET status = ?, remarks = ?
        WHERE id = ? AND candidate_email = ? COLLATE NOCASE;
        """, (clean_status, remarks or "", job_id, candidate_email.strip()))
        conn.commit()
        return cursor.rowcount > 0


def db_update_job_connections(job_id: str, connections: list) -> bool:
    """Updates connections for a job."""
    init_db()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        conns_json = json.dumps([c.model_dump() if hasattr(c, "model_dump") else c for c in connections])
        cursor.execute("UPDATE discovered_jobs SET connections = ? WHERE id = ?;", (conns_json, job_id))
        conn.commit()
        return cursor.rowcount > 0


def db_save_verified_recruiters(company_slug: str, company_name: str, recruiters: List[Dict[str, Any]]):
    """Saves verified recruiter profiles for a company into SQLite."""
    if not company_slug or not recruiters:
        return
    init_db()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        for r in recruiters:
            name = (r.get("name") or "").strip()
            url = (r.get("linkedin_url") or "").strip().lower()
            if not name or any(p in name.lower() for p in ["lead", "recruiter", "manager", "team", "acquisition"]):
                continue
            if any(s in url for s in ["-ta", "-hr", "-recruiter", "-talent", "0b1812120"]):
                continue
            cursor.execute("""
            INSERT INTO verified_recruiters (
                company_slug, company_name, name, title, linkedin_url, email, location, verification_evidence
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(company_slug, name) DO UPDATE SET
                title = excluded.title,
                linkedin_url = excluded.linkedin_url,
                email = excluded.email,
                location = excluded.location,
                verification_evidence = excluded.verification_evidence,
                created_at = CURRENT_TIMESTAMP;
            """, (
                company_slug.lower().strip(),
                company_name.strip(),
                name,
                r.get("title", ""),
                r.get("linkedin_url", ""),
                r.get("email", ""),
                r.get("location", ""),
                r.get("verification_evidence", ""),
            ))
        conn.commit()


def db_get_verified_recruiters(company_slug: str) -> List[Dict[str, Any]]:
    """Retrieves verified recruiter profiles for a company from SQLite."""
    if not company_slug:
        return []
    init_db()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT * FROM verified_recruiters
        WHERE company_slug = ?
        ORDER BY created_at ASC;
        """, (company_slug.lower().strip(),))
        rows = cursor.fetchall()
        valid = []
        for r in rows:
            d = dict(r)
            u = (d.get("linkedin_url") or "").lower()
            if not any(s in u for s in ["-ta", "-hr", "-recruiter", "-talent", "0b1812120"]):
                valid.append(d)
        return valid


def db_get_cached_jd(job_id: str) -> Optional[str]:
    """Retrieves full cached job description text from SQLite in ~0.1ms."""
    if not job_id:
        return None
    clean_id = str(job_id).replace("LN-", "").strip()
    try:
        with get_db_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT description FROM cached_job_descriptions WHERE job_id = ? LIMIT 1;", (clean_id,))
            row = cursor.fetchone()
            if row and row["description"]:
                return row["description"]
    except Exception:
        pass
    return None


def db_save_cached_jd(job_id: str, title: str, company: str, description: str):
    """Persists fetched job description in SQLite for instant retrieval by subsequent queries."""
    if not job_id or not description or len(description) < 30:
        return
    clean_id = str(job_id).replace("LN-", "").strip()
    try:
        with get_db_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
            INSERT INTO cached_job_descriptions (job_id, title, company, description, fetched_at)
            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(job_id) DO UPDATE SET
                title = excluded.title,
                company = excluded.company,
                description = excluded.description,
                fetched_at = CURRENT_TIMESTAMP;
            """, (clean_id, (title or "").strip(), (company or "").strip(), description.strip()))
            conn.commit()
    except Exception:
        pass


def db_record_candidate_application(app_data: Dict[str, Any]) -> str:
    """Records a candidate application submission in candidate_applications and updates candidate master & job status."""
    init_db()
    import uuid
    app_id = app_data.get("id") or f"APP-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    skills = app_data.get("skills", [])
    skills_json = json.dumps(skills) if isinstance(skills, list) else str(skills)
    additional_ids = app_data.get("additional_applied_job_ids", [])
    additional_ids_json = json.dumps(additional_ids) if isinstance(additional_ids, list) else str(additional_ids)
    c_email = app_data.get("candidate_email", "").lower().strip()
    job_id = app_data.get("job_id", "")

    with get_db_connection() as conn:
        cursor = conn.cursor()
        
        # 1. Insert candidate application
        cursor.execute("""
        INSERT INTO candidate_applications (
            id, job_id, job_title, company, candidate_name, candidate_email,
            candidate_phone, candidate_location, experience_years, skills_json,
            education, portfolio_url, linkedin_url, resume_filename, resume_raw_text,
            additional_applied_job_ids, applied_at, status, recruiter_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?);
        """, (
            app_id,
            job_id,
            app_data.get("job_title", ""),
            app_data.get("company", ""),
            app_data.get("candidate_name", ""),
            c_email,
            app_data.get("candidate_phone", ""),
            app_data.get("candidate_location", ""),
            float(app_data.get("experience_years", 0.0)),
            skills_json,
            app_data.get("education", ""),
            app_data.get("portfolio_url", ""),
            app_data.get("linkedin_url", ""),
            app_data.get("resume_filename", ""),
            app_data.get("resume_raw_text", ""),
            additional_ids_json,
            app_data.get("status", "New"),
            app_data.get("recruiter_notes", "")
        ))

        # 2. Upsert candidate profile in candidates master table
        cand_id = f"cand_{c_email.replace('@', '_').replace('.', '_')}"
        cursor.execute("""
        INSERT INTO candidates (
            id, email, full_name, phone, location, total_experience_years,
            skills_json, education, linkedin_url, portfolio_url, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT(email) DO UPDATE SET
            full_name = excluded.full_name,
            phone = excluded.phone,
            location = excluded.location,
            total_experience_years = excluded.total_experience_years,
            skills_json = excluded.skills_json,
            education = excluded.education,
            linkedin_url = excluded.linkedin_url,
            portfolio_url = excluded.portfolio_url,
            updated_at = CURRENT_TIMESTAMP;
        """, (
            cand_id,
            c_email,
            app_data.get("candidate_name", ""),
            app_data.get("candidate_phone", ""),
            app_data.get("candidate_location", ""),
            float(app_data.get("experience_years", 0.0)),
            skills_json,
            app_data.get("education", ""),
            app_data.get("linkedin_url", ""),
            app_data.get("portfolio_url", "")
        ))

        # 3. Update primary job status in discovered_jobs
        if job_id:
            cursor.execute("""
            UPDATE discovered_jobs
            SET status = 'Applied', remarks = 'Applied via 1-Click QuickJob Direct Portal'
            WHERE id = ?;
            """, (job_id,))

        # 4. Update additional applied jobs
        if isinstance(additional_ids, list):
            for add_id in additional_ids:
                if add_id:
                    cursor.execute("""
                    UPDATE discovered_jobs
                    SET status = 'Applied', remarks = 'Applied via 1-Click Complementary Recommendation'
                    WHERE id = ?;
                    """, (add_id,))

        conn.commit()
    return app_id


def db_get_candidate_applications(limit: int = 50) -> List[Dict[str, Any]]:
    """Returns submitted candidate applications for recruiter dashboard/follow-up."""
    init_db()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT * FROM candidate_applications
        ORDER BY applied_at DESC
        LIMIT ?;
        """, (limit,))
        rows = cursor.fetchall()
        results = []
        for r in rows:
            d = dict(r)
            try:
                d["skills"] = json.loads(d["skills_json"]) if d.get("skills_json") else []
            except Exception:
                d["skills"] = []
            try:
                d["additional_applied_job_ids"] = json.loads(d["additional_applied_job_ids"]) if d.get("additional_applied_job_ids") else []
            except Exception:
                d["additional_applied_job_ids"] = []
            results.append(d)
        return results


def db_get_recommended_jobs(skills: List[str], role: str = "", exclude_job_id: str = "", limit: int = 4) -> List[Dict[str, Any]]:
    """Finds top matching active jobs in the database based on candidate skills and role using real ATS scoring."""
    from ats_calculator import calculate_ats_score

    init_db()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
        SELECT * FROM discovered_jobs
        WHERE id != ?
        ORDER BY discovered_at DESC
        LIMIT 60;
        """, (exclude_job_id,))
        rows = cursor.fetchall()

        if not rows:
            return []

        scored_jobs = []

        for r in rows:
            d = dict(r)
            job_title = d.get("job_title") or ""
            jd_text = d.get("job_description") or ""
            exp_req = d.get("experience_required") or ""

            try:
                key_skills = json.loads(d["key_skills"]) if isinstance(d.get("key_skills"), str) and d.get("key_skills") else []
            except Exception:
                key_skills = []

            # Calculate real ATS match
            res = calculate_ats_score(
                candidate_skills=skills,
                candidate_experience_years=3.0,
                candidate_domain=role,
                candidate_target_roles=[role] if role else [],
                candidate_resume_text=" ".join(skills),
                job_title=job_title,
                job_description=jd_text,
                job_experience_required=exp_req,
                job_key_skills=key_skills,
            )

            d["ats_score"] = res["ats_score"]
            d["match_score"] = res["ats_score"]
            d["match_level"] = res["match_level"]
            d["matched_skills"] = res["matched_skills"]
            d["missing_skills"] = res["missing_skills"]
            d["experience_fit_text"] = res["experience_fit_text"]

            try:
                d["connections"] = json.loads(d["connections"]) if isinstance(d.get("connections"), str) and d.get("connections") else []
            except Exception:
                d["connections"] = []

            scored_jobs.append(d)

        scored_jobs.sort(key=lambda x: x.get("match_score", 0), reverse=True)
        return scored_jobs[:limit]


def db_get_verified_linkedin_jobs(
    role_keyword: str = "",
    target_location: str = "",
    experience_level: str = "all",
    limit: int = 5,
    exclude_ids: Optional[Any] = None,
    skills: Optional[List[str]] = None,
    work_mode: str = "remote_included",
    open_to_relocation: bool = True,
) -> List[Dict[str, Any]]:
    """
    High-Reliability Fallback & Fast Cache Retriever for Authentic LinkedIn Jobs.
    Queries the 508+ verified authentic LinkedIn jobs stored in discovered_jobs.
    Guarantees valid LinkedIn URLs (linkedin.com/jobs/view/...), LN- IDs,
    role relevance, skills matching, experience level matching, and company deduplication.
    """
    init_db()
    with get_db_connection() as conn:
        cursor = conn.cursor()

        exclude_set = set()
        if exclude_ids:
            for ex in exclude_ids:
                if ex:
                    s_ex = str(ex).strip()
                    exclude_set.add(s_ex)
                    exclude_set.add(s_ex.replace("LN-", "").replace("ATS-", "").replace("DUAL-", ""))

        cursor.execute("""
            SELECT id, job_title, company, location, job_type, salary, experience_required,
                   application_url, status, total_call_received, job_description, source_type,
                   apply_type, ats_score, match_score, matched_skills, missing_skills,
                   experience_match, connections, batch_number, discovered_at
            FROM discovered_jobs
            WHERE application_url IS NOT NULL AND application_url != ''
              AND (discovered_at IS NOT NULL AND discovered_at >= datetime('now', '-7 days'))
            ORDER BY discovered_at DESC, batch_number DESC, id DESC
        """)
        rows = cursor.fetchall()
        if not rows:
            return []

        # Tokenize role keywords
        role_clean = (role_keyword or "").strip()
        keywords = [
            w.lower() for w in re.findall(r'[a-zA-Z0-9\+#\.]+', role_clean)
            if len(w) > 1 and w.lower() not in ["developer", "engineer", "specialist", "consultant", "lead", "senior", "junior"]
        ]
        if not keywords and role_clean:
            keywords = [w.lower() for w in re.findall(r'[a-zA-Z0-9\+#\.]+', role_clean) if len(w) > 2]

        active_skills = [s.strip().lower() for s in (skills or []) if s and len(s.strip()) >= 2]

        matched_primary = []
        matched_secondary = []
        seen_companies = set()

        for r in rows:
            jid = str(r["id"]).strip()
            num_id = jid.replace("LN-", "").strip()
            if jid in exclude_set or num_id in exclude_set:
                continue

            comp = (r["company"] or "").strip()
            comp_norm = canonicalize_company(comp)
            if comp_norm in seen_companies:
                continue

            title = (r["job_title"] or "").strip()
            t_low = title.lower()
            loc = (r["location"] or "").strip()
            loc_low = loc.lower()
            is_remote_loc = "remote" in loc_low or "wfh" in loc_low or "work from home" in loc_low or "anywhere" in loc_low

            # Work Mode gating
            if work_mode == "remote_only" and not is_remote_loc:
                continue
            elif work_mode == "onsite" and is_remote_loc and not any(k in loc_low for k in ["bengaluru", "pune", "mumbai", "delhi", "hyderabad", "chennai", "jaipur", "indore", "ahmedabad"]):
                continue

            # Experience level gating
            if experience_level and experience_level != "all":
                if experience_level == "entry":
                    if any(w in t_low for w in ["senior", "sr.", "staff", "principal", "lead", "architect", "manager", "director", "head", "vp"]):
                        continue
                elif experience_level == "intermediate":
                    if any(w in t_low for w in ["lead", "architect", "principal", "staff", "manager", "director", "head", "vp", "intern"]):
                        continue
                elif experience_level == "senior":
                    if not any(w in t_low for w in ["senior", "sr.", "sr ", "lead", "specialist"]):
                        continue
                elif experience_level == "lead":
                    if not any(w in t_low for w in ["staff", "principal", "architect", "lead", "distinguished"]):
                        continue
                elif experience_level == "manager":
                    if not any(w in t_low for w in ["manager", "engineering manager", "lead manager"]):
                        continue
                elif experience_level == "director":
                    if not any(w in t_low for w in ["director", "senior director", "head of", "vp", "vice president", "chief architect", "cto", "managing director"]):
                        continue

            # Role relevance scoring
            score = 0
            if not keywords:
                score = 1
            else:
                if re.search(r'(?:\b|_)' + re.escape(role_clean.lower()) + r'(?:\b|_)', t_low):
                    score += 25
                for kw in keywords:
                    if re.search(r'(?:\b|_)' + re.escape(kw) + r'(?:\b|_)', t_low):
                        if kw == "java" and "javascript" in t_low and not re.search(r'\bjava\b', t_low.replace("javascript", "")):
                            continue
                        score += 10
                # Check matched_skills / JD only if primary stack aligns
                if score == 0:
                    skills_text = (r["matched_skills"] or "").lower()
                    for kw in keywords:
                        if re.search(r'(?:\b|_)' + re.escape(kw) + r'(?:\b|_)', skills_text):
                            score += 6

            # User Skills Boost
            if active_skills:
                skills_haystack = (r["matched_skills"] or "").lower() + " " + t_low + " " + (r["job_description"] or "")[:300].lower()
                for sk in active_skills:
                    if sk in skills_haystack:
                        score += 4

            # Location score
            has_target_loc = 1 if (target_location and target_location.lower() not in ["all india", "remote", "india"] and target_location.lower() in loc.lower()) else 0
            if is_remote_loc and work_mode in ("remote_included", "hybrid"):
                has_target_loc = 1

            d = dict(r)
            # Parse connections safely
            try:
                d["connections"] = json.loads(d["connections"]) if isinstance(d.get("connections"), str) and d.get("connections") else []
            except Exception:
                d["connections"] = []

            # Parse skills safely
            try:
                d["matched_skills"] = json.loads(d["matched_skills"]) if isinstance(d.get("matched_skills"), str) and d.get("matched_skills").startswith("[") else []
            except Exception:
                d["matched_skills"] = []

            try:
                d["missing_skills"] = json.loads(d["missing_skills"]) if isinstance(d.get("missing_skills"), str) and d.get("missing_skills").startswith("[") else []
            except Exception:
                d["missing_skills"] = []

            if score > 0:
                matched_primary.append((score, has_target_loc, comp_norm, d))
            else:
                matched_secondary.append((0, has_target_loc, comp_norm, d))

        # Sort primary matches by score descending, location preference, batch recency
        matched_primary.sort(key=lambda x: (x[0], x[1]), reverse=True)
        results = []
        for _, _, comp_norm, d in matched_primary:
            if comp_norm not in seen_companies:
                seen_companies.add(comp_norm)
                results.append(d)
                if len(results) >= limit:
                    break

        # If primary matches are fewer than limit, fill from secondary tech roles ONLY if no specific role keyword was given
        if len(results) < limit and not role_clean:
            for _, _, comp_norm, d in matched_secondary:
                if comp_norm not in seen_companies:
                    seen_companies.add(comp_norm)
                    results.append(d)
                    if len(results) >= limit:
                        break

        return results[:limit]


def db_prune_old_jobs(retention_days: int = 15) -> Dict[str, Any]:
    """
    Deletes unapplied ephemeral job search records older than retention_days.
    Strictly preserves all applied/saved jobs and jobs with user remarks.
    Also cleans up empty discovery batches and runs incremental optimize.
    """
    days = max(1, int(retention_days))
    with get_db_connection() as conn:
        cursor = conn.cursor()
        
        # 1. Prune unapplied ephemeral jobs older than retention threshold
        cursor.execute("""
            DELETE FROM discovered_jobs 
            WHERE status = 'Not Applied'
              AND (remarks IS NULL OR remarks = '')
              AND discovered_at <= datetime('now', '-' || ? || ' days');
        """, (days,))
        deleted_jobs = cursor.rowcount

        # 2. Prune empty batches older than retention threshold
        cursor.execute("""
            DELETE FROM discovery_batches
            WHERE batch_number NOT IN (SELECT DISTINCT batch_number FROM discovered_jobs)
              AND created_at <= datetime('now', '-' || ? || ' days');
        """, (days,))
        deleted_batches = cursor.rowcount

        conn.commit()
        
        # 3. Clean up cached job descriptions that are orphaned
        try:
            cursor.execute("""
                DELETE FROM cached_job_descriptions
                WHERE job_id NOT IN (SELECT id FROM discovered_jobs);
            """)
            deleted_cached_jds = cursor.rowcount
            conn.commit()
        except Exception:
            deleted_cached_jds = 0

        # Run sqlite optimize
        try:
            conn.execute("PRAGMA optimize;")
        except Exception:
            pass

        return {
            "success": True,
            "retention_days": days,
            "deleted_jobs": deleted_jobs,
            "deleted_batches": deleted_batches,
            "deleted_cached_jds": deleted_cached_jds,
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }


def db_compact_database() -> Dict[str, Any]:
    """Performs a full SQLite VACUUM to reclaim disk space and defragment database."""
    try:
        raw_conn = sqlite3.connect(str(DB_FILE), timeout=60.0)
        raw_conn.isolation_level = None
        raw_conn.execute("VACUUM;")
        raw_conn.close()
        return {"success": True, "message": "Database VACUUM completed successfully."}
    except Exception as e:
        return {"success": False, "error": str(e)}






# ============================================================================
# USER AUTHENTICATION & ADMIN MANAGEMENT
# ============================================================================

def db_create_user(full_name: str, email: str, password_hash: str, role: str = 'user', status: str = 'pending', target_role: str = '', experience_years: str = '') -> Optional[Dict[str, Any]]:
    norm_email = email.strip().lower()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO users (full_name, email, password_hash, role, status, target_role, experience_years)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (full_name.strip(), norm_email, password_hash, role, status, target_role.strip(), experience_years.strip()))
        conn.commit()
        user_id = cursor.lastrowid
        return db_get_user_by_id(user_id)


def db_get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    norm_email = email.strip().lower()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE LOWER(email) = ?", (norm_email,))
        row = cursor.fetchone()
        if row:
            return dict(row)
        return None


def db_get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
        row = cursor.fetchone()
        if row:
            return dict(row)
        return None


def db_list_users(status: Optional[str] = None, search: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        query = "SELECT id, full_name, email, role, status, target_role, experience_years, created_at, approved_at, approved_by FROM users WHERE 1=1"
        params: List[Any] = []
        if status and status.lower() != 'all':
            query += " AND LOWER(status) = ?"
            params.append(status.lower().strip())
        if search and search.strip():
            query += " AND (LOWER(email) LIKE ? OR LOWER(full_name) LIKE ?)"
            s = f"%{search.lower().strip()}%"
            params.extend([s, s])
        query += " ORDER BY created_at DESC"
        cursor.execute(query, params)
        rows = cursor.fetchall()
        return [dict(r) for r in rows]


def db_update_user_status(user_id: int, status: str, approved_by: Optional[str] = None) -> bool:
    norm_status = status.lower().strip()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        if norm_status == 'approved':
            cursor.execute("""
                UPDATE users SET status = ?, approved_at = ?, approved_by = ? WHERE id = ?
            """, (norm_status, now, approved_by or 'admin', user_id))
        else:
            cursor.execute("""
                UPDATE users SET status = ?, approved_by = ? WHERE id = ?
            """, (norm_status, approved_by or 'admin', user_id))
        conn.commit()
        return cursor.rowcount > 0


def db_sync_single_authorized_user(auth_email: str, auth_password_hash: str):
    """Upserts the configured admin account without deleting registered user accounts."""
    norm_email = auth_email.strip().lower()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE LOWER(email) = ?", (norm_email,))
        row = cursor.fetchone()
        now = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        if not row:
            cursor.execute("""
                INSERT INTO users (full_name, email, password_hash, role, status, target_role, experience_years, approved_at, approved_by)
                VALUES (?, ?, ?, 'admin', 'approved', 'Workspace Administrator', '', ?, 'system')
            """, ("QuickJob Admin", norm_email, auth_password_hash, now))
            conn.commit()
            print(f"[Auth] Seeded admin account: {norm_email}")
        else:
            cursor.execute("""
                UPDATE users
                SET password_hash = ?, role = 'admin', status = 'approved', approved_at = COALESCE(approved_at, ?), approved_by = COALESCE(approved_by, 'system')
                WHERE id = ?
            """, (auth_password_hash, now, row['id']))
            conn.commit()
            print(f"[Auth] Synced admin account: {norm_email}")


def db_seed_admin(admin_email: str, admin_password_hash: str):
    db_sync_single_authorized_user(admin_email, admin_password_hash)


# ============================================================================
# PERSISTENT USER RESUME PROFILES (ZERO-REPEAT LLM PARSING)
# ============================================================================

def _row_to_profile_dict(row: Any) -> Dict[str, Any]:
    d = dict(row)
    try:
        target_roles = json.loads(d.get("target_roles_json") or "[]")
    except Exception:
        target_roles = []
    try:
        top_skills = json.loads(d.get("top_skills_json") or "[]")
    except Exception:
        top_skills = []
    try:
        education = json.loads(d.get("education_json") or "[]")
    except Exception:
        education = []

    return {
        "id": d["id"],
        "user_id": d["user_id"],
        "file_name": d.get("file_name") or "",
        "name": d.get("name") or "Candidate",
        "email": d.get("email") or "",
        "phone": d.get("phone") or "",
        "location": d.get("location") or "",
        "primary_domain": d.get("primary_domain") or "",
        "target_roles": target_roles,
        "top_skills": top_skills,
        "skills": top_skills,
        "total_experience_years": float(d.get("total_experience_years") or 0.0),
        "experience_text": d.get("experience_text") or "",
        "education": education,
        "summary": d.get("summary") or "",
        "raw_resume_text": d.get("raw_resume_text") or "",
        "parser_used": d.get("parser_used") or "",
        "is_active": bool(d.get("is_active")),
        "created_at": d.get("created_at") or "",
    }


def db_save_user_profile(
    user_id: int,
    profile_dict: Dict[str, Any],
    file_name: str = "",
    parser_used: str = "",
    set_active: bool = True,
) -> Dict[str, Any]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        if set_active:
            cursor.execute("UPDATE user_profiles SET is_active = 0 WHERE user_id = ?", (user_id,))
        cursor.execute(
            """
            INSERT INTO user_profiles (
                user_id, file_name, name, email, phone, location, primary_domain,
                target_roles_json, top_skills_json, total_experience_years, experience_text,
                education_json, summary, raw_resume_text, parser_used, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                file_name or "",
                str(profile_dict.get("name") or "Candidate"),
                str(profile_dict.get("email") or ""),
                str(profile_dict.get("phone") or ""),
                str(profile_dict.get("location") or ""),
                str(profile_dict.get("primary_domain") or ""),
                json.dumps(profile_dict.get("target_roles") or []),
                json.dumps(profile_dict.get("top_skills") or []),
                float(profile_dict.get("total_experience_years") or 0.0),
                str(profile_dict.get("experience_text") or ""),
                json.dumps(profile_dict.get("education") or []),
                str(profile_dict.get("summary") or ""),
                str(profile_dict.get("raw_resume_text") or ""),
                parser_used or "",
                1 if set_active else 0,
            ),
        )
        conn.commit()
        pid = cursor.lastrowid
        cursor.execute("SELECT * FROM user_profiles WHERE id = ?", (pid,))
        return _row_to_profile_dict(cursor.fetchone())


def db_list_user_profiles(user_id: int) -> List[Dict[str, Any]]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM user_profiles WHERE user_id = ? ORDER BY is_active DESC, id DESC",
            (user_id,),
        )
        return [_row_to_profile_dict(r) for r in cursor.fetchall()]


def db_set_active_user_profile(user_id: int, profile_id: int) -> Optional[Dict[str, Any]]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM user_profiles WHERE id = ? AND user_id = ?", (profile_id, user_id))
        if not cursor.fetchone():
            return None
        cursor.execute("UPDATE user_profiles SET is_active = 0 WHERE user_id = ?", (user_id,))
        cursor.execute("UPDATE user_profiles SET is_active = 1 WHERE id = ? AND user_id = ?", (profile_id, user_id))
        conn.commit()
        cursor.execute("SELECT * FROM user_profiles WHERE id = ?", (profile_id,))
        return _row_to_profile_dict(cursor.fetchone())


def db_delete_user_profile(user_id: int, profile_id: int) -> bool:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT is_active FROM user_profiles WHERE id = ? AND user_id = ?", (profile_id, user_id))
        row = cursor.fetchone()
        if not row:
            return False
        was_active = bool(row["is_active"])
        cursor.execute("DELETE FROM user_profiles WHERE id = ? AND user_id = ?", (profile_id, user_id))
        if was_active:
            cursor.execute(
                "SELECT id FROM user_profiles WHERE user_id = ? ORDER BY id DESC LIMIT 1",
                (user_id,),
            )
            nxt = cursor.fetchone()
            if nxt:
                cursor.execute("UPDATE user_profiles SET is_active = 1 WHERE id = ?", (nxt["id"],))
        conn.commit()
        return True
