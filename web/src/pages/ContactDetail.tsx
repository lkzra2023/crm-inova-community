import { FormEvent, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, fmtDateTime, localInputToIso, useLoad } from "../api";
import { t } from "../i18n";
import { Appointment, Contact, ContactForm, PageHead, Stage, Task } from "../ui";
import { BookDialog } from "./Agenda";

export function ContactDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data: contact, reload } = useLoad<Contact>(`/contacts/${id}`);
  const { data: stages } = useLoad<Stage[]>("/stages");
  const { data: appointments, reload: reloadAppts } = useLoad<Appointment[]>(`/appointments/contact/${id}`);
  const { data: tasks, reload: reloadTasks } = useLoad<{ open: Task[]; done: Task[] }>(`/tasks?contactId=${id}`);
  const [editing, setEditing] = useState(false);
  const [booking, setBooking] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");

  if (!contact || !stages) return <p className="muted">{t("common.loading")}</p>;
  const stage = stages.find((s) => s._id === contact.stageId);

  async function move(stageId: string) {
    await api("PATCH", `/contacts/${id}/stage`, { stageId });
    reload();
  }
  async function remove() {
    if (!confirm(t("common.confirmDelete"))) return;
    await api("DELETE", `/contacts/${id}`);
    navigate("/contacts");
  }
  async function openChat() {
    const conv = await api<{ _id: string }>("POST", `/conversations/by-contact/${id}`);
    navigate(`/chat?c=${conv._id}`);
  }
  async function addTask(e: FormEvent) {
    e.preventDefault();
    await api("POST", "/tasks", { title: taskTitle, contactId: id, dueAt: taskDue ? localInputToIso(taskDue) : null });
    setTaskTitle("");
    setTaskDue("");
    reloadTasks();
  }
  async function toggle(task: Task) {
    await api("PATCH", `/tasks/${task._id}`, { done: !task.done });
    reloadTasks();
  }
  async function setStatus(a: Appointment, status: Appointment["status"]) {
    await api("PATCH", `/appointments/${a._id}`, { status });
    reloadAppts();
  }

  return (
    <>
      <button className="btn small" onClick={() => navigate(-1)} style={{ marginBottom: 12 }}>← {t("contact.back")}</button>
      <div className="card" style={{ borderTop: `4px solid ${stage?.color ?? "var(--primary)"}`, marginBottom: 16 }}>
        <PageHead title={contact.name} subtitle={[contact.phone && `+${contact.phone}`, contact.email].filter(Boolean).join(" · ")}>
          <select value={contact.stageId ?? ""} onChange={(e) => move(e.target.value)} aria-label={t("contacts.stage")} style={{ width: "auto" }}>
            {stages.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </select>
          {contact.phone && <button className="btn primary" onClick={openChat}>{t("contact.openChat")}</button>}
          <button className="btn" onClick={() => setEditing(true)}>{t("common.edit")}</button>
          <button className="btn danger" onClick={remove}>{t("common.delete")}</button>
        </PageHead>
        {contact.tags.map((tag) => (
          <span key={tag} className="pill" style={{ marginRight: 6 }}>{tag}</span>
        ))}
        {contact.notes && <p style={{ whiteSpace: "pre-wrap" }}>{contact.notes}</p>}
      </div>

      <div className="grid2">
        <section className="card">
          <div className="page-head" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>{t("contact.appointments")}</h2>
            <button className="btn small primary" onClick={() => setBooking(true)}>{t("contact.book")}</button>
          </div>
          <div className="list">
            {appointments?.map((a) => (
              <div className="item" key={a._id}>
                <div className="grow">
                  <strong>{fmtDateTime(a.startsAt)}</strong>
                  <div className="muted">{a.title}</div>
                </div>
                <select value={a.status} onChange={(e) => setStatus(a, e.target.value as Appointment["status"])} style={{ width: "auto" }} aria-label="status">
                  {(["scheduled", "confirmed", "done", "missed", "cancelled"] as const).map((s) => (
                    <option key={s} value={s}>{t(`status.${s}`)}</option>
                  ))}
                </select>
              </div>
            ))}
            {appointments && !appointments.length && <p className="muted">{t("common.empty")}</p>}
          </div>
        </section>

        <section className="card">
          <h2>{t("contact.tasks")}</h2>
          <form className="toolbar" onSubmit={addTask} style={{ marginBottom: 12 }}>
            <input placeholder={t("tasks.what")} value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required style={{ flex: 1, width: "auto" }} />
            <input type="datetime-local" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} aria-label={t("tasks.due")} style={{ width: "auto" }} />
            <button className="btn primary">{t("common.new")}</button>
          </form>
          <div className="list">
            {[...(tasks?.open ?? []), ...(tasks?.done ?? [])].map((task) => (
              <label className="item" key={task._id} style={{ cursor: "pointer" }}>
                <input type="checkbox" checked={task.done} onChange={() => toggle(task)} style={{ width: "auto" }} />
                <span className="grow" style={{ color: "var(--text)", textDecoration: task.done ? "line-through" : "none" }}>{task.title}</span>
                <span className="muted">{task.dueAt ? fmtDateTime(task.dueAt) : ""}</span>
              </label>
            ))}
          </div>
        </section>
      </div>

      {editing && (
        <ContactForm
          contact={contact}
          stages={stages}
          onClose={() => setEditing(false)}
          onDone={() => {
            setEditing(false);
            reload();
          }}
        />
      )}
      {booking && (
        <BookDialog
          contact={contact}
          onClose={() => setBooking(false)}
          onDone={() => {
            setBooking(false);
            reloadAppts();
          }}
        />
      )}
    </>
  );
}
