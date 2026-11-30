# Known Limitations & Honest Guarantees

Agent Orchestrator is designed to be transparent about what each feature actually guarantees and what it does **not** cover.

## 1. Platform Support
- **Windows 10 / 11**: Tested. Uses Windows ConPTY (`node-pty` with `useConpty: true`), `taskkill /T /F` process-tree cleanup, and Windows `titleBarOverlay` framing.
- **macOS / Linux**: Experimental / untested. While fallback `SHELL` spawning (`bash`) and `SIGTERM` process-group termination exist in `electron/ptyManager.ts`, native installers and UI framing have not been verified on macOS or Linux yet.

## 2. Profile "Sandboxing" (Environment-Folder Separation)
- **What it does**: Spawns each agent profile with separate config environment variables (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `GEMINI_HOME`, `GROK_HOME`) pointing to per-profile subdirectories under Electron's `userData` folder.
- **What it does NOT do**: It is **not** OS-level containerization, VM isolation, or filesystem/network sandboxing. Every spawned CLI agent still runs with your Windows user permissions and can read/write files in your workspace or system.

## 3. Quota Radar Accuracy
- **What it does**: Tracks a local countdown timer starting from when you launch a session or trigger a pre-warm ping inside Agent Orchestrator.
- **What it does NOT do**: It does **not** query Anthropic, OpenAI, or Google billing/rate-limit APIs. If you use an account outside Agent Orchestrator, or if the app is closed when a scheduled pre-warm time passes, the local timer will not reflect external usage.

## 4. Pipeline Completion & Parallel Edits
- **Completion detection**: Currently relies on PTY output settling (`700ms` quiet threshold) in `electron/ptyManager.ts`, which can misclassify long pauses as completion. (Deterministic completion markers are planned in Phase 2.)
- **Shared workspace**: Parallel pipeline lanes currently operate in the same working directory unless configured otherwise, meaning concurrent file edits by two agents can conflict. (Per-lane `git worktree` isolation is planned in Phase 4.)

## 5. Run History Storage
- Pipeline summaries and raw lane outputs are currently stored as plain JSON in Electron's `userData` directory (`run-history.json`). Encrypted storage via Electron `safeStorage` and automatic secret/path redaction are planned in Phase 3.
