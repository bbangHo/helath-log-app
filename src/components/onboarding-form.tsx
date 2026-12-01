"use client";

import { useMemo, useState } from "react";
import { completeOnboarding } from "@/app/actions/settings";
import { buttonPrimary, inputClass } from "@/components/ui";
import { ageFromBirthDate, suggestTargets } from "@/lib/nutrition";

const ACTIVITY_LEVELS = ["거의 없음", "가벼움", "보통", "높음", "매우 높음"];
const GOAL_TYPES = ["체중 감량", "체중 유지", "체중 증량"];

export function OnboardingForm({ email }: { email: string }) {
  const [gender, setGender] = useState("남성");
  const [birthDate, setBirthDate] = useState("2000-01-01");
  const [height, setHeight] = useState("175");
  const [weight, setWeight] = useState("75");
  const [targetWeight, setTargetWeight] = useState("70");
  const [goalType, setGoalType] = useState("체중 감량");
  const [activityLevel, setActivityLevel] = useState("가벼움");

  const suggestion = useMemo(() => {
    const h = Number(height);
    const w = Number(weight);
    if (!Number.isFinite(h) || !Number.isFinite(w) || h <= 0 || w <= 0) {
      return { calories: 2000, carbs: 220, protein: 120, fat: 60, water: 2200 };
    }
    return suggestTargets({
      gender,
      heightCm: h,
      weightKg: w,
      age: ageFromBirthDate(birthDate),
      activityLevel,
    });
  }, [gender, height, weight, birthDate, activityLevel]);

  const targetKey = `${suggestion.calories}-${suggestion.carbs}-${suggestion.protein}-${suggestion.fat}-${suggestion.water}`;

  return (
    <form action={completeOnboarding} className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">기본 정보</h2>
        <div className="grid gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">이메일</span>
            <input value={email} readOnly className={`${inputClass} bg-slate-50 text-slate-500`} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">성별</span>
              <select
                name="gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className={inputClass}
              >
                {["남성", "여성", "기타"].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">생년월일</span>
              <input
                type="date"
                name="birth_date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">키 (cm)</span>
              <input
                type="number"
                step="0.1"
                name="height_cm"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className={inputClass}
                inputMode="decimal"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">현재 체중</span>
              <input
                type="number"
                step="0.1"
                name="current_weight_kg"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className={inputClass}
                inputMode="decimal"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">목표 체중</span>
              <input
                type="number"
                step="0.1"
                name="target_weight_kg"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                className={inputClass}
                inputMode="decimal"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">목표 유형</span>
              <select
                name="goal_type"
                value={goalType}
                onChange={(e) => setGoalType(e.target.value)}
                className={inputClass}
              >
                {GOAL_TYPES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">활동 수준</span>
              <select
                name="activity_level"
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value)}
                className={inputClass}
              >
                {ACTIVITY_LEVELS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">일일 영양 목표</h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              입력한 키·체중·활동 수준으로 계산한 추천값입니다. 그대로 쓰거나 고쳐도 됩니다.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">칼로리 (kcal)</span>
            <input key={`cal-${targetKey}`} type="number" name="calories_kcal" defaultValue={suggestion.calories} className={inputClass} inputMode="numeric" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">탄수화물 (g)</span>
            <input key={`carb-${targetKey}`} type="number" name="carbs_g" defaultValue={suggestion.carbs} className={inputClass} inputMode="numeric" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">단백질 (g)</span>
            <input key={`pro-${targetKey}`} type="number" name="protein_g" defaultValue={suggestion.protein} className={inputClass} inputMode="numeric" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">지방 (g)</span>
            <input key={`fat-${targetKey}`} type="number" name="fat_g" defaultValue={suggestion.fat} className={inputClass} inputMode="numeric" />
          </label>
          <label className="col-span-2 block">
            <span className="mb-1 block text-xs font-medium text-slate-600">수분 (ml)</span>
            <input key={`water-${targetKey}`} type="number" name="water_ml" defaultValue={suggestion.water} className={inputClass} inputMode="numeric" />
          </label>
        </div>
      </section>

      <button type="submit" className={`${buttonPrimary} w-full py-3`}>
        시작하기
      </button>
      <p className="pb-6 text-center text-[11px] leading-relaxed text-slate-400">
        저장하면 이 계정에만 보이는 개인 데이터 공간이 만들어집니다. 다른 계정의 기록은 보이지 않습니다.
      </p>
    </form>
  );
}
