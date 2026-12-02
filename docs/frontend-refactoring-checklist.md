# 프론트엔드 리팩토링 점검 결과

작성일: 2026-12-02
대상: `health-log-app` (Next.js 15 App Router · React 19 · Supabase · Tailwind CSS 3)
기준 문서: 사용자가 전달한 「프론트엔드 리팩토링 점검 리스트」

표시 규칙

- `[x]` 이번 작업에서 반영함
- `[~]` 이 앱 구조에 맞는 다른 방식으로 해결함(이유를 함께 적음)
- `[ ]` 반영하지 않음(이유를 함께 적음)

검증 결과는 문서 끝의 **검증** 절에 정리했습니다.

---

## 1. 컴포넌트 설계

- [x] **컴포넌트 분리 및 순수성** — 화면 조각(`dashboard-view`, `meals/view`, `body/view`, `workouts/view`, `detail-view`, `stats/view`, `programs/view`, `settings/view`)은
      props만으로 렌더되고 렌더 중 외부 값을 바꾸지 않는다. 렌더 중 `uuid` 생성·`Date.now()` 호출은 없으며,
      id는 모두 DB에서 온 값(`meal.id`, `workout.session_id`, `bucket.start` 등)을 쓴다.
- [x] **순수함수 분리** — 차트 계산(`tickIndices`, `yTicks`, `niceMax`, `linePath`)을 `src/lib/chart.ts`로,
      경로/오류 문구 처리(`safePath`, `withError`)를 `src/lib/paths.ts`로 분리했다. 두 모듈은 React에 의존하지 않는다.
      기존에는 `actions-helpers.ts`(서버)와 `guest/mutations.ts`(클라이언트)에 같은 함수가 중복돼 있었다.
- [~] **프롭스 드릴링** — 현재 깊이는 최대 2단(페이지 → 뷰 → UI)이라 Context로 뺄 만큼 깊지 않다.
      대신 페이지가 데이터와 동작을 한 번에 묶어 넘기고(`data`, `actions`), 뷰는 그대로 아래로 흘려보내지 않는다.
      탭·날짜처럼 화면끼리 공유하는 값은 props가 아니라 URL(`?tab=`, `?date=`, `?range=`)이 들고 있다.
- [x] **비제어 컴포넌트** — 모든 기록 폼은 Server Action + 비제어 입력(`defaultValue`)이다. React Hook Form을 추가하지 않았다
      (폼 하나에 필드가 5~15개이고 제출 후 페이지가 다시 그려지므로 controlled state로 인한 리렌더 이득이 없다).
      값을 입력하는 동안 계산이 필요한 곳(칼로리 ↔ 탄·단·지 연동, 온보딩 목표 제안)만 controlled로 남겼다.
- [x] **리스트 key** — index key를 전부 제거했다.
      - `workouts/detail-view`: `${order}-${name}` → 첫 세트의 고유 `id`
      - `stats/view` 주간 막대: `label + index` → 주 시작일 `bucket.start`
      - 그 외 리스트는 도메인 id(`m.id`, `w.id`, `c.id`, `s.id`, `p.id` …) 또는 고정 상수(`MEAL_TYPES`, `WEEKDAYS`)를 key로 쓴다.
- [x] **Server / Client 경계** — 화면 뷰 8개에서 `"use client"`를 제거했다. 계정 모드에서는 전부 Server Component로 SSR되고,
      브라우저 JS는 실제로 상호작용이 있는 말단(`nav`, `submit-button`, `nutrition-fields`, `migrator`, 게스트 래퍼)에만 남는다.
      뷰는 훅을 쓰지 않아 게스트 모드(클라이언트)에서도 그대로 재사용된다.
- [x] **Error Boundary / Suspense** — `src/app/error.tsx`(루트), `src/app/(app)/error.tsx`(앱 영역, 내비게이션 유지),
      `src/app/global-error.tsx`(레이아웃까지 실패), `src/app/not-found.tsx`(404)를 추가했다.
      로딩은 `src/app/loading.tsx`, `src/app/(app)/loading.tsx` + 공용 `PageSkeleton`으로 처리한다.
      나머지 데이터는 이미 페이지 단위 `await` + `loading.tsx` 스트리밍으로 충분해 개별 `<Suspense>`는 두지 않았다.
- [x] **폴더 구조** — `app/(app)/<화면>/{page,view,guest}.tsx`, `components/`, `lib/` 규칙을 유지하고 새 파일도 같은 규칙을 따랐다
      (`lib/cn.ts`, `lib/paths.ts`, `lib/schemas.ts`, `lib/chart.ts`, `components/page-skeleton.tsx`).

## 2. 상태 관리

- [~] **Zustand persist** — Zustand를 쓰지 않는다. 게스트 기록은 `src/lib/guest/store.ts`의 localStorage 저장소 하나
      (`health_log_guest_v1`, 테이블 16종)로 관리하고, `useSyncExternalStore`로 구독한다.
      - SSR/하이드레이션: `getServerSnapshot`이 `null`을 돌려주고, 브라우저에서 저장소를 읽은 뒤에만 화면을 그린다
        (`GuestLoading` 자리 표시). 서버 HTML과 첫 클라이언트 렌더가 같은 스켈레톤이라 mismatch가 없고,
        `<html>`/`<body>`에는 `suppressHydrationWarning`을 두어 브라우저 확장이 속성을 더해도 경고로 깨지지 않는다.
      - 저장 범위: 16개 테이블 중 실제로 쓰는 테이블만 직렬화한다(빈 배열 포함, 프로필/목표/정책 포함).
      - 다른 탭 동기화: `storage` 이벤트를 **모듈당 1개**만 등록하도록 고쳤다(이전에는 구독자마다 리스너를 붙였다).
- [~] **Context & Reducer** — 전역 Context를 쓰지 않는다. 자주 바뀌는 값(입력 중인 칼로리 등)은 컴포넌트 로컬 state에만 둔다.
- [~] **서버 / 클라이언트 상태 분리** — 서버 데이터는 Server Component에서 Supabase로 직접 읽고(요청마다 최신),
      브라우저 상태는 폼 입력·게스트 저장소뿐이다. TanStack Query는 도입하지 않았다.
      이유: 모든 페이지가 `force-dynamic` + Server Action + `revalidatePath`로 이미 "저장 → 재조회"가 한 흐름이고,
      클라이언트 캐시를 두면 서버·클라이언트 두 곳의 최신성 규칙을 함께 관리해야 한다.
      (게스트 모드는 네트워크가 없으므로 캐시 계층이 필요 없다.)
- [x] **파생 상태 제거** — 합계·비율·차이·진행률은 state로 저장하지 않고 렌더 중 계산한다.
      - `summarizeMeals`, `buildSeries`, `summarizePeriod`, `weeklyBuckets`, `programProgress` 등은 순수 함수
      - `nutrition-fields`의 `kcal / macroKcal / gap / 비율`은 `useMemo`로 한 번에 계산(파생값을 state로 두지 않음)
      - `dashboard-view`의 물 합계·체중 변화·영양제 복용 수, `stats/view`의 상관계수도 모두 계산값
- [x] **URL 상태** — 날짜(`?date=`), 탭(`?tab=log|plan`, `?tab=today|plan|diet|manage`), 기간(`?range=7|30|90|all`),
      저장 안내(`?saved=`, `?created=`), 오류(`?error=`)를 모두 `searchParams`로 다룬다. 새로고침·뒤로가기·링크 공유가 같은 화면을 연다.
      잘못된 값은 서버에서 기본값으로 정규화한다(`/^\d{4}-\d{2}-\d{2}$/`, 탭 화이트리스트).

## 3. Hooks & 비동기

- [x] **useEffect 점검** — 남은 effect는 두 곳뿐이다.
      - `guest/migrator.tsx`: 마운트 후 1회 이관. `started` ref로 중복 실행을 막고, 언마운트 후 응답이 오면
        `cancelled` ref로 setState를 건너뛴다(클린업 누락 보완). Strict Mode의 effect 재실행에서도 이관은 1회만 돈다.
      - `(app)/error.tsx`, `error.tsx`: `error`가 바뀔 때 콘솔에 기록.
      그 외 화면에는 데이터 로딩용 effect가 없다(서버에서 읽으므로).
- [x] **커스텀 훅** — `useGuestSnapshot`(저장소 구독), `useGuestActions`(게스트 폼 동작 묶음) 두 개로 유지.
      둘 다 단일 책임이고 `components/guest/` 한 위치에 있다.
- [x] **비동기 로직** — 게스트 이관은 경합·중복을 막고(성공 시에만 저장소를 비움), 실패 시 기록을 남긴다.
      서버 액션은 `redirect`로 흐름을 끝내 중간 상태가 남지 않게 한다.
      AbortController는 클라이언트 fetch가 없어 해당 없음(폼 제출은 브라우저·Next가 취소를 처리).
- [~] **메모이제이션** — 남용하지 않았다. 뷰가 Server Component가 되어 요청마다 한 번만 계산되므로 `useMemo`는
      입력 중 계산(`nutrition-fields`)과 게스트 데이터 조립(`dashboard-guest` 등, 저장소 버전 기준)에만 쓴다.
      차트는 계산을 `lib/chart.ts` 순수 함수로 빼서, 훅 없이도 같은 입력에 같은 결과를 보장한다
      (`memo`를 위해 차트를 클라이언트 컴포넌트로 만들면 번들만 커진다).

## 4. 렌더링 & 데이터 패칭 (Next.js)

- [~] **SSR / ISR / SSG** — 로그인 사용자 데이터는 계정별(RLS)이라 캐시하면 안 되므로 앱 화면은 `force-dynamic`을 유지한다.
      공개 페이지(`/login`, `/onboarding` 안내)와 `robots.txt`·`sitemap.xml`·`icon.svg`는 정적 생성된다(빌드 결과 `○`).
- [x] **Streaming** — `loading.tsx`(루트·앱)로 페이지 전환 즉시 골격을 보여 주고, 데이터가 도착하면 같은 자리를 채운다.
      앱 영역 에러는 `(app)/error.tsx`가 받아 내비게이션을 유지한 채 복구 버튼을 보여 준다.
- [~] **TanStack Query 캐싱** — 2절과 같은 이유로 도입하지 않음.
- [x] **Next.js 캐시 재검증** — 흩어져 있던 `revalidatePath` 호출을 `revalidateApp()` 하나로 통일했다
      (`revalidatePath("/", "layout")` + 동적 경로). 대시보드·통계·목록이 같은 행을 읽는데 한 화면만 갱신되던 문제를 없앤다.
      적용: 식단·섭취 계획·수분·영양제·체중·컨디션·운동(세션/세트)·프로필·목표·영양제 설정·프로그램 전체.
- [x] **Server Actions 입력 검증** — `src/lib/schemas.ts`에 zod 스키마를 두고 모든 mutation이 저장 직전에 통과시킨다.
      - `logs.ts`: 식단, 섭취 계획(+상태 변경), 수분, 영양제 복용 → `mealLogInput`, `intakePlanInput`, `intakeStatusInput`,
        `waterLogInput`, `supplementTakenInput`
      - `body.ts`: `weightLogInput`(0 < kg < 500, 체지방 0~100), `conditionLogInput`(수면 0~24h, 1~5점)
      - `workouts.ts`: `workoutSessionInput`(RPE 1~10, 소요 0~1440분), `workoutSetInput`
      - `settings.ts`: `profileInput`, `targetInput`, `supplementInput`(복용 시점 enum)
      - `programs.ts`: `programInput`(종료일 < 시작일 거부), `workoutDayInput`, `programWeekdayInput`,
        `programExerciseInput`, `mealRuleInput`
      - 삭제·상태 변경은 `recordId`로 id 형식을 검사한다(빈 값·과도한 길이·이상 문자 차단).
      - 실패하면 첫 번째 문제를 `?error=`로 붙여 원래 화면으로 돌려보내고 저장하지 않는다.
        온보딩처럼 화면 안에서 오류를 보여 주는 폼은 `parsePayload`로 상태를 돌려준다.
      - 함께 보완: id 없이 삭제를 시도하면 조용히 성공하던 흐름에 오류 안내를 붙였고,
        `safePath`가 `//evil.com`·역슬래시가 섞인 경로를 거부하도록 강화했다(오픈 리다이렉트 방지).
- [x] **Hydration mismatch** — KST 날짜·시간은 모두 `timeZone: "Asia/Seoul"`을 명시한 `Intl` 포맷터로 계산하고
      요일은 날짜 문자열을 UTC로 옮겨 구한다(00:00 KST가 전날 15:00 UTC로 밀리던 문제는 이전 커밋에서 수정).
      게스트 화면은 서버에서 스켈레톤, 브라우저에서 저장소를 읽은 뒤 본문을 그린다.
      `layout.tsx`의 `<html>`·`<body>`에 `suppressHydrationWarning`을 적용했다.

## 5. 성능 & 메모리

- [ ] **Lighthouse / Core Web Vitals 실측** — 이 작업 환경에는 브라우저 측정 도구가 없어 수치를 남기지 못했다.
      배포 후 Chrome DevTools(모바일)에서 LCP·INP·CLS를 재는 것을 권한다. 구조적으로는
      폰트 자체 호스팅(`display: swap`) + 서버 렌더 + 스켈레톤으로 CLS·LCP에 불리한 요소를 줄였다.
- [~] **번들 사이즈** — `@next/bundle-analyzer`는 추가하지 않았다(의존성이 적고, 아래 빌드 수치로 대체 확인).
      프로덕션 빌드 First Load JS: 공용 103 kB, 화면별 119~135 kB. 뷰 8개를 Server Component로 돌리면서
      화면 로직이 클라이언트 번들에서 빠졌고, 무거운 라이브러리(차트·UI 키트·상태관리)는 쓰지 않는다.
- [~] **코드 스플리팅** — 페이지 단위 분할은 App Router가 기본 제공한다. 게스트 래퍼(`*-guest.tsx`)는
      해당 화면에서만 import되어 별도 청크로 나뉜다. 추가 `next/dynamic` 대상(무거운 위젯)은 없다.
- [x] **이미지 / 폰트** — `next/font/google`의 `Noto_Sans_KR`(variable, `display: swap`, `fallback` 지정)를 적용해
      빌드 시 폰트를 자체 호스팅한다(런타임 Google 요청 없음). 한글 글리프는 시스템 폰트(Pretendard 등)로 이어받게
      `tailwind.config.ts`의 `fontFamily.sans` 첫 순위에 폰트 변수를 두었다.
      이미지는 앱 아이콘 외에 쓰지 않아 `next/image` 대상이 없다.
- [~] **리스트 가상화** — 목록이 모두 상한이 있다(체중 40·90, 운동 40, 컨디션 14, 계획/기록은 하루치, 통계 370일).
      상한이 있는 목록에 가상화를 넣으면 스크롤 복원·인쇄가 오히려 나빠져 적용하지 않았다.
- [x] **메모리 관리** — `storage` 이벤트 리스너를 모듈당 1개로 줄였고, 게스트 이관 effect에 언마운트 가드를 넣었다.
      타이머·Observer를 쓰는 컴포넌트는 없다. 서버 Supabase 클라이언트는 요청 단위로 만들고 보관하지 않는다.

## 6. SEO & 접근성

- [x] **SEO** — `layout.tsx` metadata를 정비했다.
      - `title.template: "%s | Health Log"` + 화면별 `title`(오늘의 기록·식단·운동 기록·프로그램·통계·체중·컨디션·설정·로그인·프로필 설정)
      - `description`, `keywords`, `applicationName`, `authors`, `alternates.canonical`, `openGraph`(ko_KR, siteName, url),
        `twitter`, `icons`(`/icon.svg`), `robots`
      - `metadataBase`/canonical/sitemap 기준 URL은 `NEXT_PUBLIC_SITE_URL`(없으면 Netlify 주소)
      - `src/app/robots.ts`: 공개 화면만 허용, 계정 화면·`/auth/`는 제외
      - `src/app/sitemap.ts`: `/`, `/login`
      - 로그인·온보딩·설정은 `robots: { index: false }`
      - 앱 아이콘 `src/app/icon.svg` 추가
- [x] **AEO (JSON-LD)** — `WebApplication` 구조화 데이터를 `layout.tsx`에서 한 번 내보낸다
      (이름·설명·카테고리·언어·무료 offer·주요 기능). `JSON.stringify` 결과만 넣어 주입 위험이 없다.
- [x] **시맨틱 HTML** — 앱 레이아웃의 본문을 `<main id="main">`, 사이드 메뉴를 `<aside>`+`<nav aria-label="주요 메뉴">`,
      하단 탭을 `<nav><ul><li>`로 바꿨다. 카드는 `<section>`, 화면 제목은 `h1`, 카드 제목 `h2`, 목록 소제목 `h3`으로
      계층을 유지한다. 날짜는 `<time dateTime>`, 표는 `scope="col"`과 `caption(sr-only)`를 붙였다.
- [x] **접근성** — 아이콘만 있는 버튼·링크에 이름을 붙였다(`이전 날짜`, `다음 날짜`, `삭제`, `수분 250ml 추가`).
      - 현재 위치 표시: 모든 내비게이션 링크와 탭에 `aria-current="page"`(사이드·하단·탭·통계 기간)
      - 진행률 막대: `role="progressbar"` + `aria-valuemin/max/now` + `aria-valuetext`(미기록은 "미기록")
      - 영양제 체크 버튼: `aria-pressed`, 로그인/회원가입 전환: `aria-pressed`
      - 키보드: 모든 버튼·링크·입력에 `focus-visible` 링(2px, brand) 통일, 본문으로 건너뛰기 링크(포커스 시 노출)
      - 로딩: `aria-busy`, 스켈레톤 `aria-live="polite"`
      - 색 대비: slate-500 이상 / brand-600~700 텍스트를 사용(10~11px 보조 문구는 slate-400~500).

## 7. 스타일링

- [x] **Tailwind 통일** — `src/lib/cn.ts`(`clsx` + `tailwind-merge`)를 추가하고 `ui`·`nav`·`submit-button`·
      `date-nav`·`nutrition-fields`·`banner`·`login-form`·`onboarding-form`과 화면 뷰의 조건부 클래스 조합을
      모두 `cn()`으로 바꿨다. 그 결과 `!bg-brand-50`·`!border-brand-100` 같은 `!important` 우회가 필요 없어졌다
      (`cn("bg-white", "bg-brand-50")` → `bg-brand-50`).
- [x] **디자인 토큰** — 색은 `tailwind.config.ts`의 `brand` 팔레트와 slate/amber/rose/sky/violet만 사용했다(임의 hex 없음
      — 차트 색은 SVG `fill`이라 `COLOR` 상수로 모아 두었다). 폰트는 `fontFamily.sans` 한 곳에서 정의.
- [~] **Variant 관리 (cva)** — 반복되는 버튼·배지·진행률은 문자열 상수(`buttonPrimary`, `buttonGhost`, `inputClass`)와
      작은 tone 맵(`BADGE_TONES`, `PROGRESS_TONES`)으로 정리했다. 조합이 2~5가지뿐이라 `class-variance-authority`
      의존성을 더하지 않았다. 변형이 늘어나면 그때 cva로 옮기면 된다.
- [~] **반응형 / 다크모드** — breakpoint는 `sm`(2열 폼·카드) / `lg`(사이드 내비 전환) 두 단계로 통일했다.
      다크모드는 이번 범위에 넣지 않았다(색 토큰이 라이트 팔레트 고정). 필요하면 `brand` 처럼 시맨틱 토큰을
      `colors.surface` 등으로 승격한 뒤 `dark:` 를 붙이는 순서를 권한다.
- [x] **터치 타겟** — 입력·기본 버튼 `min-height: 44px`, 하단 탭 `min-height: 48px`, 날짜 이동 `44×44px`,
      삭제·보조 버튼 최소 36px(표 안 아이콘 버튼 포함). 하단 탭은 safe-area 패딩을 유지한다.

## 8. 코드 품질 & 보안

- [x] **TypeScript** — `strict: true` 유지, 이번 작업으로 추가한 코드에는 `any`가 없다.
      저장소 경계였던 `GuestRow`의 `Record<string, any>`를 `Record<string, unknown>`으로 바꾸고,
      읽는 쪽은 `guestRows<MealLog>(...)`처럼 테이블 타입으로 좁혀 쓴다.
      모든 외부 입력(폼)은 zod로 런타임 검증한다(4절).
- [~] **Lint / Format** — 저장소에 ESLint·Prettier 설정이 없어 이번에 도입하지 않았다(규칙을 새로 정하는 결정이라
      별도 합의가 필요). `next build`의 lint·type 단계는 통과한다. 도입 시 `eslint-config-next` + `prettier-plugin-tailwindcss`를 권한다.
- [x] **데드코드 정리** — 미사용 export를 제거했다: `lib/supabase/client.ts`(브라우저 클라이언트),
      `energySplit`, `nowTimeKST`, `kstTimestampToLabel`, `requireSession`, `MacroTotals`,
      게스트 저장소의 `guestLoaded`/`guestServerVersion`/`cachedIndex`, `ui.tsx`의 `srOnly`,
      스키마의 미사용 타입·refine. 중복 함수(`safePath`/`withError`)는 `lib/paths.ts`로 합쳤다.
- [x] **보안 점검** — `dangerouslySetInnerHTML`은 JSON-LD 한 곳뿐이며 `JSON.stringify` 결과만 넣는다.
      `NEXT_PUBLIC_*`에는 Supabase URL·anon key만 있고 서비스 롤 키는 쓰지 않는다(RLS로 사용자 분리).
      세션 토큰은 `@supabase/ssr`의 httpOnly 쿠키에 있고 localStorage에 두지 않는다(게스트 저장소에는 사용자 기록만).
      리다이렉트 경로는 `safePath`로 사이트 내 경로만 허용.
- [ ] **테스트** — 단위·E2E 테스트는 추가하지 않았다. 이번 변경은 대부분 배치·검증 계층이고,
      테스트 러너(Vitest/Playwright) 도입과 CI 연결은 별도 결정이 필요하다.
      대신 `npm run typecheck`와 `npm run build`, 그리고 프로덕션 서버로 전 화면 HTTP 200 확인을 남겼다.
      테스트를 붙일 때 우선순위: (1) `lib/stats.ts`·`lib/aggregate.ts`·`lib/nutrition.ts` 순수 함수,
      (2) `lib/schemas.ts` 경계값, (3) 로그인 → 기록 → 통계 E2E.
- [ ] **에러 모니터링 (Sentry 등)** — 도입하지 않았다. `error.tsx`/`global-error.tsx`가 사용자에게 복구 경로를 주고
      `error.digest`를 표시하며 콘솔에 스택을 남기지만, 서버 로그 수집·알림은 아직 없다.
      필요하면 Sentry 무료 플랜 + `instrumentation.ts`로 서버·클라이언트를 함께 잡는 구성을 권한다.

---

## 검증

| 항목 | 결과 |
| --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | 오류 0건 |
| `npm run build` (`next build`) | 성공 · First Load JS 공용 103 kB, 화면별 119~135 kB |
| 프로덕션 서버(`next start`) 화면 | `/`, `/meals`, `/body`, `/workouts`, `/stats`, `/programs`, `/settings`, `/login`, `/onboarding` 모두 200 |
| 메타데이터 | 화면별 `<title>{화면} | Health Log` 확인 |
| `robots.txt` / `sitemap.xml` | 200 · 사이트맵에 `/`, `/login` |
| 404 | 없는 경로 → 404 + 「찾으려는 기록이 없습니다」 |
| 접근성 마크업 | skip link, `main#main`, `nav[aria-label]`, `aria-current="page"` 렌더 확인 |
| 구조화 데이터 | `application/ld+json`(WebApplication) 렌더 확인 |

## 이번에 바꾸지 않은 것 (요약)

1. TanStack Query · Zustand · React Hook Form · cva · 가상화 — 현재 구조(Server Component + Server Action + 게스트 로컬 저장소)에서
   얻는 이득보다 관리 비용이 커서 도입하지 않았다.
2. 다크모드 — 색 토큰 승격이 선행되어야 해서 별도 작업으로 남겼다.
3. ESLint/Prettier, 단위·E2E 테스트, Sentry — 저장소·CI 정책 결정이 필요한 항목.
4. Lighthouse 실측 — 실행 환경에 브라우저 측정 도구가 없어 배포 후 직접 측정이 필요하다.
