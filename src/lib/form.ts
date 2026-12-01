export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function strOrNull(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  return v === "" ? null : v;
}

export function numOrNull(fd: FormData, key: string): number | null {
  const v = str(fd, key).replace(/,/g, "");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function intOrNull(fd: FormData, key: string): number | null {
  const n = numOrNull(fd, key);
  return n === null ? null : Math.round(n);
}

export function boolValue(fd: FormData, key: string): boolean {
  const v = str(fd, key).toLowerCase();
  return v === "on" || v === "true" || v === "1";
}

export function dateValue(fd: FormData, key: string): string {
  const v = str(fd, key);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
}

export function timeOrNull(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  if (!/^\d{2}:\d{2}$/.test(v)) return null;
  return `${v}:00`;
}

export function pick<T extends string>(
  fd: FormData,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const v = str(fd, key) as T;
  return allowed.includes(v) ? v : fallback;
}
