// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { ArrowDown, ArrowUp, Building2, KeyRound, Kanban, Plus, Trash2, Users, Zap } from "lucide-react";
import { FormEvent, ReactNode, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, useLoad } from "../api";
import { Key, t } from "../i18n";
import { Avatar, Badge, confirmDialog, isAdmin, Modal, PageHead, Settings, Stage, TeamUser, toast, toastError, useApp } from "../ui";

function AdminNote() {
  return <p className="help" style={{ marginBottom: 12 }}>{t("settings.adminOnly")}</p>;
}

function CompanyTab() {
  const { settings, reloadSettings, me } = useApp();
  const [form, setForm] = useState<Settings>(settings);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm({ ...form, [k]: v });
  const admin = isAdmin(me);

  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      const { companyName, primaryColor, openDays, opensAt, closesAt, slotMinutes, currency } = form;
      await api("PATCH", "/settings", { companyName, primaryColor, openDays, opensAt, closesAt, slotMinutes, currency });
      toast(t("common.saved"));
      reloadSettings();
    } catch (err) {
      toastError(err);
    }
  }

  return (
    <form className="grid2" onSubmit={save}>
      <fieldset className="card card-pad form" disabled={!admin} style={{ margin: 0 }}>
        <h2>{t("settings.company")}</h2>
        {!admin && <AdminNote />}
        <label className="field">
          {t("settings.companyName")}
          <input value={form.companyName} onChange={(e) => set("companyName", e.target.value)} required maxLength={60} />
        </label>
        <div className="row">
          <label className="field">
            {t("settings.color")}
            <input type="color" value={form.primaryColor} onChange={(e) => set("primaryColor", e.target.value)} />
          </label>
          <label className="field">
            {t("settings.currency")}
            <select value={form.currency} onChange={(e) => set("currency", e.target.value)}>
              <option value="BRL">R$ · BRL</option>
              <option value="USD">$ · USD</option>
              <option value="EUR">€ · EUR</option>
            </select>
          </label>
        </div>
        <div>
          <button className="btn primary">{t("common.save")}</button>
        </div>
      </fieldset>
      <fieldset className="card card-pad form" disabled={!admin} style={{ margin: 0 }}>
        <h2>{t("settings.hours")}</h2>
        <div className="days" role="group" aria-label={t("settings.openDays")}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <label key={d}>
              <input
                type="checkbox"
                checked={form.openDays.includes(d)}
                onChange={(e) => set("openDays", e.target.checked ? [...form.openDays, d].sort() : form.openDays.filter((x) => x !== d))}
              />
              {t(`weekday.${d}` as Key)}
            </label>
          ))}
        </div>
        <div className="row">
          <label className="field">
            {t("settings.opensAt")}
            <input type="time" value={form.opensAt} onChange={(e) => set("opensAt", e.target.value)} required />
          </label>
          <label className="field">
            {t("settings.closesAt")}
            <input type="time" value={form.closesAt} onChange={(e) => set("closesAt", e.target.value)} required />
          </label>
        </div>
        <label className="field">
          {t("settings.slot")}
          <input type="number" min={10} max={480} value={form.slotMinutes} onChange={(e) => set("slotMinutes", Number(e.target.value))} />
        </label>
        <p className="help">{t("settings.timeZone", { tz: settings.timeZone })}</p>
        <div>
          <button className="btn primary">{t("common.save")}</button>
        </div>
      </fieldset>
    </form>
  );
}

function PipelineTab() {
  const { me } = useApp();
  const { data: stages, reload } = useLoad<Stage[]>("/stages");
  const [name, setName] = useState("");
  const admin = isAdmin(me);
  const run = (p: Promise<unknown>) => p.then(reload).catch(toastError);

  function move(i: number, dir: -1 | 1) {
    if (!stages) return;
    const ids = stages.map((s) => s._id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    void run(api("PUT", "/stages/order", { ids }));
  }

  return (
    <section className="card card-pad stack" style={{ maxWidth: 760 }}>
      <div>
        <h2>{t("settings.stages")}</h2>
        <p className="help" style={{ marginTop: 4 }}>{t("settings.stagesHelp")}</p>
      </div>
      {!admin && <AdminNote />}
      <fieldset className="list" disabled={!admin} style={{ border: 0, padding: 0, margin: 0 }}>
        {stages?.map((s, i) => (
          <div className="item" key={s._id} style={{ borderLeft: `4px solid ${s.color}` }}>
            <input type="color" value={s.color} onChange={(e) => run(api("PATCH", `/stages/${s._id}`, { color: e.target.value }))} style={{ width: 40 }} aria-label={t("settings.color")} />
            <input
              defaultValue={s.name}
              onBlur={(e) => e.target.value.trim() && e.target.value !== s.name && run(api("PATCH", `/stages/${s._id}`, { name: e.target.value.trim() }))}
              aria-label={t("settings.stageName")}
            />
            <select value={s.kind} onChange={(e) => run(api("PATCH", `/stages/${s._id}`, { kind: e.target.value }))} style={{ width: 150 }} aria-label="kind">
              {(["open", "won", "lost"] as const).map((k) => (
                <option key={k} value={k}>{t(`settings.kind.${k}`)}</option>
              ))}
            </select>
            <button type="button" className="btn ghost sm icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("settings.up")}><ArrowUp size={14} /></button>
            <button type="button" className="btn ghost sm icon" disabled={i === stages.length - 1} onClick={() => move(i, 1)} aria-label={t("settings.down")}><ArrowDown size={14} /></button>
            <button
              type="button"
              className="btn ghost sm icon danger"
              onClick={async () => (await confirmDialog(t("common.confirmDelete"))) && run(api("DELETE", `/stages/${s._id}`))}
              aria-label={t("common.delete")}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </fieldset>
      {admin && (
        <form
          className="toolbar"
          onSubmit={async (e) => {
            e.preventDefault();
            await run(api("POST", "/stages", { name, color: "#6172f3" }));
            setName("");
          }}
        >
          <input placeholder={t("settings.stageName")} value={name} onChange={(e) => setName(e.target.value)} required style={{ flex: 1, width: "auto" }} />
          <button className="btn primary"><Plus size={16} /> {t("settings.addStage")}</button>
        </form>
      )}
    </section>
  );
}

function TeamTab() {
  const { users, reloadUsers, me } = useApp();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "agent" });
  const admin = isAdmin(me);
  const patch = (u: TeamUser, body: Partial<TeamUser>) => api("PATCH", `/users/${u._id}`, body).then(reloadUsers).catch(toastError);

  async function add(e: FormEvent) {
    e.preventDefault();
    try {
      await api("POST", "/users", form);
      toast(t("common.saved"));
      setAdding(false);
      setForm({ name: "", email: "", password: "", role: "agent" });
      reloadUsers();
    } catch (err) {
      toastError(err);
    }
  }

  return (
    <section className="card" style={{ maxWidth: 860 }}>
      <div className="card-head">
        <h2>{t("settings.tabTeam")}</h2>
        {admin && <button className="btn primary sm" onClick={() => setAdding(true)}><Plus size={14} /> {t("team.add")}</button>}
      </div>
      <div className="table-wrap">
        <table>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} style={{ opacity: u.active ? 1 : 0.55 }}>
                <td>
                  <div className="person">
                    <Avatar name={u.name} size={34} />
                    <div className="grow">
                      <div className="strong">{u.name} {u._id === me.sub && <span className="muted small">({t("team.you")})</span>}</div>
                      <div className="muted small">{u.email}</div>
                    </div>
                  </div>
                </td>
                <td>
                  {admin && u._id !== me.sub ? (
                    <select value={u.role} onChange={(e) => patch(u, { role: e.target.value as TeamUser["role"] })} style={{ width: "auto" }} aria-label={t("team.role")}>
                      <option value="agent">{t("role.agent")}</option>
                      <option value="admin">{t("role.admin")}</option>
                    </select>
                  ) : (
                    <Badge tone={u.role === "admin" ? "#7a5af8" : "#2e90fa"}>{t(`role.${u.role}` as Key)}</Badge>
                  )}
                </td>
                <td style={{ textAlign: "right" }}>
                  {!u.active && <Badge tone="#98a2b3">{t("team.inactive")}</Badge>}{" "}
                  {admin && u._id !== me.sub && (
                    <button className="btn sm" onClick={() => patch(u, { active: !u.active })}>{u.active ? t("team.disable") : t("team.enable")}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {adding && (
        <Modal title={t("team.add")} onClose={() => setAdding(false)}>
          <form className="form" onSubmit={add}>
            <label className="field">{t("team.name")}<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus /></label>
            <label className="field">{t("team.email")}<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
            <div className="row">
              <label className="field">{t("team.password")}<input type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete="new-password" /></label>
              <label className="field">
                {t("team.role")}
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="agent">{t("role.agent")}</option>
                  <option value="admin">{t("role.admin")}</option>
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setAdding(false)}>{t("common.cancel")}</button>
              <button className="btn primary">{t("common.save")}</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

function QuickTab() {
  const { me } = useApp();
  const { data, reload } = useLoad<{ _id: string; title: string; text: string }[]>("/quick-replies");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const admin = isAdmin(me);
  const run = (p: Promise<unknown>) => p.then(reload).catch(toastError);

  return (
    <section className="card card-pad stack" style={{ maxWidth: 760 }}>
      <div>
        <h2>{t("settings.tabQuick")}</h2>
        <p className="help" style={{ marginTop: 4 }}>{t("quick.help")}</p>
      </div>
      {!admin && <AdminNote />}
      <div className="list">
        {data?.map((q) => (
          <div className="item" key={q._id} style={{ alignItems: "flex-start" }}>
            <Zap size={16} style={{ color: "var(--primary)", marginTop: 2 }} />
            <div className="grow">
              <div className="strong">{q.title}</div>
              <div className="muted" style={{ whiteSpace: "pre-wrap" }}>{q.text}</div>
            </div>
            {admin && (
              <button className="btn ghost sm icon" onClick={async () => (await confirmDialog(t("common.confirmDelete"))) && run(api("DELETE", `/quick-replies/${q._id}`))} aria-label={t("common.delete")}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
      {admin && (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            await run(api("POST", "/quick-replies", { title, text }));
            setTitle("");
            setText("");
          }}
        >
          <label className="field">{t("quick.title")}<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={60} /></label>
          <label className="field">{t("quick.text")}<textarea value={text} onChange={(e) => setText(e.target.value)} required rows={3} maxLength={2000} /></label>
          <div><button className="btn primary"><Plus size={16} /> {t("quick.add")}</button></div>
        </form>
      )}
    </section>
  );
}

function AccountTab() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  return (
    <form
      className="card card-pad form"
      style={{ maxWidth: 440 }}
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("PATCH", "/auth/me/password", { current, next });
          toast(t("account.changed"));
          setCurrent("");
          setNext("");
        } catch (err) {
          toastError(err);
        }
      }}
    >
      <h2>{t("account.password")}</h2>
      <label className="field">{t("account.current")}<input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" /></label>
      <label className="field">{t("account.next")}<input type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={6} autoComplete="new-password" /></label>
      <div><button className="btn primary">{t("common.save")}</button></div>
    </form>
  );
}

type TabId = "company" | "pipeline" | "team" | "quick" | "account";
const TABS: [TabId, Key, ReactNode][] = [
  ["company", "settings.tabCompany", <Building2 size={15} key="c" />],
  ["pipeline", "settings.tabPipeline", <Kanban size={15} key="p" />],
  ["team", "settings.tabTeam", <Users size={15} key="t" />],
  ["quick", "settings.tabQuick", <Zap size={15} key="q" />],
  ["account", "settings.tabAccount", <KeyRound size={15} key="a" />],
];

export function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "company") as TabId;
  const setTab = (id: TabId) => setParams({ tab: id }, { replace: true });
  return (
    <>
      <PageHead title={t("settings.title")} subtitle={t("settings.subtitle")} />
      <div className="tabs">
        {TABS.map(([id, key, icon]) => (
          <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            {icon} {t(key)}
          </button>
        ))}
      </div>
      {tab === "company" && <CompanyTab />}
      {tab === "pipeline" && <PipelineTab />}
      {tab === "team" && <TeamTab />}
      {tab === "quick" && <QuickTab />}
      {tab === "account" && <AccountTab />}
    </>
  );
}
