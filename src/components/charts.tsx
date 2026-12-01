import type { DayPoint } from "@/lib/stats";
import { formatShortDate, fmt } from "@/lib/utils";

const COLOR = {
  brand: "#059669",
  brandLight: "#6ee7b7",
  amber: "#f59e0b",
  violet: "#8b5cf6",
  sky: "#0ea5e9",
  slate: "#94a3b8",
  grid: "#e2e8f0",
  text: "#94a3b8",
};

const W = 480;

function EmptyChart({ message, height = 200 }: { message: string; height?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 text-center text-xs text-slate-400"
      style={{ height }}
    >
      {message}
    </div>
  );
}

function tickIndices(length: number, count = 4): number[] {
  if (length <= 1) return [0];
  const set = new Set<number>();
  for (let i = 0; i < count; i += 1) {
    set.add(Math.round((i * (length - 1)) / (count - 1)));
  }
  return [...set].sort((a, b) => a - b);
}

function yTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1;
  return Array.from({ length: count }, (_, i) => min + (span * i) / (count - 1));
}

function niceMax(value: number, step = 500): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

/**
 * 체중 추이 — 실측(실선·채운 점) / 추정(점선·빈 점) / 7일 이동평균 / 목표선.
 * 기록이 없는 날은 선을 끊지 않고 이어진 점 사이를 잇는다(0으로 채우지 않음).
 */
export function WeightChart({
  points,
  target,
  height = 250,
}: {
  points: DayPoint[];
  target: number | null;
  height?: number;
}) {
  const measured = points
    .map((p, i) => ({ i, value: p.measured, date: p.date }))
    .filter((p): p is { i: number; value: number; date: string } => p.value !== null);
  const estimated = points
    .map((p, i) => ({ i, value: p.estimated, date: p.date }))
    .filter((p): p is { i: number; value: number; date: string } => p.value !== null);
  const moving = points
    .map((p, i) => ({ i, value: p.movingAvg }))
    .filter((p): p is { i: number; value: number } => p.value !== null);

  if (measured.length === 0 && estimated.length === 0 && moving.length === 0) {
    return <EmptyChart message="체중을 기록하면 추이 그래프가 나타납니다" height={height} />;
  }

  const values = [...measured, ...estimated, ...moving].map((p) => p.value);
  if (target !== null) values.push(target);

  let min = Math.min(...values);
  let max = Math.max(...values);
  const pad = Math.max(0.6, (max - min) * 0.15);
  min = Math.floor((min - pad) * 10) / 10;
  max = Math.ceil((max + pad) * 10) / 10;

  const padL = 36;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = height - padT - padB;
  const lastIndex = Math.max(points.length - 1, 1);

  const x = (i: number) => padL + (i / lastIndex) * innerW;
  const y = (v: number) => padT + (1 - (v - min) / (max - min || 1)) * innerH;

  const path = (list: { i: number; value: number }[]) =>
    list.length === 0
      ? ""
      : list
          .slice()
          .sort((a, b) => a.i - b.i)
          .map((p, index) => `${index === 0 ? "M" : "L"}${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`)
          .join(" ");

  const ticks = yTicks(min, max, 4);
  const labels = tickIndices(points.length, 4);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label="체중 추이 그래프">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={padL} x2={W - padR} y1={y(tick)} y2={y(tick)} stroke={COLOR.grid} strokeWidth="1" />
            <text x={padL - 6} y={y(tick) + 3.5} textAnchor="end" fontSize="10" fill={COLOR.text}>
              {fmt(tick, 1)}
            </text>
          </g>
        ))}

        {target !== null ? (
          <g>
            <line
              x1={padL}
              x2={W - padR}
              y1={y(target)}
              y2={y(target)}
              stroke={COLOR.amber}
              strokeWidth="1.2"
              strokeDasharray="5 4"
            />
            <text x={W - padR} y={y(target) - 5} textAnchor="end" fontSize="9.5" fill={COLOR.amber}>
              목표 {fmt(target, 1)}kg
            </text>
          </g>
        ) : null}

        {moving.length > 1 ? (
          <path d={path(moving)} fill="none" stroke={COLOR.brandLight} strokeWidth="2.4" strokeLinecap="round" />
        ) : null}

        {estimated.length > 1 ? (
          <path
            d={path(estimated)}
            fill="none"
            stroke={COLOR.slate}
            strokeWidth="1.6"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        ) : null}

        {measured.length > 0 ? (
          <path d={path(measured)} fill="none" stroke={COLOR.brand} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}

        {estimated.map((p) => (
          <circle key={`e-${p.date}`} cx={x(p.i)} cy={y(p.value)} r="2.6" fill="#fff" stroke={COLOR.slate} strokeWidth="1.4">
            <title>{`${p.date} 추정 ${fmt(p.value, 1)}kg`}</title>
          </circle>
        ))}

        {measured.map((p) => (
          <circle key={`m-${p.date}`} cx={x(p.i)} cy={y(p.value)} r="2.8" fill={COLOR.brand}>
            <title>{`${p.date} 실측 ${fmt(p.value, 1)}kg`}</title>
          </circle>
        ))}

        {labels.map((index) => (
          <text
            key={`x-${index}`}
            x={x(index)}
            y={height - 8}
            textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"}
            fontSize="10"
            fill={COLOR.text}
          >
            {formatShortDate(points[index].date)}
          </text>
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 rounded bg-brand-600" /> 실측
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 rounded border-t border-dashed border-slate-400" /> 추정
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 rounded bg-brand-300" /> 7일 이동평균
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 rounded border-t border-dashed border-amber-500" /> 목표 체중
        </span>
      </div>
    </div>
  );
}

/**
 * 섭취 칼로리(막대) + 체중(선)을 같은 기간에 겹쳐 보는 상관관계 차트.
 * 식단 미기록일은 막대를 그리지 않는다(0이 아님).
 */
export function DietWeightChart({
  points,
  targetCalories,
  height = 250,
}: {
  points: DayPoint[];
  targetCalories: number | null;
  height?: number;
}) {
  const hasMeals = points.some((p) => p.calories !== null);
  if (!hasMeals) {
    return <EmptyChart message="식단을 기록하면 섭취 칼로리와 체중을 함께 볼 수 있습니다" height={height} />;
  }

  const maxCalories = niceMax(
    Math.max(
      ...points.map((p) => p.calories ?? 0),
      targetCalories ?? 0,
      1000,
    ),
  );
  const weights = points.map((p) => p.measured ?? p.estimated).filter((v): v is number => v !== null);
  const hasWeight = weights.length > 0;
  const weightMin = hasWeight ? Math.floor(Math.min(...weights) * 10) / 10 : 0;
  const weightMax = hasWeight ? Math.ceil(Math.max(...weights) * 10) / 10 : 1;
  const weightPad = Math.max(0.4, (weightMax - weightMin) * 0.2);

  const padL = 34;
  const padR = hasWeight ? 30 : 12;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = height - padT - padB;
  const n = Math.max(points.length, 1);
  const slot = innerW / n;
  const barWidth = Math.max(2, Math.min(14, slot * 0.6));

  const xCenter = (i: number) => padL + slot * (i + 0.5);
  const yCal = (v: number) => padT + (1 - v / maxCalories) * innerH;
  const yWeight = (v: number) =>
    padT + (1 - (v - (weightMin - weightPad)) / (weightMax + weightPad - (weightMin - weightPad) || 1)) * innerH;

  const weightPath = points
    .map((p, i) => ({ i, value: p.measured ?? p.estimated }))
    .filter((p): p is { i: number; value: number } => p.value !== null)
    .map((p, index) => `${index === 0 ? "M" : "L"}${xCenter(p.i).toFixed(1)},${yWeight(p.value).toFixed(1)}`)
    .join(" ");

  const calTicks = yTicks(0, maxCalories, 4);
  const labels = tickIndices(points.length, 4);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label="섭취 칼로리와 체중 변화 비교 그래프">
        {calTicks.map((tick) => (
          <g key={`c-${tick}`}>
            <line x1={padL} x2={W - padR} y1={yCal(tick)} y2={yCal(tick)} stroke={COLOR.grid} strokeWidth="1" />
            <text x={padL - 5} y={yCal(tick) + 3.5} textAnchor="end" fontSize="9" fill={COLOR.text}>
              {fmt(tick)}
            </text>
          </g>
        ))}

        {targetCalories !== null ? (
          <g>
            <line
              x1={padL}
              x2={W - padR}
              y1={yCal(targetCalories)}
              y2={yCal(targetCalories)}
              stroke={COLOR.amber}
              strokeWidth="1.1"
              strokeDasharray="5 4"
            />
            <text x={padL + 3} y={yCal(targetCalories) - 4} fontSize="9" fill={COLOR.amber}>
              목표 {fmt(targetCalories)}kcal
            </text>
          </g>
        ) : null}

        {points.map((p, i) =>
          p.calories === null ? null : (
            <rect
              key={`b-${p.date}`}
              x={xCenter(i) - barWidth / 2}
              y={yCal(Number(p.calories))}
              width={barWidth}
              height={Math.max(1, padT + innerH - yCal(Number(p.calories)))}
              rx={Math.min(2, barWidth / 3)}
              fill={p.calories > (targetCalories ?? Infinity) ? "#fbbf24" : COLOR.brandLight}
            >
              <title>{`${p.date} ${fmt(Number(p.calories))}kcal`}</title>
            </rect>
          ),
        )}

        {hasWeight ? (
          <path d={weightPath} fill="none" stroke={COLOR.brand} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}

        {hasWeight
          ? points.map((p, i) =>
              p.measured === null && p.estimated === null ? null : (
                <circle
                  key={`w-${p.date}`}
                  cx={xCenter(i)}
                  cy={yWeight(Number(p.measured ?? p.estimated))}
                  r="2.2"
                  fill={p.measured !== null ? COLOR.brand : "#fff"}
                  stroke={p.measured !== null ? COLOR.brand : COLOR.slate}
                  strokeWidth={p.measured !== null ? 0 : 1.4}
                />
              ),
            )
          : null}

        {hasWeight ? (
          <>
            <text x={W - padR + 4} y={yWeight(weightMax) + 4} fontSize="8.5" fill={COLOR.brand}>
              {fmt(weightMax, 1)}
            </text>
            <text x={W - padR + 4} y={yWeight(weightMin) + 4} fontSize="8.5" fill={COLOR.brand}>
              {fmt(weightMin, 1)}
            </text>
          </>
        ) : null}

        {labels.map((index) => (
          <text
            key={`x-${index}`}
            x={xCenter(index)}
            y={height - 8}
            textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"}
            fontSize="9.5"
            fill={COLOR.text}
          >
            {formatShortDate(points[index].date)}
          </text>
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-brand-200" /> 섭취 칼로리
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" /> 목표 초과
        </span>
        {hasWeight ? (
          <span className="flex items-center gap-1">
            <span className="inline-block h-0.5 w-4 rounded bg-brand-600" /> 체중(kg)
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** 탄·단·지 에너지(kcal) 누적 막대 — 미기록일은 막대 없음 */
export function MacroEnergyChart({
  points,
  targetCalories,
  height = 220,
}: {
  points: DayPoint[];
  targetCalories: number | null;
  height?: number;
}) {
  const recorded = points.filter((p) => p.calories !== null);
  if (recorded.length === 0) {
    return <EmptyChart message="식단을 기록하면 탄·단·지 추이가 나타납니다" height={height} />;
  }

  const energy = (p: DayPoint) => ({
    carbs: (p.carbs ?? 0) * 4,
    protein: (p.protein ?? 0) * 4,
    fat: (p.fat ?? 0) * 9,
  });
  const maxEnergy = niceMax(
    Math.max(
      ...points.map((p) => {
        const e = energy(p);
        return e.carbs + e.protein + e.fat;
      }),
      targetCalories ?? 0,
      500,
    ),
  );

  const padL = 34;
  const padR = 10;
  const padT = 14;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = height - padT - padB;
  const n = Math.max(points.length, 1);
  const slot = innerW / n;
  const barWidth = Math.max(2, Math.min(14, slot * 0.6));
  const xCenter = (i: number) => padL + slot * (i + 0.5);
  const y = (v: number) => padT + (1 - v / maxEnergy) * innerH;

  const labels = tickIndices(points.length, 4);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label="탄수화물·단백질·지방 에너지 추이">
        {yTicks(0, maxEnergy, 4).map((tick) => (
          <g key={`t-${tick}`}>
            <line x1={padL} x2={W - padR} y1={y(tick)} y2={y(tick)} stroke={COLOR.grid} strokeWidth="1" />
            <text x={padL - 5} y={y(tick) + 3.5} textAnchor="end" fontSize="9" fill={COLOR.text}>
              {fmt(tick)}
            </text>
          </g>
        ))}

        {targetCalories !== null ? (
          <line
            x1={padL}
            x2={W - padR}
            y1={y(targetCalories)}
            y2={y(targetCalories)}
            stroke={COLOR.amber}
            strokeWidth="1.1"
            strokeDasharray="5 4"
          />
        ) : null}

        {points.map((p, i) => {
          if (p.calories === null) return null;
          const e = energy(p);
          const total = e.carbs + e.protein + e.fat;
          const segments = [
            { value: e.carbs, color: "#fcd34d", label: "탄" },
            { value: e.protein, color: COLOR.brand, label: "단" },
            { value: e.fat, color: COLOR.violet, label: "지" },
          ];
          let cursor = padT + innerH;
          return (
            <g key={`bar-${p.date}`}>
              {segments.map((segment) => {
                const h = total > 0 ? (segment.value / total) * (padT + innerH - y(total)) : 0;
                cursor -= h;
                return (
                  <rect
                    key={segment.label}
                    x={xCenter(i) - barWidth / 2}
                    y={cursor}
                    width={barWidth}
                    height={Math.max(0, h)}
                    fill={segment.color}
                  >
                    <title>{`${p.date} ${segment.label} ${fmt(Math.round(segment.value))}kcal`}</title>
                  </rect>
                );
              })}
            </g>
          );
        })}

        {labels.map((index) => (
          <text
            key={`x-${index}`}
            x={xCenter(index)}
            y={height - 8}
            textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"}
            fontSize="9.5"
            fill={COLOR.text}
          >
            {formatShortDate(points[index].date)}
          </text>
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-300" /> 탄수화물
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-brand-600" /> 단백질
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-500" /> 지방
        </span>
        <span className="text-slate-300">kcal 환산(탄·단 4, 지 9)</span>
      </div>
    </div>
  );
}

/** 주 단위 막대 — 운동 횟수/볼륨 등 */
export function WeeklyBars({
  items,
  unit,
  label,
  digits = 0,
  tone = "brand",
  height = 170,
}: {
  items: { label: string; value: number; hint?: string }[];
  unit: string;
  label?: string;
  digits?: number;
  tone?: "brand" | "sky";
  height?: number;
}) {
  if (items.length === 0) return <EmptyChart message="표시할 주간 데이터가 없습니다" height={height} />;

  const max = Math.max(...items.map((i) => i.value), 1);
  const padL = 8;
  const padR = 8;
  const padT = 18;
  const padB = 24;
  const innerW = W - padL - padR;
  const innerH = height - padT - padB;
  const slot = innerW / items.length;
  const barWidth = Math.max(6, Math.min(30, slot * 0.55));
  const color = tone === "sky" ? COLOR.sky : COLOR.brand;

  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={`${label ?? "주간"} ${unit} 막대 그래프`}>
      <line x1={padL} x2={W - padR} y1={padT + innerH} y2={padT + innerH} stroke={COLOR.grid} />
      {items.map((item, i) => {
        const h = (item.value / max) * innerH;
        const x = padL + slot * i + (slot - barWidth) / 2;
        return (
          <g key={`${item.label}-${i}`}>
            <rect x={x} y={padT + innerH - h} width={barWidth} height={Math.max(1, h)} rx="3" fill={color} opacity={item.value === 0 ? 0.25 : 1}>
              <title>{`${item.label} ${fmt(item.value, digits)}${unit}`}</title>
            </rect>
            <text x={x + barWidth / 2} y={padT + innerH - h - 4} textAnchor="middle" fontSize="9" fill="#64748b">
              {item.value === 0 ? "" : fmt(item.value, digits)}
            </text>
            <text x={x + barWidth / 2} y={height - 8} textAnchor="middle" fontSize="9" fill={COLOR.text}>
              {item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
