import { exec } from 'node:child_process';
import EventEmitter from 'node:events';
import path from 'node:path';
import os from 'node:os';

export interface PTYSessionOptions {
  id: string;
  command: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
  cols?: number;
  rows?: number;
}

export class PTYManager extends EventEmitter {
  private sessions: Map<string, any> = new Map();
  private outputBuffers: Map<string, string> = new Map();
  private lastOutputTimes: Map<string, number> = new Map();
  private ptyModule: any = null;

  constructor() {
    super();
    this.initNodePty();
  }

  private async initNodePty() {
    try {
      // Dynamic import to handle environments where node-pty might need prebuilds
      const imported = await import('node-pty');
      this.ptyModule = imported.default || imported;
      console.log('[PTYManager] node-pty initialized successfully.');
    } catch (err) {
      console.warn('[PTYManager] node-pty native module could not be loaded. Falling back to cross-spawn / cmd.', err);
    }
  }

  public async createSession(options: PTYSessionOptions): Promise<boolean> {
    const { id, command, args = [], cwd = process.cwd(), env = {}, cols = 80, rows = 24 } = options;

    if (this.sessions.has(id)) {
      this.killSession(id);
    }

    this.outputBuffers.set(id, '');
    this.lastOutputTimes.set(id, Date.now());

    // Resolve default shell if command is empty or generic
    let targetCommand = command;
    let targetArgs = [...args];

    if (!targetCommand || targetCommand === 'shell' || targetCommand === 'powershell.exe') {
      targetCommand = os.platform() === 'win32' ? 'powershell.exe' : (process.env.SHELL || 'bash');
      targetArgs = [];
    }

    const mergedEnv = {
      ...process.env,
      ...env,
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
    };

    if (this.ptyModule) {
      try {
        const ptyProcess = this.ptyModule.spawn(targetCommand, targetArgs, {
          name: 'xterm-color',
          cols,
          rows,
          cwd,
          env: mergedEnv,
          useConpty: os.platform() === 'win32',
        });

        ptyProcess.onData((data: string) => {
          this.handleOutput(id, data);
        });

        ptyProcess.onExit(({ exitCode, signal }: { exitCode: number; signal?: number }) => {
          console.log(`[PTYManager] Session ${id} exited with code ${exitCode}`);
          this.emit('exit', { id, exitCode, signal });
          this.sessions.delete(id);
        });

        this.sessions.set(id, {
          type: 'node-pty',
          process: ptyProcess,
          pid: ptyProcess.pid,
        });

        return true;
      } catch (err) {
        console.error(`[PTYManager] Failed to spawn with node-pty for session ${id}:`, err);
      }
    }

    // Fallback using child_process if node-pty isn't available
    try {
      const { spawn } = await import('node:child_process');
      const child = spawn(targetCommand, targetArgs, {
        cwd,
        env: mergedEnv,
        shell: true,
      });

      child.stdout?.on('data', (chunk) => {
        this.handleOutput(id, chunk.toString());
      });

      child.stderr?.on('data', (chunk) => {
        this.handleOutput(id, chunk.toString());
      });

      child.on('close', (code) => {
        this.emit('exit', { id, exitCode: code || 0 });
        this.sessions.delete(id);
      });

      this.sessions.set(id, {
        type: 'child_process',
        process: child,
        pid: child.pid,
      });

      return true;
    } catch (fallbackErr) {
      console.error(`[PTYManager] Child process fallback failed for ${id}:`, fallbackErr);
      return false;
    }
  }

  private handleOutput(id: string, data: string) {
    this.lastOutputTimes.set(id, Date.now());
    const current = this.outputBuffers.get(id) || '';
    // Cap buffer at ~100KB to prevent memory leaks
    const updated = (current + data).slice(-100000);
    this.outputBuffers.set(id, updated);

    this.emit('data', { id, data });
  }

  public write(id: string, data: string) {
    const session = this.sessions.get(id);
    if (!session) return;

    if (session.type === 'node-pty') {
      session.process.write(data);
    } else if (session.type === 'child_process') {
      session.process.stdin?.write(data);
    }
  }

  public resize(id: string, cols: number, rows: number) {
    const session = this.sessions.get(id);
    if (session && session.type === 'node-pty') {
      try {
        session.process.resize(cols, rows);
      } catch (err) {
        // Ignore resize errors if already exited
      }
    }
  }

  public getSessionBuffer(id: string): string {
    return this.outputBuffers.get(id) || '';
  }

  public getLastOutputTime(id: string): number {
    return this.lastOutputTimes.get(id) || 0;
  }

  public isSettled(id: string, quietThresholdMs = 700): boolean {
    if (!this.sessions.has(id)) return false;
    const lastTime = this.getLastOutputTime(id);
    return Date.now() - lastTime > quietThresholdMs;
  }

  public killSession(id: string) {
    const session = this.sessions.get(id);
    if (!session) return;

    const pid = session.pid;
    if (pid) {
      if (os.platform() === 'win32') {
        // Clean process-tree termination on Windows
        exec(`taskkill /pid ${pid} /T /F`, (err) => {
          if (err) console.warn(`[PTYManager] taskkill error for pid ${pid}:`, err.message);
        });
      } else {
        try {
          process.kill(-pid, 'SIGTERM');
        } catch {
          try {
            session.process.kill?.('SIGKILL');
          } catch {}
        }
      }
    }

    this.sessions.delete(id);
    this.outputBuffers.delete(id);
    this.lastOutputTimes.delete(id);
    this.emit('exit', { id, exitCode: 0 });
  }

  public killAll() {
    for (const id of this.sessions.keys()) {
      this.killSession(id);
    }
  }
}
