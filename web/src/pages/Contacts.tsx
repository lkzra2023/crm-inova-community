import { ChangeEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, fmtDate, useLoad } from "../api";
import { t } from "../i18n";
import { Contact, ContactForm, PageHead, Stage } from "../ui";
import { parseCsv } from "./csv";

export function Contacts() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");
  const { data: stages } = useLoad<Stage[]>("/stages");
  const { data, reload } = useLoad<{ items: Contact[]; total: number; pageSize: number }>(
    `/contacts?page=${page}&search=${encodeURIComponent(query)}`,
  );

  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const rows = parseCsv(await file.text());
    const res = await api<{ created: number; skipped: number }>("POST", "/contacts/import", { rows });
    setNotice(t("contacts.imported", res));
    reload();
  }

  const stageOf = (id?: string) => stages?.find((s) => s._id === id);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHead title={t("contacts.title")} subtitle={t("contacts.subtitle")}>
        <input className="search" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("common.search")} />
        <label className="btn" title={t("contacts.importHelp")}>
          {t("contacts.import")}
          <input type="file" accept=".csv,text/csv" onChange={importFile} hidden />
        </label>
        <button className="btn primary" onClick={() => setCreating(true)}>{t("contacts.new")}</button>
      </PageHead>
      {notice && <p className="pill" style={{ marginBottom: 12 }}>{notice}</p>}
      <div className="card" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>{t("contacts.name")}</th>
              <th>{t("contacts.phone")}</th>
              <th>{t("contacts.stage")}</th>
              <th>{t("contacts.createdAt")}</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((c) => {
              const s = stageOf(c.stageId);
              return (
                <tr key={c._id} onClick={() => navigate(`/contacts/${c._id}`)}>
                  <td>
                    <strong>{c.name}</strong>
                    {c.tags.map((tag) => (
                      <span key={tag} className="pill" style={{ marginLeft: 6 }}>{tag}</span>
                    ))}
                  </td>
                  <td>{c.phone ? `+${c.phone}` : "—"}</td>
                  <td>{s ? <><span className="dot" style={{ background: s.color }} />{s.name}</> : "—"}</td>
                  <td>{fmtDate(c.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data && !data.items.length && <p className="muted" style={{ padding: 16 }}>{t("common.empty")}</p>}
      </div>
      {data && (
        <div className="toolbar" style={{ marginTop: 12, justifyContent: "space-between" }}>
          <span className="muted">{t("contacts.total", { n: data.total })}</span>
          <div className="toolbar">
            <button className="btn small" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("contacts.prev")}</button>
            <span className="muted">{page} / {pages}</span>
            <button className="btn small" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("contacts.next")}</button>
          </div>
        </div>
      )}
      {creating && stages && (
        <ContactForm
          stages={stages}
          onClose={() => setCreating(false)}
          onDone={(c) => {
            setCreating(false);
            navigate(`/contacts/${c._id}`);
          }}
        />
      )}
    </>
  );
}
