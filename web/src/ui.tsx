// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { X } from "lucide-react";
import { createContext, FormEvent, ReactNode, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { api, SessionUser } from "./api";
import { t } from "./i18n";

// ---------- Types ----------

export interface Stage {
  _id: string;
  name: string;
  color: string;
  order: number;
  kind: "open" | "won" | "lost";
}
export interface Owner {
  _id: string;
  name: string;
}
export interface Contact {
  _id: string;
  name: string;
  phone?: string;
  email?: string;
  notes: string;
  tags: string[];
  stageId?: string;
  stageEnteredAt?: string;
  value?: number;
  lostReason?: string;
  ownerId?: Owner | null;
  createdAt: string;
}
export interface Appointment {
  _id: string;
  contactId: { _id: string; name: string; phone?: string } | string;
  startsAt: string;
  endsAt: string;
  title: string;
  status: "scheduled" | "confirmed" | "done" | "missed" | "cancelled";
}
export interface Task {
  _id: string;
  title: string;
  dueAt?: string;
  done: boolean;
  contactId?: { _id: string; name: string } | string;
}
export interface Settings {
  companyName: string;
  primaryColor: string;
  openDays: number[];
  opensAt: string;
  closesAt: string;
  slotMinutes: number;
  currency: string;
  timeZone: string;
}
export interface TeamUser {
  _id: string;
  name: string;
  email: string;
  role: "admin" | "agent";
  active: boolean;
}

// ---------- App context: who is signed in, settings and team ----------

export interface AppState {
  me: SessionUser;
  settings: Settings;
  users: TeamUser[];
  reloadSettings: () => void;
  reloadUsers: () => void;
}
export const AppContext = createContext<AppState | null>(null);
export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("AppContext missing");
  return ctx;
}
export const isAdmin = (me: SessionUser) => me.role === "admin";

export const STATUS_TONE: Record<Appointment["status"], string> = {
  scheduled: "#2e90fa",
  confirmed: "#079455",
  done: "#6941c6",
  missed: "#dc6803",
  cancelled: "#98a2b3",
};

// ---------- Small building blocks ----------

/** Where the source of this version is. A modified version must point to its own source (AGPL-3.0, section 13). */
export const SOURCE_URL = "https://github.com/lkzra2023/crm-inova-community";

/** Credits and legal notice. Keep it: it is the attribution required in NOTICE (AGPL-3.0, section 7(b)). */
export function Credits() {
  return (
    <p className="credits">
      CRM Inova Community · © LKzRA · {t("about.license")} ·{" "}
      <a href={SOURCE_URL} target="_blank" rel="noreferrer">{t("about.source")}</a>
    </p>
  );
}

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="toolbar">{children}</div>}
    </div>
  );
}

const PALETTE = ["#6172f3", "#ee46bc", "#15b79e", "#f79009", "#7a5af8", "#2e90fa", "#ef6820", "#66c61c", "#dd2590", "#0ba5ec"];
/** Initials on a color picked from the name, so the same person always gets the same color. */
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const parts = name.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: PALETTE[hash % PALETTE.length] }} aria-hidden>
      {initials}
    </span>
  );
}

export function Empty({ icon, title, text, children }: { icon: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <strong>{title}</strong>
      {text && <span>{text}</span>}
      {children}
    </div>
  );
}

export function Skeleton({ h = 16, w = "100%" }: { h?: number; w?: number | string }) {
  return <div className="skeleton" style={{ height: h, width: w }} />;
}

export function Badge({ tone, children }: { tone?: string; children: ReactNode }) {
  return (
    <span className={`badge${tone ? " tone" : ""}`} style={tone ? ({ "--tone": tone } as React.CSSProperties) : undefined}>
      {children}
    </span>
  );
}

export function StageBadge({ stage }: { stage?: Stage }) {
  if (!stage) return <span className="muted">—</span>;
  return (
    <Badge tone={stage.color}>
      <span className="dot" style={{ background: stage.color }} />
      {stage.name}
    </Badge>
  );
}

export function Modal({ title, onClose, children, width }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={width ? { width: `min(${width}px, 100%)` } : undefined}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn ghost sm icon" onClick={onClose} aria-label={t("common.close")}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

// ---------- Toasts and confirm ----------

type ToastItem = { id: number; text: string; error?: boolean };
let toasts: ToastItem[] = [];
const toastListeners = new Set<() => void>();
const emitToasts = () => toastListeners.forEach((l) => l());

export function toast(text: string, error = false) {
  const id = Date.now() + Math.random();
  toasts = [...toasts, { id, text, error }];
  emitToasts();
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== id);
    emitToasts();
  }, 3500);
}
/** Shows the error of a failed request as a toast. */
export const toastError = (e: unknown) => toast((e as Error)?.message || t("common.error"), true);

export function Toasts() {
  const list = useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    () => toasts,
  );
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((x) => (
        <div key={x.id} className={`toast${x.error ? " error" : ""}`}>{x.text}</div>
      ))}
    </div>
  );
}

let confirmState: { text: string; resolve: (ok: boolean) => void } | null = null;
const confirmListeners = new Set<() => void>();
/** In-app confirmation dialog (instead of the browser's). */
export function confirmDialog(text: string): Promise<boolean> {
  return new Promise((resolve) => {
    confirmState = { text, resolve };
    confirmListeners.forEach((l) => l());
  });
}
export function ConfirmHost() {
  const state = useSyncExternalStore(
    (cb) => {
      confirmListeners.add(cb);
      return () => confirmListeners.delete(cb);
    },
    () => confirmState,
  );
  if (!state) return null;
  const done = (ok: boolean) => {
    state.resolve(ok);
    confirmState = null;
    confirmListeners.forEach((l) => l());
  };
  return (
    <Modal title={t("common.confirm")} onClose={() => done(false)} width={420}>
      <p>{state.text}</p>
      <div className="modal-actions">
        <button className="btn" onClick={() => done(false)}>{t("common.cancel")}</button>
        <button className="btn primary" style={{ background: "var(--danger)", borderColor: "var(--danger)" }} onClick={() => done(true)} autoFocus>
          {t("common.delete")}
        </button>
      </div>
    </Modal>
  );
}

// ---------- Owner picker and contact form ----------

export function OwnerSelect({ value, onChange, allowEmpty = true }: { value: string; onChange: (v: string) => void; allowEmpty?: boolean }) {
  const { users } = useApp();
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t("common.owner")}>
      {allowEmpty && <option value="">{t("common.nobody")}</option>}
      {users
        .filter((u) => u.active || u._id === value)
        .map((u) => (
          <option key={u._id} value={u._id}>{u.name}</option>
        ))}
    </select>
  );
}

/** Create or edit a contact. */
export function ContactForm({
  contact,
  stages,
  onDone,
  onClose,
}: {
  contact?: Contact;
  stages: Stage[];
  onDone: (c: Contact) => void;
  onClose: () => void;
}) {
  const { me } = useApp();
  const [name, setName] = useState(contact?.name ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [tags, setTags] = useState((contact?.tags ?? []).join(", "));
  const [notes, setNotes] = useState(contact?.notes ?? "");
  const [value, setValue] = useState(contact?.value != null ? String(contact.value) : "");
  const [ownerId, setOwnerId] = useState(contact ? (contact.ownerId?._id ?? "") : me.sub);
  const [stageId, setStageId] = useState(contact?.stageId ?? stages[0]?._id ?? "");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = value.trim() ? Number(value.replace(/\./g, "").replace(",", ".")) : null;
    if (amount !== null && (Number.isNaN(amount) || amount < 0)) return setError(`${t("contacts.value")}: ?`);
    const body = {
      name,
      phone: phone || null,
      email: email || "",
      notes,
      tags: tags.split(",").map((s) => s.trim()).filter(Boolean),
      value: amount,
      ownerId: ownerId || null,
      ...(contact ? {} : { stageId: stageId || null }),
    };
    try {
      const saved = contact ? await api<Contact>("PATCH", `/contacts/${contact._id}`, body) : await api<Contact>("POST", "/contacts", body);
      toast(t("common.saved"));
      onDone(saved);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal title={contact ? contact.name : t("contacts.new")} onClose={onClose} width={560}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          {t("contacts.name")}
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus />
        </label>
        <div className="row">
          <label className="field">
            {t("contacts.phone")}
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="55 11 99999-8888" />
          </label>
          <label className="field">
            {t("contacts.email")}
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
          </label>
        </div>
        <div className="row">
          <label className="field">
            {t("contacts.value")}
            <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder="0" />
          </label>
          <label className="field">
            {t("common.owner")}
            <OwnerSelect value={ownerId} onChange={setOwnerId} />
          </label>
        </div>
        {!contact && (
          <label className="field">
            {t("contacts.stage")}
            <select value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {stages.filter((s) => s.kind === "open").map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          {t("contacts.tags")}
          <input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        <label className="field">
          {t("contacts.notes")}
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>{t("common.cancel")}</button>
          <button className="btn primary">{t("common.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Asks why a deal was lost before moving it to a "lost" stage. */
export function LostReasonDialog({ stage, onCancel, onConfirm }: { stage: Stage; onCancel: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <Modal title={t("board.lostTitle")} onClose={onCancel} width={440}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (reason.trim()) onConfirm(reason.trim());
        }}
      >
        <StageBadge stage={stage} />
        <label className="field">
          {t("board.lostReason")}
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("board.lostPlaceholder")} autoFocus required maxLength={300} />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onCancel}>{t("common.cancel")}</button>
          <button className="btn primary">{t("common.confirm")}</button>
        </div>
      </form>
    </Modal>
  );
}

export const contactName = (c: Appointment["contactId"] | Task["contactId"]) => (typeof c === "object" && c ? c.name : "");
export const contactIdOf = (c: Appointment["contactId"] | Task["contactId"]) => (typeof c === "object" && c ? c._id : (c ?? ""));
