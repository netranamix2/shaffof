import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin", "cyrillic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "cyrillic"] });
// Display serif with Cyrillic (Instrument Serif and Fraunces ship Latin only).
const display = Cormorant_Garamond({ variable: "--font-display", subsets: ["latin", "cyrillic"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: "Shaffof — ИИ-ассистент антикартельного следователя",
  description: "Shaffof: поиск признаков сговора в госзакупках по четырём слоям улик",
  applicationName: "Shaffof",
  openGraph: {
    title: "Shaffof — ИИ-ассистент антикартельного следователя",
    description: "Находит картели на госзакупках и собирает улики для следователя",
    siteName: "Shaffof",
  },
};

export const viewport: Viewport = { themeColor: "#060B16" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className={`${geist.variable} ${geistMono.variable} ${display.variable} font-sans antialiased`}>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
