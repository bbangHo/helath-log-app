import { addCondition, addWeight, deleteCondition, deleteWeight } from "@/app/actions/body";
import { WeightSparkline } from "@/components/weight-sparkline";
import {
  Badge,
  Card,
  CardTitle,
  DeleteButton,
  EmptyState,
  Field,
  ProgressBar,
  Stat,
  buttonPrimary,
  inputClass,
} from "@/components/ui";
import { loadProfile, profileNumber } from "@/lib/queries";
import { requireSession } from "@/lib/session";
import { WEIGHT_CONDITIONS, type ConditionLog, type WeightLog } from "@/lib/types";
import { formatDateKR, fmt, todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function BodyPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; error?: string }>;
}) {
  const { supabase, user } = await requireSession();
  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? (params.date as string) : todayKST();
  const back = `/body?date=${date}`;

  const { profile } = await loadProfile(supabase, user.id);

  const [weightRes, conditionRes] = await Promise.all([
    supabase
      .from("weight_log")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .order("time", { ascending: false, nullsFirst: false })
      .limit(40),
    supabase
      .from("condition_log")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .limit(14),
  ]);

  const weights = (weightRes.data ?? []) as WeightLog[];
  const conditions = (conditionRes.data ?? []) as ConditionLog[];

  const measured = weights.filter((w) => w.is_measured).slice().reverse();
  const latest = measured.length > 0 ? measured[measured.length - 1] : null;
  const first = measured.length > 0 ? measured[0] : null;
  const startWeight = profileNumber(profile, "current_weight_kg");
  const targetWeight = profileNumber(profile, "target_weight_kg");

  const trend = measured.slice(-30).map((w) => ({ date: w.date, value: Number(w.weight_kg) }));

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">체중 & 컨디션</h1>
        <p className="mt-1 text-xs text-slate-500">
          체중은 실측·추정과 측정 조건을 함께 남깁니다. 최근 체중 통계는 실측만 사용합니다.
        </p>
      </header>

      {params.error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{params.error}</p>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-3">
        <Stat
          label="최근 실측 체중"
          value={latest ? `${fmt(Number(latest.weight_kg), 1)}kg` : "미기록"}
          sub={latest ? `${formatDateKR(latest.date)} · ${latest.condition}` : undefined}
        />
        <Stat
          label="시작 대비"
          value={
            latest && (startWeight ?? first)
              ? `${fmt(Number(latest.weight_kg) - Number(startWeight ?? first?.weight_kg), 1)}kg`
              : "미기록"
          }
          sub={startWeight ? `시작 ${fmt(startWeight, 1)}kg` : undefined}
        />
        <Stat
          label="목표 체중"
          value={targetWeight ? `${fmt(targetWeight, 1)}kg` : "미설정"}
          sub={latest && targetWeight ? `남은 ${fmt(Math.max(0, Number(latest.weight_kg) - targetWeight), 1)}kg` : undefined}
        />
      </div>

      <Card>
        <CardTitle title="체중 추이" hint="실측 기록 최근 30회" />
        <WeightSparkline points={trend} target={targetWeight} />
        {targetWeight && latest && first && first.weight_kg > targetWeight ? (
          <div className="mt-3">
            <ProgressBar
              label="목표 달성"
              value={Math.max(0, Number(first.weight_kg) - Number(latest.weight_kg))}
              target={Math.max(0.1, Number(first.weight_kg) - targetWeight)}
              unit="kg"
              digits={1}
            />
          </div>
        ) : null}
      </Card>

      <Card>
        <details>
          <summary className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">체중 기록 추가</span>
            <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
          </summary>
          <form action={addWeight} className="mt-4 space-y-3">
            <input type="hidden" name="redirect_to" value={back} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="날짜">
                <input type="date" name="date" defaultValue={date} className={inputClass} required />
              </Field>
              <Field label="시간">
                <input type="time" name="time" className={inputClass} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="체중 (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  name="weight_kg"
                  className={inputClass}
                  inputMode="decimal"
                  required
                />
              </Field>
              <Field label="측정 조건" hint="필수">
                <select name="condition" className={inputClass} defaultValue="공복">
                  {WEIGHT_CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
              <input type="checkbox" name="is_measured" defaultChecked className="h-4 w-4 rounded border-slate-300 text-brand-600" />
              <span className="text-xs text-slate-600">실측 (체크 해제하면 추정치)</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Field label="체지방률 (%)">
                <input type="number" step="0.1" min="0" max="100" name="body_fat_pct" className={inputClass} inputMode="decimal" />
              </Field>
              <Field label="골격근량 (kg)">
                <input type="number" step="0.1" min="0" name="muscle_mass_kg" className={inputClass} inputMode="decimal" />
              </Field>
            </div>
            <Field label="메모">
              <input name="memo" className={inputClass} />
            </Field>
            <button type="submit" className={`${buttonPrimary} w-full`}>
              체중 저장
            </button>
          </form>
        </details>
      </Card>

      <Card>
        <CardTitle title="체중 기록" hint={`${weights.length}건`} />
        {weights.length === 0 ? (
          <EmptyState>체중 기록이 없습니다</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {weights.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                    {fmt(Number(w.weight_kg), 1)}kg
                    <Badge tone={w.is_measured ? "brand" : "slate"}>{w.is_measured ? "실측" : "추정"}</Badge>
                    <Badge tone="slate">{w.condition}</Badge>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDateKR(w.date)}
                    {w.time ? ` ${w.time.slice(0, 5)}` : ""}
                    {w.body_fat_pct !== null ? ` · 체지방 ${fmt(Number(w.body_fat_pct), 1)}%` : ""}
                    {w.muscle_mass_kg !== null ? ` · 근육 ${fmt(Number(w.muscle_mass_kg), 1)}kg` : ""}
                    {w.memo ? ` · ${w.memo}` : ""}
                  </p>
                </div>
                <form action={deleteWeight}>
                  <input type="hidden" name="id" value={w.id} />
                  <input type="hidden" name="redirect_to" value={back} />
                  <DeleteButton />
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <details>
          <summary className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">컨디션 기록 추가</span>
            <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
          </summary>
          <form action={addCondition} className="mt-4 space-y-3">
            <input type="hidden" name="redirect_to" value={back} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="날짜">
                <input type="date" name="date" defaultValue={date} className={inputClass} required />
              </Field>
              <Field label="수면 시간">
                <input type="number" step="0.5" min="0" max="24" name="sleep_hours" className={inputClass} inputMode="decimal" />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="수면 질 (1~5)">
                <input type="number" min="1" max="5" name="sleep_quality" className={inputClass} inputMode="numeric" />
              </Field>
              <Field label="에너지 (1~5)">
                <input type="number" min="1" max="5" name="energy_level" className={inputClass} inputMode="numeric" />
              </Field>
              <Field label="피로 (1~5)">
                <input type="number" min="1" max="5" name="fatigue_level" className={inputClass} inputMode="numeric" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="근육통/통증 부위">
                <input name="soreness" className={inputClass} placeholder="예: 하체" />
              </Field>
              <Field label="소화·배변">
                <input name="digestion_bowel" className={inputClass} placeholder="예: 양호" />
              </Field>
            </div>
            <Field label="메모">
              <input name="memo" className={inputClass} />
            </Field>
            <button type="submit" className={`${buttonPrimary} w-full`}>
              컨디션 저장
            </button>
          </form>
        </details>
      </Card>

      <Card>
        <CardTitle title="컨디션 기록" hint={`최근 ${conditions.length}건`} />
        {conditions.length === 0 ? (
          <EmptyState>컨디션 기록이 없습니다</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {conditions.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{formatDateKR(c.date)}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {c.sleep_hours !== null ? `수면 ${fmt(Number(c.sleep_hours), 1)}h` : "수면 미기록"}
                    {c.sleep_quality ? ` · 질 ${c.sleep_quality}/5` : ""}
                    {c.energy_level ? ` · 에너지 ${c.energy_level}/5` : ""}
                    {c.fatigue_level ? ` · 피로 ${c.fatigue_level}/5` : ""}
                    {c.soreness ? ` · ${c.soreness}` : ""}
                    {c.digestion_bowel ? ` · ${c.digestion_bowel}` : ""}
                  </p>
                </div>
                <form action={deleteCondition}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="redirect_to" value={back} />
                  <DeleteButton />
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
