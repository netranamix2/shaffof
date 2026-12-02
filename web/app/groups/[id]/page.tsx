import { Placeholder } from "@/components/placeholder";

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Placeholder
      title={`Группа ${id}`}
      endpoint={`GET /groups/${id}`}
      planned={[
        "Граф группы, узлы раскрашены по числу побед",
        "Таймлайн побед по очереди (ротация)",
        "Вечные проигравшие, общие заказчики",
        "Лоты группы и оценка переплаты",
      ]}
    />
  );
}
