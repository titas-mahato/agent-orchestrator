import { contextBridge, ipcRenderer } from 'electron';
import type { AgentProfile, Pipeline, PipelineLaneStatus } from '../src/types/index.js';

export interface ElectronAPI {
  // PTY
  createSession: (options: { id: string; profileId: string; cols?: number; rows?: number; cwd?: string }) => Promise<boolean>;
  writeSession: (id: string, data: string) => void;
  resizeSession: (id: string, cols: number, rows: number) => void;
  killSession: (id: string) => void;
  onSessionData: (callback: (event: { id: string; data: string }) => void) => () => void;
  onSessionExit: (callback: (event: { id: string; exitCode: number }) => void) => () => void;

  // Workspace & Dialogs
  selectWorkspaceDirectory: () => Promise<string | null>;
  exportSessionLog: (sessionId: string, content: string) => Promise<boolean>;
  sendNotification: (options: { title: string; body: string }) => void;

  // Profiles
  getProfiles: () => Promise<AgentProfile[]>;
  saveProfile: (profile: AgentProfile) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;

  // Quotas & Scheduling
  getQuotaCountdowns: () => Promise<any[]>;
  prewarmProfile: (profileId: string) => Promise<boolean>;
  getQuotaSchedules: () => Promise<Record<string, any>>;
  setQuotaSchedule: (profileId: string, enabled: boolean, time: string) => Promise<void>;
  getMissedPrewarms: () => Promise<any[]>;
  dismissMissedPrewarm: (profileId: string) => Promise<void>;
  catchUpPrewarm: (profileId: string) => Promise<boolean>;

  // Pipelines & Worktrees
  runPipeline: (pipeline: Pipeline) => Promise<boolean>;
  cancelPipeline: () => Promise<boolean>;
  getRunHistory: () => Promise<any[]>;
  applyWorktreePatch: (options: {
    worktreePath: string;
    targetWorkspace: string;
    filePath?: string;
  }) => Promise<{ ok: boolean; message: string }>;
  cleanupWorktrees: (options: {
    workspacePath: string;
    worktrees: Array<{ worktreePath: string; branchName: string }>;
  }) => Promise<void>;
  onPipelineProgress: (callback: (data: any) => void) => () => void;
  onPipelineLaneStatus: (
    callback: (data: { lanes: Record<string, PipelineLaneStatus> }) => void
  ) => () => void;
}

const api: ElectronAPI = {
  createSession: (options) => ipcRenderer.invoke('pty:create', options),
  writeSession: (id, data) => ipcRenderer.send('pty:write', { id, data }),
  resizeSession: (id, cols, rows) => ipcRenderer.send('pty:resize', { id, cols, rows }),
  killSession: (id) => ipcRenderer.send('pty:kill', { id }),

  selectWorkspaceDirectory: () => ipcRenderer.invoke('dialog:open-directory'),
  exportSessionLog: (sessionId, content) => ipcRenderer.invoke('session:export-log', { sessionId, content }),
  sendNotification: (options) => ipcRenderer.send('notify:send', options),

  onSessionData: (callback) => {
    const handler = (_: any, data: any) => callback(data);
    ipcRenderer.on('pty:data', handler);
    return () => ipcRenderer.removeListener('pty:data', handler);
  },

  onSessionExit: (callback) => {
    const handler = (_: any, data: any) => callback(data);
    ipcRenderer.on('pty:exit', handler);
    return () => ipcRenderer.removeListener('pty:exit', handler);
  },

  getProfiles: () => ipcRenderer.invoke('profiles:get'),
  saveProfile: (profile) => ipcRenderer.invoke('profiles:save', profile),
  deleteProfile: (id) => ipcRenderer.invoke('profiles:delete', id),

  getQuotaCountdowns: () => ipcRenderer.invoke('quota:get'),
  prewarmProfile: (profileId) => ipcRenderer.invoke('quota:prewarm', profileId),
  getQuotaSchedules: () => ipcRenderer.invoke('quota:schedules:get'),
  setQuotaSchedule: (profileId, enabled, time) =>
    ipcRenderer.invoke('quota:schedules:set', { profileId, enabled, time }),
  getMissedPrewarms: () => ipcRenderer.invoke('quota:missed:get'),
  dismissMissedPrewarm: (profileId) => ipcRenderer.invoke('quota:missed:dismiss', profileId),
  catchUpPrewarm: (profileId) => ipcRenderer.invoke('quota:missed:catchup', profileId),

  runPipeline: (pipeline) => ipcRenderer.invoke('pipeline:run', pipeline),
  cancelPipeline: () => ipcRenderer.invoke('pipeline:cancel'),
  getRunHistory: () => ipcRenderer.invoke('pipeline:history'),
  applyWorktreePatch: (options) => ipcRenderer.invoke('worktree:apply-patch', options),
  cleanupWorktrees: (options) => ipcRenderer.invoke('worktree:cleanup', options),

  onPipelineProgress: (callback) => {
    const handler = (_: any, data: any) => callback(data);
    ipcRenderer.on('pipeline:progress', handler);
    return () => ipcRenderer.removeListener('pipeline:progress', handler);
  },

  onPipelineLaneStatus: (callback) => {
    const handler = (_: any, data: any) => callback(data);
    ipcRenderer.on('pipeline:lane-status', handler);
    return () => ipcRenderer.removeListener('pipeline:lane-status', handler);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
