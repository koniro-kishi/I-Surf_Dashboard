"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { Droplet, Droplets, Inbox, X } from "lucide-react";
import type { Profile } from "@/lib/auth-context";
import { useGreenhouse, type SlaveInfo } from "@/lib/use-greenhouse";
import { formatShortWib, toEpochMs } from "@/lib/format-id";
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
  type ScheduleItem,
} from "@/lib/config-edits";
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  IconButton,
  Stepper,
  Toast,
  type StepItem,
  type ToastItem,
} from "./ui/primitives";

const inputCls =
  "h-12 w-full rounded-md border border-border-strong bg-surface-card px-4 type-body text-text-primary outline-none focus:border-2 focus:border-accent-default disabled:border-border-default disabled:bg-surface-muted disabled:text-text-muted";

function editSteps(edit: ConfigEdit, now: number): StepItem[] {
  const stale = isEditStale(edit, now);
  if (edit.cmdStatus === "failed" || stale) {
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
  if (edit.cmdStatus === "done") {
    return [
      { label: "Dikirim", state: "complete" },
      { label: "Diterima master", state: "complete" },
      { label: "Dikonfirmasi", state: "complete", current: true },
    ];
  }
  if (edit.cmdStatus === "transferring" || edit.cmdStatus === "sent") {
    return [
      { label: "Dikirim", state: "complete" },
      {
        label: edit.cmdStatus === "sent" ? "Diterima slave" : "Diterima master",
        state: "complete",
        current: true,
      },
      { label: "Dikonfirmasi", state: "pending" },
    ];
  }
  return [
    { label: "Dikirim", state: "complete", current: true },
    { label: "Diterima master", state: "pending" },
    { label: "Dikonfirmasi", state: "pending" },
  ];
}

function ConfigStatusFooter({
  edit,
  now,
}: {
  edit: ConfigEdit | undefined;
  now: number;
}) {
  if (!edit) {
    return (
      <p className="type-small text-text-muted">
        Belum ada riwayat perubahan konfigurasi.
      </p>
    );
  }

  const createdMs = toEpochMs(edit.createdAt);
  const stale = isEditStale(edit, now);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="type-small text-text-secondary">
          Status konfigurasi terakhir
        </span>
        <Stepper steps={editSteps(edit, now)} />
      </div>
      <p className="type-caption text-text-muted">
        {createdMs !== null ? `${formatShortWib(createdMs)} WIB` : "—"}
        {stale && " · kedaluwarsa"}
        {edit.cmdStatus === "failed" &&
          edit.failReason &&
          ` · alasan: ${edit.failReason}`}
      </p>
    </div>
  );
}

/* ---------- dialog tambah / ubah jadwal ---------- */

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
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const s = parseTime(start, false);
  const e = parseTime(end, true);
  const duration =
    s !== null && e !== null && e > s ? formatDuration(e - s) : "—";

  const unchanged =
    initial !== null &&
    s === initial.start &&
    e === initial.end;

  const liveCheck =
    start.trim() && end.trim() ? checkSchedule(start, end, others) : null;
  const fieldError =
    liveCheck && "error" in liveCheck ? liveCheck.error : submitError;

  async function handleSubmit(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (saving) return;
    const r = checkSchedule(start, end, others);
    if ("error" in r) {
      setSubmitError(r.error);
      return;
    }
    setSaving(true);
    setSubmitError(null);
    try {
      await onSave(r.item);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="schedule-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-[480px] rounded-lg border border-border-default bg-surface-card p-0 text-text-primary shadow-md backdrop:bg-text-primary/40"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="schedule-dialog-title" className="type-title text-text-primary">
            {initial ? "Ubah jadwal" : "Tambah jadwal"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid size-11 place-items-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sch-start"
              className="block type-small text-text-secondary"
            >
              Mulai
            </label>
            <div className="relative">
              <input
                id="sch-start"
                className={`${inputCls} pr-14 tabular-nums`}
                inputMode="numeric"
                placeholder="07:00"
                maxLength={5}
                value={start}
                onChange={(ev) => {
                  setSubmitError(null);
                  setStart(ev.target.value);
                }}
                autoFocus
              />
              <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center type-body text-text-muted">
                WIB
              </span>
            </div>
            <p className="type-caption text-text-muted">Format 24 jam</p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sch-end"
              className="block type-small text-text-secondary"
            >
              Selesai
            </label>
            <div className="relative">
              <input
                id="sch-end"
                className={`${inputCls} pr-14 tabular-nums`}
                inputMode="numeric"
                placeholder="07:30"
                maxLength={5}
                value={end}
                onChange={(ev) => {
                  setSubmitError(null);
                  setEnd(ev.target.value);
                }}
              />
              <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center type-body text-text-muted">
                WIB
              </span>
            </div>
            <p className="type-caption text-text-muted">Maksimum 24:00</p>
          </div>
        </div>

        <div className="space-y-2 rounded-md bg-surface-muted p-4 type-small">
          <div className="flex items-center justify-between gap-4">
            <span className="text-text-secondary">Durasi penyiraman</span>
            <span className="text-text-primary">{duration}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-text-secondary">Berulang</span>
            <span className="text-text-primary">Setiap hari</span>
          </div>
        </div>

        {fieldError && (
          <p role="alert" className="type-small text-status-danger">
            {fieldError}
          </p>
        )}

        <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <Button type="button" variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={
              saving ||
              unchanged ||
              !start.trim() ||
              !end.trim() ||
              (liveCheck !== null && "error" in liveCheck)
            }
            pending={saving}
            pendingLabel="Menyimpan…"
          >
            Simpan jadwal
          </Button>
        </div>
      </form>
    </dialog>
  );
}

/* ---------- dialog hapus jadwal ---------- */

function DeleteScheduleDialog({
  item,
  onConfirm,
  onClose,
}: {
  item: ScheduleItem;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const range = `${formatTime(item.start)} – ${formatTime(item.end)}`;
  const dur = formatDuration(item.end - item.start);

  async function handleConfirm() {
    if (deleting) return;
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      setDeleting(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="delete-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-[420px] rounded-lg border border-border-default bg-surface-card p-0 text-text-primary shadow-md backdrop:bg-text-primary/40"
    >
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="delete-dialog-title" className="type-title text-text-primary">
            Hapus jadwal?
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid size-11 place-items-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <p className="type-body text-text-secondary">
          Jadwal {range} ({dur}) akan dihapus dari slave irigasi. Penyiraman
          pada jam itu tidak akan berjalan lagi.
        </p>

        <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <Button type="button" variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="button"
            variant="danger"
            pending={deleting}
            pendingLabel="Menghapus…"
            onClick={handleConfirm}
          >
            Hapus jadwal
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/* ---------- panel irigasi ---------- */

type DialogState =
  | null
  | { mode: "add" }
  | { mode: "edit"; item: ScheduleItem }
  | { mode: "delete"; item: ScheduleItem };

function IrrigationConfig({
  slave,
  onNotify,
}: {
  slave: SlaveInfo;
  onNotify: (t: Omit<ToastItem, "id">) => void;
}) {
  const {
    configuration,
    ready: cfgReady,
    error: cfgError,
  } = useConfiguration(slave.id);
  const { edits, ready, busy, now, error } = useConfigEdits(slave.id);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const known = cfgReady && configuration !== null;
  const items = toItems(configuration?.schedules);
  const locked = !known || !ready || busy || sending;

  async function save(next: ScheduleItem[]) {
    setSending(true);
    setSendError(null);
    try {
      await createConfigEdit(slave.id, {
        kind: "irrigation",
        schedules: toMap(next),
      });
      onNotify({
        tone: "success",
        title: "Konfigurasi dikirim",
        description: "Menunggu konfirmasi dari slave irigasi.",
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSendError(msg);
      onNotify({
        tone: "error",
        title: "Gagal mengirim konfigurasi",
        description: msg,
      });
      throw e;
    } finally {
      setSending(false);
    }
  }

  const editing = dialog?.mode === "edit" ? dialog.item : null;
  const others = items.filter((i) => i.start !== editing?.start);

  return (
    <section className="overflow-hidden rounded-lg border border-border-default bg-surface-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-default p-6">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-md bg-accent-subtle text-accent-default">
            <Droplet aria-hidden className="size-6" />
          </div>
          <div>
            <h2 className="type-title text-text-primary">Irigasi</h2>
            <p className="type-small text-text-muted">
              Jadwal penyiraman, berulang setiap hari (WIB) · {slave.id}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          disabled={locked || items.length >= MAX_SCHEDULES}
          onClick={() => setDialog({ mode: "add" })}
        >
          Tambah jadwal
        </Button>
      </div>

      {!cfgReady || !ready ? (
        <div className="space-y-3 p-6">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-10 w-full rounded-sm bg-surface-muted animate-isurf-pulse"
            />
          ))}
        </div>
      ) : !known ? (
        <div className="p-6">
          <p className="type-body text-text-secondary">
            Konfigurasi aktif belum dilaporkan slave, jadwal belum bisa diubah.
          </p>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Belum ada jadwal penyiraman"
          description="Tambahkan jadwal agar irigasi berjalan otomatis setiap hari."
          action={
            <Button
              type="button"
              variant="secondary"
              disabled={locked}
              onClick={() => setDialog({ mode: "add" })}
            >
              Tambah jadwal
            </Button>
          }
        />
      ) : (
        <>
          {/* Tabel desktop */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border-default bg-surface-muted type-small text-text-secondary">
                  <th scope="col" className="w-[200px] px-6 py-3 font-normal">
                    Mulai (WIB)
                  </th>
                  <th scope="col" className="w-[200px] px-6 py-3 font-normal">
                    Selesai (WIB)
                  </th>
                  <th scope="col" className="px-6 py-3 font-normal">
                    Durasi
                  </th>
                  <th scope="col" className="px-6 py-3 text-right font-normal">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => {
                  const range = `${formatTime(it.start)}–${formatTime(it.end)}`;
                  return (
                    <tr
                      key={it.start}
                      className="border-b border-border-default last:border-b-0 type-small text-text-primary"
                    >
                      <td className="px-6 py-2 tabular-nums">
                        {formatTime(it.start)}
                      </td>
                      <td className="px-6 py-2 tabular-nums">
                        {formatTime(it.end)}
                      </td>
                      <td className="px-6 py-2 text-text-secondary">
                        {formatDuration(it.end - it.start)}
                      </td>
                      <td className="px-6 py-2">
                        <div className="flex justify-end gap-2">
                          <IconButton
                            variant="edit"
                            aria-label={`Ubah jadwal ${range}`}
                            disabled={locked}
                            onClick={() =>
                              setDialog({ mode: "edit", item: it })
                            }
                          />
                          <IconButton
                            variant="delete"
                            aria-label={`Hapus jadwal ${range}`}
                            disabled={locked}
                            onClick={() =>
                              setDialog({ mode: "delete", item: it })
                            }
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Daftar kartu mobile */}
          <ul className="divide-y divide-border-default md:hidden">
            {items.map((it) => {
              const range = `${formatTime(it.start)}–${formatTime(it.end)}`;
              return (
                <li
                  key={it.start}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div>
                    <p className="type-body tabular-nums text-text-primary">
                      {formatTime(it.start)} – {formatTime(it.end)} WIB
                    </p>
                    <p className="type-caption text-text-muted">
                      {formatDuration(it.end - it.start)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <IconButton
                      variant="edit"
                      aria-label={`Ubah jadwal ${range}`}
                      disabled={locked}
                      onClick={() => setDialog({ mode: "edit", item: it })}
                    />
                    <IconButton
                      variant="delete"
                      aria-label={`Hapus jadwal ${range}`}
                      disabled={locked}
                      onClick={() => setDialog({ mode: "delete", item: it })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {(error || cfgError || sendError) && (
        <div className="border-t border-border-default px-6 py-4">
          <Banner
            tone="danger"
            title="Terjadi kendala konfigurasi irigasi"
            description={error ?? cfgError ?? sendError ?? undefined}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-default px-6 py-4">
        <ConfigStatusFooter edit={edits[0]} now={now} />
        {known && (
          <p className="type-small text-text-muted">
            {items.length} dari {MAX_SCHEDULES} jadwal
            {busy && " · menunggu konfirmasi"}
          </p>
        )}
      </div>

      {dialog && (dialog.mode === "add" || dialog.mode === "edit") && (
        <ScheduleDialog
          key={editing ? `edit-${editing.start}` : "add"}
          initial={editing}
          others={others}
          onClose={() => setDialog(null)}
          onSave={(item) => save([...others, item])}
        />
      )}

      {dialog?.mode === "delete" && (
        <DeleteScheduleDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onConfirm={() => save(items.filter((i) => i.start !== dialog.item.start))}
        />
      )}
    </section>
  );
}

/* ---------- panel misting ---------- */

function MistingConfig({
  slave,
  onNotify,
}: {
  slave: SlaveInfo;
  onNotify: (t: Omit<ToastItem, "id">) => void;
}) {
  const {
    configuration,
    ready: cfgReady,
    error: cfgError,
  } = useConfiguration(slave.id);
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

  const liveCheck =
    draft !== null ? checkHumidity(draft.min, draft.max) : null;
  const validationError =
    liveCheck && "error" in liveCheck ? liveCheck.error : formError;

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
      setDraft(null);
      onNotify({
        tone: "success",
        title: "Konfigurasi dikirim",
        description: "Menunggu konfirmasi dari slave misting.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFormError(msg);
      onNotify({
        tone: "error",
        title: "Gagal mengirim konfigurasi",
        description: msg,
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      noValidate
      className="overflow-hidden rounded-lg border border-border-default bg-surface-card"
    >
      <div className="flex items-center gap-3 border-b border-border-default p-6">
        <div className="grid size-10 shrink-0 place-items-center rounded-md bg-accent-subtle text-accent-default">
          <Droplets aria-hidden className="size-6" />
        </div>
        <div>
          <h2 className="type-title text-text-primary">Misting</h2>
          <p className="type-small text-text-muted">
            Batas kelembaban udara ideal untuk mode otomatis · {slave.id}
          </p>
        </div>
      </div>

      <div className="space-y-4 p-6">
        <div className="max-w-xl space-y-4 rounded-md bg-surface-muted p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="type-body text-text-primary">Kelembaban udara</h3>
            {known && (
              <span className="type-caption text-text-muted">
                Nilai aktif di slave: {curMin}–{curMax} %
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor={`${slave.id}-hmin`}
                className="block type-small text-text-secondary"
              >
                Minimum
              </label>
              <div className="relative">
                <input
                  id={`${slave.id}-hmin`}
                  className={`${inputCls} pr-10 tabular-nums ${
                    validationError
                      ? "border-2 border-status-danger focus:border-status-danger"
                      : ""
                  }`}
                  inputMode="numeric"
                  value={minText}
                  disabled={locked}
                  aria-invalid={validationError ? true : undefined}
                  onChange={(e) => change("min", e.target.value)}
                />
                <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center type-body text-text-muted">
                  %
                </span>
              </div>
              <p className="type-caption text-text-muted">Rentang 0–100</p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${slave.id}-hmax`}
                className="block type-small text-text-secondary"
              >
                Maksimum
              </label>
              <div className="relative">
                <input
                  id={`${slave.id}-hmax`}
                  className={`${inputCls} pr-10 tabular-nums`}
                  inputMode="numeric"
                  value={maxText}
                  disabled={locked}
                  onChange={(e) => change("max", e.target.value)}
                />
                <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center type-body text-text-muted">
                  %
                </span>
              </div>
              <p className="type-caption text-text-muted">
                Selisih minimal 5 poin
              </p>
            </div>
          </div>

          {validationError && (
            <p role="alert" className="type-small text-status-danger">
              {validationError}
            </p>
          )}
        </div>

        {cfgReady && !known && (
          <p className="type-small text-text-muted">
            Konfigurasi aktif belum dilaporkan slave.
          </p>
        )}

        {(error || cfgError) && (
          <Banner
            tone="danger"
            title="Terjadi kendala konfigurasi misting"
            description={error ?? cfgError ?? undefined}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-default px-6 py-4">
        <div className="flex flex-wrap items-center gap-3">
          {draft !== null ? (
            <>
              <span className="type-small text-text-secondary">
                Perubahan belum disimpan
              </span>
              <Badge tone="warn">Belum disimpan</Badge>
            </>
          ) : (
            <ConfigStatusFooter edit={edits[0]} now={now} />
          )}
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button
            type="button"
            variant="secondary"
            disabled={!draft || sending}
            onClick={() => {
              setDraft(null);
              setFormError(null);
            }}
          >
            Batalkan perubahan
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={
              locked ||
              !draft ||
              (liveCheck !== null && "error" in liveCheck)
            }
            pending={sending}
            pendingLabel="Menyimpan…"
          >
            Simpan threshold
          </Button>
        </div>
      </div>
    </form>
  );
}

/* ---------- halaman ---------- */

function SlaveConfig({
  slave,
  onNotify,
}: {
  slave: SlaveInfo;
  onNotify: (t: Omit<ToastItem, "id">) => void;
}) {
  if (slave.slaveType === "irrigation") {
    return <IrrigationConfig slave={slave} onNotify={onNotify} />;
  }
  if (slave.slaveType === "misting") {
    return <MistingConfig slave={slave} onNotify={onNotify} />;
  }
  return (
    <div className="rounded-lg border border-border-default bg-surface-card p-6">
      <p className="type-small text-text-muted">
        {slave.id}: tipe slave ({slave.slaveType ?? "tidak diketahui"}) belum
        didukung.
      </p>
    </div>
  );
}

export default function ConfigPanel({ profile }: { profile: Profile }) {
  const { structure, error } = useGreenhouse(profile);
  const [toast, setToast] = useState<ToastItem | null>(null);

  function notify(t: Omit<ToastItem, "id">) {
    setToast({ id: Date.now(), ...t });
  }

  const primaryBlock = structure?.blocks[0];
  const blockChip =
    primaryBlock && primaryBlock.plant
      ? `${primaryBlock.id} · ${primaryBlock.plant}`
      : (primaryBlock?.id ?? profile.block);

  return (
    <>
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="type-display text-text-primary">Konfigurasi</h1>
          <p className="type-body text-text-secondary">
            Atur jadwal irigasi dan batas kelembaban misting.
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
          title="Gagal membaca data konfigurasi"
          description={error}
        />
      )}

      {!structure && !error && (
        <div className="space-y-6">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-56 rounded-lg border border-border-default bg-surface-card p-6"
            >
              <div className="h-full rounded-md bg-surface-muted animate-isurf-pulse" />
            </div>
          ))}
        </div>
      )}

      {structure && (
        <div className="space-y-8">
          {structure.blocks.map((b) =>
            b.slave ? (
              <SlaveConfig key={b.id} slave={b.slave} onNotify={notify} />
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

          <SlaveConfig slave={structure.misting} onNotify={notify} />
        </div>
      )}
    </>
  );
}
