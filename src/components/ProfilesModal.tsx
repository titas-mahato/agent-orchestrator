import React, { useState } from 'react';
import { X, Plus, Trash2, ShieldCheck, AlertCircle } from 'lucide-react';
import type { AgentProfile, AgentType } from '../types/index.js';
import { looksLikeSecretOrToken } from '../utils/redactor.js';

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
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleStartAdd = () => {
    setValidationError(null);
    setEditingProfile({
      id: `profile-${Date.now()}`,
      name: 'New Agent Account',
      agentType: 'claude',
      command: 'claude',
      quotaResetHours: 5,
      color: '#00f0ff',
    });
  };

  const handleSave = async () => {
    if (!editingProfile?.name?.trim() || !editingProfile?.id || !editingProfile?.command?.trim()) {
      setValidationError('Display name and executable command are required.');
      return;
    }
    const fields = [editingProfile.name, editingProfile.command, editingProfile.configDir || ''];
    if (fields.some((f) => looksLikeSecretOrToken(f))) {
      setValidationError(
        'Token-shaped input rejected. Never store API keys here — only commands, flags, and folder paths.'
      );
      return;
    }

    setValidationError(null);
    await onSaveProfile(editingProfile as AgentProfile);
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
              Agent Profiles &amp; Environment-Folder Separation
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Each profile sets an isolated config folder (<code className="text-cyber-accent">CLAUDE_CONFIG_DIR</code>, <code className="text-cyber-accent">CODEX_HOME</code>, etc.). This is folder separation, not OS/container isolation.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profiles List / Form */}
        <div className="flex-1 overflow-y-auto py-4 flex flex-col gap-3">
          {validationError && (
            <div className="px-3 py-2 rounded bg-cyber-danger/10 border border-cyber-danger/40 text-cyber-danger text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}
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
