import { useMemo, useState, type FormEvent } from "react";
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

export default function UserDashPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [activeClubFilter, setActiveClubFilter] = useState<ClubItem | null>(null);
  const [inspectedFeedClub, setInspectedFeedClub] = useState<ClubItem | null>(null);

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [survey, setSurvey] = useState<SurveyData | null>(null);
  const [loadingSurvey, setLoadingSurvey] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [surveyThankYou, setSurveyThankYou] = useState("");
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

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
    if (!res.data.isFollowing && activeClubFilter?.id === clubId) {
      setActiveClubFilter(null);
    }
    setBannerStatus(res.data.isFollowing ? "Followed club." : "Unfollowed club.");
    setReloadKey((k) => k + 1);
    await refreshEvents();
  }

  async function handleOpenEventDetails(event: EventItem) {
    setSelectedEvent(event);
    setSurvey(null);
    setAnswers({});
    setSurveyThankYou("");
    setLoadingSurvey(true);

    const res = await apiFetch<unknown>(`api/events/${encodeURIComponent(event.id)}/survey`);
    setLoadingSurvey(false);
    if (res.ok && res.data) {
      setSurvey(toDisplaySurvey(res.data));
    }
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
    setBannerError: (msg: string) => void
  ) {
    e.preventDefault();
    if (!selectedEvent || !survey) return;

    const payloadAnswers = survey.questions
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

    const res = await apiFetch<null>(`api/events/${encodeURIComponent(selectedEvent.id)}/survey/responses`, {
      method: "POST",
      body: { answers: payloadAnswers },
    });

    setSubmittingSurvey(false);
    if (!res.ok) {
      setBannerError(res.error ?? "Could not submit survey response.");
      return;
    }

    setSurveyThankYou("Thank you! Your response has been submitted.");
    setAnswers({});
  }

  const memoFilter = useMemo(() => activeClubFilter, [activeClubFilter]);

  return (
    <DashboardShell
      mode="student"
      heading="WHAT'S HAPPENING"
      reloadKey={reloadKey}
      activeClubFilter={memoFilter}
      onClearClubFilter={() => setActiveClubFilter(null)}
      renderFeedTop={({ clubs, refreshEvents, setBannerStatus, setBannerError }) => {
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
                    const isSelected = activeClubFilter?.id === club.id;
                    return (
                      <button
                        key={club.id}
                        type="button"
                        onClick={() => {
                          setInspectedFeedClub(club);
                          setActiveClubFilter(club);
                        }}
                        style={{
                          ...dashboardLayout.storyPill,
                          ...(isSelected ? dashboardLayout.uniformBtn : dashboardLayout.uniformBtnLight),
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
      renderFeedExtra={({ setBannerError }) =>
        selectedEvent ? (
          <div style={{ ...styles.panel, padding: "1.5rem", marginBottom: "1.5rem" }}>
            <h2 style={styles.title}>{selectedEvent.title}</h2>
            <p style={styles.subtitle}>Hosted by: {selectedEvent.clubName}</p>
            <p style={styles.subtitle}>Starts: {formatDateParts(selectedEvent.startsAt).full}</p>
            <p style={styles.subtitle}>Ends: {formatDateParts(selectedEvent.endsAt).full}</p>
            {selectedEvent.location && (
              <p style={styles.subtitle}>Location: {selectedEvent.location}</p>
            )}
            <p style={{ margin: "0.75rem 0 1rem 0", color: "#000000" }}>
              {selectedEvent.description || "No description provided."}
            </p>

            <hr style={{ border: "1px solid #000000", margin: "1rem 0" }} />

            {loadingSurvey ? (
              <p style={styles.subtitle}>Loading survey...</p>
            ) : surveyThankYou ? (
              <div style={{ ...styles.banner, backgroundColor: "#E6F4EA", marginBottom: "1rem" }}>
                {surveyThankYou}
              </div>
            ) : survey && survey.status === "open" ? (
              <form
                onSubmit={(e) => void handleSubmitSurvey(e, setBannerError)}
                style={styles.form}
              >
                <h3 style={styles.title}>SURVEY: {survey.title}</h3>
                <div style={dashboardLayout.rightAlignedBlock}>
                  {survey.questions.map((q) => {
                    const currentVal = answers[q.id];
                    return (
                      <div
                        key={q.id}
                        style={{ ...styles.inputGroup, width: "100%", alignItems: "flex-end" }}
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
                              textAlign: "right",
                            }}
                          />
                        )}
                        {q.type === "single_choice" &&
                          q.options.map((opt) => (
                            <label key={opt} style={{ ...styles.subtitle, color: "#000000" }}>
                              {`${opt} `}
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                value={opt}
                                checked={currentVal === opt}
                                onChange={() => handleSingleAnswer(q.id, opt)}
                              />
                            </label>
                          ))}
                        {q.type === "multiple_choice" &&
                          q.options.map((opt) => {
                            const selectedList = Array.isArray(currentVal) ? currentVal : [];
                            return (
                              <label key={opt} style={{ ...styles.subtitle, color: "#000000" }}>
                                {`${opt} `}
                                <input
                                  type="checkbox"
                                  checked={selectedList.includes(opt)}
                                  onChange={(e) => handleMultiAnswer(q.id, opt, e.target.checked)}
                                />
                              </label>
                            );
                          })}
                      </div>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  disabled={submittingSurvey}
                  style={dashboardLayout.uniformBtn}
                >
                  {submittingSurvey ? "SUBMITTING..." : "SUBMIT SURVEY"}
                </button>
              </form>
            ) : (
              <p style={styles.subtitle}>No open survey for this event.</p>
            )}

            <div style={{ marginTop: "1rem" }}>
              <button
                type="button"
                onClick={() => {
                  setSelectedEvent(null);
                  setSurvey(null);
                  setSurveyThankYou("");
                }}
                style={dashboardLayout.uniformBtnLight}
              >
                CLOSE DETAILS
              </button>
            </div>
          </div>
        ) : null
      }
      renderEventActions={(event) => (
        <button
          type="button"
          onClick={() => void handleOpenEventDetails(event)}
          style={{ ...dashboardLayout.uniformBtn, flex: 1 }}
        >
          VIEW DETAILS &amp; SURVEY →
        </button>
      )}
    />
  );
}
