-- =====================================================================
--  Health Log DB — 초기 데이터 시드 (영호 님 계정)
--
--  실행 순서
--   1) 앱에서 이메일/비밀번호로 회원가입해 계정을 만든다.
--      (또는 Supabase Dashboard → Authentication → Users → Add user)
--   2) 아래 v_email 값을 그 계정의 이메일로 바꾼다 (기본값: sonsins000203@gmail.com).
--   3) SQL Editor 에서 schema.sql → 이 파일 순서로 실행한다.
--
--  계정이 아직 없으면 아무 것도 넣지 않고 안내만 남긴다.
--  여러 번 실행해도 안전하도록 upsert 로 작성했다.
-- =====================================================================
do $$
declare
  v_email  text := 'sonsins000203@gmail.com';  -- ← 영호 님 로그인 이메일
  v_uid    uuid;
  v_today  date := (now() at time zone 'Asia/Seoul')::date;
begin
  select id into v_uid from auth.users where lower(email) = lower(v_email) limit 1;

  if v_uid is null then
    raise notice '계정(%)이 없습니다. 앱에서 먼저 회원가입한 뒤 이 시드를 다시 실행하세요.', v_email;
    return;
  end if;

  -- -------------------------------------------------------------------
  -- 건강 프로필
  -- -------------------------------------------------------------------
  insert into public.health_profile (user_id, key, value, unit, updated_at, note) values
    (v_uid, 'gender',            '남성',            '-',            '2026-11-30', '프로필 기준 성별'),
    (v_uid, 'birth_date',        '2000-02-03',      '-',            '2026-11-30', '생년월일 (YYYY-MM-DD)'),
    (v_uid, 'timezone',          'Asia/Seoul (KST)','-',            '2026-11-30', '모든 기록의 기준 시간대'),
    (v_uid, 'height_cm',         '177',             'cm',           '2026-11-30', '키'),
    (v_uid, 'current_weight_kg', '95.6',            'kg',           '2026-11-30', '현재 체중 — 2026-11-30 실측(측정 조건 미확인)'),
    (v_uid, 'target_weight_kg',  '75.6',            'kg',           '2026-11-30', '시작 95.6kg 기준 -20kg 감량 목표'),
    (v_uid, 'goal_type',         '체중 감량',        '-',            '2026-11-30', '목표 유형: 감량'),
    (v_uid, 'activity_level',    '',                '-',            null,         '활동 수준(거의 없음/가벼움/보통/높음/매우 높음) — 입력 대기')
  on conflict (user_id, key) do update
    set value = excluded.value,
        unit = excluded.unit,
        updated_at = excluded.updated_at,
        note = excluded.note;

  -- -------------------------------------------------------------------
  -- 영양 목표
  -- -------------------------------------------------------------------
  insert into public.nutrition_target (user_id, key, target_value, unit, min_value, max_value, updated_at, note) values
    (v_uid, 'calories_kcal', 2100, 'kcal', 1950, 2250, '2026-11-30', '177cm/95.6kg/2000년생 남성 BMR ~1937kcal 기반 감량 목표'),
    (v_uid, 'carbs_g',        225, 'g',     200,  250, '2026-11-30', '총열량 약 43%'),
    (v_uid, 'protein_g',      155, 'g',     140,  175, '2026-11-30', '근손실 방지 고단백'),
    (v_uid, 'fat_g',           60, 'g',      50,   70, '2026-11-30', '총열량 약 26%'),
    (v_uid, 'water_ml',      2500, 'ml',   2000, 3500, '2026-11-30', '감량기 권장 수분')
  on conflict (user_id, key) do update
    set target_value = excluded.target_value,
        unit = excluded.unit,
        min_value = excluded.min_value,
        max_value = excluded.max_value,
        updated_at = excluded.updated_at,
        note = excluded.note;

  -- -------------------------------------------------------------------
  -- 영양제
  -- -------------------------------------------------------------------
  insert into public.supplement (id, user_id, name, dosage, timing, frequency, is_active, purpose, memo) values
    ('SUP-001', v_uid, '판티오 60+ 에너지 올인원', '1일 1팩', '아침식후', '매일', true, '종합 에너지·활력 관리', '다이소 구매 멀티팩')
  on conflict (user_id, id) do update
    set name = excluded.name,
        dosage = excluded.dosage,
        timing = excluded.timing,
        frequency = excluded.frequency,
        is_active = excluded.is_active,
        purpose = excluded.purpose,
        memo = excluded.memo;

  -- -------------------------------------------------------------------
  -- 체중 기록 (2026-11-30 16:20 실측 95.6kg)
  -- -------------------------------------------------------------------
  insert into public.weight_log (id, user_id, date, time, weight_kg, is_measured, condition, memo, created_at) values
    ('WT-20261130-001', v_uid, '2026-11-30', '16:20', 95.6, true, '기타', '최초 기록 (측정 조건 미확인)', '2026-11-30 16:20:00+09')
  on conflict (user_id, id) do nothing;

  -- -------------------------------------------------------------------
  -- 운동 및 식단 관리 정책
  -- -------------------------------------------------------------------
  insert into public.health_policy (id, user_id, category, rule_name, rule_description, is_active) values
    ('POLICY-001', v_uid, '데이터 처리', '미기록 기간 영양소 공란 처리',
     '식단을 기록하지 않은 날짜의 영양소 값은 0으로 채우지 않고 공란으로 유지한다. 평균 계산 시 미기록일은 분모에서 제외한다.', true),
    ('POLICY-002', v_uid, '통계 집계', '섭취 계획 실제 통계 제외',
     '섭취 계획 시트의 데이터는 종합 대시보드·주간 리포트·월간 리포트의 실제 섭취 통계(칼로리·탄수화물·단백질·지방) 집계에서 제외한다.', true),
    ('POLICY-003', v_uid, '데이터 품질', '체중 측정 조건 분리',
     '체중은 실측(is_measured=TRUE)과 추정(FALSE)을 구분해 기록하고, 공복/식후/운동후/취침전/기타 측정 조건(condition)을 필수로 남긴다. 통계의 최근 체중은 실측만 사용한다.', true),
    ('POLICY-004', v_uid, '데이터 구조', '운동 기록-상세 1:N 구조',
     '운동 상세는 session_id로 운동 기록에 연결되는 1:N 구조로 저장한다. 세션 1건에 여러 운동과 세트가 속하며, 앱 DB 마이그레이션 시 그대로 외래키 관계로 옮긴다.', true),
    ('POLICY-005', v_uid, '시간 기준', '모든 날짜·시각 KST 기준 ISO 형식',
     '모든 날짜와 시각은 한국 시간(Asia/Seoul, KST) 기준으로 기록하며, 날짜는 YYYY-MM-DD, 시각은 HH:MM 형식을 따른다.', true),
    ('POLICY-006', v_uid, '데이터 품질', '기록 ID 채번 규칙',
     '원본 기록의 PK는 {접두어}-YYYYMMDD-NNN 형식으로 채번한다(식단 MEAL, 체중 WT, 운동 세션 WO, 운동 상세 WOS, 컨디션 CD, 섭취 계획 PLAN, 영양제 SUP). 같은 날짜 안에서 NNN은 001부터 증가시킨다.', true),
    ('POLICY-007', v_uid, '데이터 구조', 'created_at 기록',
     '모든 원본 기록의 created_at에는 기록을 만든 시각을 KST DATETIME(YYYY-MM-DD HH:MM:SS)으로 저장한다. 앱 이전 후에는 DB 기본값으로 자동 생성한다.', true)
  on conflict (user_id, id) do update
    set category = excluded.category,
        rule_name = excluded.rule_name,
        rule_description = excluded.rule_description,
        is_active = excluded.is_active;

  raise notice '시드 완료: % 계정(%)에 프로필·목표·영양제·체중·정책을 넣었습니다.', v_email, v_uid;
end
$$;
