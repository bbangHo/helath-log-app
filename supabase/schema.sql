-- =====================================================================
--  Health Log DB — Supabase(PostgreSQL) 스키마
--  원본: Google Sheets 「Health Lag DB」 / 「DB 스키마」 탭 (10개 테이블)
--  확장: 멀티 유저(영호 + 친구 1명) 지원 — 모든 테이블에 user_id + RLS
--
--  실행: Supabase Dashboard → SQL Editor 에서 이 파일 전체를 실행한 뒤
--        seed.sql 을 실행한다. (재실행해도 안전하도록 작성)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0. ENUM 타입 (원본 시트의 ENUM(…) 정의를 그대로 옮김)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'meal_type') then
    create type public.meal_type as enum ('아침', '점심', '저녁', '간식');
  end if;
  if not exists (select 1 from pg_type where typname = 'weight_condition') then
    create type public.weight_condition as enum ('공복', '식후', '운동후', '취침전', '기타');
  end if;
  if not exists (select 1 from pg_type where typname = 'workout_category') then
    create type public.workout_category as enum ('웨이트', '유산소', '혼합', '기타');
  end if;
  if not exists (select 1 from pg_type where typname = 'body_part') then
    create type public.body_part as enum ('가슴', '등', '하체', '어깨', '팔', '코어', '유산소');
  end if;
  if not exists (select 1 from pg_type where typname = 'intake_status') then
    create type public.intake_status as enum ('예정', '완료', '취소');
  end if;
  if not exists (select 1 from pg_type where typname = 'supplement_timing') then
    create type public.supplement_timing as enum ('아침식후', '점심식후', '저녁식후', '취침전', '공복');
  end if;
  if not exists (select 1 from pg_type where typname = 'program_kind') then
    create type public.program_kind as enum ('운동', '식단', '통합');
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1. 식단 기록  meal_log
-- ---------------------------------------------------------------------
create table if not exists public.meal_log (
  id            text        not null,
  user_id       uuid        not null references auth.users (id) on delete cascade,
  date          date        not null,
  time          time,
  meal_type     public.meal_type not null,
  food_name     text        not null,
  amount_desc   text,
  calories_kcal numeric(8, 2) check (calories_kcal >= 0),
  carbs_g       numeric(8, 2) check (carbs_g >= 0),
  protein_g     numeric(8, 2) check (protein_g >= 0),
  fat_g         numeric(8, 2) check (fat_g >= 0),
  sugar_g       numeric(8, 2) check (sugar_g >= 0),
  sodium_mg     numeric(10, 2) check (sodium_mg >= 0),
  fiber_g       numeric(8, 2) check (fiber_g >= 0),
  memo          text,
  created_at    timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists meal_log_user_date_idx on public.meal_log (user_id, date desc);

-- ---------------------------------------------------------------------
-- 2. 체중 기록  weight_log
-- ---------------------------------------------------------------------
create table if not exists public.weight_log (
  id             text        not null,
  user_id        uuid        not null references auth.users (id) on delete cascade,
  date           date        not null,
  time           time,
  weight_kg      numeric(5, 2) not null check (weight_kg > 0 and weight_kg < 500),
  is_measured    boolean     not null default true,
  condition      public.weight_condition not null,
  body_fat_pct   numeric(5, 2) check (body_fat_pct >= 0 and body_fat_pct <= 100),
  muscle_mass_kg numeric(5, 2) check (muscle_mass_kg >= 0),
  memo           text,
  created_at     timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists weight_log_user_date_idx on public.weight_log (user_id, date desc, time desc);

-- ---------------------------------------------------------------------
-- 3. 운동 기록  workout_session   (1 : N)
-- ---------------------------------------------------------------------
create table if not exists public.workout_session (
  session_id     text        not null,
  user_id        uuid        not null references auth.users (id) on delete cascade,
  date           date        not null,
  start_time     time,
  end_time       time,
  duration_min   integer     check (duration_min >= 0),
  category       public.workout_category not null,
  title          text        not null,
  rpe            integer     check (rpe between 1 and 10),
  estimated_kcal numeric(8, 2) check (estimated_kcal >= 0),
  memo           text,
  created_at     timestamptz not null default now(),
  primary key (user_id, session_id)
);
create index if not exists workout_session_user_date_idx on public.workout_session (user_id, date desc);

-- ---------------------------------------------------------------------
-- 4. 운동 상세  workout_set  (세션 1건에 여러 종목·세트)
-- ---------------------------------------------------------------------
create table if not exists public.workout_set (
  id             text        not null,
  user_id        uuid        not null references auth.users (id) on delete cascade,
  session_id     text        not null,
  exercise_order integer     not null default 1,
  exercise_name  text        not null,
  body_part      public.body_part,
  set_number     integer     check (set_number >= 0),
  weight_kg      numeric(6, 2) check (weight_kg >= 0),
  reps           integer     check (reps >= 0),
  duration_sec   integer     check (duration_sec >= 0),
  distance_km    numeric(6, 2) check (distance_km >= 0),
  memo           text,
  created_at     timestamptz not null default now(),
  primary key (user_id, id),
  constraint workout_set_session_fk
    foreign key (user_id, session_id)
    references public.workout_session (user_id, session_id) on delete cascade
);
create index if not exists workout_set_session_idx on public.workout_set (user_id, session_id, exercise_order, set_number);

-- ---------------------------------------------------------------------
-- 5. 컨디션 기록  condition_log
-- ---------------------------------------------------------------------
create table if not exists public.condition_log (
  id              text        not null,
  user_id         uuid        not null references auth.users (id) on delete cascade,
  date            date        not null,
  sleep_hours     numeric(4, 1) check (sleep_hours >= 0 and sleep_hours <= 24),
  sleep_quality   integer     check (sleep_quality between 1 and 5),
  energy_level    integer     check (energy_level between 1 and 5),
  fatigue_level   integer     check (fatigue_level between 1 and 5),
  soreness        text,
  digestion_bowel text,
  memo            text,
  created_at      timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists condition_log_user_date_idx on public.condition_log (user_id, date desc);

-- ---------------------------------------------------------------------
-- 6. 섭취 계획  intake_plan  (실제 섭취 통계 집계에서 제외)
-- ---------------------------------------------------------------------
create table if not exists public.intake_plan (
  id            text        not null,
  user_id       uuid        not null references auth.users (id) on delete cascade,
  target_date   date        not null,
  meal_type     public.meal_type not null,
  food_name     text        not null,
  calories_kcal numeric(8, 2) check (calories_kcal >= 0),
  carbs_g       numeric(8, 2) check (carbs_g >= 0),
  protein_g     numeric(8, 2) check (protein_g >= 0),
  fat_g         numeric(8, 2) check (fat_g >= 0),
  status        public.intake_status not null default '예정',
  memo          text,
  created_at    timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists intake_plan_user_date_idx on public.intake_plan (user_id, target_date desc);

-- ---------------------------------------------------------------------
-- 7. 건강 프로필  health_profile  (사용자별 key-value)
-- ---------------------------------------------------------------------
create table if not exists public.health_profile (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  key        text        not null,
  value      text,
  unit       text,
  updated_at timestamptz default now(),
  note       text,
  primary key (user_id, key)
);

-- ---------------------------------------------------------------------
-- 8. 영양 목표 설정  nutrition_target  (사용자별 key-value)
-- ---------------------------------------------------------------------
create table if not exists public.nutrition_target (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  key          text        not null,
  target_value numeric(10, 2),
  unit         text,
  min_value    numeric(10, 2),
  max_value    numeric(10, 2),
  updated_at   timestamptz default now(),
  note         text,
  primary key (user_id, key)
);

-- ---------------------------------------------------------------------
-- 9. 영양제 관리  supplement
-- ---------------------------------------------------------------------
create table if not exists public.supplement (
  id         text        not null,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  name       text        not null,
  dosage     text,
  timing     public.supplement_timing,
  frequency  text,
  is_active  boolean     not null default true,
  purpose    text,
  memo       text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 영양제 복용 체크 (대시보드 체크리스트용 — 앱 확장 테이블)
create table if not exists public.supplement_log (
  id            text        not null,
  user_id       uuid        not null references auth.users (id) on delete cascade,
  supplement_id text        not null,
  date          date        not null,
  taken_at      timestamptz not null default now(),
  primary key (user_id, id),
  constraint supplement_log_supplement_fk
    foreign key (user_id, supplement_id)
    references public.supplement (user_id, id) on delete cascade,
  constraint supplement_log_once_per_day unique (user_id, supplement_id, date)
);

-- 수분 섭취 기록 (대시보드 수분 목표 대비 현황용 — 앱 확장 테이블)
create table if not exists public.water_log (
  id         text        not null,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  date       date        not null,
  time       time,
  amount_ml  integer     not null check (amount_ml > 0 and amount_ml <= 10000),
  memo       text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists water_log_user_date_idx on public.water_log (user_id, date desc);

-- ---------------------------------------------------------------------
-- 10. 운동 및 식단 관리 정책  health_policy
-- ---------------------------------------------------------------------
create table if not exists public.health_policy (
  id              text        not null,
  user_id         uuid        not null references auth.users (id) on delete cascade,
  category        text        not null,
  rule_name       text        not null,
  rule_description text       not null,
  is_active       boolean     not null default true,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------------
-- 11. 장기 운동·식단 프로그램(루틴)
--     요일별 운동 계획 + 종목 목표 + 장기 식단 규칙을 담는다.
--     증분 적용: supabase/migrations/20261201_program.sql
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
create index if not exists program_user_active_idx on public.program (user_id, is_active, start_date desc);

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
create index if not exists program_workout_program_idx on public.program_workout (user_id, program_id, weekday);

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
create index if not exists program_exercise_program_idx on public.program_exercise (user_id, program_id, weekday, exercise_order);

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
create index if not exists program_meal_rule_program_idx on public.program_meal_rule (user_id, program_id, meal_type);

-- ---------------------------------------------------------------------
-- 12. 기존 기록의 updated_at 자동 갱신
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists health_profile_touch on public.health_profile;
create trigger health_profile_touch
  before update on public.health_profile
  for each row execute function public.touch_updated_at();

drop trigger if exists nutrition_target_touch on public.nutrition_target;
create trigger nutrition_target_touch
  before update on public.nutrition_target
  for each row execute function public.touch_updated_at();

-- =====================================================================
--  RLS — 로그인한 본인(auth.uid())의 행만 조회·입력·수정·삭제
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'meal_log', 'weight_log', 'workout_session', 'workout_set', 'condition_log',
    'intake_plan', 'health_profile', 'nutrition_target', 'supplement',
    'supplement_log', 'water_log', 'health_policy',
    'program', 'program_workout', 'program_exercise', 'program_meal_rule'
  ]
  loop
    -- FORCE 는 쓰지 않는다. SQL Editor(postgres)에서 seed 를 넣을 수 있어야 한다.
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

-- 익명(anon) 역할은 어떤 테이블도 읽을 수 없다.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on
  public.meal_log, public.weight_log, public.workout_session, public.workout_set,
  public.condition_log, public.intake_plan, public.health_profile, public.nutrition_target,
  public.supplement, public.supplement_log, public.water_log, public.health_policy,
  public.program, public.program_workout, public.program_exercise, public.program_meal_rule
to authenticated;
