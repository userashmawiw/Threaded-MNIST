import { useMemo } from 'react';

interface ChartPoint {
  loss: number;
  accuracy: number;
  epoch: number;
  batchIdx: number;
}

interface TrainingChartProps {
  history: ChartPoint[];
}

export default function TrainingChart({ history }: TrainingChartProps) {
  const chartData = useMemo(() => {
    if (history.length === 0) return { lossPath: '', accPath: '', maxLoss: 1, points: [] };

    const maxLoss = Math.max(...history.map((h) => h.loss), 1.5);
    const minLoss = 0;
    const maxAcc = 1.0;
    const minAcc = 0;

    const width = 500;
    const height = 150;
    const padding = 10;

    const getX = (index: number) => {
      if (history.length <= 1) return padding;
      return padding + (index / (history.length - 1)) * (width - padding * 2);
    };

    const getYLoss = (val: number) => {
      const norm = (val - minLoss) / (maxLoss - minLoss);
      return height - padding - norm * (height - padding * 2);
    };

    const getYAcc = (val: number) => {
      const norm = (val - minAcc) / (maxAcc - minAcc);
      return height - padding - norm * (height - padding * 2);
    };

    // Build loss line path
    let lossPath = `M ${getX(0)} ${getYLoss(history[0].loss)}`;
    let lossAreaPath = `M ${getX(0)} ${height - padding} L ${getX(0)} ${getYLoss(history[0].loss)}`;

    // Build accuracy line path
    let accPath = `M ${getX(0)} ${getYAcc(history[0].accuracy)}`;
    let accAreaPath = `M ${getX(0)} ${height - padding} L ${getX(0)} ${getYAcc(history[0].accuracy)}`;

    for (let i = 1; i < history.length; i++) {
      const x = getX(i);
      const yL = getYLoss(history[i].loss);
      const yA = getYAcc(history[i].accuracy);

      lossPath += ` L ${x} ${yL}`;
      lossAreaPath += ` L ${x} ${yL}`;

      accPath += ` L ${x} ${yA}`;
      accAreaPath += ` L ${x} ${yA}`;
    }

    const lastX = getX(history.length - 1);
    lossAreaPath += ` L ${lastX} ${height - padding} Z`;
    accAreaPath += ` L ${lastX} ${height - padding} Z`;

    return {
      lossPath,
      lossAreaPath,
      accPath,
      accAreaPath,
      maxLoss,
      points: history.slice(-1) // Last point for tooltips or displays
    };
  }, [history]);

  const latestStats = history[history.length - 1] || { loss: 0, accuracy: 0, epoch: 0, batchIdx: 0 };

  return (
    <div id="training-chart" className="bg-white/5 border border-white/10 rounded-xl p-6 text-slate-300 backdrop-blur-md shadow-2xl">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xs font-semibold tracking-widest uppercase text-white">Model Performance Curves</h3>
        <div className="flex space-x-4 text-[10px] font-mono">
          <div className="flex items-center">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mr-1.5 inline-block shadow-[0_0_6px_rgba(16,185,129,0.8)]"></span>
            <span>Accuracy: <strong className="text-emerald-400">{(latestStats.accuracy * 100).toFixed(1)}%</strong></span>
          </div>
          <div className="flex items-center">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 mr-1.5 inline-block shadow-[0_0_6px_rgba(6,182,212,0.8)]"></span>
            <span>Loss: <strong className="text-cyan-400">{latestStats.loss.toFixed(4)}</strong></span>
          </div>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="h-36 flex flex-col items-center justify-center text-slate-500 text-xs italic border border-dashed border-white/10 bg-black/25 rounded-xl p-4">
          <span>No training metrics recorded yet</span>
          <span className="text-[10px] text-slate-600 mt-1">Start the simulation training to populate performance curves</span>
        </div>
      ) : (
        <div className="relative space-y-4">
          {/* Loss Chart */}
          <div>
            <div className="flex justify-between text-[10px] text-slate-500 font-mono mb-1">
              <span>TRAINING LOSS</span>
              <span>Max: {chartData.maxLoss.toFixed(2)}</span>
            </div>
            <div className="bg-black/35 rounded-xl p-2 border border-white/5 overflow-hidden">
              <svg viewBox="0 0 500 150" className="w-full h-24 overflow-visible">
                <defs>
                  <linearGradient id="lossGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {/* Grid Lines */}
                <line x1="0" y1="10" x2="500" y2="10" stroke="#ffffff" strokeOpacity="0.05" strokeDasharray="3,3" />
                <line x1="0" y1="75" x2="500" y2="75" stroke="#ffffff" strokeOpacity="0.05" strokeDasharray="3,3" />
                <line x1="0" y1="140" x2="500" y2="140" stroke="#ffffff" strokeOpacity="0.05" strokeDasharray="3,3" />

                {/* Area under curve */}
                {chartData.lossAreaPath && (
                  <path d={chartData.lossAreaPath} fill="url(#lossGrad)" />
                )}
                {/* Path line */}
                {chartData.lossPath && (
                  <path d={chartData.lossPath} fill="none" stroke="#06b6d4" strokeWidth="2" strokeLinecap="round" />
                )}
              </svg>
            </div>
          </div>

          {/* Accuracy Chart */}
          <div>
            <div className="flex justify-between text-[10px] text-slate-500 font-mono mb-1">
              <span>ACCURACY SCORE</span>
              <span>100%</span>
            </div>
            <div className="bg-black/35 rounded-xl p-2 border border-white/5 overflow-hidden">
              <svg viewBox="0 0 500 150" className="w-full h-24 overflow-visible">
                <defs>
                  <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {/* Grid Lines */}
                <line x1="0" y1="10" x2="500" y2="10" stroke="#ffffff" strokeOpacity="0.05" strokeDasharray="3,3" />
                <line x1="0" y1="75" x2="500" y2="75" stroke="#ffffff" strokeOpacity="0.05" strokeDasharray="3,3" />
                <line x1="0" y1="140" x2="500" y2="140" stroke="#ffffff" strokeOpacity="0.05" strokeDasharray="3,3" />

                {/* Area under curve */}
                {chartData.accAreaPath && (
                  <path d={chartData.accAreaPath} fill="url(#accGrad)" />
                )}
                {/* Path line */}
                {chartData.accPath && (
                  <path d={chartData.accPath} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
                )}
              </svg>
            </div>
          </div>

          <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono mt-2">
            <span>START</span>
            <span>STEPS: {history.length}</span>
            <span>END</span>
          </div>
        </div>
      )}
    </div>
  );
}
