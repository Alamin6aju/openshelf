"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordResetAction, updatePasswordAction, type AuthResult } from "@/app/auth/actions";

export function PasswordResetForm({ mode }: { mode: "request" | "update" }) {
  const action = mode === "request" ? requestPasswordResetAction : updatePasswordAction;
  const [state, formAction, pending] = useActionState<AuthResult, FormData>(action, {});
  return (
    <form className="auth-form" action={formAction}>
      {mode === "request" ? <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={320} /></label> : <>
        <label>New password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
        <label>Confirm password<input name="confirmation" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
      </>}
      {state.error && <p className="form-message form-error" role="alert">{state.error}</p>}
      {state.message && <p className="form-message form-success" role="status">{state.message}</p>}
      <button className="button button-dark auth-submit" type="submit" disabled={pending}>{pending ? "One moment…" : mode === "request" ? "Send reset link" : "Update password"}</button>
      {mode === "request" && <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>}
    </form>
  );
}
