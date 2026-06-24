import { SemaphoreState } from '../types';
import { Lock, Unlock, HelpCircle, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SemaphoreVisualizerProps {
  semFlatToD1: SemaphoreState;
  semD1ToD2: SemaphoreState;
}

export default function SemaphoreVisualizer({ semFlatToD1, semD1ToD2 }: SemaphoreVisualizerProps) {
  return (
    <div id="semaphore-visualizer" className="bg-white/5 border border-white/10 rounded-xl p-6 text-slate-300 backdrop-blur-md shadow-2xl">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xs font-semibold tracking-widest uppercase text-white">OS Semaphore Engine</h3>
        <span className="text-[10px] font-mono bg-white/5 text-slate-400 px-2 py-0.5 rounded border border-white/5">
          Count = Signals Available
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Semaphore 1 */}
        <div className="bg-black/40 border border-white/5 rounded-xl p-4 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs font-bold text-cyan-400">sem_flat_to_d1</span>
            <div className="flex items-center space-x-1.5">
              {semFlatToD1.count > 0 ? (
                <span className="flex items-center text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20 font-mono">
                  <Unlock className="w-3 h-3 mr-1" />
                  Unlocked
                </span>
              ) : (
                <span className="flex items-center text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20 font-mono">
                  <Lock className="w-3 h-3 mr-1" />
                  Locked (0)
                </span>
              )}
            </div>
          </div>

          <p className="text-[10px] text-slate-400 mb-4 leading-snug">
            Enforces coordination: <strong>Flatten</strong> layer must complete its forward pass before <strong>Dense1</strong> threads are released to run.
          </p>

          <div className="flex items-center justify-between mb-3 bg-black/25 p-2 rounded border border-white/5">
            <span className="text-[10px] text-slate-500 font-mono">SIGNAL COUNT:</span>
            <motion.span
              key={semFlatToD1.count}
              initial={{ scale: 1.5, color: '#22c55e' }}
              animate={{ scale: 1, color: semFlatToD1.count > 0 ? '#10b981' : '#f59e0b' }}
              className="text-base font-mono font-bold"
            >
              {semFlatToD1.count}
            </motion.span>
          </div>

          {/* Waiting Queue */}
          <div className="mt-1">
            <div className="flex justify-between items-center mb-1.5 text-[10px] font-mono text-slate-500">
              <span>WAITING QUEUE:</span>
              <span className="text-amber-500">{semFlatToD1.waitingThreads.length} threads blocked</span>
            </div>
            <div className="bg-black/25 rounded-lg p-2 min-h-[44px] flex flex-wrap gap-1 items-center border border-white/5">
              <AnimatePresence>
                {semFlatToD1.waitingThreads.length === 0 ? (
                  <span className="text-[9px] text-slate-600 font-mono italic">Queue empty (no threads blocked)</span>
                ) : (
                  semFlatToD1.waitingThreads.map((tName) => (
                    <motion.span
                      key={tName}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-amber-950/40 text-amber-400 border border-amber-900/50 rounded px-1.5 py-0.5 text-[8px] font-mono flex items-center"
                    >
                      <Lock className="w-2 h-2 mr-0.5 flex-shrink-0" />
                      {tName}
                    </motion.span>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Semaphore 2 */}
        <div className="bg-black/40 border border-white/5 rounded-xl p-4 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs font-bold text-purple-400">sem_d1_to_d2</span>
            <div className="flex items-center space-x-1.5">
              {semD1ToD2.count > 0 ? (
                <span className="flex items-center text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20 font-mono">
                  <Unlock className="w-3 h-3 mr-1" />
                  Unlocked
                </span>
              ) : (
                <span className="flex items-center text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20 font-mono">
                  <Lock className="w-3 h-3 mr-1" />
                  Locked (0)
                </span>
              )}
            </div>
          </div>

          <p className="text-[10px] text-slate-400 mb-4 leading-snug">
            Enforces coordination: <strong>Dense1</strong> forward pass and gradient calculation must complete before <strong>Dense2</strong> updates weights.
          </p>

          <div className="flex items-center justify-between mb-3 bg-black/25 p-2 rounded border border-white/5">
            <span className="text-[10px] text-slate-500 font-mono">SIGNAL COUNT:</span>
            <motion.span
              key={semD1ToD2.count}
              initial={{ scale: 1.5, color: '#22c55e' }}
              animate={{ scale: 1, color: semD1ToD2.count > 0 ? '#10b981' : '#f59e0b' }}
              className="text-base font-mono font-bold"
            >
              {semD1ToD2.count}
            </motion.span>
          </div>

          {/* Waiting Queue */}
          <div className="mt-1">
            <div className="flex justify-between items-center mb-1.5 text-[10px] font-mono text-slate-500">
              <span>WAITING QUEUE:</span>
              <span className="text-amber-500">{semD1ToD2.waitingThreads.length} threads blocked</span>
            </div>
            <div className="bg-black/25 rounded-lg p-2 min-h-[44px] flex flex-wrap gap-1 items-center border border-white/5">
              <AnimatePresence>
                {semD1ToD2.waitingThreads.length === 0 ? (
                  <span className="text-[9px] text-slate-600 font-mono italic">Queue empty (no threads blocked)</span>
                ) : (
                  semD1ToD2.waitingThreads.map((tName) => (
                    <motion.span
                      key={tName}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-amber-950/40 text-amber-400 border border-amber-900/50 rounded px-1.5 py-0.5 text-[8px] font-mono flex items-center"
                    >
                      <Lock className="w-2 h-2 mr-0.5 flex-shrink-0" />
                      {tName}
                    </motion.span>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* OS Semaphore Math Rule Box */}
      <div className="mt-4 p-3 bg-black/40 rounded-xl border border-white/5 flex items-start text-[10px]">
        <HelpCircle className="w-4 h-4 text-emerald-400 mr-2 flex-shrink-0 mt-0.5" />
        <div className="text-slate-400 leading-normal">
          <span className="font-semibold text-slate-200">OS pipeline optimization logic:</span> Inside a training batch pipeline, thread execution behaves as:
          <div className="font-mono text-[9px] text-emerald-400 mt-1 flex items-center">
            Flatten() <ArrowRight className="w-3 h-3 mx-1 inline text-slate-500" /> 
            sem_flat_to_d1.release() <ArrowRight className="w-3 h-3 mx-1 inline text-slate-500" /> 
            Dense1.acquire() <ArrowRight className="w-3 h-3 mx-1 inline text-slate-500" /> 
            sem_d1_to_d2.release()
          </div>
          These semaphores eliminate concurrent race conditions on shared memory references without requiring any mutex locks on individual input data slices.
        </div>
      </div>
    </div>
  );
}
