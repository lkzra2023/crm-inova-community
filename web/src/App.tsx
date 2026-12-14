import { CalendarDays, CheckSquare, Home as HomeIcon, Kanban, LogOut, MessageCircle, Moon, Settings as SettingsIcon, Sun, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { api, setCurrency, setSession, setTimeZone, useLoad, useSession } from "./api";
import { Key, Lang, setLang, t, useLang } from "./i18n";
import { Agenda } from "./pages/Agenda";
import { Board } from "./pages/Board";
import { Chat } from "./pages/Chat";
import { ContactDetail } from "./pages/ContactDetail";
import { Contacts } from "./pages/Contacts";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { SettingsPage } from "./pages/Settings";
import { Tasks } from "./pages/Tasks";
import { AppContext, AppState, Avatar, ConfirmHost, Settings, TeamUser, Toasts } from "./ui";

const THEME = "crm-inova-community:theme";
function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem(THEME) === "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem(THEME, dark ? "dark" : "light");
  }, [dark]);
  return [dark, setDark] as const;
}

export function App() {
  useLang();
  useTheme();
  const session = useSession();
  return (
    <>
      {session ? <Shell /> : <Login />}
      <Toasts />
      <ConfirmHost />
    </>
  );
}

function Shell() {
  const lang = useLang();
  const session = useSession()!;
  const [dark, setDark] = useTheme();
  const { data: settings, reload: reloadSettings } = useLoad<Settings>("/settings");
  const { data: users, reload: reloadUsers } = useLoad<TeamUser[]>("/users");
  const { data: me } = useLoad<typeof session.user>("/auth/me");
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!settings) return;
    setTimeZone(settings.timeZone);
    setCurrency(settings.currency);
    document.documentElement.style.setProperty("--primary", settings.primaryColor);
    document.title = `${settings.companyName} · CRM Inova`;
  }, [settings]);

  // Unanswered conversations badge in the menu.
  useEffect(() => {
    const tick = () => api<{ unreadConversations: number }>("GET", "/dashboard").then((d) => setUnread(d.unreadConversations)).catch(() => {});
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const state = useMemo<AppState | null>(
    () => (settings && users ? { me: me ?? session.user, settings, users, reloadSettings, reloadUsers } : null),
    [settings, users, me, session.user, reloadSettings, reloadUsers],
  );
  if (!state) return <div className="muted" style={{ padding: 32 }}>{t("common.loading")}</div>;

  const work: [string, Key, typeof HomeIcon][] = [
    ["/", "nav.home", HomeIcon],
    ["/pipeline", "nav.board", Kanban],
    ["/contacts", "nav.contacts", Users],
    ["/chat", "nav.chat", MessageCircle],
    ["/agenda", "nav.agenda", CalendarDays],
    ["/tasks", "nav.tasks", CheckSquare],
  ];

  return (
    <AppContext.Provider value={state}>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">{state.settings.companyName.trim()[0]?.toUpperCase() ?? "C"}</div>
            <div className="brand-name">
              {state.settings.companyName}
              <small>{t("appName")} {t("edition")}</small>
            </div>
          </div>
          <div className="nav-group">{t("nav.work")}</div>
          {work.map(([to, key, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} className="nav-link">
              <Icon size={18} />
              {t(key)}
              {to === "/chat" && unread > 0 && <span className="badge count">{unread}</span>}
            </NavLink>
          ))}
          <div className="nav-group">{t("nav.manage")}</div>
          <NavLink to="/settings" className="nav-link">
            <SettingsIcon size={18} />
            {t("nav.settings")}
          </NavLink>
          <div className="spacer" />
          <div className="prefs">
            <div className="seg" role="group" aria-label={t("settings.language")}>
              {(["pt", "en"] as Lang[]).map((l) => (
                <button key={l} className={lang === l ? "on" : ""} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
              ))}
            </div>
            <button className="btn ghost sm icon" onClick={() => setDark(!dark)} aria-label={t("nav.theme")} title={t("nav.theme")}>
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
          <div className="user-card">
            <Avatar name={state.me.name} size={34} />
            <div className="grow">
              <div className="strong truncate">{state.me.name}</div>
              <div className="muted small">{t(`role.${state.me.role}` as Key)}</div>
            </div>
            <button className="btn ghost sm icon" onClick={() => setSession(null)} aria-label={t("nav.logout")} title={t("nav.logout")}>
              <LogOut size={16} />
            </button>
          </div>
        </aside>
        <main className="main">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/pipeline" element={<Board />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/contacts/:id" element={<ContactDetail />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AppContext.Provider>
  );
}
