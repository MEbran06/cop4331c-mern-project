import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import DashboardShell, { dashboardLayout } from "../components/DashboardShell";
import { apiFetch } from "../utils/api";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  formatDateParts,
  toDisplaySurvey,
  type ClubItem,
  type EventItem,
  type SurveyData,
} from "../utils/dashboardHelpers";

const modalStyles: Record<string, CSSProperties> = {
  backdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "1rem",
    zIndex: 1000,
    boxSizing: "border-box",
  },
  dialog: {
    ...styles.panel,
    width: "100%",
    maxWidth: "560px",
    maxHeight: "85vh",
    overflowY: "auto",
    padding: "1.5rem",
    position: "relative",
    margin: 0,
  },
  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "1rem",
  },
  closeX: {
    ...styles.buttonLight,
    minWidth: "36px",
    minHeight: "36px",
    padding: "0.25rem 0.6rem",
    fontSize: "1rem",
    fontWeight: 900,
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
};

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

function sameEventIds(a: EventItem[], b: EventItem[]): boolean {
  return a.length === b.length && a.every((ev, i) => ev.id === b[i].id);
}

function sameClubIds(a: ClubItem[], b: ClubItem[]): boolean {
  return a.length === b.length && a.every((club, i) => club.id === b[i].id);
}

export default function UserDashPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedClubIds, setSelectedClubIds] = useState<string[]>([]);
  const [inspectedFeedClub, setInspectedFeedClub] = useState<ClubItem | null>(null);

  // Separate modals: Event Details vs. Survey Answering
  const [detailsEvent, setDetailsEvent] = useState<EventItem | null>(null);
  const [surveyEvent, setSurveyEvent] = useState<EventItem | null>(null);
  const [activeSurvey, setActiveSurvey] = useState<SurveyData | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

  // Map of eventId -> open SurveyData (only populated for unanswered open surveys)
  const [openSurveysByEvent, setOpenSurveysByEvent] = useState<Record<string, SurveyData>>({});
  const [answeredEventIds, setAnsweredEventIds] = useState<Record<string, boolean>>({});
  const [feedEventsList, setFeedEventsList] = useState<EventItem[]>([]);
  const [feedClubsList, setFeedClubsList] = useState<ClubItem[]>([]);

  // Event ids whose survey we've already looked up. A ref (not state) so that
  // recording a lookup never triggers a re-render or re-runs the effect below.
  const checkedEventIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (surveyEvent) {
        setSurveyEvent(null);
        setActiveSurvey(null);
        setAnswers({});
      } else if (detailsEvent) {
        setDetailsEvent(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [surveyEvent, detailsEvent]);

  useEffect(() => {
    async function checkEventSurveys() {
      const toCheck = feedEventsList.filter((ev) => !checkedEventIds.current.has(ev.id));
      if (toCheck.length === 0) return;
      toCheck.forEach((ev) => checkedEventIds.current.add(ev.id));

      const entries = await Promise.all(
        toCheck.map(async (ev) => {
          const res = await apiFetch<unknown>(`api/events/${encodeURIComponent(ev.id)}/survey`);

          if (!res.ok && res.status !== 404) checkedEventIds.current.delete(ev.id);
          if (!res.ok || !res.data) return [ev.id, null, false] as const;

          const alreadyAnswered = hasAlreadyAnsweredSurvey(res.data);
          const parsed = toDisplaySurvey(res.data);
          if (alreadyAnswered || !parsed || parsed.status !== "open") {
            return [ev.id, null, alreadyAnswered] as const;
          }
          return [ev.id, parsed, false] as const;
        })
      );

      setOpenSurveysByEvent((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [eventId, surveyData] of entries) {
          if (surveyData) {
            next[eventId] = surveyData;
            changed = true;
          } else if (eventId in next) {
            delete next[eventId];
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      setAnsweredEventIds((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [eventId, , alreadyAnswered] of entries) {
          if (alreadyAnswered && !next[eventId]) {
            next[eventId] = true;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }

    void checkEventSurveys();
  }, [feedEventsList]);

  function handleToggleClubFilter(club: ClubItem) {
    setSelectedClubIds((prev) => {
      const alreadySelected = prev.includes(club.id);
      if (alreadySelected) {
        if (inspectedFeedClub?.id === club.id) {
          setInspectedFeedClub(null);
        }
        return prev.filter((id) => id !== club.id);
      }
      setInspectedFeedClub(club);
      return [...prev, club.id];
    });
  }

  async function handleToggleFollowFromFeed(
    clubId: string,
    refreshEvents: () => Promise<void>,
    setBannerStatus: (msg: string) => void,
    setBannerError: (msg: string) => void
  ) {
    const res = await apiFetch<{ clubId: string; isFollowing: boolean; followerCount: number }>(
      `api/clubs/${encodeURIComponent(clubId)}/follow`,
      { method: "POST" }
    );
    if (!res.ok) {
      setBannerError(res.error ?? "Could not update follow status.");
      return;
    }

    if (inspectedFeedClub?.id === clubId) {
      if (!res.data.isFollowing) {
        setInspectedFeedClub(null);
      } else {
        setInspectedFeedClub((prev) =>
          prev
            ? { ...prev, isFollowing: res.data.isFollowing, followerCount: res.data.followerCount }
            : null
        );
      }
    }
    if (!res.data.isFollowing) {
      setSelectedClubIds((prev) => prev.filter((id) => id !== clubId));
    }
    setBannerStatus(res.data.isFollowing ? "Followed club." : "Unfollowed club.");
    setReloadKey((k) => k + 1);
    await refreshEvents();
  }

  function handleOpenDetailsOnly(event: EventItem) {
    setSurveyEvent(null);
    setActiveSurvey(null);
    setDetailsEvent(event);
  }

  function handleOpenSurveyOnly(event: EventItem) {
    const available = openSurveysByEvent[event.id];
    if (!available || answeredEventIds[event.id]) return;
    setDetailsEvent(null);
    setSurveyEvent(event);
    setActiveSurvey(available);
    setAnswers({});
  }

  function handleCloseSurveyModal() {
    setSurveyEvent(null);
    setActiveSurvey(null);
    setAnswers({});
  }

  function handleSingleAnswer(questionId: string, value: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  function handleMultiAnswer(questionId: string, option: string, checked: boolean) {
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? (prev[questionId] as string[]) : [];
      if (checked) {
        return { ...prev, [questionId]: Array.from(new Set([...current, option])) };
      }
      return { ...prev, [questionId]: current.filter((item) => item !== option) };
    });
  }

  async function handleSubmitSurvey(
    e: FormEvent<HTMLFormElement>,
    setBannerStatus: (msg: string) => void,
    setBannerError: (msg: string) => void
  ) {
    e.preventDefault();
    if (!surveyEvent || !activeSurvey) return;

    const payloadAnswers = activeSurvey.questions
      .map((q) => {
        const val = answers[q.id];
        if (q.type === "multiple_choice") {
          const arr = Array.isArray(val) ? val : [];
          return arr.length > 0 ? { questionId: q.id, value: arr } : null;
        }
        const str = typeof val === "string" ? val.trim() : "";
        return str ? { questionId: q.id, value: str } : null;
      })
      .filter((item): item is { questionId: string; value: string | string[] } => item !== null);

    setSubmittingSurvey(true);
    setBannerError("");

    const completedEventId = surveyEvent.id;
    const res = await apiFetch<null>(
      `api/events/${encodeURIComponent(completedEventId)}/survey/responses`,
      {
        method: "POST",
        body: { answers: payloadAnswers },
      }
    );

    setSubmittingSurvey(false);

    if (res.ok || res.status === 409) {
      setAnsweredEventIds((prev) => ({ ...prev, [completedEventId]: true }));
      setOpenSurveysByEvent((prev) => {
        const next = { ...prev };
        delete next[completedEventId];
        return next;
      });
      handleCloseSurveyModal();
      setBannerStatus(
        res.ok
          ? "Thank you! Your survey response has been submitted."
          : "You have already submitted a response for this survey."
      );
      return;
    }

    setBannerError(res.error ?? "Could not submit survey response.");
  }

  const activeClubFilters = useMemo(
    () => feedClubsList.filter((c) => selectedClubIds.includes(c.id)),
    [feedClubsList, selectedClubIds]
  );

  return (
    <DashboardShell
      mode="student"
      heading="WHAT'S HAPPENING"
      reloadKey={reloadKey}
      activeClubFilter={activeClubFilters}
      onClearClubFilter={() => setSelectedClubIds([])}
      renderFeedTop={({ events, clubs, refreshEvents, setBannerStatus, setBannerError }) => {
        if (!sameEventIds(events, feedEventsList)) {
          queueMicrotask(() => setFeedEventsList(events));
        }
        if (!sameClubIds(clubs, feedClubsList)) {
          queueMicrotask(() => setFeedClubsList(clubs));
        }

        const followedClubs = clubs.filter((c) => c.isFollowing);
        return (
          <>
            <div style={{ ...styles.panel, padding: "0.75rem 1rem", marginBottom: "1rem" }}>
              <div style={styles.label}>FOLLOWED CLUBS</div>
              {followedClubs.length === 0 ? (
                <p style={{ ...styles.subtitle, marginTop: "0.4rem" }}>
                  No followed clubs yet. Visit Following to discover clubs.
                </p>
              ) : (
                <div style={dashboardLayout.storyStrip}>
                  {followedClubs.map((club) => {
                    const isSelected = selectedClubIds.includes(club.id);
                    return (
                      <button
                        key={club.id}
                        type="button"
                        onClick={() => handleToggleClubFilter(club)}
                        style={{
                          ...dashboardLayout.storyPill,
                          ...(isSelected
                            ? dashboardLayout.uniformBtn
                            : dashboardLayout.uniformBtnLight),
                        }}
                      >
                        {club.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {inspectedFeedClub && (
              <div style={{ ...styles.panel, padding: "1.25rem", marginBottom: "1rem" }}>
                <h2 style={styles.title}>{inspectedFeedClub.name}</h2>
                <p style={styles.subtitle}>Followers: {inspectedFeedClub.followerCount}</p>
                <p style={{ margin: "0.5rem 0 1rem 0", color: "#000000" }}>
                  {inspectedFeedClub.description || "No club description provided."}
                </p>
                <div style={dashboardLayout.row}>
                  <button
                    type="button"
                    onClick={() =>
                      void handleToggleFollowFromFeed(
                        inspectedFeedClub.id,
                        refreshEvents,
                        setBannerStatus,
                        setBannerError
                      )
                    }
                    style={
                      inspectedFeedClub.isFollowing
                        ? dashboardLayout.uniformBtnLight
                        : dashboardLayout.uniformBtn
                    }
                  >
                    {inspectedFeedClub.isFollowing ? "UNFOLLOW" : "FOLLOW"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedFeedClub(null)}
                    style={dashboardLayout.uniformBtnLight}
                  >
                    CLOSE CLUB INFO
                  </button>
                </div>
              </div>
            )}
          </>
        );
      }}
      renderFeedExtra={({ setBannerStatus, setBannerError }) => (
        <>
          {/* Event Details Popup Modal */}
          {detailsEvent && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="event-details-modal-title"
              onClick={() => setDetailsEvent(null)}
              style={modalStyles.backdrop}
            >
              <div onClick={(e) => e.stopPropagation()} style={modalStyles.dialog}>
                <div style={modalStyles.headerRow}>
                  <h2 id="event-details-modal-title" style={styles.title}>
                    {detailsEvent.title}
                  </h2>
                  <button
                    type="button"
                    aria-label="Close event details"
                    onClick={() => setDetailsEvent(null)}
                    style={modalStyles.closeX}
                  >
                    X
                  </button>
                </div>

                <p style={styles.subtitle}>Hosted by: {detailsEvent.clubName}</p>
                <p style={styles.subtitle}>Starts: {formatDateParts(detailsEvent.startsAt).full}</p>
                <p style={styles.subtitle}>Ends: {formatDateParts(detailsEvent.endsAt).full}</p>
                {detailsEvent.location && (
                  <p style={styles.subtitle}>Location: {detailsEvent.location}</p>
                )}
                <p style={{ margin: "0.75rem 0 1rem 0", color: "#000000" }}>
                  {detailsEvent.description || "No description provided."}
                </p>

                {openSurveysByEvent[detailsEvent.id] && !answeredEventIds[detailsEvent.id] && (
                  <div style={dashboardLayout.row}>
                    <button
                      type="button"
                      onClick={() => handleOpenSurveyOnly(detailsEvent)}
                      style={dashboardLayout.uniformBtn}
                    >
                      ANSWER SURVEY →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Survey Answering Popup Modal */}
          {surveyEvent && activeSurvey && !answeredEventIds[surveyEvent.id] && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="survey-modal-title"
              onClick={handleCloseSurveyModal}
              style={modalStyles.backdrop}
            >
              <div onClick={(e) => e.stopPropagation()} style={modalStyles.dialog}>
                <div style={modalStyles.headerRow}>
                  <div>
                    <h2 id="survey-modal-title" style={styles.title}>
                      SURVEY: {activeSurvey.title}
                    </h2>
                    <p style={styles.subtitle}>
                      Event: {surveyEvent.title} ({surveyEvent.clubName})
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close survey"
                    onClick={handleCloseSurveyModal}
                    style={modalStyles.closeX}
                  >
                    X
                  </button>
                </div>

                <hr style={{ border: "1px solid #000000", margin: "1rem 0" }} />

                <form
                  onSubmit={(e) => void handleSubmitSurvey(e, setBannerStatus, setBannerError)}
                  style={styles.form}
                >
                  <div style={dashboardLayout.leftAlignedBlock}>
                    {activeSurvey.questions.map((q) => {
                      const currentVal = answers[q.id];
                      return (
                        <div
                          key={q.id}
                          style={{ ...styles.inputGroup, width: "100%", alignItems: "flex-start" }}
                        >
                          <label style={styles.label}>
                            {q.text} {q.required ? "*" : ""}
                          </label>
                          {q.type === "text" && (
                            <input
                              type="text"
                              required={q.required}
                              value={typeof currentVal === "string" ? currentVal : ""}
                              onChange={(e) => handleSingleAnswer(q.id, e.target.value)}
                              style={{
                                ...styles.input,
                                width: "100%",
                                boxSizing: "border-box",
                              }}
                            />
                          )}
                          {q.type === "single_choice" &&
                            q.options.map((opt) => (
                              <label
                                key={opt}
                                style={{
                                  ...styles.subtitle,
                                  color: "#000000",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.45rem",
                                }}
                              >
                                <input
                                  type="radio"
                                  name={`q-${q.id}`}
                                  value={opt}
                                  checked={currentVal === opt}
                                  onChange={() => handleSingleAnswer(q.id, opt)}
                                />
                                {opt}
                              </label>
                            ))}
                          {q.type === "multiple_choice" &&
                            q.options.map((opt) => {
                              const selectedList = Array.isArray(currentVal) ? currentVal : [];
                              return (
                                <label
                                  key={opt}
                                  style={{
                                    ...styles.subtitle,
                                    color: "#000000",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.45rem",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedList.includes(opt)}
                                    onChange={(e) => handleMultiAnswer(q.id, opt, e.target.checked)}
                                  />
                                  {opt}
                                </label>
                              );
                            })}
                        </div>
                      );
                    })}
                  </div>

                  <div style={dashboardLayout.row}>
                    <button
                      type="submit"
                      disabled={submittingSurvey}
                      style={dashboardLayout.uniformBtn}
                    >
                      {submittingSurvey ? "SUBMITTING..." : "SUBMIT SURVEY"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
      renderEventActions={(event) => {
        const hasOpenUnansweredSurvey =
          Boolean(openSurveysByEvent[event.id]) && !answeredEventIds[event.id];

        return (
          <>
            <button
              type="button"
              onClick={() => handleOpenDetailsOnly(event)}
              style={{ ...dashboardLayout.uniformBtnLight, flex: 1 }}
            >
              VIEW DETAILS
            </button>
            {hasOpenUnansweredSurvey && (
              <button
                type="button"
                onClick={() => handleOpenSurveyOnly(event)}
                style={{ ...dashboardLayout.uniformBtn, flex: 1 }}
              >
                ANSWER SURVEY →
              </button>
            )}
          </>
        );
      }}
    />
  );
}
