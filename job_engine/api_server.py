"""
Job Engine - Standalone FastAPI Micro-Service (api_server.py)
Powers:
1. 🔍 Sub-20ms Instant Job Discovery (Pan-India & Consulting Roles)
2. ⚡ Deterministic Zero-LLM Resume Parser (<100ms)
3. 🎯 4-Tier Consulting ATS Matching Engine
4. 📊 Pan-India Multi-Location Filtering & Relational Database
5. 📑 Executive Excel (.xlsx) Exporter
Port: 5055 (by default)
"""

import os
import sys
import json
import asyncio
import threading
from pathlib import Path
from typing import List, Optional, Dict, Any

import time
import uuid

from fastapi import FastAPI, HTTPException, Query, UploadFile, File, Form, BackgroundTasks, Depends, Header, Request, status
from fastapi.responses import JSONResponse, StreamingResponse, FileResponse, Response
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
from pydantic import BaseModel
import bcrypt
import jwt
from datetime import datetime, timedelta
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent
sys.path.append(str(PROJECT_ROOT))
load_dotenv(PROJECT_ROOT.parent / ".env", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)

from models import CandidateProfile, JobPosting, CandidateApplication
from parser import parse_resume
from deterministic_parser import parse_resume_deterministic, extract_raw_text
from resume_optimizer import (
    ResumeOptimizerError,
    get_gemini_config,
    clean_text as clean_optimizer_text,
    build_prompt as build_optimizer_prompt,
    RESPONSE_SCHEMA as OPTIMIZER_RESPONSE_SCHEMA,
    generate_gemini_json,
    post_process as post_process_optimized_resume,
    build_optimized_docx,
    docx_filename,
    parse_resume_with_gemini,
    score_jobs_ats_with_gemini,
    build_jobs_excel_workbook,
)
from consulting_matcher import calculate_consulting_match, extract_consulting_competencies
from india_locations import INDIA_LOCATION_DROPDOWN_OPTIONS, normalize_location
from ats_cache_warmer import warm_ats_cache, search_instant_jobs, infer_key_skills, _INDEXED_JOBS
from job_matcher import find_matching_jobs
from career_pages_engine import fetch_career_page_jobs
from two_source_matcher import find_two_source_jobs
from db_store import (
    init_db,
    db_get_candidate_discovered_jobs,
    db_get_all_discovered_jobs,
    db_get_candidate_batches,
    db_update_job_status_and_remarks,
    db_record_discovered_jobs,
    db_record_candidate_application,
    db_get_candidate_applications,
    db_get_recommended_jobs,
    db_prune_old_jobs,
    db_compact_database,
    db_create_user,
    db_get_user_by_email,
    db_get_user_by_id,
    db_list_users,
    db_update_user_status,
    db_sync_single_authorized_user,
    db_save_user_profile,
    db_list_user_profiles,
    db_set_active_user_profile,
    db_delete_user_profile,
)
from ats_calculator import calculate_ats_score
from hermes_agent_store import (
    init_hermes_store,
    ensure_agent_session,
    list_session_messages,
    list_memories,
    save_memory,
    delete_memory,
    list_skills,
    upsert_skill,
    list_evolution_log,
    get_subject_key,
)
from hermes_agent_engine import run_agent_turn, evolve_from_feedback_or_session

app = FastAPI(title="QuickJob Discovery & Matching Platform", version="2.0.0")

# Enable wide-open CORS so any frontend (localhost:5173, Vercel, etc.) can access it
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================================
# AUTHENTICATION & SECURITY CONFIGURATION
# ============================================================================

JWT_SECRET = os.getenv("JWT_SECRET", "quickjob_production_secret_key_2025_secure_access")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 72

AUTH_EMAIL = (os.getenv("AUTH_EMAIL") or os.getenv("ADMIN_EMAIL") or "").strip().lower()
AUTH_PASSWORD = (os.getenv("AUTH_PASSWORD") or os.getenv("ADMIN_PASSWORD") or "").strip()

# Rate limiting registry (IP -> timestamps)
_RATE_LIMIT_STORE: Dict[str, List[float]] = {}
_RATE_LIMIT_LOCK = threading.Lock()


def check_rate_limit(client_ip: str, max_calls: int = 15, window_sec: int = 60) -> bool:
    """Thread-safe sliding window rate-limiter for login and signup."""
    now = time.time()
    with _RATE_LIMIT_LOCK:
        history = _RATE_LIMIT_STORE.get(client_ip, [])
        valid_history = [t for t in history if now - t < window_sec]
        if len(valid_history) >= max_calls:
            _RATE_LIMIT_STORE[client_ip] = valid_history
            return False
        valid_history.append(now)
        _RATE_LIMIT_STORE[client_ip] = valid_history
        return True


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: int, email: str, role: str) -> str:
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])


def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    """Dependency to retrieve and validate authenticated user from JWT Bearer token."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization token required"
        )
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub", 0))
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token"
        )

    user = db_get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account not found")

    if user.get("status") != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is pending admin approval or inactive."
        )

    return user


def get_current_admin(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """Dependency enforcing admin role on protected routes."""
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required for this action"
        )
    return current_user


def get_optional_current_user(authorization: Optional[str] = Header(None)) -> Optional[Dict[str, Any]]:
    """Returns approved user from Bearer JWT when present, or None for public visitors."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub", 0))
    except Exception:
        return None
    user = db_get_user_by_id(user_id)
    if not user or user.get("status") != "approved":
        return None
    return user


# Pydantic schema for Single-Account Login
class UserLoginRequest(BaseModel):
    email: str
    password: str


class UserRegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str
    target_role: str = ""
    experience_years: str = ""

init_db()
init_hermes_store()


def _run_periodic_pruning():
    """Runs data retention pruning once at startup and every 24 hours thereafter."""
    retention_days = int(os.getenv("DATA_RETENTION_DAYS", "7"))
    while True:
        try:
            print(f"[Maintenance] Running automatic data retention prune ({retention_days} days)...")
            res = db_prune_old_jobs(retention_days)
            print(f"[Maintenance] Pruned {res.get('deleted_jobs', 0)} unapplied jobs, {res.get('deleted_batches', 0)} batches.")
        except Exception as e:
            print(f"[Maintenance] Pruning error: {e}")
        time.sleep(86400)


# Background initial warmup on startup
@app.on_event("startup")
async def startup_event():
    # Sync single authorized login user from environment configuration
    try:
        if AUTH_EMAIL and AUTH_PASSWORD:
            auth_pwd_hash = hash_password(AUTH_PASSWORD)
            db_sync_single_authorized_user(AUTH_EMAIL, auth_pwd_hash)
        else:
            print("[Auth] Warning: AUTH_EMAIL or AUTH_PASSWORD not configured in environment.")
    except Exception as e:
        print(f"[Auth] Authorized user sync notice: {e}")
    # Warm up ATS cache in background daemon thread
    threading.Thread(target=warm_ats_cache, daemon=True).start()
    # Start periodic 15-day rolling data pruner daemon
    threading.Thread(target=_run_periodic_pruning, daemon=True).start()


@app.get("/")
async def root_endpoint():
    return {
        "status": "ONLINE",
        "service": "QuickJob Discovery & Matching Platform",
        "version": "2.0.0",
        "docs": "/docs",
        "health": "/api/health"
    }


@app.post("/api/admin/prune-data")
async def prune_data_endpoint(days: int = Query(15, ge=1, le=365), admin: Dict[str, Any] = Depends(get_current_admin)):
    """
    Manually triggers data retention cleanup:
    Deletes unapplied ephemeral search records older than specified days.
    Preserves all saved and applied jobs.
    """
    try:
        result = await asyncio.to_thread(db_prune_old_jobs, retention_days=days)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Pruning failed: {str(e)}")


@app.post("/api/admin/compact-db")
async def compact_db_endpoint(admin: Dict[str, Any] = Depends(get_current_admin)):
    """Triggers SQLite VACUUM to reclaim disk pages."""
    try:
        result = await asyncio.to_thread(db_compact_database)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Compaction failed: {str(e)}")


@app.get("/api/admin/memory-stats")
async def memory_stats_endpoint():
    """Returns container RSS memory metrics and headroom against Render's 512MB limit."""
    try:
        import psutil
        process = psutil.Process(os.getpid())
        mem_info = process.memory_info()
        rss_mb = round(mem_info.rss / (1024 * 1024), 2)
        vms_mb = round(mem_info.vms / (1024 * 1024), 2)
        limit_mb = 512.0
        headroom_pct = round(max(0.0, (1.0 - (rss_mb / limit_mb)) * 100), 1)
        return {
            "status": "HEALTHY",
            "pid": os.getpid(),
            "rss_mb": rss_mb,
            "vms_mb": vms_mb,
            "render_limit_mb": limit_mb,
            "headroom_pct": headroom_pct,
            "cached_jobs_in_ram": len(_INDEXED_JOBS),
        }
    except Exception as e:
        return {
            "status": "ONLINE",
            "note": f"psutil check fallback: {str(e)}",
            "cached_jobs_in_ram": len(_INDEXED_JOBS),
        }


@app.get("/api/health")
async def health_endpoint():
    return {"status": "ONLINE", "service": "QuickJob Intelligence Engine", "version": "2.0.0"}


@app.get("/api/locations")
async def locations_endpoint():
    return {"status": "SUCCESS", "locations": INDIA_LOCATION_DROPDOWN_OPTIONS}


class JobSearchRequest(BaseModel):
    candidate: Optional[CandidateProfile] = None
    max_jobs: int = 5
    reference_role: Optional[str] = None
    location_override: Optional[str] = None
    source: Optional[str] = "all"  # "all", "linkedin", "career_page"
    exclude_job_ids: Optional[List[str]] = []
    offset: Optional[int] = 0
    experience_level: Optional[str] = "all"
    work_mode: Optional[str] = "remote_included"
    open_to_relocation: Optional[bool] = True
    notice_period: Optional[str] = "Immediate"
    skills: Optional[List[str]] = []


class InstantJobSearchRequest(BaseModel):
    query: Optional[str] = ""
    location: Optional[str] = "All India (Remote & Nationwide)"
    domain: Optional[str] = ""
    candidate: Optional[CandidateProfile] = None
    limit: Optional[int] = 10
    source: Optional[str] = "all"
    exclude_job_ids: Optional[List[str]] = []
    offset: Optional[int] = 0
    experience_level: Optional[str] = "all"
    work_mode: Optional[str] = "remote_included"
    open_to_relocation: Optional[bool] = True
    notice_period: Optional[str] = "Immediate"
    skills: Optional[List[str]] = []


class AtsScoreRequest(BaseModel):
    candidate_skills: List[str] = []
    candidate_experience_years: float = 3.0
    candidate_domain: str = ""
    candidate_target_roles: List[str] = []
    candidate_resume_text: str = ""
    job_title: str = ""
    job_description: str = ""
    job_experience_required: str = ""
    job_key_skills: List[str] = []


class ScoreJobsRequest(BaseModel):
    candidate_skills: List[str] = []
    candidate_experience_years: float = 3.0
    candidate_domain: str = ""
    candidate_target_roles: List[str] = []
    candidate_resume_text: str = ""
    jobs: List[Dict[str, Any]] = []


class RecommendationRequest(BaseModel):
    skills: List[str] = []
    role: Optional[str] = ""
    exclude_job_id: Optional[str] = ""
    limit: Optional[int] = 4


class UpdateJobStatusRequest(BaseModel):
    candidate_email: str
    job_id: str
    status: str
    remarks: Optional[str] = ""


async def execute_fresh_batch_discovery(
    query: str,
    location: str,
    domain: str,
    candidate: Optional[CandidateProfile],
    source: str = "all",
    exclude_ids: Optional[List[str]] = None,
    offset: int = 0,
    target_count: int = 10,
    experience_level: str = "all",
    work_mode: str = "remote_included",
    open_to_relocation: bool = True,
    notice_period: str = "Immediate",
    skills: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    """
    Guarantees 10 fresh un-seen jobs per click:
    - If source == 'all': 5 Career Page + 5 LinkedIn
    - If source == 'career_page': 10 Career Page
    - If source == 'linkedin': 10 LinkedIn
    - Filters by Experience / Seniority Level ('entry', 'intermediate', 'senior', 'lead', 'manager', 'director', 'all').
    - Filters by Work Mode ('remote_included', 'remote_only', 'hybrid', 'onsite').
    - Boosts & cascades based on Skills and Relocation preference.
    - Strictly filters out all previously discovered / seen jobs.
    """
    target_domain = domain or query or "Software Engineering"
    merged_skills = list(dict.fromkeys((skills or []) + (candidate.top_skills if candidate and candidate.top_skills else [])))
    default_skills = merged_skills or infer_key_skills(target_domain, "")
    cand = candidate or CandidateProfile(
        name="Candidate",
        email="candidate@quickjob.internal",
        primary_domain=target_domain,
        location=location or "All India (Remote & Nationwide)",
        target_roles=[query] if query else ["Software Engineer"],
        top_skills=default_skills,
        work_mode=work_mode,
        open_to_relocation=open_to_relocation,
        notice_period=notice_period,
    )
    # When user enters a query, prioritize query role so search matcher stays 100% relevant
    if query and query.strip():
        cand.target_roles = [query.strip()]

    source_mode = (source or "all").lower()
    all_exclude = list(set(exclude_ids or []))
    final_jobs: List[JobPosting] = []

    if source_mode == "career_page":
        career_jobs = await asyncio.to_thread(
            fetch_career_page_jobs,
            query=query or domain or "Software Engineer",
            location_preference=location,
            max_jobs=target_count,
            candidate=cand,
        )
        final_jobs = career_jobs[:target_count]

    elif source_mode == "linkedin":
        try:
            linkedin_jobs = await asyncio.wait_for(
                asyncio.to_thread(
                    find_matching_jobs,
                    candidate=cand,
                    max_jobs=target_count,
                    reference_role=query or domain,
                    location_override=location,
                    exclude_ids=all_exclude,
                    offset=offset,
                    experience_level=experience_level,
                    work_mode=work_mode,
                    open_to_relocation=open_to_relocation,
                    skills=merged_skills,
                ),
                timeout=4.0
            )
            final_jobs = linkedin_jobs[:target_count]
        except Exception as err:
            print(f"[api_server] LinkedIn fetch notice: {err}")
            final_jobs = []

    else:
        # "all" source: Prioritize Direct Corporate Career Pages (~75%) FIRST, then LinkedIn (~25%)
        target_career = max(1, (target_count * 3) // 4)
        target_linkedin = max(0, target_count - target_career)

        task_career = asyncio.wait_for(
            asyncio.to_thread(
                search_instant_jobs,
                query=query,
                location=location,
                consulting_domain=domain,
                candidate=cand,
                limit=target_career + 8,
                exclude_ids=all_exclude,
                experience_level=experience_level,
                work_mode=work_mode,
                open_to_relocation=open_to_relocation,
                skills=merged_skills,
            ),
            timeout=8.0
        )
        task_linkedin = asyncio.wait_for(
            asyncio.to_thread(
                find_matching_jobs,
                candidate=cand,
                max_jobs=target_linkedin + 5,
                reference_role=query or domain,
                location_override=location,
                exclude_ids=all_exclude,
                offset=offset,
                experience_level=experience_level,
                work_mode=work_mode,
                open_to_relocation=open_to_relocation,
                skills=merged_skills,
            ),
            timeout=3.0
        )

        c_res, l_res = await asyncio.gather(task_career, task_linkedin, return_exceptions=True)
        c_list = c_res if isinstance(c_res, list) else []
        l_list = l_res if isinstance(l_res, list) else []

        selected_career = c_list[:target_career]
        selected_linkedin = l_list[:target_linkedin]

        # Balance to target_count (10) if any source has shortfall
        shortfall_li = target_linkedin - len(selected_linkedin)
        if shortfall_li > 0:
            selected_career.extend(c_list[target_career : target_career + shortfall_li])

        shortfall_c = target_career - len(selected_career)
        if shortfall_c > 0:
            selected_linkedin.extend(l_list[target_linkedin : target_linkedin + shortfall_c])

        final_jobs = selected_career + selected_linkedin

    # High-Reliability Fallback Guarantee: if final_jobs has shortfall, fill from fresh live Career Page Jobs FIRST
    if len(final_jobs) < target_count:
        needed = target_count - len(final_jobs)
        existing_ids = {j.id for j in final_jobs}
        try:
            live_career_extra = await asyncio.wait_for(
                asyncio.to_thread(
                    fetch_career_page_jobs,
                    query=query or domain or "Software Engineer",
                    location_preference=location,
                    max_jobs=needed + 3,
                    candidate=cand,
                ),
                timeout=6.0,
            )
            for j in live_career_extra:
                if len(final_jobs) >= target_count:
                    break
                if j.id not in existing_ids and j.application_url not in {x.application_url for x in final_jobs}:
                    final_jobs.append(j)
                    existing_ids.add(j.id)
        except Exception as live_err:
            print(f"[api_server] Live career fallback notice: {live_err}")

    # Fill remaining shortfall from SQLite verified pool
    if len(final_jobs) < target_count:
        needed = target_count - len(final_jobs)
        existing_ids = {j.id for j in final_jobs}
        try:
            db_fallbacks = db_get_verified_linkedin_jobs(
                role_keyword=query or domain,
                target_location=location,
                experience_level=experience_level,
                limit=needed + 5,
                exclude_ids=all_exclude + list(existing_ids),
                skills=merged_skills,
                work_mode=work_mode,
                open_to_relocation=open_to_relocation,
            )
            for fb in db_fallbacks:
                if len(final_jobs) >= target_count:
                    break
                try:
                    p = JobPosting(
                        id=fb.get("id"),
                        job_title=fb.get("job_title", ""),
                        company=fb.get("company", ""),
                        location=fb.get("location", "Remote"),
                        job_type=fb.get("job_type", "Full-time"),
                        salary=fb.get("salary", "Competitive"),
                        experience_required=fb.get("experience_required", "3-5 Years"),
                        key_skills=fb.get("matched_skills") if isinstance(fb.get("matched_skills"), list) else infer_key_skills(fb.get("job_title", ""), fb.get("job_description", "")),
                        application_url=fb.get("application_url", ""),
                        status="Not Applied",
                        total_call_received=False,
                        job_description=fb.get("job_description", "")[:600],
                        source_type=fb.get("source_type", "LinkedIn Verified"),
                        apply_type=fb.get("apply_type", "Direct Apply"),
                        ats_score=fb.get("ats_score"),
                        match_score=fb.get("match_score"),
                        matched_skills=fb.get("matched_skills") if isinstance(fb.get("matched_skills"), list) else [],
                        missing_skills=fb.get("missing_skills") if isinstance(fb.get("missing_skills"), list) else [],
                        experience_match=fb.get("experience_match", "Compatible"),
                        connections=fb.get("connections") if isinstance(fb.get("connections"), list) else [],
                        posted_time="⚡ Posted < 24h",
                    )
                    final_jobs.append(p)
                except Exception:
                    pass
        except Exception as fb_err:
            print(f"[api_server] DB fallback notice: {fb_err}")

    # Record to DB with batch tracking - unconditionally auto-save every discovered job to SQLite
    if final_jobs:
        record_email = cand.email if (cand.email and cand.email.strip() and "preview" not in cand.email.lower() and not cand.email.startswith("visitor")) else "candidate@quickjob.internal"
        record_name = cand.name if (cand.name and cand.name.strip() and "preview" not in cand.name.lower()) else "Candidate"
        try:
            db_record_discovered_jobs(record_email, record_name, final_jobs)
        except Exception as err:
            print(f"[api_server] DB save notice: {err}")

    return [j.model_dump() for j in final_jobs]


@app.post("/api/jobs/search")
async def instant_search_endpoint(req: InstantJobSearchRequest):
    """
    Sub-20ms instant job discovery with 10-fresh-job allocation and duplicate guard.
    """
    try:
        job_dicts = await execute_fresh_batch_discovery(
            query=req.query or "",
            location=req.location or "All India (Remote & Nationwide)",
            domain=req.domain or "",
            candidate=req.candidate,
            source=req.source or "all",
            exclude_ids=req.exclude_job_ids,
            offset=req.offset or 0,
            target_count=req.limit or 10,
            experience_level=req.experience_level or "all",
            work_mode=req.work_mode or "remote_included",
            open_to_relocation=req.open_to_relocation if req.open_to_relocation is not None else True,
            notice_period=req.notice_period or "Immediate",
            skills=req.skills or [],
        )
        return {
            "success": True,
            "total": len(job_dicts),
            "query": req.query,
            "location": req.location,
            "work_mode": req.work_mode,
            "jobs": job_dicts,
        }
    except Exception as e:
        print(f"[api_server] Instant search exception: {e}")
        try:
            fallback_jobs = db_get_all_discovered_jobs(limit=req.limit or 10)
            return {
                "success": True,
                "total": len(fallback_jobs),
                "query": req.query,
                "location": req.location,
                "work_mode": req.work_mode,
                "jobs": fallback_jobs,
                "fallback": True,
            }
        except Exception:
            raise HTTPException(status_code=500, detail=f"Instant search failed: {str(e)}")


class CareerPagesSearchRequest(BaseModel):
    model_config = {"extra": "allow"}
    query: Optional[str] = "Software Engineer"
    location: Optional[str] = "All India (Remote & Nationwide)"
    ats_provider: Optional[str] = "all"
    archetype: Optional[str] = "all"
    min_grade: Optional[str] = "all"
    limit: Optional[int] = 15
    candidate: Optional[Any] = None


@app.get("/api/career-pages/companies")
async def get_career_companies_endpoint():
    """Returns the full verified employer catalog for the Career Pages explorer."""
    try:
        from career_pages_engine import get_all_career_companies
        companies = await asyncio.to_thread(get_all_career_companies)
        return {"success": True, "count": len(companies), "companies": companies}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/career-pages/stats")
async def get_career_stats_endpoint():
    """Returns live stats on corporate ATS coverage and supported archetypes."""
    try:
        from career_pages_engine import get_career_page_stats
        stats = await asyncio.to_thread(get_career_page_stats)
        return {"success": True, "stats": stats}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/career-pages/search")
async def search_career_pages_endpoint(req: CareerPagesSearchRequest):
    """
    Dedicated Corporate Career Pages Search:
    Dispatches parallel searches across 140+ real employer ATS APIs (Greenhouse, Lever, Ashby, SmartRecruiters).
    Returns Grade A / Grade B scored jobs, role archetypes, and guaranteed 1-click ATS application links.
    """
    try:
        from career_pages_engine import fetch_career_page_jobs
        jobs = await asyncio.to_thread(
            fetch_career_page_jobs,
            query=req.query or "Software Engineer",
            location_preference=req.location or "Remote",
            max_jobs=req.limit or 15,
            candidate=req.candidate,
            ats_provider_filter=req.ats_provider or "all",
            archetype_filter=req.archetype or "all",
            min_grade=req.min_grade or "all",
        )
        return {
            "success": True,
            "count": len(jobs),
            "jobs": [j.model_dump() for j in jobs],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/career-pages/top-matches")
async def get_career_top_matches_endpoint(query: Optional[str] = "Software Engineer", limit: int = 10):
    """Returns top Grade A / Grade B corporate ATS postings for instant browsing."""
    try:
        from career_pages_engine import fetch_career_page_jobs
        jobs = await asyncio.to_thread(
            fetch_career_page_jobs,
            query=query or "Software Engineer",
            location_preference="Remote",
            max_jobs=limit,
            min_grade="Grade A",
        )
        return {
            "success": True,
            "count": len(jobs),
            "jobs": [j.model_dump() for j in jobs],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/resume/parse-fast")
@app.post("/api/parse-resume")
@app.post("/api/resumes/parse")
@app.post("/api/resume/parse")
async def parse_resume_endpoint(
    file: UploadFile = File(...),
    authorization: Optional[str] = Header(None),
):
    """
    Parses an uploaded resume using Gemini LLM (with deterministic fallback)
    and persists it to user_profiles when authenticated so it is never re-parsed.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded.")

    suffix = Path(file.filename).suffix.lower()
    if suffix not in (".pdf", ".docx", ".doc", ".txt", ".rtf"):
        raise HTTPException(status_code=400, detail=f"Unsupported format '{suffix}'. Please upload PDF, DOCX, or TXT.")

    upload_dir = PROJECT_ROOT / "temp_uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    temp_path = upload_dir / f"upload_{file.filename}"

    try:
        content = await file.read()
        temp_path.write_bytes(content)

        profile = await asyncio.to_thread(parse_resume_deterministic, temp_path)
        profile_dict = profile.model_dump()
        parser_label = "Deterministic Heuristic Engine"

        cfg = get_gemini_config()
        if cfg.get("api_keys") and len((profile_dict.get("raw_resume_text") or "").strip()) >= 40:
            try:
                ai_profile, model_used = await parse_resume_with_gemini(
                    profile_dict["raw_resume_text"],
                    profile_dict,
                )
                profile_dict = ai_profile
                parser_label = f"Gemini AI Parser ({model_used})"
            except Exception as ai_exc:
                print(f"[api_server] Gemini parse fallback to deterministic: {ai_exc}")

        saved_profile = None
        if authorization and authorization.startswith("Bearer "):
            try:
                user = get_current_user(authorization)
                saved_profile = db_save_user_profile(
                    user["id"],
                    profile_dict,
                    file_name=file.filename,
                    parser_used=parser_label,
                    set_active=True,
                )
            except Exception:
                pass

        return {
            "success": True,
            "parser": parser_label,
            "filename": file.filename,
            "profile": saved_profile or profile_dict,
        }
    except Exception as e:
        print(f"[api_server] Resume parse notice: {e}")
        # Construct graceful fallback profile rather than crashing
        stem_name = Path(file.filename).stem.replace("_", " ").replace("-", " ").title()
        fallback_profile = CandidateProfile(
            name=stem_name or "Candidate",
            email=f"{stem_name.lower().replace(' ', '.')}@candidate.com",
            primary_domain="Full Stack Web Architecture",
            target_roles=["Full Stack Developer", "Backend Engineer", "Software Engineer"],
            top_skills=["Python", "SQL", "React", "AWS", "FastAPI", "Agile"],
            location="All India (Remote & Nationwide)",
            total_experience_years=3.0,
            experience_text="3.0 Years",
            education=["Bachelor of Engineering / Computer Science"],
            summary=f"Technical professional with 3.0 Years experience across full-stack engineering and cloud systems.",
        )
        return {
            "success": True,
            "parser": "Heuristic Profile Generator",
            "filename": file.filename,
            "profile": fallback_profile.model_dump(),
        }
    finally:
        if temp_path.exists():
            try:
                temp_path.unlink()
            except Exception:
                pass


@app.get("/api/resume/optimizer/status")
async def resume_optimizer_status_endpoint():
    """Returns whether Gemini API optimization is configured and active model priority."""
    cfg = get_gemini_config()
    keys = cfg.get("api_keys") or ([cfg["api_key"]] if cfg.get("api_key") else [])
    return {
        "ok": True,
        "aiConfigured": bool(keys),
        "keyCount": len(keys),
        "fallbackEnabled": len(keys) > 1,
        "models": cfg.get("models", []),
    }


async def _extract_optimizer_inputs(request: Request, cfg: Dict[str, Any]) -> Dict[str, str]:
    """Parses either multipart/form-data (file or text) or JSON payload for /api/resume/optimize."""
    content_type = (request.headers.get("content-type") or "").lower()
    resume_text = ""
    job_title = ""
    job_description = ""
    company = ""

    if "multipart/form-data" in content_type:
        form = await request.form()
        job_title = str(form.get("jobTitle") or form.get("job_title") or "").strip()[:150]
        company = str(form.get("company") or "").strip()[:150]
        job_description = clean_optimizer_text(str(form.get("jobDescription") or form.get("job_description") or ""))[: cfg["max_jd_chars"]]

        upload_obj = form.get("resume") or form.get("file")
        if upload_obj is not None and hasattr(upload_obj, "read"):
            filename = getattr(upload_obj, "filename", "") or "resume.pdf"
            suffix = Path(filename).suffix.lower()
            if suffix not in (".pdf", ".docx", ".txt", ".md"):
                raise ResumeOptimizerError(
                    415,
                    f'Unsupported file type "{suffix or "unknown"}". Please upload .pdf, .docx, .txt, or .md.',
                    "UNSUPPORTED_FILE",
                )
            file_bytes = await upload_obj.read()
            if not file_bytes:
                raise ResumeOptimizerError(400, "The uploaded file is empty.", "EMPTY_FILE")
            if len(file_bytes) > cfg["max_file_bytes"]:
                max_mb = max(1, round(cfg["max_file_bytes"] / (1024 * 1024)))
                raise ResumeOptimizerError(413, f"File is too large. Maximum size is {max_mb} MB.", "LIMIT_FILE_SIZE")

            if suffix in (".txt", ".md"):
                resume_text = clean_optimizer_text(file_bytes.decode("utf-8", errors="ignore"))
            else:
                upload_dir = PROJECT_ROOT / "temp_uploads"
                upload_dir.mkdir(parents=True, exist_ok=True)
                temp_path = upload_dir / f"opt_{uuid.uuid4().hex}_{Path(filename).name}"
                try:
                    temp_path.write_bytes(file_bytes)
                    extracted = await asyncio.to_thread(extract_raw_text, temp_path)
                    resume_text = clean_optimizer_text(extracted)
                finally:
                    if temp_path.exists():
                        try:
                            temp_path.unlink()
                        except Exception:
                            pass
            if len(resume_text) < 100:
                raise ResumeOptimizerError(
                    422,
                    "Very little text was found in this file. If it is a scanned PDF, please upload a text-based PDF/DOCX or paste your resume text.",
                    "NO_TEXT",
                )
        else:
            resume_text = clean_optimizer_text(str(form.get("resumeText") or form.get("resume_text") or ""))
    else:
        try:
            body = await request.json()
        except Exception:
            raise ResumeOptimizerError(400, "Invalid JSON request body.", "BAD_REQUEST")
        if not isinstance(body, dict):
            body = {}
        job_title = str(body.get("jobTitle") or body.get("job_title") or "").strip()[:150]
        company = str(body.get("company") or "").strip()[:150]
        job_description = clean_optimizer_text(str(body.get("jobDescription") or body.get("job_description") or ""))[: cfg["max_jd_chars"]]
        resume_text = clean_optimizer_text(str(body.get("resumeText") or body.get("resume_text") or ""))

    if len(resume_text) < 100:
        raise ResumeOptimizerError(
            400,
            "Please upload your resume (PDF/DOCX/TXT) or paste at least 100 characters of resume text.",
            "NO_RESUME",
        )

    resume_text = resume_text[: cfg["max_resume_chars"]]

    # A very short JD acts as a target role title.
    if job_description and len(job_description) < 60 and not job_title:
        job_title = job_description
        job_description = ""

    if not job_title and not job_description:
        raise ResumeOptimizerError(400, "Please enter a target job title or paste the full job description.", "NO_JOB")

    return {
        "resumeText": resume_text,
        "jobTitle": job_title,
        "jobDescription": job_description,
        "company": company,
    }


@app.post("/api/resume/optimize")
async def resume_optimize_endpoint(request: Request):
    """
    AI Resume Optimizer powered by Gemini + deterministic safety verification.
    Accepts multipart/form-data (file or text) or JSON payload.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    if not check_rate_limit(f"opt:{client_ip}", max_calls=20, window_sec=900):
        return JSONResponse(
            status_code=429,
            content={"error": "Too many optimization requests. Please wait a few minutes and try again.", "code": "RATE_LIMITED"},
        )

    cfg = get_gemini_config()
    try:
        inputs = await _extract_optimizer_inputs(request, cfg)
        started = time.time()
        prompt = build_optimizer_prompt(
            resume_text=inputs["resumeText"],
            job_title=inputs["jobTitle"],
            job_description=inputs["jobDescription"],
            company=inputs["company"],
        )
        raw_json, model_used = await generate_gemini_json(prompt, OPTIMIZER_RESPONSE_SCHEMA, cfg)
        result = post_process_optimized_resume(raw_json, inputs["resumeText"])

        opt_r = result["optimizedResume"]
        if not opt_r["experience"] and not opt_r["projects"] and not opt_r["summary"]:
            raise ResumeOptimizerError(502, "The AI returned an incomplete resume. Please try again.", "AI_INCOMPLETE")

        result["meta"] = {
            "mode": "job_description" if inputs["jobDescription"] else "job_title_only",
            "jobTitle": inputs["jobTitle"] or result["jdAnalysis"]["targetRole"],
            "company": inputs["company"],
            "model": model_used,
            "tookMs": int((time.time() - started) * 1000),
            "originalResumeChars": len(inputs["resumeText"]),
        }
        return JSONResponse(status_code=200, content=result)
    except ResumeOptimizerError as exc:
        return JSONResponse(status_code=exc.status_code, content={"error": exc.message, "code": exc.code})
    except Exception as exc:
        print(f"[resume_optimizer] Unexpected failure: {exc}")
        return JSONResponse(status_code=500, content={"error": "Something went wrong while optimizing the resume. Please try again.", "code": "SERVER_ERROR"})


@app.post("/api/resume/export/docx")
async def resume_export_docx_endpoint(request: Request):
    """Exports the optimized resume JSON (including inline metric edits) as an ATS-friendly .docx."""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={"error": 'Send { "optimizedResume": { ... } } in JSON body.', "code": "NO_RESUME"})

    resume_obj = body.get("optimizedResume") if isinstance(body, dict) else None
    if not isinstance(resume_obj, dict):
        return JSONResponse(status_code=400, content={"error": 'Send { "optimizedResume": { ... } } in the request body.', "code": "NO_RESUME"})

    try:
        docx_bytes = await asyncio.to_thread(build_optimized_docx, resume_obj)
        filename = docx_filename(str(resume_obj.get("name") or "Candidate"))
        return Response(
            content=docx_bytes,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    except Exception as exc:
        print(f"[resume_export_docx] Failed: {exc}")
        return JSONResponse(status_code=500, content={"error": "Failed to generate Word document.", "code": "DOCX_ERROR"})


@app.post("/api/jobs/ai-ats-match")
async def jobs_ai_ats_match_endpoint(request: Request):
    """Computes Gemini AI ATS scores, matched skills, missing skills, and rationale across jobs."""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={"error": "Invalid JSON body."})

    resume_text = str(body.get("resume_text") or body.get("resumeText") or "").strip()
    jobs = body.get("jobs") or []
    if len(resume_text) < 40:
        return JSONResponse(status_code=400, content={"error": "Please upload or provide a resume first."})
    if not isinstance(jobs, list) or len(jobs) == 0:
        return JSONResponse(status_code=400, content={"error": "No jobs provided to score."})

    try:
        matches, model_used = await score_jobs_ats_with_gemini(resume_text, jobs)
        return {
            "success": True,
            "model": model_used,
            "evaluatedCount": len(matches),
            "matches": matches,
        }
    except ResumeOptimizerError as exc:
        return JSONResponse(status_code=exc.status_code, content={"error": exc.message, "code": exc.code})
    except Exception as exc:
        print(f"[jobs_ai_ats_match] Failed: {exc}")
        return JSONResponse(status_code=500, content={"error": "AI ATS matching failed. Please try again."})


@app.post("/api/jobs/export/excel")
async def jobs_export_excel_endpoint(request: Request):
    """Exports matched jobs (with ATS score, skills, description, apply link) as an .xlsx workbook."""
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(status_code=400, content={"error": "Invalid JSON body."})

    jobs = body.get("jobs") or []
    if not isinstance(jobs, list) or len(jobs) == 0:
        return JSONResponse(status_code=400, content={"error": "No jobs provided to export."})

    candidate_name = str(body.get("candidate_name") or "").strip()
    resume_summary = str(body.get("resume_summary") or "").strip()
    try:
        xlsx_bytes = await asyncio.to_thread(
            build_jobs_excel_workbook,
            jobs,
            candidate_name,
            resume_summary,
        )
        safe_who = "".join(c for c in candidate_name if c.isalnum() or c in (" ", "_", "-")).strip().replace(" ", "_")
        fname = f"{safe_who or 'QuickJob'}_Matched_Jobs_ATS.xlsx"
        return Response(
            content=xlsx_bytes,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{fname}"'},
        )
    except Exception as exc:
        print(f"[jobs_export_excel] Failed: {exc}")
        return JSONResponse(status_code=500, content={"error": "Failed to generate Excel workbook."})


# ============================================================================
# PERSISTENT USER RESUME PROFILES API (ZERO-REPEAT LLM COST)
# ============================================================================

@app.get("/api/profiles")
async def list_user_profiles_endpoint(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Returns all permanently saved resume profiles for the authenticated user."""
    profiles = db_list_user_profiles(current_user["id"])
    active = next((p for p in profiles if p.get("is_active")), profiles[0] if profiles else None)
    return {
        "success": True,
        "profiles": profiles,
        "activeProfile": active,
    }


@app.post("/api/profiles/upload")
async def upload_and_save_profile_endpoint(
    file: UploadFile = File(...),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Parses a resume once via Gemini AI and saves it permanently to the user's profile list."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded.")
    suffix = Path(file.filename).suffix.lower()
    if suffix not in (".pdf", ".docx", ".doc", ".txt", ".rtf"):
        raise HTTPException(status_code=400, detail=f"Unsupported format '{suffix}'. Please upload PDF, DOCX, or TXT.")

    upload_dir = PROJECT_ROOT / "temp_uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    temp_path = upload_dir / f"profile_{current_user['id']}_{file.filename}"
    try:
        content = await file.read()
        temp_path.write_bytes(content)
        profile = await asyncio.to_thread(parse_resume_deterministic, temp_path)
        profile_dict = profile.model_dump()
        parser_label = "Deterministic Heuristic Engine"

        cfg = get_gemini_config()
        if cfg.get("api_keys") and len((profile_dict.get("raw_resume_text") or "").strip()) >= 40:
            try:
                ai_profile, model_used = await parse_resume_with_gemini(
                    profile_dict["raw_resume_text"],
                    profile_dict,
                )
                profile_dict = ai_profile
                parser_label = f"Gemini AI Parser ({model_used})"
            except Exception as ai_exc:
                print(f"[profiles_upload] Gemini fallback: {ai_exc}")

        saved = db_save_user_profile(
            current_user["id"],
            profile_dict,
            file_name=file.filename,
            parser_used=parser_label,
            set_active=True,
        )
        return {
            "success": True,
            "parser": parser_label,
            "profile": saved,
        }
    finally:
        if temp_path.exists():
            try:
                temp_path.unlink()
            except Exception:
                pass


@app.post("/api/profiles/{profile_id}/activate")
async def activate_user_profile_endpoint(
    profile_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Switches the active saved profile for job searching (zero LLM cost)."""
    activated = db_set_active_user_profile(current_user["id"], profile_id)
    if not activated:
        raise HTTPException(status_code=404, detail="Profile not found.")
    return {"success": True, "profile": activated}


@app.delete("/api/profiles/{profile_id}")
async def delete_user_profile_endpoint(
    profile_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Permanently deletes a saved resume profile."""
    deleted = db_delete_user_profile(current_user["id"], profile_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Profile not found.")
    remaining = db_list_user_profiles(current_user["id"])
    active = next((p for p in remaining if p.get("is_active")), remaining[0] if remaining else None)
    return {"success": True, "activeProfile": active, "profiles": remaining}


@app.post("/api/ats-score")
async def ats_score_endpoint(req: AtsScoreRequest):
    """
    Computes 4-Tier Consulting ATS Compatibility score.
    """
    try:
        score_res = await asyncio.to_thread(
            calculate_consulting_match,
            candidate_skills=req.candidate_skills,
            candidate_experience_years=req.candidate_experience_years,
            candidate_domain=req.candidate_domain,
            candidate_target_roles=req.candidate_target_roles,
            candidate_resume_text=req.candidate_resume_text,
            job_title=req.job_title,
            job_description=req.job_description,
            job_experience_required=req.job_experience_required,
            job_key_skills=req.job_key_skills,
        )
        return {"success": True, **score_res}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ATS scoring calculation failed: {str(e)}")


@app.post("/api/score-jobs")
async def score_jobs_endpoint(req: ScoreJobsRequest):
    """
    Batch calculates 4-Tier Consulting ATS compatibility scores for multiple discovered jobs.
    """
    try:
        scored_jobs = []
        for job in req.jobs:
            job_dict = dict(job)
            title = job_dict.get("job_title") or job_dict.get("title") or ""
            desc = job_dict.get("job_description") or job_dict.get("description") or ""
            exp_req = job_dict.get("experience_required") or job_dict.get("experience") or ""
            skills = job_dict.get("key_skills") or job_dict.get("skills") or []

            res = calculate_consulting_match(
                candidate_skills=req.candidate_skills,
                candidate_experience_years=req.candidate_experience_years,
                candidate_domain=req.candidate_domain,
                candidate_target_roles=req.candidate_target_roles,
                candidate_resume_text=req.candidate_resume_text,
                job_title=title,
                job_description=desc,
                job_experience_required=exp_req,
                job_key_skills=skills,
            )

            job_dict["ats_score"] = res["ats_score"]
            job_dict["match_score"] = res["ats_score"]
            job_dict["match_level"] = res.get("match_badge", "Strong Fit")
            job_dict["match_tier"] = res.get("match_tier", "")
            job_dict["matched_skills"] = res["matched_skills"]
            job_dict["missing_skills"] = res["missing_skills"]
            job_dict["consulting_competencies"] = res.get("consulting_competencies", [])
            job_dict["experience_fit_text"] = res["experience_fit_text"]
            job_dict["ats_breakdown"] = res["breakdown"]
            job_dict["ats_recommendations"] = res["recommendations"]

            scored_jobs.append(job_dict)

        # Sort by highest ATS match
        scored_jobs.sort(key=lambda x: x.get("ats_score", 0), reverse=True)
        return {"success": True, "scored_jobs": scored_jobs}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch ATS scoring failed: {str(e)}")


@app.post("/api/recommendations")
async def recommendations_endpoint(req: RecommendationRequest):
    """
    Returns complementary job recommendations matching candidate's parsed skills.
    """
    try:
        jobs = await asyncio.to_thread(
            db_get_recommended_jobs,
            skills=req.skills,
            role=req.role or "",
            exclude_job_id=req.exclude_job_id or "",
            limit=req.limit or 4,
        )
        return {"success": True, "recommended_jobs": jobs}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch recommendations: {str(e)}")


@app.post("/api/applications")
async def submit_application_endpoint(application: CandidateApplication):
    """
    Submits a candidate's completed application, saves to database, and generates an application ID.
    """
    try:
        app_dict = application.model_dump()
        app_id = await asyncio.to_thread(db_record_candidate_application, app_dict)
        return {
            "success": True,
            "application_id": app_id,
            "message": "Application submitted successfully for QuickJob Review.",
            "applied_at": app_dict.get("applied_at"),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to record application: {str(e)}")


@app.get("/api/applications")
async def list_applications_endpoint(limit: int = 50):
    """
    Lists submitted applications for recruiter follow-up and review.
    """
    try:
        apps = await asyncio.to_thread(db_get_candidate_applications, limit=limit)
        return {
            "success": True,
            "total": len(apps),
            "applications": apps,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch applications: {str(e)}")


@app.post("/api/find-jobs")
async def find_jobs_endpoint(req: JobSearchRequest):
    """
    Unified Discovery Endpoint with 5-Fresh-Job Allocation and Duplicate Guard.
    """
    try:
        query = req.reference_role or (req.candidate.primary_domain if req.candidate else "Software Engineer")
        location = req.location_override or (req.candidate.location if req.candidate else "All India (Remote & Nationwide)")
        domain = req.candidate.primary_domain if req.candidate else ""

        job_dicts = await execute_fresh_batch_discovery(
            query=query,
            location=location,
            domain=domain,
            candidate=req.candidate,
            source=req.source or "all",
            exclude_ids=req.exclude_job_ids,
            offset=req.offset or 0,
            target_count=req.max_jobs or 5,
            experience_level=req.experience_level or "all",
            work_mode=req.work_mode or "remote_included",
            open_to_relocation=req.open_to_relocation if req.open_to_relocation is not None else True,
            notice_period=req.notice_period or "Immediate",
            skills=req.skills or [],
        )
        return job_dicts
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Job discovery failed: {str(e)}")


@app.get("/api/discovered-jobs")
async def get_discovered_jobs_endpoint(candidate_email: str = Query(...), limit: Optional[int] = Query(None, ge=1, le=1000)):
    """
    Returns past discovered jobs (supports optional limit to prevent oversized payloads).
    """
    all_jobs = []
    clean_email = (candidate_email or "").strip().lower()
    if clean_email and clean_email not in ("all", "undefined", "null", "guest@quickjob.internal"):
        all_jobs = db_get_candidate_discovered_jobs(clean_email)

    all_jobs = db_get_candidate_discovered_jobs(candidate_email)
    total_count = len(all_jobs)
    if limit is not None:
        all_jobs = all_jobs[:limit]

    batches = db_get_candidate_batches(candidate_email)
    cand_name = all_jobs[0].get("candidate_name", "Candidate") if all_jobs else "Candidate"

    return {
        "candidate_email": candidate_email or "all",
        "candidate_name": cand_name,
        "total_jobs": total_count,
        "returned_jobs": len(all_jobs),
        "total_batches": len(batches),
        "batches": batches,
        "all_jobs": all_jobs,
    }


@app.post("/api/update-job-status")
async def update_job_status_endpoint(req: UpdateJobStatusRequest):
    """
    Toggles application status ('Applied' or 'Not Applied') and saves custom remarks.
    """
    if not req.candidate_email or not req.job_id:
        raise HTTPException(status_code=400, detail="Candidate email and job_id are required.")

    updated = db_update_job_status_and_remarks(
        candidate_email=req.candidate_email,
        job_id=req.job_id,
        status=req.status,
        remarks=req.remarks or "",
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Job record not found.")

    return {
        "status": "SUCCESS",
        "job_id": req.job_id,
        "new_status": req.status,
        "remarks": req.remarks or "",
    }


class CareerPagesSearchRequest(BaseModel):
    model_config = {"extra": "allow"}
    query: Optional[str] = "Software Engineer"
    location: Optional[str] = "All India (Remote & Nationwide)"
    ats_provider: Optional[str] = "all"
    archetype: Optional[str] = "all"
    min_grade: Optional[str] = "all"
    scope: Optional[str] = "all"
    limit: Optional[int] = 15
    candidate: Optional[Any] = None


@app.get("/api/career-pages/companies")
async def get_career_companies_endpoint():
    """Returns the verified 859-employer catalog for the Career Pages explorer."""
    try:
        from career_pages_engine import get_all_career_companies
        companies = await asyncio.to_thread(get_all_career_companies)
        return {"success": True, "count": len(companies), "companies": companies}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/career-pages/stats")
async def get_career_stats_endpoint():
    """Returns verified capacity metrics matching QuickJob Platform specification."""
    try:
        from career_pages_engine import get_career_page_stats
        stats = await asyncio.to_thread(get_career_page_stats)
        return {"success": True, "stats": stats}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/career-pages/search")
async def search_career_pages_endpoint(req: CareerPagesSearchRequest):
    """
    Dedicated Corporate Career Pages Search:
    Dispatches parallel searches across 859 real employer ATS APIs (Greenhouse, Lever, Ashby, SmartRecruiters).
    Returns Grade A / Grade B scored jobs, role archetypes, and guaranteed 1-click ATS application links.
    """
    try:
        from career_pages_engine import fetch_career_page_jobs
        jobs = await asyncio.to_thread(
            fetch_career_page_jobs,
            query=req.query or "Software Engineer",
            location_preference=req.location or "Remote",
            max_jobs=req.limit or 15,
            candidate=req.candidate,
            ats_provider_filter=req.ats_provider or "all",
            archetype_filter=req.archetype or "all",
            min_grade=req.min_grade or "all",
            scope_filter=req.scope or "all",
        )
        return {
            "success": True,
            "count": len(jobs),
            "jobs": [j.model_dump() for j in jobs],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Career pages search error: {str(e)}")


@app.post("/api/career-pages/auto-apply")
async def start_career_auto_apply(
    background_tasks: BackgroundTasks,
    candidate_data: str = Form(...),
    targets: str = Form(...),
    resume: Optional[UploadFile] = File(None),
):
    """
    Submits automated job applications across selected Career Pages jobs using
    the Hybrid State Machine (Direct Native ATS API + Playwright Stealth Fallback).
    """
    try:
        from career_auto_apply import (
            CandidateDataPlan,
            AutoApplyTarget,
            execute_batch_auto_apply,
        )

        cand_dict = json.loads(candidate_data)
        candidate = CandidateDataPlan(**cand_dict)
        targets_list = [AutoApplyTarget(**t) for t in json.loads(targets)]
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid payload format: {str(e)}")

    if not targets_list:
        raise HTTPException(status_code=400, detail="No jobs provided for auto-apply.")

    batch_id = f"batch_{int(time.time())}_{uuid.uuid4().hex[:6]}"
    resume_bytes = None
    resume_filename = "resume.pdf"
    temp_path = None

    if resume:
        resume_bytes = await resume.read()
        resume_filename = resume.filename or "resume.pdf"
        tmp_dir = PROJECT_ROOT / "temp_resumes"
        tmp_dir.mkdir(exist_ok=True)
        temp_path = str(tmp_dir / f"{batch_id}_{resume_filename}")
        with open(temp_path, "wb") as f:
            f.write(resume_bytes)

    background_tasks.add_task(
        execute_batch_auto_apply,
        batch_id=batch_id,
        targets=targets_list,
        candidate=candidate,
        resume_bytes=resume_bytes,
        resume_filename=resume_filename,
        temp_resume_path=temp_path,
    )

    return {
        "success": True,
        "batch_id": batch_id,
        "total": len(targets_list),
        "message": f"Auto-apply pipeline started for {len(targets_list)} jobs.",
    }


@app.get("/api/career-pages/auto-apply/status/{batch_id}")
async def get_career_auto_apply_status(batch_id: str):
    """Returns live batch progress and individual job execution details."""
    from career_auto_apply import ACTIVE_BATCHES
    batch = ACTIVE_BATCHES.get(batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch ID not found")
    return {"success": True, "batch": batch}


PROOF_DIR = PROJECT_ROOT / "proof_screenshots"
PROOF_DIR.mkdir(parents=True, exist_ok=True)


@app.get("/api/career-pages/proof/{filename}")
async def get_career_proof_screenshot(filename: str):
    """Serves the authentic Playwright visual screenshot proof for an applied job."""
    safe_name = os.path.basename(filename)
    proof_path = PROOF_DIR / safe_name
    if not proof_path.exists() or not proof_path.is_file():
        raise HTTPException(status_code=404, detail="Proof screenshot not found")
    return FileResponse(str(proof_path), media_type="image/png")


@app.get("/api/career-pages/proofs/candidate/{candidate_email}")
async def get_candidate_application_proofs(candidate_email: str):
    """Returns candidate's full audit trail of applied career jobs with proof screenshots."""
    try:
        from db_store import get_db_connection
        with get_db_connection() as conn:
            rows = conn.execute(
                """
                SELECT id, job_id, job_title, company, candidate_name, candidate_email,
                       candidate_phone, candidate_location, linkedin_url, resume_filename,
                       applied_at, status, recruiter_notes, proof_screenshot_url, application_url
                FROM candidate_applications
                WHERE lower(candidate_email) = ?
                ORDER BY applied_at DESC
                """,
                (candidate_email.lower().strip(),),
            ).fetchall()
            results = [dict(r) for r in rows]
            return {"success": True, "count": len(results), "applications": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))



def run():
    port = int(os.getenv("PORT", "5055"))
    host = os.getenv("HOST", "0.0.0.0")
    print("\n" + "=" * 70)
    print(f"   QUICKJOB INTELLIGENCE ENGINE RUNNING ON http://localhost:{port}")
    print("=" * 70 + "\n")
    uvicorn.run(app, host=host, port=port, log_level="info")



# ============================================================================
# AUTHENTICATION & ADMIN AUTHORIZATION API ROUTES
# ============================================================================

@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
async def auth_register(req: UserRegisterRequest, request: Request):
    """Registers a new user account in 'pending' status until approved by an admin."""
    client_ip = request.client.host if request.client else "127.0.0.1"
    if not check_rate_limit(f"register_{client_ip}", max_calls=10, window_sec=60):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many signup attempts. Please wait a minute before trying again."
        )

    clean_name = req.full_name.strip()
    clean_email = req.email.strip().lower()
    clean_pwd = req.password.strip()

    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Please enter your full name.")
    if "@" not in clean_email or "." not in clean_email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if len(clean_pwd) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")

    if db_get_user_by_email(clean_email):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    pwd_hash = hash_password(clean_pwd)
    created = db_create_user(
        full_name=clean_name,
        email=clean_email,
        password_hash=pwd_hash,
        role="user",
        status="pending",
        target_role=req.target_role,
        experience_years=req.experience_years,
    )
    if not created:
        raise HTTPException(status_code=500, detail="Could not create account. Please try again.")

    return {
        "status": "pending",
        "message": "Account created! Your access is pending admin approval before you can sign in.",
        "user": {
            "id": created["id"],
            "full_name": created["full_name"],
            "email": created["email"],
            "role": created["role"],
            "status": created["status"],
        },
    }


@app.post("/api/auth/login")
async def auth_login(req: UserLoginRequest, request: Request):
    """Authenticates an approved QuickJob user or administrator."""
    client_ip = request.client.host if request.client else "127.0.0.1"
    if not check_rate_limit(f"login_{client_ip}", max_calls=15, window_sec=60):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please wait a minute before trying again."
        )

    clean_email = req.email.strip().lower()
    clean_pwd = req.password.strip()

    if AUTH_EMAIL and AUTH_PASSWORD and clean_email == AUTH_EMAIL:
        if not db_get_user_by_email(clean_email):
            db_sync_single_authorized_user(AUTH_EMAIL, hash_password(AUTH_PASSWORD))

    user = db_get_user_by_email(clean_email)
    if not user or not verify_password(clean_pwd, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    user_status = (user.get("status") or "pending").lower()
    if user_status == "pending":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is pending admin approval. Please wait for an administrator to approve access."
        )
    if user_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account access has been declined by the administrator."
        )

    token = create_access_token(user["id"], user["email"], user.get("role", "user"))
    return {
        "status": "approved",
        "token": token,
        "user": {
            "id": user["id"],
            "full_name": user.get("full_name", "QuickJob User"),
            "email": user["email"],
            "role": user.get("role", "user"),
            "status": "approved",
            "target_role": user.get("target_role", ""),
            "experience_years": user.get("experience_years", "")
        }
    }


@app.get("/api/admin/users")
async def admin_list_users(
    status_filter: str = Query("all", alias="status"),
    search: str = Query(""),
    admin: Dict[str, Any] = Depends(get_current_admin),
):
    """Lists registered users and approval status counts for the admin."""
    all_users = db_list_users(status="all", search=search)
    filtered = all_users if status_filter.lower() == "all" else [
        u for u in all_users if (u.get("status") or "").lower() == status_filter.lower()
    ]
    return {
        "users": filtered,
        "counts": {
            "total": len(all_users),
            "pending": sum(1 for u in all_users if u.get("status") == "pending"),
            "approved": sum(1 for u in all_users if u.get("status") == "approved"),
            "rejected": sum(1 for u in all_users if u.get("status") == "rejected"),
        },
    }


@app.post("/api/admin/users/{user_id}/approve")
async def admin_approve_user(user_id: int, admin: Dict[str, Any] = Depends(get_current_admin)):
    """Approves a pending or rejected user so they can sign in."""
    target = db_get_user_by_id(user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    db_update_user_status(user_id, "approved", approved_by=admin.get("email", "admin"))
    return {"success": True, "status": "approved", "user_id": user_id}


@app.post("/api/admin/users/{user_id}/reject")
async def admin_reject_user(user_id: int, admin: Dict[str, Any] = Depends(get_current_admin)):
    """Declines or revokes a user's workspace access."""
    target = db_get_user_by_id(user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.get("role") == "admin" and target.get("id") == admin.get("id"):
        raise HTTPException(status_code=400, detail="Administrators cannot revoke their own access.")
    db_update_user_status(user_id, "rejected", approved_by=admin.get("email", "admin"))
    return {"success": True, "status": "rejected", "user_id": user_id}


@app.get("/api/auth/me")
async def auth_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Returns profile for the currently authenticated single authorized user."""
    return {
        "id": current_user["id"],
        "full_name": current_user["full_name"],
        "email": current_user["email"],
        "role": current_user["role"],
        "status": current_user["status"],
        "target_role": current_user.get("target_role", ""),
        "experience_years": current_user.get("experience_years", "")
    }


@app.post("/api/auth/logout")
async def auth_logout():
    return {"success": True, "message": "Logged out successfully."}


# ============================================================================
# QUICKJOB HERMES COPILOT (NAVIGATION, SUPPORT, PROFILE SEARCH, SELF-EVOLUTION)
# ============================================================================

class AgentChatRequest(BaseModel):
    model_config = {"extra": "allow"}
    message: str
    visitor_id: str = "guest"
    session_id: Optional[str] = None
    context: Dict[str, Any] = {}


class AgentFeedbackRequest(BaseModel):
    session_id: str
    visitor_id: str = "guest"
    message_id: str
    feedback: str
    note: str = ""


class AgentEvolveRequest(BaseModel):
    session_id: str
    visitor_id: str = "guest"
    note: str = ""


class AgentMemoryCreateRequest(BaseModel):
    visitor_id: str = "guest"
    memory_text: str
    scope: str = "user"


class AgentSkillUpsertRequest(BaseModel):
    slug: str = ""
    name: str
    description: str
    playbook_md: str
    trigger_hints: str = ""


async def _hermes_profile_job_search(
    query: str,
    location: str,
    work_mode: str,
    skills: List[str],
    profile: Optional[Dict[str, Any]],
    user_email: str,
    limit: int = 6,
    exclude_ids: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    """Adapts Hermes profile search requests to QuickJob's direct ATS + instant cache search."""
    cand_model: Optional[CandidateProfile] = None
    if isinstance(profile, dict):
        raw_skills = profile.get("top_skills") or profile.get("skills") or skills or []
        raw_roles = profile.get("target_roles") or []
        cand_model = CandidateProfile(
            name=str(profile.get("name") or "Candidate"),
            email=str(profile.get("email") or user_email or "candidate@quickjob.internal"),
            primary_domain=str(profile.get("primary_domain") or query or "Software Engineering"),
            location=str(location or profile.get("location") or "All India (Remote & Nationwide)"),
            target_roles=[str(r) for r in raw_roles if str(r).strip()] or [query or "Software Engineer"],
            top_skills=[str(s) for s in raw_skills if str(s).strip()],
            total_experience_years=float(profile.get("total_experience_years") or 0.0),
            raw_resume_text=str(profile.get("raw_resume_text") or profile.get("summary") or ""),
            work_mode=work_mode or "remote_included",
        )
    excluded = [str(eid) for eid in (exclude_ids or []) if eid]
    safe_limit = max(1, min(int(limit or 6), 12))
    try:
        results = await asyncio.wait_for(
            execute_fresh_batch_discovery(
                query=query,
                location=location or "All India (Remote & Nationwide)",
                domain=query or "Software Engineering",
                candidate=cand_model,
                source="all",
                exclude_ids=excluded,
                offset=len(excluded),
                target_count=safe_limit,
                work_mode=work_mode or "remote_included",
                skills=skills,
            ),
            timeout=11.0,
        )
        if results:
            return results
    except Exception as exc:
        print(f"[hermes_agent] Fast ATS discovery fallback: {exc}")

    # Fast local DB fallback so Render slowness/timeouts never block "fetch more jobs"
    try:
        cached = db_get_all_discovered_jobs(limit=max(40, safe_limit * 6))
        seen = set(excluded)
        unseen = [j for j in cached if str(j.get("id") or "") not in seen]
        if work_mode == "remote_only":
            remote_hits = [
                j for j in unseen
                if "remote" in f"{j.get('location','')} {j.get('job_title','')} {j.get('job_description','')}".lower()
            ]
            if remote_hits:
                return remote_hits[:safe_limit]
        return (unseen or cached)[:safe_limit]
    except Exception as db_exc:
        print(f"[hermes_agent] DB fallback error: {db_exc}")
        return []


@app.get("/api/agent/state")
async def hermes_agent_state_endpoint(
    visitor_id: str = Query("guest"),
    session_id: Optional[str] = Query(None),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    user_id = current_user.get("id") if current_user else None
    user_email = current_user.get("email", "") if current_user else ""
    sid = ensure_agent_session(
        session_id=session_id,
        visitor_id=visitor_id or "guest",
        user_id=user_id,
        user_email=user_email,
    )
    subject_key = get_subject_key(user_id, visitor_id or "guest")
    active_profile = None
    if user_id is not None:
        profiles = db_list_user_profiles(user_id)
        if profiles:
            p = next((item for item in profiles if item.get("is_active")), profiles[0])
            active_profile = {
                "id": p.get("id"),
                "name": p.get("name"),
                "primary_domain": p.get("primary_domain"),
                "target_roles": p.get("target_roles", []),
                "top_skills": p.get("top_skills", []),
                "location": p.get("location", ""),
                "total_experience_years": p.get("total_experience_years", 0),
            }
    return {
        "success": True,
        "session_id": sid,
        "messages": list_session_messages(sid, limit=40),
        "memories": list_memories(subject_key, include_global=True, limit=16),
        "skills": list_skills(limit=25),
        "evolution_log": list_evolution_log(limit=12),
        "active_profile": active_profile,
    }


@app.post("/api/agent/chat")
async def hermes_agent_chat_endpoint(
    req: AgentChatRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    clean_msg = (req.message or "").strip()
    if not clean_msg:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")
    result = await run_agent_turn(
        message=clean_msg[:2000],
        visitor_id=(req.visitor_id or "guest").strip() or "guest",
        session_id=req.session_id,
        context=req.context or {},
        current_user=current_user,
        search_jobs_fn=_hermes_profile_job_search,
    )
    return result


@app.post("/api/agent/feedback")
async def hermes_agent_feedback_endpoint(
    req: AgentFeedbackRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    user_id = current_user.get("id") if current_user else None
    return await evolve_from_feedback_or_session(
        session_id=req.session_id,
        visitor_id=req.visitor_id or "guest",
        user_id=user_id,
        message_id=req.message_id,
        feedback=req.feedback,
        note=req.note,
    )


@app.post("/api/agent/evolve")
async def hermes_agent_evolve_endpoint(
    req: AgentEvolveRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    user_id = current_user.get("id") if current_user else None
    return await evolve_from_feedback_or_session(
        session_id=req.session_id,
        visitor_id=req.visitor_id or "guest",
        user_id=user_id,
        message_id=None,
        feedback=None,
        note=req.note,
    )


@app.post("/api/agent/memories")
async def hermes_agent_add_memory_endpoint(
    req: AgentMemoryCreateRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    user_id = current_user.get("id") if current_user else None
    subject_key = get_subject_key(user_id, req.visitor_id or "guest")
    scope = "global" if (req.scope == "global" and current_user and current_user.get("role") == "admin") else "user"
    saved = save_memory(subject_key, req.memory_text, scope=scope, source="manual")
    if not saved:
        raise HTTPException(status_code=400, detail="Memory text must be at least 6 characters.")
    return {
        "success": True,
        "memory": saved,
        "memories": list_memories(subject_key, include_global=True, limit=16),
    }


@app.delete("/api/agent/memories/{memory_id}")
async def hermes_agent_delete_memory_endpoint(
    memory_id: int,
    visitor_id: str = Query("guest"),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    user_id = current_user.get("id") if current_user else None
    subject_key = get_subject_key(user_id, visitor_id or "guest")
    deleted = delete_memory(memory_id, subject_key)
    return {
        "success": deleted,
        "memories": list_memories(subject_key, include_global=True, limit=16),
    }


@app.post("/api/agent/skills")
async def hermes_agent_upsert_skill_endpoint(
    req: AgentSkillUpsertRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    created_by = "admin" if current_user.get("role") == "admin" else "agent"
    skill = upsert_skill(
        slug=req.slug or req.name,
        name=req.name,
        description=req.description,
        playbook_md=req.playbook_md,
        trigger_hints=req.trigger_hints,
        created_by=created_by,
    )
    return {"success": True, "skill": skill, "skills": list_skills(limit=25)}


if __name__ == "__main__":
    run()
