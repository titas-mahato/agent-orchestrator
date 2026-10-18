import React, { useState } from 'react';
import { Play, CheckCircle2, Clock, ArrowDown, Bot, Sparkles, AlertCircle } from 'lucide-react';
import type { AgentProfile, Pipeline } from '../types/index.js';

interface PipelineRunnerProps {
  profiles: AgentProfile[];
}

export const PipelineRunner: React.FC<PipelineRunnerProps> = ({ profiles }) => {
  const [prompt, setPrompt] = useState(
    'Identify potential memory leaks or race conditions in this codebase and suggest concrete fixes.'
  );
  const [selectedTargets, setSelectedTargets] = useState<string[]>(['claude-personal', 'codex-agent']);
  const [synthesizerId, setSynthesizerId] = useState<string>('claude-personal');
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [progressInfo, setProgressInfo] = useState<{ settled: number; total: number } | null>(null);
  const [lastResult, setLastResult] = useState<string | null>(null);

  const toggleTarget = (id: string) => {
    if (selectedTargets.includes(id)) {
      if (selectedTargets.length > 1) {
        setSelectedTargets(selectedTargets.filter((item) => item !== id));
      }
    } else {
      setSelectedTargets([...selectedTargets, id]);
    }
  };

  const handleRun = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setCurrentStep(1);
    setProgressInfo(null);
    setLastResult(null);

    const pipeline: Pipeline = {
      id: `pipe-${Date.now()}`,
      name: 'Parallel Analysis & Synthesis',
      description: 'Fan out prompt to multiple accounts, wait at join barrier, then synthesize findings.',
      stages: [
        {
          id: 'stage-1',
          type: 'fan_out',
          title: 'Stage 1: Broadcast Fan-Out',
          promptTemplate: prompt,
          targetProfileIds: selectedTargets,
          timeoutSeconds: 30,
        },
        {
          id: 'stage-2',
          type: 'join_barrier',
          title: 'Stage 2: Join Barrier',
          promptTemplate: '',
          targetProfileIds: selectedTargets,
          timeoutSeconds: 25,
        },
        {
          id: 'stage-3',
          type: 'synthesize',
          title: 'Stage 3: Handoff & Synthesis',
          promptTemplate: 'Consolidate the findings from all agent lanes into a unified summary report with top recommendations:',
          synthesizerProfileId: synthesizerId,
          timeoutSeconds: 30,
        },
      ],
    };

    // Listen for progress updates
    const cleanup = (window as any).electronAPI?.onPipelineProgress((data: any) => {
      if (data.totalCount) {
        setCurrentStep(2);
        setProgressInfo({ settled: data.settledCount, total: data.totalCount });
      }
      if (data.completed) {
        setCurrentStep(3);
        setLastResult(data.record?.summary || 'Completed successfully!');
      }
    });

    try {
      await (window as any).electronAPI?.runPipeline(pipeline);
    } finally {
      cleanup?.();
      setIsRunning(false);
    }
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
                  Join Barrier: Signal Settle
                </span>
                <p className="text-[11px] text-slate-400">
                  Waits for all target agents to stop generating output and confirm ready status.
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

          <div className="text-xs">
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

      {/* Result Display */}
      {lastResult && (
        <div className="mt-6 p-4 rounded-lg bg-cyber-900 border border-cyber-neon/40 shadow-xl">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyber-neon mb-2 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            Synthesized Result Output
          </h3>
          <pre className="text-xs font-mono text-slate-300 bg-cyber-950 p-3 rounded overflow-x-auto whitespace-pre-wrap max-h-60">
            {lastResult}
          </pre>
        </div>
      )}
    </div>
  );
};
