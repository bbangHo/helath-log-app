import Link from "next/link";
import { notFound } from "next/navigation";
import { addWorkoutSet, deleteWorkoutSet } from "@/app/actions/workouts";
import {
  Badge,
  Card,
  CardTitle,
  DeleteButton,
  EmptyState,
  Field,
  Stat,
  buttonGhost,
  buttonPrimary,
  inputClass,
} from "@/components/ui";
import { requireSession } from "@/lib/session";
import { BODY_PARTS, type WorkoutSession, type WorkoutSet } from "@/lib/types";
import { formatDateKR, fmt } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function WorkoutDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user } = await requireSession();
  const { sessionId } = await params;
  const { error } = await searchParams;
  const back = `/workouts/${sessionId}`;

  const { data: sessionData } = await supabase
    .from("workout_session")
    .select("*")
    .eq("user_id", user.id)
    .eq("session_id", sessionId)
    .maybeSingle();

  if (!sessionData) notFound();
  const session = sessionData as WorkoutSession;

  const { data: setData } = await supabase
    .from("workout_set")
    .select("*")
    .eq("user_id", user.id)
    .eq("session_id", sessionId)
    .order("exercise_order", { ascending: true })
    .order("set_number", { ascending: true, nullsFirst: true });

  const sets = (setData ?? []) as WorkoutSet[];

  const groups: { order: number; name: string; bodyPart: string | null; sets: WorkoutSet[] }[] = [];
  for (const s of sets) {
    const existing = groups.find((g) => g.order === s.exercise_order && g.name === s.exercise_name);
    if (existing) existing.sets.push(s);
    else groups.push({ order: s.exercise_order, name: s.exercise_name, bodyPart: s.body_part, sets: [s] });
  }

  const totalVolume = sets.reduce((acc, s) => acc + (Number(s.weight_kg ?? 0) * Number(s.reps ?? 0)), 0);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <Link href="/workouts" className="text-xs font-medium text-slate-400 hover:text-slate-600">
          ← 운동 목록
        </Link>
        <Badge tone="brand">{session.category}</Badge>
      </header>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{session.title}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {formatDateKR(session.date)}
          {session.start_time ? ` · ${session.start_time.slice(0, 5)}` : ""}
          {session.end_time ? `~${session.end_time.slice(0, 5)}` : ""}
        </p>
      </div>

      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p> : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="소요 시간" value={session.duration_min ? `${session.duration_min}분` : "미기록"} />
        <Stat label="RPE" value={session.rpe ? `${session.rpe}/10` : "미기록"} />
        <Stat label="소모 칼로리" value={session.estimated_kcal ? `${fmt(Number(session.estimated_kcal))}` : "미기록"} sub="kcal" />
        <Stat label="총 볼륨" value={totalVolume > 0 ? fmt(totalVolume) : "미기록"} sub="kg × reps" />
      </div>

      {session.memo ? (
        <Card className="!p-3">
          <p className="text-xs leading-relaxed text-slate-600">{session.memo}</p>
        </Card>
      ) : null}

      <Card>
        <CardTitle title="운동 상세" hint="종목별 세트" />
        {groups.length === 0 ? (
          <EmptyState>아직 상세 세트가 없습니다. 아래에서 추가하세요.</EmptyState>
        ) : (
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={`${g.order}-${g.name}`}>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    {g.order}. {g.name}
                  </span>
                  {g.bodyPart ? <Badge tone="sky">{g.bodyPart}</Badge> : null}
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-[11px]">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 text-left font-medium">세트</th>
                        <th className="px-2 py-1.5 text-right font-medium">무게</th>
                        <th className="px-2 py-1.5 text-right font-medium">횟수</th>
                        <th className="px-2 py-1.5 text-right font-medium">시간</th>
                        <th className="px-2 py-1.5 text-right font-medium">거리</th>
                        <th className="px-2 py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {g.sets.map((s) => (
                        <tr key={s.id}>
                          <td className="px-2 py-1.5 text-slate-600">{s.set_number ?? "-"}</td>
                          <td className="px-2 py-1.5 text-right text-slate-700">
                            {s.weight_kg !== null ? `${fmt(Number(s.weight_kg), 1)}kg` : "-"}
                          </td>
                          <td className="px-2 py-1.5 text-right text-slate-700">
                            {s.reps !== null ? `${s.reps}회` : "-"}
                          </td>
                          <td className="px-2 py-1.5 text-right text-slate-700">
                            {s.duration_sec !== null ? `${s.duration_sec}s` : "-"}
                          </td>
                          <td className="px-2 py-1.5 text-right text-slate-700">
                            {s.distance_km !== null ? `${fmt(Number(s.distance_km), 2)}km` : "-"}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <form action={deleteWorkoutSet}>
                              <input type="hidden" name="id" value={s.id} />
                              <input type="hidden" name="session_id" value={sessionId} />
                              <input type="hidden" name="redirect_to" value={back} />
                              <DeleteButton label="×" />
                            </form>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <details>
          <summary className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">세트 추가</span>
            <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
          </summary>
          <form action={addWorkoutSet} className="mt-4 space-y-3">
            <input type="hidden" name="session_id" value={sessionId} />
            <input type="hidden" name="redirect_to" value={back} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="종목 이름">
                <input name="exercise_name" className={inputClass} placeholder="예: 벤치프레스" required />
              </Field>
              <Field label="부위">
                <select name="body_part" className={inputClass} defaultValue="">
                  <option value="">선택 안 함</option>
                  {BODY_PARTS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="세트 번호">
                <input type="number" min="0" name="set_number" className={inputClass} inputMode="numeric" />
              </Field>
              <Field label="무게 (kg)">
                <input type="number" step="0.5" min="0" name="weight_kg" className={inputClass} inputMode="decimal" />
              </Field>
              <Field label="횟수">
                <input type="number" min="0" name="reps" className={inputClass} inputMode="numeric" />
              </Field>
              <Field label="시간 (초)">
                <input type="number" min="0" name="duration_sec" className={inputClass} inputMode="numeric" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="거리 (km)">
                <input type="number" step="0.01" min="0" name="distance_km" className={inputClass} inputMode="decimal" />
              </Field>
              <Field label="메모">
                <input name="memo" className={inputClass} />
              </Field>
            </div>
            <button type="submit" className={`${buttonPrimary} w-full`}>
              세트 저장
            </button>
          </form>
        </details>
      </Card>

      <Link href="/workouts" className={`${buttonGhost} w-full`}>
        목록으로
      </Link>
    </div>
  );
}
