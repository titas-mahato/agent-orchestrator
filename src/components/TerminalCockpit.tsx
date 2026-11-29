import React, { useState, useEffect } from 'react';
import { Plus, X, LayoutGrid, Columns, Monitor, Terminal as TerminalIcon, FolderGit2, ZoomIn, ZoomOut, Palette } from 'lucide-react';
import { TerminalView } from './TerminalView.js';
import { BroadcastBar } from './BroadcastBar.js';
import type { AgentProfile, AgentSession, TerminalThemeName } from '../types/index.js';

interface TerminalCockpitProps {
  profiles: AgentProfile[];
  sessions: AgentSession[];
  workspacePath?: string;
  onSelectWorkspace?: () => void;
  onAddSession: (profileId: string) => void;
  onCloseSession: (sessionId: string) => void;
  onBroadcast: (sessionIds: string[], text: string) => void;
}

export const TerminalCockpit: React.FC<TerminalCockpitProps> = ({
  profiles,
  sessions,
  workspacePath,
  onSelectWorkspace,
  onAddSession,
  onCloseSession,
  onBroadcast,
}) => {
  const [activeTabId, setActiveTabId] = useState<string>(sessions[0]?.id || '');
  const [layoutMode, setLayoutMode] = useState<'tabs' | 'split' | 'grid'>('split');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [maximizedSessionId, setMaximizedSessionId] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<number>(13);
  const [themeName, setThemeName] = useState<TerminalThemeName>('cyberpunk');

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

            return (
              <div
                key={session.id}
                onClick={() => setActiveTabId(session.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded cursor-pointer transition select-none ${
                  isCurrent && layoutMode === 'tabs'
                    ? 'bg-cyber-800 text-slate-100 font-semibold border-b-2 border-cyber-accent'
                    : 'bg-cyber-950/60 hover:bg-cyber-800/50 text-slate-400'
                }`}
                title={`Press Alt+${idx + 1} to focus`}
              >
                <span className="text-[10px] font-mono text-slate-500 font-bold">
                  {idx + 1}
                </span>
                <span
                  className="w-2 h-2 rounded-full inline-block animate-pulse"
                  style={{ backgroundColor: profile?.color || '#00f0ff' }}
                />
                <span>{session.name}</span>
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
                />
              </div>
            ))}
          </div>
        ) : layoutMode === 'split' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full h-full">
            {sessions.slice(0, 2).map((session) => (
              <div key={session.id} className="w-full h-full flex flex-col">
                <div className="text-[11px] font-mono text-slate-400 bg-cyber-900 px-2 py-1 rounded-t border-t border-x border-cyber-800 flex items-center justify-between">
                  <span>{session.name}</span>
                  <span className="text-[10px] text-cyber-neon">LIVE PTY</span>
                </div>
                <div className="flex-1 overflow-hidden">
                  <TerminalView
                    sessionId={session.id}
                    isActive={true}
                    fontSize={fontSize}
                    themeName={themeName}
                    isMaximized={false}
                    onToggleMaximize={() => setMaximizedSessionId(session.id)}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 grid-rows-2 gap-2 w-full h-full">
            {sessions.slice(0, 4).map((session) => (
              <div key={session.id} className="w-full h-full flex flex-col">
                <div className="text-[11px] font-mono text-slate-400 bg-cyber-900 px-2 py-1 rounded-t border-t border-x border-cyber-800 flex items-center justify-between">
                  <span>{session.name}</span>
                  <span className="text-[10px] text-cyber-neon">LIVE PTY</span>
                </div>
                <div className="flex-1 overflow-hidden">
                  <TerminalView
                    sessionId={session.id}
                    isActive={true}
                    fontSize={fontSize}
                    themeName={themeName}
                    isMaximized={false}
                    onToggleMaximize={() => setMaximizedSessionId(session.id)}
                  />
                </div>
              </div>
            ))}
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
