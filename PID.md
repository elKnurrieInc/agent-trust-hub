# PID — Agent Trust Hub

**Project ID:** ATH-001  
**Created:** 2026-02-15  
**Status:** APPROVED

---

## Problem Statement

OpenClaw skills can execute arbitrary code on user machines. There's no trust framework to evaluate skill safety before installation. Users are flying blind.

## Proposed Solution

Build **Agent Trust Hub** — a security scanner and trust rating system for OpenClaw skills:
- Static analysis of skill code
- Permission detection (fs access, network, exec)
- Security scoring (0-100)
- Clear trust badges (SAFE / CAUTION / UNSAFE)

## Success Metrics

| Metric | Target |
|--------|--------|
| Skills scanned | 50+ from ClawHub |
| Scan accuracy | 95%+ (no false positives) |
| Scan speed | <5 seconds per skill |
| Trust score adoption | Displayed on ClawHub listings |

## Tech Stack

- **Runtime:** Node.js / TypeScript
- **Analysis:** AST parsing (esbuild/swc)
- **UI:** CLI tool + optional web dashboard
- **Data:** JSON reports, markdown summaries

## Key Features

1. **Static Analysis Engine**
   - Parse skill code for dangerous patterns
   - Detect: exec, eval, fs operations, network calls
   - Flag hardcoded credentials, obfuscated code

2. **Trust Score Algorithm**
   - SAFE (80-100): No dangerous patterns, clear permissions
   - CAUTION (50-79): Limited risky operations, needs review
   - UNSAFE (0-49): Dangerous patterns, exec without sandbox

3. **Report Generation**
   - JSON for programmatic use
   - Markdown for human review
   - Badge image for display

4. **CLI Tool**
   - `trust-hub scan <skill-path>`
   - `trust-hub scan-all ~/.openclaw/skills/`
   - `trust-hub report <skill-path> --format json`

## MVP Scope (Week 1)

- [ ] Core scanner: detect exec, fs, network patterns
- [ ] Trust score calculation
- [ ] JSON + markdown reports
- [ ] CLI tool with `scan` command
- [ ] Test against 5 known skills

## Out of Scope (v1)

- Dynamic/runtime analysis
- Signature-based malware detection
- Centralized trust database
- Skill submission/verification workflow

## Resources Needed

| Resource | Assigned |
|----------|----------|
| Developer | dev-1 (GLM-5) |
| QA | dev-2 |
| UX | pixel (CLI UX) |

## Timeline

| Phase | Duration | Owner |
|-------|----------|-------|
| Discovery | 1 day | scout + ink |
| Design | 1 day | pixel |
| Build | 2 days | dev-1 |
| QA | 1 day | dev-2 |
| **Total** | **5 days** | — |

## Risks

| Risk | Mitigation |
|------|------------|
| False positives hurt skill authors | Conservative scoring, clear explanations |
| AST parsing edge cases | Test against real skills, handle errors gracefully |
| Obfuscated code detection hard | Start with patterns, add heuristics later |

---

_PID v1.0 — Max, Head of Staff_  
_Approved: 2026-02-15_
