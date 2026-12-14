// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { MessageCircle, Send, Zap } from "lucide-react";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, dayKey, fmtDay, fmtTime, useLoad } from "../api";
import { t } from "../i18n";
import { Avatar, Empty, isAdmin, Modal, PageHead, toastError, useApp } from "../ui";
import { SearchInput, useDebounced } from "./Board";

interface Conversation {
  _id: string;
  contactId: { _id: string; name: string; phone?: string };
  lastMessageAt?: string;
  lastMessagePreview: string;
  unread: number;
}
interface Message {
  _id: string;
  direction: "in" | "out";
  text: string;
  at: string;
}
interface WaStatus {
  configured: boolean;
  status: string;
  number?: string;
}
interface QuickReply {
  _id: string;
  title: string;
  text: string;
}

/** Fills `{nome}` / `{name}` with the contact's first name. */
export function fillQuickReply(text: string, contactName: string) {
  const first = contactName.trim().split(/\s+/)[0] ?? "";
  return text.replace(/\{(nome|name)\}/gi, first);
}

/** Short time for the conversation list: hour today, day otherwise. */
function when(iso?: string) {
  if (!iso) return "";
  return dayKey(iso) === dayKey(new Date()) ? fmtTime(iso) : fmtDay(iso).split(",").pop()?.trim() ?? "";
}

/** WhatsApp connection: status, QR code and disconnect. */
function WhatsappButton() {
  const { me } = useApp();
  const { data: status, reload } = useLoad<WaStatus>("/whatsapp/status");
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState("");

  useEffect(() => {
    if (!open || !status?.configured || status.status === "WORKING") return;
    const tick = async () => {
      try {
        const s = await api<WaStatus>("GET", "/whatsapp/status");
        if (s.status === "SCAN_QR_CODE") setQr((await api<{ image: string }>("GET", "/whatsapp/qr")).image);
        if (s.status === "WORKING") reload();
      } catch {
        /* the QR may not be ready yet */
      }
    };
    void tick();
    const id = setInterval(tick, 5000);
    return () => clearInterval(id);
  }, [open, status?.configured, status?.status, reload]);

  const connected = status?.status === "WORKING";
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        <span className="dot" style={{ background: connected ? "var(--ok)" : "var(--muted)" }} />
        {t("wa.title")} · {connected ? t("wa.connected") : t("wa.disconnected")}
      </button>
      {open && status && (
        <Modal title={t("wa.title")} onClose={() => setOpen(false)} width={420}>
          {!status.configured ? (
            <p>{t("wa.notConfigured")}</p>
          ) : connected ? (
            <p>{t("wa.connected")}{status.number ? ` · +${status.number}` : ""}</p>
          ) : (
            <div className="stack">
              <p className="muted">{t("wa.scan")}</p>
              {qr && <img src={qr} alt="QR code" style={{ width: 260, margin: "0 auto", borderRadius: 12 }} />}
            </div>
          )}
          {status.configured && !isAdmin(me) && <p className="help" style={{ marginTop: 12 }}>{t("wa.adminOnly")}</p>}
          <div className="modal-actions">
            {status.configured && isAdmin(me) && !connected && (
              <button className="btn primary" onClick={() => api("POST", "/whatsapp/start").then(reload).catch(toastError)}>{t("wa.connect")}</button>
            )}
            {connected && isAdmin(me) && (
              <button className="btn danger" onClick={() => api("POST", "/whatsapp/logout").then(reload).catch(toastError)}>{t("wa.logout")}</button>
            )}
            <button className="btn" onClick={() => setOpen(false)}>{t("common.close")}</button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function Chat() {
  const [params, setParams] = useSearchParams();
  const active = params.get("c");
  const [search, setSearch] = useState("");
  const query = useDebounced(search);
  const { data: convs, reload } = useLoad<Conversation[]>(`/conversations?search=${encodeURIComponent(query)}`);
  const { data: thread, reload: reloadThread } = useLoad<{ conversation: Conversation; messages: Message[] }>(active ? `/conversations/${active}/messages` : null);
  const { data: quick } = useLoad<QuickReply[]>("/quick-replies");
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const [pick, setPick] = useState(0);
  const end = useRef<HTMLDivElement>(null);

  // Simple polling keeps the screen fresh without websockets.
  useEffect(() => {
    const id = setInterval(() => {
      reload();
      if (active) reloadThread();
    }, 5000);
    return () => clearInterval(id);
  }, [active, reload, reloadThread]);

  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [thread?.messages.length, active]);

  const filter = text.startsWith("/") ? text.slice(1).toLowerCase() : "";
  const options = (quick ?? []).filter((q) => !filter || q.title.toLowerCase().includes(filter) || q.text.toLowerCase().includes(filter));
  const showMenu = (menu || text.startsWith("/")) && !!thread;

  function applyReply(q: QuickReply) {
    setText(fillQuickReply(q.text, thread?.conversation.contactId.name ?? ""));
    setMenu(false);
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!active || !text.trim()) return;
    try {
      await api("POST", `/conversations/${active}/messages`, { text });
      setText("");
      reloadThread();
      reload();
    } catch (err) {
      toastError(err);
    }
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (showMenu && options.length) {
      if (e.key === "ArrowDown") return (e.preventDefault(), setPick((pick + 1) % options.length));
      if (e.key === "ArrowUp") return (e.preventDefault(), setPick((pick - 1 + options.length) % options.length));
      if (e.key === "Enter") return (e.preventDefault(), applyReply(options[pick] ?? options[0]));
      if (e.key === "Escape") return setMenu(false), setText(text.startsWith("/") ? "" : text);
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  let lastDay = "";
  return (
    <>
      <PageHead title={t("chat.title")}>
        <SearchInput value={search} onChange={setSearch} />
        <WhatsappButton />
      </PageHead>
      <div className="card chat">
        <div className="convs">
          {convs?.map((c) => (
            <div key={c._id} className={`conv${c._id === active ? " active" : ""}`} onClick={() => setParams({ c: c._id })}>
              <Avatar name={c.contactId?.name ?? "?"} size={40} />
              <div className="grow">
                <div className="conv-top">
                  <strong className="truncate">{c.contactId?.name}</strong>
                  <span className="muted small">{when(c.lastMessageAt)}</span>
                </div>
                <div className="conv-top">
                  <span className="muted small truncate">{c.lastMessagePreview || "—"}</span>
                  {c.unread > 0 && <span className="badge count">{c.unread}</span>}
                </div>
              </div>
            </div>
          ))}
          {convs && !convs.length && <Empty icon={<MessageCircle size={22} />} title={t("common.empty")} text={t("chat.noConversations")} />}
        </div>
        <div className="thread">
          {!thread ? (
            <Empty icon={<MessageCircle size={22} />} title={t("chat.empty")} />
          ) : (
            <>
              <div className="thread-head">
                <Avatar name={thread.conversation.contactId.name} size={38} />
                <div className="grow">
                  <Link to={`/contacts/${thread.conversation.contactId._id}`} className="strong">{thread.conversation.contactId.name}</Link>
                  <div className="muted small">{thread.conversation.contactId.phone ? `+${thread.conversation.contactId.phone}` : t("chat.noPhone")}</div>
                </div>
              </div>
              <div className="msgs">
                {thread.messages.map((m) => {
                  const day = dayKey(m.at);
                  const sep = day !== lastDay;
                  lastDay = day;
                  return (
                    <div key={m._id} style={{ display: "contents" }}>
                      {sep && <div className="day-sep">{fmtDay(m.at)}</div>}
                      <div className={`bubble ${m.direction}`}>
                        {m.text}
                        <time>{fmtTime(m.at)}</time>
                      </div>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>
              <form className="composer" onSubmit={send}>
                {showMenu && (
                  <div className="quick-menu" role="listbox" aria-label={t("chat.quick")}>
                    {!options.length && <p className="muted small" style={{ padding: 8 }}>{t("chat.noQuick")}</p>}
                    {options.map((q, i) => (
                      <button type="button" key={q._id} className={i === pick ? "on" : ""} onMouseDown={(e) => (e.preventDefault(), applyReply(q))}>
                        <div className="strong">{q.title}</div>
                        <div className="muted small truncate">{q.text}</div>
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" className="btn icon" onClick={() => setMenu(!menu)} aria-label={t("chat.quick")} title={t("chat.quick")}>
                  <Zap size={16} />
                </button>
                <textarea
                  rows={1}
                  placeholder={t("chat.placeholder")}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setPick(0);
                  }}
                  onKeyDown={onKey}
                  aria-label={t("chat.placeholder")}
                  style={{ resize: "none", maxHeight: 140 }}
                />
                <button className="btn primary" disabled={!text.trim() || text.startsWith("/")}>
                  <Send size={16} /> {t("chat.send")}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </>
  );
}
