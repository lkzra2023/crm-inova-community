import { FormEvent, ReactNode, useState } from "react";
import { api } from "./api";
import { t } from "./i18n";

export interface Stage {
  _id: string;
  name: string;
  color: string;
  order: number;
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
  timeZone: string;
}

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted" style={{ margin: "4px 0 0" }}>{subtitle}</p>}
      </div>
      <div className="toolbar">{children}</div>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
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
  const [name, setName] = useState(contact?.name ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [tags, setTags] = useState((contact?.tags ?? []).join(", "));
  const [notes, setNotes] = useState(contact?.notes ?? "");
  const [stageId, setStageId] = useState(contact?.stageId ?? stages[0]?._id ?? "");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = {
      name,
      phone: phone || null,
      email: email || "",
      notes,
      tags: tags.split(",").map((s) => s.trim()).filter(Boolean),
      ...(contact ? {} : { stageId: stageId || null }),
    };
    try {
      const saved = contact ? await api<Contact>("PATCH", `/contacts/${contact._id}`, body) : await api<Contact>("POST", "/contacts", body);
      onDone(saved);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal title={contact ? t("common.edit") : t("contacts.new")} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          {t("contacts.name")}
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus />
        </label>
        <div className="row">
          <label>
            {t("contacts.phone")}
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="55 11 99999-8888" />
          </label>
          <label>
            {t("contacts.email")}
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
          </label>
        </div>
        {!contact && (
          <label>
            {t("contacts.stage")}
            <select value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {stages.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t("contacts.tags")}
          <input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        <label>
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

export const contactName = (c: Appointment["contactId"] | Task["contactId"]) =>
  typeof c === "object" && c ? c.name : "";
export const contactIdOf = (c: Appointment["contactId"] | Task["contactId"]) =>
  typeof c === "object" && c ? c._id : c ?? "";
