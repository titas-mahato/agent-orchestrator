(() => {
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

  const mergeStatus = document.getElementById('mergeStatus');
  document.querySelectorAll('[data-merge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lane = btn.getAttribute('data-merge');
      if (mergeStatus) {
        mergeStatus.textContent = `Simulated git apply: merged patch from ${lane} cleanly into main workspace.`;
      }
    });
  });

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
})();
