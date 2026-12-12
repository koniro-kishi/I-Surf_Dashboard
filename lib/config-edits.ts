"use client";

import { useEffect, useState } from "react";
import {
  limitToLast,
  onValue,
  orderByKey,
  push,
  query,
  ref,
  serverTimestamp,
} from "firebase/database";
import { auth, db } from "./firebase";
import { COMMAND_STALE_MS, useNow } from "./commands";

export type EditStatus = "waiting" | "transferring" | "sent" | "done" | "failed";
/** { "07:00": "07:30" }: key = mulai, value = selesai (boleh "24:00"), WIB. */
export type ScheduleMap = Record<string, string>;

export type Configuration = {
  schedules?: ScheduleMap; // irigasi; tidak ada = tidak ada jadwal
  humMin?: number; // misting
  humMax?: number;
  updatedAt?: number; // ms epoch, ditulis master
};

export type ConfigEdit = {
  id: string;
  cmdStatus: EditStatus;
  createdAt: number; // ms epoch (server)
  by: string;
  failReason?: string;
  schedules?: ScheduleMap;
  humMin?: number;
  humMax?: number;
};

export type NewConfigEdit =
  | { kind: "irrigation"; schedules: ScheduleMap }
  | { kind: "misting"; humMin: number; humMax: number };

export const MAX_SCHEDULES = 8;
export const HUM_MIN_GAP = 5;
const IN_FLIGHT: EditStatus[] = ["waiting", "transferring", "sent"];
const EDITS_WINDOW = 5;

/* ---------- tulis ---------- */

export async function createConfigEdit(slaveId: string, edit: NewConfigEdit) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Belum masuk.");
  const base = {
    cmdStatus: "waiting",
    by: uid,
    createdAt: serverTimestamp(),
  };
  // Map kosong tidak bisa disimpan di RTDB: tanpa `schedules` = daftar kosong.
  const payload =
    edit.kind === "irrigation"
      ? {
          ...base,
          ...(Object.keys(edit.schedules).length > 0
            ? { schedules: edit.schedules }
            : {}),
        }
      : { ...base, humMin: edit.humMin, humMax: edit.humMax };
  await push(ref(db, `configEdits/${slaveId}`), payload);
}

/* ---------- waktu & validasi (murni, tanpa React) ---------- */

export type ScheduleItem = { start: number; end: number }; // menit dalam hari, end maks 1440

/** "H:MM"/"HH:MM" -> menit. "24:00" hanya sah sebagai waktu selesai. null jika tidak valid. */
export function parseTime(raw: string, isEnd: boolean): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59) return null;
  if (h === 24) return isEnd && min === 0 ? 1440 : null;
  return h > 23 ? null : h * 60 + min;
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} menit`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} menit`;
}

/** Map RTDB -> daftar terurut menurut waktu mulai. Entri rusak dibuang. */
export function toItems(map: ScheduleMap | undefined): ScheduleItem[] {
  const out: ScheduleItem[] = [];
  for (const [k, v] of Object.entries(map ?? {})) {
    const start = parseTime(k, false);
    const end = typeof v === "string" ? parseTime(v, true) : null;
    if (start !== null && end !== null && end > start) out.push({ start, end });
  }
  return out.sort((a, b) => a.start - b.start);
}

export function toMap(items: ScheduleItem[]): ScheduleMap {
  const out: ScheduleMap = {};
  for (const i of items) out[formatTime(i.start)] = formatTime(i.end);
  return out;
}

/** `others` = jadwal lain (tanpa jadwal yang sedang diubah). */
export function checkSchedule(
  startRaw: string,
  endRaw: string,
  others: ScheduleItem[],
): { error: string } | { item: ScheduleItem } {
  const start = parseTime(startRaw, false);
  const end = parseTime(endRaw, true);
  if (start === null) return { error: "Waktu mulai tidak valid. Gunakan format HH:MM (00:00–23:59)." };
  if (end === null) return { error: "Waktu selesai tidak valid. Gunakan format HH:MM (maksimum 24:00)." };
  if (end <= start) return { error: "Waktu selesai harus setelah waktu mulai (tidak boleh melewati tengah malam)." };
  if (others.length >= MAX_SCHEDULES) return { error: `Maksimum ${MAX_SCHEDULES} jadwal.` };
  // Menempel (selesai = mulai berikutnya) boleh; slave hanya membuang yang benar-benar tumpang tindih.
  const clash = others.find((o) => start < o.end && o.start < end);
  if (clash)
    return { error: `Tumpang tindih dengan jadwal ${formatTime(clash.start)}–${formatTime(clash.end)}.` };
  return { item: { start, end } };
}

export function checkHumidity(
  minRaw: string,
  maxRaw: string,
): { error: string } | { humMin: number; humMax: number } {
  const re = /^\d{1,3}$/;
  if (!re.test(minRaw.trim()) || !re.test(maxRaw.trim()))
    return { error: "Isi kedua batas dengan bilangan bulat." };
  const humMin = Number(minRaw);
  const humMax = Number(maxRaw);
  if (humMin > 100 || humMax > 100) return { error: "Nilai harus 0–100." };
  if (humMax - humMin < HUM_MIN_GAP)
    return { error: `Maksimum harus minimal ${HUM_MIN_GAP} poin di atas minimum.` };
  return { humMin, humMax };
}

/* ---------- baca ---------- */

/** Konfigurasi yang benar-benar aktif di slave (ditulis master). */
export function useConfiguration(slaveId: string) {
  const [data, setData] = useState<{
    slaveId: string;
    value: Configuration | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return onValue(
      ref(db, `slaves/${slaveId}/configuration`),
      (snap) => {
        setData({ slaveId, value: snap.val() });
        setError(null);
      },
      (err) => setError(`slaves/${slaveId}/configuration: ${err.message}`),
    );
  }, [slaveId]);

  const ready = data !== null && data.slaveId === slaveId;
  return { configuration: ready ? data.value : null, ready, error };
}

export function isEditStale(e: ConfigEdit, now: number) {
  return IN_FLIGHT.includes(e.cmdStatus) && now - e.createdAt > COMMAND_STALE_MS;
}

/** Edit terbaru satu slave (terbaru dulu) + status penguncian. */
export function useConfigEdits(slaveId: string) {
  const [data, setData] = useState<{
    slaveId: string;
    list: ConfigEdit[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(30_000);

  useEffect(() => {
    const q = query(
      ref(db, `configEdits/${slaveId}`),
      orderByKey(),
      limitToLast(EDITS_WINDOW),
    );
    return onValue(
      q,
      (snap) => {
        const list: ConfigEdit[] = [];
        snap.forEach((child) => {
          list.push({ id: child.key as string, ...child.val() });
        });
        setData({ slaveId, list: list.reverse() });
        setError(null);
      },
      (err) => setError(`configEdits/${slaveId}: ${err.message}`),
    );
  }, [slaveId]);

  const ready = data !== null && data.slaveId === slaveId;
  const edits = ready ? data.list : [];
  const latest = edits[0];
  const busy =
    !!latest &&
    IN_FLIGHT.includes(latest.cmdStatus) &&
    now - latest.createdAt <= COMMAND_STALE_MS;

  return { edits, ready, busy, now, error };
}
