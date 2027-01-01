import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Heart, Search, ShieldCheck } from "lucide-react";

export const metadata: Metadata = { title: "About OpenShelf", description: "A free, rights-respecting digital library built for curious readers." };

export default function AboutPage() {
  return (
    <div className="editorial-page">
      <section className="editorial-hero section-wrap">
        <span className="eyebrow"><span className="eyebrow-dot" /> A NOTE FROM THE LIBRARY</span>
        <h1>A little more room<br />for <em>curiosity.</em></h1>
        <p>OpenShelf is a free digital library for books that are genuinely free to share. We believe discovering a good book should be the easiest thing in the world.</p>
      </section>
      <section className="editorial-cards section-wrap">
        <article><span><Heart size={19} /></span><h2>Open by default</h2><p>Explore without an account or a subscription. Reading should be an invitation, not a transaction.</p></article>
        <article><span><ShieldCheck size={19} /></span><h2>Rights before reach</h2><p>Every published file must have clear distribution permission. We keep the license, source, and attribution visible.</p></article>
        <article><span><Search size={19} /></span><h2>Thoughtfully gathered</h2><p>Our shelves grow with care: accurate records, clear formats, and respectful access to the works they describe.</p></article>
      </section>
      <section className="owner-profile section-wrap" aria-labelledby="owner-heading">
        <div className="owner-portrait">
          <Image
            src="/images/owner.jpg"
            alt="Portrait of MD. AL-AMIN HOSSAIN"
            width={1200}
            height={1600}
            sizes="(max-width: 700px) 80vw, 320px"
          />
        </div>
        <div className="owner-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> THE PERSON BEHIND THE SHELVES</span>
          <h2 id="owner-heading">Meet the <em>owner.</em></h2>
          <p className="owner-name">MD. AL-AMIN HOSSAIN</p>
          <dl>
            <div><dt>Age</dt><dd>19</dd></div>
            <div><dt>Email</dt><dd><a href="mailto:alaminahosena75@gmail.com">alaminahosena75@gmail.com</a></dd></div>
          </dl>
        </div>
      </section>
      <section className="editorial-note section-wrap">
        <h2>A living <em>library.</em></h2>
        <p>OpenShelf is an evolving project. A book record may appear before a readable file is available; we say so clearly rather than implying access we cannot provide. The library is built to grow through careful review, not volume alone.</p>
        <Link className="text-link" href="/explore">Browse what’s on the shelves <ArrowRight size={15} /></Link>
      </section>
    </div>
  );
}
