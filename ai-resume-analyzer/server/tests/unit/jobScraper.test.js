import { describe, it, expect } from "vitest";
import { validateUrl, isBlockedHostname } from "../../services/jobScraper.js";

describe("Job Scraper URL Validation & SSRF Defense (jobScraper.js)", () => {
  describe("isBlockedHostname", () => {
    it("blocks localhost and internal domain suffixes", () => {
      expect(isBlockedHostname("localhost")).toBe(true);
      expect(isBlockedHostname("LOCALHOST")).toBe(true);
      expect(isBlockedHostname("api.localhost")).toBe(true);
      expect(isBlockedHostname("service.local")).toBe(true);
      expect(isBlockedHostname("metadata.google.internal")).toBe(true);
    });

    it("blocks IPv4 loopback, link-local metadata, and RFC 1918 private ranges", () => {
      expect(isBlockedHostname("127.0.0.1")).toBe(true);
      expect(isBlockedHostname("127.10.20.30")).toBe(true);
      expect(isBlockedHostname("0.0.0.0")).toBe(true);
      expect(isBlockedHostname("169.254.169.254")).toBe(true);
      expect(isBlockedHostname("10.0.0.1")).toBe(true);
      expect(isBlockedHostname("172.16.0.1")).toBe(true);
      expect(isBlockedHostname("172.31.255.254")).toBe(true);
      expect(isBlockedHostname("192.168.1.1")).toBe(true);
      expect(isBlockedHostname("100.64.0.1")).toBe(true);
    });

    it("blocks IPv6 loopback, unique-local, link-local, and IPv4-mapped addresses", () => {
      expect(isBlockedHostname("[::1]")).toBe(true);
      expect(isBlockedHostname("::1")).toBe(true);
      expect(isBlockedHostname("fc00::1")).toBe(true);
      expect(isBlockedHostname("fd12:3456::1")).toBe(true);
      expect(isBlockedHostname("fe80::1")).toBe(true);
      expect(isBlockedHostname("::ffff:127.0.0.1")).toBe(true);
    });

    it("allows public job board hostnames and public IPv4 addresses", () => {
      expect(isBlockedHostname("boards.greenhouse.io")).toBe(false);
      expect(isBlockedHostname("jobs.lever.co")).toBe(false);
      expect(isBlockedHostname("172.32.0.1")).toBe(false);
      expect(isBlockedHostname("8.8.8.8")).toBe(false);
    });
  });

  describe("validateUrl", () => {
    it("normalizes public URLs missing an explicit scheme", () => {
      expect(validateUrl("boards.greenhouse.io/acme/jobs/123")).toBe(
        "https://boards.greenhouse.io/acme/jobs/123"
      );
    });

    it("rejects non-HTTP(S) protocols and embedded credentials", () => {
      expect(() => validateUrl("ftp://example.com/job")).toThrow(/HTTP and HTTPS/i);
      expect(() => validateUrl("file:///etc/passwd")).toThrow(/HTTP and HTTPS/i);
      expect(() => validateUrl("https://user:pass@boards.greenhouse.io/job")).toThrow(
        /embedded credentials/i
      );
    });

    it("throws SSRF protection error for internal and metadata URLs", () => {
      expect(() => validateUrl("http://localhost:4000/health")).toThrow(/Blocked restricted/i);
      expect(() => validateUrl("localhost:4000/health")).toThrow(/Blocked restricted/i);
      expect(() => validateUrl("http://169.254.169.254/latest/meta-data/")).toThrow(
        /Blocked restricted/i
      );
      expect(() => validateUrl("http://192.168.1.10/admin")).toThrow(/Blocked restricted/i);
      expect(() => validateUrl("http://[::1]:4000/")).toThrow(/Blocked restricted/i);
    });
  });
});
