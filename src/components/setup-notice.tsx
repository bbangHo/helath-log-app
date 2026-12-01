export function SetupNotice() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-5 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Health Log</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Supabase 연결이 필요합니다
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          아직 <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[13px]">.env.local</code> 에
          Supabase 프로젝트 정보가 없습니다. 아래 순서로 설정하면 바로 사용할 수 있습니다.
        </p>
        <ol className="mt-4 space-y-2 text-sm text-slate-700">
          <li>
            1. <b>supabase.com</b> 에서 새 프로젝트를 만들고 Project Settings → API 의{" "}
            <b>URL</b>, <b>anon public key</b> 를 복사합니다.
          </li>
          <li>
            2. SQL Editor 에서 <code className="rounded bg-slate-100 px-1.5 py-0.5">supabase/schema.sql</code>{" "}
            → <code className="rounded bg-slate-100 px-1.5 py-0.5">supabase/seed.sql</code> 순서로 실행합니다.
          </li>
          <li>
            3. 프로젝트 루트에 <code className="rounded bg-slate-100 px-1.5 py-0.5">.env.local</code> 을 만들어
            두 값을 넣습니다. (<code className="rounded bg-slate-100 px-1.5 py-0.5">.env.example</code> 참고)
          </li>
          <li>4. 서버를 다시 시작하면 로그인 화면이 나타납니다.</li>
        </ol>
      </div>
    </main>
  );
}
