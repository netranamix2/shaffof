import { Placeholder } from "@/components/placeholder";

export default async function DossierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Placeholder
      title={`Досье ${id}`}
      subtitle="Служебная записка (ЗРУ-850, ст. 19)"
      endpoint={`GET /dossiers/${id}`}
      planned={[
        "Документ по разделам",
        "Сноска на лот или протокол у каждого факта",
        "Плашка «Проверка фактов пройдена»",
        "Печать / PDF, переключатель ru/uz",
      ]}
    />
  );
}
