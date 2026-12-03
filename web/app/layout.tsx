import type { Metadata, Viewport } from "next";
// Self-hosted fonts (npm @fontsource*): nothing is fetched from Google at build or runtime.
import "@fontsource-variable/geist/wght.css";
import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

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

export const viewport: Viewport = { themeColor: "#F7F8FC" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className="font-sans antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
