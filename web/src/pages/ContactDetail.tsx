// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import {
  ArrowLeft,
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  CircleDollarSign,
  History,
  MessageCircle,
  MessageSquareText,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import { FormEvent, ReactNode, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, daysSince, fmtDateTime, fmtMoney, localInputToIso, useLoad } from "../api";
import { Key, t } from "../i18n";
import {
  Appointment,
  Avatar,
  Badge,
  confirmDialog,
  Contact,
  ContactForm,
  Empty,
  isAdmin,
  LostReasonDialog,
  OwnerSelect,
  Skeleton,
  Stage,
  STATUS_TONE,
  Task,
  toast,
  toastError,
  useApp,
} from "../ui";
import { BookDialog } from "./Agenda";

interface TimelineItem {
  _id: string;
  kind: string;
  text: string;
  userName?: string;
  at: string;
}

const KIND_STYLE: Record<string, { icon: ReactNode; tone: string }> = {
  created: { icon: <UserPlus size={15} />, tone: "#2e90fa" },
  stage: { icon: <ArrowRightLeft size={15} />, tone: "#7a5af8" },
  note: { icon: <StickyNote size={15} />, tone: "#dc6803" },
  appointment: { icon: <CalendarDays size={15} />, tone: "#0ba5ec" },
  task: { icon: <CheckCircle2 size={15} />, tone: "#079455" },
  owner: { icon: <UserRound size={15} />, tone: "#667085" },
  value: { icon: <CircleDollarSign size={15} />, tone: "#079455" },
  message_in: { icon: <MessageCircle size={15} />, tone: "#15b79e" },
  message_out: { icon: <MessageSquareText size={15} />, tone: "#6172f3" },
};

/** Turns a stored history line into a sentence in the current language. */
function describe(item: TimelineItem): string {
  switch (item.kind) {
    case "created":
      return item.text === "whatsapp" ? t("history.createdWhatsapp") : item.text === "import" ? t("history.createdImport") : t("history.created");
    case "stage":
      return t("history.stage", { stage: item.text });
    case "note":
      return t("history.note");
    case "owner":
      return item.text ? t("history.owner", { name: item.text }) : t("history.ownerNone");
    case "value":
      return item.text ? t("history.value", { value: fmtMoney(Number(item.text)) }) : t("history.valueNone");
    case "task":
      return t("history.task", { title: item.text });
    case "appointment": {
      const [what, iso, title] = item.text.split("|");
      const date = `${fmtDateTime(iso)}${title ? ` · ${title}` : ""}`;
      return what === "booked" ? t("history.booked", { date }) : t("history.apptStatus", { date, status: t(`status.${what}` as Key) });
    }
    case "message_in":
      return t("history.messageIn");
    case "message_out":
      return t("history.messageOut");
    default:
      return item.text;
  }
}

function Timeline({ contactId }: { contactId: string }) {
  const { data, reload } = useLoad<TimelineItem[]>(`/contacts/${contactId}/timeline`);
  const [note, setNote] = useState("");
  const [showMessages, setShowMessages] = useState(false);
  const items = data?.filter((i) => showMessages || !i.kind.startsWith("message"));

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    await api("POST", `/contacts/${contactId}/notes`, { text: note }).catch(toastError);
    setNote("");
    reload();
  }

  return (
    <div className="stack">
      <form className="composer-box" onSubmit={addNote}>
        <textarea placeholder={t("contact.notePlaceholder")} value={note} onChange={(e) => setNote(e.target.value)} aria-label={t("contact.notePlaceholder")} />
        <div className="composer-actions">
          <button className="btn primary sm" disabled={!note.trim()}>
            <StickyNote size={14} /> {t("contact.addNote")}
          </button>
        </div>
      </form>
      <label className="toolbar muted small" style={{ cursor: "pointer" }}>
        <input type="checkbox" checked={showMessages} onChange={(e) => setShowMessages(e.target.checked)} />
        {t("contact.showMessages")}
      </label>
      {!data && <Skeleton h={60} />}
      {items && !items.length && <Empty icon={<History size={22} />} title={t("history.empty")} />}
      <div className="timeline">
        {items?.map((i) => {
          const style = KIND_STYLE[i.kind] ?? KIND_STYLE.note;
          const isText = i.kind === "note" || i.kind.startsWith("message");
          return (
            <div key={i._id} className="tl-item" style={{ "--tone": style.tone } as React.CSSProperties}>
              <div className="tl-icon">{style.icon}</div>
              <div className="tl-body">
                <div className="strong">{describe(i)}</div>
                <div className="muted small">
                  {fmtDateTime(i.at)} · {i.userName ?? (i.kind.startsWith("message") ? "WhatsApp" : t("history.system"))}
                </div>
                {isText && i.text && <div className="tl-note">{i.text}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ContactDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { me } = useApp();
  const { data: contact, reload, setData } = useLoad<Contact>(`/contacts/${id}`);
  const { data: stages } = useLoad<Stage[]>("/stages");
  const { data: appointments, reload: reloadAppts } = useLoad<Appointment[]>(`/appointments/contact/${id}`);
  const { data: tasks, reload: reloadTasks } = useLoad<{ open: Task[]; done: Task[] }>(`/tasks?contactId=${id}`);
  const [tab, setTab] = useState<"history" | "appointments" | "tasks">("history");
  const [editing, setEditing] = useState(false);
  const [booking, setBooking] = useState(false);
  const [losing, setLosing] = useState<Stage | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [historyKey, setHistoryKey] = useState(0);
  const refreshHistory = () => setHistoryKey((k) => k + 1);

  if (!contact || !stages) {
    return (
      <div className="contact-layout">
        <div className="card card-pad stack"><Skeleton h={64} w={64} /><Skeleton h={20} /><Skeleton h={120} /></div>
        <div className="card card-pad"><Skeleton h={200} /></div>
      </div>
    );
  }
  const stage = stages.find((s) => s._id === contact.stageId);

  async function patch(body: Partial<Record<string, unknown>>) {
    try {
      setData(await api<Contact>("PATCH", `/contacts/${id}`, body));
      refreshHistory();
    } catch (e) {
      toastError(e);
    }
  }
  async function move(stageId: string, lostReason?: string) {
    const target = stages!.find((s) => s._id === stageId);
    if (target?.kind === "lost" && !lostReason) return setLosing(target);
    try {
      await api("PATCH", `/contacts/${id}/stage`, { stageId, lostReason });
      reload();
      refreshHistory();
    } catch (e) {
      toastError(e);
    }
  }
  async function remove() {
    if (!(await confirmDialog(t("common.confirmDelete")))) return;
    await api("DELETE", `/contacts/${id}`).catch(toastError);
    navigate("/contacts");
  }
  async function openChat() {
    const conv = await api<{ _id: string }>("POST", `/conversations/by-contact/${id}`);
    navigate(`/chat?c=${conv._id}`);
  }
  async function addTask(e: FormEvent) {
    e.preventDefault();
    await api("POST", "/tasks", { title: taskTitle, contactId: id, dueAt: taskDue ? localInputToIso(taskDue) : null }).catch(toastError);
    setTaskTitle("");
    setTaskDue("");
    reloadTasks();
  }
  async function toggle(task: Task) {
    await api("PATCH", `/tasks/${task._id}`, { done: !task.done });
    reloadTasks();
    refreshHistory();
  }
  async function setStatus(a: Appointment, status: Appointment["status"]) {
    await api("PATCH", `/appointments/${a._id}`, { status }).catch(toastError);
    reloadAppts();
    refreshHistory();
  }

  const openTasks = tasks?.open.length ?? 0;
  return (
    <>
      <button className="btn ghost sm" onClick={() => navigate(-1)} style={{ marginBottom: 12 }}>
        <ArrowLeft size={14} /> {t("contact.back")}
      </button>
      <div className="contact-layout">
        <aside className="card">
          <div className="contact-hero" style={{ "--tone": stage?.color } as React.CSSProperties}>
            <Avatar name={contact.name} size={72} />
            <h1 style={{ fontSize: 20, lineHeight: "26px" }}>{contact.name}</h1>
            <div className="muted">{[contact.phone && `+${contact.phone}`, contact.email].filter(Boolean).join(" · ") || "—"}</div>
            <div className="toolbar" style={{ justifyContent: "center", marginTop: 6 }}>
              {contact.phone && (
                <button className="btn primary sm" onClick={openChat}>
                  <MessageCircle size={14} /> {t("contact.openChat")}
                </button>
              )}
              <button className="btn sm" onClick={() => setEditing(true)}>
                <Pencil size={14} /> {t("common.edit")}
              </button>
              {isAdmin(me) && (
                <button className="btn sm icon danger" onClick={remove} aria-label={t("common.delete")} title={t("common.delete")}>
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
          <div className="props">
            <label className="prop">
              <span>{t("contacts.stage")}</span>
              <select value={contact.stageId ?? ""} onChange={(e) => move(e.target.value)}>
                {stages.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
              <span className="muted small" style={{ fontWeight: 400 }}>{t("contact.inStage", { n: daysSince(contact.stageEnteredAt) })}</span>
            </label>
            {contact.lostReason && (
              <div className="prop">
                <span>{t("contact.lostReason")}</span>
                <Badge tone="#d92d20">{contact.lostReason}</Badge>
              </div>
            )}
            <label className="prop">
              <span>{t("common.owner")}</span>
              <OwnerSelect value={contact.ownerId?._id ?? ""} onChange={(v) => patch({ ownerId: v || null })} />
            </label>
            <label className="prop">
              <span>{t("contacts.value")}</span>
              <input
                key={contact.value ?? "none"}
                defaultValue={contact.value ?? ""}
                inputMode="decimal"
                placeholder={fmtMoney(0)}
                onBlur={(e) => {
                  const raw = e.target.value.trim();
                  const v = raw ? Number(raw.replace(/\./g, "").replace(",", ".")) : null;
                  if (v !== null && Number.isNaN(v)) return toastError(new Error(t("contacts.value")));
                  if (v !== (contact.value ?? null)) void patch({ value: v });
                }}
              />
            </label>
            {!!contact.tags.length && (
              <div className="prop">
                <span>{t("contacts.tags")}</span>
                <div className="deal-tags">
                  {contact.tags.map((x) => (
                    <span key={x} className="tag">{x}</span>
                  ))}
                </div>
              </div>
            )}
            {contact.notes && (
              <div className="prop">
                <span>{t("contacts.notes")}</span>
                <p style={{ whiteSpace: "pre-wrap" }}>{contact.notes}</p>
              </div>
            )}
          </div>
        </aside>

        <section className="card card-pad">
          <div className="tabs">
            <button className={tab === "history" ? "on" : ""} onClick={() => setTab("history")}>
              <History size={15} /> {t("contact.history")}
            </button>
            <button className={tab === "appointments" ? "on" : ""} onClick={() => setTab("appointments")}>
              <CalendarDays size={15} /> {t("contact.appointments")}
              {!!appointments?.length && <span className="badge">{appointments.length}</span>}
            </button>
            <button className={tab === "tasks" ? "on" : ""} onClick={() => setTab("tasks")}>
              <CheckSquare size={15} /> {t("contact.tasks")}
              {!!openTasks && <span className="badge count">{openTasks}</span>}
            </button>
          </div>

          {tab === "history" && <Timeline key={historyKey} contactId={id} />}

          {tab === "appointments" && (
            <div className="stack">
              <div>
                <button className="btn primary sm" onClick={() => setBooking(true)}>
                  <Plus size={14} /> {t("contact.book")}
                </button>
              </div>
              {appointments && !appointments.length && <Empty icon={<CalendarDays size={22} />} title={t("common.empty")} />}
              <div className="list">
                {appointments?.map((a) => (
                  <div className="appt" key={a._id} style={{ "--tone": STATUS_TONE[a.status], gridTemplateColumns: "1fr auto" } as React.CSSProperties}>
                    <div>
                      <div className="strong">{fmtDateTime(a.startsAt)}</div>
                      <div className="muted small">{a.title}</div>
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
          )}

          {tab === "tasks" && (
            <div className="stack">
              <form className="toolbar" onSubmit={addTask}>
                <input placeholder={t("tasks.what")} value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required style={{ flex: 1, width: "auto", minWidth: 200 }} />
                <input type="datetime-local" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} aria-label={t("tasks.due")} style={{ width: "auto" }} />
                <button className="btn primary">
                  <Plus size={16} /> {t("common.add")}
                </button>
              </form>
              <div className="list">
                {[...(tasks?.open ?? []), ...(tasks?.done ?? [])].map((task) => (
                  <label className={`item${task.done ? " done" : ""}`} key={task._id} style={{ cursor: "pointer" }}>
                    <input type="checkbox" checked={task.done} onChange={() => toggle(task)} />
                    <span className="grow title">{task.title}</span>
                    <span className="muted small">{task.dueAt ? fmtDateTime(task.dueAt) : ""}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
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
            refreshHistory();
          }}
        />
      )}
      {booking && (
        <BookDialog
          contact={contact}
          onClose={() => setBooking(false)}
          onDone={() => {
            setBooking(false);
            toast(t("agenda.booked"));
            reloadAppts();
            refreshHistory();
          }}
        />
      )}
      {losing && (
        <LostReasonDialog
          stage={losing}
          onCancel={() => setLosing(null)}
          onConfirm={(reason) => {
            const s = losing;
            setLosing(null);
            void move(s._id, reason);
          }}
        />
      )}
    </>
  );
}
