import React, { useRef, useState } from 'react';
import {
  Play,
  Square,
  CheckCircle2,
  Clock,
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
  BookmarkPlus,
  Download,
  Upload,
  Sparkles,
  Copy,
  Check,
  GitBranch,
  Variable,
} from 'lucide-react';
import { DiffCompareModal } from './DiffCompareModal.js';
import type {
  AgentProfile,
  LaneDiffSummary,
  LaneState,
  PartialFailurePolicy,
  Pipeline,
  PipelineBlueprint,
  PipelineLaneStatus,
  PipelineStage,
} from '../types/index.js';

const LANE_STATE_BADGE: Record<LaneState, { label: string; classes: string }> = {
  waiting: { label: 'WAITING', classes: 'bg-slate-800 text-slate-300 border-slate-700' },
  working: { label: 'WORKING', classes: 'bg-cyber-accent/15 text-cyber-accent border-cyber-accent/40 animate-pulse' },
  done: { label: 'DONE', classes: 'bg-cyber-neon/15 text-cyber-neon border-cyber-neon/40' },
  failed: { label: 'FAILED', classes: 'bg-cyber-danger/15 text-cyber-danger border-cyber-danger/40' },
  exited_early: { label: 'EXITED EARLY', classes: 'bg-cyber-warning/15 text-cyber-warning border-cyber-warning/40' },
};

const DEFAULT_BLUEPRINTS: PipelineBlueprint[] = [
  {
    id: 'sec',
    label: '🛡️ Security Audit',
    description: 'Concurrent security scan across lanes followed by CVE advisory synthesis.',
    stages: [
      {
        id: 'sec-1',
        type: 'fan_out',
        title: 'Fan-Out: Security Scan',
        promptTemplate:
          'Conduct a thorough security audit of this codebase. Identify injection risks, insecure dependencies, memory leaks, and authorization flaws.',
        targetProfileIds: ['claude-personal', 'codex-agent'],
        timeoutSeconds: 45,
      },
      {
        id: 'sec-2',
        type: 'join_barrier',
        title: 'Join Barrier: Wait for Scan',
        promptTemplate: '',
        outputVar: 'audit_findings',
        timeoutSeconds: 45,
      },
      {
        id: 'sec-3',
        type: 'synthesize',
        title: 'Synthesize: Mitigation Advisory',
        promptTemplate:
          'Synthesize {{audit_findings}} into a prioritized CVE/vulnerability mitigation advisory:',
        synthesizerProfileId: 'claude-personal',
        outputVar: 'advisory',
        timeoutSeconds: 30,
      },
    ],
  },
  {
    id: 'tests',
    label: '🧪 Test Suite Generator',
    description: 'Generate unit tests in parallel and consolidate into one suite.',
    stages: [
      {
        id: 'tests-1',
        type: 'fan_out',
        title: 'Fan-Out: Generate Tests',
        promptTemplate:
          'Analyze critical modules and generate comprehensive unit tests covering edge cases, invalid inputs, and error handlers.',
        targetProfileIds: ['claude-personal', 'codex-agent'],
        timeoutSeconds: 45,
      },
      {
        id: 'tests-2',
        type: 'join_barrier',
        title: 'Join Barrier: Collect Tests',
        promptTemplate: '',
        outputVar: 'test_drafts',
        timeoutSeconds: 45,
      },
      {
        id: 'tests-3',
        type: 'synthesize',
        title: 'Synthesize: Unified Test Suite',
        promptTemplate:
          'Consolidate {{test_drafts}} into an executable, standardized test suite:',
        synthesizerProfileId: 'claude-personal',
        outputVar: 'final_tests',
        timeoutSeconds: 30,
      },
    ],
  },
  {
    id: 'perf',
    label: '⚡ Performance Profiler',
    description: 'Profile hot paths across agents and synthesize an optimization checklist.',
    stages: [
      {
        id: 'perf-1',
        type: 'fan_out',
        title: 'Fan-Out: Profile Complexity',
        promptTemplate:
          'Profile the runtime complexity (Time & Space) and identify hot paths, redundant allocations, or blocking operations.',
        targetProfileIds: ['claude-personal', 'codex-agent'],
        timeoutSeconds: 45,
      },
      {
        id: 'perf-2',
        type: 'join_barrier',
        title: 'Join Barrier: Gather Profiles',
        promptTemplate: '',
        outputVar: 'perf_notes',
        timeoutSeconds: 45,
      },
      {
        id: 'perf-3',
        type: 'synthesize',
        title: 'Synthesize: Optimization Plan',
        promptTemplate:
          'Synthesize {{perf_notes}} into a high-impact optimization checklist:',
        synthesizerProfileId: 'claude-personal',
        outputVar: 'perf_plan',
        timeoutSeconds: 30,
      },
    ],
  },
  {
    id: 'refactor',
    label: '🏗️ Architecture & Clean Code',
    description: 'Review modularity & SOLID principles, then synthesize a refactoring plan.',
    stages: [
      {
        id: 'ref-1',
        type: 'fan_out',
        title: 'Fan-Out: Architecture Review',
        promptTemplate:
          'Review design patterns, modularity, and SOLID adherence. Highlight anti-patterns, DRY violations, and maintainability issues.',
        targetProfileIds: ['claude-personal', 'codex-agent'],
        timeoutSeconds: 45,
      },
      {
        id: 'ref-2',
        type: 'join_barrier',
        title: 'Join Barrier: Collect Reviews',
        promptTemplate: '',
        outputVar: 'arch_reviews',
        timeoutSeconds: 45,
      },
      {
        id: 'ref-3',
        type: 'synthesize',
        title: 'Synthesize: Refactoring Plan',
        promptTemplate:
          'Synthesize {{arch_reviews}} into an actionable clean architecture refactoring plan:',
        synthesizerProfileId: 'claude-personal',
        outputVar: 'refactor_plan',
        timeoutSeconds: 30,
      },
    ],
  },
];

const BLUEPRINTS_STORAGE_KEY = 'agent_orchestrator_blueprints';

interface PipelineRunnerProps {
  profiles: AgentProfile[];
  workspacePath?: string;
}

export const PipelineRunner: React.FC<PipelineRunnerProps> = ({ profiles, workspacePath }) => {
  const [customBlueprints, setCustomBlueprints] = useState<PipelineBlueprint[]>(() => {
    try {
      const saved = localStorage.getItem(BLUEPRINTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const allBlueprints = [...DEFAULT_BLUEPRINTS, ...customBlueprints];

  const [activeBlueprintId, setActiveBlueprintId] = useState('sec');
  const [pipelineName, setPipelineName] = useState(DEFAULT_BLUEPRINTS[0].label);
  const [stages, setStages] = useState<PipelineStage[]>(() =>
    structuredClone(DEFAULT_BLUEPRINTS[0].stages)
  );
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
  const [blueprintNotice, setBlueprintNotice] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement>(null);

  const selectBlueprint = (blueprint: PipelineBlueprint) => {
    setActiveBlueprintId(blueprint.id);
    setPipelineName(blueprint.label);
    setStages(structuredClone(blueprint.stages));
    if (blueprint.perLaneTimeoutSeconds) setPerLaneTimeout(blueprint.perLaneTimeoutSeconds);
    if (blueprint.partialFailurePolicy) setFailurePolicy(blueprint.partialFailurePolicy);
    if (typeof blueprint.isolateWorktrees === 'boolean') {
      setIsolateWorktrees(blueprint.isolateWorktrees);
    }
  };

  const updateStage = (idx: number, patch: Partial<PipelineStage>) => {
    setStages((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const toggleStageTarget = (stageIdx: number, profileId: string) => {
    const stage = stages[stageIdx];
    const current = stage.targetProfileIds || [];
    if (current.includes(profileId)) {
      if (current.length > 1) {
        updateStage(stageIdx, { targetProfileIds: current.filter((id) => id !== profileId) });
      }
    } else {
      updateStage(stageIdx, { targetProfileIds: [...current, profileId] });
    }
  };

  const addStage = (type: PipelineStage['type']) => {
    const nextNum = stages.length + 1;
    const defaultTargets = profiles.slice(0, 2).map((p) => p.id);
    const newStage: PipelineStage =
      type === 'fan_out'
        ? {
            id: `stage-${Date.now()}`,
            type: 'fan_out',
            title: `Stage ${nextNum}: Fan-Out`,
            promptTemplate: 'Analyze {{last_synthesis}} and propose next concrete changes:',
            targetProfileIds: defaultTargets.length > 0 ? defaultTargets : ['claude-personal'],
            timeoutSeconds: perLaneTimeout,
          }
        : type === 'join_barrier'
        ? {
            id: `stage-${Date.now()}`,
            type: 'join_barrier',
            title: `Stage ${nextNum}: Join Barrier`,
            promptTemplate: '',
            outputVar: `stage_${nextNum}_out`,
            timeoutSeconds: perLaneTimeout,
          }
        : {
            id: `stage-${Date.now()}`,
            type: 'synthesize',
            title: `Stage ${nextNum}: Synthesize`,
            promptTemplate: 'Synthesize {{last_fanout}} into an executive summary:',
            synthesizerProfileId: profiles[0]?.id || 'claude-personal',
            outputVar: `stage_${nextNum}_synth`,
            timeoutSeconds: 30,
          };

    setStages((prev) => [...prev, newStage]);
  };

  const moveStage = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= stages.length) return;
    setStages((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return next;
    });
  };

  const removeStage = (idx: number) => {
    if (stages.length <= 1) return;
    setStages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveBlueprint = () => {
    const label = window.prompt('Blueprint name:', pipelineName.replace(/^[^\w]+/, '').trim() || 'Custom Blueprint');
    if (!label?.trim()) return;

    const saved: PipelineBlueprint = {
      id: `custom-${Date.now()}`,
      label: `⭐ ${label.trim()}`,
      stages: structuredClone(stages),
      perLaneTimeoutSeconds: perLaneTimeout,
      partialFailurePolicy: failurePolicy,
      isolateWorktrees,
      isCustom: true,
    };

    const next = [...customBlueprints, saved];
    setCustomBlueprints(next);
    localStorage.setItem(BLUEPRINTS_STORAGE_KEY, JSON.stringify(next));
    setActiveBlueprintId(saved.id);
    setPipelineName(saved.label);
    setBlueprintNotice(`Saved "${saved.label}"`);
    setTimeout(() => setBlueprintNotice(null), 2000);
  };

  const handleExportBlueprint = () => {
    const bp: PipelineBlueprint = {
      id: activeBlueprintId,
      label: pipelineName,
      stages,
      perLaneTimeoutSeconds: perLaneTimeout,
      partialFailurePolicy: failurePolicy,
      isolateWorktrees,
    };
    const blob = new Blob([JSON.stringify(bp, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pipeline-blueprint-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBlueprint = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as PipelineBlueprint;
      if (!parsed || !Array.isArray(parsed.stages) || parsed.stages.length === 0) {
        setBlueprintNotice('Invalid blueprint JSON: missing stages.');
        return;
      }
      const imported: PipelineBlueprint = {
        ...parsed,
        id: `imported-${Date.now()}`,
        label: parsed.label || file.name.replace(/\.json$/i, ''),
        isCustom: true,
      };
      const next = [...customBlueprints, imported];
      setCustomBlueprints(next);
      localStorage.setItem(BLUEPRINTS_STORAGE_KEY, JSON.stringify(next));
      selectBlueprint(imported);
      setBlueprintNotice(`Imported "${imported.label}"`);
    } catch {
      setBlueprintNotice('Failed to parse blueprint JSON.');
    } finally {
      e.target.value = '';
      setTimeout(() => setBlueprintNotice(null), 2500);
    }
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
    if (isRunning || stages.length === 0) return;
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
      name: pipelineName,
      description: `${stages.length}-stage workflow pipeline`,
      workspacePath: workspacePath || undefined,
      isolateWorktrees: Boolean(isolateWorktrees && workspacePath),
      perLaneTimeoutSeconds: perLaneTimeout,
      partialFailurePolicy: failurePolicy,
      stages,
    };

    const cleanupProgress = (window as any).electronAPI?.onPipelineProgress((data: any) => {
      if (data.totalCount) {
        setCurrentStep(2);
        setProgressInfo({ settled: data.settledCount, total: data.totalCount });
      }
      if (data.completed) {
        setCurrentStep(stages.length);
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

  const getAvailableVarsBefore = (stageIdx: number): string[] => {
    const vars = new Set<string>(['last_fanout', 'last_synthesis']);
    for (let i = 0; i < stageIdx; i++) {
      const v = stages[i].outputVar?.trim();
      if (v) vars.add(v);
    }
    return Array.from(vars);
  };

  return (
    <div className="flex-1 p-6 bg-cyber-950 overflow-y-auto max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyber-accent" />
            Parallel Workflow Pipeline
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Compose 2, 3, 4+ stage pipelines, pass named variables between stages, and share blueprints as JSON.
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
                <span>Execute Pipeline ({stages.length})</span>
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

      {/* Blueprint Selector + Save / Import / Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5 text-xs">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-slate-400 font-medium text-[11px] shrink-0">Blueprints:</span>
          {allBlueprints.map((b) => (
            <button
              key={b.id}
              onClick={() => selectBlueprint(b)}
              disabled={isRunning}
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

        <div className="flex items-center gap-1.5 shrink-0">
          {blueprintNotice && (
            <span className="text-[11px] text-cyber-neon font-mono mr-1">{blueprintNotice}</span>
          )}
          <button
            onClick={handleSaveBlueprint}
            disabled={isRunning}
            className="px-2.5 py-1.5 rounded bg-cyber-900 hover:bg-cyber-800 border border-cyber-800 text-slate-300 hover:text-cyber-accent flex items-center gap-1 transition"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
          <button
            onClick={handleExportBlueprint}
            className="px-2.5 py-1.5 rounded bg-cyber-900 hover:bg-cyber-800 border border-cyber-800 text-slate-300 hover:text-cyber-accent flex items-center gap-1 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
          <button
            onClick={() => importInputRef.current?.click()}
            disabled={isRunning}
            className="px-2.5 py-1.5 rounded bg-cyber-900 hover:bg-cyber-800 border border-cyber-800 text-slate-300 hover:text-cyber-accent flex items-center gap-1 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportBlueprint}
            className="hidden"
          />
        </div>
      </div>

      {/* Dynamic Multi-Stage List */}
      <div className="flex flex-col gap-3">
        {stages.map((stage, idx) => {
          const availableVars = getAvailableVarsBefore(idx);
          const stageColor =
            stage.type === 'fan_out'
              ? 'bg-cyber-accent/20 text-cyber-accent'
              : stage.type === 'join_barrier'
              ? 'bg-cyber-neon/20 text-cyber-neon'
              : 'bg-cyber-purple/20 text-cyber-purple';

          return (
            <React.Fragment key={stage.id}>
              <div
                className={`p-4 rounded-lg border transition ${
                  currentStep === idx + 1 && isRunning
                    ? 'bg-cyber-900 border-cyber-accent shadow-[0_0_15px_rgba(0,240,255,0.15)]'
                    : 'bg-cyber-900/60 border-cyber-800'
                }`}
              >
                {/* Stage Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${stageColor}`}>
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={stage.title}
                      onChange={(e) => updateStage(idx, { title: e.target.value })}
                      disabled={isRunning}
                      className="bg-transparent font-semibold text-sm text-slate-200 border-b border-transparent focus:border-cyber-accent focus:outline-none flex-1"
                    />
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-cyber-950 border border-cyber-800 text-slate-400">
                      {stage.type.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs">
                    {stage.type !== 'fan_out' && (
                      <div className="flex items-center gap-1 bg-cyber-950 border border-cyber-800 rounded px-2 py-0.5">
                        <Variable className="w-3 h-3 text-cyber-neon" />
                        <input
                          type="text"
                          value={stage.outputVar || ''}
                          onChange={(e) => updateStage(idx, { outputVar: e.target.value })}
                          placeholder="outputVar"
                          disabled={isRunning}
                          title="Named variable exposed to later stages via {{varName}}"
                          className="w-24 bg-transparent font-mono text-[11px] text-cyber-neon focus:outline-none"
                        />
                      </div>
                    )}

                    <button
                      onClick={() => moveStage(idx, -1)}
                      disabled={isRunning || idx === 0}
                      title="Move stage up"
                      className="p-1 rounded bg-cyber-950 border border-cyber-800 text-slate-400 hover:text-slate-200 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveStage(idx, 1)}
                      disabled={isRunning || idx === stages.length - 1}
                      title="Move stage down"
                      className="p-1 rounded bg-cyber-950 border border-cyber-800 text-slate-400 hover:text-slate-200 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeStage(idx)}
                      disabled={isRunning || stages.length <= 1}
                      title="Remove stage"
                      className="p-1 rounded bg-cyber-950 border border-cyber-800 text-slate-400 hover:text-cyber-danger disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Stage Body */}
                {stage.type === 'fan_out' && (
                  <div className="flex flex-col gap-3 text-xs">
                    <div>
                      <label className="text-slate-400 block mb-1">Target Agent Lanes:</label>
                      <div className="flex flex-wrap gap-2">
                        {profiles.map((profile) => {
                          const isSelected = (stage.targetProfileIds || []).includes(profile.id);
                          return (
                            <button
                              key={profile.id}
                              onClick={() => toggleStageTarget(idx, profile.id)}
                              disabled={isRunning}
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
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-400">Prompt Template:</label>
                        <div className="flex items-center gap-1 flex-wrap">
                          {availableVars.map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                updateStage(idx, {
                                  promptTemplate: `${stage.promptTemplate} {{${v}}}`.trim(),
                                })
                              }
                              className="px-1.5 py-0.5 rounded bg-cyber-950 border border-cyber-800 text-[10px] font-mono text-cyber-neon hover:border-cyber-neon"
                            >
                              {`{{${v}}}`}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        value={stage.promptTemplate}
                        onChange={(e) => updateStage(idx, { promptTemplate: e.target.value })}
                        rows={2}
                        disabled={isRunning}
                        className="w-full bg-cyber-950 border border-cyber-700 focus:border-cyber-accent rounded p-2 text-slate-100 font-mono text-xs focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {stage.type === 'join_barrier' && (
                  <div className="text-xs">
                    <div className="flex items-center justify-between text-slate-400">
                      <span>
                        Awaits completion markers from active lanes and stores output in{' '}
                        <code className="text-cyber-neon font-mono">
                          {`{{${stage.outputVar || 'last_fanout'}}}`}
                        </code>
                        .
                      </span>
                      {currentStep === idx + 1 && progressInfo && (
                        <span className="font-mono text-cyber-accent">
                          {progressInfo.settled} / {progressInfo.total} Ready
                        </span>
                      )}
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
                )}

                {stage.type === 'synthesize' && (
                  <div className="text-xs flex flex-col gap-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-400">Synthesizer Prompt:</label>
                        <div className="flex items-center gap-1 flex-wrap">
                          {availableVars.map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                updateStage(idx, {
                                  promptTemplate: `${stage.promptTemplate} {{${v}}}`.trim(),
                                })
                              }
                              className="px-1.5 py-0.5 rounded bg-cyber-950 border border-cyber-800 text-[10px] font-mono text-cyber-neon hover:border-cyber-neon"
                            >
                              {`{{${v}}}`}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={stage.promptTemplate}
                        onChange={(e) => updateStage(idx, { promptTemplate: e.target.value })}
                        disabled={isRunning}
                        className="w-full bg-cyber-950 border border-cyber-700 text-slate-100 rounded px-3 py-1.5 text-xs focus:outline-none focus:border-cyber-accent"
                      />
                    </div>

                    <div>
                      <label className="text-slate-400 block mb-1">Synthesizer Agent Lead:</label>
                      <select
                        value={stage.synthesizerProfileId || profiles[0]?.id || 'claude-personal'}
                        onChange={(e) => updateStage(idx, { synthesizerProfileId: e.target.value })}
                        disabled={isRunning}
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
                )}
              </div>

              {idx < stages.length - 1 && (
                <div className="flex justify-center -my-1.5 text-slate-600">
                  <ArrowDown className="w-4 h-4" />
                </div>
              )}
            </React.Fragment>
          );
        })}

        {/* Add Stage Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            onClick={() => addStage('fan_out')}
            disabled={isRunning}
            className="px-3 py-1.5 rounded bg-cyber-900 hover:bg-cyber-800 border border-cyber-800 hover:border-cyber-accent/50 text-xs text-slate-300 flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5 text-cyber-accent" />
            <span>Add Fan-Out</span>
          </button>
          <button
            onClick={() => addStage('join_barrier')}
            disabled={isRunning}
            className="px-3 py-1.5 rounded bg-cyber-900 hover:bg-cyber-800 border border-cyber-800 hover:border-cyber-neon/50 text-xs text-slate-300 flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5 text-cyber-neon" />
            <span>Add Join Barrier</span>
          </button>
          <button
            onClick={() => addStage('synthesize')}
            disabled={isRunning}
            className="px-3 py-1.5 rounded bg-cyber-900 hover:bg-cyber-800 border border-cyber-800 hover:border-cyber-purple/50 text-xs text-slate-300 flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5 text-cyber-purple" />
            <span>Add Synthesize</span>
          </button>
        </div>
      </div>

      {/* Result Display & Multi-Lane Comparative Inspector */}
      {lastResult && (
        <div className="mt-6 p-4 rounded-lg bg-cyber-900 border border-cyber-neon/40 shadow-xl">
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

          <div className="relative">
            <pre className="text-xs font-mono text-slate-300 bg-cyber-950 p-3 rounded overflow-x-auto whitespace-pre-wrap max-h-80 border border-cyber-800/80 leading-relaxed">
              {activeOutputTab === 'consensus'
                ? lastResult
                : laneOutputs?.[activeOutputTab] || 'No raw output recorded from this lane.'}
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
