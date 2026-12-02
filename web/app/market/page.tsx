import { Placeholder } from "@/components/placeholder";

export default function MarketPage() {
  return (
    <Placeholder
      title="Рынок"
      subtitle="Обзор закупок по категориям"
      endpoint="GET /market/overview"
      planned={[
        "Распределение «итоговая / стартовая»",
        "Число участников по категориям",
        "Доля лотов «почти по стартовой»",
        "Топ устойчивых пар «заказчик — поставщик»",
        "Категории с наибольшим числом алертов",
      ]}
    />
  );
}
