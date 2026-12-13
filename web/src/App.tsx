import { useEffect } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { setSession, setTimeZone, useLoad, useSession } from "./api";
import { Lang, setLang, t, useLang } from "./i18n";
import { Agenda } from "./pages/Agenda";
import { Board } from "./pages/Board";
import { Chat } from "./pages/Chat";
import { ContactDetail } from "./pages/ContactDetail";
import { Contacts } from "./pages/Contacts";
import { Login } from "./pages/Login";
import { SettingsPage } from "./pages/Settings";
import { Tasks } from "./pages/Tasks";
import type { Settings } from "./ui";

export function App() {
  useLang();
  const session = useSession();
  if (!session) return <Login />;
  return <Shell />;
}

function Shell() {
  const lang = useLang();
  const { data: settings, reload } = useLoad<Settings>("/settings");

  useEffect(() => {
    if (!settings) return;
    setTimeZone(settings.timeZone);
    document.documentElement.style.setProperty("--primary", settings.primaryColor);
    document.title = `${settings.companyName} · CRM Inova Community`;
  }, [settings]);

  if (!settings) return <p className="muted" style={{ padding: 32 }}>{t("common.loading")}</p>;

  const links: [string, Parameters<typeof t>[0]][] = [
    ["/", "nav.board"],
    ["/contacts", "nav.contacts"],
    ["/agenda", "nav.agenda"],
    ["/tasks", "nav.tasks"],
    ["/chat", "nav.chat"],
    ["/settings", "nav.settings"],
  ];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          {settings.companyName}
          <small>{t("appName")} {t("edition")}</small>
        </div>
        <nav className="nav">
          {links.map(([to, key]) => (
            <NavLink key={to} to={to} end={to === "/"}>
              {t(key)}
            </NavLink>
          ))}
        </nav>
        <div className="spacer" />
        <div className="lang" role="group" aria-label={t("settings.language")}>
          {(["pt", "en"] as Lang[]).map((l) => (
            <button key={l} className={lang === l ? "on" : ""} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <nav className="nav">
          <button onClick={() => setSession(null)}>{t("nav.logout")}</button>
        </nav>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Board />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactDetail />} />
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/settings" element={<SettingsPage settings={settings} onSaved={reload} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
