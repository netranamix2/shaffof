// Key UI strings in ru / uz (Latin). Data text (signal reasons etc.) comes from the API in Russian.
export type Lang = "ru" | "uz";

const dict = {
  "nav.alerts": { ru: "Лента", uz: "Lenta" },
  "nav.market": { ru: "Рынок", uz: "Bozor" },
  "nav.documents": { ru: "Документы", uz: "Hujjatlar" },
  "nav.validation": { ru: "Проверка модели", uz: "Model tekshiruvi" },
  "demo.mask": { ru: "Маска", uz: "Niqob" },
  "demo.maskHint": {
    ru: "Скрывать названия компаний (X-Demo-Mask)",
    uz: "Kompaniya nomlarini yashirish (X-Demo-Mask)",
  },
  "demo.mocks": { ru: "моки", uz: "mock" },

  "level.high": { ru: "Высокий", uz: "Yuqori" },
  "level.medium": { ru: "Средний", uz: "O'rta" },
  "level.low": { ru: "Низкий", uz: "Past" },

  "layer.bids": { ru: "Ставки", uz: "Takliflar" },
  "layer.behavior": { ru: "Поведение", uz: "Xulq" },
  "layer.graph": { ru: "Связи", uz: "Aloqalar" },
  "layer.documents": { ru: "Документы", uz: "Hujjatlar" },

  "alerts.title": { ru: "Лента алертов", uz: "Ogohlantirishlar lentasi" },
  "alerts.kpi.high": { ru: "Высокий риск", uz: "Yuqori xavf" },
  "alerts.kpi.medium": { ru: "Средний риск", uz: "O'rta xavf" },
  "alerts.kpi.overpay": { ru: "Оценка переплаты", uz: "Ortiqcha to'lov bahosi" },
  "alerts.kpi.nearStart": { ru: "Почти по стартовой", uz: "Boshlang'ich narxga yaqin" },
  "alerts.filter.level": { ru: "Уровень", uz: "Daraja" },
  "alerts.filter.category": { ru: "Категория", uz: "Toifa" },
  "alerts.filter.region": { ru: "Регион", uz: "Hudud" },
  "alerts.filter.period": { ru: "Период", uz: "Davr" },
  "alerts.filter.all": { ru: "Все", uz: "Barchasi" },
  "alerts.filter.reset": { ru: "Сбросить", uz: "Tozalash" },
  "alerts.empty": { ru: "Нет алертов по выбранным фильтрам", uz: "Tanlangan filtrlar bo'yicha ogohlantirish yo'q" },

  "col.date": { ru: "Дата", uz: "Sana" },
  "col.category": { ru: "Категория", uz: "Toifa" },
  "col.customer": { ru: "Заказчик", uz: "Buyurtmachi" },
  "col.winner": { ru: "Победитель", uz: "G'olib" },
  "col.bidders": { ru: "Участн.", uz: "Ishtir." },
  "col.ofStart": { ru: "% от старт.", uz: "Boshl. %" },
  "col.risk": { ru: "Риск", uz: "Xavf" },
  "col.layers": { ru: "Слои", uz: "Qatlamlar" },
  "col.overpay": { ru: "Переплата", uz: "Ortiqcha to'lov" },

  "tender.lot": { ru: "Лот", uz: "Lot" },
  "tender.startPrice": { ru: "Стартовая цена", uz: "Boshlang'ich narx" },
  "tender.contractPrice": { ru: "Итоговая цена", uz: "Yakuniy narx" },
  "tender.layers": { ru: "Слои улик", uz: "Dalil qatlamlari" },
  "tender.signals": { ru: "Сигналы", uz: "Signallar" },
  "tender.bids": { ru: "Ставки", uz: "Takliflar" },
  "tender.norms": { ru: "Норма категории", uz: "Toifa me'yori" },
  "tender.group": { ru: "Группа", uz: "Guruh" },
  "tender.pair": { ru: "История пары «заказчик — поставщик»", uz: "«Buyurtmachi — yetkazib beruvchi» tarixi" },
  "tender.overpay": { ru: "Переплата", uz: "Ortiqcha to'lov" },
  "action.dossier": { ru: "Сформировать досье", uz: "Dosye tuzish" },
  "action.confirmed": { ru: "Подтверждено", uz: "Tasdiqlandi" },
  "action.falseAlarm": { ru: "Ложная тревога", uz: "Yolg'on signal" },
  "action.needsMore": { ru: "Нужно больше данных", uz: "Ko'proq ma'lumot kerak" },
  "back.alerts": { ru: "← К ленте", uz: "← Lentaga" },
} as const;

export type I18nKey = keyof typeof dict;

export function translate(lang: Lang, key: I18nKey): string {
  return dict[key][lang];
}
