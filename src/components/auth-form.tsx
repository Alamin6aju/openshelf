"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, signUpAction, type AuthResult } from "@/app/auth/actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const action = mode === "login" ? signInAction : signUpAction;
  const [state, formAction, pending] = useActionState<AuthResult, FormData>(action, {});

  return (
    <form className="auth-form" action={formAction}>
      {mode === "signup" && <label>Your name<input autoComplete="name" name="displayName" required maxLength={100} /></label>}
      <label>Email address<input autoComplete="email" name="email" type="email" required maxLength={320} /></label>
      <label>Password<input autoComplete={mode === "login" ? "current-password" : "new-password"} name="password" type="password" required minLength={8} maxLength={128} /></label>
      {state.error && <p className="form-message form-error" role="alert">{state.error}</p>}
      {state.message && <p className="form-message form-success" role="status">{state.message}</p>}
      <button className="button button-dark auth-submit" type="submit" disabled={pending}>{pending ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}</button>
      {mode === "login" && <p className="auth-switch"><Link href="/forgot-password">Forgot your password?</Link></p>}
      <p className="auth-switch">{mode === "login" ? <>New to OpenShelf? <Link href="/signup">Create an account</Link></> : <>Already have an account? <Link href="/login">Sign in</Link></>}</p>
      <p className="auth-note">Browsing is always free without an account. Accounts help keep your reading list and progress in sync.</p>
    </form>
  );
}
