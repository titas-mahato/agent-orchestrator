import React, { useEffect, useState } from 'react';
import { History, CheckCircle, XCircle, Clock, FileText } from 'lucide-react';
import type { RunHistoryRecord } from '../types/index.js';

export const RunHistory: React.FC = () => {
  const [history, setHistory] = useState<RunHistoryRecord[]>([]);

  useEffect(() => {
    (window as any).electronAPI?.getRunHistory().then((data: RunHistoryRecord[]) => {
      if (data) setHistory(data);
    });
  }, []);

  return (
    <div className="flex-1 p-6 bg-cyber-950 overflow-y-auto max-w-4xl mx-auto w-full">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <History className="w-5 h-5 text-cyber-accent" />
          Execution Run History
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Audit log of past multi-agent pipeline runs, barrier settlements, and synthesized outcomes.
        </p>
      </div>

      {history.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-sm bg-cyber-900/40 rounded-xl border border-cyber-800">
          No pipeline runs recorded yet. Execute a pipeline from the Pipelines tab to see telemetry here.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {history.map((record) => (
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
