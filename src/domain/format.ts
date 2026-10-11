export type RussianPlural = [one: string, few: string, many: string];

/**
 * Returns the right Russian form for a count.
 * Forms can be full phrases, so screens keep their copy grammatical without
 * repeating modulo logic in every component.
 */
export function formatCount(value: number, forms: RussianPlural): string {
  const absolute = Math.abs(Math.trunc(value));
  const mod100 = absolute % 100;
  const mod10 = absolute % 10;
  const form = mod100 >= 11 && mod100 <= 14
    ? forms[2]
    : mod10 === 1
      ? forms[0]
      : mod10 >= 2 && mod10 <= 4
        ? forms[1]
        : forms[2];
  return `${value} ${form}`;
}

export function dayGreeting(hour = new Date().getHours()): string {
  if (hour < 5) return "Доброй ночи";
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
}
