import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { clearSession, getSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  formatDateParts,
  toDatetimeLocalValue,
  toDisplayClub,
  toDisplayEvent,
  toDisplaySurvey,
  type ClubItem,
  type DashboardTab,
  type EventItem,
  type FollowerItem,
  type ProfileData,
  type QuestionType,
  type SurveyData,
  type SurveyResultsData,
} from "../utils/dashboardHelpers";

interface DraftQuestion {
  id?: string;
  text: string;
  type: QuestionType;
  optionsText: string;
  required: boolean;
}

export default function ClubDashPage() {
  const navigate = useNavigate();
  const session = getSession();
  const userId = session?.id ?? "";

  const [activeTab, setActiveTab] = useState<DashboardTab>("feed");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Club events
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Create / Edit event form
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [savingEvent, setSavingEvent] = useState(false);

  // Per-event survey editor & responses panel
  const [activeSurveyEvent, setActiveSurveyEvent] = useState<EventItem | null>(null);
  const [surveyMode, setSurveyMode] = useState<"edit" | "results">("edit");
  const [existingSurvey, setExistingSurvey] = useState<SurveyData | null>(null);
  const [surveyTitle, setSurveyTitle] = useState("");
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([
    { text: "", type: "text", optionsText: "", required: true },
  ]);
  const [surveyResults, setSurveyResults] = useState<SurveyResultsData | null>(null);
  const [loadingSurvey, setLoadingSurvey] = useState(false);
  const [savingSurvey, setSavingSurvey] = useState(false);

  // Following tab (club search + inspect)
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [clubSearch, setClubSearch] = useState("");
  const [loadingClubs, setLoadingClubs] = useState(false);
  const [inspectedClub, setInspectedClub] = useState<ClubItem | null>(null);
  const [clubEvents, setClubEvents] = useState<EventItem[]>([]);
  const [loadingClubEvents, setLoadingClubEvents] = useState(false);

  // Profile tab
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [editClubName, setEditClubName] = useState("");
  const [editClubDesc, setEditClubDesc] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [followers, setFollowers] = useState<FollowerItem[]>([]);
  const [loadingFollowers, setLoadingFollowers] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  function clearBanners() {
    setErrorMsg("");
    setStatusMsg("");
  }

  function handleLogout() {
    clearSession();
    navigate("/");
  }

  async function loadManagedEvents() {
    if (!session) {
      navigate("/");
      return;
    }
    setLoadingEvents(true);
    setErrorMsg("");

    const res = await apiFetch<{ events?: unknown[] } | unknown[]>(
      `api/clubs/${encodeURIComponent(userId)}/managed-events?when=upcoming&limit=20&skip=0`
    );
    setLoadingEvents(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load club events.");
      return;
    }

    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.events)
        ? res.data.events
        : [];
    const clubLabel = profile?.user?.name || "Your Club";
    setEvents(list.map((ev) => toDisplayEvent(ev, clubLabel)));
  }

  function openCreateEventForm() {
    clearBanners();
    setActiveSurveyEvent(null);
    setEditingEventId(null);
    setEventTitle("");
    setStartsAtInput("");
    setEndsAtInput("");
    setEventLocation("");
    setEventDescription("");
    setShowEventForm(true);
  }

  function openEditEventForm(event: EventItem) {
    clearBanners();
    setActiveSurveyEvent(null);
    setEditingEventId(event.id);
    setEventTitle(event.title);
    setStartsAtInput(toDatetimeLocalValue(event.startsAt));
    setEndsAtInput(toDatetimeLocalValue(event.endsAt));
    setEventLocation(event.location);
    setEventDescription(event.description);
    setShowEventForm(true);
  }

  async function handleSaveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearBanners();
    setSavingEvent(true);

    const start = new Date(startsAtInput);
    const end = new Date(endsAtInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setErrorMsg("Please provide valid start and end dates/times.");
      setSavingEvent(false);
      return;
    }

    const body = {
      title: eventTitle.trim(),
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      location: eventLocation.trim(),
      description: eventDescription.trim(),
    };

    const route = editingEventId ? `api/events/${encodeURIComponent(editingEventId)}` : "api/events";
    const method = editingEventId ? "PATCH" : "POST";

    const res = await apiFetch<unknown>(route, { method, body });
    setSavingEvent(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not save event.");
      return;
    }

    setShowEventForm(false);
    setEditingEventId(null);
    setStatusMsg(editingEventId ? "Event updated." : "Event created.");
    await loadManagedEvents();
  }

  async function handleDeleteEvent(eventId: string) {
    clearBanners();
    const res = await apiFetch<null>(`api/events/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not delete event.");
      return;
    }
    if (activeSurveyEvent?.id === eventId) setActiveSurveyEvent(null);
    setStatusMsg("Event deleted.");
    await loadManagedEvents();
  }

  async function fetchSurveyResults(eventId: string) {
    const res = await apiFetch<SurveyResultsData>(
      `api/events/${encodeURIComponent(eventId)}/survey/results`
    );
    if (res.ok && res.data) {
      setSurveyResults(res.data);
    } else {
      setSurveyResults(null);
    }
  }

  async function openEventSurveyPanel(event: EventItem, mode: "edit" | "results") {
    clearBanners();
    setShowEventForm(false);
    setActiveSurveyEvent(event);
    setSurveyMode(mode);
    setExistingSurvey(null);
    setSurveyResults(null);
    setLoadingSurvey(true);

    const surveyRes = await apiFetch<unknown>(`api/events/${encodeURIComponent(event.id)}/survey`);
    if (surveyRes.ok && surveyRes.data) {
      const parsed = toDisplaySurvey(surveyRes.data);
      setExistingSurvey(parsed);
      if (parsed) {
        setSurveyTitle(parsed.title);
        setDraftQuestions(
          parsed.questions.length > 0
            ? parsed.questions.map((q) => ({
                id: q.id,
                text: q.text,
                type: q.type,
                optionsText: q.options.join(", "),
                required: q.required,
              }))
            : [{ text: "", type: "text", optionsText: "", required: true }]
        );
        if (mode === "results" || parsed.status === "open" || parsed.status === "closed") {
          await fetchSurveyResults(event.id);
        }
      }
    } else {
      setSurveyTitle("");
      setDraftQuestions([{ text: "", type: "text", optionsText: "", required: true }]);
      if (mode === "results") {
        await fetchSurveyResults(event.id);
      }
    }

    setLoadingSurvey(false);
  }

  async function handleSaveSurvey(targetStatus: "draft" | "open") {
    if (!activeSurveyEvent) return;
    if (!surveyTitle.trim()) {
      setErrorMsg("Survey title is required.");
      return;
    }

    const questions = draftQuestions.map((q) => ({
      ...(q.id ? { id: q.id } : {}),
      text: q.text.trim(),
      type: q.type,
      options:
        q.type === "text"
          ? []
          : q.optionsText
              .split(",")
              .map((opt) => opt.trim())
              .filter(Boolean),
      required: q.required,
    }));

    setSavingSurvey(true);
    clearBanners();

    const isUpdatingDraft = existingSurvey?.status === "draft";
    const res = await apiFetch<unknown>(
      `api/events/${encodeURIComponent(activeSurveyEvent.id)}/survey`,
      {
        method: isUpdatingDraft ? "PATCH" : "POST",
        body: {
          status: targetStatus,
          title: surveyTitle.trim(),
          questions,
        },
      }
    );

    setSavingSurvey(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not save survey.");
      return;
    }

    setExistingSurvey(toDisplaySurvey(res.data));
    setStatusMsg(
      targetStatus === "open"
        ? "Survey published and open for responses."
        : "Survey saved as draft."
    );
    if (targetStatus === "open") {
      await fetchSurveyResults(activeSurveyEvent.id);
    }
  }

  async function handleCloseSurvey() {
    if (!activeSurveyEvent) return;
    setSavingSurvey(true);
    clearBanners();

    const res = await apiFetch<unknown>(
      `api/events/${encodeURIComponent(activeSurveyEvent.id)}/survey`,
      {
        method: "PATCH",
        body: { status: "closed" },
      }
    );

    setSavingSurvey(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not close survey.");
      return;
    }

    setExistingSurvey(toDisplaySurvey(res.data));
    setStatusMsg("Survey closed.");
    await fetchSurveyResults(activeSurveyEvent.id);
  }

  async function loadClubs(query = "") {
    if (!session) {
      navigate("/");
      return;
    }
    setLoadingClubs(true);
    setErrorMsg("");

    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";

    const res = await apiFetch<{ clubs?: unknown[] }>(`api/clubs${qs}`);
    setLoadingClubs(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load clubs.");
      return;
    }
    setClubs((Array.isArray(res.data?.clubs) ? res.data.clubs : []).map(toDisplayClub));
  }

  async function handleOpenClub(club: ClubItem) {
    setInspectedClub(club);
    setLoadingClubEvents(true);
    setErrorMsg("");

    const res = await apiFetch<unknown[]>(`api/clubs/${encodeURIComponent(club.id)}/events`);
    setLoadingClubEvents(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load club events.");
      return;
    }
    setClubEvents((Array.isArray(res.data) ? res.data : []).map((ev) => toDisplayEvent(ev, club.name)));
  }

  async function loadFollowers() {
    if (!userId) return;
    setLoadingFollowers(true);
    const res = await apiFetch<{ followers?: FollowerItem[] }>(
      `api/clubs/${encodeURIComponent(userId)}/followers?limit=50&skip=0`
    );
    setLoadingFollowers(false);
    if (res.ok && Array.isArray(res.data?.followers)) {
      setFollowers(res.data.followers);
    }
  }

  async function loadProfile() {
    if (!session) {
      navigate("/");
      return;
    }
    setLoadingProfile(true);
    setErrorMsg("");

    const res = await apiFetch<ProfileData>("api/users/profile");
    setLoadingProfile(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load club profile.");
      return;
    }

    setProfile(res.data);
    setEditClubName(res.data.user?.name ?? "");
    setEditClubDesc(res.data.user?.description ?? "");
    void loadFollowers();
  }

  async function handleUpdateClubProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearBanners();
    setSavingProfile(true);

    const res = await apiFetch<unknown>("api/users/profile", {
      method: "PATCH",
      body: {
        name: editClubName.trim(),
        description: editClubDesc.trim(),
      },
    });

    setSavingProfile(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not update club profile.");
      return;
    }

    setStatusMsg("Club profile updated.");
    await loadProfile();
  }

  async function handleChangePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearBanners();

    if (newPassword !== confirmPassword) {
      setErrorMsg("New passwords do not match.");
      return;
    }

    setChangingPassword(true);
    const res = await apiFetch<null>("api/users/password", {
      method: "PATCH",
      body: { currentPassword, newPassword },
    });
    setChangingPassword(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not change password.");
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setStatusMsg("Password updated successfully.");
  }

  useEffect(() => {
    if (!session) {
      navigate("/");
      return;
    }
    if (activeTab === "feed") {
      void loadManagedEvents();
    } else if (activeTab === "following") {
      void loadClubs(clubSearch);
    } else if (activeTab === "profile") {
      void loadProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, userId]);

  const filteredEvents = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(term) ||
        ev.location.toLowerCase().includes(term) ||
        ev.clubName.toLowerCase().includes(term)
    );
  }, [events, searchQuery]);

  const canEditSurvey = !existingSurvey || existingSurvey.status === "draft";

  return (
    <div style={styles.pageContainer}>
      <header style={layout.header}>
        <div>
          <h1 style={styles.badge}>CLUB DASHBOARD</h1>
          <p style={styles.subtitle}>
            Signed in as <strong>CLUB</strong>
          </p>
        </div>
        <button type="button" onClick={handleLogout} style={styles.buttonDark}>
          LOG OUT
        </button>
      </header>

      <nav aria-label="Club dashboard tabs" style={layout.navBar}>
        {(["feed", "following", "profile"] as DashboardTab[]).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                clearBanners();
                setActiveTab(tab);
              }}
              style={{
                ...(active ? styles.button : styles.buttonLight),
                flex: 1,
                textTransform: "uppercase",
              }}
            >
              {tab}
            </button>
          );
        })}
      </nav>

      {statusMsg && (
        <div role="status" aria-live="polite" style={{ ...styles.banner, backgroundColor: "#E6F4EA" }}>
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div role="alert" aria-live="polite" style={{ ...styles.banner, backgroundColor: "#FCE8E6" }}>
          {errorMsg}
        </div>
      )}

      {/* ==================== FEED / EVENTS TAB ==================== */}
      {activeTab === "feed" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.darkPanel, marginBottom: "1rem" }}>
            <h2 style={{ ...styles.title, color: "#FFCC00", marginBottom: "0.5rem" }}>
              CLUB MANAGEMENT
            </h2>
            <p style={{ margin: "0 0 1rem 0" }}>
              Create events and manage each event&apos;s survey and responses.
            </p>
            <button type="button" onClick={openCreateEventForm} style={styles.buttonLight}>
              + CREATE NEW EVENT
            </button>
          </div>

          {showEventForm && (
            <form onSubmit={handleSaveEvent} style={{ ...styles.panel, ...layout.formCard }}>
              <h2 style={styles.title}>{editingEventId ? "EDIT EVENT" : "CREATE NEW EVENT"}</h2>

              <label style={styles.label}>
                TITLE
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  required
                  style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                />
              </label>

              <label style={styles.label}>
                STARTS AT
                <input
                  type="datetime-local"
                  value={startsAtInput}
                  onChange={(e) => setStartsAtInput(e.target.value)}
                  required
                  style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                />
              </label>

              <label style={styles.label}>
                ENDS AT
                <input
                  type="datetime-local"
                  value={endsAtInput}
                  onChange={(e) => setEndsAtInput(e.target.value)}
                  required
                  style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                />
              </label>

              <label style={styles.label}>
                LOCATION
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                />
              </label>

              <label style={styles.label}>
                DESCRIPTION
                <textarea
                  rows={3}
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                />
              </label>

              <div style={layout.row}>
                <button type="submit" disabled={savingEvent} style={styles.button}>
                  {savingEvent ? "SAVING..." : editingEventId ? "SAVE CHANGES" : "PUBLISH EVENT"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEventForm(false);
                    setEditingEventId(null);
                  }}
                  style={styles.buttonLight}
                >
                  CANCEL
                </button>
              </div>
            </form>
          )}

          {activeSurveyEvent && (
            <div style={{ ...styles.panel, ...layout.formCard }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                <h2 style={styles.title}>
                  SURVEY: {activeSurveyEvent.title}
                </h2>
                <div style={layout.row}>
                  <button
                    type="button"
                    onClick={() => void openEventSurveyPanel(activeSurveyEvent, "edit")}
                    style={surveyMode === "edit" ? styles.button : styles.buttonLight}
                  >
                    {existingSurvey?.status === "draft" ? "EDIT DRAFT" : "SURVEY SETUP"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void openEventSurveyPanel(activeSurveyEvent, "results")}
                    style={surveyMode === "results" ? styles.button : styles.buttonLight}
                  >
                    VIEW RESPONSES
                  </button>
                </div>
              </div>

              {loadingSurvey ? (
                <p style={styles.subtitle}>Loading survey...</p>
              ) : (
                <>
                  <p style={styles.subtitle}>
                    Status:{" "}
                    <strong>{existingSurvey ? existingSurvey.status.toUpperCase() : "NO SURVEY YET"}</strong>
                  </p>

                  {surveyMode === "edit" && canEditSurvey && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      <label style={styles.label}>
                        SURVEY TITLE
                        <input
                          type="text"
                          value={surveyTitle}
                          onChange={(e) => setSurveyTitle(e.target.value)}
                          style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                        />
                      </label>

                      {draftQuestions.map((q, idx) => (
                        <div
                          key={q.id ?? idx}
                          style={{
                            border: "2px solid #000000",
                            padding: "0.75rem",
                            backgroundColor: "#FAFAFA",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.5rem",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={styles.label}>QUESTION {idx + 1}</span>
                            {draftQuestions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftQuestions((prev) => prev.filter((_, i) => i !== idx))
                                }
                                style={{ ...styles.buttonLight, padding: "0.35rem 0.65rem", fontSize: "0.75rem" }}
                              >
                                REMOVE
                              </button>
                            )}
                          </div>

                          <input
                            type="text"
                            placeholder="Question text..."
                            value={q.text}
                            onChange={(e) =>
                              setDraftQuestions((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                              )
                            }
                            style={styles.input}
                          />

                          <select
                            value={q.type}
                            onChange={(e) =>
                              setDraftQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, type: e.target.value as QuestionType } : item
                                )
                              )
                            }
                            style={styles.input}
                          >
                            <option value="text">Text</option>
                            <option value="single_choice">Single Choice</option>
                            <option value="multiple_choice">Multiple Choice</option>
                          </select>

                          {q.type !== "text" && (
                            <input
                              type="text"
                              placeholder="Options separated by commas"
                              value={q.optionsText}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, optionsText: e.target.value } : item
                                  )
                                )
                              }
                              style={styles.input}
                            />
                          )}

                          <label style={{ ...styles.subtitle, color: "#000000" }}>
                            <input
                              type="checkbox"
                              checked={q.required}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, required: e.target.checked } : item
                                  )
                                )
                              }
                            />{" "}
                            Required
                          </label>
                        </div>
                      ))}

                      <div style={layout.row}>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftQuestions((prev) => [
                              ...prev,
                              { text: "", type: "text", optionsText: "", required: false },
                            ])
                          }
                          style={styles.buttonLight}
                        >
                          + ADD QUESTION
                        </button>
                        <button
                          type="button"
                          disabled={savingSurvey}
                          onClick={() => void handleSaveSurvey("draft")}
                          style={styles.buttonLight}
                        >
                          {savingSurvey ? "SAVING..." : "SAVE DRAFT"}
                        </button>
                        <button
                          type="button"
                          disabled={savingSurvey}
                          onClick={() => void handleSaveSurvey("open")}
                          style={styles.button}
                        >
                          {savingSurvey ? "PUBLISHING..." : "PUBLISH SURVEY"}
                        </button>
                      </div>
                    </div>
                  )}

                  {surveyMode === "edit" && existingSurvey?.status === "open" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      <p style={styles.subtitle}>
                        This survey is currently open to students. You can close it when done collecting responses.
                      </p>
                      <div style={layout.row}>
                        <button
                          type="button"
                          disabled={savingSurvey}
                          onClick={() => void handleCloseSurvey()}
                          style={styles.buttonDark}
                        >
                          {savingSurvey ? "CLOSING..." : "CLOSE SURVEY"}
                        </button>
                      </div>
                    </div>
                  )}

                  {surveyMode === "results" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      {existingSurvey?.status === "open" && (
                        <div>
                          <button
                            type="button"
                            disabled={savingSurvey}
                            onClick={() => void handleCloseSurvey()}
                            style={styles.buttonDark}
                          >
                            {savingSurvey ? "CLOSING..." : "CLOSE SURVEY"}
                          </button>
                        </div>
                      )}

                      {!surveyResults ? (
                        <p style={styles.subtitle}>No published results available for this event yet.</p>
                      ) : (
                        <div
                          style={{
                            border: "2px solid #000000",
                            padding: "1rem",
                            backgroundColor: "#FAFAFA",
                          }}
                        >
                          <h3 style={styles.title}>
                            {surveyResults.title} ({surveyResults.responseCount} responses)
                          </h3>
                          {surveyResults.questions.map((rq) => (
                            <div key={rq.questionId} style={{ marginTop: "0.75rem" }}>
                              <strong>{rq.text}</strong> ({rq.answeredCount} answered)
                              {rq.type === "text" ? (
                                <ul style={{ margin: "0.25rem 0 0 1.25rem" }}>
                                  {(rq.answers ?? []).length === 0 ? (
                                    <li style={styles.subtitle}>No text answers yet.</li>
                                  ) : (
                                    (rq.answers ?? []).map((ans, i) => <li key={i}>{ans}</li>)
                                  )}
                                </ul>
                              ) : (
                                <ul style={{ margin: "0.25rem 0 0 1.25rem" }}>
                                  {(rq.options ?? []).map((opt) => (
                                    <li key={opt.label}>
                                      {opt.label}: <strong>{opt.count}</strong>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <div style={layout.row}>
                <button
                  type="button"
                  onClick={() => setActiveSurveyEvent(null)}
                  style={styles.buttonLight}
                >
                  CLOSE SURVEY PANEL
                </button>
              </div>
            </div>
          )}

          <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
            <input
              type="search"
              aria-label="Search club events"
              placeholder="Search your events or locations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
            />
          </div>

          <div style={layout.grid}>
            {loadingEvents ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>Loading events...</div>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>No upcoming club events yet.</div>
              </div>
            ) : (
              filteredEvents.map((event) => {
                const dateParts = formatDateParts(event.startsAt);
                return (
                  <article key={event.id} style={styles.panel}>
                    <div style={styles.cardHeaderYellow}>MANAGED EVENT</div>
                    <div style={layout.cardBody}>
                      <div style={layout.dateBlock}>
                        <span style={{ fontSize: "2rem", fontWeight: 900, lineHeight: 1 }}>
                          {dateParts.day}
                        </span>
                        <span style={{ fontSize: "0.85rem", fontWeight: "bold" }}>
                          {dateParts.month}
                        </span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <h3 style={styles.title}>{event.title}</h3>
                        <p style={styles.subtitle}>When: {dateParts.full}</p>
                        {event.location && (
                          <p style={styles.subtitle}>Location: {event.location}</p>
                        )}
                      </div>
                    </div>

                    <div style={{ padding: "0 1rem 1rem 1rem", ...layout.row }}>
                      <button
                        type="button"
                        onClick={() => void openEventSurveyPanel(event, "edit")}
                        style={styles.button}
                      >
                        ADD / EDIT SURVEY
                      </button>
                      <button
                        type="button"
                        onClick={() => void openEventSurveyPanel(event, "results")}
                        style={styles.buttonLight}
                      >
                        VIEW RESPONSES
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditEventForm(event)}
                        style={styles.buttonDark}
                      >
                        EDIT EVENT
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteEvent(event.id)}
                        style={styles.buttonLight}
                      >
                        DELETE
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ==================== FOLLOWING TAB ==================== */}
      {activeTab === "following" && (
        <section style={styles.sectionWidth}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadClubs(clubSearch);
            }}
            style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}
          >
            <div style={layout.filterRow}>
              <input
                type="search"
                placeholder="Search clubs..."
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                style={{ ...styles.input, flex: 1 }}
              />
              <button type="submit" style={styles.button}>
                SEARCH
              </button>
            </div>
          </form>

          {inspectedClub && (
            <div style={{ ...styles.panel, padding: "1.5rem", marginBottom: "1.5rem" }}>
              <h2 style={styles.title}>{inspectedClub.name}</h2>
              <p style={styles.subtitle}>Followers: {inspectedClub.followerCount}</p>
              <p style={{ margin: "0.5rem 0 1rem 0", color: "#000000" }}>
                {inspectedClub.description || "No description provided."}
              </p>
              {loadingClubEvents ? (
                <p style={styles.subtitle}>Loading club events...</p>
              ) : clubEvents.length === 0 ? (
                <p style={styles.subtitle}>No events listed for this club.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {clubEvents.map((ev) => (
                    <div
                      key={ev.id}
                      style={{ border: "2px solid #000000", padding: "0.75rem", backgroundColor: "#FAFAFA" }}
                    >
                      <strong>{ev.title}</strong> — {formatDateParts(ev.startsAt).full}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ marginTop: "1rem" }}>
                <button type="button" onClick={() => setInspectedClub(null)} style={styles.buttonLight}>
                  CLOSE CLUB
                </button>
              </div>
            </div>
          )}

          <div style={layout.grid}>
            {loadingClubs ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>Loading clubs...</div>
              </div>
            ) : clubs.length === 0 ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>No clubs found.</div>
              </div>
            ) : (
              clubs.map((club) => (
                <div key={club.id} style={styles.panel}>
                  <div style={styles.cardHeaderYellow}>CAMPUS CLUB</div>
                  <div style={{ padding: "1rem" }}>
                    <h3 style={styles.title}>{club.name}</h3>
                    <p style={styles.subtitle}>Followers: {club.followerCount}</p>
                    <p style={{ margin: "0.5rem 0 1rem 0", color: "#000000" }}>
                      {club.description || "No description provided."}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleOpenClub(club)}
                      style={styles.buttonLight}
                    >
                      VIEW EVENTS
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* ==================== PROFILE TAB ==================== */}
      {activeTab === "profile" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "1.5rem" }}>
            <h2 style={styles.title}>CLUB PROFILE</h2>
            {loadingProfile ? (
              <p style={styles.subtitle}>Loading profile...</p>
            ) : (
              <>
                <p style={styles.subtitle}>Email: {profile?.user?.email ?? "N/A"}</p>
                <p style={styles.subtitle}>
                  Followers: {profile?.followerCount ?? followers.length} | Events:{" "}
                  {profile?.eventCount ?? events.length}
                </p>

                <form onSubmit={handleUpdateClubProfile} style={{ ...styles.form, marginTop: "1rem" }}>
                  <label style={styles.label}>
                    CLUB NAME
                    <input
                      type="text"
                      value={editClubName}
                      onChange={(e) => setEditClubName(e.target.value)}
                      required
                      style={styles.input}
                    />
                  </label>
                  <label style={styles.label}>
                    CLUB DESCRIPTION
                    <textarea
                      rows={3}
                      value={editClubDesc}
                      onChange={(e) => setEditClubDesc(e.target.value)}
                      style={styles.input}
                    />
                  </label>
                  <button type="submit" disabled={savingProfile} style={styles.button}>
                    {savingProfile ? "SAVING..." : "SAVE CLUB PROFILE"}
                  </button>
                </form>

                <div style={{ marginTop: "1.5rem" }}>
                  <h3 style={styles.title}>FOLLOWERS ({followers.length})</h3>
                  {loadingFollowers ? (
                    <p style={styles.subtitle}>Loading followers...</p>
                  ) : followers.length === 0 ? (
                    <p style={styles.subtitle}>No followers yet.</p>
                  ) : (
                    <ul style={{ paddingLeft: "1.25rem", margin: "0.5rem 0 0 0" }}>
                      {followers.map((f) => (
                        <li key={f.id} style={styles.subtitle}>
                          {f.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}

            <hr style={{ border: "1px solid #000000", margin: "1.25rem 0" }} />

            <form onSubmit={handleChangePassword} style={styles.form}>
              <h3 style={styles.title}>CHANGE PASSWORD</h3>
              <label style={styles.label}>
                CURRENT PASSWORD
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  style={styles.input}
                />
              </label>
              <label style={styles.label}>
                NEW PASSWORD (MIN 8 CHARACTERS)
                <input
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  style={styles.input}
                />
              </label>
              <label style={styles.label}>
                CONFIRM NEW PASSWORD
                <input
                  type="password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  style={styles.input}
                />
              </label>
              <button type="submit" disabled={changingPassword} style={styles.button}>
                {changingPassword ? "UPDATING..." : "UPDATE PASSWORD"}
              </button>
            </form>

            <div style={{ marginTop: "1.5rem" }}>
              <button type="button" onClick={handleLogout} style={styles.buttonDark}>
                LOG OUT
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

const layout: Record<string, CSSProperties> = {
  header: {
    ...styles.sectionWidth,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "1rem",
    marginBottom: "1rem",
  },
  navBar: {
    ...styles.sectionWidth,
    display: "flex",
    gap: "0.5rem",
    marginBottom: "1.25rem",
  },
  filterRow: {
    display: "flex",
    gap: "0.75rem",
    flexWrap: "wrap",
    alignItems: "center",
  },
  formCard: {
    padding: "1.5rem",
    marginBottom: "1.5rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.9rem",
  },
  grid: {
    width: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "1.25rem",
  },
  cardBody: {
    padding: "1rem",
    display: "flex",
    gap: "1rem",
    alignItems: "center",
  },
  dateBlock: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    borderRight: "3px solid #000000",
    paddingRight: "1rem",
    minWidth: "50px",
  },
  row: {
    display: "flex",
    gap: "0.5rem",
    flexWrap: "wrap",
  },
};
