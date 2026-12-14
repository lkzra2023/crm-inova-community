// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
/** Reads a simple CSV (comma or semicolon). First line is the header. */
export function parseCsv(text: string): { name: string; phone?: string; email?: string }[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const sep = lines[0].includes(";") ? ";" : ",";
  const head = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iName = col("nome", "name");
  const iPhone = col("telefone", "phone", "celular", "whatsapp");
  const iEmail = col("email", "e-mail");
  return lines.slice(1).map((line) => {
    const cells = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    return {
      name: cells[iName >= 0 ? iName : 0] ?? "",
      phone: iPhone >= 0 ? cells[iPhone] : undefined,
      email: iEmail >= 0 ? cells[iEmail] : undefined,
    };
  });
}
