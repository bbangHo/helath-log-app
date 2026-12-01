import type { BodyPart, MealType, ProgramKind, WorkoutCategory } from "@/lib/types";

export type TemplateExercise = {
  name: string;
  bodyPart?: BodyPart;
  sets?: number;
  reps?: number;
  weightKg?: number;
  durationMin?: number;
  memo?: string;
};

export type TemplateDay = {
  weekday: number; // 1=월 … 7=일
  title: string;
  category: WorkoutCategory;
  durationMin?: number;
  note?: string;
  exercises: TemplateExercise[];
};

export type TemplateMeal = {
  mealType: MealType;
  foodName: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  memo?: string;
};

export type ProgramTemplate = {
  key: string;
  name: string;
  short: string;
  kind: ProgramKind;
  goalType: string;
  weeks: number;
  where: "헬스장" | "홈";
  frequency: string;
  description: string;
  days: TemplateDay[];
  meals: TemplateMeal[];
};

/**
 * 고단백 균형식 기준 (하루 2,000kcal / 단백질 120g 전후).
 * 사용자의 영양 목표가 다르면 프로그램 화면에서 각 줄을 고칠 수 있다.
 */
const HIGH_PROTEIN_MEALS: TemplateMeal[] = [
  {
    mealType: "아침",
    foodName: "단백질 아침 — 계란 2개 + 그릭요거트 또는 오트밀",
    calories: 450,
    carbs: 45,
    protein: 30,
    fat: 16.7,
    memo: "일어난 뒤 1시간 안에. 탄수화물은 오트밀·통밀빵처럼 거친 것부터.",
  },
  {
    mealType: "점심",
    foodName: "일반식 1인분 — 밥 2/3공기 + 단백질 반찬 + 채소",
    calories: 700,
    carbs: 85,
    protein: 40,
    fat: 22,
    memo: "국물은 건더기 위주로, 튀김·소스는 절반만.",
  },
  {
    mealType: "저녁",
    foodName: "단백질 + 채소 위주 — 닭가슴살/생선/두부 + 채소 2접시",
    calories: 600,
    carbs: 60,
    protein: 45,
    fat: 20,
    memo: "취침 3시간 전까지. 밥은 반 공기 이하로.",
  },
  {
    mealType: "간식",
    foodName: "단백질 간식 — 프로틴 음료·두유·삶은 달걀·견과 한 줌",
    calories: 250,
    carbs: 20,
    protein: 20,
    fat: 10,
    memo: "오후 3~4시 공복이 심할 때. 과자·음료수는 이 칸으로 대체.",
  },
];

function cardio(min: number, name = "유산소 (빠르게 걷기 또는 사이클)"): TemplateExercise {
  return { name, bodyPart: "유산소", durationMin: min, memo: "숨이 차지만 대화는 되는 강도" };
}

export const PROGRAM_TEMPLATES: ProgramTemplate[] = [
  {
    key: "gym3-full",
    name: "헬스장 주3일 전신 감량",
    short: "주3일 · 전신",
    kind: "통합",
    goalType: "체중 감량",
    weeks: 8,
    where: "헬스장",
    frequency: "주 3일 (월·수·금)",
    description:
      "처음 8주 동안 전신을 주 3회 돌리는 기본 프로그램입니다. 큰 근육을 골고루 써서 칼로리 소모가 크고, 세트 사이 휴식은 60~90초로 짧게 가져갑니다. 무게는 12회를 겨우 마칠 정도로 잡고, 2주마다 조금씩 올립니다.",
    days: [
      {
        weekday: 1,
        title: "전신 A — 하체·가슴·등",
        category: "혼합",
        durationMin: 60,
        note: "웨이트 40분 + 유산소 20분",
        exercises: [
          { name: "스쿼트", bodyPart: "하체", sets: 3, reps: 10 },
          { name: "벤치프레스", bodyPart: "가슴", sets: 3, reps: 10 },
          { name: "랫풀다운", bodyPart: "등", sets: 3, reps: 10 },
          { name: "플랭크", bodyPart: "코어", sets: 3, durationMin: 1, memo: "30초 유지" },
          cardio(20),
        ],
      },
      {
        weekday: 3,
        title: "전신 B — 하체 뒤·어깨·등",
        category: "혼합",
        durationMin: 60,
        note: "웨이트 40분 + 유산소 20분",
        exercises: [
          { name: "루마니안 데드리프트", bodyPart: "하체", sets: 3, reps: 10 },
          { name: "오버헤드프레스", bodyPart: "어깨", sets: 3, reps: 10 },
          { name: "시티드로우", bodyPart: "등", sets: 3, reps: 12 },
          { name: "레그컬", bodyPart: "하체", sets: 3, reps: 12 },
          cardio(20),
        ],
      },
      {
        weekday: 5,
        title: "전신 C — 하체·가슴·팔",
        category: "혼합",
        durationMin: 65,
        note: "웨이트 40분 + 유산소 25분",
        exercises: [
          { name: "레그프레스", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "인클라인 덤벨 프레스", bodyPart: "가슴", sets: 3, reps: 10 },
          { name: "어시스트 풀업", bodyPart: "등", sets: 3, reps: 8 },
          { name: "사이드 레터럴 레이즈", bodyPart: "어깨", sets: 3, reps: 12 },
          cardio(25),
        ],
      },
    ],
    meals: HIGH_PROTEIN_MEALS,
  },
  {
    key: "gym4-upperlower",
    name: "헬스장 주4일 상·하체 분할",
    short: "주4일 · 상하체",
    kind: "통합",
    goalType: "체중 감량",
    weeks: 8,
    where: "헬스장",
    frequency: "주 4일 (월·화·목·금)",
    description:
      "상체와 하체를 번갈아 이틀씩 하는 분할입니다. 웨이트 볼륨이 커서 근육을 지키면서 감량하기 좋고, 주 4회라 운동 습관이 잡히기 쉽습니다. 하체 날 다음 날은 걷기 위주로 가볍게 회복하세요.",
    days: [
      {
        weekday: 1,
        title: "상체 A — 가슴·등",
        category: "웨이트",
        durationMin: 55,
        exercises: [
          { name: "벤치프레스", bodyPart: "가슴", sets: 4, reps: 8 },
          { name: "시티드로우", bodyPart: "등", sets: 4, reps: 10 },
          { name: "인클라인 덤벨 프레스", bodyPart: "가슴", sets: 3, reps: 10 },
          { name: "랫풀다운", bodyPart: "등", sets: 3, reps: 10 },
          { name: "트라이셉스 푸시다운", bodyPart: "팔", sets: 3, reps: 12 },
        ],
      },
      {
        weekday: 2,
        title: "하체 A — 스쿼트 중심",
        category: "웨이트",
        durationMin: 55,
        exercises: [
          { name: "스쿼트", bodyPart: "하체", sets: 4, reps: 8 },
          { name: "레그프레스", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "레그컬", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "카프 레이즈", bodyPart: "하체", sets: 3, reps: 15 },
          { name: "플랭크", bodyPart: "코어", sets: 3, durationMin: 1 },
        ],
      },
      {
        weekday: 4,
        title: "상체 B — 어깨·팔",
        category: "웨이트",
        durationMin: 50,
        exercises: [
          { name: "오버헤드프레스", bodyPart: "어깨", sets: 4, reps: 8 },
          { name: "어시스트 풀업", bodyPart: "등", sets: 3, reps: 8 },
          { name: "사이드 레터럴 레이즈", bodyPart: "어깨", sets: 3, reps: 12 },
          { name: "덤벨 로우", bodyPart: "등", sets: 3, reps: 10 },
          { name: "바이셉스 컬", bodyPart: "팔", sets: 3, reps: 12 },
        ],
      },
      {
        weekday: 5,
        title: "하체 B — 데드리프트 중심",
        category: "혼합",
        durationMin: 60,
        exercises: [
          { name: "루마니안 데드리프트", bodyPart: "하체", sets: 4, reps: 8 },
          { name: "런지", bodyPart: "하체", sets: 3, reps: 10 },
          { name: "레그 익스텐션", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "AB 휠", bodyPart: "코어", sets: 3, reps: 10 },
          cardio(20),
        ],
      },
    ],
    meals: HIGH_PROTEIN_MEALS,
  },
  {
    key: "gym5-split",
    name: "헬스장 주5일 부위 분할",
    short: "주5일 · 부위",
    kind: "통합",
    goalType: "체중 감량",
    weeks: 8,
    where: "헬스장",
    frequency: "주 5일 (월~금)",
    description:
      "부위별로 하루씩 집중하는 분할입니다. 운동량이 많아 체력이 어느 정도 있는 분께 맞고, 주말은 걷기·스트레칭으로 회복합니다. 잠을 7시간 이상 못 잔 날은 세트를 하나씩 줄이세요.",
    days: [
      {
        weekday: 1,
        title: "가슴",
        category: "웨이트",
        durationMin: 55,
        exercises: [
          { name: "벤치프레스", bodyPart: "가슴", sets: 4, reps: 8 },
          { name: "인클라인 덤벨 프레스", bodyPart: "가슴", sets: 4, reps: 10 },
          { name: "케이블 플라이", bodyPart: "가슴", sets: 3, reps: 12 },
          { name: "딥스", bodyPart: "가슴", sets: 3, reps: 10 },
          cardio(15),
        ],
      },
      {
        weekday: 2,
        title: "등",
        category: "웨이트",
        durationMin: 55,
        exercises: [
          { name: "랫풀다운", bodyPart: "등", sets: 4, reps: 10 },
          { name: "바벨 로우", bodyPart: "등", sets: 4, reps: 8 },
          { name: "시티드로우", bodyPart: "등", sets: 3, reps: 12 },
          { name: "페이스 풀", bodyPart: "등", sets: 3, reps: 15 },
          cardio(15),
        ],
      },
      {
        weekday: 3,
        title: "하체",
        category: "웨이트",
        durationMin: 60,
        exercises: [
          { name: "스쿼트", bodyPart: "하체", sets: 4, reps: 8 },
          { name: "레그프레스", bodyPart: "하체", sets: 4, reps: 12 },
          { name: "레그컬", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "카프 레이즈", bodyPart: "하체", sets: 4, reps: 15 },
          { name: "플랭크", bodyPart: "코어", sets: 3, durationMin: 1 },
        ],
      },
      {
        weekday: 4,
        title: "어깨·팔",
        category: "웨이트",
        durationMin: 50,
        exercises: [
          { name: "오버헤드프레스", bodyPart: "어깨", sets: 4, reps: 8 },
          { name: "사이드 레터럴 레이즈", bodyPart: "어깨", sets: 4, reps: 15 },
          { name: "바이셉스 컬", bodyPart: "팔", sets: 3, reps: 12 },
          { name: "트라이셉스 푸시다운", bodyPart: "팔", sets: 3, reps: 12 },
          cardio(15),
        ],
      },
      {
        weekday: 5,
        title: "전신 서킷 + 유산소",
        category: "혼합",
        durationMin: 45,
        exercises: [
          { name: "케틀벨 스윙", bodyPart: "코어", sets: 3, reps: 15 },
          { name: "버피", bodyPart: "코어", sets: 3, reps: 10 },
          { name: "덤벨 스러스터", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "마운틴 클라이머", bodyPart: "코어", sets: 3, durationMin: 1 },
          cardio(20, "유산소 (러닝머신 또는 사이클)"),
        ],
      },
    ],
    meals: HIGH_PROTEIN_MEALS,
  },
  {
    key: "home3",
    name: "홈트 주3일 전신 감량",
    short: "주3일 · 홈트",
    kind: "통합",
    goalType: "체중 감량",
    weeks: 8,
    where: "홈",
    frequency: "주 3일 (월·수·금)",
    description:
      "기구 없이 맨몸과 덤벨(또는 생수통)만으로 하는 전신 프로그램입니다. 관절 부담이 적어 체중이 많이 나가는 분도 시작하기 좋고, 각 동작 3세트씩 30분이면 끝납니다. 힘들면 무릎을 대고 해도 됩니다.",
    days: [
      {
        weekday: 1,
        title: "전신 A — 하체·밀기",
        category: "혼합",
        durationMin: 45,
        exercises: [
          { name: "맨몸 스쿼트", bodyPart: "하체", sets: 3, reps: 15 },
          { name: "푸시업 (무릎 대도 가능)", bodyPart: "가슴", sets: 3, reps: 10 },
          { name: "런지", bodyPart: "하체", sets: 3, reps: 10 },
          { name: "플랭크", bodyPart: "코어", sets: 3, durationMin: 1, memo: "30초 유지" },
          cardio(20, "빠르게 걷기"),
        ],
      },
      {
        weekday: 3,
        title: "전신 B — 등·코어",
        category: "혼합",
        durationMin: 45,
        exercises: [
          { name: "덤벨 로우 (생수통 가능)", bodyPart: "등", sets: 3, reps: 12 },
          { name: "힙 브리지", bodyPart: "하체", sets: 3, reps: 15 },
          { name: "버드독", bodyPart: "코어", sets: 3, reps: 10 },
          { name: "마운틴 클라이머", bodyPart: "코어", sets: 3, durationMin: 1 },
          cardio(20, "빠르게 걷기"),
        ],
      },
      {
        weekday: 5,
        title: "전신 C — 서킷",
        category: "혼합",
        durationMin: 45,
        exercises: [
          { name: "스쿼트 + 숄더프레스", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "푸시업", bodyPart: "가슴", sets: 3, reps: 10 },
          { name: "스텝업 (계단 이용)", bodyPart: "하체", sets: 3, reps: 12 },
          { name: "사이드 플랭크", bodyPart: "코어", sets: 2, durationMin: 1 },
          cardio(25, "빠르게 걷기"),
        ],
      },
    ],
    meals: HIGH_PROTEIN_MEALS,
  },
  {
    key: "walk5",
    name: "주5일 걷기 + 코어 (부담 없는 시작)",
    short: "주5일 · 걷기",
    kind: "통합",
    goalType: "체중 감량",
    weeks: 6,
    where: "홈",
    frequency: "주 5일 (월~금)",
    description:
      "운동을 처음 시작하거나 무릎·허리가 부담스러울 때 쓰는 6주 프로그램입니다. 하루 40분 빠르게 걷기와 10분 코어로 구성되어 관절 부담이 적고, 식단만 잘 지켜도 체중이 꾸준히 빠집니다.",
    days: [
      {
        weekday: 1,
        title: "걷기 40분 + 코어 10분",
        category: "유산소",
        durationMin: 50,
        exercises: [
          cardio(40),
          { name: "데드버그", bodyPart: "코어", sets: 3, reps: 10 },
          { name: "플랭크", bodyPart: "코어", sets: 3, durationMin: 1 },
        ],
      },
      {
        weekday: 2,
        title: "걷기 40분 + 코어 10분",
        category: "유산소",
        durationMin: 50,
        exercises: [
          cardio(40),
          { name: "힙 브리지", bodyPart: "하체", sets: 3, reps: 15 },
          { name: "버드독", bodyPart: "코어", sets: 3, reps: 10 },
        ],
      },
      {
        weekday: 3,
        title: "걷기 40분 + 코어 10분",
        category: "유산소",
        durationMin: 50,
        exercises: [
          cardio(40),
          { name: "사이드 플랭크", bodyPart: "코어", sets: 2, durationMin: 1 },
          { name: "마운틴 클라이머", bodyPart: "코어", sets: 3, durationMin: 1 },
        ],
      },
      {
        weekday: 4,
        title: "걷기 40분 + 코어 10분",
        category: "유산소",
        durationMin: 50,
        exercises: [
          cardio(40),
          { name: "데드버그", bodyPart: "코어", sets: 3, reps: 10 },
          { name: "힙 브리지", bodyPart: "하체", sets: 3, reps: 15 },
        ],
      },
      {
        weekday: 5,
        title: "걷기 50분 (조금 더 빠르게)",
        category: "유산소",
        durationMin: 50,
        exercises: [cardio(50), { name: "전신 스트레칭", sets: 1, durationMin: 10 }],
      },
    ],
    meals: HIGH_PROTEIN_MEALS,
  },
];

export function findTemplate(key: string | null | undefined): ProgramTemplate | null {
  if (!key) return null;
  return PROGRAM_TEMPLATES.find((t) => t.key === key) ?? null;
}
