import React, { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

interface TerminalViewProps {
  sessionId: string;
  isActive: boolean;
  onData?: (data: string) => void;
}

export const TerminalView: React.FC<TerminalViewProps> = ({ sessionId, isActive }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'bar',
      fontSize: 13,
      fontFamily: "'Fira Code', 'JetBrains Mono', Consolas, monospace",
      theme: {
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
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    // Send user keystrokes to Electron PTY backend
    const disposable = term.onData((data) => {
      (window as any).electronAPI?.writeSession(sessionId, data);
    });

    // Listen for incoming data from PTY
    const cleanupListener = (window as any).electronAPI?.onSessionData(({ id, data }: { id: string; data: string }) => {
      if (id === sessionId) {
        term.write(data);
      }
    });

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
      window.removeEventListener('resize', handleResize);
      disposable.dispose();
      cleanupListener?.();
      term.dispose();
    };
  }, [sessionId]);

  useEffect(() => {
    if (isActive && fitAddonRef.current) {
      setTimeout(() => fitAddonRef.current?.fit(), 100);
    }
  }, [isActive]);

  return (
    <div className="relative w-full h-full bg-[#0b0f19] p-2 overflow-hidden rounded border border-cyber-800">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
