import { Placeholder } from "@/components/placeholder";

export default function ValidationPage() {
  return (
    <Placeholder
      title="Проверка модели"
      subtitle="Все цифры — из validation/metrics.json"
      endpoint="GET /validation"
      planned={[
        "Результаты на размеченных картелях (Швейцария, Япония)",
        "Синтетика в реальных лотах: наша модель против простых правил",
        "Ручная проверка топ-20 алертов",
        "Данные: сделок, протоколов, доля ошибок парсинга",
      ]}
    />
  );
}
