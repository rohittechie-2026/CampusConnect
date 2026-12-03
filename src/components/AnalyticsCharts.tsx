import React from 'react';

interface BarSeriesItem {
  label: string;
  value: number;
  maxValue?: number;
  sublabel?: string;
}

export const HorizontalBarChart: React.FC<{
  title: string;
  subtitle?: string;
  items: BarSeriesItem[];
  unit?: string;
  threshold?: number;
}> = ({ title, subtitle, items, unit = '%', threshold }) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
      <div className="flex items-baseline justify-between gap-4 mb-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {threshold !== undefined && (
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Target {threshold}{unit}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">No chart data available yet.</p>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const max = item.maxValue ?? 100;
            const pct = Math.min(100, Math.max(0, Math.round((item.value / max) * 100)));
            const belowThreshold = threshold !== undefined && item.value < threshold;
            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{item.label}</span>
                    {item.sublabel && (
                      <span className="text-slate-400 dark:text-slate-500 truncate">{item.sublabel}</span>
                    )}
                  </div>
                  <span
                    className={`font-mono tabular-nums font-medium shrink-0 ${
                      belowThreshold
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.value}
                    {unit}
                    {belowThreshold ? ' · Below target' : ''}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden relative">
                  <div
                    className={`h-full rounded-md transition-all duration-300 ${
                      belowThreshold ? 'bg-amber-600' : 'bg-blue-700 dark:bg-blue-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CoursePerformanceSvg: React.FC<{
  title: string;
  points: Array<{ code: string; internal: number; external: number; total: number }>;
}> = ({ title, points }) => {
  const width = 560;
  const height = 220;
  const padX = 44;
  const padY = 24;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
      <div className="flex items-baseline justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Total score out of 150 (Internal 50 + External 100)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-blue-700 dark:bg-blue-500 inline-block rounded-xs" />
            Internal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-slate-800 dark:bg-slate-300 inline-block rounded-xs" />
            External
          </span>
        </div>
      </div>

      {points.length === 0 ? (
        <p className="text-sm text-slate-500 py-10 text-center">No examination marks recorded yet.</p>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52" role="img" aria-label={title}>
            {[0, 50, 100, 150].map((tick) => {
              const y = padY + chartH - (tick / 150) * chartH;
              return (
                <g key={tick}>
                  <line
                    x1={padX}
                    x2={width - padX / 2}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeWidth="1"
                  />
                  <text
                    x={padX - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {points.map((pt, idx) => {
              const slotW = chartW / points.length;
              const barW = Math.min(34, slotW * 0.45);
              const xCenter = padX + slotW * idx + slotW / 2;
              const extH = (pt.external / 150) * chartH;
              const intH = (pt.internal / 150) * chartH;
              const extY = padY + chartH - extH;
              const intY = extY - intH;

              return (
                <g key={pt.code}>
                  <rect
                    x={xCenter - barW / 2}
                    y={extY}
                    width={barW}
                    height={extH}
                    rx="2"
                    className="fill-slate-800 dark:fill-slate-300"
                  />
                  <rect
                    x={xCenter - barW / 2}
                    y={intY}
                    width={barW}
                    height={intH}
                    rx="2"
                    className="fill-blue-700 dark:fill-blue-500"
                  />
                  <text
                    x={xCenter}
                    y={intY - 6}
                    textAnchor="middle"
                    className="fill-slate-700 dark:fill-slate-200 text-[11px] font-mono font-medium tabular-nums"
                  >
                    {pt.total}
                  </text>
                  <text
                    x={xCenter}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-400 text-[11px] font-mono"
                  >
                    {pt.code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
