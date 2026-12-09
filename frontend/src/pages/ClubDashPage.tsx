import { useCallback, useEffect, useState, type FormEvent } from "react";
import DashboardShell, { dashboardLayout } from "../components/DashboardShell";
import { apiFetch } from "../utils/api";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  toDisplaySurvey,
  type ClubItem,
  type EventItem,
  type SurveyData,
} from "../utils/dashboardHelpers";

type AnswerDraft = string | string[];

function hasAlreadyAnsweredSurvey(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  const inner =
    obj.survey && typeof obj.survey === "object"
      ? (obj.survey as Record<string, unknown>)
      : obj;

  return Boolean(
    obj.completed ||
      inner.completed ||
      obj.hasSubmitted ||
      obj.submitted ||
      obj.alreadySubmitted ||
      obj.hasResponded ||
      obj.userResponse ||
      obj.myResponse ||
      inner.hasSubmitted ||
      inner.submitted ||
      inner.alreadySubmitted ||
      inner.hasResponded
  );
}

export default function UserDashPage() {
  const [feedEventsList, setFeedEventsList] = useState<EventItem[]>([]);
  const [selectedClubFilter, setSelectedClubFilter] = useState<ClubItem | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Per-event open survey cache & submission tracking
  const [openSurveysByEvent, setOpenSurveysByEvent] = useState<Record<string, SurveyData>>({});
  const [answeredEventIds, setAnsweredEventIds] = useState<Record<string, boolean>>({});
  const [checkedNoSurveyIds, setCheckedNoSurveyIds] = useState<Record<string, boolean>>({});

  // Active survey modal/form state
  const [activeSurveyEvent, setActiveSurveyEvent] = useState<EventItem | null>(null);
  const [activeSurvey, setActiveSurvey] = useState<SurveyData | null>(null);
  const [answersByQuestion, setAnswersByQuestion] = useState<Record<string, AnswerDraft>>({});
  const [submittingSurvey, setSubmittingSurvey] = useState(false);
  const [surveyError, setSurveyError] = useState("");
  const [surveyStatus, setSurveyStatus] = useState("");

  const checkEventSurveys = useCallback(
    async (eventsToCheck: EventItem[]) => {
      const candidates = eventsToCheck.filter(
        (ev) =>
          Boolean(ev.id) &&
          !answeredEventIds[ev.id] &&
          !checkedNoSurveyIds[ev.id]
      );
      if (candidates.length === 0) return;

      const results = await Promise.all(
        candidates.map(async (ev) => {
          const res = await apiFetch<unknown>(
            `api/events/${encodeURIComponent(ev.id)}/survey`
          );

          if (!res.ok || !res.data) {
            return {
              eventId: ev.id,
              survey: null,
              completed: false,
              noSurvey: res.status === 404 || !res.data,
            };
          }

          const completed = hasAlreadyAnsweredSurvey(res.data);
          const parsed = toDisplaySurvey(res.data);
          if (completed || !parsed || parsed.status !== "open") {
            return {
              eventId: ev.id,
              survey: null,
              completed,
              noSurvey: !parsed,
            };
          }

          return {
            eventId: ev.id,
            survey: parsed,
            completed: false,
            noSurvey: false,
          };
        })
      );

      setOpenSurveysByEvent((prev) => {
        const next = { ...prev };
        for (const item of results) {
          if (item.survey) {
            next[item.eventId] = item.survey;
          } else {
            delete next[item.eventId];
          }
        }
        return next;
      });

      setAnsweredEventIds((prev) => {
        const next = { ...prev };
        for (const item of results) {
          if (item.completed) next[item.eventId] = true;
        }
        return next;
      });

      setCheckedNoSurveyIds((prev) => {
        const next = { ...prev };
        for (const item of results) {
          if (item.noSurvey) next[item.eventId] = true;
        }
        return next;
      });
    },
    [answeredEventIds, checkedNoSurveyIds]
  );

  useEffect(() => {
    if (feedEventsList.length > 0) {
      void checkEventSurveys(feedEventsList);
    }
  }, [feedEventsList, checkEventSurveys]);

  function openSurveyForEvent(event: EventItem, survey: SurveyData) {
    const initialAnswers: Record<string, AnswerDraft> = {};
    for (const q of survey.questions) {
      initialAnswers[q.id] = q.type === "multiple_choice" ? [] : "";
    }
    setActiveSurveyEvent(event);
    setActiveSurvey(survey);
    setAnswersByQuestion(initialAnswers);
    setSurveyError("");
    setSurveyStatus("");
  }

  function closeSurveyModal() {
    setActiveSurveyEvent(null);
    setActiveSurvey(null);
    setAnswersByQuestion({});
    setSurveyError("");
    setSurveyStatus("");
  }

  function handleSingleOrTextChange(questionId: string, value: string) {
    setAnswersByQuestion((prev) => ({ ...prev, [questionId]: value }));
  }

  function handleMultiChoiceToggle(questionId: string, option: string, checked: boolean) {
    setAnswersByQuestion((prev) => {
      const current = Array.isArray(prev[questionId]) ? (prev[questionId] as string[]) : [];
      const next = checked
        ? Array.from(new Set([...current, option]))
        : current.filter((item) => item !== option);
      return { ...prev, [questionId]: next };
    });
  }

  async function handleSubmitSurvey(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeSurveyEvent || !activeSurvey) return;

    setSurveyError("");
    setSurveyStatus("");

    const payloadAnswers: Array<{ questionId: string; value: string | string[] }> = [];

    for (const q of activeSurvey.questions) {
      const draft = answersByQuestion[q.id];

      if (q.type === "multiple_choice") {
        const selected = Array.isArray(draft) ? draft : [];
        if (q.required && selected.length === 0) {
          setSurveyError(`Please select at least one option for "${q.text}".`);
          return;
        }
        if (selected.length > 0) {
          payloadAnswers.push({ questionId: q.id, value: selected });
        }
      } else {
        const textVal = typeof draft === "string" ? draft : "";
        const trimmed = textVal.trim();
        if (q.required && !trimmed) {
          setSurveyError(`Please answer "${q.text}".`);
          return;
        }
        if (q.type === "text" ? Boolean(trimmed) : Boolean(textVal)) {
          payloadAnswers.push({
            questionId: q.id,
            value: q.type === "text" ? trimmed : textVal,
          });
        }
      }
    }

    setSubmittingSurvey(true);
    const res = await apiFetch<null>(
      `api/events/${encodeURIComponent(activeSurveyEvent.id)}/survey/responses`,
      {
        method: "POST",
        body: { answers: payloadAnswers },
      }
    );
    setSubmittingSurvey(false);

    if (!res.ok) {
      setSurveyError(res.error ?? "Failed to submit survey response.");
      return;
    }

    const submittedEventId = activeSurveyEvent.id;
    setAnsweredEventIds((prev) => ({ ...prev, [submittedEventId]: true }));
    setOpenSurveysByEvent((prev) => {
      const next = { ...prev };
      delete next[submittedEventId];
      return next;
    });
    setSurveyStatus("Survey submitted. Thank you for your feedback!");
    setActiveSurvey(null);
  }

  return (
    <>
      <DashboardShell
        mode="student"
        heading="STUDENT DASHBOARD"
        reloadKey={reloadKey}
        activeClubFilter={selectedClubFilter}
        onClearClubFilter={() => setSelectedClubFilter(null)}
        renderFeedTop={({ events, clubs }) => {
          if (events !== feedEventsList) {
            queueMicrotask(() => setFeedEventsList(events));
          }
          const followed = clubs.filter((c) => c.isFollowing);
          if (followed.length === 0) return null;

          return (
            <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
              <div style={{ ...styles.label, marginBottom: "0.35rem" }}>FOLLOWED CLUBS</div>
              <div style={dashboardLayout.storyStrip}>
                {followed.map((club) => {
                  const isSelected = selectedClubFilter?.id === club.id;
                  return (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() =>
                        setSelectedClubFilter((prev) => (prev?.id === club.id ? null : club))
                      }
                      style={{
                        ...(isSelected ? dashboardLayout.uniformBtn : dashboardLayout.uniformBtnLight),
                        ...dashboardLayout.storyPill,
                      }}
                    >
                      {club.name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }}
        renderEventActions={(event) => {
          const survey = openSurveysByEvent[event.id];
          const isCompleted = Boolean(answeredEventIds[event.id]);

          if (isCompleted) {
            return <span style={styles.subtitle}>Survey completed</span>;
          }

          if (!survey || survey.status !== "open") {
            return null;
          }

          return (
            <button
              type="button"
              onClick={() => openSurveyForEvent(event, survey)}
              style={dashboardLayout.uniformBtn}
            >
              ANSWER SURVEY →
            </button>
          );
        }}
        renderProfileExtra={({ profile, eventsCount }) => (
          <div style={dashboardLayout.leftAlignedBlock}>
            <p style={{ ...styles.subtitle, textAlign: "left" }}>
              Feed Events: {profile?.eventCount ?? eventsCount}
            </p>
            <button
              type="button"
              onClick={() => {
                setCheckedNoSurveyIds({});
                setReloadKey((k) => k + 1);
              }}
              style={dashboardLayout.uniformBtnLight}
            >
              REFRESH FEED
            </button>
          </div>
        )}
      />

      {activeSurveyEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Survey for ${activeSurveyEvent.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSurveyModal();
          }}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              ...styles.panel,
              width: "100%",
              maxWidth: "600px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "1.5rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.9rem",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "0.75rem",
              }}
            >
              <div>
                <h2 style={{ ...styles.title, margin: 0 }}>
                  {activeSurvey?.title ?? "EVENT SURVEY"}
                </h2>
                <p style={styles.subtitle}>Event: {activeSurveyEvent.title}</p>
              </div>
              <button
                type="button"
                aria-label="Close survey"
                onClick={closeSurveyModal}
                style={{
                  ...dashboardLayout.uniformBtnLight,
                  minHeight: "36px",
                  minWidth: "36px",
                  padding: "0.25rem 0.6rem",
                  fontWeight: 900,
                }}
              >
                ×
              </button>
            </div>

            {surveyStatus && (
              <div
                role="status"
                aria-live="polite"
                style={{ ...styles.banner, backgroundColor: "#E6F4EA", margin: 0 }}
              >
                {surveyStatus}
              </div>
            )}

            {surveyError && (
              <div
                role="alert"
                aria-live="polite"
                style={{ ...styles.banner, backgroundColor: "#FCE8E6", margin: 0 }}
              >
                {surveyError}
              </div>
            )}

            {activeSurvey ? (
              <form onSubmit={(e) => void handleSubmitSurvey(e)} style={styles.form}>
                {activeSurvey.questions.map((q, idx) => {
                  const draft = answersByQuestion[q.id];

                  return (
                    <div
                      key={q.id}
                      style={{
                        border: "2px solid #000000",
                        padding: "0.75rem",
                        backgroundColor: "#FAFAFA",
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.5rem",
                      }}
                    >
                      <div style={{ ...styles.label, fontSize: "0.85rem" }}>
                        {idx + 1}. {q.text}
                        {q.required ? " *" : ""}
                      </div>

                      {q.type === "text" && (
                        <input
                          type="text"
                          value={typeof draft === "string" ? draft : ""}
                          onChange={(e) => handleSingleOrTextChange(q.id, e.target.value)}
                          required={q.required}
                          style={styles.input}
                        />
                      )}

                      {q.type === "single_choice" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                          {q.options.map((opt) => (
                            <label
                              key={opt}
                              style={{ ...styles.subtitle, color: "#000000", cursor: "pointer" }}
                            >
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                value={opt}
                                checked={draft === opt}
                                onChange={() => handleSingleOrTextChange(q.id, opt)}
                              />
                              {` ${opt}`}
                            </label>
                          ))}
                        </div>
                      )}

                      {q.type === "multiple_choice" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                          {q.options.map((opt) => {
                            const checked = Array.isArray(draft) && draft.includes(opt);
                            return (
                              <label
                                key={opt}
                                style={{ ...styles.subtitle, color: "#000000", cursor: "pointer" }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    handleMultiChoiceToggle(q.id, opt, e.target.checked)
                                  }
                                />
                                {` ${opt}`}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div style={dashboardLayout.row}>
                  <button
                    type="submit"
                    disabled={submittingSurvey}
                    style={dashboardLayout.uniformBtn}
                  >
                    {submittingSurvey ? "SUBMITTING..." : "SUBMIT RESPONSE"}
                  </button>
                  <button
                    type="button"
                    onClick={closeSurveyModal}
                    style={dashboardLayout.uniformBtnLight}
                  >
                    CLOSE
                  </button>
                </div>
              </form>
            ) : (
              <div style={dashboardLayout.row}>
                <button
                  type="button"
                  onClick={closeSurveyModal}
                  style={dashboardLayout.uniformBtnLight}
                >
                  CLOSE
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
