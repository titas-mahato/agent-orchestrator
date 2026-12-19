import React, { useEffect, useState } from 'react';
import { Terminal, Cpu, Workflow, Timer, History, Shield, Command } from 'lucide-react';
import { TerminalCockpit } from './components/TerminalCockpit.js';
import { PipelineRunner } from './components/PipelineRunner.js';
import { QuotaRadar } from './components/QuotaRadar.js';
import { RunHistory } from './components/RunHistory.js';
import { ProfilesModal } from './components/ProfilesModal.js';
import { CommandPalette } from './components/CommandPalette.js';
import type { AgentProfile, AgentSession, SessionStatus } from './types/index.js';

export function App() {
  const [activeTab, setActiveTab] = useState<'cockpit' | 'pipelines' | 'quotas' | 'history'>('cockpit');
  const [profiles, setProfiles] = useState<AgentProfile[]>([]);
  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [isProfilesOpen, setIsProfilesOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [workspacePath, setWorkspacePath] = useState<string>(() => {
    return localStorage.getItem('agent_orchestrator_workspace') || '';
  });

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Load profiles on mount
  const refreshProfiles = async () => {
    try {
      const data = await (window as any).electronAPI?.getProfiles();
      if (data && data.length > 0) {
        setProfiles(data);
      }
    } catch (err) {
      console.warn('Could not load profiles:', err);
    }
  };

  useEffect(() => {
    refreshProfiles();
  }, []);

  const [hasRestoredSessions, setHasRestoredSessions] = useState(false);

  // Restore saved lanes on boot (or launch first profile)
  useEffect(() => {
    if (profiles.length > 0 && !hasRestoredSessions) {
      setHasRestoredSessions(true);
      let savedIds: string[] = [];
      try {
        const raw = localStorage.getItem('agent_orchestrator_saved_lanes');
        if (raw) savedIds = JSON.parse(raw);
      } catch {}

      const validIds = savedIds.filter((id) => profiles.some((p) => p.id === id));
      const toLaunch = validIds.length > 0 ? validIds : [profiles[0].id];
      toLaunch.forEach((profileId, idx) => {
        setTimeout(() => {
          handleAddSession(profileId);
        }, idx * 80);
      });
    }
  }, [profiles, hasRestoredSessions]);

  // Persist open lane profile IDs for session restore
  useEffect(() => {
    if (!hasRestoredSessions) return;
    localStorage.setItem(
      'agent_orchestrator_saved_lanes',
      JSON.stringify(sessions.map((s) => s.profileId))
    );
  }, [sessions, hasRestoredSessions]);

  const handleSelectWorkspace = async () => {
    const dir = await (window as any).electronAPI?.selectWorkspaceDirectory();
    if (dir) {
      setWorkspacePath(dir);
      localStorage.setItem('agent_orchestrator_workspace', dir);
    }
  };

  const handleAddSession = async (profileId: string) => {
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile) return;

    const sessionId = `session-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newSession: AgentSession = {
      id: sessionId,
      profileId: profile.id,
      name: `${profile.name} #${sessions.length + 1}`,
      status: 'starting',
      startedAt: Date.now(),
      lastOutputAt: Date.now(),
    };

    setSessions((prev) => [...prev, newSession]);

    try {
      await (window as any).electronAPI?.createSession({
        id: sessionId,
        profileId: profile.id,
        cwd: workspacePath || undefined,
      });
      newSession.status = 'idle';
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? newSession : s)));
    } catch (err) {
      console.error('Failed to create session:', err);
    }
  };

  const handleCloseSession = (sessionId: string) => {
    (window as any).electronAPI?.killSession(sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleClearAllSessions = () => {
    sessions.forEach((s) => (window as any).electronAPI?.killSession(s.id));
    setSessions([]);
  };

  const handleReorderSessions = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setSessions((prev) => {
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleSessionStatusChange = (sessionId: string, status: SessionStatus) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, status, lastOutputAt: Date.now() } : s))
    );
  };

  const handleBroadcast = (sessionIds: string[], text: string) => {
    for (const id of sessionIds) {
      (window as any).electronAPI?.writeSession(id, `${text}\r`);
    }
  };

  const handleSaveProfile = async (profile: AgentProfile) => {
    await (window as any).electronAPI?.saveProfile(profile);
    await refreshProfiles();
  };

  const handleDeleteProfile = async (id: string) => {
    await (window as any).electronAPI?.deleteProfile(id);
    await refreshProfiles();
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-cyber-950 text-slate-100 select-none">
      {/* Titlebar & Top Navigation Strip */}
      <header className="flex items-center justify-between px-4 h-11 bg-[#06080d] border-b border-cyber-800 select-none drag-region">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded bg-gradient-to-tr from-cyber-accent to-cyber-neon flex items-center justify-center shadow-[0_0_10px_rgba(0,240,255,0.4)]">
            <Cpu className="w-3.5 h-3.5 text-cyber-950 font-bold" />
          </div>
          <span className="font-bold text-sm tracking-wide text-slate-100">
            Agent <span className="text-cyber-accent font-extrabold">Orchestrator</span>
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyber-800 text-slate-400 font-mono">
            v1.0
          </span>
        </div>

        {/* Center Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-cyber-900/80 p-0.5 rounded-lg border border-cyber-800 text-xs no-drag">
          <button
            onClick={() => setActiveTab('cockpit')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded transition ${
              activeTab === 'cockpit'
                ? 'bg-cyber-800 text-cyber-accent font-semibold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Terminal Cockpit</span>
          </button>

          <button
            onClick={() => setActiveTab('pipelines')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded transition ${
              activeTab === 'pipelines'
                ? 'bg-cyber-800 text-cyber-accent font-semibold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Pipelines</span>
          </button>

          <button
            onClick={() => setActiveTab('quotas')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded transition ${
              activeTab === 'quotas'
                ? 'bg-cyber-800 text-cyber-accent font-semibold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>Quota Radar</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded transition ${
              activeTab === 'history'
                ? 'bg-cyber-800 text-cyber-accent font-semibold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Run History</span>
          </button>
        </nav>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2 no-drag pr-24">
          <button
            onClick={() => setIsCommandPaletteOpen(true)}
            title="Open Command Palette (Ctrl+K)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-cyber-850 hover:bg-cyber-800 border border-cyber-700/60 text-xs text-slate-300 hover:text-cyber-accent transition"
          >
            <Command className="w-3.5 h-3.5 text-cyber-accent" />
            <kbd className="text-[10px] font-mono text-slate-400">Ctrl+K</kbd>
          </button>

          <button
            onClick={() => setIsProfilesOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-cyber-850 hover:bg-cyber-800 border border-cyber-700/60 text-xs text-slate-300 hover:text-cyber-accent transition"
          >
            <Shield className="w-3.5 h-3.5 text-cyber-accent" />
            <span>Profiles ({profiles.length})</span>
          </button>
        </div>
      </header>

      {/* Main View Area */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {activeTab === 'cockpit' && (
          <TerminalCockpit
            profiles={profiles}
            sessions={sessions}
            workspacePath={workspacePath}
            onSelectWorkspace={handleSelectWorkspace}
            onAddSession={handleAddSession}
            onCloseSession={handleCloseSession}
            onReorderSessions={handleReorderSessions}
            onSessionStatusChange={handleSessionStatusChange}
            onBroadcast={handleBroadcast}
          />
        )}

        {activeTab === 'pipelines' && (
          <PipelineRunner profiles={profiles} workspacePath={workspacePath} />
        )}

        {activeTab === 'quotas' && <QuotaRadar />}

        {activeTab === 'history' && <RunHistory />}
      </main>

      {/* Profiles & Sandbox Settings Modal */}
      <ProfilesModal
        profiles={profiles}
        isOpen={isProfilesOpen}
        onClose={() => setIsProfilesOpen(false)}
        onSaveProfile={handleSaveProfile}
        onDeleteProfile={handleDeleteProfile}
      />

      {/* Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        profiles={profiles}
        onSelectTab={setActiveTab}
        onOpenProfiles={() => setIsProfilesOpen(true)}
        onSelectWorkspace={handleSelectWorkspace}
        onLaunchAgent={handleAddSession}
        onClearAllSessions={handleClearAllSessions}
        workspacePath={workspacePath}
      />
    </div>
  );
}
