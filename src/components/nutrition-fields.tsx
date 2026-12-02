"use client";

import { useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { inputClass } from "@/components/ui";
import { fmt } from "@/lib/utils";

const KCAL_PER_G = { carbs: 4, protein: 4, fat: 9 } as const;

/** 탄·단·지 에너지 비율 (합이 1) */
type Share = { carbs: number; protein: number; fat: number };

/** 비율을 만들 수 없을 때 쓰는 기본 배분 (탄 45% · 단 25% · 지 30%) */
const FALLBACK_SHARE: Share = { carbs: 0.45, protein: 0.25, fat: 0.3 };

export type NutritionValues = {
  calories: number | null;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  water: number | null;
};

function toNumber(raw: string): number {
  const n = Number(String(raw).replace(/,/g, "").trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function toInput(value: number | null): string {
  return value === null || value === undefined || !Number.isFinite(value) ? "" : String(Math.round(value));
}

/** 세 값(g)의 에너지 비율을 구한다. 전부 0이면 null. */
export function shareOf(carbs: number, protein: number, fat: number): Share | null {
  const c = carbs * KCAL_PER_G.carbs;
  const p = protein * KCAL_PER_G.protein;
  const f = fat * KCAL_PER_G.fat;
  const total = c + p + f;
  if (!(total > 0)) return null;
  return { carbs: c / total, protein: p / total, fat: f / total };
}

/**
 * 비율을 유지한 채 목표 칼로리에 맞는 g 값을 계산한다.
 * 반올림 오차는 탄수화물에서 흡수해 합계가 목표 칼로리와 맞도록 한다.
 */
export function macrosFor(calories: number, share: Share): { carbs: number; protein: number; fat: number } {
  const carbs = Math.max(0, Math.round((calories * share.carbs) / KCAL_PER_G.carbs));
  const protein = Math.max(0, Math.round((calories * share.protein) / KCAL_PER_G.protein));
  const fat = Math.max(0, Math.round((calories * share.fat) / KCAL_PER_G.fat));

  const drift = Math.round((calories - (carbs * 4 + protein * 4 + fat * 9)) / 4);
  return { carbs: Math.max(0, carbs + drift), protein, fat };
}

/**
 * 칼로리·탄수화물·단백질·지방·수분 입력 묶음.
 *
 * - 총 칼로리를 바꾸면 **직전에 확정된 탄·단·지 비율**을 기준으로 g 값이 비례해서 따라온다.
 *   (한 글자씩 입력해도 비율이 망가지지 않도록 매번 현재 g 값이 아니라 비율을 기억해 둔다)
 * - 탄·단·지 칸을 직접 고치면 그 값이 새로운 비율이 된다.
 * - "비율 자동 조절" 체크를 끄면 칼로리와 무관하게 각 칸을 따로 입력할 수 있다.
 */
export function NutritionFields({
  initial,
  autoScaleLabel = "칼로리를 바꾸면 탄·단·지도 지금 비율대로 함께 조절",
  waterStep = 50,
}: {
  initial: NutritionValues;
  autoScaleLabel?: string;
  waterStep?: number;
}) {
  const uid = useId();
  const [calories, setCalories] = useState(toInput(initial.calories));
  const [carbs, setCarbs] = useState(toInput(initial.carbs));
  const [protein, setProtein] = useState(toInput(initial.protein));
  const [fat, setFat] = useState(toInput(initial.fat));
  const [autoScale, setAutoScale] = useState(true);

  // 마지막으로 확정된 비율. 칼로리를 몇 번을 바꿔도 이 비율은 그대로 유지된다.
  const shareRef = useRef<Share | null>(
    shareOf(toNumber(toInput(initial.carbs)), toNumber(toInput(initial.protein)), toNumber(toInput(initial.fat))),
  );

  // 입력값에서 바로 계산되는 값은 state 로 또 두지 않고 한 번에 계산한다(파생 상태 제거).
  const derived = useMemo(() => {
    const kcal = toNumber(calories);
    const carbKcal = toNumber(carbs) * KCAL_PER_G.carbs;
    const proKcal = toNumber(protein) * KCAL_PER_G.protein;
    const fatKcal = toNumber(fat) * KCAL_PER_G.fat;
    const macroKcal = carbKcal + proKcal + fatKcal;
    const gap = kcal > 0 ? Math.round(kcal - macroKcal) : null;
    const share = (part: number) => (macroKcal > 0 ? Math.round((part / macroKcal) * 100) : null);
    return { kcal, carbKcal, proKcal, fatKcal, macroKcal, gap, share };
  }, [calories, carbs, protein, fat]);

  const { kcal, carbKcal, proKcal, fatKcal, macroKcal, gap, share } = derived;

  function handleCalories(value: string) {
    setCalories(value);
    const next = toNumber(value);
    if (!autoScale || next <= 0) return;

    const scaled = macrosFor(next, shareRef.current ?? FALLBACK_SHARE);
    setCarbs(String(scaled.carbs));
    setProtein(String(scaled.protein));
    setFat(String(scaled.fat));
  }

  /** 탄·단·지 중 하나를 직접 고쳤을 때: 그 값들을 새 비율로 삼는다. */
  function handleMacro(key: "carbs" | "protein" | "fat", value: string) {
    const next = { carbs, protein, fat, [key]: value };
    if (key === "carbs") setCarbs(value);
    if (key === "protein") setProtein(value);
    if (key === "fat") setFat(value);

    const updated = shareOf(toNumber(next.carbs), toNumber(next.protein), toNumber(next.fat));
    if (updated) shareRef.current = updated;
  }

  const macroHint = (part: number) => {
    const p = share(part);
    return p === null ? undefined : `${p}% · ${fmt(Math.round(part))} kcal`;
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">칼로리 (kcal)</span>
          <input
            type="number"
            name="calories_kcal"
            value={calories}
            onChange={(e) => handleCalories(e.target.value)}
            className={inputClass}
            inputMode="numeric"
            min={0}
            step={10}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">탄수화물 (g)</span>
          <input
            type="number"
            name="carbs_g"
            value={carbs}
            onChange={(e) => handleMacro("carbs", e.target.value)}
            className={inputClass}
            inputMode="numeric"
            min={0}
            step={1}
          />
          <span className={cn("mt-1 block text-[10px] text-slate-400")}>
            {macroHint(carbKcal) ?? " "}
          </span>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">단백질 (g)</span>
          <input
            type="number"
            name="protein_g"
            value={protein}
            onChange={(e) => handleMacro("protein", e.target.value)}
            className={inputClass}
            inputMode="numeric"
            min={0}
            step={1}
          />
          <span className="mt-1 block text-[10px] text-slate-400">{macroHint(proKcal) ?? " "}</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">지방 (g)</span>
          <input
            type="number"
            name="fat_g"
            value={fat}
            onChange={(e) => handleMacro("fat", e.target.value)}
            className={inputClass}
            inputMode="numeric"
            min={0}
            step={1}
          />
          <span className="mt-1 block text-[10px] text-slate-400">{macroHint(fatKcal) ?? " "}</span>
        </label>
        <label className="col-span-2 block">
          <span className="mb-1 block text-xs font-medium text-slate-600">수분 (ml)</span>
          <input
            type="number"
            name="water_ml"
            defaultValue={toInput(initial.water)}
            className={inputClass}
            inputMode="numeric"
            min={0}
            step={waterStep}
          />
        </label>
      </div>

      <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <label
            htmlFor={`${uid}-autoscale`}
            className="flex items-center gap-2 text-[11px] font-medium text-slate-600"
          >
            <input
              id={`${uid}-autoscale`}
              type="checkbox"
              checked={autoScale}
              onChange={(e) => setAutoScale(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1"
            />
            {autoScaleLabel}
          </label>
          {kcal > 0 ? (
            <span className="text-[11px] text-slate-400">
              탄·단·지 합계 <span className="font-semibold text-slate-600">{fmt(macroKcal)}</span> kcal
            </span>
          ) : null}
        </div>
        {kcal > 0 && gap !== null && Math.abs(gap) > 20 ? (
          <p className="mt-1 text-[11px] text-amber-600">
            목표 칼로리와 {fmt(Math.abs(gap))} kcal 차이 납니다. 비율 자동 조절을 켠 상태에서 칼로리를 한 번
            바꾸면 비율대로 맞춰집니다.
          </p>
        ) : null}
      </div>
    </>
  );
}
