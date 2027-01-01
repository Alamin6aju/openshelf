import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return <section className="auth-page"><div className="auth-panel"><Link href="/" className="auth-mark"><BookOpen size={20} /> OpenShelf</Link><span className="eyebrow"><span className="eyebrow-dot" /> A LIBRARY THAT KNOWS YOUR NAME</span><h1>Make a little <em>space.</em></h1><p className="auth-lead">Save a book for later. Keep your place.</p><AuthForm mode="signup" /></div></section>;
}
