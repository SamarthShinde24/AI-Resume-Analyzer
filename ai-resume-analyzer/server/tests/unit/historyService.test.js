import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getHistory,
  saveAnalysis,
  deleteVersion,
  clearHistory,
  extractRoleTitle,
} from "../../../client/src/services/historyService.js";

describe("History Service Unit Tests (client/src/services/historyService.js)", () => {
  const originalLocalStorage = globalThis.localStorage;
  let store;

  beforeEach(() => {
    store = new Map();
    globalThis.localStorage = {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
      clear: () => store.clear(),
    };
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
    vi.restoreAllMocks();
  });

  it("persists snapshots under ai_resume_analyzer_history_v1 and increments version labels and deltas", () => {
    const first = saveAnalysis(
      { match_score: 72, matched_skills: ["React"], missing_skills: ["Docker"], weak_bullets: [] },
      { fileName: "resume_v1.pdf", jobDescription: "Role: Frontend Engineer\nBuild React UIs" }
    );
    const second = saveAnalysis(
      { match_score: 85, matched_skills: ["React", "Docker"], missing_skills: [], weak_bullets: [] },
      { fileName: "resume_v2.pdf", jobDescription: "Role: Frontend Engineer\nBuild React UIs" }
    );

    expect(first.versionLabel).toBe("v1");
    expect(first.delta).toBe(0);
    expect(second.versionLabel).toBe("v2");
    expect(second.delta).toBe(13);

    expect(store.has("ai_resume_analyzer_history_v1")).toBe(true);
    expect(store.has("ai_resume_history_v1")).toBe(false);

    const history = getHistory();
    expect(history).toHaveLength(2);
    expect(history[0].id).toBe(second.id);
    expect(history[1].id).toBe(first.id);
  });

  it("deleteVersion removes only the targeted snapshot", () => {
    const first = saveAnalysis({ match_score: 60 }, { fileName: "a.pdf", jobDescription: "Backend Engineer" });
    const second = saveAnalysis({ match_score: 75 }, { fileName: "b.pdf", jobDescription: "Backend Engineer" });

    const remaining = deleteVersion(first.id);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(second.id);
    expect(getHistory()).toHaveLength(1);
  });

  it("clearHistory empties stored snapshots", () => {
    saveAnalysis({ match_score: 80 }, { fileName: "resume.pdf", jobDescription: "Full-Stack Developer" });
    expect(getHistory()).toHaveLength(1);

    expect(clearHistory()).toEqual([]);
    expect(getHistory()).toEqual([]);
  });

  it("returns empty array safely when localStorage contains malformed JSON", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    store.set("ai_resume_analyzer_history_v1", "{invalid-json");

    expect(getHistory()).toEqual([]);
  });

  it("extractRoleTitle extracts explicit role headers or falls back to first line", () => {
    expect(extractRoleTitle("Company: Acme\nRole: Staff Backend Engineer\nDetails")).toBe(
      "Staff Backend Engineer"
    );
    expect(extractRoleTitle("Senior Platform Engineer\nRemote")).toBe("Senior Platform Engineer");
    expect(extractRoleTitle("")).toBe("Software Engineering Role");
  });
});
