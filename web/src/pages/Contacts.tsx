// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { ChevronLeft, ChevronRight, Plus, Upload, Users } from "lucide-react";
import { ChangeEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, fmtDate, fmtMoney, useLoad } from "../api";
import { t } from "../i18n";
import { Avatar, Contact, ContactForm, Empty, PageHead, Skeleton, Stage, StageBadge, toast, toastError } from "../ui";
import { OwnerTagFilters, SearchInput, useDebounced } from "./Board";
import { parseCsv } from "./csv";

export function Contacts() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [owner, setOwner] = useState("");
  const [tag, setTag] = useState("");
  const query = useDebounced(search);
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const { data: stages } = useLoad<Stage[]>("/stages");
  const params = new URLSearchParams({ page: String(page), ...(query && { search: query }), ...(owner && { owner }), ...(tag && { tag }) });
  const { data, reload } = useLoad<{ items: Contact[]; total: number; pageSize: number }>(`/contacts?${params}`);

  useEffect(() => setPage(1), [query, owner, tag]);

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const res = await api<{ created: number; skipped: number }>("POST", "/contacts/import", { rows: parseCsv(await file.text()) });
      toast(t("contacts.imported", res));
      reload();
    } catch (err) {
      toastError(err);
    }
  }

  const stageOf = (id?: string) => stages?.find((s) => s._id === id);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHead title={t("contacts.title")} subtitle={t("contacts.subtitle")}>
        <label className="btn" title={t("contacts.importHelp")}>
          <Upload size={16} /> {t("contacts.import")}
          <input type="file" accept=".csv,text/csv" onChange={importFile} hidden />
        </label>
        <button className="btn primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> {t("contacts.new")}
        </button>
      </PageHead>
      <div className="toolbar" style={{ marginBottom: 14 }}>
        <SearchInput value={search} onChange={setSearch} />
        <OwnerTagFilters owner={owner} setOwner={setOwner} tag={tag} setTag={setTag} />
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("contacts.name")}</th>
                <th>{t("contacts.stage")}</th>
                <th>{t("contacts.value")}</th>
                <th>{t("common.owner")}</th>
                <th>{t("contacts.createdAt")}</th>
              </tr>
            </thead>
            <tbody>
              {!data &&
                [0, 1, 2, 3, 4].map((i) => (
                  <tr key={i}>
                    <td colSpan={5}><Skeleton h={28} /></td>
                  </tr>
                ))}
              {data?.items.map((c) => (
                <tr key={c._id} className="click" onClick={() => navigate(`/contacts/${c._id}`)}>
                  <td>
                    <div className="person">
                      <Avatar name={c.name} size={34} />
                      <div className="grow">
                        <div className="strong truncate">
                          {c.name}
                          {c.tags.slice(0, 2).map((x) => (
                            <span key={x} className="tag" style={{ marginLeft: 6 }}>{x}</span>
                          ))}
                        </div>
                        <div className="muted small">{c.phone ? `+${c.phone}` : (c.email ?? "—")}</div>
                      </div>
                    </div>
                  </td>
                  <td><StageBadge stage={stageOf(c.stageId)} /></td>
                  <td className="strong">{fmtMoney(c.value) || <span className="muted">—</span>}</td>
                  <td>
                    {c.ownerId ? (
                      <div className="person">
                        <Avatar name={c.ownerId.name} size={24} />
                        <span className="truncate">{c.ownerId.name}</span>
                      </div>
                    ) : (
                      <span className="muted">{t("common.nobody")}</span>
                    )}
                  </td>
                  <td className="muted">{fmtDate(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && !data.items.length && (
          <Empty icon={<Users size={22} />} title={t("contacts.emptyTitle")} text={t("contacts.emptyText")}>
            <button className="btn primary" onClick={() => setCreating(true)} style={{ marginTop: 8 }}>
              <Plus size={16} /> {t("contacts.new")}
            </button>
          </Empty>
        )}
        {data && data.total > 0 && (
          <div className="card-head" style={{ borderBottom: 0, borderTop: "1px solid var(--border)" }}>
            <span className="muted">{t("contacts.total", { n: data.total })}</span>
            <div className="toolbar">
              <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft size={14} /> {t("contacts.prev")}
              </button>
              <span className="muted small">{page} / {pages}</span>
              <button className="btn sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                {t("contacts.next")} <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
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
