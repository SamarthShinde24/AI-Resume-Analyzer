import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../index.js";
import { dbRepository, ROLES } from "../../services/db.js";
import { generateToken } from "../../services/authService.js";
import express from "express";
import { createCustomRateLimiter } from "../../middleware/rateLimiter.js";

describe("Production Security Hardening & RBAC Integration Tests", () => {
  describe("HTTP Header Security (Helmet)", () => {
    it("enforces Content Security Policy (CSP) headers", async () => {
      const res = await request(app).get("/health");
      expect(res.status).toBe(200);
      expect(res.headers["content-security-policy"]).toBeDefined();
      expect(res.headers["content-security-policy"]).toContain("default-src 'self'");
    });

    it("prevents MIME-type sniffing with X-Content-Type-Options: nosniff", async () => {
      const res = await request(app).get("/health");
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
    });

    it("hardens iframe security with X-Frame-Options: DENY", async () => {
      const res = await request(app).get("/health");
      expect(res.headers["x-frame-options"]).toBe("DENY");
    });
  });

  describe("Rate Limiting (express-rate-limit)", () => {
    it("includes standard RateLimit headers on auth login endpoint", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "nonexistent@example.com", password: "password123" });

      // Even on failed login, rate limit headers must be provided
      expect(res.headers["ratelimit-limit"]).toBeDefined();
      expect(res.headers["ratelimit-remaining"]).toBeDefined();
    });

    it("includes standard RateLimit headers on auth register endpoint", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ email: "invalid-email-format", password: "short" });

      expect(res.headers["ratelimit-limit"]).toBeDefined();
      expect(res.headers["ratelimit-remaining"]).toBeDefined();
    });

    it("blocks excessive requests with HTTP 429 when sliding window limit is exceeded", async () => {
      // Test sliding window logic using our rate limiter factory
      const testApp = express();
      const testLimiter = createCustomRateLimiter({
        windowMs: 60 * 1000,
        max: 3,
        message: "Sliding window rate limit reached.",
      });

      testApp.get("/test-limit", testLimiter, (req, res) => {
        res.json({ ok: true });
      });

      const agent = request(testApp);
      // First 3 requests should pass
      for (let i = 0; i < 3; i++) {
        const res = await agent.get("/test-limit");
        expect(res.status).toBe(200);
      }

      // 4th request must be blocked with HTTP 429
      const blockedRes = await agent.get("/test-limit");
      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.error).toContain("Sliding window rate limit reached");
    });
  });

  describe("Role-Based Access Control (RBAC)", () => {
    const timestamp = Date.now();
    const seekerEmail = `seeker_${timestamp}@example.com`;
    const recruiterEmail = `recruiter_${timestamp}@example.com`;
    const adminEmail = `admin_${timestamp}@example.com`;

    let seekerToken = null;
    let recruiterToken = null;
    let adminToken = null;

    it("registers user with default 'job_seeker' role when no role is specified", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({
          email: seekerEmail,
          password: "password123",
          name: "Standard Seeker",
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe(ROLES.JOB_SEEKER);
      seekerToken = res.body.token;
    });

    it("registers user with 'recruiter' role when explicitly requested", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({
          email: recruiterEmail,
          password: "password123",
          name: "Tech Recruiter",
          role: ROLES.RECRUITER,
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe(ROLES.RECRUITER);
      recruiterToken = res.body.token;
    });

    it("registers user with 'admin' role when requested", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({
          email: adminEmail,
          password: "password123",
          name: "System Administrator",
          role: ROLES.ADMIN,
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe(ROLES.ADMIN);
      adminToken = res.body.token;
    });

    it("defaults invalid roles to 'job_seeker'", async () => {
      const invalidEmail = `invalid_role_${timestamp}@example.com`;
      const res = await request(app)
        .post("/api/auth/register")
        .send({
          email: invalidEmail,
          password: "password123",
          name: "Hacker Role",
          role: "super_root_user_999",
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe(ROLES.JOB_SEEKER);
    });

    it("login returns user role and encodes it into JWT", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({
          email: recruiterEmail,
          password: "password123",
        });

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe(ROLES.RECRUITER);
      expect(res.body.token).toBeDefined();
    });

    describe("Role Upgrade & Switching (/api/auth/role)", () => {
      it("rejects unauthenticated role update requests with HTTP 401", async () => {
        const res = await request(app)
          .put("/api/auth/role")
          .send({ role: ROLES.RECRUITER });

        expect(res.status).toBe(401);
        expect(res.body.error).toContain("Authentication required");
      });

      it("rejects role update if role body field is missing with HTTP 400", async () => {
        const res = await request(app)
          .put("/api/auth/role")
          .set("Authorization", `Bearer ${seekerToken}`)
          .send({});

        expect(res.status).toBe(400);
        expect(res.body.error).toContain("Role is required");
      });

      it("rejects role update if role is invalid with HTTP 400", async () => {
        const res = await request(app)
          .put("/api/auth/role")
          .set("Authorization", `Bearer ${seekerToken}`)
          .send({ role: "super_admin_bypass" });

        expect(res.status).toBe(400);
        expect(res.body.error).toContain("Invalid role");
      });

      it("successfully updates role from 'job_seeker' to 'recruiter' and returns updated token", async () => {
        const res = await request(app)
          .put("/api/auth/role")
          .set("Authorization", `Bearer ${seekerToken}`)
          .send({ role: ROLES.RECRUITER });

        expect(res.status).toBe(200);
        expect(res.body.user.role).toBe(ROLES.RECRUITER);
        expect(res.body.token).toBeDefined();

        // Update seekerToken to the promoted token
        seekerToken = res.body.token;
      });
    });

    describe("Batch Screening RBAC Gating (/api/batch-screen)", () => {
      const sampleJd = "Senior Backend Engineer with Node.js, Express, Docker, and PostgreSQL expertise.";
      const sampleResumeBuffer = Buffer.from(
        "Candidate Alex Morgan\nEmail: alex@example.com\nSkills: Node.js, Express, Docker, PostgreSQL\nExperience: 5 years backend development.",
        "utf-8"
      );

      it("rejects unauthenticated requests with HTTP 401", async () => {
        const res = await request(app)
          .post("/api/batch-screen")
          .field("jobDescription", sampleJd)
          .attach("resumes", sampleResumeBuffer, "alex_resume.txt");

        expect(res.status).toBe(401);
        expect(res.body.error).toContain("Authentication required");
      });

      it("authorizes promoted user now that their role is 'recruiter'", async () => {
        // seekerToken was promoted to recruiter in the previous test
        const res = await request(app)
          .post("/api/batch-screen")
          .set("Authorization", `Bearer ${seekerToken}`)
          .field("jobDescription", sampleJd)
          .attach("resumes", sampleResumeBuffer, "alex_resume.txt");

        expect(res.status).toBe(200);
        expect(res.body.summary).toBeDefined();
        expect(res.body.summary.total_screened).toBe(1);
        expect(res.body.leaderboard).toHaveLength(1);
        expect(res.body.leaderboard[0].candidate_name).toContain("Alex Morgan");
      });

      it("allows switching back to 'job_seeker' and subsequently denies batch screening with HTTP 403", async () => {
        const demoteRes = await request(app)
          .put("/api/auth/role")
          .set("Authorization", `Bearer ${seekerToken}`)
          .send({ role: ROLES.JOB_SEEKER });

        expect(demoteRes.status).toBe(200);
        expect(demoteRes.body.user.role).toBe(ROLES.JOB_SEEKER);
        const demotedToken = demoteRes.body.token;

        const batchRes = await request(app)
          .post("/api/batch-screen")
          .set("Authorization", `Bearer ${demotedToken}`)
          .field("jobDescription", sampleJd)
          .attach("resumes", sampleResumeBuffer, "alex_resume.txt");

        expect(batchRes.status).toBe(403);
        expect(batchRes.body.error).toContain("restricted");
        expect(batchRes.body.currentRole).toBe(ROLES.JOB_SEEKER);
      });

      it("authorizes 'admin' role and processes batch screening successfully", async () => {
        const res = await request(app)
          .post("/api/batch-screen")
          .set("Authorization", `Bearer ${adminToken}`)
          .field("jobDescription", sampleJd)
          .attach("resumes", sampleResumeBuffer, "alex_resume.txt");

        expect(res.status).toBe(200);
        expect(res.body.summary).toBeDefined();
        expect(res.body.summary.total_screened).toBe(1);
      });
    });
  });

  describe("SSRF Protection on Job Scraper (/api/scrape-job)", () => {
    it("blocks requests targeting localhost or loopback addresses", async () => {
      const res = await request(app)
        .post("/api/scrape-job")
        .send({ url: "http://127.0.0.1:4000/health" });

      expect(res.status).toBe(422);
      expect(res.body.error).toMatch(/Blocked restricted/i);
    });

    it("blocks requests targeting cloud metadata IP 169.254.169.254", async () => {
      const res = await request(app)
        .post("/api/scrape-job")
        .send({ url: "http://169.254.169.254/latest/meta-data/" });

      expect(res.status).toBe(422);
      expect(res.body.error).toMatch(/Blocked restricted/i);
    });
  });
});
