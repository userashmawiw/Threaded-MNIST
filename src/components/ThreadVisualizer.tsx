import { ThreadState } from '../types';
import { motion } from 'motion/react';
import { Cpu, Hourglass, CheckCircle2, Circle } from 'lucide-react';

interface ThreadVisualizerProps {
  threads: ThreadState[];
}

export default function ThreadVisualizer({ threads }: ThreadVisualizerProps) {
  // Group threads by layer
  const flattenThreads = threads.filter((t) => t.layer === 'flatten');
  const dense1Threads = threads.filter((t) => t.layer === 'dense1');
  const dense2Threads = threads.filter((t) => t.layer === 'dense2');

  const getStatusIcon = (status: ThreadState['status']) => {
    switch (status) {
      case 'running':
        return <Cpu className="w-3 h-3 text-cyan-400 animate-pulse" />;
      case 'waiting':
        return <Hourglass className="w-3 h-3 text-amber-400 animate-spin" style={{ animationDuration: '3s' }} />;
      case 'completed':
        return <CheckCircle2 className="w-3 h-3 text-emerald-400" />;
      default:
        return <Circle className="w-3 h-3 text-slate-600" />;
    }
  };

  const getStatusClass = (status: ThreadState['status']) => {
    switch (status) {
      case 'running':
        return 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200 shadow-[0_0_8px_rgba(6,182,212,0.15)]';
      case 'waiting':
        return 'bg-amber-500/5 border-amber-500/20 text-amber-200';
      case 'completed':
        return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300';
      default:
        return 'bg-white/5 border-white/5 text-slate-500';
    }
  };

  const renderColumn = (title: string, columnThreads: ThreadState[], colorClass: string) => {
    const activeCount = columnThreads.filter((t) => t.status === 'running').length;
    const waitingCount = columnThreads.filter((t) => t.status === 'waiting').length;
    const completedCount = columnThreads.filter((t) => t.status === 'completed').length;
    const totalCount = columnThreads.length;

    return (
      <div className="bg-black/40 border border-white/5 rounded-xl p-3 flex flex-col h-[320px]">
        {/* Column Header */}
        <div className="border-b border-white/10 pb-2 mb-3">
          <div className="flex items-center justify-between mb-1">
            <span className={`text-xs font-bold tracking-wider font-mono ${colorClass}`}>{title}</span>
            <span className="text-[10px] bg-white/5 text-slate-400 px-1.5 py-0.5 rounded font-mono border border-white/5">
              N = {totalCount}
            </span>
          </div>
          {/* Layer Stats */}
          <div className="flex space-x-2 text-[8px] font-mono text-slate-400">
            <span className={activeCount > 0 ? 'text-cyan-400' : ''}>Active: {activeCount}</span>
            <span className={waitingCount > 0 ? 'text-amber-400' : ''}>Wait: {waitingCount}</span>
            <span className="text-emerald-400">Done: {completedCount}/{totalCount}</span>
          </div>
        </div>

        {/* Thread List Grid */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 scrollbar-thin scrollbar-thumb-white/10">
          {columnThreads.map((thread) => (
            <div
              key={thread.id}
              className={`p-2 rounded-lg border text-[10px] font-mono flex flex-col transition-all duration-300 ${getStatusClass(
                thread.status
              )}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold truncate max-w-[80px]">{thread.name}</span>
                <span className="flex items-center space-x-1 flex-shrink-0">
                  {getStatusIcon(thread.status)}
                  <span className="text-[8px] uppercase select-none">{thread.status}</span>
                </span>
              </div>

              {/* Thread Progress Bar */}
              <div className="w-full bg-black/40 rounded-full h-1 overflow-hidden mt-1 border border-white/5">
                <motion.div
                  className={`h-full ${
                    thread.status === 'running'
                      ? 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.6)]'
                      : thread.status === 'completed'
                      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]'
                      : thread.status === 'waiting'
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-white/10'
                  }`}
                  style={{ width: `${thread.progress}%` }}
                  animate={{ width: `${thread.progress}%` }}
                  transition={{ duration: 0.15 }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div id="thread-visualizer" className="bg-white/5 border border-white/10 rounded-xl p-6 text-slate-300 backdrop-blur-md shadow-2xl flex flex-col">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xs font-semibold tracking-widest uppercase text-white">Active Thread Pools</h3>
        <div className="flex space-x-3 text-[10px] font-mono text-slate-500">
          <span className="flex items-center"><span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mr-1 animate-pulse shadow-[0_0_6px_rgba(6,182,212,0.8)]"></span> Running</span>
          <span className="flex items-center"><span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1 animate-pulse shadow-[0_0_6px_rgba(245,158,11,0.8)]"></span> Waiting</span>
          <span className="flex items-center"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1 shadow-[0_0_6px_rgba(16,185,129,0.8)]"></span> Done</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {renderColumn('L1: FLATTEN', flattenThreads, 'text-cyan-400')}
        {renderColumn('L2: DENSE 1 (RELU)', dense1Threads, 'text-purple-400')}
        {renderColumn('L3: DENSE 2 (SOFTMAX)', dense2Threads, 'text-fuchsia-400')}
      </div>
    </div>
  );
}
