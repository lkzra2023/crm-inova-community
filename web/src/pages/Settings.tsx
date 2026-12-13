import { FormEvent, useState } from "react";
import { api, useLoad } from "../api";
import { Key, t } from "../i18n";
import { PageHead, Settings, Stage } from "../ui";

function StagesEditor() {
  const { data: stages, reload } = useLoad<Stage[]>("/stages");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const run = (p: Promise<unknown>) => p.then(reload).catch((e: Error) => setError(e.message));

  async function add(e: FormEvent) {
    e.preventDefault();
    await run(api("POST", "/stages", { name, color: "#534ab7" }));
    setName("");
  }
  function move(i: number, dir: -1 | 1) {
    if (!stages) return;
    const ids = stages.map((s) => s._id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    void run(api("PUT", "/stages/order", { ids }));
  }

  return (
    <section className="card">
      <h2>{t("settings.stages")}</h2>
      <div className="list" style={{ marginBottom: 12 }}>
        {stages?.map((s, i) => (
          <div className="item" key={s._id}>
            <input type="color" value={s.color} onChange={(e) => run(api("PATCH", `/stages/${s._id}`, { color: e.target.value }))} style={{ width: 40, padding: 2 }} aria-label={t("settings.color")} />
            <input
              defaultValue={s.name}
              onBlur={(e) => e.target.value.trim() && e.target.value !== s.name && run(api("PATCH", `/stages/${s._id}`, { name: e.target.value.trim() }))}
              aria-label={t("settings.stageName")}
            />
            <button className="btn small" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("settings.up")}>↑</button>
            <button className="btn small" disabled={i === stages.length - 1} onClick={() => move(i, 1)} aria-label={t("settings.down")}>↓</button>
            <button className="btn small danger" onClick={() => confirm(t("common.confirmDelete")) && run(api("DELETE", `/stages/${s._id}`))} aria-label={t("common.delete")}>×</button>
          </div>
        ))}
      </div>
      <form className="toolbar" onSubmit={add}>
        <input placeholder={t("settings.stageName")} value={name} onChange={(e) => setName(e.target.value)} required style={{ flex: 1, width: "auto" }} />
        <button className="btn primary">{t("settings.addStage")}</button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

export function SettingsPage({ settings, onSaved }: { settings: Settings; onSaved: () => void }) {
  const [form, setForm] = useState(settings);
  const [msg, setMsg] = useState("");
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm({ ...form, [k]: v });

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      const { companyName, primaryColor, openDays, opensAt, closesAt, slotMinutes } = form;
      await api("PATCH", "/settings", { companyName, primaryColor, openDays, opensAt, closesAt, slotMinutes });
      setMsg(t("common.saved"));
      onSaved();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <>
      <PageHead title={t("settings.title")} />
      <div className="grid2">
        <form className="card form" onSubmit={save}>
          <h2>{t("settings.company")}</h2>
          <div className="row">
            <label>
              {t("settings.companyName")}
              <input value={form.companyName} onChange={(e) => set("companyName", e.target.value)} required maxLength={60} />
            </label>
            <label>
              {t("settings.color")}
              <input type="color" value={form.primaryColor} onChange={(e) => set("primaryColor", e.target.value)} style={{ height: 40, padding: 2 }} />
            </label>
          </div>
          <h2 style={{ marginTop: 8 }}>{t("settings.hours")}</h2>
          <div className="days" role="group" aria-label={t("settings.openDays")}>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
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
            <label>
              {t("settings.opensAt")}
              <input type="time" value={form.opensAt} onChange={(e) => set("opensAt", e.target.value)} required />
            </label>
            <label>
              {t("settings.closesAt")}
              <input type="time" value={form.closesAt} onChange={(e) => set("closesAt", e.target.value)} required />
            </label>
          </div>
          <label>
            {t("settings.slot")}
            <input type="number" min={10} max={480} value={form.slotMinutes} onChange={(e) => set("slotMinutes", Number(e.target.value))} />
          </label>
          <p className="muted">{t("settings.timeZone", { tz: settings.timeZone })}</p>
          {msg && <p className="pill">{msg}</p>}
          <div>
            <button className="btn primary">{t("common.save")}</button>
          </div>
        </form>
        <StagesEditor />
      </div>
    </>
  );
}
