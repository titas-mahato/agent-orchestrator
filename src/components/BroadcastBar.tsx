import React, { useState } from 'react';
import { Send, CheckSquare, Square, Zap } from 'lucide-react';
import type { AgentSession, AgentProfile } from '../types/index.js';

interface BroadcastBarProps {
  sessions: AgentSession[];
  profiles: AgentProfile[];
  onBroadcast: (sessionIds: string[], text: string) => void;
}

export const BroadcastBar: React.FC<BroadcastBarProps> = ({ sessions, profiles, onBroadcast }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [promptText, setPromptText] = useState('');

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
    setPromptText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (sessions.length === 0) return null;

  return (
    <div className="bg-cyber-900 border-t border-cyber-800 p-3 flex flex-col gap-2 shadow-2xl">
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
          Press <kbd className="px-1 py-0.5 bg-cyber-800 rounded text-slate-300 font-mono">Enter</kbd> to broadcast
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
