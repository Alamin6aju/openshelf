import Link from "next/link";
import { BookOpen, Mail } from "lucide-react";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link className="brand" href="/">
            <span className="brand-mark"><BookOpen size={19} /></span>
            <span>open<span className="brand-accent">shelf</span></span>
          </Link>
          <p>A little more room for curiosity.<br />A free library, open to everyone.</p>
        </div>
        <div className="footer-links">
          <div><span className="footer-label">THE LIBRARY</span><Link href="/explore">Explore books</Link><Link href="/about">About OpenShelf</Link></div>
          <div><span className="footer-label">GOOD TO KNOW</span><Link href="/copyright">Rights & takedowns</Link><Link href="/privacy">Privacy</Link></div>
          <div><span className="footer-label">GET IN TOUCH</span><a href={`mailto:${process.env.TAKEDOWN_EMAIL || "rights@openshelf.example"}`}><Mail size={14} /> Rights & access</a></div>
        </div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} OpenShelf</span><span>Made for the love of a good book.</span><span>Free to discover · Rights-respecting by design</span></div>
    </footer>
  );
}
