import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return <section className="auth-page"><div className="auth-panel"><Link href="/" className="auth-mark"><BookOpen size={20} /> OpenShelf</Link><span className="eyebrow"><span className="eyebrow-dot" /> YOUR OWN LITTLE CORNER</span><h1>Welcome <em>back.</em></h1><p className="auth-lead">Pick up where you left off.</p><AuthForm mode="login" /></div></section>;
}
