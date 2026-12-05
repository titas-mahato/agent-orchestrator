import React, { useState } from 'react';
import {
  X,
  GitBranch,
  FileDiff,
  Check,
  Trash2,
  GitMerge,
  AlertCircle,
} from 'lucide-react';
import type { AgentProfile, LaneDiffSummary, WorktreeFileDiff } from '../types/index.js';

interface DiffCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  laneDiffs: Record<string, LaneDiffSummary>;
  profiles: AgentProfile[];
  workspacePath?: string;
}

const renderDiffLines = (diff: string) => {
  if (!diff.trim()) {
    return <span className="text-slate-500 italic">No line diff available.</span>;
  }

  return diff.split(/\r?\n/).map((line, idx) => {
    let colorClass = 'text-slate-300';
    if (line.startsWith('+') && !line.startsWith('+++')) {
      colorClass = 'text-cyber-neon bg-cyber-neon/10';
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      colorClass = 'text-cyber-danger bg-cyber-danger/10';
    } else if (line.startsWith('@@')) {
      colorClass = 'text-cyber-accent bg-cyber-accent/10';
    }
    return (
      <div key={idx} className={`px-2 ${colorClass}`}>
        {line || ' '}
      </div>
    );
  });
};

export const DiffCompareModal: React.FC<DiffCompareModalProps> = ({
  isOpen,
  onClose,
  laneDiffs,
  profiles,
  workspacePath,
}) => {
  const laneIds = Object.keys(laneDiffs);
  const [leftLaneId, setLeftLaneId] = useState<string>(laneIds[0] || '');
  const [rightLaneId, setRightLaneId] = useState<string>(laneIds[1] || laneIds[0] || '');
  const [selectedFiles, setSelectedFiles] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [cleaning, setCleaning] = useState(false);

  if (!isOpen || laneIds.length === 0) return null;

  const getProfileName = (id: string) =>
    profiles.find((p) => p.id === id)?.name || id;

  const handleApply = async (lane: LaneDiffSummary, filePath?: string) => {
    if (!workspacePath) {
      setFeedback({ ok: false, message: 'No target workspace folder selected.' });
      return;
    }
    const res = await (window as any).electronAPI?.applyWorktreePatch({
      worktreePath: lane.worktreePath,
      targetWorkspace: workspacePath,
      filePath,
    });
    if (res) {
      setFeedback(res);
    }
  };

  const handleCleanupAll = async () => {
    if (!workspacePath) return;
    setCleaning(true);
    try {
      const worktrees = Object.values(laneDiffs).map((d) => ({
        worktreePath: d.worktreePath,
        branchName: d.branchName,
      }));
      await (window as any).electronAPI?.cleanupWorktrees({
        workspacePath,
        worktrees,
      });
      setFeedback({ ok: true, message: 'Cleaned up all temporary lane worktrees and branches.' });
    } finally {
      setCleaning(false);
    }
  };

  const renderLanePane = (laneId: string, onSelectLane: (id: string) => void) => {
    const lane = laneDiffs[laneId];
    if (!lane) return null;

    const activeFilePath = selectedFiles[laneId] || lane.files[0]?.path || '';
    const activeFile: WorktreeFileDiff | undefined =
      lane.files.find((f) => f.path === activeFilePath) || lane.files[0];

    return (
      <div className="flex-1 flex flex-col bg-cyber-950 border border-cyber-800 rounded-lg overflow-hidden min-w-0">
        {/* Lane Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-cyber-900 border-b border-cyber-800 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <GitBranch className="w-3.5 h-3.5 text-cyber-accent shrink-0" />
            <select
              value={laneId}
              onChange={(e) => onSelectLane(e.target.value)}
              className="bg-cyber-950 border border-cyber-700 rounded px-2 py-1 text-slate-100 text-xs focus:outline-none"
            >
              {laneIds.map((id) => (
                <option key={id} value={id}>
                  {getProfileName(id)} ({laneDiffs[id].files.length} files)
                </option>
              ))}
            </select>
            <span className="text-[10px] font-mono text-slate-500 truncate">
              {lane.branchName}
            </span>
          </div>

          <button
            onClick={() => handleApply(lane)}
            disabled={lane.files.length === 0}
            className="px-2.5 py-1 rounded bg-cyber-neon/20 hover:bg-cyber-neon/30 disabled:opacity-40 text-cyber-neon border border-cyber-neon/40 font-semibold flex items-center gap-1 transition shrink-0"
          >
            <GitMerge className="w-3.5 h-3.5" />
            <span>Merge Lane</span>
          </button>
        </div>

        {lane.files.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500">
            No file edits detected in this lane&apos;s worktree.
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Changed Files Strip */}
            <div className="flex items-center gap-1.5 px-3 py-2 border-b border-cyber-800 overflow-x-auto text-[11px]">
              {lane.files.map((file) => {
                const isActive = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    onClick={() => setSelectedFiles({ ...selectedFiles, [laneId]: file.path })}
                    className={`px-2 py-1 rounded font-mono flex items-center gap-1.5 shrink-0 border transition ${
                      isActive
                        ? 'bg-cyber-800 border-cyber-accent text-slate-100'
                        : 'bg-cyber-900 border-cyber-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileDiff className="w-3 h-3 text-cyber-accent" />
                    <span>{file.path}</span>
                    <span className="text-cyber-neon">+{file.additions}</span>
                    <span className="text-cyber-danger">-{file.deletions}</span>
                  </button>
                );
              })}
            </div>

            {/* File Diff Body */}
            {activeFile && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex items-center justify-between px-3 py-1.5 bg-cyber-900/50 border-b border-cyber-800/70 text-[11px]">
                  <span className="font-mono text-slate-300">
                    {activeFile.path} ({activeFile.status})
                  </span>
                  <button
                    onClick={() => handleApply(lane, activeFile.path)}
                    className="px-2 py-0.5 rounded bg-cyber-800 hover:bg-cyber-700 text-cyber-accent border border-cyber-700 transition"
                  >
                    Apply File
                  </button>
                </div>
                <div className="flex-1 overflow-auto font-mono text-[11px] leading-relaxed py-2">
                  {renderDiffLines(activeFile.diff)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-cyber-900 border border-cyber-700 rounded-xl w-full max-w-6xl h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-cyber-800">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <GitMerge className="w-5 h-5 text-cyber-accent" />
              Side-by-Side Worktree Diff Comparison
            </h2>
            <p className="text-xs text-slate-400">
              Compare isolated edits from each agent lane and merge the best changes into your workspace.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCleanupAll}
              disabled={cleaning || !workspacePath}
              className="px-3 py-1.5 rounded bg-cyber-850 hover:bg-cyber-800 text-slate-300 hover:text-cyber-warning border border-cyber-700 text-xs flex items-center gap-1.5 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{cleaning ? 'Cleaning...' : 'Cleanup Worktrees'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-200 rounded hover:bg-cyber-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-5 mt-3 px-3 py-2 rounded border text-xs flex items-center gap-2 ${
              feedback.ok
                ? 'bg-cyber-neon/10 border-cyber-neon/40 text-cyber-neon'
                : 'bg-cyber-danger/10 border-cyber-danger/40 text-cyber-danger'
            }`}
          >
            {feedback.ok ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Side-by-side Panes */}
        <div className="flex-1 p-4 flex flex-col md:flex-row gap-3 overflow-hidden">
          {renderLanePane(leftLaneId, setLeftLaneId)}
          {laneIds.length > 1 && renderLanePane(rightLaneId, setRightLaneId)}
        </div>
      </div>
    </div>
  );
};
