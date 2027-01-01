import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { PasswordResetForm } from "@/components/password-reset-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return <section className="auth-page"><div className="auth-panel"><Link href="/" className="auth-mark"><BookOpen size={20} /> OpenShelf</Link><span className="eyebrow"><span className="eyebrow-dot" /> BACK TO YOUR SHELF</span><h1>Find your way <em>back.</em></h1><p className="auth-lead">We’ll send a reset link if there’s an account for that email.</p><PasswordResetForm mode="request" /></div></section>;
}
