"use client";

import { useActionState, useState } from "react";
import { signIn, signUp, type AuthState } from "@/app/actions/auth";
import { cn } from "@/lib/cn";
import { buttonPrimary, focusRing, inputClass } from "@/components/ui";

const initial: AuthState = {};

export function LoginForm({
  next,
  allowSignup,
  initialError,
}: {
  next: string;
  allowSignup: boolean;
  initialError: string | null;
}) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [signInState, signInAction, signingIn] = useActionState(signIn, initial);
  const [signUpState, signUpAction, signingUp] = useActionState(signUp, initial);

  const pending = mode === "in" ? signingIn : signingUp;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode("in")}
          aria-pressed={mode === "in"}
          className={cn(
            "min-h-[44px] rounded-lg text-sm font-medium transition",
            mode === "in" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
            focusRing,
          )}
        >
          로그인
        </button>
        {allowSignup ? (
          <button
            type="button"
            onClick={() => setMode("up")}
            aria-pressed={mode === "up"}
            className={cn(
              "min-h-[44px] rounded-lg text-sm font-medium transition",
              mode === "up" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
              focusRing,
            )}
          >
            회원가입
          </button>
        ) : (
          <div className="rounded-lg py-1.5 text-center text-sm text-slate-300">초대 전용</div>
        )}
      </div>

      {mode === "in" ? (
        <form action={signInAction} className="space-y-3">
          <input type="hidden" name="next" value={next} />
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">이메일</span>
            <input
              className={inputClass}
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">비밀번호</span>
            <input
              className={inputClass}
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </label>
          {mode === "in" && (signInState.error || initialError) ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">
              {signInState.error ?? initialError}
            </p>
          ) : null}
          <button type="submit" disabled={pending} className={cn(buttonPrimary, "w-full")}>
            {pending ? "로그인 중…" : "로그인"}
          </button>
        </form>
      ) : (
        <form action={signUpAction} className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">이메일</span>
            <input
              className={inputClass}
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">비밀번호 (8자 이상)</span>
            <input
              className={inputClass}
              type="password"
              name="password"
              autoComplete="new-password"
              required
              minLength={8}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">비밀번호 확인</span>
            <input
              className={inputClass}
              type="password"
              name="password_confirm"
              autoComplete="new-password"
              required
              minLength={8}
            />
          </label>
          {signUpState.error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">{signUpState.error}</p>
          ) : null}
          {signUpState.message ? (
            <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs leading-relaxed text-brand-800">
              {signUpState.message}
            </p>
          ) : null}
          <button type="submit" disabled={pending} className={cn(buttonPrimary, "w-full")}>
            {pending ? "가입 중…" : "회원가입"}
          </button>
          <p className="text-[11px] leading-relaxed text-slate-400">
            가입 후에는 프로필(키·체중·목표)을 입력하는 온보딩 화면으로 이동합니다. 두 번째
            계정(친구)도 같은 방식으로 가입하면 데이터가 완전히 분리됩니다.
          </p>
        </form>
      )}
    </div>
  );
}
