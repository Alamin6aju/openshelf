"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight, Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePreferences } from "./providers";

export function Hero() {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { locale } = usePreferences();
  const bn = locale === "bn";

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    router.push(`/explore${params.size ? `?${params.toString()}` : ""}`);
  }

  return (
    <section className="hero">
      <div className="hero-inner">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> {bn ? "সবার জন্য একটি উন্মুক্ত লাইব্রেরি" : "A FREE LIBRARY, OPEN TO EVERYONE"}</div>
          <h1>{bn ? <>পাতা উল্টান।<br /><em>পৃথিবী খুলুন।</em></> : <>Turn a page.<br /><em>Open a world.</em></>}</h1>
          <p className="hero-description">{bn ? "বিনামূল্যে পড়ুন, আবিষ্কার করুন এবং ভাগ করে নিন—এমন বই যা সবার পড়ার অধিকার আছে।" : "Discover books you’re free to read, share, and keep. Thoughtfully gathered, always open."}</p>
          <form className="hero-search" onSubmit={submit} role="search">
            <Search size={19} aria-hidden="true" />
            <label className="sr-only" htmlFor="hero-search">{bn ? "বই খুঁজুন" : "Search books and authors"}</label>
            <input id="hero-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={bn ? "বই, লেখক বা বিষয় খুঁজুন..." : "Try a title, author, or subject…"} />
            <button type="submit" aria-label={bn ? "অনুসন্ধান" : "Search"}><ArrowRight size={18} /></button>
          </form>
          <div className="hero-footnote"><Sparkles size={14} /> {bn ? "কোনো সাবস্ক্রিপশন নেই। কোনো বাধা নেই।" : "No subscriptions. No barriers. Just books."}</div>
        </div>
        <div className="hero-art" aria-label="Illustration of a stack of books beside a reading chair">
          <div className="art-sun" />
          <span className="art-caption">A QUIETER KIND OF DISCOVERY</span>
          <div className="art-plant"><i /><i /><i /><i /><b /></div>
          <div className="art-chair"><span /></div>
          <div className="art-stack">
            <div className="art-book art-book-one"><span>THE SHAPE OF STORIES</span></div>
            <div className="art-book art-book-two"><span>NOTES FROM THE GARDEN</span></div>
            <div className="art-book art-book-three"><span>FIELD GUIDE TO WONDER</span></div>
          </div>
          <div className="art-floor" />
          <span className="art-doodle">✳</span>
          <span className="art-stamp">EST.<br />2024</span>
        </div>
      </div>
      <Link href="#featured" className="scroll-cue"><ArrowDown size={15} /> {bn ? "নিচে দেখুন" : "A little further down"}</Link>
    </section>
  );
}
