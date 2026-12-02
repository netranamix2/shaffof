import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Geist, Geist_Mono } from "next/font/google";
import { Background } from "@/components/fx/background";
import { SmoothScroll } from "@/components/fx/smooth-scroll";
import { Providers } from "@/components/providers";
import { TopBar } from "@/components/top-bar";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin", "cyrillic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "cyrillic"] });
// Display serif with Cyrillic (Instrument Serif and Fraunces ship Latin only).
const display = Cormorant_Garamond({ variable: "--font-display", subsets: ["latin", "cyrillic"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: "Tracer — ИИ-ассистент антикартельного следователя",
  description: "Поиск признаков сговора в госзакупках по четырём слоям улик",
};

export const viewport: Viewport = { themeColor: "#060B16" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className={`${geist.variable} ${geistMono.variable} ${display.variable} font-sans antialiased`}>
        <Background />
        <SmoothScroll />
        <Providers>
          <TopBar />
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  );
}
