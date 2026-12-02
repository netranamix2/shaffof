import { Placeholder } from "@/components/placeholder";

export default function DocumentsPage() {
  return (
    <Placeholder
      title="Документы"
      subtitle="Проверка метаданных заявок · демонстрационные файлы"
      endpoint="POST /documents/check"
      planned={[
        "Загрузка 2–10 файлов docx/pdf или выбор демо-набора",
        "Таблица метаданных: автор, создан, изменён, программа",
        "Пары совпадений: один автор, разница во времени, сходство текста",
        "Подсветка одинаковых опечаток",
      ]}
    />
  );
}
