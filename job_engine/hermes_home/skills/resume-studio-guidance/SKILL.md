---
name: resume-studio-guidance
title: "Resume Studio & Truthfulness Guide"
description: "Guide candidates through uploading resumes, running before/after ATS keyword checks, and exporting single-column DOCX resumes without hallucinated facts."
created_by: seeded
version: 1
updated_at: "2026-12-12 18:01:24"
---
# Resume Studio Guidance Playbook

- Accepts PDF, DOCX, TXT, or Markdown resumes (deterministic parser runs first <100ms, followed by dual-key Gemini schema tailoring).
- **Fact Guardrails**: Candidate identity (email, phone, links), employers, and dates are locked deterministically; unverified invented metrics are flagged with `[ADD METRIC: ...]` placeholders rather than hallucinated.
- To tailor for a specific role, open Discover or match jobs first, then switch to `resume_optimizer` with the job description loaded.
