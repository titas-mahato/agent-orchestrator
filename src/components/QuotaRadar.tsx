import React, { useEffect, useState } from 'react';
import { Timer, Info, RefreshCw, Flame, AlarmClock, BellRing, Check } from 'lucide-react';
import type { QuotaCountdown } from '../types/index.js';

interface ScheduleState {
  enabled: boolean;
  time: string;
}

export const QuotaRadar: React.FC = () => {
  const [quotas, setQuotas] = useState<QuotaCountdown[]>([]);
  const [schedules, setSchedules] = useState<Record<string, ScheduleState>>({});
  const [prewarmingId, setPrewarmingId] = useState<string | null>(null);

  const fetchQuotas = async () => {
    try {
      const data = await (window as any).electronAPI?.getQuotaCountdowns();
      if (data) setQuotas(data);
      const sched = await (window as any).electronAPI?.getQuotaSchedules();
      if (sched) setSchedules(sched);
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

  const handleToggleSchedule = async (profileId: string, currentEnabled: boolean, currentTime: string) => {
    const nextEnabled = !currentEnabled;
    const time = currentTime || '05:00';
    setSchedules((prev) => ({
      ...prev,
      [profileId]: { enabled: nextEnabled, time },
    }));
    await (window as any).electronAPI?.setQuotaSchedule(profileId, nextEnabled, time);
  };

  const handleTimeChange = async (profileId: string, enabled: boolean, newTime: string) => {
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
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Timer className="w-5 h-5 text-cyber-accent" />
          5-Hour Quota Radar & Pre-Warmer
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Monitor your rolling subscription rate limits and schedule automated dawn pings before major coding sessions.
        </p>
      </div>

      {/* Explainer Banner */}
      <div className="p-4 rounded-lg bg-cyber-900 border border-cyber-700/60 mb-6 flex items-start gap-3 text-xs text-slate-300">
        <Info className="w-4 h-4 text-cyber-accent shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-100 block mb-0.5">
            How the 5-Hour Window Trick Works:
          </span>
          CLI agents (like Claude Pro) start their 5-hour rate-limit timer on your <strong>first prompt</strong>. Pre-warming an account with a harmless ping at 05:00 AM opens a window that resets at 10:00 AM — allowing you to span two full quota allowances in a single morning!
        </div>
      </div>

      {/* Quota Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quotas.map((quota) => {
          const isWindowActive = quota.remainingMs > 0;
          const isPrewarming = prewarmingId === quota.profileId;
          const sched = schedules[quota.profileId] || { enabled: false, time: '05:00' };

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
                  <div className="text-[11px] text-slate-400 mb-1">Window Status:</div>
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
                  {isWindowActive ? 'Window in progress' : 'Idle / Ready to trigger'}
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
