// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import {
  Bell,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Home as HomeIcon,
  KeyRound,
  Kanban,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings as SettingsIcon,
  Sun,
  Users,
} from "lucide-react";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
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
import { AppContext, AppState, Avatar, ConfirmHost, Contact, Credits, Settings, TeamUser, Toasts } from "./ui";

const THEME = "crm-inova-community:theme";
const PINNED = "crm-inova-community:menu-pinned";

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

interface Pulse {
  lateTasks: number;
  unreadConversations: number;
  todayAppointments: unknown[];
}
type Notice = [to: string, text: string, icon: typeof Bell, tone: string];

/** Small menu that opens under a button and closes on outside click or Esc. */
function Dropdown({ button, label, children }: { button: ReactNode; label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="dropdown" ref={ref}>
      <button className="top-btn" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {button}
      </button>
      {open && <div className="dropdown-panel end">{children(() => setOpen(false))}</div>}
    </div>
  );
}

/** Contact search in the top bar (Ctrl+K). */
function QuickSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Contact[]>([]);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    const q = text.trim();
    if (!q) return setResults([]);
    const id = setTimeout(() => {
      api<{ items: Contact[] }>("GET", `/contacts?pageSize=6&search=${encodeURIComponent(q)}`)
        .then((r) => setResults(r.items))
        .catch(() => setResults([]));
    }, 220);
    return () => clearTimeout(id);
  }, [text]);

  function go(c: Contact) {
    setText("");
    setOpen(false);
    input.current?.blur();
    navigate(`/contacts/${c._id}`);
  }

  return (
    <div className="quick-search">
      <Search size={16} />
      <input
        ref={input}
        value={text}
        placeholder={t("nav.quickSearch")}
        aria-label={t("nav.quickSearch")}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && results[0]) go(results[0]);
          if (e.key === "Escape") input.current?.blur();
        }}
      />
      <kbd>Ctrl K</kbd>
      {open && text.trim() && (
        <div className="dropdown-panel start search-results">
          {!results.length && <p className="muted small" style={{ padding: 10 }}>{t("nav.noResults")}</p>}
          {results.map((c) => (
            <button key={c._id} className="menu-item" onMouseDown={(e) => (e.preventDefault(), go(c))}>
              <Avatar name={c.name} size={28} />
              <span className="grow truncate">
                <span className="strong">{c.name}</span>
                <span className="muted small" style={{ display: "block" }}>{c.phone ? `+${c.phone}` : (c.email ?? "")}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Shell() {
  const lang = useLang();
  const session = useSession()!;
  const location = useLocation();
  const [dark, setDark] = useTheme();
  const { data: settings, reload: reloadSettings } = useLoad<Settings>("/settings");
  const { data: users, reload: reloadUsers } = useLoad<TeamUser[]>("/users");
  const { data: me } = useLoad<typeof session.user>("/auth/me");
  const [pulse, setPulse] = useState<Pulse | null>(null);

  // Menu: pinned open, or a rail of icons that opens while the mouse (or keyboard focus) is on it.
  const [pinned, setPinnedState] = useState(() => localStorage.getItem(PINNED) !== "0");
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hoverTimer = useRef<number>();
  const expanded = pinned || hover || focus || mobileOpen;
  const setPinned = (v: boolean) => {
    setPinnedState(v);
    setHover(false);
    localStorage.setItem(PINNED, v ? "1" : "0");
  };
  const hoverTo = (v: boolean) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setHover(v), v ? 90 : 160);
  };

  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    if (!expanded || pinned) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setHover(false);
      setMobileOpen(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [expanded, pinned]);

  useEffect(() => {
    if (!settings) return;
    setTimeZone(settings.timeZone);
    setCurrency(settings.currency);
    document.documentElement.style.setProperty("--primary", settings.primaryColor);
    document.title = `${settings.companyName} · CRM Inova`;
  }, [settings]);

  // Counters for the menu badges and the notifications bell.
  useEffect(() => {
    const tick = () => api<Pulse>("GET", "/dashboard").then(setPulse).catch(() => {});
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [location.pathname]);

  const state = useMemo<AppState | null>(
    () => (settings && users ? { me: me ?? session.user, settings, users, reloadSettings, reloadUsers } : null),
    [settings, users, me, session.user, reloadSettings, reloadUsers],
  );
  if (!state) return <div className="muted" style={{ padding: 32 }}>{t("common.loading")}</div>;

  const unread = pulse?.unreadConversations ?? 0;
  const late = pulse?.lateTasks ?? 0;
  const today = pulse?.todayAppointments.length ?? 0;
  const work: [string, Key, typeof HomeIcon, number][] = [
    ["/", "nav.home", HomeIcon, 0],
    ["/pipeline", "nav.board", Kanban, 0],
    ["/contacts", "nav.contacts", Users, 0],
    ["/chat", "nav.chat", MessageCircle, unread],
    ["/agenda", "nav.agenda", CalendarDays, 0],
    ["/tasks", "nav.tasks", CheckSquare, late],
  ];
  const notices: Notice[] = [];
  if (unread) notices.push(["/chat", t("nav.unread", { n: unread }), MessageCircle, "#15b79e"]);
  if (late) notices.push(["/tasks", t("nav.lateTasks", { n: late }), CheckSquare, "#d92d20"]);
  if (today) notices.push(["/agenda", t("nav.todayAppts", { n: today }), CalendarDays, "#0ba5ec"]);

  const link = (to: string, key: Key, Icon: typeof HomeIcon, count = 0) => (
    <NavLink key={to} to={to} end={to === "/"} className="nav-link" title={expanded ? undefined : t(key)}>
      <Icon size={19} />
      <span className="nav-label">{t(key)}</span>
      {count > 0 && <span className="badge count">{count > 99 ? "99+" : count}</span>}
    </NavLink>
  );

  return (
    <AppContext.Provider value={state}>
      <div className="shell">
        <aside
          className="rail"
          data-pinned={pinned || undefined}
          data-expanded={expanded || undefined}
          data-mobile-open={mobileOpen || undefined}
          onPointerEnter={(e) => e.pointerType === "mouse" && !pinned && hoverTo(true)}
          onPointerLeave={() => !pinned && hoverTo(false)}
          // Only keyboard focus keeps it open: a mouse click also focuses the link, and the menu must still close when the mouse leaves.
          onFocus={(e) => setFocus((e.target as HTMLElement).matches(":focus-visible"))}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFocus(false)}
        >
          <div className="rail-panel">
            <div className="brand">
              <div className="brand-mark">{state.settings.companyName.trim()[0]?.toUpperCase() ?? "C"}</div>
              <div className="brand-name">
                {state.settings.companyName}
                <small>{t("appName")} {t("edition")}</small>
              </div>
            </div>
            <div className="nav-group"><span>{t("nav.work")}</span></div>
            {work.map(([to, key, Icon, count]) => link(to, key, Icon, count))}
            <div className="nav-group"><span>{t("nav.manage")}</span></div>
            {link("/settings", "nav.settings", SettingsIcon)}
            <div className="spacer" />
            <button
              className="nav-link pin"
              onClick={() => setPinned(!pinned)}
              title={pinned ? t("nav.unpin") : t("nav.pin")}
              aria-label={pinned ? t("nav.unpin") : t("nav.pin")}
            >
              {pinned ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />}
              <span className="nav-label">{pinned ? t("nav.unpin") : t("nav.pin")}</span>
            </button>
          </div>
        </aside>
        {mobileOpen && <div className="scrim" onClick={() => setMobileOpen(false)} />}

        <div className="main-col">
          <header className="topbar">
            <button className="top-btn mobile-only" onClick={() => setMobileOpen(true)} aria-label={t("nav.menu")}>
              <Menu size={19} />
            </button>
            <QuickSearch />
            <div className="grow" />
            <Dropdown
              label={t("nav.notifications")}
              button={
                <>
                  <Bell size={18} />
                  {notices.length > 0 && <span className="ping" />}
                </>
              }
            >
              {(close) => (
                <>
                  <div className="dropdown-title strong">{t("nav.notifications")}</div>
                  {!notices.length && <p className="muted small" style={{ padding: "6px 10px 10px" }}>{t("nav.noNotifications")}</p>}
                  {notices.map(([to, text, Icon, tone]) => (
                    <Link key={to} to={to} className="menu-item" onClick={close}>
                      <span className="notice-icon" style={{ "--tone": tone } as React.CSSProperties}>
                        <Icon size={15} />
                      </span>
                      <span className="grow">{text}</span>
                    </Link>
                  ))}
                </>
              )}
            </Dropdown>
            <button className="top-btn" onClick={() => setDark(!dark)} aria-label={t("nav.theme")} title={t("nav.theme")}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Dropdown
              label={state.me.name}
              button={
                <span className="user-btn">
                  <Avatar name={state.me.name} size={30} />
                  <span className="user-text">
                    <span className="strong truncate">{state.me.name}</span>
                    <span className="muted small">{t(`role.${state.me.role}` as Key)}</span>
                  </span>
                  <ChevronDown size={14} className="muted" />
                </span>
              }
            >
              {(close) => (
                <>
                  <div className="dropdown-title">
                    <div className="strong">{state.me.name}</div>
                    <div className="muted small">{state.me.email}</div>
                  </div>
                  <div className="menu-row">
                    <span className="muted small">{t("nav.language")}</span>
                    <div className="seg" role="group" aria-label={t("nav.language")}>
                      {(["pt", "en"] as Lang[]).map((l) => (
                        <button key={l} className={lang === l ? "on" : ""} onClick={() => setLang(l)}>
                          {l.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Link to="/settings?tab=account" className="menu-item" onClick={close}>
                    <KeyRound size={16} /> {t("nav.account")}
                  </Link>
                  <button className="menu-item danger" onClick={() => setSession(null)}>
                    <LogOut size={16} /> {t("nav.logout")}
                  </button>
                  <Credits />
                </>
              )}
            </Dropdown>
          </header>
          <main className="main" key={location.pathname}>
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
      </div>
    </AppContext.Provider>
  );
}
