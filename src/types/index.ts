export type AgentType = 'claude' | 'codex' | 'gemini' | 'grok' | 'custom' | 'shell';

export interface AgentProfile {
  id: string;
  name: string;
  agentType: AgentType;
  command: string; // e.g. "claude", "codex", "powershell.exe"
  args?: string[];
  configDir?: string; // Isolated config folder for multi-account sandboxing
  quotaResetHours: number; // e.g. 5 for Claude
  lastPingTimestamp?: number;
  color: string;
}

export type SessionStatus = 'starting' | 'idle' | 'running' | 'waiting_input' | 'settled' | 'exited';

export interface AgentSession {
  id: string;
  profileId: string;
  name: string;
  status: SessionStatus;
  startedAt: number;
  lastOutputAt: number;
}

export type LaneState = 'waiting' | 'working' | 'done' | 'failed' | 'exited_early';

export type PartialFailurePolicy = 'stop' | 'continue_available' | 'retry_failed';

export interface PipelineLaneStatus {
  profileId: string;
  state: LaneState;
  startedAt?: number;
  finishedAt?: number;
  error?: string;
  markerMatched?: boolean;
}

export interface PipelineStage {
  id: string;
  type: 'fan_out' | 'join_barrier' | 'synthesize';
  title: string;
  promptTemplate: string;
  targetProfileIds?: string[]; // IDs of profiles to prompt
  synthesizerProfileId?: string; // Profile that merges results
  outputVar?: string; // Named variable exposed to downstream stages via {{varName}}
  timeoutSeconds: number;
  status?: 'pending' | 'running' | 'completed' | 'failed';
  result?: string;
}

export interface PipelineBlueprint {
  id: string;
  label: string;
  description?: string;
  stages: PipelineStage[];
  perLaneTimeoutSeconds?: number;
  partialFailurePolicy?: PartialFailurePolicy;
  isolateWorktrees?: boolean;
  isCustom?: boolean;
}

export interface WorktreeFileDiff {
  path: string;
  status: 'modified' | 'added' | 'deleted';
  diff: string;
  additions: number;
  deletions: number;
}

export interface LaneDiffSummary {
  profileId: string;
  worktreePath: string;
  branchName: string;
  files: WorktreeFileDiff[];
  rawPatch: string;
}

export interface Pipeline {
  id: string;
  name: string;
  description: string;
  stages: PipelineStage[];
  workspacePath?: string;
  isolateWorktrees?: boolean;
  perLaneTimeoutSeconds?: number;
  partialFailurePolicy?: PartialFailurePolicy;
}

export interface MissedPrewarmNotice {
  profileId: string;
  profileName: string;
  scheduledTime: string;
  date: string;
}

export interface QuotaCountdown {
  profileId: string;
  profileName: string;
  windowStart: number;
  windowExpires: number;
  remainingMs: number;
  isPrewarmed: boolean;
  recentUsage?: Array<{ date: string; count: number }>;
}

export interface RunHistoryRecord {
  id: string;
  timestamp: number;
  pipelineName: string;
  status: 'success' | 'failed' | 'interrupted';
  durationSeconds: number;
  summary: string;
  workspacePath?: string;
  pipelineSnapshot?: Pipeline;
  timings?: {
    startedAt: number;
    finishedAt: number;
    durationSeconds: number;
  };
  laneOutputs?: Record<string, string>;
  laneStatuses?: Record<string, PipelineLaneStatus>;
  laneDiffs?: Record<string, LaneDiffSummary>;
}

export interface PromptPreset {
  id: string;
  label: string;
  prompt: string;
  category?: 'review' | 'tests' | 'perf' | 'debug' | 'custom';
}

export type TerminalThemeName = 'cyberpunk' | 'tokyoNight' | 'matrix' | 'monokai';
