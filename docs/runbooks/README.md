# Engineering Runbooks (`docs/runbooks/`)

This directory contains architectural specifications, testing procedures, deployment guides, and security checklists for the **AI Resume & ATS Analyzer** repository.

---

## Runbook Index

| Topic | Guide | Scope |
| :--- | :--- | :--- |
| **ATS Scoring & Vector Engine** | [`ats-engine.md`](./ats-engine.md) | LLM prompt tuning, hybrid vector cosine weights (`0.65 * LLM + 0.35 * Cosine`), smoothed TF-IDF bigrams, and ATS parseability trap rules. |
| **Testing Guide** | [`testing-guide.md`](./testing-guide.md) | Running and extending the Vitest + Supertest suite, generating PDF/DOCX mock buffers, corrupt file fault-tolerance, and CI matrix execution. |
| **Production Deployment** | [`deployment-guide.md`](./deployment-guide.md) | Multi-stage Docker builds, `docker-compose.yml` startup, SQLite volume backup/restore procedures (`better-sqlite3`), and cloud hosting. |
| **Security Architecture** | [`security-guide.md`](./security-guide.md) | 5MB upload limits, 30,000-character payload sanitization, SSRF defenses, bcrypt hashing, JWT authorization, rate limiting, and RBAC gating. |
