import Link from "next/link";
import { ArrowRight, BookOpenCheck, CircleHelp, Heart, Search, ShieldCheck } from "lucide-react";
import { categories } from "@/lib/books";
import { getHomeLibraryBooks } from "@/lib/library";
import { BookCard } from "@/components/book-card";
import { Hero } from "@/components/hero";

export default async function HomePage() {
  const { featured, recent } = await getHomeLibraryBooks();
  return (
    <>
      <Hero />
      <section className="featured-section section-wrap" id="featured">
        <div className="section-heading">
          <div><span className="eyebrow"><span className="eyebrow-dot" /> A GOOD PLACE TO BEGIN</span><h2>Stories worth <em>staying for.</em></h2></div>
          <Link href="/explore" className="text-link">Explore the library <ArrowRight size={16} /></Link>
        </div>
        <div className="book-grid featured-grid">{featured.map((book) => <BookCard key={book.id} book={book} />)}</div>
      </section>
      <section className="recent-section">
        <div className="section-wrap">
          <div className="section-heading">
            <div><span className="eyebrow"><span className="eyebrow-dot" /> FROM THE SHELVES</span><h2>A fresh look at the <em>classics.</em></h2></div>
            <p className="section-aside">A few more books to get lost in.<br />Every one carries its rights information.</p>
          </div>
          <div className="book-grid">{recent.map((book) => <BookCard key={book.id} book={book} />)}</div>
        </div>
      </section>
      <section className="subjects-section section-wrap">
        <div className="subjects-copy"><span className="eyebrow"><span className="eyebrow-dot" /> FOLLOW YOUR CURIOSITY</span><h2>Where shall we <em>wander?</em></h2><p>Pick a shelf. You never know what might catch your eye.</p></div>
        <div className="subject-chips">{categories.map((category, index) => <Link className={`subject-chip chip-${index % 4}`} key={category} href={`/explore?category=${encodeURIComponent(category)}`}><span>0{index + 1}</span>{category}<ArrowRight size={16} /></Link>)}</div>
      </section>
      <section className="promise-section">
        <div className="promise-inner">
          <div className="promise-intro"><span className="eyebrow"><span className="eyebrow-dot" /> THE OPEN SHELF PROMISE</span><h2>Good books.<br /><em>No fine print.</em></h2><p>OpenShelf is built around a simple idea: a love of reading should never come with a paywall.</p><Link href="/about" className="text-link">A little more about us <ArrowRight size={16} /></Link></div>
          <div className="promise-points">
            <article><span><Heart size={19} /></span><h3>Free by nature</h3><p>Browse everything without an account, a subscription, or a catch.</p></article>
            <article><span><ShieldCheck size={19} /></span><h3>Rights come first</h3><p>We share only books marked for public access, with rights details in the open.</p></article>
            <article><span><BookOpenCheck size={19} /></span><h3>Made for reading</h3><p>Clear details and a calm, welcoming place to discover your next favourite.</p></article>
            <article><span><CircleHelp size={19} /></span><h3>Room to grow</h3><p>We’re building the shelves carefully. Not every record has a reading file yet.</p></article>
          </div>
        </div>
      </section>
      <section className="final-cta section-wrap">
        <div><span className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT CHAPTER</span><h2>There’s a book<br />with your name <em>on it.</em></h2></div>
        <div className="final-cta-right"><p>Take a look around. The good ones don’t mind if you stay awhile.</p><Link className="button button-dark" href="/explore"><Search size={16} /> Find your next read</Link></div>
        <span className="cta-flower" aria-hidden="true">✳</span>
      </section>
    </>
  );
}
