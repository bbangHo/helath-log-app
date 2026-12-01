-- =====================================================================
--  2026-12-01  장기 운동·식단 프로그램(루틴) 관리 — 증분 마이그레이션
--
--  실행 순서: 이 파일 전체를 Supabase SQL Editor 또는 Management API 로 실행.
--  기존 테이블은 건드리지 않고 새 테이블 4개만 추가한다. 재실행해도 안전.
--
--  program            프로그램(루틴) 본체 — 기간·목표·활성 여부
--  program_workout    요일별 운동 계획 (주 3~5일 분할 등)
--  program_exercise   요일별 종목·목표 세트/횟수/중량
--  program_meal_rule  장기 식단 규칙 (끼니별 기준)
-- =====================================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'program_kind') then
    create type public.program_kind as enum ('운동', '식단', '통합');
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1. 프로그램 본체
-- ---------------------------------------------------------------------
create table if not exists public.program (
  id          text        not null,
  user_id     uuid        not null references auth.users (id) on delete cascade,
  name        text        not null,
  kind        public.program_kind not null default '통합',
  goal_type   text,
  start_date  date        not null,
  end_date    date,
  weeks       integer     check (weeks is null or weeks > 0),
  description text,
  is_active   boolean     not null default true,
  created_at  timestamptz not null default now(),
  primary key (user_id, id),
  check (end_date is null or end_date >= start_date)
);
create index if not exists program_user_active_idx
  on public.program (user_id, is_active, start_date desc);

-- ---------------------------------------------------------------------
-- 2. 요일별 운동 계획
-- ---------------------------------------------------------------------
create table if not exists public.program_workout (
  id           text        not null,
  user_id      uuid        not null references auth.users (id) on delete cascade,
  program_id   text        not null,
  weekday      smallint    not null check (weekday between 1 and 7), -- 1=월 … 7=일
  title        text        not null,
  category     public.workout_category not null default '웨이트',
  duration_min integer     check (duration_min is null or duration_min >= 0),
  note         text,
  created_at   timestamptz not null default now(),
  primary key (user_id, id),
  constraint program_workout_program_fk
    foreign key (user_id, program_id)
    references public.program (user_id, id) on delete cascade,
  constraint program_workout_day_unique unique (user_id, program_id, weekday)
);
create index if not exists program_workout_program_idx
  on public.program_workout (user_id, program_id, weekday);

-- ---------------------------------------------------------------------
-- 3. 요일별 종목·목표 세트
-- ---------------------------------------------------------------------
create table if not exists public.program_exercise (
  id                 text         not null,
  user_id            uuid         not null references auth.users (id) on delete cascade,
  program_id         text         not null,
  weekday            smallint     not null check (weekday between 1 and 7),
  exercise_order     integer      not null default 1,
  exercise_name      text         not null,
  body_part          public.body_part,
  target_sets        integer      check (target_sets is null or target_sets >= 0),
  target_reps        integer      check (target_reps is null or target_reps >= 0),
  target_weight_kg   numeric(6, 2) check (target_weight_kg is null or target_weight_kg >= 0),
  target_duration_min integer     check (target_duration_min is null or target_duration_min >= 0),
  memo               text,
  created_at         timestamptz  not null default now(),
  primary key (user_id, id),
  constraint program_exercise_program_fk
    foreign key (user_id, program_id)
    references public.program (user_id, id) on delete cascade
);
create index if not exists program_exercise_program_idx
  on public.program_exercise (user_id, program_id, weekday, exercise_order);

-- ---------------------------------------------------------------------
-- 4. 장기 식단 규칙 (끼니별 기준)
-- ---------------------------------------------------------------------
create table if not exists public.program_meal_rule (
  id            text        not null,
  user_id       uuid        not null references auth.users (id) on delete cascade,
  program_id    text        not null,
  meal_type     public.meal_type not null default '아침',
  food_name     text        not null,
  calories_kcal numeric(8, 2) check (calories_kcal is null or calories_kcal >= 0),
  carbs_g       numeric(8, 2) check (carbs_g is null or carbs_g >= 0),
  protein_g     numeric(8, 2) check (protein_g is null or protein_g >= 0),
  fat_g         numeric(8, 2) check (fat_g is null or fat_g >= 0),
  memo          text,
  created_at    timestamptz not null default now(),
  primary key (user_id, id),
  constraint program_meal_rule_program_fk
    foreign key (user_id, program_id)
    references public.program (user_id, id) on delete cascade
);
create index if not exists program_meal_rule_program_idx
  on public.program_meal_rule (user_id, program_id, meal_type);

-- ---------------------------------------------------------------------
-- 5. RLS — 로그인한 본인 행만 (기존 테이블과 같은 규칙)
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['program', 'program_workout', 'program_exercise', 'program_meal_rule']
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (auth.uid() = user_id)',
      t || '_select_own', t);

    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (auth.uid() = user_id)',
      t || '_insert_own', t);

    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t || '_update_own', t);

    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (auth.uid() = user_id)',
      t || '_delete_own', t);
  end loop;
end
$$;

revoke all on public.program, public.program_workout, public.program_exercise, public.program_meal_rule from anon;
grant select, insert, update, delete on
  public.program, public.program_workout, public.program_exercise, public.program_meal_rule
to authenticated;
