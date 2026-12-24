import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { PUBLIC_RAFFLE_ORIGIN } from "@/lib/raffle-share";
import { DEFAULT_THEME, themeInitScript } from "@/lib/themes";
import { HoldDialog } from "@/components/live/HoldDialog";
import { Magnet } from "@/components/live/Magnet";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_RAFFLE_ORIGIN),
  title: "Mazli — Dashboard",
  description: "Premium NFT whitelist raffle management.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      className={`${GeistSans.variable} dark`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies the saved theme before paint, so there is no flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <div aria-hidden className="kos-blend" />
        {children}
        <HoldDialog />
        <Magnet />
      </body>
    </html>
  );
}
