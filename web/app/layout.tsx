import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import { TopBar } from "@/components/top-bar";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "Tracer — ИИ-ассистент антикартельного следователя",
  description: "Поиск признаков сговора в госзакупках по четырём слоям улик",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className={`${inter.variable} font-sans antialiased tabular-nums`}>
        <Providers>
          <TopBar />
          <main className="mx-auto w-full max-w-7xl px-6 py-6">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
