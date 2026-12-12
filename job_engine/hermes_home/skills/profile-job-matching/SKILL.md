---
name: profile-job-matching
title: "Profile-Based Direct ATS Job Search"
description: "Search QuickJob's 859+ direct ATS feeds and instant cache using a candidate's saved resume profile, target roles, skills, and learned preferences."
created_by: seeded
version: 1
updated_at: "2026-12-12 18:01:24"
---
# Profile-Based Job Matching Playbook

1. Inspect the user's active profile (`target_roles`, `top_skills`, `primary_domain`, `location`, `total_experience_years`) plus any saved user memory preferences (work mode, city, role exclusions).
2. If no signed-in saved profile exists yet, accept inline skills/roles from chat or invite the user to upload a resume in the Profiles tab.
3. Call the live QuickJob search tool combining top skills + role keywords and honor explicit location/work_mode filters.
4. Present concise matches with company, title, ATS match percentage, missing skills, and offer to open Resume Studio (`tailor_job`) or sync the Discover feed.
