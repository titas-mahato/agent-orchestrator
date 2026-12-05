import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  WorktreeManager,
  parseUnifiedDiffStats,
  sanitizeGitSegment,
} from '../electron/worktreeManager.js';

describe('WorktreeManager', () => {
  it('sanitizes branch and directory segments safely', () => {
    expect(sanitizeGitSegment('claude/personal@1')).toBe('claude-personal-1');
    expect(sanitizeGitSegment('***')).toBe('---');
  });

  it('parses additions and deletions from unified diffs', () => {
    const diff = [
      '--- a/app.ts',
      '+++ b/app.ts',
      '@@ -1,2 +1,3 @@',
      ' const a = 1;',
      '-const b = 2;',
      '+const b = 3;',
      '+const c = 4;',
    ].join('\n');

    expect(parseUnifiedDiffStats(diff)).toEqual({ additions: 2, deletions: 1 });
  });

  it('creates an isolated worktree, inspects diff, applies patch, and cleans up', async () => {
    const tmpRepo = await fs.mkdtemp(path.join(os.tmpdir(), 'ao-wt-test-'));
    const manager = new WorktreeManager();

    try {
      execFileSync('git', ['init'], { cwd: tmpRepo });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: tmpRepo });
      execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: tmpRepo });

      await fs.writeFile(path.join(tmpRepo, 'hello.txt'), 'line 1\n', 'utf-8');
      execFileSync('git', ['add', 'hello.txt'], { cwd: tmpRepo });
      execFileSync('git', ['-c', 'commit.gpgsign=false', 'commit', '-m', 'init'], { cwd: tmpRepo });

      expect(await manager.isGitRepository(tmpRepo)).toBe(true);

      const wt = await manager.createLaneWorktree(tmpRepo, 'run-1', 'claude-personal');
      expect(wt).not.toBeNull();

      // Modify file inside isolated worktree without touching main repo
      await fs.writeFile(path.join(wt!.worktreePath, 'hello.txt'), 'line 1\nline 2\n', 'utf-8');
      const mainContentBefore = await fs.readFile(path.join(tmpRepo, 'hello.txt'), 'utf-8');
      expect(mainContentBefore).toBe('line 1\n');

      const summary = await manager.getWorktreeDiff('claude-personal', wt!.worktreePath, wt!.branchName);
      expect(summary.files.length).toBe(1);
      expect(summary.files[0].path).toBe('hello.txt');
      expect(summary.files[0].additions).toBe(1);

      const applyRes = await manager.applyLanePatch(wt!.worktreePath, tmpRepo, 'hello.txt');
      expect(applyRes.ok).toBe(true);

      const mainContentAfter = await fs.readFile(path.join(tmpRepo, 'hello.txt'), 'utf-8');
      expect(mainContentAfter.replace(/\r\n/g, '\n')).toBe('line 1\nline 2\n');

      await manager.cleanupRunWorktrees(tmpRepo, [wt!]);
    } finally {
      await fs.rm(tmpRepo, { recursive: true, force: true }).catch(() => {});
    }
  });
});
