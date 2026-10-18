import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';
import type { QuotaCountdown } from '../src/types/index.js';
import type { ProfileRouter } from './profileRouter.js';
import type { PTYManager } from './ptyManager.js';

export class QuotaManager {
  private userDataPath: string;
  private quotaFile: string;
  private quotas: Record<string, { windowStart: number; windowExpires: number; isPrewarmed: boolean }> = {};
  private profileRouter: ProfileRouter;
  private ptyManager: PTYManager;

  constructor(profileRouter: ProfileRouter, ptyManager: PTYManager) {
    this.profileRouter = profileRouter;
    this.ptyManager = ptyManager;
    this.userDataPath = app?.getPath?.('userData') || path.join(process.env.APPDATA || process.cwd(), 'agent-orchestrator');
    this.quotaFile = path.join(this.userDataPath, 'quotas.json');
  }

  public async init(): Promise<void> {
    try {
      const exists = await fs.stat(this.quotaFile).then(() => true).catch(() => false);
      if (exists) {
        const raw = await fs.readFile(this.quotaFile, 'utf-8');
        this.quotas = JSON.parse(raw);
      }
    } catch (err) {
      console.warn('[QuotaManager] Quota file read error:', err);
    }
  }

  public recordUsage(profileId: string) {
    const profiles = this.profileRouter.getProfiles();
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile || profile.quotaResetHours <= 0) return;

    const now = Date.now();
    const existing = this.quotas[profileId];

    // If window hasn't started yet, or previous window expired, open a fresh window!
    if (!existing || now >= existing.windowExpires) {
      const windowDurationMs = profile.quotaResetHours * 60 * 60 * 1000;
      this.quotas[profileId] = {
        windowStart: now,
        windowExpires: now + windowDurationMs,
        isPrewarmed: false,
      };
      this.saveQuotas();
    }
  }

  public async prewarmProfile(profileId: string): Promise<boolean> {
    const profiles = this.profileRouter.getProfiles();
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile || profile.quotaResetHours <= 0) return false;

    // Send a harmless ping into any live session or note prewarmed
    const sessionId = `prewarm-${profileId}`;
    const env = await this.profileRouter.getSandboxedEnv(profileId);
    
    await this.ptyManager.createSession({
      id: sessionId,
      command: profile.command,
      args: profile.args,
      env,
    });

    // Send a short ping command and close after brief settle
    setTimeout(() => {
      this.ptyManager.write(sessionId, 'echo "Prewarm Ping"\r');
      setTimeout(() => {
        this.ptyManager.killSession(sessionId);
      }, 1500);
    }, 1000);

    const now = Date.now();
    const windowDurationMs = profile.quotaResetHours * 60 * 60 * 1000;
    this.quotas[profileId] = {
      windowStart: now,
      windowExpires: now + windowDurationMs,
      isPrewarmed: true,
    };
    await this.saveQuotas();

    return true;
  }

  public getQuotaCountdowns(): QuotaCountdown[] {
    const profiles = this.profileRouter.getProfiles();
    const now = Date.now();

    return profiles
      .filter((p) => p.quotaResetHours > 0)
      .map((p) => {
        const quota = this.quotas[p.id];
        if (!quota || now >= quota.windowExpires) {
          return {
            profileId: p.id,
            profileName: p.name,
            windowStart: 0,
            windowExpires: 0,
            remainingMs: 0,
            isPrewarmed: false,
          };
        }

        return {
          profileId: p.id,
          profileName: p.name,
          windowStart: quota.windowStart,
          windowExpires: quota.windowExpires,
          remainingMs: Math.max(0, quota.windowExpires - now),
          isPrewarmed: quota.isPrewarmed,
        };
      });
  }

  private async saveQuotas(): Promise<void> {
    try {
      await fs.writeFile(this.quotaFile, JSON.stringify(this.quotas, null, 2), 'utf-8');
    } catch (err) {
      console.error('[QuotaManager] Error saving quotas:', err);
    }
  }
}
