import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Terminal,
  Workflow,
  Timer,
  History,
  Shield,
  FolderGit2,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import type { AgentProfile } from '../types/index.js';

export interface CommandItem {
  id: string;
  category: 'Navigation' | 'Agents' | 'Pipelines' | 'Workspace';
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: AgentProfile[];
  onSelectTab: (tab: 'cockpit' | 'pipelines' | 'quotas' | 'history') => void;
  onOpenProfiles: () => void;
  onSelectWorkspace: () => void;
  onLaunchAgent: (profileId: string) => void;
  onClearAllSessions: () => void;
  workspacePath: string;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  profiles,
  onSelectTab,
  onOpenProfiles,
  onSelectWorkspace,
  onLaunchAgent,
  onClearAllSessions,
  workspacePath,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const commands: CommandItem[] = [
    // Navigation
    {
      id: 'nav-cockpit',
      category: 'Navigation',
      title: 'Go to Terminal Cockpit',
      subtitle: 'Split-screen multi-agent terminal viewport',
      icon: Terminal,
      action: () => onSelectTab('cockpit'),
    },
    {
      id: 'nav-pipelines',
      category: 'Navigation',
      title: 'Go to Pipelines',
      subtitle: '3-stage visual agent consensus runner',
      icon: Workflow,
      action: () => onSelectTab('pipelines'),
    },
    {
      id: 'nav-quotas',
      category: 'Navigation',
      title: 'Go to Quota Radar',
      subtitle: '5-hour rolling limits and pre-warm timer',
      icon: Timer,
      action: () => onSelectTab('quotas'),
    },
    {
      id: 'nav-history',
      category: 'Navigation',
      title: 'Go to Run History',
      subtitle: 'Audit logs and past execution telemetry',
      icon: History,
      action: () => onSelectTab('history'),
    },
    {
      id: 'nav-profiles',
      category: 'Navigation',
      title: 'Manage Agent Profiles',
      subtitle: 'Configure sandboxed environments and credentials',
      icon: Shield,
      action: onOpenProfiles,
    },

    // Workspace
    {
      id: 'ws-select',
      category: 'Workspace',
      title: 'Change Project Workspace Directory',
      subtitle: workspacePath ? `Current: ${workspacePath}` : 'Select a local repo/folder',
      icon: FolderGit2,
      action: onSelectWorkspace,
    },

    // Agent launches
    ...profiles.map((p) => ({
      id: `agent-launch-${p.id}`,
      category: 'Agents' as const,
      title: `Launch ${p.name}`,
      subtitle: `Spawn ${p.command} in current workspace`,
      icon: Zap,
      action: () => {
        onSelectTab('cockpit');
        onLaunchAgent(p.id);
      },
    })),

    // Fast actions
    {
      id: 'action-clear-all',
      category: 'Agents',
      title: 'Close All Active Terminal Sessions',
      subtitle: 'Kill all running process trees cleanly',
      icon: Trash2,
      action: onClearAllSessions,
    },
    {
      id: 'quick-pipe-sec',
      category: 'Pipelines',
      title: 'Run Security & Vulnerability Audit',
      subtitle: 'Broadcast CVE and security checks across agent lanes',
      icon: Sparkles,
      action: () => onSelectTab('pipelines'),
    },
  ];

  const filtered = commands.filter((c) => {
    const q = query.toLowerCase();
    return c.title.toLowerCase().includes(q) || (c.subtitle && c.subtitle.toLowerCase().includes(q)) || c.category.toLowerCase().includes(q);
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filtered.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filtered.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].action();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-start justify-center pt-20 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-cyber-900 border border-cyber-700/80 rounded-xl shadow-2xl max-w-xl w-full overflow-hidden flex flex-col"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-cyber-800 bg-cyber-950/60">
          <Search className="w-4 h-4 text-cyber-accent shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, agent, or action... (Esc to close)"
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-cyber-800 text-[10px] text-slate-400 font-mono">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 flex flex-col gap-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No matching actions found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between text-xs transition ${
                    isSelected
                      ? 'bg-cyber-800 text-slate-100 shadow'
                      : 'text-slate-300 hover:bg-cyber-850'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-1.5 rounded ${
                        isSelected
                          ? 'bg-cyber-accent/20 text-cyber-accent'
                          : 'bg-cyber-950 text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-semibold">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-slate-400 truncate max-w-sm">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 border-t border-cyber-800 bg-cyber-950/40 text-[10px] text-slate-500 flex items-center justify-between">
          <span>Navigate with <kbd className="px-1 bg-cyber-800 rounded">↑</kbd> <kbd className="px-1 bg-cyber-800 rounded">↓</kbd></span>
          <span>Select with <kbd className="px-1 bg-cyber-800 rounded">Enter</kbd></span>
        </div>
      </div>
    </div>
  );
};
