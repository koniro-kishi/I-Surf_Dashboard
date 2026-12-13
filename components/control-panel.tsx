"use client";

import { useEffect, useMemo, useState } from "react";
import { limitToLast, onValue, orderByKey, query, ref } from "firebase/database";
import { Droplet, Droplets, Inbox } from "lucide-react";
import type { Profile } from "@/lib/auth-context";
import { db } from "@/lib/firebase";
import {
  useGreenhouse,
  type LatestValues,
  type SlaveInfo,
} from "@/lib/use-greenhouse";
import {
  createCommand,
  isStale,
  useCommands,
  useNow,
  type Command,
  type NewCommand,
  type Reservoir,
} from "@/lib/commands";
import {
  formatRelativeWib,
  formatShortWib,
  toEpochMs,
} from "@/lib/format-id";
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Stepper,
  type BadgeTone,
  type StepItem,
} from "./ui/primitives";

type CommandRow = Command & { slaveId: string; targetLabel: string };

const CMD_LABEL: Record<Command["cmdType"], string> = {
  timed_instant: "Nyalakan pompa",
  deactivation: "Tahan pompa sementara",
  instant_change: "Ganti sumber irigasi",
};

function describeCommand(c: CommandRow): string {
  if (c.cmdType === "instant_change") {
    return `Ganti sumber ke ${c.reservoir === "fert" ? "fertigasi" : "air biasa"}`;
  }
  return c.targetLabel === "Slave misting" && c.cmdType === "timed_instant"
    ? "Nyalakan misting"
    : c.targetLabel === "Slave misting" && c.cmdType === "deactivation"
      ? "Tahan misting sementara"
      : CMD_LABEL[c.cmdType];
}

function commandSteps(c: Command, now: number): StepItem[] {
  const stale = isStale(c, now);
  if (c.cmdStatus === "failed" || stale) {
    return [
      { label: "Dikirim", state: "complete" },
      { label: "Diterima master", state: "complete" },
      {
        label: stale ? "Kedaluwarsa" : "Gagal",
        state: "failed",
        current: true,
      },
    ];
  }
  if (c.cmdStatus === "done") {
    return [
      { label: "Dikirim", state: "complete" },
      { label: "Diterima master", state: "complete" },
      { label: "Dikonfirmasi", state: "complete", current: true },
    ];
  }
  if (c.cmdStatus === "transferring" || c.cmdStatus === "sent") {
    return [
      { label: "Dikirim", state: "complete" },
      {
        label: c.cmdStatus === "sent" ? "Diterima slave" : "Diterima master",
        state: "complete",
        current: true,
      },
      { label: "Dikonfirmasi", state: "pending" },
    ];
  }
  // waiting
  return [
    { label: "Dikirim", state: "complete", current: true },
    { label: "Diterima master", state: "pending" },
    { label: "Dikonfirmasi", state: "pending" },
  ];
}

function derivePanelBadge(values: LatestValues | null | undefined): {
  tone: BadgeTone;
  label: string;
  unreachable: boolean;
} {
  if (values === undefined) {
    return { tone: "neutral", label: "Memuat", unreachable: false };
  }
  if (values === null || values.unreachable === true) {
    return { tone: "danger", label: "Tidak terjangkau", unreachable: true };
  }
  if (values.isPumpActive === true) {
    return { tone: "ok", label: "Pompa menyala", unreachable: false };
  }
  if (values.isPumpActive === false) {
    return { tone: "neutral", label: "Pompa mati", unreachable: false };
  }
  return { tone: "ok", label: "Terhubung", unreachable: false };
}

function SlaveControlCard({
  title,
  subtitle,
  kind,
  slave,
  values,
  nowMs,
}: {
  title: string;
  subtitle: string;
  kind: "irrigation" | "misting";
  slave: SlaveInfo;
  values: LatestValues | null | undefined;
  nowMs: number;
}) {
  const { commands, ready, pumpBusy, reservoirBusy, error } = useCommands(
    slave.id,
  );
  const [sendingKind, setSendingKind] = useState<NewCommand["cmdType"] | null>(
    null,
  );
  const [sendError, setSendError] = useState<string | null>(null);

  async function send(cmd: NewCommand) {
    setSendingKind(cmd.cmdType);
    setSendError(null);
    try {
      await createCommand(slave.id, cmd);
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e));
    } finally {
      setSendingKind(null);
    }
  }

  const badge = derivePanelBadge(values);
  const updatedAtMs = toEpochMs(values?.updatedAt);
  const sending = sendingKind !== null;
  const latestPumpCmd = commands.find((c) => c.cmdType !== "instant_change");
  const pumpPendingStart =
    sendingKind === "timed_instant" ||
    (pumpBusy && latestPumpCmd?.cmdType === "timed_instant");
  const pumpPendingStop =
    sendingKind === "deactivation" ||
    (pumpBusy && latestPumpCmd?.cmdType === "deactivation");

  const pumpDisabled =
    !ready || pumpBusy || sending || badge.unreachable;
  const reservoirDisabled =
    !ready || reservoirBusy || sending || badge.unreachable;

  const rawMode = String(values?.useReservoir ?? "").toLowerCase();
  const currentReservoir: Reservoir | null =
    rawMode === "water" || rawMode === "fert" ? rawMode : null;

  const Icon = kind === "irrigation" ? Droplet : Droplets;

  return (
    <section className="flex flex-col justify-between gap-5 rounded-lg border border-border-default bg-surface-card p-6">
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-md bg-accent-subtle text-accent-default">
              <Icon aria-hidden className="size-6" />
            </div>
            <div className="min-w-0">
              <h2 className="type-title text-text-primary">{title}</h2>
              <p className="truncate type-small text-text-muted">{subtitle}</p>
            </div>
          </div>
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>

        <div className="space-y-3 rounded-md bg-surface-muted p-4 type-small">
          {slave.slaveType === "irrigation" ? (
            <div className="flex items-center justify-between gap-4">
              <span className="text-text-secondary">Sumber irigasi</span>
              <span className="text-text-primary">
                {currentReservoir === "fert"
                  ? "Fertigasi"
                  : currentReservoir === "water"
                    ? "Air biasa"
                    : "Belum dilaporkan"}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <span className="text-text-secondary">Status perangkat</span>
              <span className="text-text-primary">
                {badge.unreachable
                  ? "Tidak terjangkau"
                  : updatedAtMs !== null
                    ? `Diperbarui ${formatRelativeWib(updatedAtMs, nowMs)}`
                    : "Menunggu data"}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4">
            <span className="text-text-secondary">Durasi</span>
            <span className="text-text-primary">
              Otomatis (ditentukan slave)
            </span>
          </div>

          {slave.slaveType === "irrigation" && updatedAtMs !== null && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-text-secondary">Pembaruan terakhir</span>
              <span className="text-text-primary">
                {formatRelativeWib(updatedAtMs, nowMs)}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button
            type="button"
            variant="primary"
            disabled={pumpDisabled}
            pending={pumpPendingStart}
            pendingLabel={
              kind === "misting" ? "Menyalakan…" : "Menyalakan pompa…"
            }
            onClick={() => send({ cmdType: "timed_instant", actuator: "pump" })}
          >
            {kind === "misting" ? "Nyalakan misting" : "Nyalakan pompa"}
          </Button>

          <Button
            type="button"
            variant={kind === "irrigation" ? "danger" : "secondary"}
            disabled={pumpDisabled}
            pending={pumpPendingStop}
            pendingLabel="Menahan…"
            onClick={() => send({ cmdType: "deactivation" })}
          >
            {kind === "misting"
              ? "Tahan misting sementara"
              : "Tahan pompa sementara"}
          </Button>
        </div>

        {slave.slaveType === "irrigation" && (
          <div className="space-y-2">
            <p className="type-small text-text-secondary">
              Pilih sumber irigasi
              {reservoirBusy && " · Menunggu konfirmasi slave…"}
            </p>
            <div
              role="radiogroup"
              aria-label="Sumber irigasi"
              className="grid grid-cols-2 gap-1 rounded-md border border-border-default bg-surface-card p-1"
            >
              {(
                [
                  ["water", "Air biasa"],
                  ["fert", "Fertigasi"],
                ] as const
              ).map(([value, label]) => {
                const isActive = currentReservoir === value;
                const locked = isActive || reservoirDisabled;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    disabled={locked}
                    onClick={() =>
                      send({ cmdType: "instant_change", reservoir: value })
                    }
                    className={`min-h-11 rounded-sm px-4 py-2.5 type-small transition-colors ${
                      isActive
                        ? "bg-accent-default text-text-on-accent cursor-default"
                        : locked
                          ? "bg-surface-muted text-text-muted cursor-not-allowed"
                          : "bg-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(error || sendError) && (
          <p role="alert" className="type-small text-status-danger">
            {error ?? sendError}
          </p>
        )}
      </div>

      <p className="type-caption text-text-muted">
        Durasi siklus ditentukan langsung oleh firmware slave.
        {slave.slaveType === "irrigation" &&
          " Tombol sumber yang sedang aktif dinonaktifkan untuk mencegah perintah ganda."}
      </p>
    </section>
  );
}

function RecentCommandsPanel({
  targets,
  nowMs,
}: {
  targets: { slaveId: string; label: string }[];
  nowMs: number;
}) {
  const [bySlave, setBySlave] = useState<Record<string, CommandRow[]>>({});
  const [loadedSlaves, setLoadedSlaves] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const targetsKey = targets.map((t) => `${t.slaveId}:${t.label}`).join("|");

  useEffect(() => {
    if (!targetsKey) return;
    const list = targetsKey
      .split("|")
      .filter(Boolean)
      .map((pair) => {
        const [slaveId, label] = pair.split(":");
        return { slaveId, label };
      });

    const unsubscribers = list.map(({ slaveId, label }) => {
      const q = query(
        ref(db, `commands/${slaveId}`),
        orderByKey(),
        limitToLast(10),
      );
      return onValue(
        q,
        (snap) => {
          const rows: CommandRow[] = [];
          snap.forEach((child) => {
            rows.push({
              id: child.key as string,
              slaveId,
              targetLabel: label,
              ...child.val(),
            });
          });
          setBySlave((prev) => ({ ...prev, [slaveId]: rows }));
          setLoadedSlaves((prev) => ({ ...prev, [slaveId]: true }));
          setError(null);
        },
        (err) => setError(`commands/${slaveId}: ${err.message}`),
      );
    });

    return () => unsubscribers.forEach((u) => u());
  }, [targetsKey]);

  const ready = targets.every((t) => loadedSlaves[t.slaveId]);

  const rows = useMemo(() => {
    const merged: CommandRow[] = [];
    for (const t of targets) {
      merged.push(...(bySlave[t.slaveId] ?? []));
    }
    return merged
      .sort((a, b) => (toEpochMs(b.createdAt) ?? 0) - (toEpochMs(a.createdAt) ?? 0))
      .slice(0, 8);
  }, [targets, bySlave]);

  return (
    <section className="overflow-hidden rounded-lg border border-border-default bg-surface-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-default px-6 py-5">
        <h2 className="type-title text-text-primary">Perintah terbaru</h2>
        <p className="type-small text-text-muted">
          Status diperbarui otomatis dari master
        </p>
      </div>

      {error && (
        <div className="p-6">
          <Banner tone="danger" title="Gagal memuat riwayat perintah" description={error} />
        </div>
      )}

      {!ready && !error ? (
        <div className="space-y-3 p-6">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-10 w-full rounded-sm bg-surface-muted animate-isurf-pulse"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Belum ada perintah"
          description="Perintah yang Anda kirim akan muncul di sini beserta status pengirimannya."
        />
      ) : (
        <>
          {/* Tabel desktop */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border-default bg-surface-muted type-small text-text-secondary">
                  <th scope="col" className="w-[200px] px-6 py-3 font-normal">
                    Waktu (WIB)
                  </th>
                  <th scope="col" className="w-[250px] px-6 py-3 font-normal">
                    Perintah
                  </th>
                  <th scope="col" className="w-[180px] px-6 py-3 font-normal">
                    Target
                  </th>
                  <th scope="col" className="px-6 py-3 font-normal">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const createdMs = toEpochMs(c.createdAt);
                  return (
                    <tr
                      key={`${c.slaveId}-${c.id}`}
                      className="border-b border-border-default last:border-b-0 type-small text-text-primary"
                    >
                      <td className="px-6 py-3 tabular-nums text-text-secondary">
                        {createdMs !== null ? formatShortWib(createdMs) : "—"}
                      </td>
                      <td className="px-6 py-3">{describeCommand(c)}</td>
                      <td className="px-6 py-3 text-text-secondary">
                        {c.targetLabel}
                      </td>
                      <td className="px-6 py-3">
                        <Stepper steps={commandSteps(c, nowMs)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Kartu bertumpuk untuk mobile */}
          <ul className="divide-y divide-border-default md:hidden">
            {rows.map((c) => {
              const createdMs = toEpochMs(c.createdAt);
              return (
                <li key={`${c.slaveId}-${c.id}`} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="type-body text-text-primary">
                        {describeCommand(c)}
                      </p>
                      <p className="type-caption text-text-muted">
                        {c.targetLabel} ·{" "}
                        {createdMs !== null ? formatShortWib(createdMs) : "—"} WIB
                      </p>
                    </div>
                  </div>
                  <Stepper steps={commandSteps(c, nowMs)} />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

export default function ControlPanel({ profile }: { profile: Profile }) {
  const { structure, latest, error } = useGreenhouse(profile);
  const nowMs = useNow(30_000);

  const primaryBlock = structure?.blocks[0];
  const blockChip =
    primaryBlock && primaryBlock.plant
      ? `${primaryBlock.id} · ${primaryBlock.plant}`
      : (primaryBlock?.id ?? profile.block);

  const commandTargets = useMemo(() => {
    if (!structure) return [];
    const seen = new Set<string>();
    const list: { slaveId: string; label: string }[] = [];
    for (const b of structure.blocks) {
      if (b.slave && !seen.has(b.slave.id)) {
        seen.add(b.slave.id);
        list.push({ slaveId: b.slave.id, label: "Slave irigasi" });
      }
    }
    if (!seen.has(structure.misting.id)) {
      list.push({ slaveId: structure.misting.id, label: "Slave misting" });
    }
    return list;
  }, [structure]);

  const allUnreachable = useMemo(() => {
    if (!structure || commandTargets.length === 0) return false;
    return commandTargets.every((t) => {
      const v = latest[t.slaveId];
      return v === null || v?.unreachable === true;
    });
  }, [structure, commandTargets, latest]);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="type-display text-text-primary">Kontrol</h1>
          <p className="type-body text-text-secondary">
            Kendalikan pompa irigasi, sumber irigasi, dan misting secara manual.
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
          title="Gagal membaca data kontrol"
          description={error}
        />
      )}

      {allUnreachable && (
        <Banner
          tone="danger"
          title="Master tidak terhubung"
          description="Perintah tidak dapat dikirim sampai master kembali daring. Status yang tampil mungkin sudah tidak akurat."
        />
      )}

      {!structure && !error && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-72 rounded-lg border border-border-default bg-surface-card p-6"
            >
              <div className="h-full rounded-md bg-surface-muted animate-isurf-pulse" />
            </div>
          ))}
        </div>
      )}

      {structure && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
            {structure.blocks.map((b) =>
              b.slave ? (
                <SlaveControlCard
                  key={b.id}
                  title="Irigasi"
                  subtitle={`Slave irigasi · ${b.id} (${b.slave.id})`}
                  kind="irrigation"
                  slave={b.slave}
                  values={latest[b.slave.id]}
                  nowMs={nowMs}
                />
              ) : (
                <section
                  key={b.id}
                  className="rounded-lg border border-border-default bg-surface-card p-6"
                >
                  <h2 className="type-title text-text-primary">Irigasi</h2>
                  <p className="mt-2 type-small text-text-muted">
                    Blok {b.id} belum memiliki slave.
                  </p>
                </section>
              ),
            )}

            <SlaveControlCard
              title="Misting"
              subtitle={`Slave misting · Umum (${structure.misting.id})`}
              kind="misting"
              slave={structure.misting}
              values={latest[structure.misting.id]}
              nowMs={nowMs}
            />
          </div>

          <RecentCommandsPanel targets={commandTargets} nowMs={nowMs} />
        </div>
      )}
    </>
  );
}
