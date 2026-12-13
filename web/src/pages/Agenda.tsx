import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api, dayKey, fmtDay, fmtTime, useLoad } from "../api";
import { t } from "../i18n";
import { Appointment, Contact, contactIdOf, contactName, Modal, PageHead } from "../ui";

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
export function BookDialog({
  contact,
  slot,
  onClose,
  onDone,
}: {
  contact?: Contact;
  slot?: Slot;
  onClose: () => void;
  onDone: () => void;
}) {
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
        {!contact && (
          <label>
            {t("agenda.contact")}
            <select value={contactId} onChange={(e) => setContactId(e.target.value)} required>
              <option value="">{t("agenda.pickContact")}</option>
              {contacts?.items.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t("agenda.when")}
          <select value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required>
            <option value="" />
            {slots?.map((s) => (
              <option key={s.startsAt} value={s.startsAt}>{fmtDay(s.startsAt)} · {fmtTime(s.startsAt)}</option>
            ))}
          </select>
        </label>
        {slots && !slots.length && <p className="muted">{t("agenda.noFree")}</p>}
        <label>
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
    await api("PATCH", `/appointments/${a._id}`, { status });
    reload();
    reloadSlots();
  }

  return (
    <>
      <PageHead title={t("agenda.title")} subtitle={t("agenda.subtitle")}>
        <button className="btn primary" onClick={() => setBooking({})}>{t("agenda.book")}</button>
      </PageHead>
      <div className="grid2">
        <section className="card">
          <h2>{t("agenda.upcoming")}</h2>
          {appointments && !appointments.length && <p className="muted">{t("common.empty")}</p>}
          {appointments &&
            byDay(appointments, (a) => a.startsAt).map(([day, items]) => (
              <div key={day} style={{ marginBottom: 14 }}>
                <p className="muted" style={{ textTransform: "capitalize", margin: "0 0 6px" }}>{fmtDay(items[0].startsAt)}</p>
                <div className="list">
                  {items.map((a) => (
                    <div className="item" key={a._id} style={{ opacity: a.status === "cancelled" ? 0.5 : 1 }}>
                      <span className="pill">{fmtTime(a.startsAt)}</span>
                      <div className="grow">
                        <Link to={`/contacts/${contactIdOf(a.contactId)}`}><strong>{contactName(a.contactId)}</strong></Link>
                        <div className="muted">{a.title}</div>
                      </div>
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
        </section>
        <section className="card">
          <h2>{t("agenda.free")}</h2>
          {slots && !slots.length && <p className="muted">{t("agenda.noFree")}</p>}
          {slots &&
            byDay(slots, (s) => s.startsAt).map(([day, items]) => (
              <div key={day} style={{ marginBottom: 12 }}>
                <p className="muted" style={{ textTransform: "capitalize", margin: "0 0 6px" }}>{fmtDay(items[0].startsAt)}</p>
                <div className="slots">
                  {items.map((s) => (
                    <button key={s.startsAt} className="slot" onClick={() => setBooking({ slot: s })}>{fmtTime(s.startsAt)}</button>
                  ))}
                </div>
              </div>
            ))}
        </section>
      </div>
      {booking && (
        <BookDialog
          slot={booking.slot}
          onClose={() => setBooking(null)}
          onDone={() => {
            setBooking(null);
            reload();
            reloadSlots();
          }}
        />
      )}
    </>
  );
}
