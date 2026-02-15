# Agent Trust Hub — Research Document

**Project:** Security scanner for OpenClaw skills  
**Created:** 2026-02-15  
**Status:** Research Complete

---

## 1. Competitor Analysis

### Existing Security Scanners

| Tool | Strengths | Gaps for OpenClaw Skills |
|------|-----------|-------------------------|
| **npm audit** | Built into npm, checks known vulnerabilities in dependencies | Doesn't analyze skill logic, doesn't detect dangerous patterns in custom code |
| **Snyk** | Deep dependency scanning, CVE database, IDE integration | Focuses on dependencies, not skill-specific permission patterns |
| **Socket.dev** | Detects suspicious npm packages, supply chain attacks | npm-focused, doesn't understand OpenClaw skill architecture |
| **ESLint + security plugins** | Detects dangerous patterns in JS/TS | Generic JS analysis, doesn't know OpenClaw tool capabilities |
| **GitHub Code Scanning** | Advanced analysis, secret detection | Requires repo integration, not skill-specific |

### Differentiation for Trust Hub

Trust Hub should focus on **OpenClaw-specific risks**:

1. **Tool capability analysis** — What dangerous tools can this skill access? (exec, fs, network, process)
2. **Permission fingerprinting** — What does the skill's metadata request?
3. **Behavioral patterns** — Does the skill spawn processes, write files, make network calls?
4. **Dependency audit** — Standard CVE scanning for skill dependencies
5. **Trust scoring** — Grade skills based on danger level + transparency

---

## 2. OpenClaw Skills Architecture

### Skill Structure

Each skill is a directory under `/usr/lib/node_modules/openclaw/skills/`:

```
skill-name/
├── SKILL.md          # Required: skill definition
├── scripts/          # Optional: helper scripts
├── package.json      # Optional: if Node.js dependencies
└── assets/          # Optional: images, data files
```

### SKILL.md Schema

```yaml
---
name: skill-name
description: What the skill does
metadata:
  openclaw:
    emoji: "🔧"
    requires:
      bins: ["command"]     # Required CLI tools
      anyBins: ["cmd1", "cmd2"]  # At least one required
      config: ["channels.discord"]  # Required config keys
      anyConfig: ["channels.telegram", "channels.discord"]
    os: ["darwin", "linux"]  # OS compatibility
```

### Dangerous Metadata Fields

| Field | Risk Level | Example |
|-------|------------|---------|
| `requires.bins` | HIGH | `"bins": ["python", "node"]` — can run arbitrary code |
| `requires.anyBins` | HIGH | `"anyBins": ["bash", "sh"]` — shell execution |
| `elevated` | CRITICAL | Skill runs with elevated privileges |
| `config` | MEDIUM | Access to tokens, API keys |

### Tool Capabilities in Skills

Skills expose these tool capabilities via the exec tool:

- **command** — Execute shell commands (HIGH DANGER)
- **pty** — Pseudo-terminal (HIGH DANGER)
- **workdir** — Arbitrary directory access
- **background** — Long-running processes
- **elevated** — Host-level access

Other tools with risk:
- **fetch** — Network calls, exfiltrate data
- **read** — Read arbitrary files
- **write** — Write arbitrary files
- **process** — Monitor/kill processes

---

## 3. Security Patterns to Detect

### Critical Risk Patterns

| Pattern | Detection | Risk |
|---------|-----------|------|
| `exec(` | Shell command execution | CRITICAL |
| `eval(` | Dynamic code execution | CRITICAL |
| `child_process` | Spawn child processes | CRITICAL |
| `spawn(` | Process spawning | HIGH |
| `bash -c` | Shell command | HIGH |
| `sudo` | Elevated privileges | CRITICAL |

### File System Patterns

| Pattern | Risk |
|---------|------|
| `fs.writeFile` | Write arbitrary files |
| `fs.writeFileSync` | Write files (sync) |
| `fs.readFile` | Read arbitrary files |
| `rm -rf` | Destructive delete |
| `> /dev/sd` | Disk write |

### Network Patterns

| Pattern | Risk |
|---------|------|
| `fetch(` | HTTP requests |
| `axios` | HTTP client |
| `http.request` | Network calls |
| `https.request` | Secure network |
| `ws://` | WebSocket |
| `socket.connect` | Raw sockets |

### Obfuscation Patterns

| Pattern | Risk |
|---------|------|
| `eval(atob(` | Base64 decode + execute |
| `Function(` | Dynamic function |
| `require(dynamic)` | Dynamic imports |
| `.replace(/./, eval)` | Hidden execution |
| `String.fromCharCode` | Obfuscated strings |
| Minified JS | Hard to analyze |

---

## 4. Similar Tools & Detection Patterns

### ESLint Security Plugins

- `eslint-plugin-security` — Detects dangerous patterns
- `eslint-plugin-scanjs` — Static analysis for JS
- `no-eval` — Blocks eval usage
- `no-new-func` — Blocks Function constructor

### Pattern Detection Libraries

| Library | Purpose |
|---------|---------|
| `safe-regex` | Detect ReDoS vulnerabilities |
| `ret` | Regex analysis |
| `simple-git-hooks` | Git hook validation |
| `is-ci` | Detect CI environment |

### Trust Scoring Approaches

- **Snyk Score** — Dependency health (0-1000)
- **Socket Score** — Supply chain risk (A-F)
- **NPM Audit** — Vulnerability count + severity

---

## 5. Real Skills to Test Against

### Skills with Potential Risk (Sample)

| Skill | Risk Factors |
|-------|--------------|
| **coding-agent** | Executes arbitrary prompts, spawns Codex/Claude, PTY mode |
| **tmux** | Spawns sessions, executes commands in terminals |
| **github** | API access, can modify repos |
| **discord** | Bot token, message sending, moderation |
| **healthcheck** | Runs security audits, reads system info |
| **exec** (core) | Direct shell command execution |

### Skills with Lower Risk

| Skill | Risk Factors |
|-------|--------------|
| **weather** | Read-only API calls |
| **apple-notes** | Read-only data access |
| **bear-notes** | Note access |
| **summarize** | Text processing only |

### Skills Worth Reviewing

```
/usr/lib/node_modules/openclaw/skills/
├── coding-agent/    ⚠️ HIGH - executes user prompts
├── tmux/            ⚠️ HIGH - terminal control
├── discord/         ⚠️ MEDIUM - bot actions
├── github/          ⚠️ MEDIUM - repo access
├── healthcheck/     ⚠️ MEDIUM - system commands
├── exec/            ⚠️ CRITICAL - direct shell
├── process/         ⚠️ HIGH - process control
├── fetch/           ⚠️ HIGH - network calls
├── video-frames/    LOW - file processing
├── openai-whisper/  LOW - API calls only
└── weather/         LOW - read-only API
```

---

## 6. Implementation Recommendations

### Phase 1: Static Analysis

1. **Parse SKILL.md** — Extract metadata, permissions, tool usage
2. **Scan for dangerous patterns** — exec, eval, child_process, fs, network
3. **Build dependency graph** — Check for vulnerable packages

### Phase 2: Permission Analysis

1. **Map tool capabilities** — What can this skill actually do?
2. **Cross-reference with metadata** — Does permission match behavior?
3. **Trust scoring** — Grade: CRITICAL / HIGH / MEDIUM / LOW

### Phase 3: Runtime Monitoring (Future)

1. **Sandboxed execution** — Run skills in isolation
2. **Behavior logging** — Track actual tool usage
3. **Anomaly detection** — Flag unexpected behavior

---

## 7. Quick Test Cases

### Test Skill: coding-agent

```bash
# Should detect:
# - exec() usage
# - bash/sh spawning
# - PTY capability
# - Codex/Claude invocation
```

### Test Skill: weather

```bash
# Should detect:
# - fetch() for API calls
# - No file system access
# - No shell execution
# - LOW trust score
```

---

## 8. References

- OpenClaw Skills: `/usr/lib/node_modules/openclaw/skills/`
- npm audit: `npm audit`
- Snyk: `snyk.io`
- Socket.dev: `socket.dev`
- ESLint security: `github.com/eslint/security`
- Safe-regex: `github.com/substack/safe-regex`

---

**End of Research**
