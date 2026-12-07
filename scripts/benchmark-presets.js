/**
 * Sample Presets Benchmark Runner
 *
 * Evaluates built-in sample resume presets against their target job descriptions
 * using the deterministic TF-IDF semantic engine and ATS trap detector, then
 * writes a summary markdown report to reports/preset-benchmark.md.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const reportFilePath = path.join(rootDir, "reports", "preset-benchmark.md");
const presetsFilePath = path.join(
  rootDir,
  "ai-resume-analyzer",
  "client",
  "src",
  "data",
  "samplePresets.js"
);
const semanticEnginePath = path.join(
  rootDir,
  "ai-resume-analyzer",
  "server",
  "services",
  "semanticEngine.js"
);
const atsDetectorPath = path.join(
  rootDir,
  "ai-resume-analyzer",
  "server",
  "services",
  "atsTrapDetector.js"
);

async function run() {
  console.log("Running ATS Sample Presets Benchmark...\n");
  const timestamp = new Date().toISOString();

  const { computeSemanticSimilarity } = await import(
    `file://${semanticEnginePath.replace(/\\/g, "/")}`
  );
  const { detectAtsTraps } = await import(
    `file://${atsDetectorPath.replace(/\\/g, "/")}`
  );

  let presets = [];
  if (fs.existsSync(presetsFilePath)) {
    try {
      const presetsModule = await import(`file://${presetsFilePath.replace(/\\/g, "/")}`);
      presets = presetsModule.SAMPLE_PRESETS || [];
    } catch (err) {
      console.warn("Could not load sample presets directly:", err.message);
    }
  }

  if (presets.length === 0) {
    presets = [
      {
        id: "fullstack-cloud",
        title: "Senior Full-Stack Engineer",
        resumeText:
          "Alex Morgan\nEmail: alex@example.com\nPhone: +1 555-0199\nEXPERIENCE\nSenior Software Engineer\n• Architected distributed microservices in Node.js and TypeScript serving 200K DAU.\n• Reduced database query latency by 45% using Redis caching.\nEDUCATION\nBS Computer Science\nSKILLS\nReact, Node.js, TypeScript, Docker, Redis, PostgreSQL, AWS",
        jobDescription:
          "Looking for a Senior Full-Stack Engineer with extensive experience in React, Node.js, TypeScript, distributed systems, Docker, and AWS.",
      },
    ];
  }

  const benchmarkResults = [];
  for (const preset of presets) {
    console.log(`Evaluating preset: ${preset.title}...`);
    const semantic = computeSemanticSimilarity(preset.resumeText, preset.jobDescription);
    const traps = detectAtsTraps(preset.resumeText);

    benchmarkResults.push({
      id: preset.id,
      title: preset.title,
      semanticScore: semantic.score,
      cosineDistance: semantic.raw_cosine,
      atsHealth: traps.ats_health_score,
      criticalTraps: traps.traps.filter((t) => t.severity === "critical").length,
      warnings: traps.traps.filter((t) => t.severity === "warning").length,
      topKeywords: semantic.vector_overlap.map((o) => o.term).slice(0, 5),
    });
  }

  fs.mkdirSync(path.dirname(reportFilePath), { recursive: true });

  const reportContent = `# Sample Presets Benchmark Report

> **Last Updated (UTC):** \`${timestamp}\`  
> **Command:** \`npm run benchmark\`

---

## Preset Scoring Results

| Position Preset | Semantic Vector Score | Cosine Dist | ATS Health | Traps / Warnings | Top Overlapping Vectors |
| :--- | :---: | :---: | :---: | :---: | :--- |
${benchmarkResults
  .map(
    (b) =>
      `| **${b.title}** | **${b.semanticScore}%** | \`${b.cosineDistance}\` | **${b.atsHealth}%** | ${b.criticalTraps} critical, ${b.warnings} warn | ${b.topKeywords.join(", ")} |`
  )
  .join("\n")}
`;

  fs.writeFileSync(reportFilePath, reportContent, "utf8");
  console.log(`\nBenchmark report written to: ${reportFilePath}`);
}

run().catch((err) => {
  console.error("Benchmark runner failed:", err);
  process.exit(1);
});
