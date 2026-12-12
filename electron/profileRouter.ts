import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';
import type { AgentProfile } from '../src/types/index.js';
import { looksLikeSecretOrToken } from '../src/utils/redactor.js';

export function validateProfileInput(profile: AgentProfile): {
  valid: boolean;
  reason?: string;
} {
  if (!profile || !profile.id?.trim() || !profile.name?.trim() || !profile.command?.trim()) {
    return { valid: false, reason: 'Profile ID, name, and executable command are required.' };
  }

  const fieldsToCheck: Array<[string, string | undefined]> = [
    ['name', profile.name],
    ['command', profile.command],
    ['configDir', profile.configDir],
    ...(profile.args || []).map((a, i): [string, string] => [`args[${i}]`, a]),
  ];

  for (const [field, val] of fieldsToCheck) {
    if (val && looksLikeSecretOrToken(val)) {
      return {
        valid: false,
        reason: `Rejected "${field}": looks like an API key or token. Only paths, commands, and flags are allowed.`,
      };
    }
  }

  return { valid: true };
}

export class ProfileRouter {
  private userDataPath: string;
  private profilesFile: string;
  private profilesBaseDir: string;
  private profiles: AgentProfile[] = [];

  constructor() {
    this.userDataPath = app?.getPath?.('userData') || path.join(process.env.APPDATA || process.cwd(), 'agent-orchestrator');
    this.profilesBaseDir = path.join(this.userDataPath, 'profiles');
    this.profilesFile = path.join(this.userDataPath, 'profiles.json');
  }

  public async init(): Promise<void> {
    try {
      await fs.mkdir(this.profilesBaseDir, { recursive: true });
      const exists = await fs.stat(this.profilesFile).then(() => true).catch(() => false);
      if (exists) {
        const raw = await fs.readFile(this.profilesFile, 'utf-8');
        this.profiles = JSON.parse(raw);
      } else {
        // Seed default profiles for great out-of-the-box experience
        this.profiles = [
          {
            id: 'claude-personal',
            name: 'Claude (Personal)',
            agentType: 'claude',
            command: 'claude',
            quotaResetHours: 5,
            color: '#00f0ff',
          },
          {
            id: 'claude-student',
            name: 'Claude (Student/Work)',
            agentType: 'claude',
            command: 'claude',
            quotaResetHours: 5,
            color: '#10b981',
          },
          {
            id: 'codex-agent',
            name: 'OpenAI Codex / CLI',
            agentType: 'codex',
            command: 'codex',
            quotaResetHours: 4,
            color: '#a855f7',
          },
          {
            id: 'local-shell',
            name: 'Host PowerShell',
            agentType: 'shell',
            command: 'powershell.exe',
            quotaResetHours: 0,
            color: '#f59e0b',
          },
        ];
        await this.saveProfiles();
      }
    } catch (err) {
      console.error('[ProfileRouter] Initialization error:', err);
    }
  }

  public getProfiles(): AgentProfile[] {
    return [...this.profiles];
  }

  public async saveProfile(profile: AgentProfile): Promise<void> {
    const check = validateProfileInput(profile);
    if (!check.valid) {
      throw new Error(check.reason || 'Invalid profile input');
    }

    const idx = this.profiles.findIndex((p) => p.id === profile.id);
    if (idx >= 0) {
      this.profiles[idx] = profile;
    } else {
      this.profiles.push(profile);
    }
    await this.saveProfiles();
  }

  public async deleteProfile(id: string): Promise<void> {
    this.profiles = this.profiles.filter((p) => p.id !== id);
    await this.saveProfiles();
  }

  private async saveProfiles(): Promise<void> {
    await fs.writeFile(this.profilesFile, JSON.stringify(this.profiles, null, 2), 'utf-8');
  }

  public async getSandboxedEnv(profileId: string): Promise<Record<string, string>> {
    const profile = this.profiles.find((p) => p.id === profileId);
    if (!profile) return {};

    const profileDir = path.join(this.profilesBaseDir, profile.id);
    await fs.mkdir(profileDir, { recursive: true });

    const env: Record<string, string> = {
      AGENT_PROFILE_ID: profile.id,
      AGENT_PROFILE_NAME: profile.name,
    };

    switch (profile.agentType) {
      case 'claude':
        env.CLAUDE_CONFIG_DIR = profileDir;
        break;
      case 'codex':
        env.CODEX_HOME = profileDir;
        break;
      case 'gemini':
        env.GEMINI_HOME = profileDir;
        break;
      case 'grok':
        env.GROK_HOME = profileDir;
        break;
      default:
        if (profile.configDir) {
          env.CUSTOM_CONFIG_DIR = profile.configDir;
        }
        break;
    }

    return env;
  }
}
