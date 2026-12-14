// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { CheckCheck, Plus, Trash2 } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDateTime, localInputToIso, useLoad } from "../api";
import { t } from "../i18n";
import { Avatar, contactIdOf, contactName, Empty, PageHead, Skeleton, Task, toastError } from "../ui";

export function Tasks() {
  const { data, reload } = useLoad<{ open: Task[]; done: Task[] }>("/tasks");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");

  async function add(e: FormEvent) {
    e.preventDefault();
    await api("POST", "/tasks", { title, dueAt: due ? localInputToIso(due) : null }).catch(toastError);
    setTitle("");
    setDue("");
    reload();
  }
  async function toggle(task: Task) {
    await api("PATCH", `/tasks/${task._id}`, { done: !task.done }).catch(toastError);
    reload();
  }
  async function remove(task: Task) {
    await api("DELETE", `/tasks/${task._id}`).catch(toastError);
    reload();
  }

  const row = (task: Task) => {
    const late = !task.done && task.dueAt && new Date(task.dueAt).getTime() < Date.now();
    return (
      <div className={`item${task.done ? " done" : ""}`} key={task._id}>
        <input type="checkbox" checked={task.done} onChange={() => toggle(task)} aria-label={task.title} />
        <div className="grow">
          <div className="title strong">{task.title}</div>
          {task.contactId && (
            <Link to={`/contacts/${contactIdOf(task.contactId)}`} className="person muted small" style={{ marginTop: 4 }}>
              <Avatar name={contactName(task.contactId)} size={18} />
              {contactName(task.contactId)}
            </Link>
          )}
        </div>
        {task.dueAt && <span className={late ? "late small" : "muted small"}>{late ? `${t("tasks.late")} · ` : ""}{fmtDateTime(task.dueAt)}</span>}
        <button className="btn ghost sm icon" onClick={() => remove(task)} aria-label={t("common.delete")} title={t("common.delete")}>
          <Trash2 size={14} />
        </button>
      </div>
    );
  };

  return (
    <>
      <PageHead title={t("tasks.title")} subtitle={t("tasks.subtitle")} />
      <form className="card card-pad toolbar" onSubmit={add} style={{ marginBottom: 16, padding: 12 }}>
        <input placeholder={t("tasks.what")} value={title} onChange={(e) => setTitle(e.target.value)} required style={{ flex: 1, width: "auto", minWidth: 220 }} />
        <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} aria-label={t("tasks.due")} style={{ width: "auto" }} />
        <button className="btn primary">
          <Plus size={16} /> {t("tasks.new")}
        </button>
      </form>
      <div className="grid2">
        <section className="card">
          <div className="card-head">
            <h2>{t("tasks.open")}</h2>
            {data && <span className="badge count">{data.open.length}</span>}
          </div>
          <div className="card-body list">
            {!data && <Skeleton h={48} />}
            {data?.open.map(row)}
            {data && !data.open.length && <Empty icon={<CheckCheck size={22} />} title={t("tasks.allDone")} />}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h2>{t("tasks.done")}</h2>
          </div>
          <div className="card-body list">
            {data?.done.map(row)}
            {data && !data.done.length && <p className="muted">{t("common.empty")}</p>}
          </div>
        </section>
      </div>
    </>
  );
}
