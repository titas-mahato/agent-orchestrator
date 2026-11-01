import React, { useState, useEffect } from 'react';
import { Send, CheckSquare, Square, Zap, BookmarkPlus, Sparkles, History as HistoryIcon } from 'lucide-react';
import type { AgentSession, AgentProfile, PromptPreset } from '../types/index.js';

const DEFAULT_PRESETS: PromptPreset[] = [
  {
    id: 'review',
    label: '🔍 Code Review',
    prompt: 'Review the code for logical bugs, edge cases, and security vulnerabilities.',
    category: 'review',
  },
  {
    id: 'tests',
    label: '🧪 Unit Tests',
    prompt: 'Generate comprehensive unit tests covering happy paths, edge cases, and error handling.',
    category: 'tests',
  },
  {
    id: 'optimize',
    label: '⚡ Optimize',
    prompt: 'Analyze performance bottlenecks and suggest computational optimizations.',
    category: 'perf',
  },
  {
    id: 'debug',
    label: '🐛 Debug Error',
    prompt: 'Investigate this error trace, diagnose the root cause, and propose a minimal fix.',
    category: 'debug',
  },
];

interface BroadcastBarProps {
  sessions: AgentSession[];
  profiles: AgentProfile[];
  onBroadcast: (sessionIds: string[], text: string) => void;
}

export const BroadcastBar: React.FC<BroadcastBarProps> = ({ sessions, profiles, onBroadcast }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [promptText, setPromptText] = useState('');
  const [promptHistory, setPromptHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [customPresets, setCustomPresets] = useState<PromptPreset[]>(() => {
    try {
      const saved = localStorage.getItem('agent_orchestrator_presets');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Keep all sessions selected by default if none explicitly picked
  const effectiveSelected = selectedIds.length > 0 ? selectedIds : sessions.map((s) => s.id);

  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const selectAll = () => {
    setSelectedIds(sessions.map((s) => s.id));
  };

  const handleSend = () => {
    if (!promptText.trim()) return;
    onBroadcast(effectiveSelected, promptText);

    // Save to history
    setPromptHistory((prev) => [promptText, ...prev.slice(0, 20)]);
    setHistoryIndex(-1);
    setPromptText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    } else if (e.key === 'ArrowUp' && (promptText === '' || historyIndex >= 0)) {
      e.preventDefault();
      if (promptHistory.length > 0 && historyIndex < promptHistory.length - 1) {
        const nextIdx = historyIndex + 1;
        setHistoryIndex(nextIdx);
        setPromptText(promptHistory[nextIdx]);
      }
    } else if (e.key === 'ArrowDown' && historyIndex >= 0) {
      e.preventDefault();
      if (historyIndex > 0) {
        const prevIdx = historyIndex - 1;
        setHistoryIndex(prevIdx);
        setPromptText(promptHistory[prevIdx]);
      } else {
        setHistoryIndex(-1);
        setPromptText('');
      }
    }
  };

  const handleSavePreset = () => {
    if (!promptText.trim()) return;
    const label = prompt('Enter a short label for this preset:', promptText.slice(0, 20));
    if (!label) return;

    const newPreset: PromptPreset = {
      id: `custom-${Date.now()}`,
      label: `⭐ ${label}`,
      prompt: promptText.trim(),
      category: 'custom',
    };

    const updated = [...customPresets, newPreset];
    setCustomPresets(updated);
    localStorage.setItem('agent_orchestrator_presets', JSON.stringify(updated));
  };

  if (sessions.length === 0) return null;

  return (
    <div className="bg-cyber-900 border-t border-cyber-800 p-3 flex flex-col gap-2 shadow-2xl">
      {/* Quick Prompt Presets Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px]">
        <span className="text-slate-400 font-medium flex items-center gap-1 shrink-0">
          <Sparkles className="w-3 h-3 text-cyber-accent" />
          Presets:
        </span>

        {DEFAULT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => setPromptText(preset.prompt)}
            className="px-2 py-0.5 rounded bg-cyber-950/70 hover:bg-cyber-800 border border-cyber-800 hover:border-cyber-700 text-slate-300 transition shrink-0"
          >
            {preset.label}
          </button>
        ))}

        {customPresets.map((preset) => (
          <button
            key={preset.id}
            onClick={() => setPromptText(preset.prompt)}
            className="px-2 py-0.5 rounded bg-cyber-950/70 hover:bg-cyber-800 border border-cyber-accent/40 text-cyber-accent transition shrink-0"
          >
            {preset.label}
          </button>
        ))}

        {promptText.trim().length > 0 && (
          <button
            onClick={handleSavePreset}
            title="Save current prompt as custom preset"
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyber-850 hover:bg-cyber-800 text-slate-300 hover:text-cyber-accent border border-cyber-700/60 transition shrink-0 ml-auto"
          >
            <BookmarkPlus className="w-3 h-3 text-cyber-accent" />
            <span>Save Preset</span>
          </button>
        )}
      </div>

      {/* Target Selection Strip */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2 overflow-x-auto py-1">
          <span className="font-semibold text-slate-300 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-cyber-accent" />
            Broadcast To:
          </span>

          <button
            onClick={selectAll}
            className="px-2 py-0.5 rounded bg-cyber-800 hover:bg-cyber-700 text-slate-300 transition"
          >
            All ({sessions.length})
          </button>

          {sessions.map((session) => {
            const profile = profiles.find((p) => p.id === session.profileId);
            const isChecked = effectiveSelected.includes(session.id);

            return (
              <button
                key={session.id}
                onClick={() => toggleSelect(session.id)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded border transition ${
                  isChecked
                    ? 'bg-cyber-800/80 border-cyber-accent/50 text-slate-100'
                    : 'bg-cyber-950/60 border-cyber-800 text-slate-500'
                }`}
              >
                {isChecked ? (
                  <CheckSquare className="w-3.5 h-3.5 text-cyber-accent" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: profile?.color || '#00f0ff' }}
                />
                <span>{session.name}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-500 hidden sm:inline">
          <kbd className="px-1 py-0.5 bg-cyber-800 rounded text-slate-300 font-mono">↑ / ↓</kbd> for history &bull; <kbd className="px-1 py-0.5 bg-cyber-800 rounded text-slate-300 font-mono">Enter</kbd> to broadcast
        </span>
      </div>

      {/* Input box and Send button */}
      <div className="flex items-end gap-2">
        <textarea
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Broadcast prompt to selected agent lanes..."
          rows={1}
          className="flex-1 bg-cyber-950 border border-cyber-700 focus:border-cyber-accent rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none font-mono"
        />

        <button
          onClick={handleSend}
          disabled={!promptText.trim()}
          className="px-4 py-2 bg-cyber-accent hover:bg-cyan-400 disabled:opacity-40 disabled:hover:bg-cyber-accent text-cyber-950 font-semibold text-sm rounded flex items-center gap-1.5 transition shadow-[0_0_15px_rgba(0,240,255,0.3)]"
        >
          <Send className="w-4 h-4" />
          <span>Broadcast</span>
        </button>
      </div>
    </div>
  );
};
