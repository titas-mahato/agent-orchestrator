import { describe, it, expect } from 'vitest';
import { detectAttentionPrompt } from '../src/utils/attention.js';

describe('detectAttentionPrompt', () => {
  it('detects interactive CLI permission and confirmation prompts', () => {
    expect(detectAttentionPrompt('Allow tool bash to run rm? [y/N]')).toBe(true);
    expect(detectAttentionPrompt('Do you want to proceed? (yes/no)')).toBe(true);
    expect(detectAttentionPrompt('Press Enter to continue...')).toBe(true);
  });

  it('ignores normal compiler and agent output', () => {
    expect(detectAttentionPrompt('vite v6.4.4 building for production...')).toBe(false);
    expect(detectAttentionPrompt('')).toBe(false);
  });
});
