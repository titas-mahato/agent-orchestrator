import { describe, it, expect } from 'vitest';
import { PTYManager } from '../electron/ptyManager.js';

describe('PTYManager', () => {
  it('returns empty buffer and false settled state for unknown session ids', () => {
    const manager = new PTYManager();
    expect(manager.getSessionBuffer('missing-session')).toBe('');
    expect(manager.getLastOutputTime('missing-session')).toBe(0);
    expect(manager.isSettled('missing-session')).toBe(false);
  });

  it('caps session output buffer at 100,000 characters', () => {
    const manager = new PTYManager();
    const handleOutput = (manager as any).handleOutput.bind(manager);
    const bigChunk = 'a'.repeat(120000);

    handleOutput('test-session', bigChunk);

    const buffer = manager.getSessionBuffer('test-session');
    expect(buffer.length).toBe(100000);
    expect(manager.getLastOutputTime('test-session')).toBeGreaterThan(0);
  });
});
