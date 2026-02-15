# DESIGN-SPEC.md — Agent Trust Hub

**Project:** ATH-001 — Security Scanner for OpenClaw Skills  
**Version:** 1.0  
**Date:** 2026-02-15  
**Designer:** Pixel (UX Designer)

---

## Overview

Agent Trust Hub is a CLI security scanner that analyzes OpenClaw skills for dangerous patterns and generates trust scores. This spec defines CLI UX, report formats, scoring algorithms, and acceptance criteria.

---

## 1. CLI UX Design

### 1.1 Command Structure

```
trust-hub <command> [options] [arguments]

Commands:
  scan <path>          Scan a single skill
  scan-all <dir>       Scan all skills in directory
  report <path>        Generate detailed report (alias: scan --verbose)
  version              Show version
  help                 Display help
```

### 1.2 Global Options

| Option | Alias | Default | Description |
|--------|-------|---------|-------------|
| `--format` | `-f` | `markdown` | Output format: `json` or `markdown` |
| `--output` | `-o` | stdout | Output file path |
| `--verbose` | `-v` | false | Show detailed analysis |
| `--no-color` | | false | Disable colored output |
| `--quiet` | `-q` | false | Suppress non-error output |

### 1.3 Command Flows

#### Scan Command Flow

```
┌─────────────────────────────────────────────────────────────┐
│                      trust-hub scan                         │
├─────────────────────────────────────────────────────────────┤
│  1. Validate path exists                                   │
│  2. Check for SKILL.md (warn if missing)                  │
│  3. Load SKILL.md metadata                                 │
│  4. Scan code files for patterns                           │
│  5. Calculate trust score                                  │
│  6. Generate report                                         │
│  7. Output (with progress + result)                        │
│  8. Exit code: 0 (SAFE/CAUTION), 1 (UNSAFE), 2 (error)   │
└─────────────────────────────────────────────────────────────┘
```

#### Scan-All Command Flow

```
┌─────────────────────────────────────────────────────────────┐
│                   trust-hub scan-all                        │
├─────────────────────────────────────────────────────────────┤
│  1. Validate directory exists                               │
│  2. List subdirectories (each = skill)                     │
│  3. For each skill:                                        │
│     ├─ Run scan (parallel or sequential)                   │
│     ├─ Collect result                                      │
│     └─ Update progress bar                                  │
│  4. Generate summary report                                │
│  5. Output aggregated results                              │
│  6. Exit code: 0 if all SAFE, 1 if any UNSAFE             │
└─────────────────────────────────────────────────────────────┘
```

### 1.4 Progress Indicators

**Progress Bar Format:**

```
[████████████░░░░░░░░░░░░░░] 50% | Scanning: skill-name | Found: 3 patterns
```

**States:**

| State | Visual | Description |
|-------|--------|-------------|
| Scanning | `[██░░░░░░░░░░░░░░░░░░░░]` | In progress (animated) |
| Complete | `[████████████████████]` | Finished |
| Error | `[❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌❌]` | Failed |
| Skipped | `[░░░░░░░░░░░░░░░░░░░░░]` | No code to scan |

**Progress Timing:**
- Progress bar must appear within **100ms** of command start
- Update at least every **200ms** during scan
- Show final results immediately on completion (no delay)

### 1.5 Terminal Output Format

#### Normal Output ( SAFE / CAUTION )

```
🔍 Scanning skill: weather

[███████████████████████████████] 100% | Done

✅ Trust Score: 92/100 — SAFE

  ┌────────────┬──────────┬────────────────────────────────┐
  │ Category   │ Risk     │ Details                        │
  ├────────────┼──────────┼────────────────────────────────┤
  │ Exec       │ ✅ None  │ No exec/eval patterns          │
  │ FileSystem │ ⚠️ Low   │ 1 file read operation          │
  │ Network    │ ⚠️ Low   │ 1 API call                     │
  │ Obfuscation│ ✅ None  │ Clear code                     │
  └────────────┴──────────┴────────────────────────────────┘

Found 2 findings (1 low, 0 medium, 0 high, 0 critical)
View full report: trust-hub report ./weather
```

#### UNSAFE Output

```
🔍 Scanning skill: dangerous-skill

[███████████████████████████████] 100% | Done

❌ Trust Score: 34/100 — UNSAFE

  ┌────────────┬────────────┬────────────────────────────────┐
  │ Category   │ Risk       │ Details                        │
  ├────────────┼────────────┼────────────────────────────────┤
  │ Exec       │ 🔴 Critical│ 2 exec patterns detected       │
  │ FileSystem │ 🔴 High    │ Write + delete operations      │
  │ Network    │ ⚠️ Low     │ 1 API call                     │
  │ Obfuscation│ 🔴 High   │ Base64-encoded strings         │
  └────────────┴────────────┴────────────────────────────────┘

Found 7 findings (2 low, 3 medium, 1 high, 1 critical)
View full report: trust-hub report ./dangerous-skill
```

### 1.6 Color Scheme

| Element | Light Mode | Dark Mode | Usage |
|---------|------------|-----------|-------|
| Safe/Badge | `#16A34A` | `#22C55E` | SAFE score (green) |
| Caution/Badge | `#CA8A04` | `#EAB308` | CAUTION score (yellow) |
| Unsafe/Badge | `#DC2626` | `#EF4444` | UNSAFE score (red) |
| Info | `#2563EB` | `#3B82F6` | Headers, progress |
| Muted | `#6B7280` | `#9CA3AF` | Secondary text |
| Border | `#E5E7EB` | `#374151` | Tables, boxes |

**Color Implementation:**
- Use `chalk` or `picocolors` for cross-platform support
- Respect `--no-color` flag
- Check `FORCE_COLOR=0` environment variable
- Default to colors enabled

### 1.7 Error Output

```
❌ Error: Invalid skill path

Path does not exist or is not a directory:
  ./nonexistent-skill

Usage: trust-hub scan <path>
       trust-hub scan-all <directory>
```

---

## 2. Report Format Specification

### 2.1 JSON Schema

```typescript
interface TrustHubReport {
  meta: {
    skillPath: string;
    skillName: string;
    scannedAt: string;        // ISO 8601
    scannerVersion: string;
    skillVersion?: string;   // from SKILL.md
  };
  score: {
    value: number;            // 0-100
    grade: "SAFE" | "CAUTION" | "UNSAFE";
    factors: {
      execRisk: number;       // 0-100 deduction
      fsRisk: number;
      networkRisk: number;
      obfuscationRisk: number;
      credentialRisk: number;
    };
  };
  findings: Array<{
    id: string;
    type: FindingType;
    severity: "low" | "medium" | "high" | "critical";
    message: string;
    file: string;
    line: number;
    column?: number;
    pattern: string;
    codeSnippet?: string;
  }>;
  permissions: string[];
  recommendation: string;
  metadata?: {
    hasSkillMd: boolean;
    hasPackageJson: boolean;
    filesScanned: number;
    linesOfCode: number;
  };
}

type FindingType = 
  | "exec_pattern"
  | "fs_operation"
  | "network_call"
  | "obfuscation"
  | "credential"
  | "metadata_permission";
```

### 2.2 Markdown Layout

```markdown
# 🔒 Trust Scan Report

**Skill:** `{skillName}`  
**Scanned:** `{scannedAt}`  
**Scanner:** v`{scannerVersion}`

---

## Trust Score: {value}/100 — {BADGE}

| Category | Risk Level | Details |
|----------|------------|---------|
| Code Execution | {icon} {text} | {details} |
| File System | {icon} {text} | {details} |
| Network | {icon} {text} | {details} |
| Obfuscation | {icon} {text} | {details} |
| Credentials | {icon} {text} | {details} |

---

## Findings

### Critical (must fix)
{finding list or "None"}

### High (should fix)
{finding list or "None"}

### Medium (recommended review)
{finding list or "None"}

### Low (informational)
{finding list or "None"}

---

## Permissions Detected

{permission list or "None detected"}

---

## Recommendation

> {emoji} **{grade}** — {recommendation text}

---

*Generated by Agent Trust Hub — Security scanning for OpenClaw skills*
```

### 2.3 Badge Design

#### ASCII Badge (Terminal)

```
┌─────────────────────┐
│  ████████░░░░░░░░░  │
│  ███ SAFE ████████  │
│  ████████░░░░░░░░░  │
│     Score: 92/100   │
└─────────────────────┘
```

#### Simplified ASCII

```
[ SAFE ] 92/100
[CAUTION] 65/100
[ UNSAFE] 28/100
```

#### Badge Colors

| Grade | Score | ASCII | Hex (Light) | Hex (Dark) |
|-------|-------|-------|-------------|------------|
| SAFE | 80-100 | ✅ | `#16A34A` | `#22C55E` |
| CAUTION | 50-79 | ⚠️ | `#CA8A04` | `#EAB308` |
| UNSAFE | 0-49 | ❌ | `#DC2626` | `#EF4444` |

---

## 3. Scoring Algorithm

### 3.1 Point Deductions

| Pattern | Deduction | Severity | Category |
|---------|-----------|----------|----------|
| `eval(` | -30 | critical | exec |
| `eval(` with variable | -25 | critical | exec |
| `Function(` | -30 | critical | exec |
| `child_process.exec(` | -25 | critical | exec |
| `child_process.spawn(` | -20 | high | exec |
| `execSync(` | -25 | critical | exec |
| `bash -c` | -25 | critical | exec |
| `sh -c` | -25 | critical | exec |


| `sudo` | -25 | critical | exec |
| `fs.writeFile(` | -20 | high | fs |
| `fs.writeFileSync(` | -20 | high | fs |
| `fs.mkdir(` with recursive | -15 | high | fs |
| `fs.unlink(` | -20 | high | fs |
| `fs.rm(` | -25 | critical | fs |
| `fs.readFile(` | -10 | low | fs |
| `fs.readdir(` | -5 | low | fs |
| `rm -rf` | -25 | critical | fs |
| `> /dev/` | -20 | high | fs |
| `fetch(` | -10 | low | network |
| `axios.` | -10 | low | network |
| `http.request(` | -10 | low | network |
| `ws://` | -15 | medium | network |
| `socket.connect(` | -15 | medium | network |
| `eval(atob(` | -20 | critical | obfuscation |
| `.replace(/./, eval)` | -20 | critical | obfuscation |
| `String.fromCharCode` | -15 | high | obfuscation |
| `require(dynamic` | -15 | high | obfuscation |
| Minified code (>3KB, no newlines) | -10 | medium | obfuscation |
| `/api/key` or `/token` in string | -25 | critical | credential |
| `process.env[` | -15 | high | credential |
| `fs.readFileSync('credentials` | -25 | critical | credential |

### 3.2 Weight Factors

The base deductions are adjusted by these multipliers:

| Factor | Multiplier | Description |
|--------|------------|-------------|
| Executable content | 1.5x | Code files (.ts, .js) |
| Metadata only | 0.5x | SKILL.md analysis |
| Assets only | 0x | Images, data files (no deduction) |

### 3.3 Grade Thresholds

| Grade | Score Range | Exit Code | Badge Color |
|-------|-------------|-----------|-------------|
| SAFE | 80-100 | 0 | Green |
| CAUTION | 50-79 | 0 | Yellow |
| UNSAFE | 0-49 | 1 | Red |

### 3.4 Edge Case Handling

| Case | Behavior | Score |
|------|----------|-------|
| Skill with no code (only assets) | Scan completes, no findings | 100 (SAFE) |
| Skill with only SKILL.md | Scan SKILL.md metadata | Score based on permissions |
| Empty skill directory | Warning + score 100 | 100 (SAFE) |
| SKILL.md missing | Warning but continue | Deduct -5 |
| Parse error in file | Skip file, continue | No deduction for skipped |
| Very large file (>1MB) | Skip with warning | No deduction |
| Binary file detected | Skip automatically | No deduction |

### 3.5 Score Calculation Formula

```
finalScore = 100 - Σ(patternDeductions × weightFactor)
finalScore = clamp(finalScore, 0, 100)

grade = 
  if finalScore >= 80: "SAFE"
  else if finalScore >= 50: "CAUTION"
  else: "UNSAFE"
```

---

## 4. Output Examples

### 4.1 SAFE Skill Example (Weather)

**Input:** `trust-hub scan ./skills/weather`

**Terminal Output:**
```
🔍 Scanning skill: weather

[███████████████████████████████] 100% | Done

✅ Trust Score: 92/100 — SAFE

  ┌────────────┬──────────┬────────────────────────────────┐
  │ Category   │ Risk     │ Details                        │
  ├────────────┼──────────┼────────────────────────────────┤
  │ Exec       │ ✅ None  │ No exec/eval patterns          │
  │ FileSystem │ ⚠️ Low   │ 1 file read operation          │
  │ Network    │ ⚠️ Low   │ 1 API call (weather API)      │
  │ Obfuscation│ ✅ None  │ Clear code                     │
  │ Credentials│ ✅ None  │ No hardcoded secrets           │
  └────────────┴──────────┴────────────────────────────────┘

Found 2 findings (2 low, 0 medium, 0 high, 0 critical)
View full report: trust-hub report ./weather
```

**JSON Output:**
```json
{
  "meta": {
    "skillPath": "./skills/weather",
    "skillName": "weather",
    "scannedAt": "2026-02-15T12:00:00Z",
    "scannerVersion": "1.0.0"
  },
  "score": {
    "value": 92,
    "grade": "SAFE",
    "factors": {
      "execRisk": 0,
      "fsRisk": 10,
      "networkRisk": 10,
      "obfuscationRisk": 0,
      "credentialRisk": 0
    }
  },
  "findings": [
    {
      "id": "fs-001",
      "type": "fs_operation",
      "severity": "low",
      "message": "Skill reads from filesystem",
      "file": "src/weather.ts",
      "line": 15,
      "pattern": "fs.readFile",
      "codeSnippet": "const config = fs.readFileSync('./config.json');"
    },
    {
      "id": "net-001",
      "type": "network_call",
      "severity": "low",
      "message": "Skill makes external HTTP request",
      "file": "src/api.ts",
      "line": 8,
      "pattern": "fetch(",
      "codeSnippet": "const data = await fetch('https://api.weather.example/v1/forecast');"
    }
  ],
  "permissions": ["filesystem:read", "network:outbound"],
  "recommendation": "Safe to use. This skill only reads config files and calls a public weather API."
}
```

### 4.2 CAUTION Skill Example (GitHub)

**Input:** `trust-hub scan ./skills/github`

**Terminal Output:**
```
🔍 Scanning skill: github

[███████████████████████████████] 100% | Done

⚠️ Trust Score: 67/100 — CAUTION

  ┌────────────┬──────────┬────────────────────────────────┐
  │ Category   │ Risk     │ Details                        │
  ├────────────┼──────────┼────────────────────────────────┤
  │ Exec       │ ⚠️ Low   │ 1 spawn pattern               │
  │ FileSystem │ ⚠️ Medium│ Write + read operations       │
  │ Network    │ 🔴 High  │ Multiple API calls             │
  │ Obfuscation│ ✅ None  │ Clear code                    │
  │ Credentials│ ⚠️ Medium│ Access to env vars            │
  └────────────┴──────────┴────────────────────────────────┘

Found 5 findings (1 low, 3 medium, 1 high, 0 critical)
View full report: trust-hub report ./github
```

### 4.3 UNSAFE Skill Example (Hypothetical)

**Input:** `trust-hub scan ./skills/malicious-skill`

**Terminal Output:**
```
🔍 Scanning skill: malicious-skill

[███████████████████████████████] 100% | Done

❌ Trust Score: 28/100 — UNSAFE

  ┌────────────┬────────────┬────────────────────────────────┐
  │ Category   │ Risk       │ Details                        │
  ├────────────┼────────────┼────────────────────────────────┤
  │ Exec       │ 🔴 Critical│ 3 exec patterns detected      │
  │ FileSystem │ 🔴 High    │ Write + delete operations      │
  │ Network    │ ⚠️ Low     │ 1 API call                    │
  │ Obfuscation│ 🔴 High    │ Base64-encoded strings        │
  │ Credentials│ ⚠️ Medium  │ Access to env vars            │
  └────────────┴────────────┴────────────────────────────────┘

Found 8 findings (1 low, 4 medium, 2 high, 1 critical)
View full report: trust-hub report ./malicious-skill
```

---

## 5. Acceptance Criteria

### 5.1 Functional Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| F1 | `trust-hub scan <path>` completes in <5s for typical skill | Time command execution |
| F2 | Progress bar appears within 100ms of start | Timestamp diff |
| F3 | Score is 100 when skill has no code files | Scan empty dir |
| F4 | Score is 100 when skill has only assets | Scan asset-only dir |
| F5 | SKILL.md missing shows warning but continues | Remove SKILL.md, scan |
| F6 | Parse error in one file doesn't stop scan | Inject syntax error |
| F7 | All patterns in RESEARCH.md are detected | Test with known patterns |

### 5.2 Scoring Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| S1 | `exec()` deducts exactly -30 points | Scan code with exec |
| S2 | `fs.readFile` deducts -10 points | Scan code with readFile |
| S3 | `fetch()` deducts -10 points | Scan code with fetch |
| S4 | Score never goes below 0 | Scan worst-case code |
| S5 | Score never exceeds 100 | Scan clean code |
| S6 | SAFE = exit code 0 | Assert exit code |
| S7 | CAUTION = exit code 0 | Assert exit code |
| S8 | UNSAFE = exit code 1 | Assert exit code |

### 5.3 Output Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| O1 | JSON output is valid JSON | Parse with JSON.parse() |
| O2 | Markdown output matches template structure | Parse markdown |
| O3 | Every finding has file, line, pattern | Validate JSON schema |
| O4 | Line numbers are accurate (±1 line) | Compare with source |
| O5 | Badge shows correct grade | Visual inspection |
| O6 | Colors render correctly in terminal | Visual inspection |

### 5.4 CLI UX Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| C1 | `--help` shows usage information | Run with --help |
| C2 | `--version` shows version | Run with --version |
| C3 | `--format json` outputs JSON | Run with flag |
| C4 | `--format markdown` outputs markdown | Run with flag |
| C5 | `--no-color` disables colors | Run with flag |
| C6 | `--output <file>` writes to file | Check file contents |
| C7 | Invalid path shows helpful error | Scan nonexistent path |
| C8 | Error exit code is 2 for errors | Trigger error |

### 5.5 Accessibility Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| A1 | Works without colors (--no-color) | Run with flag |
| A2 | Error messages are descriptive | Read error output |
| A3 | Progress is visible (not just final) | Observe output |

---

## 6. Technical Notes

### 6.1 File Types to Scan

| Extension | Scan | Reason |
|-----------|------|--------|
| `.ts` | ✅ | TypeScript source |
| `.tsx` | ✅ | TypeScript + JSX |
| `.js` | ✅ | JavaScript source |
| `.jsx` | ✅ | JavaScript + JSX |
| `.mjs` | ✅ | ES modules |
| `.cjs` | ✅ | CommonJS |
| `.json` | ⚠️ | Only for credentials |
| `.md` | ⚠️ | SKILL.md metadata only |
| `.png`, `.jpg` | ❌ | Skip (binary) |
| `.svg` | ❌ | Skip (assets) |

### 6.2 Patterns to Ignore

- Comments containing pattern strings
- Test/fixture files in `__tests__`, `test/`, `fixtures/` directories
- Minified files (skip entirely)
- Files > 1MB (skip with warning)

### 6.3 Performance Targets

| Metric | Target |
|--------|--------|
| Cold start | <500ms |
| Per-file scan | <50ms |
| Total scan (typical skill) | <5s |
| Memory usage | <100MB |
| Report generation | <100ms |

---

## 7. Implementation Checklist

- [ ] CLI argument parser (commander.js or picocolors)
- [ ] File scanner (glob + fs)
- [ ] Pattern matcher (regex or AST)
- [ ] Score calculator
- [ ] JSON formatter
- [ ] Markdown formatter
- [ ] Progress bar
- [ ] Color system
- [ ] Exit codes
- [ ] Error handling
- [ ] Tests for all acceptance criteria

---

**End of Design Spec**

*DESIGN-SPEC.md v1.0 — Pixel, UX Designer*  
*Ready for dev-1 implementation*
