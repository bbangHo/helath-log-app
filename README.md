# Health Log — 식단 · 운동 · 체중 · 컨디션 기록 웹앱

구글 시트 **「Health Log DB」** 의 스키마와 초기 데이터를 그대로 옮겨 만든 **Next.js + Supabase** 웹앱입니다.
영호 님과 친구 1명, **두 명의 계정**이 각자 로그인해 **서로의 기록이 보이지 않는** 구조입니다.

- **프레임워크**: Next.js 15 (App Router, TypeScript, Server Actions) + Tailwind CSS
- **백엔드**: Supabase (PostgreSQL + Auth + Row Level Security)
- **배포**: 현재 **Netlify** (`https://health-log-app.netlify.app`) · **Vercel 이관 준비 완료** → [docs/vercel-migration.md](docs/vercel-migration.md)

---

## 1. 화면

| 경로 | 내용 |
| --- | --- |
| `/` | **종합 대시보드** — 오늘의 칼로리·탄단지·수분 목표 대비 현황, 진행 중 프로그램의 오늘 운동, 체중 추이(실측만), 영양제 복용 체크, 최근 운동, 오늘 컨디션 |
| `/meals` | **식단 & 섭취 계획** — 날짜별 식단 기록 추가/조회/삭제, `섭취 계획` 탭 분리(예정/완료/취소) |
| `/workouts` | **운동 기록** — 세션 목록·추가·삭제, 세션 상세에서 종목/세트/무게/횟수 입력 |
| `/workouts/[sessionId]` | 세션 상세 — 1:N 운동 상세(세트) 관리, 총 볼륨 계산 |
| `/programs` | **운동·식단 프로그램(루틴)** — 템플릿/직접 만들기, 주간 요일별 운동과 종목·목표 세트, 장기 식단 규칙, 오늘 운동·식단을 기록/섭취 계획으로 불러오기, 진행률 |
| `/stats` | **통계·리포트** — 기간(7/30/90/전체)별 체중 추이(실측·추정·7일 이동평균·목표선), 식단↔체중 상관관계, 탄·단·지 추이, 주간 운동 횟수·볼륨, 컨디션 평균, 주간 리포트 표 |
| `/body` | **체중 & 컨디션** — 실측/추정·측정 조건 구분 체중 기록, 수면·에너지·피로·통증·소화 컨디션 |
| `/settings` | **영양제 & 목표 설정** — 프로필·일일 영양 목표 수정, 영양제 활성/추가/삭제, 관리 정책 확인, 계정 |
| `/onboarding` | **첫 로그인 프로필 입력** — 친구 계정이 처음 로그인하면 자동으로 이 화면으로 이동 |
| `/login` | 이메일/비밀번호 로그인 · 회원가입 · **게스트로 계속 사용**(로그인 없이 바로 사용) |

### 비회원(게스트) 모드

로그인하지 않아도 **첫 화면(`/`)부터 모든 탭을 그대로 사용**할 수 있습니다.

- 게스트의 기록(프로필·영양 목표·식단·체중·운동·프로그램·영양제·수분·컨디션)은 Supabase 대신
  브라우저 `localStorage`(`health_log_guest_v1`)에 저장됩니다. 상단 띠에 "게스트 모드 · 브라우저 임시 저장 중"이 표시되고,
  같은 브라우저에서 새로고침해도 기록이 유지됩니다.
- **로그인·회원가입하면 게스트 기록이 자동으로 계정 DB로 옮겨집니다**(마이그레이션).
  - 기록 ID는 `{접두어}-YYYYMMDD-NNN` 규칙으로 **다시 채번**하므로, 같은 날짜에 이미 기록이 있어도 충돌하지 않습니다.
  - 이미 계정에 있는 프로필·영양 목표 값은 **덮어쓰지 않고**, 비어 있는 키만 채웁니다.
  - 운동 세션↔세트, 영양제↔복용 기록, 프로그램↔요일/종목/식단 규칙의 연결도 새 ID로 함께 옮깁니다.
  - 이관이 끝나면 브라우저 임시 저장을 비우고(중복 이관 방지) "게스트 기록 N건을 계정으로 옮겼습니다" 안내를 띄웁니다.
    이관에 실패하면 브라우저 기록은 그대로 두고 오류만 알립니다.
- 게스트 기록은 브라우저 데이터를 지우면 사라집니다. `/settings` 하단과 상단 띠에서 로그인·회원가입으로 안내합니다.

### 체중 측정 기준 안내

체중은 같은 조건에서 재야 날짜별 추이를 비교할 수 있습니다. `/body`(체중 & 컨디션) 상단과 체중 기록 폼,
대시보드의 체중 카드, 온보딩·설정의 현재 체중 입력란에 아래 기준을 함께 표시합니다.

> 가장 정확한 측정 시점: 매일 아침 기상 직후, 화장실에 다녀온 뒤 공복 상태에서 가벼운 옷차림으로 재세요.
> 같은 조건에서 재야 날짜별 체중 추이를 정확하게 비교할 수 있어요.

### 기록 규칙 (원본 시트의 「운동 및 식단 관리 정책」 반영)

- **총 칼로리를 바꾸면 탄수화물·단백질·지방 목표가 현재 비율(탄4·단4·지9 kcal/g 기준) 그대로 비례해서 함께 바뀝니다.** 반올림 오차는 탄수화물에서 보정해 합계가 목표 칼로리와 맞도록 하고, 탄·단·지 칸을 직접 고치면 그 값이 새 비율이 됩니다. 온보딩과 설정 화면의 "칼로리를 바꾸면 탄·단·지도 지금 비율대로 함께 조절" 체크를 끄면 각 칸을 따로 입력할 수 있습니다.
- 저장 버튼은 서버 응답을 기다리는 동안 "저장 중…"으로 바뀌며 중복 제출을 막습니다(Netlify 함수 콜드 스타트 때는 몇 초 걸릴 수 있습니다).
- 식단을 기록하지 않은 날의 영양소는 **0이 아니라 "미기록"** 으로 표시하고, 평균 계산에서 제외합니다.
- **섭취 계획은 실제 섭취 통계에 포함하지 않습니다.**
- 체중은 **실측/추정**과 **측정 조건(공복·식후·운동후·취침전·기타)** 을 구분해 저장하고, 대시보드의 "최근 체중"은 **실측만** 사용합니다.
- 모든 날짜·시각은 **KST(Asia/Seoul)** 기준이며, 기록 ID는 `{접두어}-YYYYMMDD-NNN` 규칙으로 채번합니다.
- **프로그램에서 "오늘 식단 불러오기"로 넣은 줄은 `섭취 계획(예정)`** 이므로 실제 섭취 통계에는 들어가지 않습니다. 먹은 뒤 식단 기록에 남겨야 통계에 반영됩니다.
- **운동 프로그램 진행률**은 시작일부터 오늘까지 계획된 요일 횟수 대비 실제 운동 세션이 있는 날로 계산합니다(자동, 별도 체크 없음).
- **식단↔체중 상관관계**는 연속된 실측 체중 두 점 사이(1~14일)의 기록일 평균 섭취 칼로리와 체중 변화를 짝지어 피어슨 상관계수로 계산하며, 짝이 4구간 이상일 때만 표시합니다.

---

## 2. 처음 설정하기

### 2-1. Supabase 프로젝트 만들기

1. <https://supabase.com> 에서 **New project** 를 만듭니다. (Region: `Northeast Asia (Seoul)` 권장)
2. **Project Settings → API** 에서
   - `Project URL`
   - `anon public` key
   를 복사합니다.

### 2-2. 스키마와 시드 실행

**SQL Editor → New query** 에서 아래 순서로 실행합니다.

1. `supabase/schema.sql` — 16개 테이블 + ENUM + 인덱스 + **RLS 정책** 생성
2. 앱에서 **영호 님 계정으로 먼저 회원가입** (또는 Dashboard → Authentication → Users → Add user)
3. `supabase/seed.sql` — 파일 첫 부분의 `v_email` 을 영호 님 로그인 이메일로 바꾼 뒤 실행
   - 프로필(177cm / 95.6kg / 목표 75.6kg), 영양 목표(2,100kcal / 탄225·단155·지60 / 수분2,500ml),
     영양제(`판티오 60+ 에너지 올인원`), 2026-11-30 체중 95.6kg, 관리 정책 7개가 들어갑니다.
   - 여러 번 실행해도 안전합니다(upsert).

> **이미 운영 중인 DB 에 프로그램 테이블만 추가할 때**는 `supabase/migrations/20261201_program.sql`
> 만 실행하면 됩니다(새 테이블 4개 + RLS). `schema.sql` 은 처음 세팅용 전체본이며, 이 파일에도
> 프로그램 테이블이 포함되어 있습니다.
> 마이그레이션이 적용되지 않은 DB 에서도 앱은 죽지 않고, `/programs` 에 준비 안내가 표시됩니다.

### 2-3. 이메일 인증 설정 (2명 전용 앱 권장 설정)

**Authentication → Providers → Email**

- `Enable email provider` : 켜기
- `Confirm email` : **끄기** (두 사람만 쓰는 앱이므로 가입 즉시 로그인)
- `Allow new users to sign up` : 켜기 (친구가 직접 가입)

`Confirm email` 을 켜 두면 인증 링크를 눌러야 로그인되며, 그때 리다이렉트 URL이 필요합니다.
**Authentication → URL Configuration** 에 다음을 추가하세요.

- `Site URL`: 로컬은 `http://localhost:3000`, 배포 후에는 `https://<프로젝트>.vercel.app`
- `Redirect URLs`: 위 주소 + `/auth/callback` (예: `http://localhost:3000/auth/callback`)

### 2-4. 로컬 실행

```bash
cp .env.example .env.local        # 값을 채웁니다
npm install
npm run dev                       # http://localhost:3000
```

`.env.local`

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
# NEXT_PUBLIC_ALLOW_SIGNUP=false   # 초대 전용으로 쓰고 싶을 때 회원가입 UI 숨김
```

### 2-5. 배포

현재 운영 주소는 **Netlify** `https://health-log-app.netlify.app` 입니다(GitHub `main` 푸시 시 자동 배포).

**Vercel로 옮길 때**는 저장소를 Vercel에서 Import 하고 환경변수 2개만 넣으면 됩니다.
자세한 절차·체크리스트·5분 이관 순서는 **[docs/vercel-migration.md](docs/vercel-migration.md)** 에 있습니다.

---

## 3. 멀티 유저 구조 (영호 님 + 친구 1명)

### 3-1. 계정

- 두 사람이 각각 이메일/비밀번호로 **회원가입**하면 Supabase Auth 사용자가 2개 생깁니다.
- 친구는 처음 로그인하면 `/onboarding` 으로 이동해 **키·현재 체중·목표 체중·활동 수준**을 입력하고,
  그 값에서 계산된 **일일 영양 목표 추천값**(Mifflin-St Jeor 기반)을 그대로 쓰거나 고칠 수 있습니다.

### 3-2. 데이터 분리

- 모든 사용자 데이터 테이블에 `user_id uuid not null references auth.users(id) on delete cascade` 가 있습니다.
- 12개 테이블 전부 **RLS 활성화** + `auth.uid() = user_id` 조건의 SELECT/INSERT/UPDATE/DELETE 정책이 걸려 있습니다.
  - 앱은 `anon` 키로 동작하지만, 로그인한 본인 행 외에는 **읽지도 쓰지도 못합니다.**
  - `anon` 역할은 테이블 권한 자체가 회수되어 비로그인 상태에서는 아무 데이터도 조회되지 않습니다.
- `workout_set` 은 `(user_id, session_id)` 복합 외래키로 세션에 연결되어, 다른 사람 세션에 세트를 붙일 수 없습니다.

### 3-3. 테이블

| 원본 시트 | 테이블 | 비고 |
| --- | --- | --- |
| 식단 기록 | `meal_log` | PK `(user_id, id)` |
| 체중 기록 | `weight_log` | 실측/추정 + 측정 조건 필수 |
| 운동 기록 | `workout_session` | PK `(user_id, session_id)` |
| 운동 상세 | `workout_set` | 1:N, `on delete cascade` |
| 컨디션 기록 | `condition_log` | |
| 섭취 계획 | `intake_plan` | 통계 집계 제외 |
| 건강 프로필 | `health_profile` | key-value |
| 영양 목표 설정 | `nutrition_target` | key-value, 목표/최소/최대 |
| 영양제 관리 | `supplement` | |
| 운동 및 식단 관리 정책 | `health_policy` | |
| *(앱 확장)* | `supplement_log` | 대시보드 영양제 체크, 하루 1회 unique |
| *(앱 확장)* | `water_log` | 대시보드 수분 섭취 |
| *(앱 확장)* | `program` | 장기 운동·식단 프로그램(루틴) 본체 — 기간·목표·활성 여부 |
| *(앱 확장)* | `program_workout` | 요일별 운동 계획 (주 3~5일 분할), 요일당 1건 |
| *(앱 확장)* | `program_exercise` | 요일별 종목·목표 세트/횟수/중량 |
| *(앱 확장)* | `program_meal_rule` | 장기 식단 규칙 (끼니별 기준) |

> 원본 시트의 10개 테이블은 그대로 옮겼고, 대시보드의 **영양제 복용 체크**와 **수분 목표 대비 현황**을 위해
> `supplement_log`, `water_log` 두 개를 추가했습니다.

---

## 4. 개발

```bash
npm run dev        # 개발 서버
npm run build      # 프로덕션 빌드 (TypeScript 검사 포함)
npm run typecheck  # tsc --noEmit
```

### 폴더 구조

```
src/
  app/
    (app)/                 # 로그인 사용자 영역 (사이드바·모바일 하단 탭 내비게이션)
      page.tsx             # 대시보드
      meals/page.tsx
      workouts/page.tsx
      workouts/[sessionId]/page.tsx
      programs/page.tsx    # 운동·식단 프로그램(루틴)
      stats/page.tsx       # 통계·리포트
      body/page.tsx
      settings/page.tsx
    actions/               # Server Actions (auth, logs, body, workouts, settings, programs)
    login/page.tsx
    onboarding/page.tsx
    auth/callback/route.ts # 이메일 인증 콜백
  components/              # UI, 내비게이션, 차트
  lib/                     # supabase 클라이언트, 세션, 집계, 통계, 프로그램, 타입, 유틸
  middleware.ts            # 세션 갱신 + 로그인/온보딩 가드
supabase/
  schema.sql
  seed.sql
  migrations/20261201_program.sql   # 프로그램(루틴) 테이블 증분 마이그레이션
docs/
  vercel-migration.md      # Vercel 이관 체크리스트
  frontend-refactoring-checklist.md   # 프론트엔드 점검 리스트별 반영 내역(2026-12-02)
```

### 보안 참고

- `service_role` 키는 앱에서 사용하지 않습니다. 모든 쿼리는 사용자 세션(anon 키 + JWT)으로 실행되고 RLS가 강제됩니다.
- `.env.local`, `.env*.local` 은 `.gitignore` 에 포함되어 있습니다.

---

## 5. 다음 단계

- [ ] Supabase 프로젝트 생성 → `schema.sql`, `seed.sql` 실행
- [x] **운동·식단 프로그램(루틴) 관리 + 통계 대시보드** 추가 (2026-12-01)
- [x] **Vercel 이관 준비** — Netlify 전용 기능 미사용 확인, 이관 문서 작성 ([docs/vercel-migration.md](docs/vercel-migration.md))
- [x] **프론트엔드 리팩토링 점검 반영** — `cn()`·에러바운더리·zod 검증·접근성·폰트·SEO ([docs/frontend-refactoring-checklist.md](docs/frontend-refactoring-checklist.md)) (2026-12-02)
- [ ] 영호 님 계정 가입 후 시드 실행 (이메일 값 수정)
- [ ] 친구 계정 가입 → 온보딩에서 프로필·목표 입력
- [ ] Vercel 배포 및 Supabase Redirect URL 설정
- [ ] (선택) 구글 시트의 기존 기록을 마이그레이션하려면 `meal_log` 등에 `user_id` 를 포함해 import
