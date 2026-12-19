const ATTENTION_PATTERNS = [
  /\[y\/n\]/i,
  /\(yes\/no\)/i,
  /allow.*\?/i,
  /do you want to (?:proceed|continue|run)/i,
  /press enter to continue/i,
  /approve.*\?/i,
];

/**
 * Detects whether terminal output is pausing on an interactive confirmation
 * or permission prompt so the cockpit can alert the user.
 */
export function detectAttentionPrompt(chunk: string): boolean {
  if (!chunk) return false;
  return ATTENTION_PATTERNS.some((re) => re.test(chunk));
}
