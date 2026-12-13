import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, fmtDate, useLoad } from "../api";
import { t } from "../i18n";
import { Contact, ContactForm, PageHead, Stage } from "../ui";

type Column = Stage & { contacts: Contact[]; total: number };

export function Board() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const { data, reload, setData } = useLoad<{ stages: Column[] }>(`/pipeline/board${query ? `?search=${encodeURIComponent(query)}` : ""}`);

  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  async function drop(contactId: string, stageId: string) {
    setOver(null);
    if (!data) return;
    const from = data.stages.find((s) => s.contacts.some((c) => c._id === contactId));
    if (!from || from._id === stageId) return;
    const card = from.contacts.find((c) => c._id === contactId)!;
    // Move right away on screen; the server answer reloads the board.
    setData({
      stages: data.stages.map((s) =>
        s._id === from._id
          ? { ...s, contacts: s.contacts.filter((c) => c._id !== contactId), total: s.total - 1 }
          : s._id === stageId
            ? { ...s, contacts: [card, ...s.contacts], total: s.total + 1 }
            : s,
      ),
    });
    await api("PATCH", `/contacts/${contactId}/stage`, { stageId }).finally(reload);
  }

  return (
    <>
      <PageHead title={t("board.title")} subtitle={t("board.subtitle")}>
        <input className="search" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("common.search")} />
        <button className="btn primary" onClick={() => setCreating(true)}>{t("contacts.new")}</button>
      </PageHead>
      {!data ? (
        <p className="muted">{t("common.loading")}</p>
      ) : (
        <div className="board">
          {data.stages.map((s) => (
            <section
              key={s._id}
              className={`col${over === s._id ? " over" : ""}`}
              style={{ ["--col" as string]: s.color }}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(s._id);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => drop(e.dataTransfer.getData("text/plain"), s._id)}
            >
              <div className="col-head">
                <span>{s.name}</span>
                <span className="count">{s.total}</span>
              </div>
              {s.contacts.map((c) => (
                <div
                  key={c._id}
                  className="deal"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", c._id)}
                  onClick={() => navigate(`/contacts/${c._id}`)}
                >
                  <strong>{c.name}</strong>
                  <span className="muted">{c.phone ? `+${c.phone}` : c.email}</span>
                  <div className="muted" style={{ fontSize: "0.75rem" }}>{t("board.inStageSince", { date: fmtDate(c.stageEnteredAt) })}</div>
                </div>
              ))}
              {s.total > s.contacts.length && <p className="muted">{t("board.moreHidden", { n: s.total - s.contacts.length })}</p>}
            </section>
          ))}
        </div>
      )}
      {creating && data && (
        <ContactForm
          stages={data.stages}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            reload();
          }}
        />
      )}
    </>
  );
}
