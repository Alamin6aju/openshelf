import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { PreferencesProvider } from "@/components/providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "OpenShelf — A free library, open to everyone", template: "%s · OpenShelf" },
  description: "Discover books you’re free to read, share, and keep. A thoughtfully gathered digital library, open to everyone.",
  openGraph: {
    title: "OpenShelf — A free library, open to everyone",
    description: "A little more room for curiosity.",
    type: "website",
    siteName: "OpenShelf",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body>
        <PreferencesProvider>
          <Header />
          <main>{children}</main>
          <Footer />
        </PreferencesProvider>
      </body>
    </html>
  );
}
