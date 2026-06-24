import { useEffect, useRef, useState } from 'react';
import { LogMessage } from '../types';
import { Terminal, ShieldAlert, Check, RefreshCw, Layers } from 'lucide-react';

interface ConsolePanelProps {
  logs: LogMessage[];
  onClear: () => void;
}

export default function ConsolePanel({ logs, onClear }: ConsolePanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [filterType, setFilterType] = useState<string>('all');

  // Auto-scroll to bottom of terminal when logs change
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  const filteredLogs = logs.filter((log) => {
    if (filterType === 'all') return true;
    if (filterType === 'flatten') return log.type === 'flatten';
    if (filterType === 'dense1') return log.type === 'dense1';
    if (filterType === 'dense2') return log.type === 'dense2';
    if (filterType === 'system') return ['info', 'success', 'warning', 'error'].includes(log.type);
    return true;
  });

  const getLogColors = (type: LogMessage['type']) => {
    switch (type) {
      case 'success':
        return 'text-emerald-400';
      case 'warning':
        return 'text-amber-400';
      case 'error':
        return 'text-rose-400 font-bold';
      case 'flatten':
        return 'text-cyan-400';
      case 'dense1':
        return 'text-purple-400';
      case 'dense2':
        return 'text-fuchsia-400';
      default:
        return 'text-slate-300';
    }
  };

  const getIcon = (type: LogMessage['type']) => {
    switch (type) {
      case 'success':
        return <Check className="w-3.5 h-3.5 text-emerald-500 mr-1.5 flex-shrink-0" />;
      case 'error':
        return <ShieldAlert className="w-3.5 h-3.5 text-rose-500 mr-1.5 flex-shrink-0" />;
      case 'flatten':
      case 'dense1':
      case 'dense2':
        return <Layers className="w-3.5 h-3.5 text-slate-500 mr-1.5 flex-shrink-0" />;
      default:
        return <Terminal className="w-3.5 h-3.5 text-slate-400 mr-1.5 flex-shrink-0" />;
    }
  };

  return (
    <div id="console-panel" className="bg-white/5 border border-white/10 rounded-xl overflow-hidden flex flex-col h-[280px] backdrop-blur-md shadow-2xl">
      {/* Terminal Header */}
      <div className="bg-white/5 px-4 py-3 flex items-center justify-between border-b border-white/10 flex-shrink-0">
        <div className="flex items-center space-x-2">
          {/* Virtual Windows/Mac Control Buttons */}
          <div className="flex space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500/50 inline-block"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500/50 inline-block"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/50 inline-block"></span>
          </div>
          <span className="text-xs font-mono text-slate-400 select-none pl-2 flex items-center tracking-wider">
            <Terminal className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
            SYSTEM_LOG (SEQUENTIAL PIPELINE)
          </span>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-black/40 text-slate-300 text-[10px] font-mono px-2.5 py-1 rounded border border-white/10 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="all">ALL OUT</option>
            <option value="flatten">FLATTEN</option>
            <option value="dense1">DENSE1</option>
            <option value="dense2">DENSE2</option>
            <option value="system">SYS</option>
          </select>
          <button
            onClick={onClear}
            className="bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-400 text-[10px] font-mono px-2.5 py-1 rounded flex items-center transition-all duration-200 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3 mr-1" />
            CLEAR
          </button>
        </div>
      </div>

      {/* Terminal Output */}
      <div
        ref={containerRef}
        className="flex-1 p-4 overflow-y-auto font-mono text-xs leading-relaxed space-y-1.5 select-text scrollbar-thin scrollbar-thumb-slate-800"
      >
        {filteredLogs.length === 0 ? (
          <div className="text-slate-600 italic flex items-center justify-center h-full text-[11px]">
            <span>$ Waiting for pipeline output... run training or classification to generate logs.</span>
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div key={log.id} className="flex items-start hover:bg-slate-900/30 py-0.5 px-1 rounded transition">
              <span className="text-slate-600 mr-2 select-none text-[10px] pt-0.5">{log.timestamp}</span>
              <div className="flex items-center">
                {getIcon(log.type)}
                <span className={`${getLogColors(log.type)} whitespace-pre-wrap`}>
                  {log.text}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
