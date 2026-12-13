"use client";

import { useMemo } from "react";
import {
  Activity,
  Beaker,
  Droplet,
  Droplets,
  FlaskConical,
  Sprout,
  Sun,
  Thermometer,
  Waves,
  type LucideIcon,
} from "lucide-react";
import type { Profile } from "@/lib/auth-context";
import {
  useGreenhouse,
  type LatestValues,
  type SlaveInfo,
} from "@/lib/use-greenhouse";
import { useNow } from "@/lib/commands";
import {
  formatDecimalId,
  formatRelativeWib,
  toEpochMs,
} from "@/lib/format-id";
import { useSparklines } from "@/lib/use-sparklines";
import { Badge, Banner } from "./ui/primitives";

const STALE_AFTER_MS = 60_000;

type SensorCardDef = {
  id: string;
  label: string;
  unit: string;
  decimals: number;
  icon: LucideIcon;
  keys: string[];
  scale?: number;
};

const IRRIGATION_CARDS: SensorCardDef[] = [
  {
    id: "soilMoist",
    label: "Kelembaban Tanah",
    unit: "%",
    decimals: 0,
    icon: Droplet,
    keys: ["soilMoist"],
    scale: 100,
  },
  {
    id: "waterLevel",
    label: "Level Air",
    unit: "%",
    decimals: 0,
    icon: Waves,
    keys: ["waterLevel"],
    scale: 100,
  },
  {
    id: "fertLevel",
    label: "Level Pupuk",
    unit: "%",
    decimals: 0,
    icon: FlaskConical,
    keys: ["fertLevel"],
    scale: 100,
  },
  {
    id: "soilPH",
    label: "pH Tanah",
    unit: "pH",
    decimals: 1,
    icon: Sprout,
    keys: ["soilPH"],
  },
  {
    id: "fertPH",
    label: "pH Pupuk",
    unit: "pH",
    decimals: 1,
    icon: Beaker,
    keys: ["fertPH"],
  },
  {
    id: "fertTDS",
    label: "TDS Pupuk",
    unit: "ppm",
    decimals: 0,
    icon: Activity,
    keys: ["fertTDS"],
  },
];

const FERT_TEMP_CARD: SensorCardDef = {
  id: "fertTemp",
  label: "Suhu Pupuk",
  unit: "°C",
  decimals: 1,
  icon: Thermometer,
  keys: ["fertTemp"],
};

const MISTING_CARDS: SensorCardDef[] = [
  {
    id: "airTemp",
    label: "Suhu Udara",
    unit: "°C",
    decimals: 1,
    icon: Thermometer,
    keys: ["airTemp", "temperature"],
  },
  {
    id: "airHum",
    label: "Kelembaban Udara",
    unit: "%",
    decimals: 1,
    icon: Droplets,
    keys: ["airHum", "humidity"],
  },
  {
    id: "uvIndex",
    label: "Indeks UV",
    unit: "UVI",
    decimals: 1,
    icon: Sun,
    keys: ["uvIndex", "uv"],
  },
];

type CardState = "loading" | "normal" | "stale" | "unreachable";

function readNumericField(
  values: LatestValues | null | undefined,
  keys: string[],
  scale = 1,
): number | null {
  if (!values) return null;
  for (const k of keys) {
    const raw = values[k];
    if (typeof raw === "number" && Number.isFinite(raw)) return raw * scale;
  }
  return null;
}

function readSeries(
  slaveSeries: Record<string, number[]> | undefined,
  keys: string[],
  scale = 1,
): number[] {
  if (!slaveSeries) return [];
  for (const k of keys) {
    const arr = slaveSeries[k];
    if (arr && arr.length >= 2) {
      return scale === 1 ? arr : arr.map((v) => v * scale);
    }
  }
  return [];
}

function deriveCardState(
  values: LatestValues | null | undefined,
  updatedAtMs: number | null,
  nowMs: number,
): CardState {
  if (values === undefined) return "loading";
  if (values === null || values.unreachable === true) return "unreachable";
  if (updatedAtMs !== null && nowMs - updatedAtMs > STALE_AFTER_MS) {
    return "stale";
  }
  return "normal";
}

function Sparkline({
  points,
  muted,
}: {
  points: number[];
  muted: boolean;
}) {
  if (points.length < 2) return null;

  const w = 220;
  const h = 56;
  const padY = 6;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;

  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * (w - 4) + 2;
    const y =
      max === min
        ? h / 2
        : h - padY - ((p - min) / span) * (h - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden
      className="h-14 w-full"
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={muted ? "text-status-stale" : "text-accent-default"}
        points={coords.join(" ")}
      />
    </svg>
  );
}

function SensorCard({
  def,
  values,
  seriesMap,
  nowMs,
}: {
  def: SensorCardDef;
  values: LatestValues | null | undefined;
  seriesMap: Record<string, number[]> | undefined;
  nowMs: number;
}) {
  const Icon = def.icon;
  const updatedAtMs = toEpochMs(values?.updatedAt);
  const state = deriveCardState(values, updatedAtMs, nowMs);
  const numericVal = readNumericField(values, def.keys, def.scale ?? 1);
  const points = readSeries(seriesMap, def.keys, def.scale ?? 1);

  if (state === "loading") {
    return (
      <article className="flex min-h-[200px] flex-col justify-between gap-4 rounded-lg border border-border-default bg-surface-card p-6">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-md bg-surface-muted animate-isurf-pulse" />
          <div className="h-5 w-36 rounded-sm bg-border-default animate-isurf-pulse" />
        </div>
        <div className="flex items-center gap-6">
          <div className="h-10 w-[120px] shrink-0 rounded-sm bg-border-default animate-isurf-pulse" />
          <div className="h-14 flex-1 rounded-sm bg-surface-muted animate-isurf-pulse" />
        </div>
        <div className="h-3 w-40 rounded-sm bg-border-default animate-isurf-pulse" />
      </article>
    );
  }

  const cardBorder =
    state === "unreachable"
      ? "border-status-danger"
      : state === "stale"
        ? "border-status-warn"
        : "border-border-default";

  const iconBoxCls =
    state === "normal"
      ? "bg-accent-subtle text-accent-default"
      : "bg-surface-muted text-text-secondary opacity-50";

  const valueText =
    numericVal === null
      ? "—"
      : formatDecimalId(
          numericVal,
          def.id === "airHum" && Number.isInteger(numericVal) ? 0 : def.decimals,
        );

  const footerText =
    state === "unreachable"
      ? updatedAtMs !== null
        ? `Terakhir terbaca ${formatRelativeWib(updatedAtMs, nowMs)}`
        : "Belum pernah terbaca"
      : updatedAtMs !== null
        ? `Diperbarui ${formatRelativeWib(updatedAtMs, nowMs)}`
        : "Menunggu pembaruan";

  const footerCls =
    state === "unreachable"
      ? "text-status-danger"
      : state === "stale"
        ? "text-status-warn"
        : "text-text-muted";

  return (
    <article
      className={`flex min-h-[200px] flex-col justify-between gap-4 rounded-lg border bg-surface-card p-6 ${cardBorder}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`grid size-10 shrink-0 place-items-center rounded-md ${iconBoxCls}`}
          >
            <Icon aria-hidden className="size-6" />
          </div>
          <h3 className="truncate type-body text-text-secondary">
            {def.label}
          </h3>
        </div>
        {state === "stale" && <Badge tone="warn">Data lama</Badge>}
        {state === "unreachable" && (
          <Badge tone="danger">Tidak terjangkau</Badge>
        )}
      </div>

      <div className="flex items-center gap-6">
        <div className="flex w-40 shrink-0 items-baseline gap-1">
          <span
            className={`type-metric tabular-nums ${
              state === "normal" ? "text-text-primary" : "text-text-muted"
            }`}
          >
            {valueText}
          </span>
          <span className="type-body text-text-secondary">{def.unit}</span>
        </div>
        <div className="min-w-0 flex-1">
          <Sparkline points={points} muted={state !== "normal"} />
        </div>
      </div>

      <p className={`type-caption ${footerCls}`}>{footerText}</p>
    </article>
  );
}

function SlaveSection({
  title,
  subtitle,
  cards,
  slave,
  values,
  seriesMap,
  nowMs,
}: {
  title: string;
  subtitle: string;
  cards: SensorCardDef[];
  slave: SlaveInfo | null;
  values: LatestValues | null | undefined;
  seriesMap: Record<string, number[]> | undefined;
  nowMs: number;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="type-title text-text-primary">{title}</h2>
        <p className="type-small text-text-muted">{subtitle}</p>
      </div>

      {!slave ? (
        <div className="rounded-lg border border-border-default bg-surface-card p-6">
          <p className="type-small text-text-muted">
            Blok ini belum memiliki slave {title.toLowerCase()}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {cards.map((def) => (
            <SensorCard
              key={`${slave.id}-${def.id}`}
              def={def}
              values={values}
              seriesMap={seriesMap}
              nowMs={nowMs}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function GreenhousePanel({ profile }: { profile: Profile }) {
  const { structure, latest, error } = useGreenhouse(profile);
  const nowMs = useNow(30_000);

  const slaveIds = useMemo(() => {
    if (!structure) return [];
    return [
      ...new Set(
        [
          ...structure.blocks.map((b) => b.slave?.id),
          structure.misting.id,
        ].filter((id): id is string => !!id),
      ),
    ];
  }, [structure]);

  const sparklines = useSparklines(slaveIds);

  const primaryBlock = structure?.blocks[0];
  const blockChip =
    primaryBlock && primaryBlock.plant
      ? `${primaryBlock.id} · ${primaryBlock.plant}`
      : (primaryBlock?.id ?? profile.block);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="type-display text-text-primary">Pemantauan</h1>
          <p className="type-body text-text-secondary">
            Data terkini dari slave irigasi dan misting.
          </p>
        </div>
        {blockChip && (
          <span className="inline-flex items-center rounded-sm border border-border-default bg-surface-card px-3 py-1.5 type-small text-text-secondary">
            {blockChip}
          </span>
        )}
      </div>

      {error && (
        <Banner
          tone="danger"
          title="Gagal membaca data sensor"
          description={error}
        />
      )}

      {!structure && !error && (
        <div className="space-y-8">
          <SlaveSection
            title="Irigasi"
            subtitle="Memuat perangkat irigasi…"
            cards={IRRIGATION_CARDS}
            slave={{ id: "loading-irr", slaveType: "irrigation" }}
            values={undefined}
            seriesMap={undefined}
            nowMs={nowMs}
          />
          <SlaveSection
            title="Misting"
            subtitle="Memuat perangkat misting…"
            cards={MISTING_CARDS}
            slave={{ id: "loading-mist", slaveType: "misting" }}
            values={undefined}
            seriesMap={undefined}
            nowMs={nowMs}
          />
        </div>
      )}

      {structure && (
        <div className="space-y-8">
          {structure.blocks.length === 0 && (
            <Banner
              tone="warn"
              title="Belum ada blok"
              description="Tidak ada blok yang dapat diakses untuk akun ini."
            />
          )}

          {structure.blocks.map((b) => {
            const values = b.slave ? latest[b.slave.id] : undefined;
            const hasFertTemp =
              values !== null &&
              values !== undefined &&
              typeof values.fertTemp === "number";
            const cards = hasFertTemp
              ? [...IRRIGATION_CARDS, FERT_TEMP_CARD]
              : IRRIGATION_CARDS;

            return (
              <SlaveSection
                key={b.id}
                title="Irigasi"
                subtitle={
                  b.slave
                    ? `Slave irigasi · ${b.id} (${b.slave.id})`
                    : `Slave irigasi · ${b.id}`
                }
                cards={cards}
                slave={b.slave}
                values={values}
                seriesMap={b.slave ? sparklines[b.slave.id] : undefined}
                nowMs={nowMs}
              />
            );
          })}

          <SlaveSection
            title="Misting"
            subtitle={`Slave misting · Umum (${structure.misting.id})`}
            cards={MISTING_CARDS}
            slave={structure.misting}
            values={latest[structure.misting.id]}
            seriesMap={sparklines[structure.misting.id]}
            nowMs={nowMs}
          />
        </div>
      )}
    </>
  );
}
