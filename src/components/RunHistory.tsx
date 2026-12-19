import React, { useEffect, useState } from 'react';
import {
  History,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  Download,
  Copy,
  Check,
  Filter,
  ChevronDown,
  ChevronRight,
  FolderGit2,
} from 'lucide-react';
import type { RunHistoryRecord } from '../types/index.js';
import { redactSensitiveText } from '../utils/redactor.js';

export const RunHistory: React.FC = () => {
  const [history, setHistory] = useState<RunHistoryRecord[]>([]);
  const [filter, setFilter] = useState<'all' | 'success' | 'failed' | 'interrupted'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);
  const [selectedLaneTab, setSelectedLaneTab] = useState<Record<string, string>>({});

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
    await navigator.clipboard.writeText(redactSensitiveText(record.summary));
    setCopiedId(record.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleExportMarkdown = () => {
    if (history.length === 0) return;

    let md = `# Agent Orchestrator — Execution Run History\n\n`;
    md += `Exported: ${new Date().toLocaleString()} (tokens and home paths redacted)\n\n`;

    history.forEach((rec, idx) => {
      md += `### ${idx + 1}. ${rec.pipelineName} (${rec.status.toUpperCase()})\n`;
      md += `- **Date**: ${new Date(rec.timestamp).toLocaleString()}\n`;
      md += `- **Duration**: ${rec.durationSeconds}s\n`;
      if (rec.workspacePath) {
        md += `- **Workspace**: \`${redactSensitiveText(rec.workspacePath)}\`\n`;
      }
      md += `\n#### Synthesized Consensus\n\`\`\`text\n${redactSensitiveText(rec.summary)}\n\`\`\`\n\n`;

      if (rec.laneOutputs && Object.keys(rec.laneOutputs).length > 0) {
        md += `#### Individual Agent Lane Findings\n`;
        for (const [laneId, output] of Object.entries(rec.laneOutputs)) {
          const status = rec.laneStatuses?.[laneId]?.state || 'recorded';
          md += `##### Lane: ${laneId} (${status})\n\`\`\`text\n${redactSensitiveText(output)}\n\`\`\`\n\n`;
        }
      }
      md += `---\n\n`;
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

      {/* Telemetry Summary Bar */}
      {history.length > 0 && (() => {
        const avgDuration = Math.round(
          history.reduce((sum, r) => sum + (r.durationSeconds || 0), 0) / history.length
        );
        const failedRuns = history.filter((r) => r.status === 'failed').length;
        const failureRate = Math.round((failedRuns / history.length) * 100);

        let fastestLane = 'N/A';
        let fastestMs = Infinity;
        for (const rec of history) {
          if (!rec.laneStatuses) continue;
          for (const [laneId, st] of Object.entries(rec.laneStatuses)) {
            if (st.state === 'done' && st.startedAt && st.finishedAt) {
              const dur = st.finishedAt - st.startedAt;
              if (dur >= 0 && dur < fastestMs) {
                fastestMs = dur;
                fastestLane = `${laneId} (${(dur / 1000).toFixed(1)}s)`;
              }
            }
          }
        }

        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 text-xs">
            <div className="p-3 rounded-lg bg-cyber-900 border border-cyber-800">
              <div className="text-slate-400 text-[11px]">Total Runs</div>
              <div className="text-base font-mono font-bold text-slate-100">{history.length}</div>
            </div>
            <div className="p-3 rounded-lg bg-cyber-900 border border-cyber-800">
              <div className="text-slate-400 text-[11px]">Avg Duration</div>
              <div className="text-base font-mono font-bold text-cyber-accent">{avgDuration}s</div>
            </div>
            <div className="p-3 rounded-lg bg-cyber-900 border border-cyber-800">
              <div className="text-slate-400 text-[11px]">Fastest Lane</div>
              <div className="text-sm font-mono font-bold text-cyber-neon truncate" title={fastestLane}>
                {fastestLane}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-cyber-900 border border-cyber-800">
              <div className="text-slate-400 text-[11px]">Failure Rate</div>
              <div className="text-base font-mono font-bold text-slate-100">{failureRate}%</div>
            </div>
          </div>
        );
      })()}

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
          <button
            onClick={() => setFilter('interrupted')}
            className={`px-2.5 py-1 rounded transition ${
              filter === 'interrupted'
                ? 'bg-cyber-800 text-cyber-warning font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Interrupted ({history.filter((h) => h.status === 'interrupted').length})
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
                  ) : record.status === 'interrupted' ? (
                    <AlertTriangle className="w-4 h-4 text-cyber-warning" />
                  ) : (
                    <XCircle className="w-4 h-4 text-cyber-danger" />
                  )}
                  <span className="font-semibold text-slate-200">{record.pipelineName}</span>
                  {record.status === 'interrupted' && (
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-cyber-warning/15 text-cyber-warning border border-cyber-warning/30">
                      Interrupted
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-slate-400 text-[11px]">
                  {record.workspacePath && (
                    <span className="hidden sm:flex items-center gap-1 font-mono text-slate-500 max-w-[180px] truncate" title={redactSensitiveText(record.workspacePath)}>
                      <FolderGit2 className="w-3 h-3 text-cyber-accent shrink-0" />
                      {redactSensitiveText(record.workspacePath)}
                    </span>
                  )}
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

              {/* Lane Outputs Accordion */}
              {record.laneOutputs && Object.keys(record.laneOutputs).length > 0 && (
                <div className="mt-1 pt-2 border-t border-cyber-800/60">
                  <button
                    onClick={() =>
                      setExpandedRecordId(
                        expandedRecordId === record.id ? null : record.id
                      )
                    }
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyber-accent font-medium transition"
                  >
                    {expandedRecordId === record.id ? (
                      <ChevronDown className="w-3.5 h-3.5 text-cyber-accent" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>
                      Inspect Raw Lane Findings ({Object.keys(record.laneOutputs).length} agents)
                    </span>
                  </button>

                  {expandedRecordId === record.id && (
                    <div className="mt-2.5 flex flex-col gap-2">
                      <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
                        {Object.keys(record.laneOutputs).map((laneId) => {
                          const currentLane = selectedLaneTab[record.id] || Object.keys(record.laneOutputs!)[0];
                          const isLaneSelected = currentLane === laneId;
                          return (
                            <button
                              key={laneId}
                              onClick={() =>
                                setSelectedLaneTab({
                                  ...selectedLaneTab,
                                  [record.id]: laneId,
                                })
                              }
                              className={`px-2.5 py-1 rounded text-[11px] font-mono transition ${
                                isLaneSelected
                                  ? 'bg-cyber-800 text-cyber-neon border border-cyber-neon/40'
                                  : 'bg-cyber-950 text-slate-400 hover:text-slate-200 border border-cyber-800'
                              }`}
                            >
                              {laneId}
                            </button>
                          );
                        })}
                      </div>

                      {(() => {
                        const currentLane = selectedLaneTab[record.id] || Object.keys(record.laneOutputs)[0];
                        const laneText = record.laneOutputs[currentLane] || '';
                        return (
                          <pre className="text-xs font-mono text-slate-300 bg-cyber-950 p-2.5 rounded border border-cyber-800/90 whitespace-pre-wrap max-h-48 overflow-y-auto">
                            {laneText || 'No output recorded for this lane.'}
                          </pre>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
