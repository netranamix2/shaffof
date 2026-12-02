import { Placeholder } from "@/components/placeholder";

export default async function CompanyPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const decoded = decodeURIComponent(key);
  return (
    <Placeholder
      title="Профиль компании"
      subtitle={decoded}
      endpoint={`GET /companies/${decoded}`}
      planned={["Участия и победы", "С кем ходит на торги", "Заказчики", "Лоты"]}
    />
  );
}
