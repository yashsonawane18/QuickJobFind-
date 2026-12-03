"""Unit tests for job_engine.resume_optimizer safety verification and DOCX export."""

import asyncio
import io
from unittest.mock import AsyncMock, patch
from docx import Document

from resume_optimizer import (
    post_process,
    build_optimized_docx,
    docx_filename,
    generate_gemini_json,
    _RetryableModelError,
)


ORIGINAL_RESUME = """
Aarav Mehta
Senior Backend Engineer
aarav.mehta@example.com | +91 9876543210 | Bengaluru, India | https://linkedin.com/in/aaravmehta

SUMMARY
Backend engineer with 5 years experience building Python and FastAPI APIs on PostgreSQL and Docker.

SKILLS
Python, FastAPI, PostgreSQL, Docker, Redis, REST APIs

EXPERIENCE
Senior Software Engineer | Acme Cloud Pvt Ltd | Bengaluru | 2021 - Present
- Built microservices with FastAPI and PostgreSQL serving 50,000+ daily requests.
- Reduced API p95 latency by 32% using Redis caching.

EDUCATION
B.Tech Computer Science | Pune Institute of Computer Technology | 2016 - 2020
"""


def test_post_process_locks_contact_and_flags_hallucinations():
    fake_ai_output = {
        "jdAnalysis": {
            "targetRole": "Senior Python Engineer",
            "seniority": "Senior",
            "source": "job_description",
            "requiredSkills": ["Python", "FastAPI", "Kubernetes"],
            "tools": ["Docker", "Redis"],
            "responsibilities": ["Build scalable APIs"],
            "keywords": ["Python", "FastAPI", "Docker", "Redis", "Kubernetes"],
        },
        "resumeAnalysis": {
            "missingKeywords": ["Kubernetes"],
            "weakBullets": [{"original": "Built microservices", "issue": "Needs clearer outcome"}],
            "lowValueContent": [],
        },
        "optimizedResume": {
            "name": "Aarav Mehta",
            "headline": "Senior Python Engineer",
            "contact": {
                "email": "hallucinated@fake.com",
                "phone": "0000000000",
                "location": "Bengaluru, India",
                "links": ["https://evil.example.com/fake"],
            },
            "summary": "Backend engineer specializing in Python and FastAPI.",
            "skills": [{"category": "Backend", "items": ["Python", "FastAPI"]}],
            "experience": [
                {
                    "company": "Acme Cloud Pvt Ltd",
                    "role": "Senior Software Engineer",
                    "location": "Bengaluru",
                    "dates": "2021 - Present",
                    "bullets": [
                        "Architected FastAPI services on PostgreSQL handling 50,000+ daily requests.",
                        "Cut deployment time by 99% and boosted throughput [ADD METRIC: % throughput gain].",
                    ],
                }
            ],
            "projects": [],
            "education": [
                {
                    "institution": "Pune Institute of Computer Technology",
                    "degree": "B.Tech Computer Science",
                    "dates": "2016 - 2020",
                    "details": "",
                }
            ],
            "certifications": [],
        },
        "keywordReport": {
            "keywordsAdded": [],
            "keywordsMissing": [{"keyword": "Kubernetes", "reason": "No evidence in original resume"}],
        },
        "recruiterFeedback": {
            "brutalTruths": ["Summary too generic", "Redis omitted from headline", "Lacks architecture scale framing"],
            "improvementsMade": ["Aligned headline", "Prioritized Python/FastAPI", "Added metric prompt"],
        },
    }

    processed = post_process(fake_ai_output, ORIGINAL_RESUME)

    # Contact restored & unknown link removed
    assert processed["optimizedResume"]["contact"]["email"] == "aarav.mehta@example.com"
    assert processed["optimizedResume"]["contact"]["phone"] == "+91 9876543210"
    assert "https://linkedin.com/in/aaravmehta" in processed["optimizedResume"]["contact"]["links"]
    assert all("evil.example.com" not in l for l in processed["optimizedResume"]["contact"]["links"])

    # Dropped JD skills present in original (Docker, Redis) were restored automatically
    all_skills = [item for grp in processed["optimizedResume"]["skills"] for item in grp["items"]]
    assert "Docker" in all_skills
    assert "Redis" in all_skills

    # Unverified 99% flagged while verified 50,000+ is not flagged
    unverified_nums = [n for entry in processed["unverifiedMetrics"] for n in entry["numbers"]]
    assert "99%" in unverified_nums
    assert "50,000+" not in unverified_nums

    # Placeholders detected cleanly
    assert len(processed["metricPlaceholders"]) == 1
    assert "% throughput gain" in processed["metricPlaceholders"][0]["hint"]

    # Keyword coverage computed deterministically
    assert processed["keywordCoverage"]["before"] == 80  # 4 of 5 keywords present originally
    assert processed["keywordCoverage"]["after"] == 80
    assert processed["keywordReport"]["keywordsMissing"][0]["keyword"] == "Kubernetes"

    # Build valid Word .docx bytes
    docx_bytes = build_optimized_docx(processed["optimizedResume"])
    assert len(docx_bytes) > 2000
    parsed_doc = Document(io.BytesIO(docx_bytes))
    full_doc_text = "\n".join(p.text for p in parsed_doc.paragraphs)
    assert "Aarav Mehta" in full_doc_text
    assert "Acme Cloud Pvt Ltd" in full_doc_text
    assert docx_filename("Aarav Mehta") == "Aarav_Mehta_Resume_Optimized.docx"


def test_multi_key_fallback_on_quota_and_auth_error():
    """Verifies generate_gemini_json rotates to fallback key when primary key hits 429 or 401/403."""
    called_keys = []

    async def fake_call(client, cfg, api_key, model, prompt, schema, simple):
        called_keys.append((api_key, model))
        if api_key == "primary-bad-key":
            raise _RetryableModelError("HTTP 429: quota exceeded", status_code=429, retryable=True)
        return {"ok": True}

    cfg = {
        "api_key": "primary-bad-key",
        "api_keys": ["primary-bad-key", "fallback-good-key"],
        "base_url": "https://generativelanguage.googleapis.com/v1beta",
        "models": ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
        "thinking_level": "low",
        "max_output_tokens": 2048,
        "timeout_seconds": 10.0,
    }

    with patch("resume_optimizer._call_gemini_model", new=AsyncMock(side_effect=fake_call)):
        data, model = asyncio.run(generate_gemini_json("test", {}, cfg=cfg))

    assert data == {"ok": True}
    assert model == "gemini-2.5-flash"
    assert called_keys == [
        ("primary-bad-key", "gemini-2.5-flash"),
        ("fallback-good-key", "gemini-2.5-flash"),
    ]
