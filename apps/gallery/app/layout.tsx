import { DM_Sans, Newsreader } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { GallerySession } from "./gallery-session";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  // Only Between Worlds needs italics. Let each page request the faces it uses.
  preload: false,
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${newsreader.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider
          attribute="class"
          storageKey="vibe-gallery:theme"
          defaultTheme="system"
          enableColorScheme={false}
        >
          <GallerySession>{children}</GallerySession>
        </ThemeProvider>
      </body>
    </html>
  );
}
