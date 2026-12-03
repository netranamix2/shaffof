import type { AlertItem } from "@/lib/types";

/** "g_39" → "39" (the API id stays visible, small and muted, next to the human name). */
export const groupNumber = (id: string) => id.replace(/^g_?/i, "");

/** "Сурхандарьинская область" → "Сурхандарьинская обл." */
export const shortRegion = (r: string) => r.replace(/\s*область$/i, " обл.").replace(/^город\s+/i, "г. ");

function mode(xs: string[]) {
  const m = new Map<string, number>();
  for (const x of xs) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ru"))[0]?.[0];
}

/**
 * Category and region a group mostly works in, from the feed cases it won.
 * Only what the alerts already say; undefined when the group has no cases in the feed.
 */
export function groupProfile(items: AlertItem[]) {
  return { category: mode(items.map((a) => a.category)), region: mode(items.map((a) => a.region)) };
}

/** «Группа 39 · Продукты питания · Сурхандарьинская обл.» */
export function groupTitle(id: string, items: AlertItem[]) {
  const p = groupProfile(items);
  return [`Группа ${groupNumber(id)}`, p.category, p.region && shortRegion(p.region)].filter(Boolean).join(" · ");
}

/** Letter avatars for members: masked names never show, so members are А, Б, В… in a fixed order. */
export const memberLetter = (i: number) => "АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ"[i] ?? String(i + 1);
