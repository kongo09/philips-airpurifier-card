// The card's own strings, the languages it ships, and the check that keeps
// them complete.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { assertConfig } from "../src/editor";
import { LANGUAGES, localize, lookup } from "../src/localize";
import type { Strings } from "../src/localize";
import { CARD_TYPE, PhilipsAirpurifierCard } from "../src/philips-airpurifier-card";
import de from "../src/translations/de.json";
import en from "../src/translations/en.json";

afterEach(() => {
  document.documentElement.lang = "";
});

describe("languages", () => {
  it("are found from the files in src/translations", () => {
    expect(Object.keys(LANGUAGES).sort()).toEqual(["de", "en"]);
    expect(LANGUAGES.de).toEqual(de);
  });

  it("have every key of the English file, and no other", () => {
    for (const [language, strings] of Object.entries(LANGUAGES)) {
      expect(Object.keys(strings ?? {}).sort(), language).toEqual(Object.keys(en).sort());
    }
  });

  it("keep the placeholders", () => {
    const placeholders = (text: string) => (text.match(/\{[a-z_]+\}/g) ?? []).sort();
    for (const [key, text] of Object.entries(en)) {
      expect(placeholders(de[key as keyof typeof de]), key).toEqual(placeholders(text));
    }
  });
});

describe("localize", () => {
  it("uses the user's language, without its region if need be", () => {
    expect(localize("level.2", "de")).toBe("Mäßig");
    expect(localize("level.2", "de-CH")).toBe("Mäßig");
    expect(localize("level.2", "de_AT")).toBe("Mäßig");
    expect(localize("level.2", "en-GB")).toBe("Fair");
  });

  it("uses English for a language it lacks, and when none is known", () => {
    expect(localize("level.2", "fr")).toBe("Fair");
    expect(localize("level.2", undefined)).toBe("Fair");
  });

  it("fills in the placeholders", () => {
    expect(localize("editor.found", "de", { entity: "sensor.x" })).toBe("Gefunden: sensor.x");
  });
});

describe("lookup", () => {
  const languages: Record<string, Strings> = {
    pt: { "level.1": "Boa", "level.2": "Razoável" },
    "pt-br": { "level.1": "Boa (BR)" },
  };

  it("prefers the region, then the language, then English, key by key", () => {
    expect(lookup(languages, "level.1", "pt-BR")).toBe("Boa (BR)");
    expect(lookup(languages, "level.2", "pt-BR")).toBe("Razoável");
    expect(lookup(languages, "level.1", "pt-PT")).toBe("Boa");
    // A community language that is behind: the missing string is English.
    expect(lookup(languages, "level.3", "pt-BR")).toBe("Poor");
  });
});

describe("texts outside the card face", () => {
  it("config errors are in the language of the page", () => {
    document.documentElement.lang = "de";
    expect(() => {
      new PhilipsAirpurifierCard().setConfig({ type: CARD_TYPE } as never);
    }).toThrow("Wähle eine Entität: Die Option entity fehlt.");
    expect(() => {
      assertConfig({ entity: "fan.x", hide: ["co2"] });
    }).toThrow("Die Option hide muss eine Liste bekannter Namen sein.");
  });

  it("the card picker describes the card in the language of the moment", () => {
    const entry = window.customCards?.find((card) => card.type === CARD_TYPE);
    expect(entry?.description).toBe(en["card.description"]);
    document.documentElement.lang = "de";
    expect(entry?.description).toBe(de["card.description"]);
  });

  it("the card face follows the user's language", async () => {
    const { makeHass, DEVICES } = await import("./fixtures");
    const card = new PhilipsAirpurifierCard();
    card.setConfig({ type: CARD_TYPE, entity: DEVICES.ac2729 });
    card.hass = { ...makeHass(), language: "de" };
    document.body.append(card);
    await card.updateComplete;
    const ring = card.shadowRoot?.querySelector(".ring-button");
    expect(ring?.getAttribute("aria-label")).toBe("Bedroom, on, Luftqualität Mäßig");
    const icon = card.shadowRoot?.querySelector(".maintenance button");
    expect(icon?.getAttribute("aria-label")).toBe("Bedroom Pre-filter: 0 h, jetzt fällig");
    card.remove();
  });
});

describe("the translation check", () => {
  const SCRIPT = join(import.meta.dirname, "../scripts/check-translations.mjs");
  let dir = "";

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** Runs the check on a folder with these files; returns its exit code and output. */
  const check = (files: Record<string, unknown>) => {
    dir = mkdtempSync(join(tmpdir(), "pap-translations-"));
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(join(dir, name), JSON.stringify(content));
    }
    try {
      // stdio "pipe": the failing cases' messages go to the result, not the test log.
      const output = execFileSync("node", [SCRIPT, dir], { encoding: "utf8", stdio: "pipe" });
      return { code: 0, output };
    } catch (error) {
      const e = error as { status: number; stderr: string };
      return { code: e.status, output: e.stderr };
    }
  };
  const english = { a: "Hello {name}", b: "Bye" };

  it("passes the project's own files", () => {
    const output = execFileSync("node", [SCRIPT], { encoding: "utf8" });
    expect(output).toContain("2 languages");
  });

  it("passes a complete language", () => {
    expect(check({ "en.json": english, "de.json": { a: "Hallo {name}", b: "Tschüss" } })).toEqual({
      code: 0,
      output: "Translations: 2 languages, 2 keys each.\n",
    });
  });

  it.each([
    [{ a: "Hallo {name}" }, '"b" is missing'],
    [{ a: "Hallo {name}", b: "Tschüss", c: "x" }, '"c" is not a key of en.json'],
    [{ a: "Hallo {name}", b: " " }, '"b" must be a text that is not empty'],
    [{ a: "Hallo", b: "Tschüss" }, '"a" must keep the placeholders {name}'],
  ])("fails %j", (german, message) => {
    const result = check({ "en.json": english, "de.json": german });
    expect(result.code).toBe(1);
    expect(result.output).toContain(message);
  });

  it("fails a file that is not named after a language", () => {
    const result = check({ "en.json": english, "German.json": english });
    expect(result.code).toBe(1);
    expect(result.output).toContain("lower-case language tag");
  });
});
