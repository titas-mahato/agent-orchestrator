/**
 * Redacts common API tokens, bearer credentials, and OS user-home directory paths
 * before logs or run history records are copied or exported.
 */
export function redactSensitiveText(input: string): string {
  if (!input) return input;

  return input
    // Anthropic keys
    .replace(/sk-ant-[A-Za-z0-9\-_]{12,}/g, '[REDACTED_ANTHROPIC_KEY]')
    // OpenAI keys (standard and project-scoped)
    .replace(/sk-(?:proj-)?[A-Za-z0-9\-_]{16,}/g, '[REDACTED_OPENAI_KEY]')
    // GitHub tokens (classic and fine-grained)
    .replace(/github_pat_[A-Za-z0-9_]{20,}/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/gh[pousr]_[A-Za-z0-9]{16,}/g, '[REDACTED_GITHUB_TOKEN]')
    // Google API keys
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_GOOGLE_KEY]')
    // Bearer authorization headers
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED_TOKEN]')
    // Windows home paths (backslash & forward-slash)
    .replace(/[A-Za-z]:\\Users\\[^\\\/\s"']+/g, '<USER_HOME>')
    .replace(/[A-Za-z]:\/Users\/[^\/\s"']+/g, '<USER_HOME>')
    // macOS & Linux home paths
    .replace(/\/Users\/[^\/\s"']+/g, '<USER_HOME>')
    .replace(/\/home\/[^\/\s"']+/g, '<USER_HOME>');
}

const TOKEN_PATTERNS: RegExp[] = [
  /sk-ant-[A-Za-z0-9\-_]{10,}/i,
  /sk-(?:proj-)?[A-Za-z0-9\-_]{16,}/i,
  /github_pat_[A-Za-z0-9_]{16,}/i,
  /gh[pousr]_[A-Za-z0-9]{16,}/i,
  /AIza[0-9A-Za-z\-_]{16,}/,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/i,
  /(?:OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY|API_KEY|TOKEN)\s*=/i,
];

/**
 * Returns true if a profile field appears to contain a secret, API key, or token assignment.
 */
export function looksLikeSecretOrToken(value: string): boolean {
  if (!value) return false;
  return TOKEN_PATTERNS.some((re) => re.test(value));
}
