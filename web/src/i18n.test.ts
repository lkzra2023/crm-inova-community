// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { describe, expect, it } from "vitest";

// i18n reads localStorage/navigator at import time; give it minimal stand-ins.
Object.assign(globalThis, {
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: { documentElement: {} },
});
if (!globalThis.navigator) Object.defineProperty(globalThis, "navigator", { value: { language: "pt-BR" } });

const { dictionaries, setLang, t } = await import("./i18n");
const { parseCsv } = await import("./pages/csv");

describe("translations", () => {
  it("Portuguese and English have the same keys, none empty", () => {
    expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.pt).sort());
    for (const lang of [dictionaries.pt, dictionaries.en]) {
      for (const [key, value] of Object.entries(lang)) expect(value.trim(), key).not.toBe("");
    }
  });

  it("fills placeholders and switches language", () => {
    setLang("en");
    expect(t("contacts.total", { n: 3 })).toBe("3 contacts");
    setLang("pt");
    expect(t("contacts.total", { n: 3 })).toBe("3 contatos");
  });

  it("reads a CSV with semicolons and Portuguese headers", () => {
    const rows = parseCsv("nome;telefone;email\nAna;(11) 99999-0000;ana@example.com\n");
    expect(rows).toEqual([{ name: "Ana", phone: "(11) 99999-0000", email: "ana@example.com" }]);
  });
});
