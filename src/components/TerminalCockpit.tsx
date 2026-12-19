import React, { useState, useEffect, useRef } from 'react';
import { Plus, X, LayoutGrid, Columns, Monitor, Terminal as TerminalIcon, FolderGit2, ZoomIn, ZoomOut, Palette } from 'lucide-react';
import { TerminalView } from './TerminalView.js';
import { BroadcastBar } from './BroadcastBar.js';
import type { AgentProfile, AgentSession, SessionStatus, TerminalThemeName } from '../types/index.js';

const STATUS_BADGE: Record<SessionStatus, { label: string; classes: string }> = {
  starting: { label: 'STARTING', classes: 'text-slate-400 bg-slate-800/80' },
  idle: { label: 'IDLE', classes: 'text-cyber-neon bg-cyber-neon/10' },
  running: { label: 'WORKING', classes: 'text-cyber-accent bg-cyber-accent/15' },
  waiting_input: { label: 'WAITING INPUT', classes: 'text-cyber-warning bg-cyber-warning/20 animate-pulse' },
  settled: { label: 'SETTLED', classes: 'text-cyber-neon bg-cyber-neon/10' },
  exited: { label: 'EXITED', classes: 'text-cyber-danger bg-cyber-danger/15' },
};

interface TerminalCockpitProps {
  profiles: AgentProfile[];
  sessions: AgentSession[];
  workspacePath?: string;
  onSelectWorkspace?: () => void;
  onAddSession: (profileId: string) => void;
  onCloseSession: (sessionId: string) => void;
  onReorderSessions?: (fromIdx: number, toIdx: number) => void;
  onSessionStatusChange?: (sessionId: string, status: SessionStatus) => void;
  onBroadcast: (sessionIds: string[], text: string) => void;
}

export const TerminalCockpit: React.FC<TerminalCockpitProps> = ({
  profiles,
  sessions,
  workspacePath,
  onSelectWorkspace,
  onAddSession,
  onCloseSession,
  onReorderSessions,
  onSessionStatusChange,
  onBroadcast,
}) => {
  const [activeTabId, setActiveTabId] = useState<string>(sessions[0]?.id || '');
  const [layoutMode, setLayoutMode] = useState<'tabs' | 'split' | 'grid'>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('agent_orchestrator_cockpit_prefs') || '{}');
      return saved.layoutMode || 'split';
    } catch {
      return 'split';
    }
  });
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [maximizedSessionId, setMaximizedSessionId] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('agent_orchestrator_cockpit_prefs') || '{}');
      return saved.fontSize || 13;
    } catch {
      return 13;
    }
  });
  const [themeName, setThemeName] = useState<TerminalThemeName>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('agent_orchestrator_cockpit_prefs') || '{}');
      return saved.themeName || 'cyberpunk';
    } catch {
      return 'cyberpunk';
    }
  });
  const [splitRatio, setSplitRatio] = useState<number>(50);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem(
      'agent_orchestrator_cockpit_prefs',
      JSON.stringify({ layoutMode, fontSize, themeName })
    );
  }, [layoutMode, fontSize, themeName]);

  const handleStartSplitResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;

    const onMouseMove = (moveEvt: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((moveEvt.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.max(25, Math.min(75, pct)));
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  // If active tab was closed, pick the first available
  const currentActiveId = sessions.some((s) => s.id === activeTabId)
    ? activeTabId
    : sessions[0]?.id || '';

  // Reset maximized lane if that session was closed
  useEffect(() => {
    if (maximizedSessionId && !sessions.some((s) => s.id === maximizedSessionId)) {
      setMaximizedSessionId(null);
    }
  }, [sessions, maximizedSessionId]);

  // Hotkey support: Alt+1, Alt+2, Alt+3, Alt+4 to switch tabs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.shiftKey) {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= sessions.length) {
          e.preventDefault();
          setActiveTabId(sessions[num - 1].id);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sessions]);

  return (
    <div className="flex-1 flex flex-col h-full bg-cyber-950 overflow-hidden">
      {/* Top Cockpit Header Bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-cyber-900 border-b border-cyber-800 text-xs">
        {/* Tabs / Lanes Strip */}
        <div className="flex items-center gap-1 overflow-x-auto flex-1">
          {sessions.map((session, idx) => {
            const profile = profiles.find((p) => p.id === session.profileId);
            const isCurrent = session.id === currentActiveId;
            const statusBadge = STATUS_BADGE[session.status] || STATUS_BADGE.idle;

            return (
              <div
                key={session.id}
                draggable
                onDragStart={() => setDraggedIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedIdx !== null && draggedIdx !== idx) {
                    onReorderSessions?.(draggedIdx, idx);
                  }
                  setDraggedIdx(null);
                }}
                onClick={() => setActiveTabId(session.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded cursor-pointer transition select-none ${
                  isCurrent && layoutMode === 'tabs'
                    ? 'bg-cyber-800 text-slate-100 font-semibold border-b-2 border-cyber-accent'
                    : 'bg-cyber-950/60 hover:bg-cyber-800/50 text-slate-400'
                }`}
                title={`Press Alt+${idx + 1} to focus • Drag to reorder`}
              >
                <span className="text-[10px] font-mono text-slate-500 font-bold">
                  {idx + 1}
                </span>
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: profile?.color || '#00f0ff' }}
                />
                <span>{session.name}</span>
                {session.status === 'waiting_input' && (
                  <span className={`text-[9px] font-mono px-1 rounded ${statusBadge.classes}`}>
                    INPUT
                  </span>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseSession(session.id);
                  }}
                  className="hover:text-cyber-danger p-0.5 rounded transition"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          {/* Add Agent Session Button */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-cyber-800/80 hover:bg-cyber-700 text-slate-200 transition"
            >
              <Plus className="w-3.5 h-3.5 text-cyber-accent" />
              <span>Launch Agent</span>
            </button>

            {showProfileMenu && (
              <div className="absolute top-full left-0 mt-1 w-52 bg-cyber-900 border border-cyber-700 rounded shadow-xl py-1 z-50">
                <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Launch Profile Lane
                </div>
                {profiles.map((profile) => (
                  <button
                    key={profile.id}
                    onClick={() => {
                      onAddSession(profile.id);
                      setShowProfileMenu(false);
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-cyber-800 hover:text-cyber-accent flex items-center gap-2 transition"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: profile.color }}
                    />
                    <span>{profile.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Workspace Selector, Zoom, Theme & Layout Switcher */}
        <div className="flex items-center gap-2 ml-2">
          {onSelectWorkspace && (
            <button
              onClick={onSelectWorkspace}
              title={`Active Project Workspace: ${workspacePath || 'Default'}\nClick to change folder`}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-cyber-950 hover:bg-cyber-850 border border-cyber-800 hover:border-cyber-700 text-slate-300 text-[11px] transition max-w-[200px]"
            >
              <FolderGit2 className="w-3.5 h-3.5 text-cyber-accent shrink-0" />
              <span className="truncate">
                {workspacePath ? workspacePath.split(/[/\\]/).pop() : 'Select Folder'}
              </span>
            </button>
          )}

          {/* Terminal Zoom Controls */}
          <div className="flex items-center gap-0.5 bg-cyber-950 p-1 rounded border border-cyber-800">
            <button
              onClick={() => setFontSize((f) => Math.max(10, f - 1))}
              disabled={fontSize <= 10}
              title={`Zoom Out (Current: ${fontSize}px)`}
              className="p-1 rounded text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:hover:text-slate-400 transition"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-slate-400 px-1 select-none">
              {fontSize}px
            </span>
            <button
              onClick={() => setFontSize((f) => Math.min(20, f + 1))}
              disabled={fontSize >= 20}
              title={`Zoom In (Current: ${fontSize}px)`}
              className="p-1 rounded text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:hover:text-slate-400 transition"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Terminal Theme Dropdown */}
          <div className="flex items-center gap-1 bg-cyber-950 px-2 py-1 rounded border border-cyber-800">
            <Palette className="w-3.5 h-3.5 text-cyber-accent" />
            <select
              value={themeName}
              onChange={(e) => setThemeName(e.target.value as TerminalThemeName)}
              className="bg-transparent text-[11px] text-slate-300 outline-none cursor-pointer pr-1"
              title="Terminal Color Theme"
            >
              <option value="cyberpunk" className="bg-cyber-900 text-slate-200">Cyberpunk</option>
              <option value="tokyoNight" className="bg-cyber-900 text-slate-200">Tokyo Night</option>
              <option value="matrix" className="bg-cyber-900 text-slate-200">Matrix</option>
              <option value="monokai" className="bg-cyber-900 text-slate-200">Monokai</option>
            </select>
          </div>

          {/* Layout Mode Toggles */}
          <div className="flex items-center gap-1 bg-cyber-950 p-1 rounded border border-cyber-800">
            <button
              onClick={() => setLayoutMode('tabs')}
              title="Single Focus Tab"
              className={`p-1 rounded transition ${layoutMode === 'tabs' ? 'bg-cyber-800 text-cyber-accent' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setLayoutMode('split')}
              title="Side-by-Side Split"
              className={`p-1 rounded transition ${layoutMode === 'split' ? 'bg-cyber-800 text-cyber-accent' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setLayoutMode('grid')}
              title="2x2 Grid"
              className={`p-1 rounded transition ${layoutMode === 'grid' ? 'bg-cyber-800 text-cyber-accent' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Terminal Grid / Viewport */}
      <div className="flex-1 p-2 overflow-hidden">
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
            <TerminalIcon className="w-12 h-12 text-cyber-700" />
            <p className="text-sm">No active agent terminal sessions.</p>
            <button
              onClick={() => onAddSession(profiles[0]?.id || 'claude-personal')}
              className="px-4 py-2 bg-cyber-800 hover:bg-cyber-700 text-slate-200 text-xs font-semibold rounded flex items-center gap-2 border border-cyber-700 transition"
            >
              <Plus className="w-4 h-4 text-cyber-accent" />
              <span>Launch First Agent Lane</span>
            </button>
          </div>
        ) : maximizedSessionId && sessions.some((s) => s.id === maximizedSessionId) ? (
          (() => {
            const maxSession = sessions.find((s) => s.id === maximizedSessionId)!;
            return (
              <div className="w-full h-full flex flex-col">
                <div className="text-[11px] font-mono text-slate-400 bg-cyber-900 px-3 py-1.5 rounded-t border-t border-x border-cyber-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-cyber-accent animate-pulse" />
                    <span className="font-semibold text-slate-200">{maxSession.name}</span>
                    <span className="text-[10px] text-cyber-accent font-mono uppercase tracking-wide bg-cyber-950 px-1.5 py-0.5 rounded border border-cyber-800">
                      MAXIMIZED LANE
                    </span>
                  </div>
                  <button
                    onClick={() => setMaximizedSessionId(null)}
                    className="text-xs text-cyber-accent hover:underline flex items-center gap-1"
                  >
                    Restore View
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">
                  <TerminalView
                    sessionId={maxSession.id}
                    isActive={true}
                    fontSize={fontSize}
                    themeName={themeName}
                    isMaximized={true}
                    onToggleMaximize={() => setMaximizedSessionId(null)}
                  />
                </div>
              </div>
            );
          })()
        ) : layoutMode === 'tabs' ? (
          <div className="w-full h-full">
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`w-full h-full ${session.id === currentActiveId ? 'block' : 'hidden'}`}
              >
                <TerminalView
                  sessionId={session.id}
                  isActive={session.id === currentActiveId}
                  fontSize={fontSize}
                  themeName={themeName}
                  isMaximized={false}
                  onToggleMaximize={() => setMaximizedSessionId(session.id)}
                  onStatusChange={(st) => onSessionStatusChange?.(session.id, st)}
                />
              </div>
            ))}
          </div>
        ) : layoutMode === 'split' ? (
          <div ref={splitContainerRef} className="flex w-full h-full gap-1">
            {sessions.slice(0, 2).map((session, idx) => {
              const badge = STATUS_BADGE[session.status] || STATUS_BADGE.idle;
              const widthPct = sessions.length === 1 ? 100 : idx === 0 ? splitRatio : 100 - splitRatio;
              return (
                <React.Fragment key={session.id}>
                  <div
                    className="h-full flex flex-col min-w-0"
                    style={{ width: `${widthPct}%` }}
                  >
                    <div className="text-[11px] font-mono text-slate-400 bg-cyber-900 px-2 py-1 rounded-t border-t border-x border-cyber-800 flex items-center justify-between">
                      <span className="truncate">{session.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${badge.classes}`}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <TerminalView
                        sessionId={session.id}
                        isActive={true}
                        fontSize={fontSize}
                        themeName={themeName}
                        isMaximized={false}
                        onToggleMaximize={() => setMaximizedSessionId(session.id)}
                        onStatusChange={(st) => onSessionStatusChange?.(session.id, st)}
                      />
                    </div>
                  </div>
                  {idx === 0 && sessions.length > 1 && (
                    <div
                      onMouseDown={handleStartSplitResize}
                      title="Drag to resize split"
                      className="w-1.5 cursor-col-resize bg-cyber-800/60 hover:bg-cyber-accent/70 rounded transition shrink-0"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 grid-rows-2 gap-2 w-full h-full">
            {sessions.slice(0, 4).map((session) => {
              const badge = STATUS_BADGE[session.status] || STATUS_BADGE.idle;
              return (
                <div key={session.id} className="w-full h-full flex flex-col">
                  <div className="text-[11px] font-mono text-slate-400 bg-cyber-900 px-2 py-1 rounded-t border-t border-x border-cyber-800 flex items-center justify-between">
                    <span className="truncate">{session.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${badge.classes}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <TerminalView
                      sessionId={session.id}
                      isActive={true}
                      fontSize={fontSize}
                      themeName={themeName}
                      isMaximized={false}
                      onToggleMaximize={() => setMaximizedSessionId(session.id)}
                      onStatusChange={(st) => onSessionStatusChange?.(session.id, st)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Broadcast Bar at Bottom */}
      <BroadcastBar
        sessions={sessions}
        profiles={profiles}
        workspacePath={workspacePath}
        onBroadcast={onBroadcast}
      />
    </div>
  );
};
