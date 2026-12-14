// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { AlertTriangle, CalendarDays, MessageCircle, Trophy, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { fmtMoney, fmtTime, useLoad } from "../api";
import { t } from "../i18n";
import { Appointment, Avatar, Badge, contactIdOf, contactName, Empty, PageHead, Skeleton, STATUS_TONE, useApp } from "../ui";

interface Summary {
  newToday: number;
  totalContacts: number;
  openTasks: number;
  lateTasks: number;
  unreadConversations: number;
  todayAppointments: Appointment[];
  wonThisMonth: { count: number; value: number };
  lostThisMonth: number;
  pipeline: { _id: string; name: string; color: string; kind: string; count: number; value: number }[];
}

function Stat({ icon, tone, label, value, foot, to }: { icon: React.ReactNode; tone: string; label: string; value: string | number; foot: string; to: string }) {
  return (
    <Link to={to} className="card stat" style={{ "--tone": tone, "--tone-bg": `color-mix(in srgb, ${tone} 12%, var(--surface))` } as React.CSSProperties}>
      <div className="stat-top">
        {label}
        <span className="stat-icon">{icon}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">{foot}</div>
    </Link>
  );
}

export function Home() {
  const { me } = useApp();
  const { data } = useLoad<Summary>("/dashboard");
  const first = me.name.split(" ")[0];
  const max = Math.max(1, ...(data?.pipeline.map((p) => p.count) ?? [1]));

  return (
    <>
      <PageHead title={t("home.greeting", { name: first })} subtitle={t("home.subtitle")} />
      <div className="stats">
        {!data ? (
          [0, 1, 2, 3].map((i) => (
            <div key={i} className="card stat">
              <Skeleton w={120} />
              <Skeleton h={28} w={60} />
            </div>
          ))
        ) : (
          <>
            <Stat to="/contacts" tone="#2e90fa" icon={<UserPlus size={18} />} label={t("home.newToday")} value={data.newToday} foot={t("home.total", { n: data.totalContacts })} />
            <Stat to="/chat" tone="#7a5af8" icon={<MessageCircle size={18} />} label={t("home.unread")} value={data.unreadConversations} foot={t("nav.chat")} />
            <Stat to="/tasks" tone={data.lateTasks ? "#d92d20" : "#079455"} icon={<AlertTriangle size={18} />} label={t("home.lateTasks")} value={data.lateTasks} foot={t("home.openTasks", { n: data.openTasks })} />
            <Stat
              to="/pipeline"
              tone="#079455"
              icon={<Trophy size={18} />}
              label={t("home.won")}
              value={fmtMoney(data.wonThisMonth.value) || data.wonThisMonth.count}
              foot={`${t("home.wonCount", { n: data.wonThisMonth.count })} · ${t("home.lost", { n: data.lostThisMonth })}`}
            />
          </>
        )}
      </div>
      <div className="grid2">
        <section className="card">
          <div className="card-head">
            <h2>{t("home.todayAgenda")}</h2>
            <Link to="/agenda" className="btn sm">{t("home.seeAll")}</Link>
          </div>
          <div className="card-body">
            {data && !data.todayAppointments.length && <Empty icon={<CalendarDays size={22} />} title={t("home.noAppointments")} />}
            <div className="list">
              {data?.todayAppointments.map((a) => (
                <Link key={a._id} to={`/contacts/${contactIdOf(a.contactId)}`} className="appt" style={{ "--tone": STATUS_TONE[a.status] } as React.CSSProperties}>
                  <span className="appt-time">{fmtTime(a.startsAt)}</span>
                  <div className="person">
                    <Avatar name={contactName(a.contactId)} size={28} />
                    <div className="grow">
                      <div className="strong truncate">{contactName(a.contactId)}</div>
                      <div className="muted small truncate">{a.title}</div>
                    </div>
                  </div>
                  <Badge tone={STATUS_TONE[a.status]}>{t(`status.${a.status}`)}</Badge>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h2>{t("home.pipeline")}</h2>
            <Link to="/pipeline" className="btn sm">{t("home.seeAll")}</Link>
          </div>
          <div className="card-body funnel">
            {data?.pipeline.map((p) => (
              <div key={p._id} className="funnel-row" style={{ "--tone": p.color } as React.CSSProperties}>
                <span className="truncate strong">{p.name}</span>
                <div className="funnel-track">
                  <div className="funnel-fill" style={{ width: `${(p.count / max) * 100}%` }} />
                </div>
                <span className="muted small" style={{ textAlign: "right", minWidth: 90 }}>
                  <strong style={{ color: "var(--text)" }}>{p.count}</strong>
                  {p.value ? ` · ${fmtMoney(p.value)}` : ""}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
