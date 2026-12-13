const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const wibPartsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "numeric",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const decimalFmts = new Map<number, Intl.NumberFormat>();

/** Mengubah epoch detik/milidetik menjadi milidetik epoch; mengembalikan null jika tidak valid atau <= 0. */
export function toEpochMs(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n > 1e12 ? n : n * 1000;
}

/** Format desimal memakai koma Indonesia (id-ID). */
export function formatDecimalId(value: number, decimals: number): string {
  let fmt = decimalFmts.get(decimals);
  if (!fmt) {
    fmt = new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    decimalFmts.set(decimals, fmt);
  }
  return fmt.format(value);
}

/** Format waktu WIB "DD Mmm YYYY · HH:mm". */
export function formatShortWib(ms: number): string {
  if (!Number.isFinite(ms)) return "—";
  const parts = wibPartsFmt.formatToParts(new Date(ms));
  const map = new Map(parts.map((p) => [p.type, p.value]));
  const day = map.get("day") ?? "01";
  const monthIdx = Math.max(0, Math.min(11, Number(map.get("month") ?? "1") - 1));
  const year = map.get("year") ?? "1970";
  const hour = map.get("hour") === "24" ? "00" : (map.get("hour") ?? "00");
  const minute = map.get("minute") ?? "00";
  return `${day} ${SHORT_MONTHS[monthIdx]} ${year} · ${hour}:${minute}`;
}

/** Format waktu relatif dalam Bahasa Indonesia untuk footer kartu sensor & info pembaruan. */
export function formatRelativeWib(updatedAtMs: number, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - updatedAtMs);
  if (diffMs < 60_000) return "baru saja";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${formatShortWib(updatedAtMs)} WIB`;
}
