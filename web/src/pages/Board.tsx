// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { Clock, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, daysSince, fmtMoney, useLoad } from "../api";
import { t } from "../i18n";
import { Avatar, Contact, ContactForm, LostReasonDialog, PageHead, Skeleton, Stage, toastError } from "../ui";

type Column = Stage & { contacts: Contact[]; total: number; value: number };

/** "Everyone / Only mine" and tag filters, shared by the board and the contact list. */
export function OwnerTagFilters({ owner, setOwner, tag, setTag }: { owner: string; setOwner: (v: string) => void; tag: string; setTag: (v: string) => void }) {
  const { data: tags } = useLoad<string[]>("/contacts/tags");
  return (
    <>
      <div className="seg" role="group">
        <button className={owner === "" ? "on" : ""} onClick={() => setOwner("")}>{t("common.all")}</button>
        <button className={owner === "me" ? "on" : ""} onClick={() => setOwner("me")}>{t("common.mine")}</button>
      </div>
      {!!tags?.length && (
        <select value={tag} onChange={(e) => setTag(e.target.value)} style={{ width: "auto" }} aria-label={t("contacts.tags")}>
          <option value="">{t("common.allTags")}</option>
          {tags.map((x) => (
            <option key={x} value={x}>{x}</option>
          ))}
        </select>
      )}
    </>
  );
}

export function SearchInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="input-icon search">
      <Search size={16} />
      <input placeholder={t("common.search")} value={value} onChange={(e) => onChange(e.target.value)} aria-label={t("common.search")} />
    </div>
  );
}

/** Debounced search text (waits for the person to stop typing). */
export function useDebounced(value: string, ms = 300) {
  const [out, setOut] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setOut(value.trim()), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return out;
}

export function Board() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [owner, setOwner] = useState("");
  const [tag, setTag] = useState("");
  const query = useDebounced(search);
  const [creating, setCreating] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [losing, setLosing] = useState<{ contactId: string; stage: Stage } | null>(null);
  const params = new URLSearchParams({ ...(query && { search: query }), ...(owner && { owner }), ...(tag && { tag }) });
  const { data, reload, setData } = useLoad<{ stages: Column[] }>(`/pipeline/board?${params}`);

  async function move(contactId: string, stageId: string, lostReason?: string) {
    if (!data) return;
    const from = data.stages.find((s) => s.contacts.some((c) => c._id === contactId));
    const to = data.stages.find((s) => s._id === stageId);
    if (!from || !to || from._id === stageId) return;
    if (to.kind === "lost" && !lostReason) return setLosing({ contactId, stage: to });
    const card = from.contacts.find((c) => c._id === contactId)!;
    const v = card.value ?? 0;
    // Move right away on screen; the server answer reloads the board.
    setData({
      stages: data.stages.map((s) =>
        s._id === from._id
          ? { ...s, contacts: s.contacts.filter((c) => c._id !== contactId), total: s.total - 1, value: s.value - v }
          : s._id === stageId
            ? { ...s, contacts: [{ ...card, stageEnteredAt: new Date().toISOString() }, ...s.contacts], total: s.total + 1, value: s.value + v }
            : s,
      ),
    });
    await api("PATCH", `/contacts/${contactId}/stage`, { stageId, lostReason }).catch(toastError).finally(reload);
  }

  return (
    <>
      <PageHead title={t("board.title")} subtitle={t("board.subtitle")}>
        <SearchInput value={search} onChange={setSearch} />
        <OwnerTagFilters owner={owner} setOwner={setOwner} tag={tag} setTag={setTag} />
        <button className="btn primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> {t("contacts.new")}
        </button>
      </PageHead>
      {!data ? (
        <div className="board">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="col" style={{ ["--col" as string]: "#98a2b3" }}>
              <Skeleton h={20} w={120} />
              <div style={{ height: 12 }} />
              <Skeleton h={88} />
            </div>
          ))}
        </div>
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
              onDrop={(e) => {
                setOver(null);
                void move(e.dataTransfer.getData("text/plain"), s._id);
              }}
            >
              <div className="col-head">
                <div className="col-title">
                  <span className="dot" />
                  <span className="truncate">{s.name}</span>
                  <span className="n">{s.total}</span>
                </div>
                <div className="col-sum">{fmtMoney(s.value) || "—"}</div>
                <div className="col-bar" />
              </div>
              {s.contacts.map((c) => {
                const days = daysSince(c.stageEnteredAt);
                return (
                  <article
                    key={c._id}
                    className={`deal${dragging === c._id ? " dragging" : ""}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", c._id);
                      setDragging(c._id);
                    }}
                    onDragEnd={() => setDragging(null)}
                    onClick={() => navigate(`/contacts/${c._id}`)}
                  >
                    <div className="deal-top">
                      <Avatar name={c.name} size={30} />
                      <div className="grow">
                        <div className="strong truncate">{c.name}</div>
                        <div className="muted small truncate">{c.phone ? `+${c.phone}` : c.email}</div>
                      </div>
                    </div>
                    {(c.value != null || c.lostReason) && (
                      <div className="deal-value">
                        {fmtMoney(c.value)}
                        {c.lostReason && <div className="muted small truncate" style={{ fontWeight: 500 }}>{c.lostReason}</div>}
                      </div>
                    )}
                    {!!c.tags.length && (
                      <div className="deal-tags">
                        {c.tags.slice(0, 3).map((x) => (
                          <span key={x} className="tag">{x}</span>
                        ))}
                      </div>
                    )}
                    <div className="deal-foot">
                      <span className="meta" title={t("contact.inStage", { n: days })}>
                        <Clock size={13} /> {days ? t("common.days", { n: days }) : t("common.today")}
                      </span>
                      {c.ownerId && (
                        <span className="meta" title={c.ownerId.name}>
                          <Avatar name={c.ownerId.name} size={20} />
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
              {!s.contacts.length && <div className="col-empty">{t("board.empty")}</div>}
              {s.total > s.contacts.length && <p className="muted small">{t("board.moreHidden", { n: s.total - s.contacts.length })}</p>}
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
      {losing && (
        <LostReasonDialog
          stage={losing.stage}
          onCancel={() => setLosing(null)}
          onConfirm={(reason) => {
            const { contactId, stage } = losing;
            setLosing(null);
            void move(contactId, stage._id, reason);
          }}
        />
      )}
    </>
  );
}
