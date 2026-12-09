import { useEffect, useState, type ComponentProps, type FormEvent } from "react";
import DashboardShell, { dashboardLayout } from "../components/DashboardShell";
import { apiFetch } from "../utils/api";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  toDatetimeLocalValue,
  toDisplaySurvey,
  type EventItem,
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

type ProfileExtraArgs = Parameters<
  NonNullable<ComponentProps<typeof DashboardShell>["renderProfileExtra"]>
>[0];

function ClubProfileExtra({
  profile,
  followers,
  loadingFollowers,
  eventsCount,
  refreshProfile,
  setBannerStatus,
  setBannerError,
}: ProfileExtraArgs) {
  const [editClubName, setEditClubName] = useState("");
  const [editClubDesc, setEditClubDesc] = useState("");
  const [profileInitialized, setProfileInitialized] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile?.user && !profileInitialized) {
      setEditClubName(String(profile.user.name ?? ""));
      setEditClubDesc(String(profile.user.description ?? ""));
      setProfileInitialized(true);
    }
  }, [profile, profileInitialized]);

  async function handleUpdateClubProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBannerError("");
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
      setBannerError(res.error ?? "Could not update club profile.");
      return;
    }

    setBannerStatus("Club profile updated.");
    await refreshProfile();
  }

  return (
    <div style={dashboardLayout.leftAlignedBlock}>
      <p style={styles.subtitle}>
        Followers: {profile?.followerCount ?? followers.length} | Events:{" "}
        {profile?.eventCount ?? eventsCount}
      </p>
      <div style={dashboardLayout.spacer} />
      <form
        onSubmit={(e) => void handleUpdateClubProfile(e)}
        style={{ ...styles.form, width: "100%", alignItems: "flex-start" }}
      >
        <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
          CLUB NAME
          <input
            type="text"
            value={editClubName}
            onChange={(e) => setEditClubName(e.target.value)}
            required
            style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "left" }}
          />
        </label>
        <div style={dashboardLayout.spacer} />
        <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
          CLUB DESCRIPTION
          <textarea
            rows={3}
            value={editClubDesc}
            onChange={(e) => setEditClubDesc(e.target.value)}
            style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "left" }}
          />
        </label>
        <div style={dashboardLayout.spacer} />
        <button type="submit" disabled={savingProfile} style={dashboardLayout.uniformBtn}>
          {savingProfile ? "SAVING..." : "SAVE CLUB PROFILE"}
        </button>
      </form>

      <div style={dashboardLayout.spacer} />

      <div style={{ width: "100%", textAlign: "left" }}>
        <h3 style={{ ...styles.title, textAlign: "left" }}>
          FOLLOWERS ({followers.length})
        </h3>
        {loadingFollowers ? (
          <p style={styles.subtitle}>Loading followers...</p>
        ) : followers.length === 0 ? (
          <p style={styles.subtitle}>No followers yet.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: "0.5rem 0 0 0" }}>
            {followers.map((f) => (
              <li key={f.id} style={styles.subtitle}>
                {f.name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function ClubDashPage() {
  // Event form state
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [savingEvent, setSavingEvent] = useState(false);

  // Per-event survey popup state
  const [activeSurveyEvent, setActiveSurveyEvent] = useState<EventItem | null>(null);
  const [surveyMode, setSurveyMode] = useState<"edit" | "results">("edit");
  const [existingSurvey, setExistingSurvey] = useState<SurveyData | null>(null);
  const [surveyTitle, setSurveyTitle] = useState("");
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([
    { text: "", type: "text", optionsText: "", required: true },
  ]);
  const [surveyResults, setSurveyResults] = useState<SurveyResultsData | null>(null);
  const [loadingSurveyPanel, setLoadingSurveyPanel] = useState(false);
  const [savingSurvey, setSavingSurvey] = useState(false);
  const [popupStatus, setPopupStatus] = useState("");
  const [popupError, setPopupError] = useState("");

  function closeSurveyPopup() {
    setActiveSurveyEvent(null);
    setPopupStatus("");
    setPopupError("");
  }

  function handleStartsAtChange(nextStart: string) {
    setStartsAtInput((prevStart) => {
      if (!endsAtInput || endsAtInput === prevStart) {
        setEndsAtInput(nextStart);
      }
      return nextStart;
    });
  }

  function openCreateEventForm() {
    closeSurveyPopup();
    setEditingEventId(null);
    setEventTitle("");
    setStartsAtInput("");
    setEndsAtInput("");
    setEventLocation("");
    setEventDescription("");
    setShowEventForm(true);
  }

  function openEditEventForm(event: EventItem) {
    closeSurveyPopup();
    setEditingEventId(event.id);
    setEventTitle(event.title);
    setStartsAtInput(toDatetimeLocalValue(event.startsAt));
    setEndsAtInput(toDatetimeLocalValue(event.endsAt));
    setEventLocation(event.location);
    setEventDescription(event.description);
    setShowEventForm(true);
  }

  async function handleSaveEvent(
    e: FormEvent<HTMLFormElement>,
    refreshEvents: () => Promise<void>,
    setBannerStatus: (msg: string) => void,
    setBannerError: (msg: string) => void
  ) {
    e.preventDefault();
    setBannerError("");
    setBannerStatus("");
    setSavingEvent(true);

    const start = new Date(startsAtInput);
    const end = new Date(endsAtInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setBannerError("Please provide valid start and end timestamps.");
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
      setBannerError(res.error ?? "Could not save event.");
      return;
    }

    setShowEventForm(false);
    setEditingEventId(null);
    setBannerStatus(editingEventId ? "Event updated." : "Event created.");
    await refreshEvents();
  }

  async function handleDeleteEvent(
    eventId: string,
    refreshEvents: () => Promise<void>,
    setBannerStatus: (msg: string) => void,
    setBannerError: (msg: string) => void
  ) {
    setBannerError("");
    const res = await apiFetch<null>(`api/events/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setBannerError(res.error ?? "Could not delete event.");
      return;
    }
    if (activeSurveyEvent?.id === eventId) closeSurveyPopup();
    setBannerStatus("Event deleted.");
    await refreshEvents();
  }

  async function fetchSurveyResults(eventId: string) {
    const res = await apiFetch<SurveyResultsData>(
      `api/events/${encodeURIComponent(eventId)}/survey/results`
    );
    setSurveyResults(res.ok && res.data ? res.data : null);
  }

  async function openEventSurveyPanel(
    event: EventItem,
    panelMode: "edit" | "results",
    preserveMessages = false
  ) {
    setShowEventForm(false);
    setActiveSurveyEvent(event);
    setSurveyMode(panelMode);
    if (!preserveMessages) {
      setPopupStatus("");
      setPopupError("");
    }
    setExistingSurvey(null);
    setSurveyResults(null);
    setLoadingSurveyPanel(true);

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
        if (panelMode === "results" || parsed.status === "open" || parsed.status === "closed") {
          await fetchSurveyResults(event.id);
        }
      }
    } else {
      setSurveyTitle("");
      setDraftQuestions([{ text: "", type: "text", optionsText: "", required: true }]);
      if (panelMode === "results") {
        await fetchSurveyResults(event.id);
      }
    }

    setLoadingSurveyPanel(false);
  }

  async function handleSaveSurvey(targetStatus: "draft" | "open") {
    if (!activeSurveyEvent) return;
    setPopupStatus("");
    setPopupError("");

    if (!surveyTitle.trim()) {
      setPopupError("Survey title is required.");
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
      setPopupError(res.error ?? "Could not save survey.");
      return;
    }

    setExistingSurvey(toDisplaySurvey(res.data));
    setPopupStatus(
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
    setPopupStatus("");
    setPopupError("");

    const res = await apiFetch<unknown>(
      `api/events/${encodeURIComponent(activeSurveyEvent.id)}/survey`,
      {
        method: "PATCH",
        body: { status: "closed" },
      }
    );

    setSavingSurvey(false);

    if (!res.ok) {
      setPopupError(res.error ?? "Could not close survey.");
      return;
    }

    setExistingSurvey(toDisplaySurvey(res.data));
    setPopupStatus("Survey closed.");
    await fetchSurveyResults(activeSurveyEvent.id);
  }

  const canEditSurvey = !existingSurvey || existingSurvey.status === "draft";

  return (
    <>
      <DashboardShell
        mode="club"
        heading="CLUB DASHBOARD"
        renderFeedTop={() => (
          <div style={{ ...styles.darkPanel, marginBottom: "1rem" }}>
            <h2 style={{ ...styles.title, color: "#FFCC00", marginBottom: "0.5rem" }}>
              CLUB MANAGEMENT
            </h2>
            <p style={{ margin: "0 0 1rem 0" }}>
              Create events and manage each event&apos;s survey and responses below.
            </p>
            <button type="button" onClick={openCreateEventForm} style={dashboardLayout.uniformBtnLight}>
              + CREATE NEW EVENT
            </button>
          </div>
        )}
        renderFeedExtra={({ refreshEvents, setBannerStatus, setBannerError }) => (
          <>
            {showEventForm && (
              <form
                onSubmit={(e) =>
                  void handleSaveEvent(e, refreshEvents, setBannerStatus, setBannerError)
                }
                style={{ ...styles.panel, ...dashboardLayout.formCard }}
              >
                <h2 style={styles.title}>{editingEventId ? "EDIT EVENT" : "CREATE NEW EVENT"}</h2>

                <div style={dashboardLayout.leftAlignedBlock}>
                  <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
                    TITLE
                    <input
                      type="text"
                      value={eventTitle}
                      onChange={(e) => setEventTitle(e.target.value)}
                      required
                      style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "left" }}
                    />
                  </label>

                  <div style={dashboardLayout.spacer} />

                  <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
                    STARTS AT
                    <input
                      type="datetime-local"
                      value={startsAtInput}
                      onChange={(e) => handleStartsAtChange(e.target.value)}
                      required
                      style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                    />
                  </label>

                  <div style={dashboardLayout.spacer} />

                  <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
                    ENDS AT
                    <input
                      type="datetime-local"
                      value={endsAtInput}
                      onChange={(e) => setEndsAtInput(e.target.value)}
                      required
                      style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                    />
                  </label>

                  <div style={dashboardLayout.spacer} />

                  <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
                    LOCATION
                    <input
                      type="text"
                      value={eventLocation}
                      onChange={(e) => setEventLocation(e.target.value)}
                      style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "left" }}
                    />
                  </label>

                  <div style={dashboardLayout.spacer} />

                  <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
                    DESCRIPTION
                    <textarea
                      rows={3}
                      value={eventDescription}
                      onChange={(e) => setEventDescription(e.target.value)}
                      style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "left" }}
                    />
                  </label>
                </div>

                <div style={dashboardLayout.row}>
                  <button type="submit" disabled={savingEvent} style={dashboardLayout.uniformBtn}>
                    {savingEvent ? "SAVING..." : editingEventId ? "SAVE CHANGES" : "PUBLISH EVENT"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowEventForm(false);
                      setEditingEventId(null);
                    }}
                    style={dashboardLayout.uniformBtnLight}
                  >
                    CANCEL
                  </button>
                </div>
              </form>
            )}
          </>
        )}
        renderEventActions={(event, { refreshEvents, setBannerStatus, setBannerError }) => (
          <>
            <button
              type="button"
              onClick={() => void openEventSurveyPanel(event, "edit")}
              style={styles.buttonDark}
            >
              CONFIGURE SURVEY
            </button>
            <button
              type="button"
              onClick={() => void openEventSurveyPanel(event, "results")}
              style={dashboardLayout.uniformBtnLight}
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
              onClick={() =>
                void handleDeleteEvent(event.id, refreshEvents, setBannerStatus, setBannerError)
              }
              style={dashboardLayout.uniformBtnLight}
            >
              DELETE
            </button>
          </>
        )}
        renderProfileExtra={(args) => <ClubProfileExtra {...args} />}
      />

      {activeSurveyEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Survey for ${activeSurveyEvent.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSurveyPopup();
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
              maxWidth: "680px",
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
              <h2 style={{ ...styles.title, margin: 0 }}>SURVEY: {activeSurveyEvent.title}</h2>
              <button
                type="button"
                aria-label="Close survey panel"
                onClick={closeSurveyPopup}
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

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.5rem",
                flexWrap: "wrap",
              }}
            >
              <div style={dashboardLayout.row}>
                <button
                  type="button"
                  onClick={() => void openEventSurveyPanel(activeSurveyEvent, "edit", true)}
                  style={
                    surveyMode === "edit" ? dashboardLayout.uniformBtn : dashboardLayout.uniformBtnLight
                  }
                >
                  {existingSurvey?.status === "draft" ? "EDIT DRAFT" : "SURVEY SETUP"}
                </button>
                <button
                  type="button"
                  onClick={() => void openEventSurveyPanel(activeSurveyEvent, "results", true)}
                  style={
                    surveyMode === "results"
                      ? dashboardLayout.uniformBtn
                      : dashboardLayout.uniformBtnLight
                  }
                >
                  VIEW RESPONSES
                </button>
              </div>

              <span style={styles.subtitle}>
                Status:{" "}
                <strong>{existingSurvey ? existingSurvey.status.toUpperCase() : "NO SURVEY YET"}</strong>
              </span>
            </div>

            {popupStatus && (
              <div
                role="status"
                aria-live="polite"
                style={{
                  ...styles.banner,
                  backgroundColor: "#E6F4EA",
                  margin: 0,
                  width: "100%",
                  boxSizing: "border-box",
                }}
              >
                {popupStatus}
              </div>
            )}

            {popupError && (
              <div
                role="alert"
                aria-live="polite"
                style={{
                  ...styles.banner,
                  backgroundColor: "#FCE8E6",
                  margin: 0,
                  width: "100%",
                  boxSizing: "border-box",
                }}
              >
                {popupError}
              </div>
            )}

            {loadingSurveyPanel ? (
              <p style={styles.subtitle}>Loading survey...</p>
            ) : (
              <>
                {surveyMode === "edit" && canEditSurvey && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <div style={dashboardLayout.leftAlignedBlock}>
                      <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
                        SURVEY TITLE
                        <input
                          type="text"
                          value={surveyTitle}
                          onChange={(e) => setSurveyTitle(e.target.value)}
                          style={{
                            ...styles.input,
                            width: "100%",
                            boxSizing: "border-box",
                            textAlign: "left",
                          }}
                        />
                      </label>
                    </div>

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
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <span style={styles.label}>QUESTION {idx + 1}</span>
                          {draftQuestions.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftQuestions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              style={dashboardLayout.uniformBtnLight}
                            >
                              REMOVE
                            </button>
                          )}
                        </div>

                        <div style={dashboardLayout.leftAlignedBlock}>
                          <input
                            type="text"
                            placeholder="Question text..."
                            value={q.text}
                            onChange={(e) =>
                              setDraftQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, text: e.target.value } : item
                                )
                              )
                            }
                            style={{
                              ...styles.input,
                              width: "100%",
                              boxSizing: "border-box",
                              textAlign: "left",
                            }}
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
                            style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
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
                              style={{
                                ...styles.input,
                                width: "100%",
                                boxSizing: "border-box",
                                textAlign: "left",
                              }}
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
                            />
                            {` Required`}
                          </label>
                        </div>
                      </div>
                    ))}

                    <div style={dashboardLayout.row}>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftQuestions((prev) => [
                            ...prev,
                            { text: "", type: "text", optionsText: "", required: false },
                          ])
                        }
                        style={dashboardLayout.uniformBtnLight}
                      >
                        + ADD QUESTION
                      </button>
                      <button
                        type="button"
                        disabled={savingSurvey}
                        onClick={() => void handleSaveSurvey("draft")}
                        style={dashboardLayout.uniformBtnLight}
                      >
                        {savingSurvey ? "SAVING..." : "SAVE DRAFT"}
                      </button>
                      <button
                        type="button"
                        disabled={savingSurvey}
                        onClick={() => void handleSaveSurvey("open")}
                        style={dashboardLayout.uniformBtn}
                      >
                        {savingSurvey ? "PUBLISHING..." : "PUBLISH SURVEY"}
                      </button>
                    </div>
                  </div>
                )}

                {surveyMode === "edit" && existingSurvey?.status === "open" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <p style={styles.subtitle}>
                      This survey is currently open to students. Close it when finished collecting
                      responses.
                    </p>
                    <div style={dashboardLayout.row}>
                      <button
                        type="button"
                        disabled={savingSurvey}
                        onClick={() => void handleCloseSurvey()}
                        style={dashboardLayout.uniformBtn}
                      >
                        {savingSurvey ? "CLOSING..." : "CLOSE SURVEY"}
                      </button>
                    </div>
                  </div>
                )}

                {surveyMode === "results" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {existingSurvey?.status === "open" && (
                      <div style={dashboardLayout.row}>
                        <button
                          type="button"
                          disabled={savingSurvey}
                          onClick={() => void handleCloseSurvey()}
                          style={dashboardLayout.uniformBtn}
                        >
                          {savingSurvey ? "CLOSING..." : "CLOSE SURVEY"}
                        </button>
                      </div>
                    )}

                    {!surveyResults ? (
                      <p style={styles.subtitle}>
                        No published results available for this event yet.
                      </p>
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
                          <div key={rq.questionId} style={{ marginTop: "0.75rem", textAlign: "left" }}>
                            <div>
                              <strong>{rq.text}</strong> ({rq.answeredCount} answered)
                            </div>
                            {rq.type === "text" ? (
                              <ul style={{ listStyle: "none", padding: 0, margin: "0.25rem 0 0 0" }}>
                                {(rq.answers ?? []).length === 0 ? (
                                  <li style={styles.subtitle}>No text answers yet.</li>
                                ) : (
                                  (rq.answers ?? []).map((ans, i) => <li key={i}>{ans}</li>)
                                )}
                              </ul>
                            ) : (
                              <ul style={{ listStyle: "none", padding: 0, margin: "0.25rem 0 0 0" }}>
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
          </div>
        </div>
      )}
    </>
  );
}
```[cite: 10]
