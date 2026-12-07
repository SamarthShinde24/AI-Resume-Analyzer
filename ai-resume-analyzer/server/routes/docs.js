import { Router } from "express";

const router = Router();

export const OPENAPI_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "AI Resume & ATS Analyzer API",
    version: "1.0.0",
    description:
      "Enterprise REST API specification for AI resume analysis, multi-dimensional ATS scoring, deterministic TF-IDF semantic embeddings, cover letter generation, and user synchronization.",
  },
  servers: [
    {
      url: "http://localhost:4000",
      description: "Local Development Server",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  paths: {
    "/health": {
      get: {
        summary: "System Health & Database Diagnostic",
        description: "Returns server status and SQLite database connection stats.",
        responses: {
          200: { description: "Server is healthy and connected to database." },
        },
      },
    },
    "/api/analyze": {
      post: {
        summary: "Comprehensive Resume & ATS Analysis",
        description: "Evaluates resume file buffer (.pdf, .docx, .txt) against target job description.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  resume: { type: "string", format: "binary" },
                  jobDescription: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Analysis completed with scores, keyword checklist, and bullet rewrites." },
          400: { description: "Missing resume or job description." },
        },
      },
    },
    "/api/tailor": {
      post: {
        summary: "Tailored Resume Summary & Bullet Generator",
        description: "Generates an ATS-optimized professional headline, summary, and quantified bullets for a target JD.",
        responses: {
          200: { description: "Tailored resume content returned." },
          400: { description: "Missing or too-short resume or job description." },
        },
      },
    },
    "/api/interview-prep": {
      post: {
        summary: "Role-Specific Interview Question Generator",
        description: "Produces tailored technical and behavioral interview questions with STAR talking points.",
        responses: {
          200: { description: "Interview prep question set returned." },
          400: { description: "Missing or too-short resume or job description." },
        },
      },
    },
    "/api/cover-letter": {
      post: {
        summary: "AI Tailored Cover Letter Generator",
        description: "Drafts a role-aligned cover letter grounded in resume achievements and JD requirements.",
        responses: {
          200: { description: "Tailored cover letter generated." },
          400: { description: "Missing or too-short resume or job description." },
        },
      },
    },
    "/api/batch-screen": {
      post: {
        summary: "Recruiter Batch Resume Screening (RBAC Protected)",
        description: "Screens up to 15 resumes simultaneously against 1 job description. Restricted to accounts with role 'recruiter' or 'admin'.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Ranked candidate leaderboard with semantic scores and ATS health." },
          401: { description: "Missing or invalid Bearer token." },
          403: { description: "Forbidden: Account lacks recruiter or admin role." },
        },
      },
    },
    "/api/export-docx": {
      post: {
        summary: "Native Word Document Export (.docx)",
        description: "Compiles an ATS-compliant Microsoft Word document with optional AI bullet rewrites applied.",
        responses: {
          200: { description: "Binary DOCX document stream." },
          400: { description: "Missing or invalid resume text." },
        },
      },
    },
    "/api/export-pdf": {
      post: {
        summary: "Native Binary PDF Tailored Resume Export (pdfkit)",
        description: "Compiles an ATS-compliant, executive PDF document with AI bullet rewrites applied directly on the server.",
        responses: {
          200: { description: "Binary PDF document stream (application/pdf)." },
          400: { description: "Missing or invalid resume text." },
        },
      },
    },
    "/api/export-audit-pdf": {
      post: {
        summary: "Native Binary PDF ATS Audit Sheet Export (pdfkit)",
        description: "Generates an executive, recruiter-grade ATS Audit Sheet with multi-dimensional scores, keyword gap checklist, and rewrite matrix.",
        responses: {
          200: { description: "Binary PDF document stream (application/pdf)." },
          400: { description: "Missing audit result data." },
        },
      },
    },
    "/api/rescore-live": {
      post: {
        summary: "Instant Live Resume Re-Scoring",
        description: "Sub-10ms deterministic recalculation for the in-browser split-screen editor.",
        responses: {
          200: { description: "Live score, newly resolved keywords, and updated checklist." },
        },
      },
    },
    "/api/scrape-job": {
      post: {
        summary: "Job Posting URL Web Scraper (SSRF Hardened)",
        description: "Scrapes and sanitizes public job descriptions from Greenhouse, Lever, LinkedIn, or Indeed while blocking internal network targets.",
        responses: {
          200: { description: "Cleaned job title, company name, and description." },
          422: { description: "Invalid, blocked, or unparseable job URL." },
        },
      },
    },
    "/api/auth/register": {
      post: {
        summary: "Register New User Account",
        description: "Creates user in SQLite with bcrypt-hashed password and issues JWT token.",
        responses: {
          201: { description: "User registered with auth token." },
          400: { description: "Email already in use or invalid input." },
        },
      },
    },
    "/api/auth/login": {
      post: {
        summary: "Authenticate User Session",
        description: "Validates credentials and returns JWT bearer token.",
        responses: {
          200: { description: "Login successful with token." },
          401: { description: "Invalid email or password." },
        },
      },
    },
    "/api/auth/me": {
      get: {
        summary: "Fetch Authenticated User Profile",
        description: "Returns the authenticated user's profile and active RBAC role.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Authenticated user profile returned." },
          401: { description: "Missing or invalid Bearer token." },
        },
      },
    },
    "/api/auth/role": {
      put: {
        summary: "Update User RBAC Role",
        description: "Switches the authenticated user's role ('job_seeker', 'recruiter', or 'admin') and issues a refreshed JWT.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Role updated and refreshed JWT returned." },
          400: { description: "Missing or invalid role value." },
          401: { description: "Missing or invalid Bearer token." },
        },
      },
    },
    "/api/user/history": {
      get: {
        summary: "List Saved Analysis History",
        description: "Fetches persisted resume analysis snapshots for the authenticated user.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "List of saved analysis history snapshots." },
          401: { description: "Unauthorized." },
        },
      },
      post: {
        summary: "Save Analysis Snapshot",
        description: "Persists a resume analysis snapshot to the cloud SQLite database.",
        security: [{ bearerAuth: [] }],
        responses: {
          201: { description: "Snapshot saved." },
          400: { description: "Missing analysis payload." },
        },
      },
    },
    "/api/user/history/{id}": {
      delete: {
        summary: "Delete Saved Analysis Snapshot",
        description: "Deletes a saved analysis snapshot owned by the authenticated user.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Snapshot deleted." },
          404: { description: "Record not found." },
        },
      },
    },
    "/api/user/kanban": {
      get: {
        summary: "List Job Application Pipeline",
        description: "Fetches Kanban job applications for the authenticated user.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "List of Kanban applications." },
        },
      },
      post: {
        summary: "Save Job Application to Kanban",
        description: "Creates or updates a job application in the user's Kanban pipeline.",
        security: [{ bearerAuth: [] }],
        responses: {
          201: { description: "Application saved." },
          400: { description: "Company and role are required." },
        },
      },
    },
    "/api/user/kanban/{id}/stage": {
      patch: {
        summary: "Update Kanban Application Stage",
        description: "Moves a tracked job application to a new pipeline stage.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Stage updated." },
          404: { description: "Application not found." },
        },
      },
    },
    "/api/user/kanban/{id}": {
      delete: {
        summary: "Delete Kanban Application",
        description: "Removes a job application from the user's Kanban pipeline.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Application removed." },
          404: { description: "Application not found." },
        },
      },
    },
    "/api/user/sync-local": {
      post: {
        summary: "Local Storage to Cloud SQLite Sync",
        description: "Atomic transaction migrating browser localStorage snapshots and Kanban applications into cloud database.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Bulk sync completed successfully." },
          401: { description: "Unauthorized." },
        },
      },
    },
  },
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEndpointsHtml() {
  return Object.entries(OPENAPI_SPEC.paths)
    .flatMap(([routePath, methods]) =>
      Object.entries(methods).map(([method, op]) => {
        const methodUpper = method.toUpperCase();
        const badgeClass = `badge-${method.toLowerCase()}`;
        const authBadge = op.security ? '<span class="badge badge-auth">JWT</span>' : "";
        return `
    <div class="endpoint">
      <div class="endpoint-header">
        <div><span class="badge ${badgeClass}">${escapeHtml(methodUpper)}</span><span class="path">${escapeHtml(routePath)}</span></div>
        ${authBadge}
      </div>
      <div class="summary">${escapeHtml(op.summary || op.description || "")}</div>
    </div>`;
      })
    )
    .join("\n");
}

router.get("/spec.json", (req, res) => {
  res.json(OPENAPI_SPEC);
});

router.get("/", (req, res) => {
  const endpointsMarkup = renderEndpointsHtml();
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>API Explorer - AI Resume & ATS Analyzer</title>
  <style>
    :root {
      --bg: #0f172a;
      --card: #1e293b;
      --border: #334155;
      --text: #f8fafc;
      --subtext: #94a3b8;
      --primary: #6366f1;
      --get: #0ea5e9;
      --post: #10b981;
      --put: #f59e0b;
      --patch: #a855f7;
      --delete: #ef4444;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); padding: 2rem; }
    .container { max-width: 900px; margin: 0 auto; }
    header { margin-bottom: 2rem; border-bottom: 1px solid var(--border); padding-bottom: 1.5rem; }
    h1 { font-size: 1.8rem; font-weight: 800; color: #fff; }
    p { color: var(--subtext); font-size: 0.9rem; margin-top: 0.5rem; }
    .badge { display: inline-block; padding: 0.2rem 0.6rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; margin-right: 0.5rem; }
    .badge-get { background: rgba(14, 165, 233, 0.2); color: var(--get); border: 1px solid var(--get); }
    .badge-post { background: rgba(16, 185, 129, 0.2); color: var(--post); border: 1px solid var(--post); }
    .badge-put { background: rgba(245, 158, 11, 0.2); color: var(--put); border: 1px solid var(--put); }
    .badge-patch { background: rgba(168, 85, 247, 0.2); color: var(--patch); border: 1px solid var(--patch); }
    .badge-delete { background: rgba(239, 68, 68, 0.2); color: var(--delete); border: 1px solid var(--delete); }
    .badge-auth { background: rgba(99, 102, 241, 0.2); color: #a5b4fc; border: 1px solid var(--primary); margin-right: 0; }
    .endpoint { background: var(--card); border: 1px solid var(--border); border-radius: 1rem; padding: 1.25rem; margin-bottom: 1rem; transition: transform 0.1s; }
    .endpoint:hover { border-color: var(--primary); }
    .endpoint-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem; }
    .path { font-family: monospace; font-size: 1rem; font-weight: 700; color: #fff; }
    .summary { font-size: 0.85rem; color: var(--subtext); }
    .links { margin-top: 2rem; text-align: center; font-size: 0.85rem; color: var(--subtext); }
    .links a { color: var(--primary); text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>AI Resume &amp; ATS Analyzer API Explorer</h1>
      <p>Interactive REST API specification and endpoint reference generated from OpenAPI 3.0.3.</p>
    </header>
${endpointsMarkup}
    <div class="links">
      <p>Raw OpenAPI 3.0 Schema: <a href="/api/docs/spec.json">/api/docs/spec.json</a></p>
    </div>
  </div>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(html);
});

export default router;
