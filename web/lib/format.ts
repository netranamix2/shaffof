const intFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });

/** 410500000 → "410 500 000" */
export function fmtInt(n: number | null | undefined) {
  return n == null ? "—" : intFmt.format(n);
}

/** Money in сум, compact: 38000000 → "38,0 млн", 2900000000 → "2,90 млрд". */
export function fmtMoney(n: number | null | undefined, unit = "сум") {
  if (n == null) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toLocaleString("ru-RU", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} млрд ${unit}`;
  if (abs >= 1e6) return `${(n / 1e6).toLocaleString("ru-RU", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} млн ${unit}`;
  return `${intFmt.format(n)} ${unit}`;
}

/** 0.996 → "99,6%" */
export function fmtPct(x: number | null | undefined, digits = 1) {
  if (x == null || Number.isNaN(x)) return "—";
  return `${(x * 100).toLocaleString("ru-RU", { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;
}

/** "2026-11-14" → "14.11.2026" */
export function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}.${m}.${y}`;
}

/** ISO with offset → "10.11.2026 16:41" in Tashkent time. */
export function fmtDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const dt = new Date(iso);
  return dt.toLocaleString("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Minutes → "7 мин" / "5 ч 25 мин" / "1 дн 3 ч". */
export function fmtInterval(min: number) {
  if (min < 60) return `${Math.round(min)} мин`;
  if (min < 60 * 24) {
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return m ? `${h} ч ${m} мин` : `${h} ч`;
  }
  const d = Math.floor(min / 1440);
  const h = Math.round((min % 1440) / 60);
  return h ? `${d} дн ${h} ч` : `${d} дн`;
}

export function fmtNum(x: number | null | undefined, digits = 3) {
  if (x == null) return "—";
  return x.toLocaleString("ru-RU", { maximumFractionDigits: digits });
}

/** Russian plural: plural(42, ["тендер", "тендера", "тендеров"]) → "тендера". */
export function plural(n: number, forms: [string, string, string]) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}
