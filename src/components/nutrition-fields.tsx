"use client";

import { useId, useState } from "react";
import { inputClass } from "@/components/ui";
import { fmt } from "@/lib/utils";

const KCAL_PER_G = { carbs: 4, protein: 4, fat: 9 } as const;

export type NutritionValues = {
  calories: number | null;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  water: number | null;
};

function toNumber(raw: string): number {
  const n = Number(raw.replace(/,/g, "").trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function toInput(value: number | null): string {
  return value === null || value === undefined || !Number.isFinite(value) ? "" : String(Math.round(value));
}

/**
 * 지금 입력된 탄·단·지 g 값을 에너지 비율(탄4·단4·지9 kcal/g)로 보고
 * 새 칼로리에 맞춰 g 값을 다시 계산한다.
 * 반올림 오차는 탄수화물에서 흡수해 합계 칼로리가 목표와 맞도록 한다.
 */
export function scaleMacros(
  macros: { carbs: string; protein: string; fat: string },
  toCalories: number,
): { carbs: string; protein: string; fat: string } | null {
  const carbKcal = toNumber(macros.carbs) * KCAL_PER_G.carbs;
  const proKcal = toNumber(macros.protein) * KCAL_PER_G.protein;
  const fatKcal = toNumber(macros.fat) * KCAL_PER_G.fat;
  const totalKcal = carbKcal + proKcal + fatKcal;

  // 비율을 만들 수 없으면(모두 비어 있거나 0) 손대지 않는다.
  if (totalKcal <= 0 || toCalories <= 0) return null;

  let carbs = Math.round((toCalories * (carbKcal / totalKcal)) / KCAL_PER_G.carbs);
  const protein = Math.round((toCalories * (proKcal / totalKcal)) / KCAL_PER_G.protein);
  const fat = Math.round((toCalories * (fatKcal / totalKcal)) / KCAL_PER_G.fat);

  const drift = Math.round((toCalories - (carbs * 4 + protein * 4 + fat * 9)) / 4);
  carbs = Math.max(0, carbs + drift);

  return { carbs: String(carbs), protein: String(protein), fat: String(fat) };
}

/** 이 세션에서 마지막으로 "추천값"으로 채운 칼로리 대비 비율을 기억하는 기본 배분 */
const FALLBACK_SHARES = { carbs: 0.45, protein: 0.25, fat: 0.30 };

function toMacros(fromCalories: number, toCalories: number) {
  return {
    carbs: String(Math.max(0, Math.round((toCalories * FALLBACK_SHARES.carbs) / 4))),
    protein: String(Math.max(0, Math.round((toCalories * FALLBACK_SHARES.protein) / 4))),
    fat: String(Math.max(0, Math.round((toCalories * FALLBACK_SHARES.fat) / 9))),
  };
}

/**
 * 칼로리·탄수화물·단백질·지방·수분 입력 묶음.
 *
 * - 총 칼로리를 바꾸면 지금 입력된 탄·단·지 비율 그대로 g 값이 따라 움직인다.
 * - 탄·단·지 칸을 직접 고치는 것은 막지 않는다(그때는 비율이 그 값 기준으로 갱신된다).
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

  const kcal = toNumber(calories);
  const carbKcal = toNumber(carbs) * KCAL_PER_G.carbs;
  const proKcal = toNumber(protein) * KCAL_PER_G.protein;
  const fatKcal = toNumber(fat) * KCAL_PER_G.fat;
  const macroKcal = carbKcal + proKcal + fatKcal;
  const gap = kcal > 0 ? Math.round(kcal - macroKcal) : null;
  const share = (part: number) => (macroKcal > 0 ? Math.round((part / macroKcal) * 100) : null);

  function handleCalories(value: string) {
    const prev = toNumber(calories);
    const next = toNumber(value);
    setCalories(value);
    if (!autoScale || next <= 0) return;

    const scaled =
      scaleMacros({ carbs, protein, fat }, next) ??
      (prev > 0 ? toMacros(prev, next) : null);
    if (!scaled) return;

    setCarbs(scaled.carbs);
    setProtein(scaled.protein);
    setFat(scaled.fat);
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
            onChange={(e) => setCarbs(e.target.value)}
            className={inputClass}
            inputMode="numeric"
            min={0}
            step={1}
          />
          <span className="mt-1 block text-[10px] text-slate-400">{macroHint(carbKcal) ?? " "}</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">단백질 (g)</span>
          <input
            type="number"
            name="protein_g"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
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
            onChange={(e) => setFat(e.target.value)}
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
          <label htmlFor={`${uid}-autoscale`} className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
            <input
              id={`${uid}-autoscale`}
              type="checkbox"
              checked={autoScale}
              onChange={(e) => setAutoScale(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-brand-600"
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
            목표 칼로리와 {fmt(Math.abs(gap))} kcal 차이 납니다. 비율 자동 조절을 켜고 칼로리를 한 번
            바꾸면 맞춰집니다.
          </p>
        ) : null}
      </div>
    </>
  );
}
