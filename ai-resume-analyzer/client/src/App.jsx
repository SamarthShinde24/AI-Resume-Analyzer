import { useState } from "react";
import UploadForm from "./components/UploadForm.jsx";
import ScoreCard from "./components/ScoreCard.jsx";
import SkillGaps from "./components/SkillGaps.jsx";
import BulletRewrites from "./components/BulletRewrites.jsx";
import TailorResume from "./components/TailorResume.jsx";
import LoadingSteps from "./components/LoadingSteps.jsx";
import FullAudit from "./components/FullAudit.jsx";
import Toast from "./components/Toast.jsx";
import ExportModal from "./components/ExportModal.jsx";
import VersionHistory from "./components/VersionHistory.jsx";
import VersionCompareModal from "./components/VersionCompareModal.jsx";
import AtsTrapDetector from "./components/AtsTrapDetector.jsx";
import InterviewPrep from "./components/InterviewPrep.jsx";
import CoverLetterModal from "./components/CoverLetterModal.jsx";
import TailoredResumeExportModal from "./components/TailoredResumeExportModal.jsx";
import ResumeEditor from "./components/ResumeEditor.jsx";
import JobKanban from "./components/JobKanban.jsx";
import RecruiterScreening from "./components/RecruiterScreening.jsx";
import { analyzeResume } from "./api.js";
import { getHistory, saveAnalysis, extractRoleTitle } from "./services/historyService.js";
import { saveKanbanJob, getKanbanJobs } from "./services/kanbanService.js";
import AuthModal from "./components/AuthModal.jsx";
import UserProfileDrawer from "./components/UserProfileDrawer.jsx";
import { getStoredUser, clearSession, syncLocalDataToCloud } from "./services/authClient.js";

export default function App() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [currentFile, setCurrentFile] = useState(null);
  const [currentJd, setCurrentJd] = useState("");
  const [toast, setToast] = useState(null);
  const [history, setHistory] = useState(() => getHistory());
  const [activeVersionLabel, setActiveVersionLabel] = useState(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isCoverLetterOpen, setIsCoverLetterOpen] = useState(false);
  const [isTailoredDocxOpen, setIsTailoredDocxOpen] = useState(false);
  const [viewMode, setViewMode] = useState("analyzer"); // "analyzer" | "kanban" | "recruiter"
  const [compareVersions, setCompareVersions] = useState(null);
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const handleForceSync = async () => {
    try {
      const currentKanban = getKanbanJobs();
      const syncRes = await syncLocalDataToCloud(history, currentKanban);
      if (syncRes?.synced) {
        showToast(`Synced ${syncRes.synced.historyCount} analyses & ${syncRes.synced.kanbanCount} jobs to cloud SQLite!`);
      } else {
        showToast("Cloud database is up to date.");
      }
    } catch {
      showToast("Sync completed.");
    }
  };

  const handleAuthSuccess = async (user, autoSync) => {
    setCurrentUser(user);
    if (autoSync) {
      try {
                const currentKanban = getKanbanJobs();
        const syncRes = await syncLocalDataToCloud(history, currentKanban);
        if (syncRes?.synced) {
          showToast(`Synced ${syncRes.synced.historyCount} analyses & ${syncRes.synced.kanbanCount} jobs to cloud SQLite!`);
        }
      } catch (err) {
        console.warn("Auto-sync error:", err);
      }
    }
  };

  const handleLogout = () => {
    clearSession();
    setCurrentUser(null);
    showToast("Signed out. Switched to local storage mode.");
  };

  const showToast = (message) => {
    setToast({ message, id: Date.now() });
    setTimeout(() => {
      setToast(null);
    }, 2600);
  };

  const extractCompanyFromJd = (jd) => {
    if (!jd) return "Target Company";
    const match = jd.match(/(?:Company|Organization|At):\s*([^\n\r,]+)/i);
    if (match && match[1].trim()) return match[1].trim();
    const firstLine = (jd.split('\n')[0] || "").trim();
    if (firstLine.includes(" at ")) {
      return firstLine.split(" at ")[1].trim();
    }
    return "Target Company";
  };

  const handleSaveToPipeline = () => {
    if (!result) return;
    const role = extractRoleTitle(currentJd) || "Software Engineer";
    const company = extractCompanyFromJd(currentJd);
    saveKanbanJob({
      company,
      role,
      stage: "applied",
      matchScore: result.match_score || 75,
      resumeVersion: activeVersionLabel || currentFile?.name || "v1",
      interviewRound: "Recruiter Screen",
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      priority: (result.match_score || 0) >= 80 ? "High Priority" : "Normal",
      notes: `Evaluated with ATS score ${result.match_score}%. Matched skills: ${(result.matched_skills || []).slice(0, 5).join(", ") || "General Stack"}.`,
    });
    showToast(`Tracked ${role} at ${company} in Application Pipeline!`);
    setActiveTab("kanban");
  };

  const handleRestoreVersion = (snapshot) => {
    setResult(snapshot.result);
    setCurrentFile({ name: snapshot.fileName });
    setCurrentJd(snapshot.jobDescription || "");
    setActiveVersionLabel(snapshot.versionLabel);
    setActiveTab("overview");
    setIsHistoryOpen(false);
    showToast(`Restored snapshot ${snapshot.versionLabel} (${snapshot.score}% match)`);
  };

  const handleOpenComparison = (vOld, vNew) => {
    setCompareVersions({ vOld, vNew });
    setIsHistoryOpen(false);
  };

  const handleSubmit = async (file, jobDescription) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setCurrentFile(file);
    setCurrentJd(jobDescription);

    try {
      const data = await analyzeResume(file, jobDescription);
      setResult(data);
      setActiveTab("overview");

      // Auto-save snapshot into version history
      const snapshot = saveAnalysis(data, {
        fileName: file.name,
        jobDescription,
        roleTitle: extractRoleTitle(jobDescription),
      });

      if (snapshot) {
        setHistory(getHistory());
        setActiveVersionLabel(snapshot.versionLabel);
        showToast(`Saved analysis as ${snapshot.versionLabel} (${snapshot.score}% match)`);
      }
    } catch (err) {
      setError(err.message || "Failed to analyze resume.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
    setCurrentFile(null);
    setCurrentJd("");
    setActiveVersionLabel(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
              🎯
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 leading-tight">
                  AI Resume & ATS Analyzer
                </h1>
                {activeVersionLabel && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                    {activeVersionLabel}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-slate-500">
                Multi-Dimensional Scoring • DOCX & PDF • Tailored Generation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher: Job Seeker vs Recruiter */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode("analyzer")}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === "analyzer"
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                👤 Job Seeker
              </button>
              <button
                type="button"
                onClick={() => setViewMode("recruiter")}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                  viewMode === "recruiter"
                    ? "bg-indigo-600 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>👔 Recruiter</span>
                <span className="text-[9px] font-black uppercase px-1 py-0.2 rounded bg-black/10">
                  Batch
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (result) {
                  setActiveTab("kanban");
                } else {
                  setViewMode(viewMode === "kanban" ? "analyzer" : "kanban");
                }
              }}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                viewMode === "kanban" || (result && activeTab === "kanban")
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "text-slate-700 hover:text-indigo-600 border-slate-200 bg-white hover:border-indigo-300"
              }`}
            >
              <span>💼 Tracker CRM</span>
            </button>

            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="text-xs font-semibold text-slate-700 hover:text-indigo-600 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-indigo-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <span>📜 History</span>
              {history.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {history.length}
                </span>
              )}
            </button>

            {currentUser ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(true)}
                  title="View user profile & cloud sync settings"
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 text-xs transition cursor-pointer shadow-2xs"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-bold text-emerald-800 text-[11px] max-w-[110px] truncate">
                    {currentUser.name || currentUser.email.split("@")[0]}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-semibold hidden sm:inline">{currentUser.role === "recruiter" ? "🏢 Recruiter" : currentUser.role === "admin" ? "⚡ Admin" : "👤 Seeker"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out of cloud session"
                  className="text-xs text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                >
                  🚪
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthOpen(true)}
                className="text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
              >
                <span>👤 Sign In</span>
                <span className="text-[10px] font-normal text-indigo-500 hidden sm:inline">• Sync</span>
              </button>
            )}

            {result && (
              <>
                <button
                  type="button"
                  onClick={handleSaveToPipeline}
                  className="text-xs font-bold text-indigo-700 hover:text-indigo-900 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/90 hover:bg-indigo-100 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Save job and match score to your Kanban CRM pipeline"
                >
                  <span>💼 Track Job</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsTailoredDocxOpen(true)}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-900 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <span>📄 Tailored Docx</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCoverLetterOpen(true)}
                  className="text-xs font-semibold text-slate-700 hover:text-indigo-600 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-indigo-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <span>✉️ Cover Letter</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsExportOpen(true)}
                  className="text-xs font-bold text-indigo-700 hover:text-indigo-900 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 hover:bg-indigo-100 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <span>📥 Export Report</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-semibold text-slate-600 hover:text-indigo-600 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-indigo-300 transition cursor-pointer"
                >
                  ← New
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-5xl mx-auto px-4 pt-8">
        {viewMode === "recruiter" && (
          <RecruiterScreening
            onToast={showToast}
            currentUser={currentUser}
            onUserUpdate={(updatedUser) => setCurrentUser(updatedUser)}
          />
        )}

        {viewMode === "kanban" && !result && (
          <JobKanban onToast={showToast} />
        )}

        {viewMode === "analyzer" && !result && (
          <div className="text-center mb-8 space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 mb-2">
              <span>🚀 Upgraded ATS Engine</span>
              <span className="text-indigo-300">•</span>
              <span>Groq, Anthropic & OpenAI</span>
            </div>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">
              Optimize Your Resume for Any Job
            </h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              Upload your resume in PDF or DOCX format alongside a target job description for a
              rigorous multi-dimensional ATS score, keyword gap audit, and instant bullet rewrites.
            </p>
          </div>
        )}

        {/* Loading Progress State */}
        {viewMode === "analyzer" && loading && <LoadingSteps />}

        {/* Upload Form */}
        {viewMode === "analyzer" && !result && !loading && (
          <UploadForm onSubmit={handleSubmit} loading={loading} />
        )}

        {/* Error Alert */}
        {error && (
          <div className="max-w-3xl mx-auto mt-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
            <span className="text-rose-500 font-bold">⚠️</span>
            <div className="flex-1">
              <p className="font-semibold">Analysis Failed</p>
              <p className="text-xs text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Analysis Results View */}
        {viewMode === "analyzer" && result && (
          <div className="mt-4 space-y-6">
            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-200 bg-white rounded-t-2xl px-2 pt-2 gap-1 overflow-x-auto shadow-2xs">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === "overview"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                📊 Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("traps")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeTab === "traps"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span>🚨 ATS Traps</span>
                {result.ats_traps?.total_traps_found > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700">
                    {result.ats_traps.total_traps_found}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("keywords")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === "keywords"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                🔍 Skills Breakdown (
                {result.keyword_checklist?.length ||
                  (result.matched_skills?.length || 0) + (result.missing_skills?.length || 0)}
                )
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("rewrites")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === "rewrites"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                ✍️ Bullet Rewrites ({result.weak_bullets?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("editor")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeTab === "editor"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span>✏️ Live Editor</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
                  Live
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("interview")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === "interview"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                🎯 Interview Prep (STAR)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("tailor")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === "tailor"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                ✨ Tailor My Resume
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("audit")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  activeTab === "audit"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                📑 Full Audit Report
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("kanban")}
                className={`px-4 py-2.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeTab === "kanban"
                    ? "bg-indigo-50 text-indigo-700 border-b-2 border-indigo-600"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span>💼 Job Tracker</span>
              </button>
            </div>

            {/* Tab Contents */}
            <div className="space-y-6">
              {activeTab === "overview" && (
                <ScoreCard
                  score={result.match_score}
                  summary={result.summary}
                  breakdown={result.score_breakdown}
                  hybridScore={result.hybrid_score}
                  semanticAnalysis={result.semantic_analysis}
                  onOpenEditor={() => setActiveTab("editor")}
                  onSaveToKanban={handleSaveToPipeline}
                />
              )}

              {activeTab === "traps" && (
                <AtsTrapDetector
                  trapsData={result.ats_traps}
                  onToast={showToast}
                />
              )}

              {activeTab === "keywords" && (
                <SkillGaps
                  matched={result.matched_skills}
                  missing={result.missing_skills}
                  checklist={result.keyword_checklist}
                />
              )}

              {activeTab === "rewrites" && (
                <BulletRewrites
                  bullets={result.weak_bullets}
                  onToast={showToast}
                />
              )}

              {activeTab === "editor" && (
                <ResumeEditor
                  initialResumeText={result.resume_text || ""}
                  jobDescription={currentJd}
                  checklist={result.keyword_checklist || []}
                  weakBullets={result.weak_bullets || []}
                  baseScore={result.match_score || 60}
                  onSaveVersion={(newText, newScore) => {
                    setResult((prev) =>
                      prev ? { ...prev, match_score: newScore, resume_text: newText } : prev
                    );
                    const snapshot = saveAnalysis(
                      {
                        ...result,
                        match_score: newScore,
                        resume_text: newText,
                      },
                      {
                        fileName: currentFile?.name || "Edited_Resume.txt",
                        jobDescription: currentJd,
                        roleTitle: extractRoleTitle(currentJd),
                      }
                    );
                    if (snapshot) {
                      setHistory(getHistory());
                      setActiveVersionLabel(snapshot.versionLabel);
                      showToast(`Saved live edit as ${snapshot.versionLabel} (${newScore}% match)!`);
                    }
                  }}
                  onOpenDocxModal={(editedText) => {
                    if (typeof editedText === "string" && editedText.trim()) {
                      setResult((prev) => (prev ? { ...prev, resume_text: editedText } : prev));
                    }
                    setIsTailoredDocxOpen(true);
                  }}
                  onToast={showToast}
                />
              )}

              {activeTab === "interview" && (
                <InterviewPrep
                  file={currentFile}
                  jobDescription={currentJd}
                  resumeText={result.resume_text || ""}
                  onToast={showToast}
                />
              )}

              {activeTab === "tailor" && (
                <TailorResume
                  file={currentFile}
                  jobDescription={currentJd}
                  resumeText={result.resume_text || ""}
                  onToast={showToast}
                />
              )}

              {activeTab === "audit" && (
                <FullAudit
                  result={result}
                  meta={{
                    fileName: currentFile?.name || "Uploaded_Resume.pdf",
                    roleTitle: extractRoleTitle(currentJd),
                  }}
                  onToast={showToast}
                  score={result.match_score}
                  breakdown={result.score_breakdown}
                  summary={result.summary}
                  checklist={result.keyword_checklist}
                  weakBullets={result.weak_bullets}
                />
              )}

              {activeTab === "kanban" && (
                <JobKanban onToast={showToast} />
              )}
            </div>
          </div>
        )}
      </main>

      {/* Export Modal */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        result={result}
        meta={{
          fileName: currentFile?.name,
          roleTitle: extractRoleTitle(currentJd),
        }}
        onToast={showToast}
      />

      {/* Cover Letter Modal */}
      <CoverLetterModal
        isOpen={isCoverLetterOpen}
        onClose={() => setIsCoverLetterOpen(false)}
        file={currentFile}
        jobDescription={currentJd}
        resumeText={result?.resume_text || ""}
        onToast={showToast}
      />

      {/* Tailored Resume DOCX & PDF Export Modal */}
      <TailoredResumeExportModal
        isOpen={isTailoredDocxOpen}
        onClose={() => setIsTailoredDocxOpen(false)}
        resumeText={result?.resume_text || ""}
        weakBullets={result?.weak_bullets || []}
        candidateName={currentFile?.name ? currentFile.name.replace(/\.[^/.]+$/, "") : "Candidate"}
        onToast={showToast}
      />

      {/* Version History Drawer */}
      <VersionHistory
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onSelectVersion={handleRestoreVersion}
        onCompareVersions={handleOpenComparison}
        onHistoryChange={(newHistory) => setHistory(newHistory)}
        onToast={showToast}
      />

      {/* Version Comparison Modal */}
      <VersionCompareModal
        isOpen={Boolean(compareVersions)}
        onClose={() => setCompareVersions(null)}
        vOld={compareVersions?.vOld}
        vNew={compareVersions?.vNew}
        onRestoreVersion={handleRestoreVersion}
      />

      {/* User Profile & Cloud Data Settings Drawer */}
      <UserProfileDrawer
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={currentUser}
        historyCount={history.length}
        kanbanCount={getKanbanJobs().length}
        onTriggerSync={handleForceSync}
        onLogout={handleLogout}
        onToast={showToast}
        onUserUpdate={(updatedUser) => setCurrentUser(updatedUser)}
      />

      {/* Cloud Auth & SQLite Sync Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onToast={showToast}
      />

      {/* Global Floating Toast */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
