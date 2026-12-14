// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { CalendarDays, CalendarPlus, Clock } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api, dayKey, fmtDay, fmtTime, useLoad } from "../api";
import { t } from "../i18n";
import { Appointment, Avatar, Contact, contactIdOf, contactName, Empty, Modal, PageHead, Skeleton, STATUS_TONE, toast, toastError } from "../ui";

type Slot = { startsAt: string; endsAt: string };

/** Groups items by day in the business time zone. */
function byDay<T>(items: T[], at: (x: T) => string) {
  const groups = new Map<string, T[]>();
  for (const it of items) {
    const k = dayKey(at(it));
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }
  return [...groups.entries()];
}

/** Books one of the free slots for a contact (picked here, or given). */
export function BookDialog({ contact, slot, onClose, onDone }: { contact?: Contact; slot?: Slot; onClose: () => void; onDone: () => void }) {
  const { data: slots } = useLoad<Slot[]>("/appointments/slots?days=14");
  const { data: contacts } = useLoad<{ items: Contact[] }>(contact ? null : "/contacts?pageSize=100");
  const [contactId, setContactId] = useState(contact?._id ?? "");
  const [startsAt, setStartsAt] = useState(slot?.startsAt ?? "");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await api("POST", "/appointments", { contactId, startsAt, title });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal title={t("agenda.book")} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {contact ? (
          <div className="person">
            <Avatar name={contact.name} />
            <strong>{contact.name}</strong>
          </div>
        ) : (
          <label className="field">
            {t("agenda.contact")}
            <select value={contactId} onChange={(e) => setContactId(e.target.value)} required>
              <option value="">{t("agenda.pickContact")}</option>
              {contacts?.items.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          {t("agenda.when")}
          <select value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required>
            <option value="" />
            {slots?.map((s) => (
              <option key={s.startsAt} value={s.startsAt}>{fmtDay(s.startsAt)} · {fmtTime(s.startsAt)}</option>
            ))}
          </select>
        </label>
        {slots && !slots.length && <p className="help">{t("agenda.noFree")}</p>}
        <label className="field">
          {t("agenda.titleField")}
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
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

export function Agenda() {
  const { data: appointments, reload } = useLoad<Appointment[]>("/appointments");
  const { data: slots, reload: reloadSlots } = useLoad<Slot[]>("/appointments/slots");
  const [booking, setBooking] = useState<{ slot?: Slot } | null>(null);

  async function setStatus(a: Appointment, status: Appointment["status"]) {
    await api("PATCH", `/appointments/${a._id}`, { status }).catch(toastError);
    reload();
    reloadSlots();
  }

  return (
    <>
      <PageHead title={t("agenda.title")} subtitle={t("agenda.subtitle")}>
        <button className="btn primary" onClick={() => setBooking({})}>
          <CalendarPlus size={16} /> {t("agenda.book")}
        </button>
      </PageHead>
      <div className="grid2" style={{ gridTemplateColumns: "minmax(0, 3fr) minmax(300px, 2fr)" }}>
        <section className="card">
          <div className="card-head">
            <h2>{t("agenda.upcoming")}</h2>
            {appointments && <span className="badge">{appointments.length}</span>}
          </div>
          <div className="card-body">
            {!appointments && <Skeleton h={60} />}
            {appointments && !appointments.length && <Empty icon={<CalendarDays size={22} />} title={t("common.empty")} />}
            {appointments &&
              byDay(appointments, (a) => a.startsAt).map(([day, items]) => (
                <div key={day}>
                  <div className="day-label">{fmtDay(items[0].startsAt)}</div>
                  <div className="list">
                    {items.map((a) => (
                      <div className="appt" key={a._id} style={{ "--tone": STATUS_TONE[a.status], opacity: a.status === "cancelled" ? 0.55 : 1 } as React.CSSProperties}>
                        <span className="appt-time">{fmtTime(a.startsAt)}</span>
                        <Link to={`/contacts/${contactIdOf(a.contactId)}`} className="person">
                          <Avatar name={contactName(a.contactId)} size={30} />
                          <div className="grow">
                            <div className="strong truncate">{contactName(a.contactId)}</div>
                            <div className="muted small truncate">{a.title || "—"}</div>
                          </div>
                        </Link>
                        <select value={a.status} onChange={(e) => setStatus(a, e.target.value as Appointment["status"])} style={{ width: "auto" }} aria-label="status">
                          {(["scheduled", "confirmed", "done", "missed", "cancelled"] as const).map((s) => (
                            <option key={s} value={s}>{t(`status.${s}`)}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h2>{t("agenda.free")}</h2>
            <Clock size={16} className="muted" />
          </div>
          <div className="card-body">
            {!slots && <Skeleton h={60} />}
            {slots && !slots.length && <p className="muted">{t("agenda.noFree")}</p>}
            {slots &&
              byDay(slots, (s) => s.startsAt).map(([day, items]) => (
                <div key={day}>
                  <div className="day-label">{fmtDay(items[0].startsAt)}</div>
                  <div className="slots">
                    {items.map((s) => (
                      <button key={s.startsAt} className="slot" onClick={() => setBooking({ slot: s })}>{fmtTime(s.startsAt)}</button>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>
      </div>
      {booking && (
        <BookDialog
          slot={booking.slot}
          onClose={() => setBooking(null)}
          onDone={() => {
            setBooking(null);
            toast(t("agenda.booked"));
            reload();
            reloadSlots();
          }}
        />
      )}
    </>
  );
}
