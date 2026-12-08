import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { clearSession, getSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  formatDateParts,
  toDatetimeLocalValue,
  toDisplayEvent,
  toDisplaySurvey,
  type EventItem,
  type FollowerItem,
  type ProfileData,
  type QuestionType,
  type SurveyData,
  type SurveyResultsData,
} from "../utils/dashboardHelpers";

type ClubTab = "events" | "profile";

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
  const clubId = session?.id ?? "";

  const [activeTab, setActiveTab] = useState<ClubTab>("events");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Managed events state
  const [whenFilter, setWhenFilter] = useState<"upcoming" | "past">("upcoming");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [surveyStatusByEvent, setSurveyStatusByEvent] = useState<
    Record<string, "draft" | "open" | "closed">
  >({});

  // Create / Edit event modal card state
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [savingEvent, setSavingEvent] = useState(false);

  // Survey builder / draft editor / results & close panel state
  const [showSurveyPanel, setShowSurveyPanel] = useState(false);
  const [surveyEventId, setSurveyEventId] = useState("");
  const [existingSurvey, setExistingSurvey] = useState<SurveyData | null>(null);
  const [surveyTitle, setSurveyTitle] = useState("");
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([
    { text: "", type: "text", optionsText: "", required: true },
  ]);
  const [loadingSurveyPanel, setLoadingSurveyPanel] = useState(false);
  const [savingSurvey, setSavingSurvey] = useState(false);
  const [surveyResults, setSurveyResults] = useState<SurveyResultsData | null>(null);

  // Club profile, followers & password state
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

  async function refreshSurveyStatuses(eventList: EventItem[]) {
    const entries = await Promise.all(
      eventList.map(async (ev) => {
        const res = await apiFetch<unknown>(`api/events/${encodeURIComponent(ev.id)}/survey`);
        if (!res.ok || !res.data) return null;
        const parsed = toDisplaySurvey(res.data);
        return parsed ? ([ev.id, parsed.status] as const) : null;
      })
    );

    const map: Record<string, "draft" | "open" | "closed"> = {};
    for (const item of entries) {
      if (item) map[item[0]] = item[1];
    }
    setSurveyStatusByEvent(map);
  }

  async function loadManagedEvents(when: "upcoming" | "past" = whenFilter) {
    if (!session) {
      navigate("/");
      return;
    }
    setLoadingEvents(true);
    setErrorMsg("");

    const res = await apiFetch<{ events?: unknown[] } | unknown[]>(
      `api/clubs/${encodeURIComponent(clubId)}/managed-events?when=${when}&limit=50&skip=0`
    );
    setLoadingEvents(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load managed events.");
      return;
    }

    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.events)
        ? res.data.events
        : [];
    const clubLabel = profile?.user?.name || "Your Club";
    const parsedEvents = list.map((ev) => toDisplayEvent(ev, clubLabel));
    setEvents(parsedEvents);
    void refreshSurveyStatuses(parsedEvents);
  }

  function openCreateEventForm() {
    clearBanners();
    setShowSurveyPanel(false);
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
    setShowSurveyPanel(false);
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
      setErrorMsg("Please provide valid start and end timestamps.");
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
    setStatusMsg(editingEventId ? "Event updated." : "Event published.");
    await loadManagedEvents(whenFilter);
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
    if (surveyEventId === eventId) {
      setShowSurveyPanel(false);
      setSurveyEventId("");
    }
    setStatusMsg("Event deleted.");
    await loadManagedEvents(whenFilter);
  }

  async function loadSurveyResults(targetEventId: string) {
    const res = await apiFetch<SurveyResultsData>(
      `api/events/${encodeURIComponent(targetEventId)}/survey/results`
    );
    if (res.ok && res.data) {
      setSurveyResults(res.data);
    }
  }

  async function loadSurveyForEvent(targetEventId: string) {
    if (!targetEventId) return;
    setLoadingSurveyPanel(true);
    setSurveyResults(null);
    setExistingSurvey(null);

    const res = await apiFetch<unknown>(`api/events/${encodeURIComponent(targetEventId)}/survey`);
    setLoadingSurveyPanel(false);

    if (res.ok && res.data) {
      const parsed = toDisplaySurvey(res.data);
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
        if (parsed.status === "open" || parsed.status === "closed") {
          void loadSurveyResults(targetEventId);
        }
      }
      return;
    }

    setSurveyTitle("");
    setDraftQuestions([{ text: "", type: "text", optionsText: "", required: true }]);
  }

  function openSurveyWorkspace(targetEventId?: string) {
    clearBanners();
    setShowEventForm(false);
    const chosenId = targetEventId || events[0]?.id || "";
    setSurveyEventId(chosenId);
    setShowSurveyPanel(true);
    if (chosenId) {
      void loadSurveyForEvent(chosenId);
    } else {
      setExistingSurvey(null);
      setSurveyTitle("");
      setDraftQuestions([{ text: "", type: "text", optionsText: "", required: true }]);
    }
  }

  async function handleSaveSurvey(targetStatus: "draft" | "open") {
    if (!surveyEventId) {
      setErrorMsg("Select an event before saving a survey.");
      return;
    }
    if (!surveyTitle.trim()) {
      setErrorMsg("Survey title is required.");
      return;
    }

    const questionsPayload = draftQuestions.map((q) => ({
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
    const res = await apiFetch<unknown>(`api/events/${encodeURIComponent(surveyEventId)}/survey`, {
      method: isUpdatingDraft ? "PATCH" : "POST",
      body: {
        status: targetStatus,
        title: surveyTitle.trim(),
        questions: questionsPayload,
      },
    });

    setSavingSurvey(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not save survey.");
      return;
    }

    const parsed = toDisplaySurvey(res.data);
    setExistingSurvey(parsed);
    if (parsed) {
      setSurveyStatusByEvent((prev) => ({ ...prev, [surveyEventId]: parsed.status }));
    }
    setStatusMsg(targetStatus === "draft" ? "Survey saved as draft." : "Survey published and open!");
    if (targetStatus === "open") {
      void loadSurveyResults(surveyEventId);
    }
  }

  async function handleCloseSurvey() {
    if (!surveyEventId) return;
    setSavingSurvey(true);
    clearBanners();

    const res = await apiFetch<unknown>(`api/events/${encodeURIComponent(surveyEventId)}/survey`, {
      method: "PATCH",
      body: { status: "closed" },
    });

    setSavingSurvey(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not close survey.");
      return;
    }

    const parsed = toDisplaySurvey(res.data);
    setExistingSurvey(parsed);
    setSurveyStatusByEvent((prev) => ({ ...prev, [surveyEventId]: "closed" }));
    setStatusMsg("Survey closed. Responses are now locked.");
    void loadSurveyResults(surveyEventId);
  }

  async function loadFollowers() {
    if (!clubId) return;
    setLoadingFollowers(true);
    const res = await apiFetch<{ followers?: FollowerItem[] }>(
      `api/clubs/${encodeURIComponent(clubId)}/followers?limit=100&skip=0`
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
    if (activeTab === "events") {
      void loadManagedEvents(whenFilter);
      if (!profile) void loadProfile();
    } else if (activeTab === "profile") {
      void loadProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, whenFilter, clubId]);

  const filteredEvents = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(term) ||
        ev.location.toLowerCase().includes(term) ||
        ev.description.toLowerCase().includes(term)
    );
  }, [events, searchQuery]);

  const canEditSurvey = !existingSurvey || existingSurvey.status === "draft";

  return (
    <div style={styles.pageContainer}>
      <header style={layout.header}>
        <div>
          <h1 style={styles.badge}>CLUB ORGANIZER</h1>
          <p style={styles.subtitle}>
            {profile?.user?.name ? <strong>{profile.user.name}</strong> : "Club Management Portal"}
          </p>
        </div>
        <button type="button" onClick={handleLogout} style={styles.buttonDark}>
          LOG OUT
        </button>
      </header>

      {/* Club-only 2-tab navigation (no Following tab) */}
      <nav aria-label="Club organizer tabs" style={layout.navBar}>
        <button
          type="button"
          onClick={() => {
            clearBanners();
            setActiveTab("events");
          }}
          style={{
            ...(activeTab === "events" ? styles.button : styles.buttonLight),
            flex: 1,
          }}
        >
          EVENTS &amp; SURVEYS
        </button>
        <button
          type="button"
          onClick={() => {
            clearBanners();
            setActiveTab("profile");
          }}
          style={{
            ...(activeTab === "profile" ? styles.button : styles.buttonLight),
            flex: 1,
          }}
        >
          CLUB PROFILE
        </button>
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

      {/* ==================== EVENTS & SURVEYS TAB ==================== */}
      {activeTab === "events" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.darkPanel, marginBottom: "1rem" }}>
            <div style={layout.statsRow}>
              <div>
                <h2 style={{ ...styles.title, color: "#FFCC00" }}>CLUB COMMAND CENTER</h2>
                <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.9rem" }}>
                  Publish events, build draft surveys, and inspect live responses.
                </p>
              </div>
              <div style={layout.statPillBox}>
                <span>EVENTS: {profile?.eventCount ?? events.length}</span>
                <span>FOLLOWERS: {profile?.followerCount ?? followers.length}</span>
              </div>
            </div>

            <div style={{ ...layout.row, marginTop: "1rem" }}>
              <button type="button" onClick={openCreateEventForm} style={styles.buttonLight}>
                + CREATE NEW EVENT
              </button>
              <button type="button" onClick={() => openSurveyWorkspace()} style={styles.button}>
                + CREATE / MANAGE SURVEY
              </button>
            </div>
          </div>

          {/* Create / Edit Event Form (Titles left-aligned, inputs right-aligned) */}
          {showEventForm && (
            <form onSubmit={handleSaveEvent} style={{ ...styles.panel, ...layout.formCard }}>
              <h2 style={styles.title}>{editingEventId ? "EDIT EVENT" : "CREATE NEW EVENT"}</h2>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="ev-title" style={styles.label}>
                  EVENT TITLE
                </label>
                <input
                  id="ev-title"
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="ev-start" style={styles.label}>
                  STARTS AT
                </label>
                <input
                  id="ev-start"
                  type="datetime-local"
                  value={startsAtInput}
                  onChange={(e) => setStartsAtInput(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="ev-end" style={styles.label}>
                  ENDS AT
                </label>
                <input
                  id="ev-end"
                  type="datetime-local"
                  value={endsAtInput}
                  onChange={(e) => setEndsAtInput(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="ev-loc" style={styles.label}>
                  LOCATION
                </label>
                <input
                  id="ev-loc"
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  style={layout.rightInput}
                />
              </div>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="ev-desc" style={styles.label}>
                  DESCRIPTION
                </label>
                <textarea
                  id="ev-desc"
                  rows={3}
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  style={layout.rightInput}
                />
              </div>

              <div style={{ ...layout.row, justifyContent: "flex-end" }}>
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
                <button type="submit" disabled={savingEvent} style={styles.button}>
                  {savingEvent ? "SAVING..." : editingEventId ? "SAVE CHANGES" : "PUBLISH EVENT"}
                </button>
              </div>
            </form>
          )}

          {/* Survey Builder / Draft Editor / Open Results & Close Panel */}
          {showSurveyPanel && (
            <div style={{ ...styles.panel, ...layout.formCard }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={styles.title}>
                  {existingSurvey?.status === "draft"
                    ? "EDIT DRAFT SURVEY"
                    : existingSurvey?.status === "open"
                      ? "OPEN SURVEY — RESULTS & CONTROLS"
                      : existingSurvey?.status === "closed"
                        ? "CLOSED SURVEY — FINAL RESULTS"
                        : "CREATE NEW SURVEY"}
                </h2>
                {existingSurvey && (
                  <span style={layout.statusChip}>{existingSurvey.status.toUpperCase()}</span>
                )}
              </div>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="survey-event-select" style={styles.label}>
                  TARGET EVENT
                </label>
                <select
                  id="survey-event-select"
                  value={surveyEventId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSurveyEventId(nextId);
                    void loadSurveyForEvent(nextId);
                  }}
                  style={layout.rightInput}
                >
                  <option value="">Choose an event...</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>

              {loadingSurveyPanel ? (
                <p style={styles.subtitle}>Loading survey details...</p>
              ) : (
                <>
                  {canEditSurvey && (
                    <>
                      <div style={layout.alignedFieldRow}>
                        <label htmlFor="survey-title-input" style={styles.label}>
                          SURVEY TITLE
                        </label>
                        <input
                          id="survey-title-input"
                          type="text"
                          placeholder="Post-Event Feedback"
                          value={surveyTitle}
                          onChange={(e) => setSurveyTitle(e.target.value)}
                          style={layout.rightInput}
                        />
                      </div>

                      {draftQuestions.map((q, idx) => (
                        <div
                          key={q.id ?? idx}
                          style={{
                            border: "2px solid #000000",
                            padding: "0.9rem",
                            backgroundColor: "#FAFAFA",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.65rem",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h3 style={{ ...styles.title, fontSize: "0.95rem" }}>
                              QUESTION {idx + 1}
                            </h3>
                            {draftQuestions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftQuestions((prev) => prev.filter((_, i) => i !== idx))
                                }
                                style={{ ...styles.buttonLight, padding: "0.3rem 0.65rem", fontSize: "0.75rem" }}
                              >
                                REMOVE
                              </button>
                            )}
                          </div>

                          <div style={layout.alignedFieldRow}>
                            <span style={styles.label}>PROMPT</span>
                            <input
                              type="text"
                              placeholder="Enter question..."
                              value={q.text}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, text: e.target.value } : item
                                  )
                                )
                              }
                              style={layout.rightInput}
                            />
                          </div>

                          <div style={layout.alignedFieldRow}>
                            <span style={styles.label}>ANSWER TYPE</span>
                            <select
                              value={q.type}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, type: e.target.value as QuestionType } : item
                                  )
                                )
                              }
                              style={layout.rightInput}
                            >
                              <option value="text">Text Response</option>
                              <option value="single_choice">Single Choice</option>
                              <option value="multiple_choice">Multiple Choice</option>
                            </select>
                          </div>

                          {q.type !== "text" && (
                            <div style={layout.alignedFieldRow}>
                              <span style={styles.label}>CHOICES (COMMA-SEPARATED)</span>
                              <input
                                type="text"
                                placeholder="Option A, Option B, Option C"
                                value={q.optionsText}
                                onChange={(e) =>
                                  setDraftQuestions((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, optionsText: e.target.value } : item
                                    )
                                  )
                                }
                                style={layout.rightInput}
                              />
                            </div>
                          )}

                          <div style={layout.alignedFieldRow}>
                            <span style={styles.label}>REQUIRED</span>
                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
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
                              />
                            </div>
                          </div>
                        </div>
                      ))}

                      <div style={{ ...layout.row, justifyContent: "space-between", alignItems: "center" }}>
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

                        <div style={layout.row}>
                          <button
                            type="button"
                            disabled={savingSurvey}
                            onClick={() => void handleSaveSurvey("draft")}
                            style={styles.buttonDark}
                          >
                            {savingSurvey ? "SAVING..." : "SAVE AS DRAFT"}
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
                    </>
                  )}

                  {existingSurvey?.status === "open" && (
                    <div style={{ ...layout.row, justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        onClick={() => void loadSurveyResults(surveyEventId)}
                        style={styles.buttonLight}
                      >
                        REFRESH RESULTS
                      </button>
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

                  {surveyResults && (
                    <div
                      style={{
                        border: "2px solid #000000",
                        padding: "1rem",
                        backgroundColor: "#FAFAFA",
                      }}
                    >
                      <div style={layout.alignedFieldRow}>
                        <h3 style={styles.title}>SURVEY RESULTS</h3>
                        <span style={layout.rightValueText}>
                          {surveyResults.title} ({surveyResults.responseCount} total response
                          {surveyResults.responseCount === 1 ? "" : "s"})
                        </span>
                      </div>

                      {surveyResults.questions.map((rq) => (
                        <div
                          key={rq.questionId}
                          style={{
                            borderTop: "1px solid #000000",
                            marginTop: "0.75rem",
                            paddingTop: "0.75rem",
                          }}
                        >
                          <div style={layout.alignedFieldRow}>
                            <strong>{rq.text}</strong>
                            <span style={layout.rightValueText}>{rq.answeredCount} answered</span>
                          </div>

                          {rq.type === "text" ? (
                            <div style={layout.rightAlignedList}>
                              {(rq.answers ?? []).length === 0 ? (
                                <p style={styles.subtitle}>No text responses yet.</p>
                              ) : (
                                (rq.answers ?? []).map((ans, i) => (
                                  <div key={i} style={layout.rightResponsePill}>
                                    &ldquo;{ans}&rdquo;
                                  </div>
                                ))
                              )}
                            </div>
                          ) : (
                            <div style={layout.rightAlignedList}>
                              {(rq.options ?? []).map((opt) => (
                                <div key={opt.label} style={layout.rightValueText}>
                                  {opt.label}: <strong>{opt.count}</strong>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setShowSurveyPanel(false)}
                  style={styles.buttonLight}
                >
                  CLOSE SURVEY PANEL
                </button>
              </div>
            </div>
          )}

          {/* Filter Upcoming vs Past + Search */}
          <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
            <div style={layout.filterRow}>
              <div style={layout.row}>
                <button
                  type="button"
                  onClick={() => setWhenFilter("upcoming")}
                  style={whenFilter === "upcoming" ? styles.button : styles.buttonLight}
                >
                  UPCOMING
                </button>
                <button
                  type="button"
                  onClick={() => setWhenFilter("past")}
                  style={whenFilter === "past" ? styles.button : styles.buttonLight}
                >
                  PAST
                </button>
              </div>
              <input
                type="search"
                aria-label="Search club events"
                placeholder="Search your events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ ...styles.input, flex: 1, minWidth: "180px" }}
              />
            </div>
          </div>

          {/* Club Event Cards */}
          <div style={layout.grid}>
            {loadingEvents ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>Loading club events...</div>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>
                  No {whenFilter} events found. Click &ldquo;+ CREATE NEW EVENT&rdquo; to publish one.
                </div>
              </div>
            ) : (
              filteredEvents.map((event) => {
                const dateParts = formatDateParts(event.startsAt);
                const surveyStatus = surveyStatusByEvent[event.id];
                const surveyButtonLabel =
                  surveyStatus === "draft"
                    ? "EDIT DRAFT SURVEY"
                    : surveyStatus === "open"
                      ? "SURVEY RESULTS / CLOSE"
                      : surveyStatus === "closed"
                        ? "VIEW SURVEY RESULTS"
                        : "+ CREATE SURVEY";

                return (
                  <article key={event.id} style={styles.panel}>
                    <div
                      style={{
                        ...styles.cardHeaderYellow,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <span>{whenFilter.toUpperCase()} CLUB EVENT</span>
                      <span>
                        SURVEY: {surveyStatus ? surveyStatus.toUpperCase() : "NONE"}
                      </span>
                    </div>

                    <div style={layout.cardBody}>
                      <div style={layout.dateBlock}>
                        <span style={{ fontSize: "2rem", fontWeight: 900, lineHeight: 1 }}>
                          {dateParts.day}
                        </span>
                        <span style={{ fontSize: "0.85rem", fontWeight: "bold" }}>
                          {dateParts.month}
                        </span>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", flex: 1 }}>
                        <h3 style={styles.title}>{event.title}</h3>
                        <p style={styles.subtitle}>Starts: {dateParts.full}</p>
                        {event.location && (
                          <p style={styles.subtitle}>Location: {event.location}</p>
                        )}
                      </div>
                    </div>

                    <div style={{ padding: "0 1rem 1rem 1rem", ...layout.row }}>
                      <button
                        type="button"
                        onClick={() => openSurveyWorkspace(event.id)}
                        style={{ ...styles.button, flex: 1 }}
                      >
                        {surveyButtonLabel}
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

      {/* ==================== CLUB PROFILE TAB ==================== */}
      {activeTab === "profile" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "1.5rem" }}>
            <h2 style={styles.title}>CLUB ACCOUNT DETAILS</h2>
            {loadingProfile ? (
              <p style={styles.subtitle}>Loading club profile...</p>
            ) : (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", marginTop: "0.75rem" }}>
                  <div style={layout.alignedFieldRow}>
                    <span style={styles.label}>EMAIL</span>
                    <span style={layout.rightValueText}>{profile?.user?.email ?? "N/A"}</span>
                  </div>
                  <div style={layout.alignedFieldRow}>
                    <span style={styles.label}>FOLLOWERS / EVENTS</span>
                    <span style={layout.rightValueText}>
                      {profile?.followerCount ?? followers.length} follower(s) ·{" "}
                      {profile?.eventCount ?? events.length} event(s)
                    </span>
                  </div>
                </div>

                <form onSubmit={handleUpdateClubProfile} style={{ ...styles.form, marginTop: "1rem" }}>
                  <div style={layout.alignedFieldRow}>
                    <label htmlFor="club-name-input" style={styles.label}>
                      CLUB NAME
                    </label>
                    <input
                      id="club-name-input"
                      type="text"
                      value={editClubName}
                      onChange={(e) => setEditClubName(e.target.value)}
                      required
                      style={layout.rightInput}
                    />
                  </div>

                  <div style={layout.alignedFieldRow}>
                    <label htmlFor="club-desc-input" style={styles.label}>
                      DESCRIPTION
                    </label>
                    <textarea
                      id="club-desc-input"
                      rows={3}
                      value={editClubDesc}
                      onChange={(e) => setEditClubDesc(e.target.value)}
                      style={layout.rightInput}
                    />
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" disabled={savingProfile} style={styles.button}>
                      {savingProfile ? "SAVING..." : "SAVE CLUB PROFILE"}
                    </button>
                  </div>
                </form>

                <div style={{ marginTop: "1.5rem" }}>
                  <div style={layout.alignedFieldRow}>
                    <h3 style={styles.title}>FOLLOWERS ({followers.length})</h3>
                    <div style={layout.rightAlignedList}>
                      {loadingFollowers ? (
                        <span style={styles.subtitle}>Loading followers...</span>
                      ) : followers.length === 0 ? (
                        <span style={styles.subtitle}>No followers yet.</span>
                      ) : (
                        followers.map((f) => (
                          <span key={f.id} style={layout.rightValueText}>
                            {f.name}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            <hr style={{ border: "1px solid #000000", margin: "1.25rem 0" }} />

            <form onSubmit={handleChangePassword} style={styles.form}>
              <h3 style={styles.title}>CHANGE PASSWORD</h3>
              <div style={layout.alignedFieldRow}>
                <label htmlFor="club-curr-pw" style={styles.label}>
                  CURRENT PASSWORD
                </label>
                <input
                  id="club-curr-pw"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="club-new-pw" style={styles.label}>
                  NEW PASSWORD (MIN 8)
                </label>
                <input
                  id="club-new-pw"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>

              <div style={layout.alignedFieldRow}>
                <label htmlFor="club-confirm-pw" style={styles.label}>
                  CONFIRM PASSWORD
                </label>
                <input
                  id="club-confirm-pw"
                  type="password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" disabled={changingPassword} style={styles.button}>
                  {changingPassword ? "UPDATING..." : "UPDATE PASSWORD"}
                </button>
              </div>
            </form>

            <div style={{ marginTop: "1.5rem", display: "flex", justifyContent: "flex-end" }}>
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
  statsRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "1rem",
    flexWrap: "wrap",
  },
  statPillBox: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "0.25rem",
    fontSize: "0.85rem",
    fontWeight: 800,
    color: "#FFCC00",
  },
  statusChip: {
    backgroundColor: "#FFCC00",
    color: "#000000",
    border: "2px solid #000000",
    padding: "0.25rem 0.6rem",
    fontSize: "0.75rem",
    fontWeight: 900,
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
  alignedFieldRow: {
    display: "grid",
    gridTemplateColumns: "minmax(130px, 1fr) minmax(180px, 1.5fr)",
    gap: "0.75rem",
    alignItems: "center",
  },
  rightValueText: {
    textAlign: "right",
    fontSize: "0.95rem",
    fontWeight: 600,
    color: "#000000",
  },
  rightInput: {
    ...styles.input,
    width: "100%",
    boxSizing: "border-box",
    textAlign: "right",
  },
  rightAlignedList: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "0.35rem",
    marginTop: "0.4rem",
    textAlign: "right",
  },
  rightResponsePill: {
    backgroundColor: "#FFFFFF",
    border: "2px solid #000000",
    padding: "0.35rem 0.65rem",
    fontSize: "0.85rem",
    textAlign: "right",
    maxWidth: "100%",
  },
};
