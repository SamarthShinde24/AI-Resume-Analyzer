import { describe, it, expect } from "vitest";
import { applyBulletRewrites, generateTailoredDocx } from "../../services/documentGenerator.js";

describe("Tailored DOCX Document Generator Unit Tests (documentGenerator.js)", () => {
  const sampleResume = `Alex Morgan
alex.morgan@example.com | 555-0192 | linkedin.com/in/alexmorgan

PROFESSIONAL SUMMARY
Full-Stack Software Engineer with 5+ years of experience building cloud-native web apps.

WORK EXPERIENCE
Senior Software Engineer | Acme Corp | 2022 - Present
• Built REST APIs for user onboarding and analytics reporting.
- Worked on database migrations and slow query debugging across services.

EDUCATION
B.S. in Computer Science | State University | 2020`;

  describe("applyBulletRewrites", () => {
    it("replaces exact and bullet-stripped matches accurately", () => {
      const { updatedText, replacedCount } = applyBulletRewrites(sampleResume, [
        {
          original: "• Built REST APIs for user onboarding and analytics reporting.",
          rewrite: "Architected high-throughput REST APIs serving 80K+ monthly active users.",
        },
        {
          original: "Worked on database migrations and slow query debugging across services.",
          rewrite: "Optimized PostgreSQL indexes and migrations, cutting P95 query latency by 45%.",
        },
      ]);

      expect(replacedCount).toBe(2);
      expect(updatedText).toContain("Architected high-throughput REST APIs serving 80K+ monthly active users.");
      expect(updatedText).toContain("Optimized PostgreSQL indexes and migrations, cutting P95 query latency by 45%.");
      expect(updatedText).not.toContain("Built REST APIs for user onboarding");
    });

    it("falls back to 35-character prefix matching while preserving bullet markers", () => {
      const { updatedText, replacedCount } = applyBulletRewrites(sampleResume, [
        {
          original: "Worked on database migrations and slow query debugging for internal tools",
          rewrite: "Engineered zero-downtime schema migrations across 12 production microservices.",
        },
      ]);

      expect(replacedCount).toBe(1);
      expect(updatedText).toContain(
        "- Engineered zero-downtime schema migrations across 12 production microservices."
      );
    });

    it("handles empty inputs and invalid rewrite entries safely", () => {
      expect(applyBulletRewrites("", [])).toEqual({ updatedText: "", replacedCount: 0 });
      expect(applyBulletRewrites("Plain text", null)).toEqual({
        updatedText: "Plain text",
        replacedCount: 0,
      });
      expect(
        applyBulletRewrites("Plain text", [{ original: "", rewrite: "Ignored" }])
      ).toEqual({ updatedText: "Plain text", replacedCount: 0 });
    });
  });

  describe("generateTailoredDocx", () => {
    it("produces a valid DOCX ZIP binary buffer starting with PK magic bytes", async () => {
      const buffer = await generateTailoredDocx({
        resumeText: sampleResume,
        weakBullets: [
          {
            original: "Built REST APIs for user onboarding and analytics reporting.",
            rewrite: "Architected REST APIs handling 10M+ monthly requests at 99.95% SLA.",
          },
        ],
        candidateName: "Alex Morgan",
        autoApplyRewrites: true,
      });

      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.length).toBeGreaterThan(2000);
      // DOCX is an OpenXML ZIP archive starting with 'PK' (0x50, 0x4B)
      expect(buffer[0]).toBe(0x50);
      expect(buffer[1]).toBe(0x4b);
    });

    it("generates a valid DOCX buffer even when autoApplyRewrites is disabled", async () => {
      const buffer = await generateTailoredDocx({
        resumeText: sampleResume,
        weakBullets: [
          {
            original: "Built REST APIs for user onboarding and analytics reporting.",
            rewrite: "Should not be applied.",
          },
        ],
        autoApplyRewrites: false,
      });

      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer[0]).toBe(0x50);
      expect(buffer[1]).toBe(0x4b);
    });
  });
});
