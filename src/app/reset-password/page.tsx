import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { PasswordResetForm } from "@/components/password-reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return <section className="auth-page"><div className="auth-panel"><Link href="/" className="auth-mark"><BookOpen size={20} /> OpenShelf</Link><span className="eyebrow"><span className="eyebrow-dot" /> ONE LAST STEP</span><h1>A fresh <em>start.</em></h1><p className="auth-lead">Choose a new password for your account.</p><PasswordResetForm mode="update" /></div></section>;
}
