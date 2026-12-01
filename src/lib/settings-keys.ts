/** 프로필·영양 목표·관리 정책의 키 정의 (서버 액션과 게스트 모드가 함께 쓴다) */

export const PROFILE_KEYS = [
  "gender",
  "birth_date",
  "timezone",
  "height_cm",
  "current_weight_kg",
  "target_weight_kg",
  "goal_type",
  "activity_level",
] as const;

export const TARGET_KEYS = [
  { key: "calories_kcal", unit: "kcal" },
  { key: "carbs_g", unit: "g" },
  { key: "protein_g", unit: "g" },
  { key: "fat_g", unit: "g" },
  { key: "water_ml", unit: "ml" },
] as const;

export const DEFAULT_POLICIES: readonly (readonly [string, string, string, string])[] = [
  ["POLICY-001", "데이터 처리", "미기록 기간 영양소 공란 처리", "식단을 기록하지 않은 날짜의 영양소 값은 0으로 채우지 않고 공란으로 유지한다. 평균 계산 시 미기록일은 분모에서 제외한다."],
  ["POLICY-002", "통계 집계", "섭취 계획 실제 통계 제외", "섭취 계획의 데이터는 종합 대시보드·주간 리포트·월간 리포트의 실제 섭취 통계(칼로리·탄수화물·단백질·지방)에서 제외한다."],
  ["POLICY-003", "데이터 품질", "체중 측정 조건 분리", "체중은 실측(is_measured=TRUE)과 추정(FALSE)을 구분해 기록하고, 공복/식후/운동후/취침전/기타 측정 조건(condition)을 필수로 남긴다. 통계의 '최근 체중'은 실측만 사용한다."],
  ["POLICY-004", "데이터 구조", "운동 기록-상세 1:N 구조", "운동 상세는 session_id로 운동 기록에 연결되는 1:N 구조로 저장한다. 세션 1건에 여러 운동과 세트가 속한다."],
  ["POLICY-005", "시간 기준", "모든 날짜·시각 KST 기준 ISO 형식", "모든 날짜와 시각은 한국 시간(Asia/Seoul, KST) 기준으로 기록하며, 날짜는 YYYY-MM-DD, 시각은 HH:MM 형식을 따른다."],
  ["POLICY-006", "데이터 품질", "기록 ID 채번 규칙", "원본 기록의 PK는 {접두어}-YYYYMMDD-NNN 형식으로 채번한다."],
  ["POLICY-007", "데이터 구조", "created_at 기록", "모든 원본 기록의 created_at에는 기록을 만든 시각을 저장한다. DB 기본값으로 자동 생성한다."],
];
