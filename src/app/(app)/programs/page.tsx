import Link from "next/link";
import {
  addMealRule,
  addProgramExercise,
  addWorkoutDay,
  createProgram,
  createProgramFromTemplate,
  deleteMealRule,
  deleteProgram,
  deleteProgramExercise,
  deleteWorkoutDay,
  loadTodayMeals,
  loadTodayWorkout,
  toggleProgramActive,
} from "@/app/actions/programs";
import {
  Badge,
  Card,
  CardTitle,
  DeleteButton,
  EmptyState,
  Field,
  ProgressBar,
  Stat,
  TabLink,
  buttonGhost,
  buttonPrimary,
  inputClass,
} from "@/components/ui";
import { PROGRAM_TEMPLATES } from "@/lib/program-templates";
import {
  nextPlannedDate,
  programDayNumber,
  programEndDate,
  programProgress,
  programState,
  weekdayLabel,
  weekdayOf,
} from "@/lib/programs";
import { requireSession } from "@/lib/session";
import {
  BODY_PARTS,
  MEAL_TYPES,
  PROGRAM_KINDS,
  WEEKDAYS,
  WORKOUT_CATEGORIES,
  type Program,
  type ProgramExercise,
  type ProgramMealRule,
  type ProgramWorkout,
  type WorkoutSession,
} from "@/lib/types";
import { addDays, fmt, formatDateKR, num, todayKST } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "today", label: "오늘" },
  { key: "plan", label: "주간 계획" },
  { key: "diet", label: "식단 규칙" },
  { key: "manage", label: "프로그램" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function tabHref(tab: TabKey) {
  return `/programs?tab=${tab}`;
}

function weekdayOrder(a: ProgramWorkout, b: ProgramWorkout) {
  return a.weekday - b.weekday;
}

export default async function ProgramsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string; created?: string }>;
}) {
  const { supabase, user } = await requireSession();
  const params = await searchParams;
  const tab: TabKey = (TABS.find((t) => t.key === params.tab)?.key ?? "today") as TabKey;
  const today = todayKST();

  const programRes = await supabase
    .from("program")
    .select("*")
    .eq("user_id", user.id)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false });

  if (programRes.error) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">프로그램</h1>
        </header>
        <Card>
          <CardTitle title="프로그램 기능을 준비 중입니다" hint="DB 마이그레이션이 아직 적용되지 않았습니다" />
          <p className="text-xs leading-relaxed text-slate-500">
            프로그램 테이블을 만들려면 Supabase SQL Editor 에서{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">supabase/migrations/20261201_program.sql</code> 을
            실행해 주세요. 나머지 기록·통계 화면은 그대로 사용할 수 있습니다.
          </p>
        </Card>
      </div>
    );
  }

  const programs = (programRes.data ?? []) as Program[];
  const active = programs.find((p) => p.is_active) ?? null;

  let workouts: ProgramWorkout[] = [];
  let exercises: ProgramExercise[] = [];
  let rules: ProgramMealRule[] = [];
  let sessions: { date: string; title: string }[] = [];
  let todaySessions: WorkoutSession[] = [];

  if (active) {
    const [workoutRes, exerciseRes, ruleRes, sessionRes] = await Promise.all([
      supabase
        .from("program_workout")
        .select("*")
        .eq("user_id", user.id)
        .eq("program_id", active.id)
        .order("weekday", { ascending: true }),
      supabase
        .from("program_exercise")
        .select("*")
        .eq("user_id", user.id)
        .eq("program_id", active.id)
        .order("weekday", { ascending: true })
        .order("exercise_order", { ascending: true }),
      supabase
        .from("program_meal_rule")
        .select("*")
        .eq("user_id", user.id)
        .eq("program_id", active.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("workout_session")
        .select("date, title")
        .eq("user_id", user.id)
        .gte("date", active.start_date)
        .order("date", { ascending: false }),
    ]);
    workouts = ((workoutRes.data ?? []) as ProgramWorkout[]).slice().sort(weekdayOrder);
    exercises = (exerciseRes.data ?? []) as ProgramExercise[];
    rules = (ruleRes.data ?? []) as ProgramMealRule[];
    sessions = (sessionRes.data ?? []) as { date: string; title: string }[];

    const todayRes = await supabase
      .from("workout_session")
      .select("*")
      .eq("user_id", user.id)
      .eq("date", today);
    todaySessions = (todayRes.data ?? []) as WorkoutSession[];
  }

  const sessionDates = new Set(sessions.map((s) => s.date));
  const progress = active ? programProgress(active, workouts, sessionDates, today) : null;
  const todayWeekday = weekdayOf(today);
  const todayWorkout = workouts.find((w) => w.weekday === todayWeekday) ?? null;
  const todayExercises = todayWorkout
    ? exercises.filter((e) => e.weekday === todayWeekday).sort((a, b) => a.exercise_order - b.exercise_order)
    : [];
  const upNext = active ? nextPlannedDate(active, workouts, today) : null;

  // 이번 주(월~일) 계획 대비 완료
  const monday = addDays(today, 1 - todayWeekday);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weeklyPlanned = weekDates.filter((d) => workouts.some((w) => w.weekday === weekdayOf(d)));
  const weeklyDone = weeklyPlanned.filter((d) => sessionDates.has(d) && d <= today);

  const ruleTotals = rules.reduce(
    (acc, rule) => ({
      kcal: acc.kcal + Number(rule.calories_kcal ?? 0),
      protein: acc.protein + Number(rule.protein_g ?? 0),
    }),
    { kcal: 0, protein: 0 },
  );

  const state = active ? programState(active, today) : null;
  const dayNumber = active ? programDayNumber(active, today) : null;
  const endDate = active ? programEndDate(active) : null;
  const progressTarget = progress ? Math.min(progress.planned, progress.done) : null;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">운동·식단 프로그램</h1>
          <p className="mt-1 text-xs text-slate-500">
            주 단위 루틴과 장기 식단 규칙을 만들고, 오늘 할 운동을 바로 불러옵니다.
          </p>
        </div>
        <Link href="/stats" className="text-xs font-medium text-brand-600">
          통계 보기 →
        </Link>
      </header>

      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1">
        {TABS.map((item) => (
          <TabLink key={item.key} href={tabHref(item.key)} active={tab === item.key}>
            {item.label}
          </TabLink>
        ))}
      </div>

      {params.error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{params.error}</p>
      ) : null}
      {params.created ? (
        <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
          프로그램이 저장되었습니다. 요일별 운동과 식단 규칙을 원하는 대로 고치세요.
        </p>
      ) : null}

      {!active && tab !== "manage" ? (
        <Card>
          <CardTitle title="아직 진행 중인 프로그램이 없습니다" hint="템플릿으로 1분 만에 시작할 수 있습니다" />
          <EmptyState>
            <div className="space-y-3">
              <p>주 3일 전신, 주 5일 걷기처럼 목표에 맞는 템플릿을 그대로 받아 시작해 보세요.</p>
              <Link href={tabHref("manage")} className="inline-flex rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white">
                템플릿 보기
              </Link>
            </div>
          </EmptyState>
        </Card>
      ) : null}

      {active && tab === "today" ? (
        <>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">{active.name}</h2>
                  <Badge tone="brand">{state}</Badge>
                  <Badge tone="slate">{active.kind}</Badge>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {formatDateKR(active.start_date)}
                  {endDate ? ` ~ ${formatDateKR(endDate)}` : " ~ 계속"}
                  {dayNumber ? ` · ${dayNumber}일째` : ""}
                  {active.goal_type ? ` · ${active.goal_type}` : ""}
                </p>
              </div>
              <Link href={tabHref("manage")} className="text-xs font-medium text-slate-400 hover:text-slate-600">
                변경 →
              </Link>
            </div>

            {active.description ? (
              <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                {active.description}
              </p>
            ) : null}

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <ProgressBar
                label={`운동 완료 (${progress?.done ?? 0}/${progress?.planned ?? 0}회)`}
                value={progressTarget}
                target={progress?.planned ?? null}
                unit="회"
                tone="brand"
              />
              <ProgressBar
                label={`이번 주 (${weeklyDone.length}/${weeklyPlanned.length}일)`}
                value={weeklyDone.length}
                target={weeklyPlanned.length || null}
                unit="일"
                tone="sky"
              />
            </div>
          </Card>

          <Card>
            <CardTitle
              title={`오늘 (${weekdayLabel(todayWeekday)}) 운동`}
              hint={todayWorkout ? `${todayWorkout.category}${todayWorkout.duration_min ? ` · ${todayWorkout.duration_min}분` : ""}` : "계획된 운동이 없는 날"}
              action={
                upNext && upNext !== today ? (
                  <span className="text-[11px] text-slate-400">다음: {formatDateKR(upNext)}</span>
                ) : undefined
              }
            />
            {!todayWorkout ? (
              <EmptyState>
                오늘은 회복하는 날입니다.
                {upNext ? (
                  <>
                    {" "}
                    다음 운동은 <strong className="font-semibold text-slate-600">{formatDateKR(upNext)}</strong>입니다.
                  </>
                ) : null}
              </EmptyState>
            ) : (
              <>
                <h3 className="text-sm font-semibold text-slate-800">{todayWorkout.title}</h3>
                {todayWorkout.note ? <p className="mt-0.5 text-[11px] text-slate-400">{todayWorkout.note}</p> : null}
                {todayExercises.length > 0 ? (
                  <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {todayExercises.map((exercise) => (
                      <li key={exercise.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-slate-800">{exercise.exercise_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {[
                              exercise.body_part,
                              exercise.target_sets ? `${exercise.target_sets}세트` : null,
                              exercise.target_reps ? `${exercise.target_reps}회` : null,
                              exercise.target_weight_kg ? `${fmt(Number(exercise.target_weight_kg), 1)}kg` : null,
                              exercise.target_duration_min ? `${exercise.target_duration_min}분` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "목표 미설정"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[11px] text-slate-400">이 요일에 등록된 종목이 없습니다. 주간 계획에서 추가하세요.</p>
                )}

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <form action={loadTodayWorkout} className="flex-1">
                    <input type="hidden" name="program_id" value={active.id} />
                    <input type="hidden" name="redirect_to" value={tabHref("today")} />
                    <button type="submit" className={`${buttonPrimary} w-full`}>
                      오늘 운동 기록으로 불러오기
                    </button>
                  </form>
                  {rules.length > 0 ? (
                    <form action={loadTodayMeals} className="flex-1">
                      <input type="hidden" name="program_id" value={active.id} />
                      <input type="hidden" name="redirect_to" value={tabHref("today")} />
                      <button type="submit" className={`${buttonGhost} w-full`}>
                        오늘 식단 계획에 불러오기
                      </button>
                    </form>
                  ) : null}
                </div>
                {todaySessions.length > 0 ? (
                  <p className="mt-2 text-[11px] text-slate-400">
                    오늘 운동기록 {todaySessions.length}건:{" "}
                    {todaySessions.map((s, i) => (
                      <span key={s.session_id}>
                        {i > 0 ? ", " : ""}
                        <Link href={`/workouts/${s.session_id}`} className="text-brand-600 underline">
                          {s.title}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : null}
              </>
            )}
          </Card>

          <Card>
            <CardTitle
              title="오늘의 식단 규칙"
              hint={rules.length > 0 ? `하루 ${fmt(ruleTotals.kcal)}kcal · 단백질 ${fmt(ruleTotals.protein, 0)}g` : "식단 규칙이 없습니다"}
              action={
                <Link href={tabHref("diet")} className="text-xs font-medium text-brand-600">
                  수정
                </Link>
              }
            />
            {rules.length === 0 ? (
              <EmptyState>식단 규칙을 추가하면 오늘 섭취 계획으로 한 번에 불러올 수 있습니다</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {rules.map((rule) => (
                  <li key={rule.id} className="flex items-start justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800">
                        <span className="mr-1.5 text-[11px] font-semibold text-brand-700">{rule.meal_type}</span>
                        {rule.food_name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {rule.calories_kcal !== null ? `${fmt(Number(rule.calories_kcal))}kcal` : "칼로리 미설정"}
                        {rule.protein_g !== null ? ` · 단 ${fmt(Number(rule.protein_g))}g` : ""}
                        {rule.carbs_g !== null ? ` · 탄 ${fmt(Number(rule.carbs_g))}g` : ""}
                        {rule.fat_g !== null ? ` · 지 ${fmt(Number(rule.fat_g))}g` : ""}
                      </p>
                      {rule.memo ? <p className="mt-0.5 text-[11px] text-slate-400">{rule.memo}</p> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              불러온 식단은 섭취 계획(예정)으로 들어가며, 실제 섭취 통계에는 포함되지 않습니다. 먹은 뒤 식단 기록에
              남기면 통계에 반영됩니다.
            </p>
          </Card>
        </>
      ) : null}

      {active && tab === "plan" ? (
        <>
          <Card>
            <CardTitle title="주간 운동 계획" hint={`${workouts.length}일 · ${weekdayLabel(todayWeekday)}요일 오늘`} />
            {workouts.length === 0 ? (
              <EmptyState>아래에서 요일별 운동을 추가하세요</EmptyState>
            ) : (
              <div className="space-y-2">
                {workouts.map((workout) => {
                  const dayExercises = exercises
                    .filter((e) => e.weekday === workout.weekday)
                    .sort((a, b) => a.exercise_order - b.exercise_order);
                  return (
                    <div key={workout.id} className="rounded-xl border border-slate-200 px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-800">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-[11px] font-bold text-brand-700">
                              {weekdayLabel(workout.weekday)}
                            </span>
                            {workout.title}
                            <Badge tone="slate">{workout.category}</Badge>
                            {workout.weekday === todayWeekday ? <Badge tone="brand">오늘</Badge> : null}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {workout.duration_min ? `${workout.duration_min}분` : "시간 미설정"}
                            {workout.note ? ` · ${workout.note}` : ""}
                          </p>
                        </div>
                        <form action={deleteWorkoutDay}>
                          <input type="hidden" name="program_id" value={active.id} />
                          <input type="hidden" name="weekday" value={workout.weekday} />
                          <input type="hidden" name="redirect_to" value={tabHref("plan")} />
                          <DeleteButton label="요일 삭제" />
                        </form>
                      </div>

                      {dayExercises.length > 0 ? (
                        <ul className="mt-2 divide-y divide-slate-100 rounded-lg bg-slate-50 px-2">
                          {dayExercises.map((exercise) => (
                            <li key={exercise.id} className="flex items-center justify-between gap-2 py-1.5">
                              <p className="min-w-0 truncate text-[12px] text-slate-600">
                                {exercise.exercise_name}
                                <span className="ml-1 text-[10px] text-slate-400">
                                  {[
                                    exercise.target_sets ? `${exercise.target_sets}세트` : null,
                                    exercise.target_reps ? `×${exercise.target_reps}` : null,
                                    exercise.target_weight_kg ? `${fmt(Number(exercise.target_weight_kg), 1)}kg` : null,
                                    exercise.target_duration_min ? `${exercise.target_duration_min}분` : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" ") || "목표 미설정"}
                                </span>
                              </p>
                              <form action={deleteProgramExercise}>
                                <input type="hidden" name="id" value={exercise.id} />
                                <input type="hidden" name="redirect_to" value={tabHref("plan")} />
                                <DeleteButton label="×" />
                              </form>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      <details className="mt-2">
                        <summary className="cursor-pointer text-[11px] font-medium text-brand-600">+ 종목 추가</summary>
                        <form action={addProgramExercise} className="mt-2 space-y-2">
                          <input type="hidden" name="program_id" value={active.id} />
                          <input type="hidden" name="weekday" value={workout.weekday} />
                          <input type="hidden" name="redirect_to" value={tabHref("plan")} />
                          <div className="grid grid-cols-2 gap-2">
                            <Field label="종목">
                              <input name="exercise_name" className={inputClass} placeholder="예: 스쿼트" required />
                            </Field>
                            <Field label="부위">
                              <select name="body_part" className={inputClass} defaultValue="">
                                <option value="">선택 안 함</option>
                                {BODY_PARTS.map((part) => (
                                  <option key={part} value={part}>
                                    {part}
                                  </option>
                                ))}
                              </select>
                            </Field>
                          </div>
                          <div className="grid grid-cols-4 gap-2">
                            <Field label="세트">
                              <input type="number" min="0" name="target_sets" className={inputClass} inputMode="numeric" defaultValue={3} />
                            </Field>
                            <Field label="횟수">
                              <input type="number" min="0" name="target_reps" className={inputClass} inputMode="numeric" defaultValue={10} />
                            </Field>
                            <Field label="무게">
                              <input type="number" step="0.5" min="0" name="target_weight_kg" className={inputClass} inputMode="decimal" />
                            </Field>
                            <Field label="분">
                              <input type="number" min="0" name="target_duration_min" className={inputClass} inputMode="numeric" />
                            </Field>
                          </div>
                          <button type="submit" className={`${buttonGhost} w-full text-xs`}>
                            종목 저장
                          </button>
                        </form>
                      </details>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <details>
              <summary className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">요일 운동 추가</span>
                <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
              </summary>
              <form action={addWorkoutDay} className="mt-4 space-y-3">
                <input type="hidden" name="program_id" value={active.id} />
                <input type="hidden" name="redirect_to" value={tabHref("plan")} />
                <div className="grid grid-cols-2 gap-2">
                  <Field label="요일">
                    <select name="weekday" className={inputClass} defaultValue={String(todayWeekday)}>
                      {WEEKDAYS.map((day) => (
                        <option key={day.value} value={day.value}>
                          {day.label}요일
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="분류">
                    <select name="category" className={inputClass} defaultValue="웨이트">
                      {WORKOUT_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="운동 이름">
                  <input name="title" className={inputClass} placeholder="예: 상체 웨이트" required />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="예상 시간(분)">
                    <input type="number" min="0" name="duration_min" className={inputClass} inputMode="numeric" />
                  </Field>
                  <Field label="메모">
                    <input name="note" className={inputClass} placeholder="예: 웨이트 40분 + 유산소 20분" />
                  </Field>
                </div>
                <button type="submit" className={`${buttonPrimary} w-full`}>
                  요일 계획 추가
                </button>
              </form>
            </details>
          </Card>
        </>
      ) : null}

      {active && tab === "diet" ? (
        <>
          <Card>
            <CardTitle
              title="장기 식단 규칙"
              hint={`${rules.length}개 · 하루 ${fmt(ruleTotals.kcal)}kcal · 단백질 ${fmt(ruleTotals.protein, 0)}g`}
            />
            {rules.length === 0 ? (
              <EmptyState>끼니별 기준을 추가하면 매일 식단 계획으로 불러올 수 있습니다</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {rules.map((rule) => (
                  <li key={rule.id} className="flex items-start justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800">
                        <span className="mr-1.5 text-[11px] font-semibold text-brand-700">{rule.meal_type}</span>
                        {rule.food_name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {rule.calories_kcal !== null ? `${fmt(Number(rule.calories_kcal))}kcal` : "칼로리 미설정"}
                        {rule.carbs_g !== null ? ` · 탄 ${fmt(Number(rule.carbs_g))}g` : ""}
                        {rule.protein_g !== null ? ` · 단 ${fmt(Number(rule.protein_g))}g` : ""}
                        {rule.fat_g !== null ? ` · 지 ${fmt(Number(rule.fat_g))}g` : ""}
                      </p>
                      {rule.memo ? <p className="mt-0.5 text-[11px] text-slate-400">{rule.memo}</p> : null}
                    </div>
                    <form action={deleteMealRule}>
                      <input type="hidden" name="id" value={rule.id} />
                      <input type="hidden" name="redirect_to" value={tabHref("diet")} />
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
                <span className="text-sm font-semibold text-slate-900">식단 규칙 추가</span>
                <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
              </summary>
              <form action={addMealRule} className="mt-4 space-y-3">
                <input type="hidden" name="program_id" value={active.id} />
                <input type="hidden" name="redirect_to" value={tabHref("diet")} />
                <div className="grid grid-cols-2 gap-2">
                  <Field label="끼니">
                    <select name="meal_type" className={inputClass} defaultValue="아침">
                      {MEAL_TYPES.map((meal) => (
                        <option key={meal} value={meal}>
                          {meal}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="칼로리 (kcal)">
                    <input type="number" step="1" min="0" name="calories_kcal" className={inputClass} inputMode="numeric" />
                  </Field>
                </div>
                <Field label="음식/규칙">
                  <input name="food_name" className={inputClass} placeholder="예: 밥 2/3공기 + 닭가슴살 150g + 채소" required />
                </Field>
                <div className="grid grid-cols-3 gap-2">
                  <Field label="탄 (g)">
                    <input type="number" step="1" min="0" name="carbs_g" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="단 (g)">
                    <input type="number" step="1" min="0" name="protein_g" className={inputClass} inputMode="decimal" />
                  </Field>
                  <Field label="지 (g)">
                    <input type="number" step="1" min="0" name="fat_g" className={inputClass} inputMode="decimal" />
                  </Field>
                </div>
                <Field label="메모">
                  <input name="memo" className={inputClass} placeholder="예: 국물은 건더기 위주로" />
                </Field>
                <button type="submit" className={`${buttonPrimary} w-full`}>
                  식단 규칙 저장
                </button>
              </form>
            </details>
          </Card>

          <Card>
            <CardTitle title="하루 합계 점검" hint="영양 목표와 비교해 보세요" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="규칙 칼로리" value={`${fmt(ruleTotals.kcal)}`} sub="kcal" />
              <Stat label="규칙 단백질" value={`${fmt(ruleTotals.protein, 0)}`} sub="g" />
              <Stat label="운동 일수" value={`${workouts.length}일`} sub="주간 계획" />
              <Stat label="기간" value={active.weeks ? `${active.weeks}주` : "계속"} sub={active.goal_type ?? "목표 미설정"} />
            </div>
          </Card>
        </>
      ) : null}

      {tab === "manage" ? (
        <>
          <Card>
            <CardTitle title="템플릿으로 시작" hint="누르면 오늘부터 바로 적용됩니다" />
            <div className="space-y-2">
              {PROGRAM_TEMPLATES.map((template) => (
                <form
                  key={template.key}
                  action={createProgramFromTemplate}
                  className="rounded-xl border border-slate-200 px-3 py-2.5"
                >
                  <input type="hidden" name="template" value={template.key} />
                  <input type="hidden" name="redirect_to" value={tabHref("manage")} />
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-800">
                        {template.name}
                        <Badge tone="slate">{template.where}</Badge>
                        <Badge tone="sky">{template.weeks}주</Badge>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {template.frequency} · {template.goalType}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{template.description}</p>
                    </div>
                    <button type="submit" className={`${buttonPrimary} shrink-0 px-3 py-1.5 text-xs`}>
                      이 템플릿으로 시작
                    </button>
                  </div>
                </form>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              템플릿을 적용하면 기존에 활성화된 프로그램은 자동으로 비활성화됩니다(기록은 그대로 남습니다). 적용
              뒤 요일·종목·식단은 언제든 고칠 수 있습니다.
            </p>
          </Card>

          <Card>
            <details>
              <summary className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">직접 만들기</span>
                <span className="text-xs font-medium text-brand-600">+ 펼치기</span>
              </summary>
              <form action={createProgram} className="mt-4 space-y-3">
                <input type="hidden" name="redirect_to" value={tabHref("manage")} />
                <Field label="프로그램 이름">
                  <input name="name" className={inputClass} placeholder="예: 12월 감량 루틴" required />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="종류">
                    <select name="kind" className={inputClass} defaultValue="통합">
                      {PROGRAM_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {kind}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="목표">
                    <input name="goal_type" className={inputClass} placeholder="예: 체중 감량" defaultValue="체중 감량" />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="시작일">
                    <input type="date" name="start_date" className={inputClass} defaultValue={today} />
                  </Field>
                  <Field label="종료일 (선택)">
                    <input type="date" name="end_date" className={inputClass} />
                  </Field>
                </div>
                <Field label="주 수 (종료일 대신, 선택)">
                  <input type="number" min="1" max="104" name="weeks" className={inputClass} inputMode="numeric" placeholder="예: 8" />
                </Field>
                <Field label="설명">
                  <textarea name="description" className={`${inputClass} h-20 resize-none`} placeholder="이 프로그램의 목표와 규칙" />
                </Field>
                <button type="submit" className={`${buttonPrimary} w-full`}>
                  프로그램 만들기
                </button>
              </form>
            </details>
          </Card>

          <Card>
            <CardTitle title="내 프로그램" hint={`${programs.length}개`} />
            {programs.length === 0 ? (
              <EmptyState>아직 프로그램이 없습니다</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {programs.map((program) => {
                  const programStateLabel = programState(program, today);
                  return (
                    <li key={program.id} className="flex items-start justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-800">
                          <span className="truncate">{program.name}</span>
                          {program.is_active ? <Badge tone="brand">진행 중</Badge> : <Badge tone="slate">{programStateLabel}</Badge>}
                          <Badge tone="slate">{program.kind}</Badge>
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {formatDateKR(program.start_date)}
                          {programEndDate(program) ? ` ~ ${formatDateKR(programEndDate(program) as string)}` : " ~ 계속"}
                          {program.weeks ? ` · ${program.weeks}주` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <form action={toggleProgramActive}>
                          <input type="hidden" name="id" value={program.id} />
                          <input type="hidden" name="active" value={program.is_active ? "false" : "true"} />
                          <input type="hidden" name="redirect_to" value={tabHref("manage")} />
                          <button
                            type="submit"
                            className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-50"
                          >
                            {program.is_active ? "중지" : "시작"}
                          </button>
                        </form>
                        <form action={deleteProgram}>
                          <input type="hidden" name="id" value={program.id} />
                          <input type="hidden" name="redirect_to" value={tabHref("manage")} />
                          <DeleteButton />
                        </form>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-2 text-[10px] text-slate-400">
              프로그램을 삭제해도 이미 기록된 운동 세션·식단은 그대로 남습니다.
            </p>
          </Card>
        </>
      ) : null}
    </div>
  );
}
