# Changelog

All notable changes to **Agent Orchestrator** are documented in this file.

## [1.0.0] - 2026-12-08

### Added
- **Multiplex Terminal Cockpit**: Split-screen (`1x2`, `2x2`) and tabbed PTY terminal lanes powered by `node-pty` and `@xterm/xterm`, with `Alt+1..4` focus hotkeys, font zoom (`10px–20px`), 4 color themes (`Cyberpunk`, `Tokyo Night`, `Matrix`, `Monokai`), and single-lane maximizer.
- **Multi-Account Environment Separation**: Isolated configuration directories (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `GEMINI_HOME`, `GROK_HOME`) per profile.
- **Omni-Send Broadcast Bar**: Concurrent prompt dispatch with preset chips, `↑/↓` history, custom `localStorage` presets, and smart macro variables (`{{workspace}}`, `{{clipboard}}`, `{{date}}`, `{{agents}}`).
- **3-Stage Parallel Pipeline Runner**: Fan-Out → Join Barrier → Synthesize workflow with blueprints, Markdown export, and a Multi-Lane Comparative Inspector.
- **5-Hour Quota Radar & Pre-Warmer**: Rolling countdown estimator and scheduled dawn pre-warm pings.
- **Global Command Palette**: `Ctrl+K` quick launcher for tabs, profiles, workspace selection, and session management.
- **Static Showcase Site**: Zero-build landing page in `landing/` with interactive preview and GitHub Pages workflow.
