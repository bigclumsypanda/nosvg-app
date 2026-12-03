---
name: web-design-guidelines
description: Review UI code for Web Interface Guidelines compliance (accessibility, focus, forms, animation, typography, content handling, performance, interaction states, copy). Use when asked to "review my UI", "check accessibility", "audit design", "review UX", or before handing UI work over for review.
metadata:
  author: vercel
  version: "1.0.0"
  argument-hint: <file-or-pattern>
  source: https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines
  rules-source: https://github.com/vercel-labs/web-interface-guidelines (command.md at 434b7f91364665f2f733b310ec54809bf8f37937, MIT, see LICENSE)
---

# Web Interface Guidelines

Review files for compliance with Web Interface Guidelines.

## How It Works

1. Read the rules in [guidelines.md](guidelines.md) (a pinned local copy, so reviews work offline and the rules cannot change under you)
2. Read the specified files (or the files of the current change: `git status` / `git diff`)
3. Check against all rules in the guidelines
4. Output findings in the terse `file:line` format the guidelines describe

## In Droppy

Droppy is a Tauri desktop app, not a website. Load the `droppy-ui-design` skill for the project overrides (which rules do not apply, and where the project's conventions win, e.g. sentence case instead of Title Case).

Local change from upstream: the upstream skill fetches `command.md` from GitHub before every review; this copy reads the pinned `guidelines.md` instead. To update, replace `guidelines.md` with the newer upstream `command.md` after reading it.
