import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";

// Landing placeholder. Numbers on the full landing must come from /health and /dashboard/summary.
export default function Home() {
  return (
    <section className="-mx-6 -mt-6 bg-navy px-6 py-20 text-white">
      <div className="mx-auto max-w-3xl space-y-6">
        <LogoMark className="h-12 w-12" />
        <h1 className="text-4xl font-semibold leading-tight tracking-tight">
          Tracer — ИИ-ассистент антикартельного следователя
        </h1>
        <p className="text-xl text-white/75">Другие показывают подозрение. Мы показываем улики.</p>
        <Button asChild variant="accent" size="lg">
          <Link href="/alerts">Открыть ленту алертов</Link>
        </Button>
        <p className="pt-6 text-sm text-white/50">
          Полный лендинг (проблема, четыре слоя улик, реальные данные, проверка модели, внедрение, команда) — в разработке.
        </p>
      </div>
    </section>
  );
}
