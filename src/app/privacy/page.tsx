import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return <div className="editorial-page"><section className="editorial-hero section-wrap"><span className="eyebrow"><span className="eyebrow-dot" /> PRIVACY</span><h1>Keep the focus<br />on the <em>reading.</em></h1><p>OpenShelf is designed to let visitors browse without creating an account.</p></section><section className="legal-content section-wrap"><article><h2>Browsing</h2><p>When Supabase is not configured, this starter uses a bundled catalog and stores optional reading-list preferences in your browser’s local storage. Local browser preferences are not sent to OpenShelf.</p></article><article><h2>Accounts</h2><p>When an operator configures Supabase Authentication, account data and private reading-list records are stored in that project. Row-level security policies restrict private records to their owner. Configure the Supabase project’s privacy and retention settings before inviting users.</p></article><article><h2>Deployment configuration</h2><p>This repository does not include analytics, advertising trackers, or service credentials. Operators should publish an accurate policy for their deployment, including any logging, retention, hosting, or third-party services they configure.</p></article></section></div>;
}
