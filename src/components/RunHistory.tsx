import React, { useEffect, useState } from 'react';
import { History, CheckCircle, XCircle, Clock, Download, Copy, Check, Filter } from 'lucide-react';
import type { RunHistoryRecord } from '../types/index.js';

export const RunHistory: React.FC = () => {
  const [history, setHistory] = useState<RunHistoryRecord[]>([]);
  const [filter, setFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    (window as any).electronAPI?.getRunHistory().then((data: RunHistoryRecord[]) => {
      if (data) setHistory(data);
    });
  }, []);

  const filteredHistory = history.filter((item) => {
    if (filter === 'all') return true;
    return item.status === filter;
  });

  const handleCopySummary = async (record: RunHistoryRecord) => {
    await navigator.clipboard.writeText(record.summary);
    setCopiedId(record.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleExportMarkdown = () => {
    if (history.length === 0) return;

    let md = `# Agent Orchestrator — Execution Run History\n\n`;
    md += `Exported: ${new Date().toLocaleString()}\n\n`;

    history.forEach((rec, idx) => {
      md += `### ${idx + 1}. ${rec.pipelineName} (${rec.status.toUpperCase()})\n`;
      md += `- **Date**: ${new Date(rec.timestamp).toLocaleString()}\n`;
      md += `- **Duration**: ${rec.durationSeconds}s\n`;
      md += `\n\`\`\`text\n${rec.summary}\n\`\`\`\n\n---\n\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orchestrator-run-history-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 p-6 bg-cyber-950 overflow-y-auto max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <History className="w-5 h-5 text-cyber-accent" />
            Execution Run History
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Audit log of past multi-agent pipeline runs, barrier settlements, and synthesized outcomes.
          </p>
        </div>

        {history.length > 0 && (
          <button
            onClick={handleExportMarkdown}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded bg-cyber-850 hover:bg-cyber-800 text-slate-200 border border-cyber-700 transition"
          >
            <Download className="w-3.5 h-3.5 text-cyber-accent" />
            <span>Export Markdown</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      {history.length > 0 && (
        <div className="flex items-center gap-2 mb-4 text-xs">
          <Filter className="w-3.5 h-3.5 text-slate-500" />
          <button
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 rounded transition ${
              filter === 'all'
                ? 'bg-cyber-800 text-cyber-accent font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({history.length})
          </button>
          <button
            onClick={() => setFilter('success')}
            className={`px-2.5 py-1 rounded transition ${
              filter === 'success'
                ? 'bg-cyber-800 text-cyber-neon font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Success ({history.filter((h) => h.status === 'success').length})
          </button>
          <button
            onClick={() => setFilter('failed')}
            className={`px-2.5 py-1 rounded transition ${
              filter === 'failed'
                ? 'bg-cyber-800 text-cyber-danger font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Failed ({history.filter((h) => h.status === 'failed').length})
          </button>
        </div>
      )}

      {filteredHistory.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-sm bg-cyber-900/40 rounded-xl border border-cyber-800">
          No pipeline runs recorded matching this filter.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredHistory.map((record) => (
            <div
              key={record.id}
              className="p-4 rounded-lg bg-cyber-900 border border-cyber-800 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  {record.status === 'success' ? (
                    <CheckCircle className="w-4 h-4 text-cyber-neon" />
                  ) : (
                    <XCircle className="w-4 h-4 text-cyber-danger" />
                  )}
                  <span className="font-semibold text-slate-200">{record.pipelineName}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-400 text-[11px]">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {record.durationSeconds}s
                  </span>
                  <span>{new Date(record.timestamp).toLocaleTimeString()}</span>
                  <button
                    onClick={() => handleCopySummary(record)}
                    title="Copy summary"
                    className="p-1 hover:text-cyber-accent rounded hover:bg-cyber-800 transition"
                  >
                    {copiedId === record.id ? (
                      <Check className="w-3.5 h-3.5 text-cyber-neon" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-cyber-950 p-3 rounded text-xs text-slate-300 font-mono whitespace-pre-wrap max-h-40 overflow-y-auto border border-cyber-800/80">
                {record.summary}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
