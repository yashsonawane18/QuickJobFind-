"""Integration and unit checks for QuickJob Hermes Copilot endpoints."""

import json
import sys
import urllib.request

BASE = "http://127.0.0.1:5055"


def req(path: str, body=None, method=None):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"} if data else {}
    r = urllib.request.Request(
        BASE + path,
        data=data,
        headers=headers,
        method=method or ("POST" if data else "GET"),
    )
    with urllib.request.urlopen(r, timeout=30) as resp:
        return resp.status, json.loads(resp.read().decode())


def main() -> int:
    st, state = req("/api/agent/state?visitor_id=test_verify_01")
    assert st == 200 and state.get("success"), f"Bad state response: {state}"
    assert len(state["skills"]) >= 4, f"Expected seeded skills >= 4, got {len(state['skills'])}"
    sid = state["session_id"]
    print(f"STATE_OK skills={len(state['skills'])} sid={sid}")

    # 1. Website navigation + theme switch
    st, nav_res = req(
        "/api/agent/chat",
        {
            "visitor_id": "test_verify_01",
            "session_id": sid,
            "message": "Switch to Cobalt theme and take me to Pricing",
            "context": {"screen": "landing", "themeId": "ultraviolet-night"},
        },
    )
    assert st == 200 and nav_res.get("success")
    actions = [f"{a['type']}:{a['target']}" for a in nav_res["message"]["actions"]]
    print(f"NAV_CHAT_OK actions={actions}")
    assert any(a == "switch_theme:cobalt" for a in actions), f"Missing cobalt switch in {actions}"
    assert any(a == "scroll_section:#pricing" for a in actions), f"Missing pricing scroll in {actions}"

    # 2. Profile-based direct ATS job search
    st, job_res = req(
        "/api/agent/chat",
        {
            "visitor_id": "test_verify_01",
            "session_id": sid,
            "message": "Find backend engineer jobs matching my profile in Bengaluru",
            "context": {
                "screen": "landing",
                "themeId": "cobalt",
                "resumeProfile": {
                    "name": "Test Candidate",
                    "primary_domain": "Backend Engineering",
                    "target_roles": ["Backend Engineer", "FastAPI Developer"],
                    "top_skills": ["Python", "FastAPI", "PostgreSQL", "Docker"],
                    "location": "Bengaluru, India",
                    "total_experience_years": 4,
                },
            },
        },
    )
    assert st == 200 and job_res.get("success")
    jobs = job_res["message"]["jobs"]
    job_actions = [f"{a['type']}:{a['target']}" for a in job_res["message"]["actions"]]
    print(f"PROFILE_SEARCH_OK count={len(jobs)} actions={job_actions} top={jobs[0]['job_title'] if jobs else 'NONE'}")
    assert len(jobs) > 0, "Expected at least 1 matched job from profile search"
    assert "switch_workspace_tab:profiles" not in job_actions, f"Should not hijack to profiles tab on job query: {job_actions}"

    # 2b. Follow-up "fetch more jobs that specially give the remote opportunity"
    import time
    t0 = time.time()
    st, more_res = req(
        "/api/agent/chat",
        {
            "visitor_id": "test_verify_01",
            "session_id": sid,
            "message": "fetch more jobs that specially give the remote opportunity",
            "context": {
                "screen": "dashboard",
                "themeId": "ultraviolet-lavender",
            },
        },
    )
    elapsed = time.time() - t0
    more_jobs = more_res["message"]["jobs"]
    first_ids = {j["id"] for j in jobs}
    more_ids = {j["id"] for j in more_jobs}
    print(f"FETCH_MORE_REMOTE_OK elapsed={elapsed:.2f}s count={len(more_jobs)} new_unique={len(more_ids - first_ids)}")
    assert st == 200 and more_res.get("success")
    assert elapsed < 22.0, f"fetch more jobs took too long: {elapsed:.2f}s"
    assert len(more_jobs) > 0, "Expected jobs for 'fetch more jobs that specially give the remote opportunity'"

    # 3. Persistent memory + feedback-driven self-evolution
    msg_id = job_res["message"]["id"]
    st, fb_res = req(
        "/api/agent/feedback",
        {
            "session_id": sid,
            "visitor_id": "test_verify_01",
            "message_id": msg_id,
            "feedback": "helpful",
            "note": "Prioritize FastAPI and Postgres remote roles",
        },
    )
    assert st == 200 and fb_res.get("success")
    print(f"FEEDBACK_EVOLVE_OK memories={len(fb_res['memories'])} evolved={fb_res['evolved']}")
    assert len(fb_res["memories"]) >= 1, "Expected persisted memory after feedback"

    # 4. Cleanup test-only visitor memories
    for m in fb_res["memories"]:
        if m.get("subject_key") == "visitor:test_verify_01":
            req(f"/api/agent/memories/{m['id']}?visitor_id=test_verify_01", method="DELETE")
    print("CLEANUP_OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
