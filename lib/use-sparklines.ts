"use client";

import { useEffect, useState } from "react";
import { get, limitToLast, orderByKey, query, ref } from "firebase/database";
import { db } from "./firebase";

export type SlaveSparklines = Record<string, Record<string, number[]>>;

const SPARKLINE_POINTS = 30;

/** Membaca ~30 titik terakhir history/{slaveId} secara read-only untuk sparkline kartu sensor. */
export function useSparklines(slaveIds: string[]): SlaveSparklines {
  const [bySlave, setBySlave] = useState<SlaveSparklines>({});
  const key = slaveIds.join("|");

  useEffect(() => {
    if (!key) return;
    const ids = key.split("|").filter(Boolean);
    let cancelled = false;

    Promise.all(
      ids.map(async (id): Promise<[string, Record<string, number[]>]> => {
        try {
          const q = query(
            ref(db, `history/${id}`),
            orderByKey(),
            limitToLast(SPARKLINE_POINTS),
          );
          const snap = await get(q);
          const series: Record<string, number[]> = {};
          snap.forEach((child) => {
            const val = child.val();
            if (!val || typeof val !== "object") return;
            for (const [k, raw] of Object.entries(val as Record<string, unknown>)) {
              if (k === "n") continue;
              if (typeof raw === "number" && Number.isFinite(raw)) {
                (series[k] ??= []).push(raw);
              }
            }
          });
          return [id, series];
        } catch {
          // Kegagalan baca history tidak boleh mengganggu kartu pemantauan utama.
          return [id, {}];
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      setBySlave(Object.fromEntries(entries));
    });

    return () => {
      cancelled = true;
    };
  }, [key]);

  return bySlave;
}
