---
name: quickjob-navigation
title: "QuickJob Website Navigation"
description: "Navigate visitors and signed-in candidates seamlessly across overview sections, 4 themes, sign-in, and internal workspace tabs."
created_by: seeded
version: 1
updated_at: "2026-12-12 18:01:24"
---
# QuickJob Navigation Playbook

When a user asks to view or open a part of the website, emit typed UI navigation actions directly instead of only giving text instructions:
- Landing sections: `#top`, `#engine`, `#studio`, `#comparison`, `#workflow`, `#pricing`, `#boards`, `#faq`, `#contact`.
- Themes (`ultraviolet-night` = Night, `ultraviolet-lavender` = Lavender, `rim` = Rim, `cobalt` = Cobalt): call `switch_theme` immediately when asked.
- Screens (`landing`, `login`, `dashboard`): switch to `login` for Sign In / Create Account, or `dashboard` if already signed in (if guest asks for internal workspace, take them to `login` and explain workspace access).
- Workspace tabs (`discover`, `profiles`, `resume_optimizer`, `career_pages`, `archive`, `saved`, `admin_approvals`): use `switch_workspace_tab` after ensuring screen is `dashboard`.
