import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getPath: () => process.cwd(),
  },
}));

import { validateProfileInput } from '../electron/profileRouter.js';
import {
  isAllowedNavigationUrl,
  validatePtyCreatePayload,
  validatePtyResizePayload,
  validatePtyWritePayload,
} from '../electron/ipcValidator.js';

describe('ProfileRouter input validation', () => {
  it('accepts valid profile with paths and flags', () => {
    const res = validateProfileInput({
      id: 'claude-work',
      name: 'Claude Work',
      agentType: 'claude',
      command: 'claude',
      args: ['--model', 'sonnet'],
      configDir: 'D:\\Profiles\\claude-work',
      quotaResetHours: 5,
      color: '#00f0ff',
    });
    expect(res.valid).toBe(true);
  });

  it('rejects token-shaped strings in command, configDir, or args', () => {
    expect(
      validateProfileInput({
        id: 'bad-1',
        name: 'Bad Profile',
        agentType: 'claude',
        command: 'claude',
        args: ['sk-ant-api03-1234567890abcdef'],
        quotaResetHours: 5,
        color: '#00f0ff',
      }).valid
    ).toBe(false);

    expect(
      validateProfileInput({
        id: 'bad-2',
        name: 'Bad Profile',
        agentType: 'codex',
        command: 'OPENAI_API_KEY=secret123 codex',
        quotaResetHours: 5,
        color: '#00f0ff',
      }).valid
    ).toBe(false);
  });
});

describe('Electron IPC & navigation hardening', () => {
  it('validates pty:create, pty:write, and pty:resize payloads', () => {
    expect(validatePtyCreatePayload({ id: 's1', profileId: 'p1' }).valid).toBe(true);
    expect(validatePtyCreatePayload({ id: '', profileId: 'p1' }).valid).toBe(false);
    expect(validatePtyWritePayload({ id: 's1', data: 'ls\r' })).toBe(true);
    expect(validatePtyWritePayload({ id: 's1', data: 123 })).toBe(false);
    expect(validatePtyResizePayload({ id: 's1', cols: 120, rows: 30 })).toBe(true);
    expect(validatePtyResizePayload({ id: 's1', cols: 2, rows: 30 })).toBe(false);
  });

  it('blocks external navigation URLs while allowing file:// and dev server', () => {
    expect(isAllowedNavigationUrl('file:///app/dist/index.html')).toBe(true);
    expect(isAllowedNavigationUrl('http://localhost:5173/index.html', 'http://localhost:5173')).toBe(true);
    expect(isAllowedNavigationUrl('https://evil.example.com', 'http://localhost:5173')).toBe(false);
  });
});
