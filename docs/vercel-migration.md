# Vercel 이관 체크리스트

Health Log 앱은 지금 **Netlify**(`https://health-log-app.netlify.app`)에 배포되어 있습니다.
이 문서는 **언제든 Vercel로 옮길 수 있도록** 코드 상태를 점검한 결과와, 12월 19일 Vercel Hobby
일시정지가 풀린 뒤 **5분 안에** 이관하는 절차를 정리한 것입니다.

---

## 0. 이관 준비 상태 점검 (2026-12-01 확인)

| 항목 | 결과 |
| --- | --- |
| Netlify 전용 패키지(`@netlify/blobs`, `@netlify/functions`, `@netlify/edge-functions` 등) | **사용 안 함** (`package.json` 의존성 0건) |
| `netlify.toml` / `_redirects` / Netlify Functions 디렉터리 | **없음** |
| 프레임워크 | 표준 **Next.js 15 App Router** (`next build` / `next start`) |
| 데이터 계층 | **Supabase**(PostgreSQL + Auth + RLS) — `@supabase/ssr` 로 세션 쿠키 처리 |
| 서버 로직 | Next.js **Server Actions**(`src/app/actions/*`) — 호스팅사 함수 API에 의존하지 않음 |
| 이미지/파일 저장 | 외부 스토리지 없음 (사용자 업로드 기능 없음) |
| 환경변수 | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` **2개뿐** |
| 정적 자산 | 빌드 산출물만 사용 (Netlify CDN 전용 기능 없음) |

> 결론: **코드 수정 없이** Vercel에 그대로 Import 하면 동작합니다. Netlify에서 Vercel로 옮겨도
> 데이터(Supabase)는 그대로이고, 주소만 바뀝니다.

---

## 1. 필요한 환경변수

| 이름 | 어디서 얻나 | 값 예시 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → **Data API** (또는 API) | `https://hztwazplkcuaeyngczct.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → **API Keys** → `anon` `public` | `eyJhbGciOi...` (공개용 키) |
| *(선택)* `NEXT_PUBLIC_ALLOW_SIGNUP` | 없으면 회원가입 허용 | `false` 로 두면 초대 전용 |

- 두 값 모두 **Production / Preview / Development** 환경에 넣습니다.
- `service_role` 키는 **절대 넣지 않습니다.** 앱은 anon 키 + 로그인 세션 + RLS로만 동작합니다.

---

## 2. Vercel 빌드 설정

Import 화면에서 아래 값만 확인하면 됩니다.

| 항목 | 값 |
| --- | --- |
| Framework Preset | **Next.js** (자동 감지됨) |
| Root Directory | **`.`** (저장소 루트) |
| Build Command | `npm run build` (기본값) |
| Output Directory | 기본값(비워 둠 — `.next`) |
| Install Command | `npm install` (기본값) |
| Node.js Version | **22.x** (권장, 20.x도 동작) |

배포 뒤 **Project Settings → Functions → Function Region** 을 **Seoul (`icn1`)** 로 바꾸는 것을
권합니다. Supabase가 서울 리전이라 왕복 지연이 줄어듭니다(Netlify는 함수가 us-east-1에서 돌아
저장 한 번에 몇 초 걸렸습니다).

> Vercel **Deployment Protection** 이 켜져 있으면 로그인 없이 사이트가 열리지 않습니다.
> Production 도메인은 보호를 끄고(Public) 사용하세요.

---

## 3. Supabase URL Configuration (필수)

Vercel 주소가 생기면 Supabase 인증이 그 주소를 신뢰하도록 등록해야 합니다.
**Authentication → URL Configuration**

1. **Site URL**: `https://<project>.vercel.app`
2. **Redirect URLs** 에 추가:
   - `https://<project>.vercel.app/auth/callback`
3. 기존 항목은 **지우지 말고 남겨 둡니다** (롤백용):
   - `https://health-log-app.netlify.app`
   - `https://health-log-app.netlify.app/auth/callback`
   - `http://localhost:3000/auth/callback`

이메일 인증(`Confirm email`)이 꺼져 있어도, 비밀번호 재설정·매직링크를 쓰려면 위 Redirect URL이
필요합니다.

---

## 4. 12월 19일 — Hobby 일시정지 해제 후 5분 이관

> 전제: 이관 시점에 Vercel 프로젝트가 **일시정지(Paused)** 상태이고, 12월 19일에 해제됩니다.
> 해제 직후 아래 순서대로 진행하면 **약 5분** 안에 새 주소로 서비스할 수 있습니다.

| 시각 | 할 일 | 확인 |
| --- | --- | --- |
| 0:00 | Vercel 대시보드 → 해당 프로젝트 → **Resume**(일시정지 해제). 새로 만든다면 **Add New → Project** | 프로젝트 상태 `Ready` |
| 0:30 | **Import Git Repository** → `bbangHo/helath-log-app` 선택. Framework `Next.js`, Root `.` 확인 | 저장소 연결됨 |
| 1:00 | **Environment Variables** 에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` 입력 (Production/Preview/Development 모두 체크) | 2개 표시 |
| 1:30 | **Deploy** → 빌드 로그에서 `Compiled successfully`, `Route (app)` 목록 확인 (`/stats`, `/programs` 포함) | `Ready` + 배포 URL |
| 3:30 | Supabase → Authentication → URL Configuration 에 **Site URL** 과 **`/auth/callback`** 등록 (3장) | 저장 완료 |
| 4:00 | 새 주소에서 `/login` 접속 → 기존 계정으로 로그인 → 대시보드 표시 확인 | 200 + 로그인 성공 |
| 4:20 | `/stats`, `/programs` 접속. 데이터(기록·프로그램)가 그대로인지 확인 | 화면 정상 |
| 4:40 | 모바일 폭(384px)에서 상단 탭 6개(`홈·식단·운동·통계·신체·설정`)가 잘리지 않는지 확인 | 탭 6개 노출 |
| 5:00 | (선택) Netlify는 **롤백용으로 그대로 두고** 자동 배포만 끔. 문제가 없으면 며칠 뒤 정리 | — |

### 이관 직후 반드시 확인할 것

- [ ] `/login` 이 200으로 열리고 로그인/회원가입 폼이 보인다
- [ ] 로그인 후 대시보드에서 오늘 기록·프로그램 카드가 보인다
- [ ] `/stats` 에서 기간(7/30/90/전체) 전환이 동작한다
- [ ] `/programs` 에서 주간 계획·식단 규칙이 보인다
- [ ] 운동 기록 저장, 체중 저장, 식단 저장이 각각 성공한다
- [ ] 브라우저 콘솔 에러 0건
- [ ] 모바일 384px 에서 상단 탭 6개가 한 줄에 들어오고 눌린다

---

## 5. 롤백

- Netlify 사이트(`https://health-log-app.netlify.app`)는 그대로 두면 언제든 되돌릴 수 있습니다.
- Supabase URL Configuration 의 **Site URL** 만 Netlify 주소로 되돌리면 기존 주소로 로그인이
  다시 동작합니다.
- 데이터는 Supabase에 있으므로 호스팅사를 오가도 기록은 변하지 않습니다.

---

## 6. 자주 걸리는 것

| 증상 | 원인 / 해결 |
| --- | --- |
| 로그인 후 `Application error` | 배포 전환 순간의 JS 청크 불일치. 새로고침하면 해결. Netlify·Vercel 모두 같은 현상 |
| 로그인은 되는데 계속 `/login` 으로 돌아감 | Supabase **Site URL** 이 아직 Netlify 주소인 경우. 3장 재확인 |
| 저장이 5~10초 걸림 | 함수 리전(미국) ↔ Supabase(서울) 왕복. Vercel Function Region 을 `icn1` 로 |
| `Supabase 연결이 필요합니다` 화면 | 환경변수 누락. 2개를 넣고 **Redeploy** |
| 500 에러 + `relation "program" does not exist` | `supabase/migrations/20261201_program.sql` 미적용. SQL Editor 에서 실행 |
