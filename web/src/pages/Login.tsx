import { FormEvent, useState } from "react";
import { api, setSession, SessionUser } from "../api";
import { t } from "../i18n";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<{ token: string; user: SessionUser }>("POST", "/auth/login", { email, password });
      setSession(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="card form" onSubmit={submit}>
        <div>
          <h1>{t("appName")}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>{t("edition")} · {t("login.title")}</p>
        </div>
        <label>
          {t("login.email")}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="username" />
        </label>
        <label>
          {t("login.password")}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>{t("login.submit")}</button>
        <p className="muted">{t("login.demoHint")}</p>
      </form>
    </div>
  );
}
