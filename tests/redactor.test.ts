import { describe, it, expect } from 'vitest';
import { redactSensitiveText } from '../src/utils/redactor.js';

describe('redactSensitiveText', () => {
  it('redacts Anthropic, OpenAI, GitHub, Google, and Bearer tokens', () => {
    const raw = [
      'ANTHROPIC=sk-ant-api03-1234567890abcdef',
      'OPENAI=sk-proj-abcdef1234567890xyz',
      'GH=ghp_1234567890abcdef123456',
      'GOOGLE=AIzaSyA1234567890abcdef123456',
      'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
    ].join('\n');

    const redacted = redactSensitiveText(raw);

    expect(redacted).toContain('[REDACTED_ANTHROPIC_KEY]');
    expect(redacted).toContain('[REDACTED_OPENAI_KEY]');
    expect(redacted).toContain('[REDACTED_GITHUB_TOKEN]');
    expect(redacted).toContain('[REDACTED_GOOGLE_KEY]');
    expect(redacted).toContain('Bearer [REDACTED_TOKEN]');
    expect(redacted).not.toContain('sk-ant-api03');
    expect(redacted).not.toContain('ghp_123456');
  });

  it('redacts Windows, macOS, and Linux user home directory paths', () => {
    const raw = [
      'C:\\Users\\alice\\Projects\\app',
      'D:/Users/bob/workspace',
      '/Users/charlie/dev/repo',
      '/home/dana/code',
    ].join('\n');

    const redacted = redactSensitiveText(raw);

    expect(redacted).not.toContain('alice');
    expect(redacted).not.toContain('bob');
    expect(redacted).not.toContain('charlie');
    expect(redacted).not.toContain('dana');
    expect(redacted).toContain('<USER_HOME>\\Projects\\app');
    expect(redacted).toContain('<USER_HOME>/workspace');
    expect(redacted).toContain('<USER_HOME>/dev/repo');
    expect(redacted).toContain('<USER_HOME>/code');
  });
});
