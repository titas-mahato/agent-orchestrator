(() => {
  // Window tabs (Diff Merge vs Lane Telemetry)
  const tabs = document.querySelectorAll('.window-tab');
  const panels = document.querySelectorAll('.preview-panel');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-tab');
      tabs.forEach((t) => t.classList.remove('active'));
      panels.forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      const panel = document.getElementById(`panel-${target}`);
      if (panel) panel.classList.add('active');
    });
  });

  // Simulated lane patch merge feedback
  const mergeStatus = document.getElementById('mergeStatus');
  document.querySelectorAll('[data-merge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lane = btn.getAttribute('data-merge');
      if (mergeStatus) {
        mergeStatus.textContent = `Simulated git apply: merged patch from ${lane} cleanly into main workspace.`;
      }
    });
  });

  // Master-detail Assurance Matrix tabs
  const ASSURANCE_DATA = {
    worktree: {
      tier: '01 • Worktree Isolation',
      summary:
        'When enabled on a git workspace, each lane spawns inside its own worktree directory and branch so parallel agents never overwrite each other’s files.',
      items: [
        { ok: true, text: 'Separate git worktree directory and branch per lane during pipeline runs.' },
        { ok: true, text: 'Side-by-side diff inspection before any patch touches your main working tree.' },
        { ok: false, text: 'Does not prevent an agent from running global OS commands outside its working directory.' },
      ],
      note: 'Honest scope: File-level git separation — not a filesystem sandbox or virtual machine.',
    },
    profiles: {
      tier: '02 • Env-Folder Separation',
      summary:
        'Profiles spawn each CLI tool with separate config directories (CLAUDE_CONFIG_DIR, CODEX_HOME, GEMINI_HOME, GROK_HOME) so multiple accounts do not collide.',
      items: [
        { ok: true, text: 'Runs Personal and Work CLI accounts side-by-side with distinct config folders.' },
        { ok: true, text: 'Rejects token-shaped strings (API keys, PATs, Bearer headers) in profile fields.' },
        { ok: false, text: 'Not OS-level containerization — every agent still runs under your Windows user permissions.' },
      ],
      note: 'Honest scope: Environment-folder separation — never store API keys in profile settings.',
    },
    storage: {
      tier: '03 • Encrypted History & Local Estimates',
      summary:
        'Pipeline run journals are encrypted at rest with Electron safeStorage when available, while Quota Radar tracks local rolling countdown estimates.',
      items: [
        { ok: true, text: 'Encrypts stored run-history.json via safeStorage.encryptString() when supported.' },
        { ok: true, text: 'Redacts tokens and OS user-home paths from copied summaries and exported logs.' },
        { ok: false, text: 'Quota Radar does not query Anthropic, OpenAI, or Google rate-limit APIs.' },
      ],
      note: 'Honest scope: Local-only persistence and estimates — external account usage is not tracked.',
    },
  };

  const railTabs = document.querySelectorAll('.rail-tab');
  const detailEl = document.getElementById('assuranceDetail');

  const renderAssurance = (key) => {
    const data = ASSURANCE_DATA[key];
    if (!data || !detailEl) return;

    const listHtml = data.items
      .map(
        (item) =>
          `<li><span class="${item.ok ? 'mark-yes' : 'mark-no'}">${
            item.ok ? '&#10003;' : '&mdash;'
          }</span><span>${item.text}</span></li>`
      )
      .join('');

    detailEl.innerHTML = `
      <div class="assurance-tier">${data.tier}</div>
      <p class="assurance-summary">${data.summary}</p>
      <ul class="assurance-list">${listHtml}</ul>
      <div class="terminology-box">${data.note}</div>
    `;
  };

  railTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      railTabs.forEach((t) => t.classList.remove('active'));
      btn.classList.add('active');
      renderAssurance(btn.getAttribute('data-assurance'));
    });
  });

  // Copy-to-clipboard buttons
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy') || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        const prev = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => {
          btn.textContent = prev;
        }, 1500);
      } catch {
        btn.textContent = 'Failed';
      }
    });
  });

  // Sticky header scroll-spy highlighting
  const spyLinks = document.querySelectorAll('[data-spy]');
  const spySections = Array.from(spyLinks)
    .map((link) => document.getElementById(link.getAttribute('data-spy')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && spySections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            spyLinks.forEach((l) => {
              l.classList.toggle('active', l.getAttribute('data-spy') === id);
            });
          }
        });
      },
      { rootMargin: '-30% 0px -55% 0px' }
    );
    spySections.forEach((sec) => observer.observe(sec));
  }
})();
