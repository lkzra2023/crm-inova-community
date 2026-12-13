import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDateTime, localInputToIso, useLoad } from "../api";
import { t } from "../i18n";
import { contactIdOf, contactName, PageHead, Task } from "../ui";

export function Tasks() {
  const { data, reload } = useLoad<{ open: Task[]; done: Task[] }>("/tasks");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");

  async function add(e: FormEvent) {
    e.preventDefault();
    await api("POST", "/tasks", { title, dueAt: due ? localInputToIso(due) : null });
    setTitle("");
    setDue("");
    reload();
  }
  async function toggle(task: Task) {
    await api("PATCH", `/tasks/${task._id}`, { done: !task.done });
    reload();
  }
  async function remove(task: Task) {
    await api("DELETE", `/tasks/${task._id}`);
    reload();
  }

  const row = (task: Task) => {
    const late = !task.done && task.dueAt && new Date(task.dueAt).getTime() < Date.now();
    return (
      <div className="item" key={task._id}>
        <input type="checkbox" checked={task.done} onChange={() => toggle(task)} style={{ width: "auto" }} aria-label={task.title} />
        <div className="grow">
          <span style={{ textDecoration: task.done ? "line-through" : "none" }}>{task.title}</span>
          {task.contactId && (
            <div className="muted">
              <Link to={`/contacts/${contactIdOf(task.contactId)}`}>{contactName(task.contactId)}</Link>
            </div>
          )}
        </div>
        {task.dueAt && <span className={late ? "late" : "muted"}>{late ? `${t("tasks.late")} · ` : ""}{fmtDateTime(task.dueAt)}</span>}
        <button className="btn small danger" onClick={() => remove(task)} aria-label={t("common.delete")}>×</button>
      </div>
    );
  };

  return (
    <>
      <PageHead title={t("tasks.title")} subtitle={t("tasks.subtitle")} />
      <form className="card toolbar" onSubmit={add} style={{ marginBottom: 16 }}>
        <input placeholder={t("tasks.what")} value={title} onChange={(e) => setTitle(e.target.value)} required style={{ flex: 1, width: "auto" }} />
        <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} aria-label={t("tasks.due")} style={{ width: "auto" }} />
        <button className="btn primary">{t("tasks.new")}</button>
      </form>
      <div className="grid2">
        <section className="card">
          <h2>{t("tasks.open")}</h2>
          <div className="list">{data?.open.map(row)}</div>
          {data && !data.open.length && <p className="muted">{t("common.empty")}</p>}
        </section>
        <section className="card">
          <h2>{t("tasks.done")}</h2>
          <div className="list">{data?.done.map(row)}</div>
        </section>
      </div>
    </>
  );
}
