import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, fmtDateTime, fmtTime, useLoad } from "../api";
import { t } from "../i18n";
import { Modal, PageHead } from "../ui";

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

/** WhatsApp connection: status, QR code and disconnect. */
function WhatsappButton() {
  const { data: status, reload } = useLoad<WaStatus>("/whatsapp/status");
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || status?.status === "WORKING") return;
    const tick = async () => {
      try {
        const s = await api<WaStatus>("GET", "/whatsapp/status");
        if (s.status === "SCAN_QR_CODE") setQr((await api<{ image: string }>("GET", "/whatsapp/qr")).image);
        if (s.status === "WORKING") reload();
      } catch (e) {
        setError((e as Error).message);
      }
    };
    void tick();
    const id = setInterval(tick, 5000);
    return () => clearInterval(id);
  }, [open, status?.status, reload]);

  const connected = status?.status === "WORKING";
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        <span className="dot" style={{ background: connected ? "var(--ok)" : "var(--muted)" }} />
        {t("wa.title")}
      </button>
      {open && status && (
        <Modal title={t("wa.title")} onClose={() => setOpen(false)}>
          {!status.configured ? (
            <p>{t("wa.notConfigured")}</p>
          ) : connected ? (
            <p>{t("wa.connected")}{status.number ? ` · +${status.number}` : ""}</p>
          ) : (
            <>
              <p className="muted">{t("wa.scan")}</p>
              {qr ? <img src={qr} alt="QR code" style={{ width: 260, display: "block", margin: "0 auto" }} /> : <p className="muted">{t("wa.disconnected")}</p>}
            </>
          )}
          {error && <p className="error">{error}</p>}
          <div className="modal-actions">
            {status.configured && !connected && (
              <button className="btn primary" onClick={() => api("POST", "/whatsapp/start").then(reload).catch((e) => setError(e.message))}>{t("wa.connect")}</button>
            )}
            {connected && (
              <button className="btn danger" onClick={() => api("POST", "/whatsapp/logout").then(reload)}>{t("wa.logout")}</button>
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
  const { data: convs, reload } = useLoad<Conversation[]>(`/conversations?search=${encodeURIComponent(search)}`);
  const { data: thread, reload: reloadThread } = useLoad<{ conversation: Conversation; messages: Message[] }>(
    active ? `/conversations/${active}/messages` : null,
  );
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);

  // Simple polling keeps the screen fresh without websockets.
  useEffect(() => {
    const id = setInterval(() => {
      reload();
      if (active) reloadThread();
    }, 5000);
    return () => clearInterval(id);
  }, [active, reload, reloadThread]);

  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [thread?.messages.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!active || !text.trim()) return;
    setError("");
    try {
      await api("POST", `/conversations/${active}/messages`, { text });
      setText("");
      reloadThread();
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <PageHead title={t("chat.title")}>
        <input className="search" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("common.search")} />
        <WhatsappButton />
      </PageHead>
      <div className="chat">
        <div className="convs">
          {convs?.map((c) => (
            <div key={c._id} className={`conv${c._id === active ? " active" : ""}`} onClick={() => setParams({ c: c._id })}>
              {c.unread > 0 && <span className="badge">{c.unread}</span>}
              <strong>{c.contactId?.name}</strong>
              <div className="muted" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.lastMessagePreview || "—"}</div>
              <div className="muted" style={{ fontSize: "0.7rem" }}>{fmtDateTime(c.lastMessageAt)}</div>
            </div>
          ))}
          {convs && !convs.length && <p className="muted" style={{ padding: 16 }}>{t("common.empty")}</p>}
        </div>
        <div className="thread">
          {!thread ? (
            <p className="muted" style={{ margin: "auto" }}>{t("chat.empty")}</p>
          ) : (
            <>
              <div className="composer" style={{ borderTop: 0, borderBottom: "1px solid var(--border)" }}>
                <Link to={`/contacts/${thread.conversation.contactId._id}`}><strong>{thread.conversation.contactId.name}</strong></Link>
                <span className="muted">{thread.conversation.contactId.phone ? `+${thread.conversation.contactId.phone}` : t("chat.noPhone")}</span>
              </div>
              <div className="msgs">
                {thread.messages.map((m) => (
                  <div key={m._id} className={`bubble ${m.direction}`}>
                    {m.text}
                    <time>{fmtTime(m.at)}</time>
                  </div>
                ))}
                <div ref={end} />
              </div>
              {error && <p className="error" style={{ padding: "0 12px" }}>{error}</p>}
              <form className="composer" onSubmit={send}>
                <input placeholder={t("chat.placeholder")} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("chat.placeholder")} />
                <button className="btn primary" disabled={!text.trim()}>{t("chat.send")}</button>
              </form>
            </>
          )}
        </div>
      </div>
    </>
  );
}
