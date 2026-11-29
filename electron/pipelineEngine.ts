import EventEmitter from 'node:events';
import type { Pipeline, PipelineStage, RunHistoryRecord } from '../src/types/index.js';
import type { PTYManager } from './ptyManager.js';
import type { ProfileRouter } from './profileRouter.js';
import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';

export class PipelineEngine extends EventEmitter {
  private ptyManager: PTYManager;
  private profileRouter: ProfileRouter;
  private isRunning = false;
  private historyFile: string;
  private runHistory: RunHistoryRecord[] = [];

  constructor(ptyManager: PTYManager, profileRouter: ProfileRouter) {
    super();
    this.ptyManager = ptyManager;
    this.profileRouter = profileRouter;
    const userData = app?.getPath?.('userData') || path.join(process.env.APPDATA || process.cwd(), 'agent-orchestrator');
    this.historyFile = path.join(userData, 'run-history.json');
    this.loadHistory();
  }

  private async loadHistory() {
    try {
      const exists = await fs.stat(this.historyFile).then(() => true).catch(() => false);
      if (exists) {
        const raw = await fs.readFile(this.historyFile, 'utf-8');
        this.runHistory = JSON.parse(raw);
      }
    } catch (err) {
      console.warn('[PipelineEngine] Could not load run history:', err);
    }
  }

  public getHistory(): RunHistoryRecord[] {
    return [...this.runHistory];
  }

  public async runPipeline(pipeline: Pipeline): Promise<boolean> {
    if (this.isRunning) return false;
    this.isRunning = true;
    const startTime = Date.now();
    this.emit('pipeline:start', { id: pipeline.id, name: pipeline.name });

    let collectedOutputs: Record<string, string> = {};
    let finalSummary = '';
    let success = true;

    try {
      for (let i = 0; i < pipeline.stages.length; i++) {
        const stage = pipeline.stages[i];
        this.emit('stage:start', { index: i, stage });

        if (stage.type === 'fan_out') {
          const targets = stage.targetProfileIds || [];
          console.log(`[PipelineEngine] Executing Fan-Out to ${targets.length} profiles...`);

          // 1. Ensure sessions exist for each target profile
          for (const profileId of targets) {
            const sessionId = `pipeline-lane-${profileId}`;
            const env = await this.profileRouter.getSandboxedEnv(profileId);
            const profile = this.profileRouter.getProfiles().find((p) => p.id === profileId);

            if (profile) {
              await this.ptyManager.createSession({
                id: sessionId,
                command: profile.command,
                args: profile.args,
                env,
              });
            }
          }

          // Wait 1.5s for initial shell / CLI prompt to appear
          await new Promise((r) => setTimeout(r, 1500));

          // 2. Broadcast the prompt with bounded contract
          const prompt = stage.promptTemplate.trim();
          for (const profileId of targets) {
            const sessionId = `pipeline-lane-${profileId}`;
            this.ptyManager.write(sessionId, `${prompt}\r`);
          }

        } else if (stage.type === 'join_barrier') {
          console.log(`[PipelineEngine] Holding at Join Barrier, awaiting settlement...`);
          const targets = stage.targetProfileIds || [];
          const timeoutMs = (stage.timeoutSeconds || 30) * 1000;
          const barrierStart = Date.now();

          // Wait until all target sessions are settled or timeout
          let allSettled = false;
          while (Date.now() - barrierStart < timeoutMs) {
            let settledCount = 0;
            for (const profileId of targets) {
              const sessionId = `pipeline-lane-${profileId}`;
              if (this.ptyManager.isSettled(sessionId, 800)) {
                settledCount++;
              }
            }

            this.emit('stage:progress', {
              settledCount,
              totalCount: targets.length,
            });

            if (settledCount === targets.length) {
              allSettled = true;
              break;
            }
            await new Promise((r) => setTimeout(r, 500));
          }

          // Harvest the results buffer
          for (const profileId of targets) {
            const sessionId = `pipeline-lane-${profileId}`;
            collectedOutputs[profileId] = this.ptyManager.getSessionBuffer(sessionId);
          }

          console.log(`[PipelineEngine] Join Barrier resolved. Settled: ${allSettled}`);

        } else if (stage.type === 'synthesize') {
          const synthProfileId = stage.synthesizerProfileId || 'claude-personal';
          const sessionId = `pipeline-synth-${synthProfileId}`;
          console.log(`[PipelineEngine] Handing off outputs to Synthesizer: ${synthProfileId}`);

          const env = await this.profileRouter.getSandboxedEnv(synthProfileId);
          const profile = this.profileRouter.getProfiles().find((p) => p.id === synthProfileId);

          if (profile) {
            await this.ptyManager.createSession({
              id: sessionId,
              command: profile.command,
              args: profile.args,
              env,
            });

            await new Promise((r) => setTimeout(r, 1500));

            // Format collected outputs into reference bundle
            let bundle = `Below are findings from ${Object.keys(collectedOutputs).length} parallel agent lanes:\n\n`;
            for (const [pId, text] of Object.entries(collectedOutputs)) {
              bundle += `--- AGENT LANE [${pId}] ---\n${text.slice(-1500)}\n\n`;
            }

            const finalPrompt = `${stage.promptTemplate}\n\n${bundle}`;
            this.ptyManager.write(sessionId, `${finalPrompt}\r`);

            // Allow brief settle for synthesis
            await new Promise((r) => setTimeout(r, 3000));
            finalSummary = this.ptyManager.getSessionBuffer(sessionId).slice(-1000);
          }
        }

        this.emit('stage:complete', { index: i, stage });
      }
    } catch (err) {
      console.error('[PipelineEngine] Execution error:', err);
      success = false;
    } finally {
      this.isRunning = false;
      const durationSeconds = Math.round((Date.now() - startTime) / 1000);

      const record: RunHistoryRecord = {
        id: `run-${Date.now()}`,
        timestamp: startTime,
        pipelineName: pipeline.name,
        status: success ? 'success' : 'failed',
        durationSeconds,
        summary: finalSummary || 'Completed pipeline run across active agent lanes.',
        laneOutputs: Object.keys(collectedOutputs).length > 0 ? collectedOutputs : undefined,
      };

      this.runHistory.unshift(record);
      if (this.runHistory.length > 50) this.runHistory.pop();
      await this.saveHistory();

      this.emit('pipeline:end', record);
    }

    return success;
  }

  private async saveHistory() {
    try {
      await fs.writeFile(this.historyFile, JSON.stringify(this.runHistory, null, 2), 'utf-8');
    } catch (err) {
      console.error('[PipelineEngine] Save history error:', err);
    }
  }
}
