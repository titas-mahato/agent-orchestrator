import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getPath: () => process.cwd(),
  },
}));

import { detectMissedPrewarmSchedules, type QuotaSchedule } from '../electron/quotaManager.js';

describe('detectMissedPrewarmSchedules', () => {
  it('detects enabled schedules whose time passed between lastCheckMs and nowMs', () => {
    const now = new Date('2026-12-08T08:30:00');
    const lastCheck = new Date('2026-12-08T04:00:00');
    const todayStr = now.toISOString().slice(0, 10);

    const schedules: Record<string, QuotaSchedule> = {
      'claude-personal': { profileId: 'claude-personal', enabled: true, time: '05:00' },
      'claude-student': {
        profileId: 'claude-student',
        enabled: true,
        time: '06:00',
        lastTriggeredDate: todayStr,
      },
      'codex-agent': { profileId: 'codex-agent', enabled: false, time: '05:30' },
      'future-agent': { profileId: 'future-agent', enabled: true, time: '11:00' },
    };

    const missed = detectMissedPrewarmSchedules(
      schedules,
      lastCheck.getTime(),
      now.getTime()
    );

    expect(missed).toEqual([
      {
        profileId: 'claude-personal',
        scheduledTime: '05:00',
        date: todayStr,
      },
    ]);
  });

  it('returns empty array when lastCheckMs is missing or in the future', () => {
    const schedules: Record<string, QuotaSchedule> = {
      'claude-personal': { profileId: 'claude-personal', enabled: true, time: '05:00' },
    };
    expect(detectMissedPrewarmSchedules(schedules, 0, Date.now())).toEqual([]);
  });
});
