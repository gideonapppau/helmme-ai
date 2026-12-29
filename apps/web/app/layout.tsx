import type { Metadata } from "next";
import { Hanken_Grotesk, Outfit } from "next/font/google";
import "./globals.css";

// Hanken Grotesk for everything and Outfit for the name in the logo, the same as the website.
const ui = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-ui",
});

const mark = Outfit({
  subsets: ["latin"],
  variable: "--font-mark",
});

export const metadata: Metadata = {
  title: { default: "helmme", template: "%s, helmme" },
  description: "Save anything. Later, say what else was going on, and helmme finds it.",
  robots: { index: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${mark.variable}`} suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            // Settled before first paint: saved choice wins, else system.
            __html:
              "(function(){try{var t=localStorage.getItem('helmme-theme');var d=t==='dark'||t==='light'?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d)}catch(e){}})();",
          }}
        />
        {children}
      </body>
    </html>
  );
}
