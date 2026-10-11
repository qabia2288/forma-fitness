let scope = "guest";
let generation = 0;
const listeners = new Set<() => void>();

export const getDataScope = () => scope;
export const getScopeGeneration = () => generation;
export function setDataScope(next: string) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(next)) throw new Error("Неверный аккаунт");
  if (scope !== next) { scope = next; generation++; }
}
export function scopedStorageKey(key: string) {
  return scope === "guest" ? key : `${key}:account:${scope}`;
}
export function guardScope<T>(update: (value: Partial<T>) => void) {
  const captured = generation;
  return (value: Partial<T>) => { if (generation === captured) update(value); };
}
export function onSessionInvalid(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function sessionInvalid() { listeners.forEach((listener) => listener()); }
