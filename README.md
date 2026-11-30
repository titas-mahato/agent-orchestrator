# Agent Orchestrator 🚀

A modern desktop workflow orchestrator for local CLI AI agents (**Claude Code**, **OpenAI Codex/ChatGPT CLI**, **Gemini CLI**, **Grok**, and **Aider**), featuring isolated multi-account routing, real PTY terminal sessions, concurrent prompt broadcasting, and 5-hour rolling usage window optimization.

Built with **Electron + React 19 + TypeScript + Vite + Tailwind CSS + xterm.js**.

> [!NOTE]
> Read [LIMITATIONS.md](./LIMITATIONS.md) for an honest breakdown of what each guarantee covers (including environment-folder separation, local quota estimates, and platform status).

---

## 💻 Platform Support

| Platform | Status | Notes |
| :--- | :--- | :--- |
| **Windows 10 / 11** | **Tested** | Primary target using ConPTY (`node-pty`), `taskkill /T /F` tree cleanup, and `titleBarOverlay`. |
| **macOS** | Experimental / Untested | Fallback `bash` spawning and `SIGTERM` exist, but UI framing and installers are not verified yet. |
| **Linux** | Experimental / Untested | Fallback `bash` spawning and `SIGTERM` exist, not yet verified in CI or packaged builds. |

---

## ✨ Key Features

1. **Multiplex Terminal Cockpit**:
   - Split-screen grid (1x2 side-by-side or 2x2 multi-agent) and tabbed views.
   - Hardware-accelerated terminal emulation via `@xterm/xterm` with true ANSI color support.
   - Clean Windows process tree cleanup (`taskkill /T /F`) to eliminate zombie background processes.

2. **Sandboxed Multi-Account Profiles**:
   - Run multiple accounts of the same AI (e.g., Personal vs. University/Work) concurrently without credential collisions.
   - Child terminal processes are spawned with isolated configuration directories (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `GEMINI_HOME`).

3. **Omni-Send Broadcast Bar**:
   - Type your prompt once, select which agent lanes receive it, and broadcast simultaneously.

4. **3-Stage Visual Pipeline Runner**:
   - **Stage 1 (Fan-Out)**: Dispatches prompts across multiple lanes concurrently.
   - **Stage 2 (Join Barrier)**: Automatically waits until all agent lanes settle and finish thinking.
   - **Stage 3 (Synthesis)**: Aggregates findings and hands them off to a designated lead agent to synthesize a single consensus report.

5. **5-Hour Quota Radar & Pre-Warmer**:
   - Visual countdown timers tracking rolling 5-hour rate limit windows.
   - One-click dawn pre-warm ping to reset quotas early for morning coding sessions.

---

## 🛠️ Getting Started

### Prerequisites
- Node.js >= 20
- pnpm >= 10

### Installation & Development
```bash
# Clone or navigate to the project directory
cd d:/Zenith/Projects/agent-orchestrator

# Install dependencies
pnpm install

# Start the desktop app in development mode
pnpm dev
```

### Build for Production
```bash
pnpm build
```

### Run Tests & Typechecks
```bash
pnpm exec tsc --noEmit
pnpm exec tsc -p tsconfig.electron.json --noEmit
pnpm test
```

---

## 🏗️ Architecture Overview

```text
├── electron/
│   ├── main.ts             # Electron main process & IPC coordinator
│   ├── preload.ts          # contextBridge safe IPC interface
│   ├── ptyManager.ts       # ConPTY process management & taskkill tree killer
│   ├── profileRouter.ts    # Multi-account isolated environment sandboxing
│   ├── quotaManager.ts     # 5-hour rolling rate-limit window tracker
│   └── pipelineEngine.ts   # 3-Stage Fan-Out -> Join -> Synthesize runner
├── src/
│   ├── components/
│   │   ├── TerminalView.tsx     # xterm.js terminal instance wrapper
│   │   ├── TerminalCockpit.tsx  # Multi-terminal split-grid viewport
│   │   ├── BroadcastBar.tsx     # Omni-send prompt broadcaster
│   │   ├── PipelineRunner.tsx   # 3-stage visual pipeline runner
│   │   ├── QuotaRadar.tsx       # 5-hour countdown cards & pre-warmer
│   │   ├── ProfilesModal.tsx    # Multi-account credential manager
│   │   └── RunHistory.tsx       # Telemetry audit log
│   ├── types/index.ts           # Core TypeScript data contracts
│   ├── App.tsx                  # Top header, tab switcher, state container
│   ├── main.tsx                 # React DOM mount entry point
│   └── index.css                # Tailwind CSS & custom scrollbars
```

---

## 📜 License & Contributing

- Licensed under the [MIT License](./LICENSE).
- See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup and PR guidelines.
- See [CHANGELOG.md](./CHANGELOG.md) for release notes and [LIMITATIONS.md](./LIMITATIONS.md) for explicit scope and guarantees.
