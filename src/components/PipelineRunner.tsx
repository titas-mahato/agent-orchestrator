import React, { useState } from 'react';
import {
  Play,
  Square,
  CheckCircle2,
  Clock,
  ArrowDown,
  Sparkles,
  Copy,
  Check,
  ShieldAlert,
  Cpu,
  Code2,
  Bug,
  GitBranch,
} from 'lucide-react';
import { DiffCompareModal } from './DiffCompareModal.js';
import type {
  AgentProfile,
  LaneDiffSummary,
  LaneState,
  PartialFailurePolicy,
  Pipeline,
  PipelineLaneStatus,
} from '../types/index.js';

const LANE_STATE_BADGE: Record<LaneState, { label: string; classes: string }> = {
  waiting: { label: 'WAITING', classes: 'bg-slate-800 text-slate-300 border-slate-700' },
  working: { label: 'WORKING', classes: 'bg-cyber-accent/15 text-cyber-accent border-cyber-accent/40 animate-pulse' },
  done: { label: 'DONE', classes: 'bg-cyber-neon/15 text-cyber-neon border-cyber-neon/40' },
  failed: { label: 'FAILED', classes: 'bg-cyber-danger/15 text-cyber-danger border-cyber-danger/40' },
  exited_early: { label: 'EXITED EARLY', classes: 'bg-cyber-warning/15 text-cyber-warning border-cyber-warning/40' },
};

interface PipelineRunnerProps {
  profiles: AgentProfile[];
  workspacePath?: string;
}

const PIPELINE_BLUEPRINTS = [
  {
    id: 'sec',
    label: '🛡️ Security Audit',
    icon: ShieldAlert,
    prompt: 'Conduct a thorough security audit of this codebase. Identify injection risks, insecure dependencies, memory leaks, and authorization flaws.',
    synthPrompt: 'Synthesize the security findings into a prioritized CVE/vulnerability mitigation advisory:',
  },
  {
    id: 'tests',
    label: '🧪 Test Suite Generator',
    icon: Bug,
    prompt: 'Analyze critical modules and generate comprehensive unit tests covering edge cases, invalid inputs, and error handlers.',
    synthPrompt: 'Consolidate the unit tests and edge cases into an executable, standardized test suite:',
  },
  {
    id: 'perf',
    label: '⚡ Performance Profiler',
    icon: Cpu,
    prompt: 'Profile the runtime complexity (Time & Space) and identify hot paths, redundant allocations, or blocking operations.',
    synthPrompt: 'Synthesize performance bottlenecks into a high-impact optimization checklist:',
  },
  {
    id: 'refactor',
    label: '🏗️ Architecture & Clean Code',
    icon: Code2,
    prompt: 'Review design patterns, modularity, and SOLID adherence. Highlight anti-patterns, DRY violations, and maintainability issues.',
    synthPrompt: 'Synthesize recommendations into an actionable clean architecture refactoring plan:',
  },
];

export const PipelineRunner: React.FC<PipelineRunnerProps> = ({ profiles, workspacePath }) => {
  const [prompt, setPrompt] = useState(PIPELINE_BLUEPRINTS[0].prompt);
  const [synthPrompt, setSynthPrompt] = useState(PIPELINE_BLUEPRINTS[0].synthPrompt);
  const [activeBlueprintId, setActiveBlueprintId] = useState('sec');
  const [selectedTargets, setSelectedTargets] = useState<string[]>(['claude-personal', 'codex-agent']);
  const [synthesizerId, setSynthesizerId] = useState<string>('claude-personal');
  const [perLaneTimeout, setPerLaneTimeout] = useState<number>(45);
  const [failurePolicy, setFailurePolicy] = useState<PartialFailurePolicy>('continue_available');
  const [isolateWorktrees, setIsolateWorktrees] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [progressInfo, setProgressInfo] = useState<{ settled: number; total: number } | null>(null);
  const [laneStatuses, setLaneStatuses] = useState<Record<string, PipelineLaneStatus>>({});
  const [laneDiffs, setLaneDiffs] = useState<Record<string, LaneDiffSummary> | null>(null);
  const [isDiffModalOpen, setIsDiffModalOpen] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const [laneOutputs, setLaneOutputs] = useState<Record<string, string> | null>(null);
  const [activeOutputTab, setActiveOutputTab] = useState<string>('consensus');
  const [copied, setCopied] = useState(false);

  const toggleTarget = (id: string) => {
    if (selectedTargets.includes(id)) {
      if (selectedTargets.length > 1) {
        setSelectedTargets(selectedTargets.filter((item) => item !== id));
      }
    } else {
      setSelectedTargets([...selectedTargets, id]);
    }
  };

  const selectBlueprint = (blueprint: typeof PIPELINE_BLUEPRINTS[0]) => {
    setActiveBlueprintId(blueprint.id);
    setPrompt(blueprint.prompt);
    setSynthPrompt(blueprint.synthPrompt);
  };

  const handleCopyResult = async () => {
    const textToCopy =
      activeOutputTab === 'consensus'
        ? lastResult
        : laneOutputs?.[activeOutputTab] || '';
    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleRun = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setCurrentStep(1);
    setProgressInfo(null);
    setLaneStatuses({});
    setLaneDiffs(null);
    setLastResult(null);
    setLaneOutputs(null);
    setActiveOutputTab('consensus');

    const pipeline: Pipeline = {
      id: `pipe-${Date.now()}`,
      name: PIPELINE_BLUEPRINTS.find((b) => b.id === activeBlueprintId)?.label || 'Custom Analysis',
      description: 'Fan out prompt to multiple accounts, wait at join barrier, then synthesize findings.',
      workspacePath: workspacePath || undefined,
      isolateWorktrees: Boolean(isolateWorktrees && workspacePath),
      perLaneTimeoutSeconds: perLaneTimeout,
      partialFailurePolicy: failurePolicy,
      stages: [
        {
          id: 'stage-1',
          type: 'fan_out',
          title: 'Stage 1: Broadcast Fan-Out',
          promptTemplate: prompt,
          targetProfileIds: selectedTargets,
          timeoutSeconds: perLaneTimeout,
        },
        {
          id: 'stage-2',
          type: 'join_barrier',
          title: 'Stage 2: Join Barrier',
          promptTemplate: '',
          targetProfileIds: selectedTargets,
          timeoutSeconds: perLaneTimeout,
        },
        {
          id: 'stage-3',
          type: 'synthesize',
          title: 'Stage 3: Handoff & Synthesis',
          promptTemplate: synthPrompt,
          synthesizerProfileId: synthesizerId,
          timeoutSeconds: 30,
        },
      ],
    };

    // Listen for progress and per-lane status updates
    const cleanupProgress = (window as any).electronAPI?.onPipelineProgress((data: any) => {
      if (data.totalCount) {
        setCurrentStep(2);
        setProgressInfo({ settled: data.settledCount, total: data.totalCount });
      }
      if (data.completed) {
        setCurrentStep(3);
        setLastResult(data.record?.summary || 'Completed successfully!');
        if (data.record?.laneOutputs) {
          setLaneOutputs(data.record.laneOutputs);
        }
        if (data.record?.laneStatuses) {
          setLaneStatuses(data.record.laneStatuses);
        }
        if (data.record?.laneDiffs) {
          setLaneDiffs(data.record.laneDiffs);
        }
      }
    });

    const cleanupLanes = (window as any).electronAPI?.onPipelineLaneStatus((data: any) => {
      if (data?.lanes) {
        setLaneStatuses(data.lanes);
      }
    });

    try {
      await (window as any).electronAPI?.runPipeline(pipeline);
    } finally {
      cleanupProgress?.();
      cleanupLanes?.();
      setIsRunning(false);
    }
  };

  const handleCancel = async () => {
    await (window as any).electronAPI?.cancelPipeline();
  };

  return (
    <div className="flex-1 p-6 bg-cyber-950 overflow-y-auto max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyber-accent" />
            Parallel Workflow Pipeline
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Prompt multiple AI agents concurrently, barrier-wait for them to settle, and synthesize a consensus report.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isRunning && (
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 bg-cyber-danger/20 hover:bg-cyber-danger/30 text-cyber-danger border border-cyber-danger/50 font-semibold text-sm rounded flex items-center gap-1.5 transition"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Cancel</span>
            </button>
          )}

          <button
            onClick={handleRun}
            disabled={isRunning}
            className="px-5 py-2.5 bg-cyber-accent hover:bg-cyan-400 disabled:opacity-40 text-cyber-950 font-bold text-sm rounded flex items-center gap-2 transition shadow-[0_0_20px_rgba(0,240,255,0.4)]"
          >
            {isRunning ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                <span>Running Stage {currentStep}...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Execute Pipeline</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Reliability Controls Bar */}
      <div className="flex flex-wrap items-center gap-4 mb-4 px-3 py-2 rounded-lg bg-cyber-900/70 border border-cyber-800 text-xs">
        <label className="flex items-center gap-2 text-slate-300">
          <span className="text-slate-400">Per-Lane Timeout (s):</span>
          <input
            type="number"
            min={10}
            max={300}
            value={perLaneTimeout}
            onChange={(e) => setPerLaneTimeout(Math.max(10, Math.min(300, Number(e.target.value) || 45)))}
            disabled={isRunning}
            className="w-16 bg-cyber-950 border border-cyber-700 rounded px-2 py-1 text-slate-100 font-mono text-xs focus:outline-none focus:border-cyber-accent"
          />
        </label>

        <label className="flex items-center gap-2 text-slate-300">
          <span className="text-slate-400">On Partial Failure:</span>
          <select
            value={failurePolicy}
            onChange={(e) => setFailurePolicy(e.target.value as PartialFailurePolicy)}
            disabled={isRunning}
            className="bg-cyber-950 border border-cyber-700 rounded px-2.5 py-1 text-slate-100 text-xs focus:outline-none focus:border-cyber-accent"
          >
            <option value="continue_available">Continue with finished lanes</option>
            <option value="retry_failed">Retry failed lanes once</option>
            <option value="stop">Stop pipeline on any failure</option>
          </select>
        </label>

        <label
          className={`flex items-center gap-2 ${workspacePath ? 'text-slate-300 cursor-pointer' : 'text-slate-500 cursor-not-allowed'}`}
          title={
            workspacePath
              ? 'Create an isolated git worktree per lane so agents do not overwrite each other'
              : 'Select a git workspace folder in Terminal Cockpit to enable worktree isolation'
          }
        >
          <input
            type="checkbox"
            checked={isolateWorktrees}
            onChange={(e) => setIsolateWorktrees(e.target.checked)}
            disabled={isRunning || !workspacePath}
            className="accent-cyber-accent"
          />
          <GitBranch className="w-3.5 h-3.5 text-cyber-accent" />
          <span>Isolate Git Worktree per Lane</span>
        </label>
      </div>

      {/* Blueprint Selector Bar */}
      <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1 text-xs">
        <span className="text-slate-400 font-medium text-[11px] shrink-0">Blueprints:</span>
        {PIPELINE_BLUEPRINTS.map((b) => (
          <button
            key={b.id}
            onClick={() => selectBlueprint(b)}
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition shrink-0 ${
              activeBlueprintId === b.id
                ? 'bg-cyber-850 border-cyber-accent text-cyber-accent font-semibold shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                : 'bg-cyber-900 border-cyber-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>{b.label}</span>
          </button>
        ))}
      </div>

      {/* Pipeline 3-Stage Visual Cards */}
      <div className="flex flex-col gap-4">
        {/* Stage 1: Fan-Out */}
        <div
          className={`p-4 rounded-lg border transition ${
            currentStep === 1
              ? 'bg-cyber-900 border-cyber-accent shadow-[0_0_15px_rgba(0,240,255,0.15)]'
              : 'bg-cyber-900/60 border-cyber-800'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-cyber-accent/20 text-cyber-accent text-xs font-bold flex items-center justify-center">
                1
              </span>
              <span className="font-semibold text-sm text-slate-200">
                Fan-Out: Concurrent Broadcast
              </span>
            </div>
            {currentStep > 1 && <CheckCircle2 className="w-4 h-4 text-cyber-neon" />}
          </div>

          <div className="flex flex-col gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Target Agent Lanes:</label>
              <div className="flex flex-wrap gap-2">
                {profiles.map((profile) => {
                  const isSelected = selectedTargets.includes(profile.id);
                  return (
                    <button
                      key={profile.id}
                      onClick={() => toggleTarget(profile.id)}
                      className={`px-3 py-1.5 rounded border text-xs flex items-center gap-2 transition ${
                        isSelected
                          ? 'bg-cyber-800 border-cyber-accent text-slate-100'
                          : 'bg-cyber-950/60 border-cyber-800 text-slate-500'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: profile.color }}
                      />
                      <span>{profile.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Prompt to Send:</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={2}
                className="w-full bg-cyber-950 border border-cyber-700 focus:border-cyber-accent rounded p-2 text-slate-100 font-mono text-xs focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Connector */}
        <div className="flex justify-center -my-2 text-slate-600">
          <ArrowDown className="w-5 h-5" />
        </div>

        {/* Stage 2: Join Barrier */}
        <div
          className={`p-4 rounded-lg border transition ${
            currentStep === 2
              ? 'bg-cyber-900 border-cyber-accent shadow-[0_0_15px_rgba(0,240,255,0.15)]'
              : 'bg-cyber-900/60 border-cyber-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-cyber-neon/20 text-cyber-neon text-xs font-bold flex items-center justify-center">
                2
              </span>
              <div>
                <span className="font-semibold text-sm text-slate-200">
                  Join Barrier: Completion Marker &amp; Timeout
                </span>
                <p className="text-[11px] text-slate-400">
                  Awaits each lane&apos;s explicit completion token, tracks early exits, and enforces per-lane timeouts.
                </p>
              </div>
            </div>
            {currentStep > 2 ? (
              <CheckCircle2 className="w-4 h-4 text-cyber-neon" />
            ) : currentStep === 2 && progressInfo ? (
              <span className="text-xs font-mono text-cyber-accent">
                {progressInfo.settled} / {progressInfo.total} Ready
              </span>
            ) : null}
          </div>

          {Object.keys(laneStatuses).length > 0 && (
            <div className="mt-3 pt-3 border-t border-cyber-800/70 flex flex-wrap gap-2">
              {Object.values(laneStatuses).map((lane) => {
                const profile = profiles.find((p) => p.id === lane.profileId);
                const badge = LANE_STATE_BADGE[lane.state] || LANE_STATE_BADGE.waiting;
                return (
                  <div
                    key={lane.profileId}
                    title={lane.error || `State: ${lane.state}`}
                    className={`px-2.5 py-1 rounded border text-[11px] font-mono flex items-center gap-1.5 ${badge.classes}`}
                  >
                    <span className="font-semibold">{profile?.name || lane.profileId}</span>
                    <span className="opacity-80">&bull; {badge.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Connector */}
        <div className="flex justify-center -my-2 text-slate-600">
          <ArrowDown className="w-5 h-5" />
        </div>

        {/* Stage 3: Synthesize */}
        <div
          className={`p-4 rounded-lg border transition ${
            currentStep === 3
              ? 'bg-cyber-900 border-cyber-accent shadow-[0_0_15px_rgba(0,240,255,0.15)]'
              : 'bg-cyber-900/60 border-cyber-800'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-cyber-purple/20 text-cyber-purple text-xs font-bold flex items-center justify-center">
                3
              </span>
              <span className="font-semibold text-sm text-slate-200">
                Synthesis & Consensus Handoff
              </span>
            </div>
            {lastResult && <CheckCircle2 className="w-4 h-4 text-cyber-neon" />}
          </div>

          <div className="text-xs flex flex-col gap-2">
            <div>
              <label className="text-slate-400 block mb-1">Synthesizer Prompt:</label>
              <input
                type="text"
                value={synthPrompt}
                onChange={(e) => setSynthPrompt(e.target.value)}
                className="w-full bg-cyber-950 border border-cyber-700 text-slate-100 rounded px-3 py-1.5 text-xs focus:outline-none focus:border-cyber-accent"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Synthesizer Agent Lead:</label>
              <select
                value={synthesizerId}
                onChange={(e) => setSynthesizerId(e.target.value)}
                className="bg-cyber-950 border border-cyber-700 text-slate-100 rounded px-3 py-1.5 focus:outline-none"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.command})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Result Display & Multi-Lane Comparative Inspector */}
      {lastResult && (
        <div className="mt-6 p-4 rounded-lg bg-cyber-900 border border-cyber-neon/40 shadow-xl">
          {/* Output Inspector Header & Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-cyber-800 pb-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              <button
                onClick={() => setActiveOutputTab('consensus')}
                className={`px-3 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeOutputTab === 'consensus'
                    ? 'bg-cyber-accent text-cyber-950 shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                    : 'bg-cyber-950 text-slate-400 hover:text-slate-200 border border-cyber-800'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Synthesized Consensus</span>
              </button>

              {laneOutputs &&
                Object.entries(laneOutputs).map(([profileId]) => {
                  const profile = profiles.find((p) => p.id === profileId);
                  const isSelected = activeOutputTab === profileId;
                  return (
                    <button
                      key={profileId}
                      onClick={() => setActiveOutputTab(profileId)}
                      className={`px-3 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition ${
                        isSelected
                          ? 'bg-cyber-800 text-cyber-neon border border-cyber-neon/50'
                          : 'bg-cyber-950 text-slate-400 hover:text-slate-200 border border-cyber-800'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full inline-block"
                        style={{ backgroundColor: profile?.color || '#00f0ff' }}
                      />
                      <span>{profile?.name || profileId}</span>
                    </button>
                  );
                })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {laneDiffs && Object.keys(laneDiffs).length > 0 && (
                <button
                  onClick={() => setIsDiffModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded bg-cyber-accent/15 hover:bg-cyber-accent/25 text-cyber-accent border border-cyber-accent/40 font-semibold transition"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Compare Diffs ({Object.keys(laneDiffs).length})</span>
                </button>
              )}
              <span className="text-[11px] font-mono text-slate-500">
                {activeOutputTab === 'consensus'
                  ? `${lastResult.length} chars`
                  : `${(laneOutputs?.[activeOutputTab] || '').length} chars`}
              </span>
              <button
                onClick={handleCopyResult}
                className="flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-cyber-800 hover:bg-cyber-700 text-slate-200 border border-cyber-700 transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-cyber-neon" />
                    <span className="text-cyber-neon">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{activeOutputTab === 'consensus' ? 'Copy Report' : 'Copy Lane'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Active Tab Output Content */}
          <div className="relative">
            <pre className="text-xs font-mono text-slate-300 bg-cyber-950 p-3 rounded overflow-x-auto whitespace-pre-wrap max-h-80 border border-cyber-800/80 leading-relaxed">
              {activeOutputTab === 'consensus'
                ? lastResult
                : (laneOutputs?.[activeOutputTab] || 'No raw output recorded from this lane.')}
            </pre>
          </div>
        </div>
      )}

      {laneDiffs && (
        <DiffCompareModal
          isOpen={isDiffModalOpen}
          onClose={() => setIsDiffModalOpen(false)}
          laneDiffs={laneDiffs}
          profiles={profiles}
          workspacePath={workspacePath}
        />
      )}
    </div>
  );
};
