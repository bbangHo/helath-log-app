import type { Program, ProgramWorkout } from "@/lib/types";
import { addDays, todayKST } from "@/lib/utils";

/** 2026-12-01(화) → 2 (월=1 … 일=7) */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return 1;
  // 날짜 문자열의 연·월·일을 그대로 UTC로 옮겨 요일을 구한다.
  // (+09:00 문자열에 getUTCDay 를 쓰면 00:00 KST 가 전날 15:00 UTC 라 하루씩 밀린다)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export function weekdayLabel(weekday: number): string {
  return ["", "월", "화", "수", "목", "금", "토", "일"][weekday] ?? "";
}

/** 기간의 마지막 날: 종료일이 없으면 주 수로 계산, 그것도 없으면 null(계속) */
export function programEndDate(program: Program): string | null {
  if (program.end_date) return program.end_date;
  if (program.weeks) return addDays(program.start_date, program.weeks * 7 - 1);
  return null;
}

export type ProgramState = "예정" | "진행중" | "종료";

export function programState(program: Program, today = todayKST()): ProgramState {
  if (today < program.start_date) return "예정";
  const end = programEndDate(program);
  if (end && today > end) return "종료";
  return "진행중";
}

export function programDayNumber(program: Program, today = todayKST()): number | null {
  if (today < program.start_date) return null;
  const start = new Date(`${program.start_date}T00:00:00+09:00`).getTime();
  const now = new Date(`${today}T00:00:00+09:00`).getTime();
  return Math.floor((now - start) / 86_400_000) + 1;
}

export type ProgramProgress = {
  planned: number;
  done: number;
  pct: number | null;
  firstDate: string;
  lastDate: string | null;
  workoutDays: number;
};

/**
 * 프로그램 시작일부터 오늘(또는 종료일)까지, 계획된 요일이 몇 번이었고
 * 그중 실제 운동 세션이 기록된 날이 며칠인지 센다.
 */
export function programProgress(
  program: Program,
  workouts: ProgramWorkout[],
  sessionDates: Set<string>,
  today = todayKST(),
): ProgramProgress {
  const plannedWeekdays = new Set(workouts.map((w) => w.weekday));
  const end = programEndDate(program);
  const lastDate = !end || today < end ? today : end;

  if (plannedWeekdays.size === 0 || today < program.start_date) {
    return { planned: 0, done: 0, pct: null, firstDate: program.start_date, lastDate: null, workoutDays: plannedWeekdays.size };
  }

  let planned = 0;
  let done = 0;
  let cursor = program.start_date;
  for (let i = 0; i < 370 && cursor <= lastDate; i += 1) {
    if (plannedWeekdays.has(weekdayOf(cursor))) {
      planned += 1;
      if (sessionDates.has(cursor)) done += 1;
    }
    cursor = addDays(cursor, 1);
  }

  return {
    planned,
    done,
    pct: planned > 0 ? Math.round((done / planned) * 100) : null,
    firstDate: program.start_date,
    lastDate,
    workoutDays: plannedWeekdays.size,
  };
}

/** 오늘부터 가장 가까운 계획 요일 (오늘 포함) */
export function nextPlannedDate(program: Program, workouts: ProgramWorkout[], today = todayKST()): string | null {
  if (workouts.length === 0) return null;
  const planned = new Set(workouts.map((w) => w.weekday));
  let cursor = today < program.start_date ? program.start_date : today;
  for (let i = 0; i < 8; i += 1) {
    if (planned.has(weekdayOf(cursor))) return cursor;
    cursor = addDays(cursor, 1);
  }
  return null;
}
