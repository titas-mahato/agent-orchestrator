# Contributing to Agent Orchestrator

Thanks for your interest in contributing!

## Prerequisites
- **Node.js** `>= 20`
- **pnpm** `>= 10`
- **OS**: Windows 10/11 (primary tested environment; macOS and Linux are currently experimental)

## Local Setup

```bash
git clone https://github.com/titas-mahato/agent-orchestrator.git
cd agent-orchestrator
pnpm install
pnpm dev
```

## Checks Before Opening a PR

Run type-checking, tests, and production build in single-run mode:

```bash
pnpm exec tsc --noEmit
pnpm exec tsc -p tsconfig.electron.json --noEmit
pnpm test
pnpm build
```

## Guidelines
- Keep Electron main-process changes (`electron/`) strictly typed and separate from renderer UI (`src/`).
- Do not commit API keys, tokens, or local user paths in configs, tests, or example logs.
- Update [CHANGELOG.md](./CHANGELOG.md) and [LIMITATIONS.md](./LIMITATIONS.md) if a PR changes user-facing guarantees or platform behavior.
