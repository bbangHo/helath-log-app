import { formatShortDate, fmt } from "@/lib/utils";

export type TrendPoint = { date: string; value: number };

export function WeightSparkline({
  points,
  target,
  height = 120,
}: {
  points: TrendPoint[];
  target?: number | null;
  height?: number;
}) {
  if (points.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
        실측 체중 기록이 아직 없습니다
      </div>
    );
  }

  const width = 320;
  const padX = 8;
  const padY = 14;
  const values = points.map((p) => p.value);
  if (target) values.push(target);

  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;

  const x = (i: number) =>
    points.length === 1
      ? width / 2
      : padX + (i * (width - padX * 2)) / (points.length - 1);
  const y = (v: number) =>
    padY + (1 - (v - min) / span) * (height - padY * 2);

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${height - padY} L${x(0).toFixed(1)},${height - padY} Z`;
  const last = points[points.length - 1];

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="체중 변화 추이">
        <defs>
          <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        {target ? (
          <line
            x1={padX}
            x2={width - padX}
            y1={y(target)}
            y2={y(target)}
            stroke="#cbd5e1"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
        ) : null}
        <path d={area} fill="url(#weightFill)" />
        <path d={line} fill="none" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={x(points.length - 1)} cy={y(last.value)} r="3.5" fill="#059669" />
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span>
          {formatShortDate(points[0].date)} · {fmt(points[0].value, 1)}kg
        </span>
        <span>
          {formatShortDate(last.date)} · {fmt(last.value, 1)}kg
        </span>
      </div>
    </div>
  );
}
