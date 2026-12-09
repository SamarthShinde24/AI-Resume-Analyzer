import { describe, it, expect, vi, afterEach } from "vitest";
import {
  tailorResume,
  generateInterviewPrep,
  generateCoverLetter,
} from "../../../client/src/api.js";

describe("Client API Restored-Snapshot Fallback Tests (client/src/api.js)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  const mockJsonOk = () =>
    vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ ok: true }),
    }));

  it.each([
    ["tailorResume", tailorResume, "/api/tailor"],
    ["generateInterviewPrep", generateInterviewPrep, "/api/interview-prep"],
    ["generateCoverLetter", generateCoverLetter, "/api/cover-letter"],
  ])(
    "%s sends JSON resumeText when file is a restored metadata object",
    async (_name, fn, expectedEndpoint) => {
      const fetchMock = mockJsonOk();
      globalThis.fetch = fetchMock;

      await fn({
        file: { name: "Restored_Snapshot.pdf" },
        jobDescription: "Senior Software Engineer with Node.js and React expertise.",
        resumeText: "Alex Morgan - Senior Software Engineer with 6 years in React and Node.js.",
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [endpoint, init] = fetchMock.mock.calls[0];
      expect(endpoint).toBe(expectedEndpoint);
      expect(init.headers).toEqual({ "Content-Type": "application/json" });
      expect(JSON.parse(init.body)).toEqual({
        jobDescription: "Senior Software Engineer with Node.js and React expertise.",
        resumeText: "Alex Morgan - Senior Software Engineer with 6 years in React and Node.js.",
      });
    }
  );

  it.each([
    ["tailorResume", tailorResume, "/api/tailor"],
    ["generateInterviewPrep", generateInterviewPrep, "/api/interview-prep"],
    ["generateCoverLetter", generateCoverLetter, "/api/cover-letter"],
  ])(
    "%s sends multipart FormData when file is a real Blob/File",
    async (_name, fn, expectedEndpoint) => {
      const fetchMock = mockJsonOk();
      globalThis.fetch = fetchMock;

      const blob = new Blob(["Senior Software Engineer resume text"], { type: "text/plain" });
      await fn({
        file: blob,
        jobDescription: "Senior Software Engineer with Node.js and React expertise.",
        resumeText: "",
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [endpoint, init] = fetchMock.mock.calls[0];
      expect(endpoint).toBe(expectedEndpoint);
      expect(init.body).toBeInstanceOf(FormData);
    }
  );
});
