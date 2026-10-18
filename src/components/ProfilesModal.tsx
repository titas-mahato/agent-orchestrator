import React, { useState } from 'react';
import { X, Plus, Trash2, Key, Folder, ShieldCheck } from 'lucide-react';
import type { AgentProfile, AgentType } from '../types/index.js';

interface ProfilesModalProps {
  profiles: AgentProfile[];
  isOpen: boolean;
  onClose: () => void;
  onSaveProfile: (profile: AgentProfile) => void;
  onDeleteProfile: (id: string) => void;
}

export const ProfilesModal: React.FC<ProfilesModalProps> = ({
  profiles,
  isOpen,
  onClose,
  onSaveProfile,
  onDeleteProfile,
}) => {
  const [editingProfile, setEditingProfile] = useState<Partial<AgentProfile> | null>(null);

  if (!isOpen) return null;

  const handleStartAdd = () => {
    setEditingProfile({
      id: `profile-${Date.now()}`,
      name: 'New Agent Account',
      agentType: 'claude',
      command: 'claude',
      quotaResetHours: 5,
      color: '#00f0ff',
    });
  };

  const handleSave = () => {
    if (!editingProfile?.name || !editingProfile?.id) return;
    onSaveProfile(editingProfile as AgentProfile);
    setEditingProfile(null);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-cyber-900 border border-cyber-700 rounded-xl max-w-2xl w-full p-6 shadow-2xl flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-cyber-800">
          <div>
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-cyber-accent" />
              Agent Profiles & Multi-Account Sandbox
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Each profile runs inside an isolated config directory so tokens never collide.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profiles List / Form */}
        <div className="flex-1 overflow-y-auto py-4 flex flex-col gap-3">
          {editingProfile ? (
            <div className="bg-cyber-950 p-4 rounded-lg border border-cyber-700 flex flex-col gap-3 text-xs">
              <h3 className="font-semibold text-slate-200 text-sm">Configure Account Profile</h3>

              <div>
                <label className="text-slate-400 block mb-1">Display Name:</label>
                <input
                  type="text"
                  value={editingProfile.name || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, name: e.target.value })}
                  className="w-full bg-cyber-900 border border-cyber-700 rounded px-3 py-1.5 text-slate-100 focus:outline-none focus:border-cyber-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Agent CLI Type:</label>
                  <select
                    value={editingProfile.agentType || 'claude'}
                    onChange={(e) =>
                      setEditingProfile({
                        ...editingProfile,
                        agentType: e.target.value as AgentType,
                        command: e.target.value === 'shell' ? 'powershell.exe' : e.target.value,
                      })
                    }
                    className="w-full bg-cyber-900 border border-cyber-700 rounded px-3 py-1.5 text-slate-100 focus:outline-none"
                  >
                    <option value="claude">Claude Code (Anthropic)</option>
                    <option value="codex">OpenAI Codex / CLI</option>
                    <option value="gemini">Google Gemini CLI</option>
                    <option value="grok">Grok CLI</option>
                    <option value="shell">Native PowerShell / Bash</option>
                    <option value="custom">Custom Agent Command</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Executable Command:</label>
                  <input
                    type="text"
                    value={editingProfile.command || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, command: e.target.value })}
                    className="w-full bg-cyber-900 border border-cyber-700 rounded px-3 py-1.5 text-slate-100 font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Quota Rolling Window (Hours):</label>
                  <input
                    type="number"
                    value={editingProfile.quotaResetHours ?? 5}
                    onChange={(e) =>
                      setEditingProfile({ ...editingProfile, quotaResetHours: Number(e.target.value) })
                    }
                    className="w-full bg-cyber-900 border border-cyber-700 rounded px-3 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Badge Color:</label>
                  <input
                    type="color"
                    value={editingProfile.color || '#00f0ff'}
                    onChange={(e) => setEditingProfile({ ...editingProfile, color: e.target.value })}
                    className="w-full h-8 bg-cyber-900 border border-cyber-700 rounded p-1 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-2">
                <button
                  onClick={() => setEditingProfile(null)}
                  className="px-3 py-1.5 rounded bg-cyber-800 hover:bg-cyber-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  className="px-4 py-1.5 rounded bg-cyber-accent text-cyber-950 font-semibold hover:bg-cyan-400"
                >
                  Save Profile
                </button>
              </div>
            </div>
          ) : (
            <>
              {profiles.map((profile) => (
                <div
                  key={profile.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-cyber-950 border border-cyber-800 hover:border-cyber-700 transition"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: profile.color }}
                    />
                    <div>
                      <h4 className="text-sm font-semibold text-slate-200">{profile.name}</h4>
                      <p className="text-[11px] text-slate-400 font-mono">
                        Command: {profile.command} &bull; Type: {profile.agentType} &bull; Window:{' '}
                        {profile.quotaResetHours}h
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditingProfile(profile)}
                      className="px-2.5 py-1 text-xs text-slate-300 hover:text-cyber-accent bg-cyber-900 rounded border border-cyber-800 hover:border-cyber-700"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => onDeleteProfile(profile.id)}
                      className="p-1 text-slate-500 hover:text-cyber-danger transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                onClick={handleStartAdd}
                className="mt-2 py-2.5 px-4 rounded-lg border border-dashed border-cyber-700 hover:border-cyber-accent text-slate-300 hover:text-cyber-accent flex items-center justify-center gap-2 text-xs transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Another Account Profile</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
