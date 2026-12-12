"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import type { Profile } from "@/lib/auth-context";
import { useGreenhouse, type SlaveInfo } from "@/lib/use-greenhouse";
import { formatInstantTime } from "@/lib/history-format";
import {
  MAX_SCHEDULES,
  checkHumidity,
  checkSchedule,
  createConfigEdit,
  formatDuration,
  formatTime,
  isEditStale,
  parseTime,
  toItems,
  toMap,
  useConfigEdits,
  useConfiguration,
  type ConfigEdit,
  type EditStatus,
  type ScheduleItem,
} from "@/lib/config-edits";

const btn =
  "rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50";
const btnDark = `${btn} border-black bg-black text-white`;
const btnLight = `${btn} border-neutral-300 bg-white`;
const inputCls =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-black focus:ring-1 focus:ring-black disabled:bg-neutral-100 disabled:text-neutral-500";

/* ---------- status edit terakhir ---------- */

const STEPS = ["Menunggu master", "Diteruskan ke slave", "Diterima slave", "Selesai"];
const STATUS_INDEX: Record<EditStatus, number> = {
  waiting: 0,
  transferring: 1,
  sent: 2,
  done: 3,
  failed: 3,
};

type StepState = "complete" | "current" | "pending" | "failed";

function stepState(i: number, status: EditStatus): StepState {
  if (status === "failed") return i === 3 ? "failed" : "pending";
  if (status === "done") return "complete";
  const cur = STATUS_INDEX[status];
  return i < cur ? "complete" : i === cur ? "current" : "pending";
}

const DOT: Record<StepState, string> = {
  complete: "border border-black bg-black text-white",
  current: "border-2 border-black bg-white text-black",
  pending: "border border-neutral-300 bg-white text-neutral-400",
  failed: "border-2 border-red-700 bg-white text-red-700",
};

function ConfigStatus({ edit, now }: { edit: ConfigEdit | undefined; now: number }) {
  if (!edit)
    return <p className="text-sm text-neutral-500">Belum ada perubahan konfigurasi.</p>;

  const stale = isEditStale(edit, now);
  return (
    <div className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-medium">Status konfigurasi terakhir</span>
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {STEPS.map((label, i) => {
            const st = stepState(i, edit.cmdStatus);
            const text = i === 3 && st === "failed" ? "Gagal" : label;
            return (
              <li key={label} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden className="h-px w-4 bg-neutral-300" />}
                <span
                  aria-hidden
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${DOT[st]}`}
                >
                  {st === "complete" ? "✓" : st === "failed" ? "×" : ""}
                </span>
                <span
                  className={
                    st === "pending" ? "text-neutral-400" : "text-neutral-800"
                  }
                  aria-current={st === "current" ? "step" : undefined}
                >
                  {text}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="text-xs text-neutral-500">
        {formatInstantTime(Math.floor(edit.createdAt / 1000))} WIB
        {stale && " · kedaluwarsa"}
        {edit.cmdStatus === "failed" && edit.failReason && ` · alasan: ${edit.failReason}`}
      </p>
    </div>
  );
}

/* ---------- dialog jadwal ---------- */

function ScheduleDialog({
  initial,
  others,
  onSave,
  onClose,
}: {
  initial: ScheduleItem | null;
  others: ScheduleItem[];
  onSave: (item: ScheduleItem) => Promise<void>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [start, setStart] = useState(initial ? formatTime(initial.start) : "");
  const [end, setEnd] = useState(initial ? formatTime(initial.end) : "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const s = parseTime(start, false);
  const e = parseTime(end, true);
  const duration = s !== null && e !== null && e > s ? formatDuration(e - s) : "-";

  async function handleSubmit(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (saving) return;
    const r = checkSchedule(start, end, others);
    if ("error" in r) {
      setError(r.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(r.item);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="schedule-dialog-title"
      className="m-auto w-full max-w-md rounded-xl border border-neutral-200 p-0 text-black backdrop:bg-black/40"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
        <div className="flex items-start justify-between">
          <h2 id="schedule-dialog-title" className="text-lg font-semibold">
            {initial ? "Ubah jadwal" : "Tambah jadwal"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg px-2 text-neutral-500 hover:text-black"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sch-start" className="text-sm text-neutral-600">
              Mulai (WIB)
            </label>
            <input
              id="sch-start"
              className={inputCls}
              inputMode="numeric"
              placeholder="HH:MM"
              maxLength={5}
              value={start}
              onChange={(ev) => setStart(ev.target.value)}
              autoFocus
            />
            <p className="text-xs text-neutral-500">Format 24 jam</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sch-end" className="text-sm text-neutral-600">
              Selesai (WIB)
            </label>
            <input
              id="sch-end"
              className={inputCls}
              inputMode="numeric"
              placeholder="HH:MM"
              maxLength={5}
              value={end}
              onChange={(ev) => setEnd(ev.target.value)}
            />
            <p className="text-xs text-neutral-500">Maksimum 24:00</p>
          </div>
        </div>

        <div className="flex justify-between rounded-lg bg-neutral-100 px-4 py-3 text-sm">
          <span className="text-neutral-600">Durasi penyiraman</span>
          <span className="font-medium">{duration}</span>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnLight}>
            Batal
          </button>
          <button type="submit" disabled={saving} className={btnDark}>
            {saving ? "Menyimpan…" : "Simpan jadwal"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/* ---------- irigasi ---------- */

type DialogState = null | { mode: "add" } | { mode: "edit"; item: ScheduleItem };

function IrrigationConfig({ slave }: { slave: SlaveInfo }) {
  const { configuration, ready: cfgReady, error: cfgError } = useConfiguration(slave.id);
  const { edits, ready, busy, now, error } = useConfigEdits(slave.id);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const known = cfgReady && configuration !== null;
  const items = toItems(configuration?.schedules);
  const locked = !known || !ready || busy || sending;

  function save(next: ScheduleItem[]) {
    return createConfigEdit(slave.id, { kind: "irrigation", schedules: toMap(next) });
  }

  async function handleDelete(item: ScheduleItem) {
    const label = `${formatTime(item.start)}–${formatTime(item.end)}`;
    if (!window.confirm(`Hapus jadwal ${label} WIB?`)) return;
    setSending(true);
    setSendError(null);
    try {
      await save(items.filter((i) => i.start !== item.start));
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  const editing = dialog?.mode === "edit" ? dialog.item : null;
  const others = items.filter((i) => i.start !== editing?.start);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">
            {slave.id}{" "}
            <span className="font-normal text-neutral-500">({slave.slaveType})</span>
          </p>
          <h3 className="mt-1 text-sm font-medium">Jadwal penyiraman (WIB)</h3>
        </div>
        <button
          type="button"
          className={btnDark}
          disabled={locked || items.length >= MAX_SCHEDULES}
          onClick={() => setDialog({ mode: "add" })}
        >
          Tambah jadwal
        </button>
      </div>

      {!cfgReady || !ready ? (
        <p className="text-sm text-neutral-500">Memuat…</p>
      ) : !known ? (
        <p className="text-sm text-neutral-500">
          Konfigurasi aktif belum dilaporkan slave, jadwal belum bisa diubah.
        </p>
      ) : items.length === 0 ? (
        <p className="text-sm text-neutral-500">Tidak ada jadwal penyiraman.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Mulai</th>
                <th className="py-2 pr-4 font-medium">Selesai</th>
                <th className="py-2 pr-4 font-medium">Durasi</th>
                <th className="py-2 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.start} className="border-b border-neutral-100 last:border-0">
                  <td className="py-2 pr-4 tabular-nums">{formatTime(it.start)}</td>
                  <td className="py-2 pr-4 tabular-nums">{formatTime(it.end)}</td>
                  <td className="py-2 pr-4">{formatDuration(it.end - it.start)}</td>
                  <td className="py-2">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        className={btnLight}
                        disabled={locked}
                        onClick={() => setDialog({ mode: "edit", item: it })}
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        className={btnLight}
                        disabled={locked}
                        onClick={() => handleDelete(it)}
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {known && (
        <p className="text-xs text-neutral-500">
          {items.length} dari {MAX_SCHEDULES} jadwal
          {busy && " · menunggu perubahan sebelumnya selesai"}
        </p>
      )}

      {(error || cfgError || sendError) && (
        <p role="alert" className="text-sm text-red-700">
          {error ?? cfgError ?? sendError}
        </p>
      )}

      <ConfigStatus edit={edits[0]} now={now} />

      {dialog && (
        <ScheduleDialog
          key={editing ? `edit-${editing.start}` : "add"}
          initial={editing}
          others={others}
          onClose={() => setDialog(null)}
          onSave={(item) => save([...others, item])}
        />
      )}
    </div>
  );
}

/* ---------- misting ---------- */

function MistingConfig({ slave }: { slave: SlaveInfo }) {
  const { configuration, ready: cfgReady, error: cfgError } = useConfiguration(slave.id);
  const { edits, ready, busy, now, error } = useConfigEdits(slave.id);
  const [draft, setDraft] = useState<{ min: string; max: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const curMin = configuration?.humMin;
  const curMax = configuration?.humMax;
  const known = typeof curMin === "number" && typeof curMax === "number";
  const locked = !known || !ready || busy || sending;

  const minText = draft?.min ?? (known ? String(curMin) : "");
  const maxText = draft?.max ?? (known ? String(curMax) : "");

  function change(field: "min" | "max", value: string) {
    setFormError(null);
    setDraft({ min: minText, max: maxText, [field]: value });
  }

  async function handleSave(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locked || !draft) return;
    const r = checkHumidity(draft.min, draft.max);
    if ("error" in r) {
      setFormError(r.error);
      return;
    }
    if (r.humMin === curMin && r.humMax === curMax) {
      setFormError("Tidak ada perubahan dari nilai aktif.");
      return;
    }
    setSending(true);
    setFormError(null);
    try {
      await createConfigEdit(slave.id, { kind: "misting", ...r });
      setDraft(null); // tampilan kembali ke nilai aktif sampai edit berstatus done
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSave} noValidate className="space-y-4">
      <p className="text-sm font-medium">
        {slave.id}{" "}
        <span className="font-normal text-neutral-500">({slave.slaveType})</span>
      </p>

      <div>
        <h3 className="mb-2 text-sm font-medium">Kelembaban udara ideal</h3>
        <div className="grid max-w-md grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor={`${slave.id}-hmin`} className="text-sm text-neutral-600">
              Minimum (%)
            </label>
            <input
              id={`${slave.id}-hmin`}
              className={inputCls}
              inputMode="numeric"
              value={minText}
              disabled={locked}
              onChange={(e) => change("min", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${slave.id}-hmax`} className="text-sm text-neutral-600">
              Maksimum (%)
            </label>
            <input
              id={`${slave.id}-hmax`}
              className={inputCls}
              inputMode="numeric"
              value={maxText}
              disabled={locked}
              onChange={(e) => change("max", e.target.value)}
            />
          </div>
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          Rentang 0–100, selisih minimal 5 poin.
          {known && ` Nilai aktif di slave: ${curMin}–${curMax} %.`}
        </p>
        {cfgReady && !known && (
          <p className="mt-1 text-xs text-neutral-500">
            Konfigurasi aktif belum dilaporkan slave.
          </p>
        )}
        {busy && (
          <p className="mt-1 text-xs text-neutral-500">
            Menunggu perubahan sebelumnya selesai.
          </p>
        )}
      </div>

      {(formError || error || cfgError) && (
        <p role="alert" className="text-sm text-red-700">
          {formError ?? error ?? cfgError}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          className={btnLight}
          disabled={!draft || sending}
          onClick={() => {
            setDraft(null);
            setFormError(null);
          }}
        >
          Batalkan perubahan
        </button>
        <button type="submit" className={btnDark} disabled={locked || !draft}>
          {sending ? "Menyimpan…" : "Simpan threshold"}
        </button>
      </div>

      <ConfigStatus edit={edits[0]} now={now} />
    </form>
  );
}

/* ---------- halaman ---------- */

function SlaveConfig({ slave }: { slave: SlaveInfo }) {
  if (slave.slaveType === "irrigation") return <IrrigationConfig slave={slave} />;
  if (slave.slaveType === "misting") return <MistingConfig slave={slave} />;
  return (
    <p className="text-sm text-neutral-500">
      {slave.id}: tipe slave ({slave.slaveType ?? "tidak diketahui"}) belum didukung.
    </p>
  );
}

export default function ConfigPanel({ profile }: { profile: Profile }) {
  const { structure, error } = useGreenhouse(profile);

  return (
    <>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-neutral-300 bg-neutral-100 px-3 py-2 text-sm"
        >
          Gagal membaca data: {error}
        </p>
      )}

      {!structure && !error && (
        <p className="text-sm text-neutral-500">Memuat data…</p>
      )}

      {structure && (
        <>
          {structure.blocks.map((b) => (
            <section
              key={b.id}
              className="space-y-3 rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div>
                <h2 className="font-semibold">{b.id}</h2>
                <p className="text-sm text-neutral-500">{b.plant ?? "-"}</p>
              </div>
              {b.slave ? (
                <SlaveConfig slave={b.slave} />
              ) : (
                <p className="text-sm text-neutral-500">Blok ini belum punya slave.</p>
              )}
            </section>
          ))}

          <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-5">
            <h2 className="font-semibold">Umum</h2>
            <SlaveConfig slave={structure.misting} />
          </section>
        </>
      )}
    </>
  );
}
