import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import fs from 'node:fs/promises';
import type { LaneDiffSummary, WorktreeFileDiff } from '../src/types/index.js';

const execFileAsync = promisify(execFile);

export function sanitizeGitSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'lane';
}

export function parseUnifiedDiffStats(diffText: string): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith('+++') || line.startsWith('---')) continue;
    if (line.startsWith('+')) additions++;
    else if (line.startsWith('-')) deletions++;
  }
  return { additions, deletions };
}

export class WorktreeManager {
  private async runGit(cwd: string, args: string[]): Promise<string> {
    const { stdout } = await execFileAsync('git', args, {
      cwd,
      maxBuffer: 10 * 1024 * 1024,
    });
    return stdout;
  }

  public async isGitRepository(workspacePath: string): Promise<boolean> {
    try {
      const out = await this.runGit(workspacePath, ['rev-parse', '--is-inside-work-tree']);
      return out.trim() === 'true';
    } catch {
      return false;
    }
  }

  public async createLaneWorktree(
    workspacePath: string,
    runId: string,
    profileId: string
  ): Promise<{ worktreePath: string; branchName: string } | null> {
    if (!(await this.isGitRepository(workspacePath))) {
      return null;
    }

    const safeRun = sanitizeGitSegment(runId);
    const safeProfile = sanitizeGitSegment(profileId);
    const worktreeRoot = path.join(workspacePath, '.orchestrator-worktrees', safeRun);
    const worktreePath = path.join(worktreeRoot, safeProfile);
    const branchName = `orch/${safeRun}/${safeProfile}`;

    try {
      await fs.mkdir(worktreeRoot, { recursive: true });
      await this.runGit(workspacePath, [
        'worktree',
        'add',
        '-b',
        branchName,
        worktreePath,
        'HEAD',
      ]);
      return { worktreePath, branchName };
    } catch (err) {
      console.error(`[WorktreeManager] Failed to create worktree for ${profileId}:`, err);
      return null;
    }
  }

  public async getWorktreeDiff(
    profileId: string,
    worktreePath: string,
    branchName: string
  ): Promise<LaneDiffSummary> {
    const files: WorktreeFileDiff[] = [];
    let rawPatch = '';

    try {
      const statusOut = await this.runGit(worktreePath, ['status', '--porcelain']);
      const lines = statusOut.split(/\r?\n/).filter((l) => l.trim().length > 0);

      for (const line of lines) {
        const code = line.slice(0, 2);
        const filePath = line.slice(3).trim().replace(/^"|"$/g, '');
        if (!filePath) continue;

        if (code.includes('?')) {
          // Untracked new file
          const fullPath = path.join(worktreePath, filePath);
          const content = await fs.readFile(fullPath, 'utf-8').catch(() => '[binary or unreadable]');
          const addedLines = content
            .split(/\r?\n/)
            .slice(0, 120)
            .map((l) => `+${l}`)
            .join('\n');
          const diff = `--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1 @@\n${addedLines}`;
          const stats = parseUnifiedDiffStats(diff);
          files.push({ path: filePath, status: 'added', diff, ...stats });
        } else {
          const diff = await this.runGit(worktreePath, ['diff', 'HEAD', '--', filePath]).catch(
            () => ''
          );
          const status: WorktreeFileDiff['status'] = code.includes('D') ? 'deleted' : 'modified';
          const stats = parseUnifiedDiffStats(diff);
          files.push({ path: filePath, status, diff, ...stats });
        }
      }

      rawPatch = await this.runGit(worktreePath, ['diff', 'HEAD']).catch(() => '');
    } catch (err) {
      console.warn(`[WorktreeManager] Diff inspection failed for ${profileId}:`, err);
    }

    return {
      profileId,
      worktreePath,
      branchName,
      files,
      rawPatch,
    };
  }

  public async applyLanePatch(
    worktreePath: string,
    targetWorkspace: string,
    filePath?: string
  ): Promise<{ ok: boolean; message: string }> {
    try {
      // Handle single untracked file copy if needed
      if (filePath) {
        const status = await this.runGit(worktreePath, ['status', '--porcelain', '--', filePath]);
        if (status.trim().startsWith('??')) {
          const src = path.join(worktreePath, filePath);
          const dest = path.join(targetWorkspace, filePath);
          await fs.mkdir(path.dirname(dest), { recursive: true });
          await fs.copyFile(src, dest);
          return { ok: true, message: `Copied new file ${filePath} into workspace.` };
        }
      }

      const diffArgs = filePath ? ['diff', 'HEAD', '--', filePath] : ['diff', 'HEAD'];
      const patch = await this.runGit(worktreePath, diffArgs);

      if (!patch.trim()) {
        return { ok: false, message: 'No tracked diff found to apply.' };
      }

      await new Promise<void>((resolve, reject) => {
        const child = spawn('git', ['apply', '--whitespace=nowarn', '-'], {
          cwd: targetWorkspace,
        });
        let stderr = '';
        child.stderr.on('data', (d) => {
          stderr += d.toString();
        });
        child.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(stderr || `git apply exited with code ${code}`));
        });
        child.stdin.write(patch);
        child.stdin.end();
      });

      return {
        ok: true,
        message: filePath
          ? `Applied patch for ${filePath} into workspace.`
          : 'Applied full lane patch into workspace.',
      };
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Failed to apply patch.' };
    }
  }

  public async cleanupRunWorktrees(
    workspacePath: string,
    worktrees: Array<{ worktreePath: string; branchName: string }>
  ): Promise<void> {
    for (const wt of worktrees) {
      try {
        await this.runGit(workspacePath, ['worktree', 'remove', '--force', wt.worktreePath]);
      } catch {
        // Fallback directory removal if worktree metadata was already pruned
        await fs.rm(wt.worktreePath, { recursive: true, force: true }).catch(() => {});
      }
      try {
        await this.runGit(workspacePath, ['branch', '-D', wt.branchName]);
      } catch {
        // Ignore if branch was already deleted
      }
    }
  }
}
