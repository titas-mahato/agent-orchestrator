import React, { useEffect, useState } from 'react';
import {
  Timer,
  Info,
  RefreshCw,
  Flame,
  AlarmClock,
  BellRing,
  AlertTriangle,
  X,
  BarChart3,
} from 'lucide-react';
import type { MissedPrewarmNotice, QuotaCountdown } from '../types/index.js';

interface ScheduleState {
  enabled: boolean;
  time: string;
}

export const QuotaRadar: React.FC = () => {
  const [quotas, setQuotas] = useState<QuotaCountdown[]>([]);
  const [schedules, setSchedules] = useState<Record<string, ScheduleState>>({});
  const [missedRuns, setMissedRuns] = useState<MissedPrewarmNotice[]>([]);
  const [prewarmingId, setPrewarmingId] = useState<string | null>(null);

  const fetchQuotas = async () => {
    try {
      const data = await (window as any).electronAPI?.getQuotaCountdowns();
      if (data) setQuotas(data);
      const sched = await (window as any).electronAPI?.getQuotaSchedules();
      if (sched) setSchedules(sched);
      const missed = await (window as any).electronAPI?.getMissedPrewarms();
      if (missed) setMissedRuns(missed);
    } catch (err) {
      console.warn('Could not fetch quotas:', err);
    }
  };

  useEffect(() => {
    fetchQuotas();
    const interval = setInterval(fetchQuotas, 1000);
    return () => clearInterval(interval);
  }, []);

  const handlePrewarm = async (profileId: string) => {
    setPrewarmingId(profileId);
    try {
      await (window as any).electronAPI?.prewarmProfile(profileId);
      await fetchQuotas();
    } finally {
      setPrewarmingId(null);
    }
  };

  const handleCatchUp = async (profileId: string) => {
    setPrewarmingId(profileId);
    try {
      await (window as any).electronAPI?.catchUpPrewarm(profileId);
      await fetchQuotas();
    } finally {
      setPrewarmingId(null);
    }
  };

  const handleDismissMissed = async (profileId: string) => {
    await (window as any).electronAPI?.dismissMissedPrewarm(profileId);
    await fetchQuotas();
  };

  const handleToggleSchedule = async (
    profileId: string,
    currentEnabled: boolean,
    currentTime: string
  ) => {
    const nextEnabled = !currentEnabled;
    const time = currentTime || '05:00';
    setSchedules((prev) => ({
      ...prev,
      [profileId]: { enabled: nextEnabled, time },
    }));
    await (window as any).electronAPI?.setQuotaSchedule(profileId, nextEnabled, time);
  };

  const handleTimeChange = async (
    profileId: string,
    enabled: boolean,
    newTime: string
  ) => {
    setSchedules((prev) => ({
      ...prev,
      [profileId]: { enabled, time: newTime },
    }));
    await (window as any).electronAPI?.setQuotaSchedule(profileId, enabled, newTime);
  };

  const formatRemaining = (ms: number) => {
    if (ms <= 0) return 'Ready / Full Quota';
    const totalSec = Math.floor(ms / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${hrs}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
  };

  return (
    <div className="flex-1 p-6 bg-cyber-950 overflow-y-auto max-w-4xl mx-auto w-full">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Timer className="w-5 h-5 text-cyber-accent" />
          5-Hour Quota Radar &amp; Pre-Warmer
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Monitor rolling rate-limit estimates and schedule automated dawn pings before major coding sessions.
        </p>
      </div>

      {/* Honest Local Estimate Disclaimer Banner */}
      <div className="p-4 rounded-lg bg-cyber-900 border border-cyber-700/60 mb-4 flex items-start gap-3 text-xs text-slate-300">
        <Info className="w-4 h-4 text-cyber-accent shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-100 block mb-0.5">
            Local Estimate (Not Provider Telemetry):
          </span>
          Countdowns are local estimates calculated from session launches and pre-warm pings recorded inside Agent Orchestrator — they do not query Anthropic, OpenAI, or Google billing APIs. Usage outside this app is not reflected here.
        </div>
      </div>

      {/* Missed Scheduled Pre-Warm Notice */}
      {missedRuns.length > 0 && (
        <div className="p-4 rounded-lg bg-cyber-warning/10 border border-cyber-warning/40 mb-5 flex flex-col gap-2.5 text-xs">
          <div className="flex items-center gap-2 text-cyber-warning font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Missed Scheduled Pre-Warm Run(s) Detected</span>
          </div>
          <p className="text-slate-300">
            The app was closed when the following scheduled pre-warm time(s) passed today:
          </p>
          <div className="flex flex-col gap-2">
            {missedRuns.map((missed) => (
              <div
                key={`${missed.profileId}-${missed.date}`}
                className="flex items-center justify-between bg-cyber-950/70 px-3 py-2 rounded border border-cyber-warning/30"
              >
                <div>
                  <span className="font-semibold text-slate-100">{missed.profileName}</span>
                  <span className="text-slate-400 ml-2 font-mono">
                    scheduled at {missed.scheduledTime} ({missed.date})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCatchUp(missed.profileId)}
                    disabled={prewarmingId === missed.profileId}
                    className="px-2.5 py-1 rounded bg-cyber-warning text-cyber-950 font-semibold hover:bg-amber-400 transition"
                  >
                    Catch-Up Ping
                  </button>
                  <button
                    onClick={() => handleDismissMissed(missed.profileId)}
                    title="Dismiss notice"
                    className="p-1 text-slate-400 hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quota Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quotas.map((quota) => {
          const isWindowActive = quota.remainingMs > 0;
          const isPrewarming = prewarmingId === quota.profileId;
          const sched = schedules[quota.profileId] || { enabled: false, time: '05:00' };
          const maxCount = Math.max(1, ...(quota.recentUsage || []).map((u) => u.count));

          return (
            <div
              key={quota.profileId}
              className="p-5 rounded-lg bg-cyber-900 border border-cyber-800 flex flex-col justify-between shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyber-accent" />
                    {quota.profileName}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {quota.isPrewarmed && (
                      <span className="px-2 py-0.5 bg-cyber-neon/10 text-cyber-neon border border-cyber-neon/30 text-[10px] rounded-full flex items-center gap-1 font-semibold">
                        <Flame className="w-3 h-3" /> Pre-warmed
                      </span>
                    )}
                    {sched.enabled && (
                      <span className="px-2 py-0.5 bg-cyber-accent/10 text-cyber-accent border border-cyber-accent/30 text-[10px] rounded-full flex items-center gap-1 font-semibold">
                        <BellRing className="w-3 h-3" /> {sched.time}
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-cyber-950 p-3 rounded border border-cyber-800 mb-3">
                  <div className="text-[11px] text-slate-400 mb-1">Estimated Window Status:</div>
                  <div className="text-base font-mono font-bold text-cyber-accent">
                    {formatRemaining(quota.remainingMs)}
                  </div>
                  {isWindowActive && (
                    <div className="w-full bg-cyber-900 h-1.5 rounded-full overflow-hidden mt-2">
                      <div
                        className="bg-cyber-accent h-full transition-all duration-1000"
                        style={{
                          width: `${Math.max(5, (quota.remainingMs / (5 * 60 * 60 * 1000)) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* 7-Day Usage Timeline */}
                {quota.recentUsage && quota.recentUsage.length > 0 && (
                  <div className="bg-cyber-950/60 p-2.5 rounded border border-cyber-800/80 mb-3">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                      <span className="flex items-center gap-1">
                        <BarChart3 className="w-3 h-3 text-cyber-accent" />
                        7-Day Activity Timeline
                      </span>
                      <span className="font-mono">
                        {quota.recentUsage.reduce((sum, d) => sum + d.count, 0)} runs
                      </span>
                    </div>
                    <div className="flex items-end gap-1.5 h-8">
                      {quota.recentUsage.map((day) => {
                        const heightPct = day.count > 0 ? Math.max(20, (day.count / maxCount) * 100) : 8;
                        return (
                          <div
                            key={day.date}
                            title={`${day.date}: ${day.count} session(s)/ping(s)`}
                            className="flex-1 flex flex-col items-center justify-end h-full"
                          >
                            <div
                              className={`w-full rounded-sm transition-all ${
                                day.count > 0 ? 'bg-cyber-accent/80' : 'bg-cyber-800/60'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Dawn Schedule Control */}
                <div className="bg-cyber-950/60 p-2.5 rounded border border-cyber-800/80 mb-3 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-300">
                    <AlarmClock className="w-3.5 h-3.5 text-cyber-accent" />
                    <span>Auto-Ping:</span>
                    <input
                      type="time"
                      value={sched.time || '05:00'}
                      onChange={(e) => handleTimeChange(quota.profileId, sched.enabled, e.target.value)}
                      className="bg-cyber-900 border border-cyber-700 rounded px-1.5 py-0.5 text-slate-200 text-xs focus:outline-none"
                    />
                  </div>

                  <button
                    onClick={() => handleToggleSchedule(quota.profileId, sched.enabled, sched.time)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
                      sched.enabled
                        ? 'bg-cyber-accent text-cyber-950 border-cyber-accent'
                        : 'bg-cyber-900 text-slate-400 border-cyber-800 hover:text-slate-200'
                    }`}
                  >
                    {sched.enabled ? 'Active' : 'Enable'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-cyber-800 text-xs">
                <span className="text-[11px] text-slate-500">
                  {isWindowActive ? 'Estimated window active' : 'Idle / Ready to trigger'}
                </span>

                <button
                  onClick={() => handlePrewarm(quota.profileId)}
                  disabled={isPrewarming}
                  className="px-3 py-1.5 bg-cyber-800 hover:bg-cyber-700 disabled:opacity-40 text-slate-200 text-xs rounded border border-cyber-700 flex items-center gap-1.5 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-cyber-accent ${isPrewarming ? 'animate-spin' : ''}`} />
                  <span>{isPrewarming ? 'Pinging...' : 'Pre-Warm Now'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
