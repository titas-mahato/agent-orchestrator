import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { Trash2, Copy, AlertOctagon, Check, Download, Maximize2, Minimize2, Search, X } from 'lucide-react';
import '@xterm/xterm/css/xterm.css';
import type { SessionStatus, TerminalThemeName } from '../types/index.js';
import { detectAttentionPrompt } from '../utils/attention.js';

const TERMINAL_THEMES: Record<TerminalThemeName, any> = {
  cyberpunk: {
    background: '#0b0f19',
    foreground: '#e2e8f0',
    cursor: '#00f0ff',
    selectionBackground: 'rgba(0, 240, 255, 0.25)',
    black: '#0f172a',
    red: '#ef4444',
    green: '#10b981',
    yellow: '#f59e0b',
    blue: '#3b82f6',
    magenta: '#a855f7',
    cyan: '#00f0ff',
    white: '#f8fafc',
    brightBlack: '#475569',
    brightRed: '#f87171',
    brightGreen: '#34d399',
    brightYellow: '#fbbf24',
    brightBlue: '#60a5fa',
    brightMagenta: '#c084fc',
    brightCyan: '#38bdf8',
    brightWhite: '#ffffff',
  },
  tokyoNight: {
    background: '#16161e',
    foreground: '#a9b1d6',
    cursor: '#bb9af7',
    selectionBackground: 'rgba(187, 154, 247, 0.3)',
    black: '#32344a',
    red: '#f7768e',
    green: '#9ece6a',
    yellow: '#e0af68',
    blue: '#7aa2f7',
    magenta: '#bb9af7',
    cyan: '#7dcfff',
    white: '#c0caf5',
    brightBlack: '#444b6a',
    brightRed: '#ff7b72',
    brightGreen: '#7ee787',
    brightYellow: '#d29922',
    brightBlue: '#58a6ff',
    brightMagenta: '#bc8cff',
    brightCyan: '#39c5cf',
    brightWhite: '#ffffff',
  },
  matrix: {
    background: '#030a04',
    foreground: '#00ff66',
    cursor: '#00ff66',
    selectionBackground: 'rgba(0, 255, 102, 0.35)',
    black: '#001a00',
    red: '#ff3333',
    green: '#00ff66',
    yellow: '#ccff00',
    blue: '#00ccff',
    magenta: '#cc00ff',
    cyan: '#00ffcc',
    white: '#e6ffe6',
    brightBlack: '#004d00',
    brightRed: '#ff6666',
    brightGreen: '#33ff33',
    brightYellow: '#ffff66',
    brightBlue: '#66ffff',
    brightMagenta: '#ff66ff',
    brightCyan: '#66ffcc',
    brightWhite: '#ffffff',
  },
  monokai: {
    background: '#272822',
    foreground: '#f8f8f2',
    cursor: '#f8f8f0',
    selectionBackground: 'rgba(248, 248, 242, 0.25)',
    black: '#383830',
    red: '#f92672',
    green: '#a6e22e',
    yellow: '#f4bf75',
    blue: '#66d9ef',
    magenta: '#ae81ff',
    cyan: '#a1efe4',
    white: '#f9f8f5',
    brightBlack: '#75715e',
    brightRed: '#f92672',
    brightGreen: '#a6e22e',
    brightYellow: '#e6db74',
    brightBlue: '#66d9ef',
    brightMagenta: '#ae81ff',
    brightCyan: '#a1efe4',
    brightWhite: '#f8f8f2',
  },
};

interface TerminalViewProps {
  sessionId: string;
  isActive: boolean;
  fontSize?: number;
  themeName?: TerminalThemeName;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
  onStatusChange?: (status: SessionStatus) => void;
  onData?: (data: string) => void;
}

export const TerminalView: React.FC<TerminalViewProps> = ({
  sessionId,
  isActive,
  fontSize = 13,
  themeName = 'cyberpunk',
  isMaximized = false,
  onToggleMaximize,
  onStatusChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [copied, setCopied] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatchInfo, setSearchMatchInfo] = useState<string>('');

  useEffect(() => {
    if (!containerRef.current) return;

    const termTheme = TERMINAL_THEMES[themeName] || TERMINAL_THEMES.cyberpunk;

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'bar',
      scrollback: 5000,
      fontSize,
      fontFamily: "'Fira Code', 'JetBrains Mono', Consolas, monospace",
      theme: termTheme,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    // Send user keystrokes to Electron PTY backend
    const disposable = term.onData((data) => {
      (window as any).electronAPI?.writeSession(sessionId, data);
    });

    // Listen for incoming data from PTY & detect permission prompts
    const cleanupListener = (window as any).electronAPI?.onSessionData(
      ({ id, data }: { id: string; data: string }) => {
        if (id === sessionId) {
          term.write(data);
          if (idleTimer) clearTimeout(idleTimer);

          if (detectAttentionPrompt(data)) {
            onStatusChange?.('waiting_input');
            (window as any).electronAPI?.sendNotification({
              title: 'Agent Waiting for Input',
              body: 'A terminal lane paused on a confirmation or permission prompt.',
            });
          } else {
            onStatusChange?.('running');
            idleTimer = setTimeout(() => {
              onStatusChange?.('idle');
            }, 1500);
          }
        }
      }
    );

    const cleanupExit = (window as any).electronAPI?.onSessionExit(
      ({ id }: { id: string }) => {
        if (id === sessionId) {
          if (idleTimer) clearTimeout(idleTimer);
          onStatusChange?.('exited');
        }
      }
    );

    const handleResize = () => {
      if (fitAddonRef.current && termRef.current) {
        fitAddonRef.current.fit();
        (window as any).electronAPI?.resizeSession(
          sessionId,
          termRef.current.cols,
          termRef.current.rows
        );
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      if (idleTimer) clearTimeout(idleTimer);
      window.removeEventListener('resize', handleResize);
      disposable.dispose();
      cleanupListener?.();
      cleanupExit?.();
      term.dispose();
    };
  }, [sessionId]);

  // Handle dynamic font size adjustments
  useEffect(() => {
    if (termRef.current && fitAddonRef.current) {
      termRef.current.options.fontSize = fontSize;
      setTimeout(() => fitAddonRef.current?.fit(), 50);
    }
  }, [fontSize]);

  // Handle dynamic theme switching
  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.theme = TERMINAL_THEMES[themeName] || TERMINAL_THEMES.cyberpunk;
    }
  }, [themeName]);

  useEffect(() => {
    if (isActive && fitAddonRef.current) {
      setTimeout(() => fitAddonRef.current?.fit(), 100);
    }
  }, [isActive, isMaximized]);

  const handleClear = () => {
    termRef.current?.clear();
  };

  const handleCopySelection = async () => {
    const selection = termRef.current?.getSelection();
    if (selection) {
      await navigator.clipboard.writeText(selection);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleInterrupt = () => {
    // Send SIGINT / Ctrl+C
    (window as any).electronAPI?.writeSession(sessionId, '\x03');
  };

  const handleExportLog = async () => {
    if (!termRef.current) return;
    termRef.current.selectAll();
    const content = termRef.current.getSelection() || '';
    termRef.current.clearSelection();
    await (window as any).electronAPI?.exportSessionLog(sessionId, content);
  };

  const handleFindInScrollback = (query: string) => {
    setSearchQuery(query);
    if (!termRef.current || !query.trim()) {
      setSearchMatchInfo('');
      return;
    }
    const buf = termRef.current.buffer.active;
    const needle = query.toLowerCase();
    const matches: number[] = [];
    for (let i = 0; i < buf.length; i++) {
      const line = buf.getLine(i)?.translateToString(true) || '';
      if (line.toLowerCase().includes(needle)) {
        matches.push(i);
      }
    }
    if (matches.length > 0) {
      termRef.current.scrollToLine(matches[matches.length - 1]);
      setSearchMatchInfo(`${matches.length} match${matches.length > 1 ? 'es' : ''}`);
    } else {
      setSearchMatchInfo('0 matches');
    }
  };

  return (
    <div className="relative group w-full h-full bg-[#0b0f19] p-2 overflow-hidden rounded border border-cyber-800">
      {/* Terminal Search Bar */}
      {showSearch && (
        <div className="absolute top-2 left-3 z-30 flex items-center gap-1.5 bg-cyber-900/95 border border-cyber-700 rounded px-2 py-1 text-xs shadow-xl">
          <Search className="w-3.5 h-3.5 text-cyber-accent" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => handleFindInScrollback(e.target.value)}
            placeholder="Search scrollback..."
            className="bg-transparent text-slate-100 placeholder-slate-500 focus:outline-none w-40 font-mono text-xs"
          />
          {searchMatchInfo && (
            <span className="text-[10px] font-mono text-cyber-neon">{searchMatchInfo}</span>
          )}
          <button
            onClick={() => {
              setShowSearch(false);
              setSearchQuery('');
              setSearchMatchInfo('');
            }}
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quick Action Floating Bar */}
      <div className="absolute top-2 right-4 z-20 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-cyber-900/90 backdrop-blur-sm border border-cyber-700/60 rounded px-1.5 py-1 text-slate-300 shadow-lg">
        <button
          onClick={() => setShowSearch((s) => !s)}
          title="Search terminal scrollback"
          className="p-1 hover:text-cyber-accent rounded hover:bg-cyber-800 transition"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
        {onToggleMaximize && (
          <button
            onClick={onToggleMaximize}
            title={isMaximized ? 'Restore View' : 'Maximize Lane (Full screen)'}
            className="p-1 hover:text-cyber-accent rounded hover:bg-cyber-800 transition"
          >
            {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}
        <button
          onClick={handleExportLog}
          title="Export terminal transcript (.log)"
          className="p-1 hover:text-cyber-accent rounded hover:bg-cyber-800 transition"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleCopySelection}
          title="Copy selected text"
          className="p-1 hover:text-cyber-accent rounded hover:bg-cyber-800 transition"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-cyber-neon" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={handleInterrupt}
          title="Interrupt running process (Ctrl+C)"
          className="p-1 hover:text-cyber-danger rounded hover:bg-cyber-800 transition"
        >
          <AlertOctagon className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleClear}
          title="Clear terminal screen"
          className="p-1 hover:text-cyber-accent rounded hover:bg-cyber-800 transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
