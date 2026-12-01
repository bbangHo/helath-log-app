import Link from "next/link";
import { addWorkoutSession, deleteWorkoutSession } from "@/app/actions/workouts";
import {
  Badge,
  Card,
  CardTitle,
  DeleteButton,
  EmptyState,
  Field,
  buttonPrimary,
  inputClass,
} from "@/components/ui";
import { requireSession } from "@/lib/session";
import { WORKOUT_CATEGORIES, type WorkoutSession, type WorkoutSet } from "@/lib/types";
import { formatDateKR, fmt, todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function WorkoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; error?: string }>;
}) {
  const { supabase, user } = await requireSession();
  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? (params.date as string) : todayKST();

  const { data: sessionData } = await supabase
    .from("workout_session")
    .select("*")
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .order("start_time", { ascending: false, nullsFirst: false })
    .limit(40);

  const sessions = (sessionData ?? []) as WorkoutSession[];
  const sessionIds = sessions.map((s) => s.session_id);

  const { data: setData } = sessionIds.length
    ? await supabase.from("workout_set").select("*").eq("user_id", user.id).in("session_id", sessionIds)
    : { data: [] as WorkoutSet[] };

  const sets = (setData ?? []) as WorkoutSet[];
  const setCounts = new Map<string, number>();
  for (const s of sets) setCounts.set(s.session_id, (setCounts.get(s.session_id) ?? 0) + 1);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">운동 기록</h1>
          <p className="mt-1 text-xs text-slate-500">세션 1건에 여러 종목·세트를 상세로 남깁니다.</p>
        </div>
        <Link href="/programs" className="rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700">
          프로그램(루틴) →
        </Link>
      </header>

      {params.error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{params.error}</p>
      ) : null}

      <Card>
        <details>
          <summary className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">새 운동 기록</span>
            <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
          </summary>
          <form action={addWorkoutSession} className="mt-4 space-y-3">
            <input type="hidden" name="redirect_to" value="/workouts" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="날짜">
                <input type="date" name="date" defaultValue={date} className={inputClass} />
              </Field>
              <Field label="분류">
                <select name="category" className={inputClass} defaultValue="웨이트">
                  {WORKOUT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="운동 이름">
              <input name="title" className={inputClass} placeholder="예: 상체 웨이트" required />
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="시작">
                <input type="time" name="start_time" className={inputClass} />
              </Field>
              <Field label="종료">
                <input type="time" name="end_time" className={inputClass} />
              </Field>
              <Field label="소요(분)">
                <input type="number" min="0" name="duration_min" className={inputClass} inputMode="numeric" />
              </Field>
              <Field label="RPE(1~10)">
                <input type="number" min="1" max="10" name="rpe" className={inputClass} inputMode="numeric" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="소모 칼로리 (kcal)">
                <input type="number" step="0.1" min="0" name="estimated_kcal" className={inputClass} inputMode="decimal" />
              </Field>
              <Field label="메모">
                <input name="memo" className={inputClass} />
              </Field>
            </div>
            <button type="submit" className={`${buttonPrimary} w-full`}>
              세션 저장 후 상세 입력
            </button>
          </form>
        </details>
      </Card>

      <Card>
        <CardTitle title="운동 세션" hint={`최근 ${sessions.length}건`} />
        {sessions.length === 0 ? (
          <EmptyState>아직 운동 기록이 없습니다</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <li key={s.session_id} className="flex items-center justify-between gap-3 py-2.5">
                <Link href={`/workouts/${s.session_id}`} className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-slate-800">{s.title}</span>
                    <Badge tone="slate">{s.category}</Badge>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDateKR(s.date)}
                    {s.start_time ? ` ${s.start_time.slice(0, 5)}` : ""}
                    {s.duration_min ? ` · ${s.duration_min}분` : ""}
                    {s.estimated_kcal ? ` · ${fmt(Number(s.estimated_kcal))}kcal` : ""}
                    {` · 상세 ${setCounts.get(s.session_id) ?? 0}세트`}
                  </p>
                </Link>
                <form action={deleteWorkoutSession}>
                  <input type="hidden" name="session_id" value={s.session_id} />
                  <input type="hidden" name="redirect_to" value="/workouts" />
                  <DeleteButton label="삭제" />
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
