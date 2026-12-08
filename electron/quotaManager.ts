import EventEmitter from 'node:events';
import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';
import type { MissedPrewarmNotice, QuotaCountdown } from '../src/types/index.js';
import type { ProfileRouter } from './profileRouter.js';
import type { PTYManager } from './ptyManager.js';

export interface QuotaSchedule {
  profileId: string;
  enabled: boolean;
  time: string; // "HH:MM", e.g. "05:00"
  lastTriggeredDate?: string;
}

interface QuotaEntry {
  windowStart: number;
  windowExpires: number;
  isPrewarmed: boolean;
  notifiedReset?: boolean;
}

/**
 * Detects scheduled pre-warm runs whose wall-clock time passed while the app was closed.
 */
export function detectMissedPrewarmSchedules(
  schedules: Record<string, QuotaSchedule>,
  lastCheckMs: number,
  nowMs: number
): Array<{ profileId: string; scheduledTime: string; date: string }> {
  if (!lastCheckMs || lastCheckMs >= nowMs) return [];

  const now = new Date(nowMs);
  const todayDateStr = now.toISOString().slice(0, 10);
  const missed: Array<{ profileId: string; scheduledTime: string; date: string }> = [];

  for (const [profileId, sched] of Object.entries(schedules)) {
    if (!sched.enabled || !sched.time) continue;
    if (sched.lastTriggeredDate === todayDateStr) continue;

    const [hhStr, mmStr] = sched.time.split(':');
    const hh = Number(hhStr);
    const mm = Number(mmStr);
    if (Number.isNaN(hh) || Number.isNaN(mm)) continue;

    const scheduledToday = new Date(now);
    scheduledToday.setHours(hh, mm, 0, 0);
    const scheduledMs = scheduledToday.getTime();

    if (scheduledMs > lastCheckMs && scheduledMs <= nowMs) {
      missed.push({
        profileId,
        scheduledTime: sched.time,
        date: todayDateStr,
      });
    }
  }

  return missed;
}

export class QuotaManager extends EventEmitter {
  private userDataPath: string;
  private quotaFile: string;
  private quotas: Record<string, QuotaEntry> = {};
  private schedules: Record<string, QuotaSchedule> = {};
  private usageHistory: Record<string, Record<string, number>> = {};
  private missedRuns: MissedPrewarmNotice[] = [];
  private lastAppCheck = 0;
  private profileRouter: ProfileRouter;
  private ptyManager: PTYManager;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor(profileRouter: ProfileRouter, ptyManager: PTYManager) {
    super();
    this.profileRouter = profileRouter;
    this.ptyManager = ptyManager;
    this.userDataPath =
      app?.getPath?.('userData') ||
      path.join(process.env.APPDATA || process.cwd(), 'agent-orchestrator');
    this.quotaFile = path.join(this.userDataPath, 'quotas.json');
  }

  public async init(): Promise<void> {
    const now = Date.now();
    try {
      const exists = await fs
        .stat(this.quotaFile)
        .then(() => true)
        .catch(() => false);
      if (exists) {
        const raw = await fs.readFile(this.quotaFile, 'utf-8');
        const parsed = JSON.parse(raw);
        this.quotas = parsed.quotas || {};
        this.schedules = parsed.schedules || {};
        this.usageHistory = parsed.usageHistory || {};
        this.missedRuns = parsed.missedRuns || [];
        this.lastAppCheck = parsed.lastAppCheck || 0;
      }
    } catch (err) {
      console.warn('[QuotaManager] Quota file read error:', err);
    }

    // Check for any pre-warm schedules missed while app was closed
    const newlyMissed = detectMissedPrewarmSchedules(this.schedules, this.lastAppCheck, now);
    if (newlyMissed.length > 0) {
      const profiles = this.profileRouter.getProfiles();
      for (const m of newlyMissed) {
        const alreadyRecorded = this.missedRuns.some(
          (r) => r.profileId === m.profileId && r.date === m.date
        );
        if (!alreadyRecorded) {
          const profileName =
            profiles.find((p) => p.id === m.profileId)?.name || m.profileId;
          this.missedRuns.push({ ...m, profileName });
        }
      }
    }

    this.lastAppCheck = now;
    await this.saveQuotas();

    // Start background schedule & reset monitor (checks every 30 seconds)
    if (!this.checkInterval) {
      this.checkInterval = setInterval(() => this.checkSchedules(), 30000);
    }
  }

  private checkSchedules() {
    const now = new Date();
    const nowMs = now.getTime();
    const currentHour = now.getHours().toString().padStart(2, '0');
    const currentMin = now.getMinutes().toString().padStart(2, '0');
    const currentTimeStr = `${currentHour}:${currentMin}`;
    const todayDateStr = now.toISOString().slice(0, 10);

    let dirty = false;

    for (const [profileId, sched] of Object.entries(this.schedules)) {
      if (sched.enabled && sched.time === currentTimeStr && sched.lastTriggeredDate !== todayDateStr) {
        sched.lastTriggeredDate = todayDateStr;
        dirty = true;
        console.log(`[QuotaManager] Automated dawn pre-warm firing for ${profileId} at ${currentTimeStr}`);
        this.prewarmProfile(profileId);
      }
    }

    // Check for expired quota windows and notify once per window
    const profiles = this.profileRouter.getProfiles();
    for (const [profileId, quota] of Object.entries(this.quotas)) {
      if (quota.windowExpires > 0 && nowMs >= quota.windowExpires && !quota.notifiedReset) {
        quota.notifiedReset = true;
        dirty = true;
        const profileName = profiles.find((p) => p.id === profileId)?.name || profileId;
        this.emit('quota:reset', { profileId, profileName });
      }
    }

    this.lastAppCheck = nowMs;
    if (dirty) {
      this.saveQuotas();
    }
  }

  private incrementUsageDay(profileId: string) {
    const today = new Date().toISOString().slice(0, 10);
    if (!this.usageHistory[profileId]) {
      this.usageHistory[profileId] = {};
    }
    this.usageHistory[profileId][today] = (this.usageHistory[profileId][today] || 0) + 1;
  }

  private getRecentUsage(profileId: string, days = 7): Array<{ date: string; count: number }> {
    const profileMap = this.usageHistory[profileId] || {};
    const out: Array<{ date: string; count: number }> = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      out.push({ date: d, count: profileMap[d] || 0 });
    }
    return out;
  }

  public getMissedPrewarms(): MissedPrewarmNotice[] {
    return [...this.missedRuns];
  }

  public async dismissMissedPrewarm(profileId: string): Promise<void> {
    this.missedRuns = this.missedRuns.filter((m) => m.profileId !== profileId);
    await this.saveQuotas();
  }

  public async catchUpPrewarm(profileId: string): Promise<boolean> {
    const ok = await this.prewarmProfile(profileId);
    this.missedRuns = this.missedRuns.filter((m) => m.profileId !== profileId);
    await this.saveQuotas();
    return ok;
  }

  public getSchedules(): Record<string, QuotaSchedule> {
    return { ...this.schedules };
  }

  public async setSchedule(profileId: string, enabled: boolean, time: string): Promise<void> {
    this.schedules[profileId] = {
      profileId,
      enabled,
      time: time || '05:00',
      lastTriggeredDate: this.schedules[profileId]?.lastTriggeredDate,
    };
    await this.saveQuotas();
  }

  public recordUsage(profileId: string) {
    const profiles = this.profileRouter.getProfiles();
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile || profile.quotaResetHours <= 0) return;

    this.incrementUsageDay(profileId);
    const now = Date.now();
    const existing = this.quotas[profileId];

    // If window hasn't started yet, or previous window expired, open a fresh window
    if (!existing || now >= existing.windowExpires) {
      const windowDurationMs = profile.quotaResetHours * 60 * 60 * 1000;
      this.quotas[profileId] = {
        windowStart: now,
        windowExpires: now + windowDurationMs,
        isPrewarmed: false,
        notifiedReset: false,
      };
    }
    this.saveQuotas();
  }

  public async prewarmProfile(profileId: string): Promise<boolean> {
    const profiles = this.profileRouter.getProfiles();
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile || profile.quotaResetHours <= 0) return false;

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

    this.incrementUsageDay(profileId);
    const now = Date.now();
    const windowDurationMs = profile.quotaResetHours * 60 * 60 * 1000;
    this.quotas[profileId] = {
      windowStart: now,
      windowExpires: now + windowDurationMs,
      isPrewarmed: true,
      notifiedReset: false,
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
        const recentUsage = this.getRecentUsage(p.id, 7);
        if (!quota || now >= quota.windowExpires) {
          return {
            profileId: p.id,
            profileName: p.name,
            windowStart: 0,
            windowExpires: 0,
            remainingMs: 0,
            isPrewarmed: false,
            recentUsage,
          };
        }

        return {
          profileId: p.id,
          profileName: p.name,
          windowStart: quota.windowStart,
          windowExpires: quota.windowExpires,
          remainingMs: Math.max(0, quota.windowExpires - now),
          isPrewarmed: quota.isPrewarmed,
          recentUsage,
        };
      });
  }

  private async saveQuotas(): Promise<void> {
    try {
      const data = {
        quotas: this.quotas,
        schedules: this.schedules,
        usageHistory: this.usageHistory,
        missedRuns: this.missedRuns,
        lastAppCheck: this.lastAppCheck,
      };
      await fs.writeFile(this.quotaFile, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[QuotaManager] Error saving quotas:', err);
    }
  }
}
