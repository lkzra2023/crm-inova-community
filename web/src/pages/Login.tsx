// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { CalendarDays, Kanban, MessageCircle } from "lucide-react";
import { FormEvent, useState } from "react";
import { api, setSession, SessionUser, useLoad } from "../api";
import { t } from "../i18n";
import { Credits } from "../ui";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: health } = useLoad<{ demo: boolean }>("/health");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setSession(await api<{ token: string; user: SessionUser }>("POST", "/auth/login", { email, password }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-art">
        <div className="brand" style={{ padding: 0 }}>
          <div className="brand-mark" style={{ background: "rgb(255 255 255 / 0.2)" }}>C</div>
          <div className="brand-name">
            {t("appName")}
            <small style={{ color: "rgb(255 255 255 / 0.7)" }}>{t("edition")}</small>
          </div>
        </div>
        <div>
          <h2>{t("login.subtitle")}</h2>
          <ul>
            <li><Kanban size={18} /> {t("nav.board")}</li>
            <li><MessageCircle size={18} /> WhatsApp</li>
            <li><CalendarDays size={18} /> {t("nav.agenda")}</li>
          </ul>
        </div>
        <span className="small" style={{ opacity: 0.7 }}>AGPL-3.0</span>
      </div>
      <div className="login-form">
        <form className="form" onSubmit={submit}>
          <div>
            <h1>{t("login.title")}</h1>
            <p className="muted" style={{ marginTop: 6 }}>{t("login.subtitle")}</p>
          </div>
          <label className="field">
            {t("login.email")}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="username" />
          </label>
          <label className="field">
            {t("login.password")}
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy} style={{ height: 40 }}>{t("login.submit")}</button>
          {health?.demo && <p className="help">{t("login.demoHint")}</p>}
          <Credits />
        </form>
      </div>
    </div>
  );
}
