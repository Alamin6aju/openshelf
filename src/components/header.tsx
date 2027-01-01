"use client";

import Link from "next/link";
import { BookOpen, Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useDarkMode, usePreferences } from "./providers";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const dark = useDarkMode();
  const { locale, setLocale } = usePreferences();
  const bengali = locale === "bn";

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });
    return () => subscription.unsubscribe();
  }, []);

  function toggleTheme() {
    const nextDark = !document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = nextDark ? "dark" : "light";
    localStorage.setItem("openshelf-theme", nextDark ? "dark" : "light");
    window.dispatchEvent(new Event("openshelf-theme-change"));
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="OpenShelf home">
          <span className="brand-mark"><BookOpen size={19} strokeWidth={1.8} /></span>
          <span>open<span className="brand-accent">shelf</span></span>
        </Link>
        <nav className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
          <Link href="/explore" onClick={() => setMenuOpen(false)}>{bengali ? "বই খুঁজুন" : "Explore"}</Link>
          <Link href="/about" onClick={() => setMenuOpen(false)}>{bengali ? "আমাদের সম্পর্কে" : "About"}</Link>
          <Link href="/copyright" onClick={() => setMenuOpen(false)}>{bengali ? "কপিরাইট" : "Rights & access"}</Link>
          {signedIn && <Link href="/account" onClick={() => setMenuOpen(false)}>{bengali ? "আমার বই" : "My shelf"}</Link>}
        </nav>
        <div className="header-actions">
          <button
            className="icon-button locale-button"
            type="button"
            onClick={() => setLocale(bengali ? "en" : "bn")}
            aria-label={bengali ? "Switch language to English" : "বাংলায় দেখুন"}
          >
            {bengali ? "EN" : "বাং"}
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link className="signin-link" href={signedIn ? "/account" : "/login"}>
            {signedIn ? (bengali ? "আমার বই" : "My shelf") : (bengali ? "সাইন ইন" : "Sign in")}
          </Link>
          <Link className="header-cta" href="/explore">{bengali ? "বই দেখুন" : "Browse books"} <span>↗</span></Link>
          <button
            className="icon-button menu-button"
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
