import React from 'react';

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
}

export function HorizontalBarChart({
  title,
  subtitle,
  data,
  unit = '%',
  threshold,
}: {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  unit?: string;
  threshold?: number;
}) {
  const maxVal = Math.max(100, ...data.map((d) => d.value));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        {threshold !== undefined && (
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Target {threshold}{unit}
          </span>
        )}
      </div>

      {data.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
          No chart records yet.
        </p>
      ) : (
        <div className="space-y-3.5">
          {data.map((item) => {
            const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
            const belowThreshold = threshold !== undefined && item.value < threshold;
            return (
              <div key={item.label}>
                <div className="flex items-baseline justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-3">
                    {item.label}
                    {item.sublabel ? (
                      <span className="text-slate-400 dark:text-slate-500 font-normal"> · {item.sublabel}</span>
                    ) : null}
                  </span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      belowThreshold
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.value}{unit}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      belowThreshold ? 'bg-amber-500' : 'bg-indigo-600 dark:bg-indigo-500'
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
}

export interface LinePoint {
  label: string;
  value: number;
}

export function TrendAreaChart({
  title,
  subtitle,
  points,
  unit = '',
}: {
  title: string;
  subtitle?: string;
  points: LinePoint[];
  unit?: string;
}) {
  const width = 460;
  const height = 160;
  const padX = 28;
  const padY = 20;

  const maxVal = Math.max(10, ...points.map((p) => p.value));
  const minVal = 0;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const ratio = maxVal === minVal ? 0.5 : (p.value - minVal) / (maxVal - minVal);
    const y = height - padY - ratio * (height - padY * 2);
    return { ...p, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x},${height - padY} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(' ') +
        ` L ${coords[coords.length - 1].x},${height - padY} Z`
      : '';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>

      {points.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
          No trend data available yet.
        </p>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-40 overflow-visible"
            role="img"
            aria-label={title}
          >
            <defs>
              <linearGradient id="ccAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75, 1].map((step) => {
              const y = height - padY - step * (height - padY * 2);
              return (
                <line
                  key={step}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#ccAreaFill)" />}

            {coords.length > 1 && (
              <polyline
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2.25"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
              />
            )}

            {coords.map((c) => (
              <g key={c.label}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r="4"
                  className="fill-white dark:fill-slate-900 stroke-indigo-600"
                  strokeWidth="2"
                />
                <text
                  x={c.x}
                  y={c.y - 9}
                  textAnchor="middle"
                  className="fill-slate-700 dark:fill-slate-300 text-[10px] font-mono"
                >
                  {c.value}{unit}
                </text>
                <text
                  x={c.x}
                  y={height - 4}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                >
                  {c.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
