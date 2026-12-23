<h1 align="center">Agent Orchestrator</h1>

<p align="center">
  <b>Multi-Agent Desktop Cockpit for Local CLI AI Tools</b><br/>
  Run several agents on the same task, compare the results, and merge the best one.
</p>

<p align="center">

[![CI](https://github.com/titas-mahato/agent-orchestrator/actions/workflows/ci.yml/badge.svg)](https://github.com/titas-mahato/agent-orchestrator/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11%20Tested-0078d4.svg)
![Electron](https://img.shields.io/badge/Electron-34-47848f.svg?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb.svg?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6.svg?logo=typescript&logoColor=white)
![Vitest](https://img.shields.io/badge/Tests-20%20Passing-10b981.svg?logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.svg)

</p>

> A local-first Electron desktop application for running **Claude Code**, **OpenAI Codex CLI**, **Gemini CLI**, **Grok**, and native shells concurrently in real PTY terminals — with isolated **git worktrees per lane**, marker-based pipeline verification, **side-by-side diff merging**, encrypted run history, and honest boundaries around what every feature guarantees.

<p align="center">
  <a href="./LIMITATIONS.md"><b>Limitations &amp; Guarantees</b></a> ·
  <a href="./CONTRIBUTING.md"><b>Contributing</b></a> ·
  <a href="./CHANGELOG.md"><b>Changelog</b></a> ·
  <a href="https://github.com/titas-mahato/agent-orchestrator/releases"><b>Releases</b></a>
</p>

---

## Table of Contents

1. [Why Agent Orchestrator](#1-why-agent-orchestrator)
2. [Feature Overview](#2-feature-overview)
3. [Platform Support](#3-platform-support)
4. [Honest Guarantees & Security Model](#4-honest-guarantees--security-model)
5. [Getting Started](#5-getting-started)
6. [Verification & Test Suite](#6-verification--test-suite)
7. [Packaging & Tagged Releases](#7-packaging--tagged-releases)
8. [Project Structure](#8-project-structure)
9. [License & Contributing](#9-license--contributing)

---

## 1. Why Agent Orchestrator

Running multiple local AI coding CLIs in separate terminal windows breaks down quickly: accounts overwrite each other's config folders, parallel edits collide in the same git checkout, pipelines guess completion from "terminal silence," and outputs disappear when a shell closes.

Agent Orchestrator solves those practical workflow problems locally — with no cloud backend:

- **Per-Lane Git Worktrees:** Each pipeline lane can spawn inside its own `git worktree` and temporary branch (`orch/<runId>/<profileId>`), so concurrent agents never overwrite each other's files.
- **Side-by-Side Diff Merge:** After a run, inspect modified and newly added files across lanes inside `DiffCompareModal` and apply a single file or full lane patch back into your workspace.
- **Deterministic Completion Markers:** Fan-out prompts append a run-scoped completion token (`[[AGENT_DONE:<runId>]]`), and `detectCompletionMarker()` ignores initial PTY prompt echoes so pipelines do not terminate prematurely on silence.
- **Per-Lane States, Timeouts & Recovery:** Every lane tracks `waiting`, `working`, `done`, `failed`, or `exited_early`, with configurable timeouts, cancellation, and partial-failure policies (`stop`, `continue_available`, `retry_failed`).
- **Safer Synthesizer Handoff:** Worker lane outputs are capped at `4,000` characters per lane and wrapped in `[UNTRUSTED_REFERENCE_DATA]` delimiters before being passed to the synthesizer agent.
- **Encrypted & Redacted Run History:** Stored pipeline journals are encrypted at rest via Electron's `safeStorage` (when available) and scrubbed of API keys and OS user-home paths on export.

---

## Screenshots

| Desktop Cockpit | Static Showcase Page |
| :---: | :---: |
| ![Agent Orchestrator Desktop Cockpit](./assets/cockpit.png) | ![Agent Orchestrator Landing Page](./assets/landing-page.png) |
| Monochrome multi-lane terminal cockpit with split view and omni-send broadcast bar | Zero-build static landing page with side-by-side diff merge preview and assurance matrix |

---

## 2. Feature Overview

### Multiplex Terminal Cockpit
| Feature | Description |
| :--- | :--- |
| Real PTY sessions | Powered by `node-pty` (ConPTY on Windows) and `@xterm/xterm` with `5,000`-line scrollback |
| Flexible layouts | Single focus tab (`Alt+1..4`), resizable side-by-side split (`25%–75%`), `2x2` grid, and single-lane maximizer |
| Font zoom | `10px–20px` terminal font zoom without restarting PTYs |
| Draggable tabs & restore | Drag tabs to reorder lanes; open lane profile IDs, workspace, layout, and font size restore across restarts |
| Attention alerts & status | Live `IDLE`, `WORKING`, `WAITING INPUT`, and `EXITED` badges with desktop alerts on CLI permission prompts (`[y/N]`, `Allow?`, etc.) |
| Scrollback search & export | Inline search across the xterm buffer and redacted `.log` transcript export |
| Omni-Send broadcast bar | Send one prompt to selected lanes with preset chips, `↑/↓` history, custom presets, smart macros (`{{workspace}}`, `{{clipboard}}`, `{{date}}`, `{{agents}}`), and broadcast-all confirmation |

### Parallel Pipelines & Diff Comparison
| Feature | Description |
| :--- | :--- |
| Flexible multi-stage builder | Add, remove, rename, and reorder 2, 3, 4+ stages (`fan_out`, `join_barrier`, `synthesize`) |
| Named stage variables | Pass outputs between stages using `{{outputVar}}`, `{{last_fanout}}`, and `{{last_synthesis}}` |
| Shareable blueprints | Built-in blueprints (`Security Audit`, `Test Suite`, `Performance`, `Architecture`) plus save, export, and import as JSON |
| Isolated worktrees | Optional per-lane `git worktree` creation with automatic branch naming and cleanup |
| Comparative inspector | Switch between `Synthesized Consensus` and each raw agent lane output with character counts and copy buttons |
| Run telemetry | Total runs, average duration, fastest finishing lane, failure rate, and read-only `interrupted` run inspection |

### Multi-Account Profiles & Quota Radar
| Feature | Description |
| :--- | :--- |
| Environment-folder separation | Per-profile `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `GEMINI_HOME`, or `GROK_HOME` subdirectories |
| Token-shaped input rejection | Rejects API keys, GitHub PATs, Bearer headers, and `*_API_KEY=` assignments on profile save |
| 5-hour quota estimator | Local rolling countdown based on recorded session launches and pre-warm pings inside the app |
| Missed-run catch-up | Detects scheduled dawn pre-warm times that passed while the app was closed and offers a one-click catch-up ping |
| Reset alerts & timeline | Native desktop notification when an estimated window expires and a 7-day per-profile activity bar chart |
| Global command palette | `Ctrl+K` quick launcher for tabs, profiles, workspace selection, and session cleanup |

---

## 3. Platform Support

| Platform | Status | Notes |
| :--- | :--- | :--- |
| **Windows 10 / 11** | **Tested** | Primary target using ConPTY (`useConpty: true`), `taskkill /T /F` process-tree cleanup, and `titleBarOverlay` framing. CI runs on `windows-latest`. |
| **macOS** | Experimental / Untested | Fallback `bash` spawning and `SIGTERM` exist in `electron/ptyManager.ts`, but UI framing and installers have not been verified yet. |
| **Linux** | Experimental / Untested | Fallback `bash` spawning and `SIGTERM` exist, not yet verified in CI or packaged builds. |

---

## 4. Honest Guarantees & Security Model

Agent Orchestrator explicitly documents what each control covers and what it does **not** cover. See [LIMITATIONS.md](./LIMITATIONS.md) for the full list.

| Area | What Is Implemented | What Is Not Guaranteed |
| :--- | :--- | :--- |
| **Renderer Hardening** | `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, Content Security Policy, blocked `will-navigate`, denied popups, strict IPC payload validation | Does not restrict what a spawned local CLI agent does outside the Electron window |
| **Profile Separation** | Separate config folders (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `GEMINI_HOME`, `GROK_HOME`) + rejection of token-shaped profile strings | Not OS containerization or VM isolation; agents run under your Windows user permissions |
| **Git Worktrees** | Dedicated branch and directory per lane during pipeline runs, with side-by-side patch apply | Requires a git repo; does not block commands targeting paths outside the worktree |
| **Run History** | Encrypted at rest via Electron `safeStorage` when available; tokens and home paths redacted on export | Falls back to unencrypted JSON envelope if OS `safeStorage` is unavailable |
| **Quota Radar** | Local countdown timer + missed-run detection + 7-day activity timeline | Local estimate only — does not query Anthropic, OpenAI, or Google billing APIs |

---

## 5. Getting Started

### Prerequisites
- **Node.js** `>= 20` (CI uses Node 22)
- **pnpm** `>= 10` (`12.8.1` used in CI)
- **Git** (required for per-lane worktree isolation and diff merging)
- One or more local CLI agents installed on your `PATH` (e.g. `claude`, `codex`, `gemini`)

### Install & Run Locally
```powershell
git clone https://github.com/titas-mahato/agent-orchestrator.git
cd agent-orchestrator
pnpm install
pnpm dev
```

### Common Scripts
| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start Electron + Vite development environment |
| `pnpm run typecheck` | Type-check both renderer (`tsconfig.json`) and Electron main (`tsconfig.electron.json`) |
| `pnpm test` | Run Vitest unit & integration test suite (`vitest run`) |
| `pnpm build` | Build production renderer (`dist/`) and Electron bundles (`dist-electron/`) |

---

## 6. Verification & Test Suite

GitHub Actions ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) runs `typecheck`, `pnpm test`, and `vite build` on every push and pull request to `main` using `windows-latest`.

| Test File | Coverage |
| :--- | :--- |
| `tests/ptyManager.test.ts` | Unknown session handling, `100 KB` output buffer capping |
| `tests/pipelineEngine.test.ts` | Completion marker echo filtering, `startOffset`, untrusted handoff capping, named stage variable interpolation |
| `tests/worktreeManager.test.ts` | Branch/path sanitization, unified diff stat parsing, end-to-end worktree creation, diff inspection, patch apply, and cleanup |
| `tests/quotaManager.test.ts` | Missed scheduled pre-warm detection across closed-app gaps |
| `tests/redactor.test.ts` | API key, GitHub PAT, Bearer token, and Windows/macOS/Linux home-path redaction |
| `tests/security.test.ts` | Token-shaped profile input rejection, IPC payload validation, and navigation URL blocking |
| `tests/attention.test.ts` | CLI permission/confirmation prompt detection |

---

## 7. Packaging & Tagged Releases

Windows NSIS installer packaging is configured in [electron-builder.yml](./electron-builder.yml) and automated in [`.github/workflows/release.yml`](./.github/workflows/release.yml).

To build and publish a downloadable `.exe` installer on GitHub Releases:
```powershell
git tag v1.1.0
git push origin v1.1.0
```

---

## 8. Project Structure

```text
agent-orchestrator/
├── electron/
│   ├── main.ts                 # Electron lifecycle, CSP, navigation guard, IPC handlers
│   ├── preload.ts              # contextBridge API exposed to the renderer
│   ├── ipcValidator.ts         # Runtime IPC payload & navigation URL validation
│   ├── ptyManager.ts           # node-pty / ConPTY manager & process-tree cleanup
│   ├── profileRouter.ts        # Environment-folder separation & token-shape validation
│   ├── pipelineEngine.ts       # Marker-based multi-stage runner & safeStorage journal
│   ├── worktreeManager.ts      # Per-lane git worktree creation, diffs, patch apply, cleanup
│   └── quotaManager.ts         # Local quota estimator, missed-run catch-up, usage timeline
├── src/
│   ├── components/
│   │   ├── TerminalCockpit.tsx # Draggable tabs, resizable split, zoom, themes, session restore
│   │   ├── TerminalView.tsx    # xterm.js wrapper, 5000-line scrollback search, attention alerts
│   │   ├── BroadcastBar.tsx    # Omni-send presets, smart macros, broadcast-all confirmation
│   │   ├── PipelineRunner.tsx  # Dynamic multi-stage editor, JSON blueprints, lane states
│   │   ├── DiffCompareModal.tsx# Side-by-side worktree diff viewer & merge controls
│   │   ├── QuotaRadar.tsx      # Local countdowns, missed-run banner, 7-day activity timeline
│   │   ├── RunHistory.tsx      # Telemetry summary, interrupted filter, redacted Markdown export
│   │   ├── ProfilesModal.tsx   # Profile manager with honest env-separation labels
│   │   └── CommandPalette.tsx  # Ctrl+K quick launcher
│   ├── utils/
│   │   ├── redactor.ts         # Secret/token & user-home path scrubber
│   │   └── attention.ts        # CLI confirmation prompt detector
│   ├── types/index.ts          # Shared TypeScript contracts
│   └── App.tsx                 # Shell, tab router, session restore, modals
├── landing/                    # Standalone zero-build static landing page
├── tests/                      # Vitest unit & integration suite (20 tests)
├── .github/workflows/          # CI, tagged Windows release, and Pages deploy workflows
├── electron-builder.yml        # Windows NSIS installer config
├── LIMITATIONS.md              # Explicit guarantees and non-guarantees
├── CONTRIBUTING.md             # Contributor setup and PR guidelines
└── CHANGELOG.md                # Release history
```

---

## 9. License & Contributing

- Licensed under the [MIT License](./LICENSE).
- See [CONTRIBUTING.md](./CONTRIBUTING.md) for local setup and PR checks.
- See [LIMITATIONS.md](./LIMITATIONS.md) for honest scope and guarantees, and [CHANGELOG.md](./CHANGELOG.md) for version history.
