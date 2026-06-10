export function normalizeCompactLocationCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.includes("-")) return trimmed;
  const m = trimmed.match(/^([A-Za-z0-9]+?)(\d{2})(\d{2})(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}-${m[4]}`;
  return trimmed;
}

export function compactLocationCode(code: string): string {
  return code.replace(/-/g, "").toUpperCase();
}

export function locationInputMatches(storedCode: string, input: string): boolean {
  const normalized = normalizeCompactLocationCode(input).toUpperCase();
  const stored = storedCode.toUpperCase();
  if (stored === normalized) return true;
  if (compactLocationCode(stored) === compactLocationCode(input)) return true;
  if (stored.endsWith(normalized)) return true;
  const storedShort = stored.split("-").slice(-4).join("-");
  return storedShort === normalized;
}

export function resolveLocationByInput<T extends { id: string; code: string }>(
  locations: T[],
  input: string,
): T | undefined {
  const trimmed = input.trim();
  if (!trimmed) return undefined;
  return locations.find(
    (l) => l.id === trimmed || locationInputMatches(l.code, trimmed),
  );
}

export function buildFullLocationCode(
  regionCode: string,
  warehouseCode: string,
  raw: string,
): string {
  const normalized = normalizeCompactLocationCode(raw);
  if (normalized.includes("-") && normalized.split("-").length >= 4) {
    const prefix = `${regionCode}${warehouseCode}-`;
    if (normalized.startsWith(prefix) || /^[A-Z]{2,}[A-Z0-9]*-/i.test(normalized)) {
      return normalized;
    }
    return `${prefix}${normalized}`;
  }
  return normalized;
}

export type LocationStatusLabel = "启用" | "block";

export function formatLocationShort(
  compartmentCode: string,
  aisle?: string | null,
  bay?: string | null,
  level?: string | null,
  fullCode?: string,
): string {
  if (aisle && bay && level) {
    return `${compartmentCode}-${aisle}-${bay}-${level}`;
  }
  const parts = (fullCode ?? "").split("-");
  if (parts.length >= 4) {
    const comp = parts[parts.length - 4];
    const a = parts[parts.length - 3];
    const b = parts[parts.length - 2];
    const l = parts[parts.length - 1];
    return `${comp}-${a}-${b}-${l}`;
  }
  return fullCode ?? "";
}

export function getLocationStatusLabel(isActive?: boolean, isLocked?: boolean): LocationStatusLabel {
  if (isLocked || isActive === false) return "block";
  return "启用";
}

export function locationStatusToFields(status: LocationStatusLabel): { isActive: boolean; isLocked: boolean } {
  if (status === "block") return { isActive: true, isLocked: true };
  return { isActive: true, isLocked: false };
}
