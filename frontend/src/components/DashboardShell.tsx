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

export interface DashboardShellProps {
  mode: "student" | "club";
  heading: string;
}

interface DraftQuestion {
  id?: string;
  text: string;
  type: QuestionType;
  optionsText: string;
  required: boolean;
}

export default function DashboardShell({ mode, heading }: DashboardShellProps) {
  const navigate = useNavigate();
  const session = getSession();
  const userId = session?.id ?? "";

  const availableTabs: DashboardTab[] =
    mode === "club" ? ["feed", "profile"] : ["feed", "following", "profile"];

  const [activeTab, setActiveTab] = useState<DashboardTab>("feed");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Feed & search state
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [activeClubFilter, setActiveClubFilter] = useState<ClubItem | null>(null);
  const [inspectedFeedClub, setInspectedFeedClub] = useState<ClubItem | null>(null);

  // Student survey response state
  const [survey, setSurvey] = useState<SurveyData | null>(null);
  const [loadingSurvey, setLoadingSurvey] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [surveyThankYou, setSurveyThankYou] = useState("");
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

  // Club event form state
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [savingEvent, setSavingEvent] = useState(false);

  // Club per-event survey builder & responses state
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

  // Clubs & Following tab state
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [clubSearch, setClubSearch] = useState("");
  const [loadingClubs, setLoadingClubs] = useState(false);
  const [inspectedClub, setInspectedClub] = useState<ClubItem | null>(null);
  const [clubEvents, setClubEvents] = useState<EventItem[]>([]);
  const [loadingClubEvents, setLoadingClubEvents] = useState(false);

  // Profile & password state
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

  function handleStartsAtChange(nextStart: string) {
    setStartsAtInput((prevStart) => {
      if (!endsAtInput || endsAtInput === prevStart) {
        setEndsAtInput(nextStart);
      }
      return nextStart;
    });
  }

  async function loadFeedEvents() {
    if (!session) {
      navigate("/");
      return;
    }
    setLoadingEvents(true);
    setErrorMsg("");

    if (mode === "club") {
      const res = await apiFetch<{ events?: unknown[] } | unknown[]>(
        `api/clubs/${encodeURIComponent(userId)}/managed-events?when=upcoming&limit=20&skip=0`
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
      const fallbackName = profile?.user?.name || "Your Club";
      setEvents(list.map((ev) => toDisplayEvent(ev, fallbackName)));
      return;
    }

    const res = await apiFetch<unknown[]>("api/events/feed");
    setLoadingEvents(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load event feed.");
      return;
    }
    setEvents((Array.isArray(res.data) ? res.data : []).map((ev) => toDisplayEvent(ev)));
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

  async function handleToggleFollow(clubId: string) {
    if (mode !== "student") return;
    clearBanners();

    const res = await apiFetch<{ clubId: string; isFollowing: boolean; followerCount: number }>(
      `api/clubs/${encodeURIComponent(clubId)}/follow`,
      { method: "POST" }
    );
    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not update follow status.");
      return;
    }

    setClubs((prev) =>
      prev.map((c) =>
        c.id === clubId
          ? { ...c, isFollowing: res.data.isFollowing, followerCount: res.data.followerCount }
          : c
      )
    );

    if (inspectedClub?.id === clubId) {
      setInspectedClub((prev) =>
        prev
          ? { ...prev, isFollowing: res.data.isFollowing, followerCount: res.data.followerCount }
          : null
      );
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

    setStatusMsg(res.data.isFollowing ? "Followed club." : "Unfollowed club.");
    void loadFeedEvents();
  }

  async function handleOpenEventDetails(event: EventItem) {
    setSelectedEvent(event);
    setSurvey(null);
    setAnswers({});
    setSurveyThankYou("");

    if (mode !== "student") return;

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

  async function handleSubmitSurvey(e: FormEvent<HTMLFormElement>) {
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
    setErrorMsg("");

    const res = await apiFetch<null>(`api/events/${encodeURIComponent(selectedEvent.id)}/survey/responses`, {
      method: "POST",
      body: { answers: payloadAnswers },
    });

    setSubmittingSurvey(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not submit survey response.");
      return;
    }

    setSurveyThankYou("Thank you! Your response has been submitted.");
    setAnswers({});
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
    setStatusMsg(editingEventId ? "Event updated." : "Event created.");
    await loadFeedEvents();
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
    if (selectedEvent?.id === eventId) setSelectedEvent(null);
    if (activeSurveyEvent?.id === eventId) setActiveSurveyEvent(null);
    setStatusMsg("Event deleted.");
    await loadFeedEvents();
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

  async function openEventSurveyPanel(event: EventItem, panelMode: "edit" | "results") {
    clearBanners();
    setShowEventForm(false);
    setActiveSurveyEvent(event);
    setSurveyMode(panelMode);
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

  async function loadFollowers() {
    if (mode !== "club" || !userId) return;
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
      setErrorMsg(res.error ?? "Failed to load profile.");
      return;
    }

    setProfile(res.data);
    setEditClubName(String(res.data?.user?.name ?? ""));
    setEditClubDesc(String(res.data?.user?.description ?? ""));
    if (mode === "club") {
      void loadFollowers();
    }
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
      void loadFeedEvents();
      if (mode === "student" && clubs.length === 0) void loadClubs("");
    } else if (activeTab === "following" && mode === "student") {
      void loadClubs(clubSearch);
    } else if (activeTab === "profile") {
      void loadProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, userId, mode]);

  const followedClubs = useMemo(() => clubs.filter((c) => c.isFollowing), [clubs]);

  const filteredEvents = useMemo(() => {
    const term = String(searchQuery ?? "").trim().toLowerCase();
    const filterName = String(activeClubFilter?.name ?? "").toLowerCase();

    return events.filter((ev) => {
      const title = String(ev?.title ?? "");
      const clubName = String(ev?.clubName ?? "");
      const location = String(ev?.location ?? "");
      const evClubId = String(ev?.clubId ?? "");

      const matchesClub =
        !activeClubFilter ||
        (Boolean(activeClubFilter.id) && evClubId === activeClubFilter.id) ||
        (Boolean(filterName) && clubName.toLowerCase() === filterName);

      const matchesQuery =
        !term ||
        title.toLowerCase().includes(term) ||
        clubName.toLowerCase().includes(term) ||
        location.toLowerCase().includes(term);

      return matchesClub && matchesQuery;
    });
  }, [events, activeClubFilter, searchQuery]);

  const canEditSurvey = !existingSurvey || existingSurvey.status === "draft";

  return (
    <div style={styles.pageContainer}>
      <header style={layout.header}>
        <div>
          <h1 style={styles.badge}>{String(heading ?? "DASHBOARD")}</h1>
          <p style={styles.subtitle}>
            Signed in as <strong>{String(mode ?? "user").toUpperCase()}</strong>
          </p>
        </div>
        <button type="button" onClick={handleLogout} style={layout.uniformBtn}>
          LOG OUT
        </button>
      </header>

      <nav aria-label="Dashboard tabs" style={layout.navBar}>
        {availableTabs.map((tab) => {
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
                ...(active ? layout.uniformBtn : layout.uniformBtnLight),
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

      {/* ==================== FEED TAB ==================== */}
      {activeTab === "feed" && (
        <section style={styles.sectionWidth}>
          {mode === "student" && (
            <>
              <div style={{ ...styles.panel, padding: "0.75rem 1rem", marginBottom: "1rem" }}>
                <div style={styles.label}>FOLLOWED CLUBS</div>
                {followedClubs.length === 0 ? (
                  <p style={{ ...styles.subtitle, marginTop: "0.4rem" }}>
                    No followed clubs yet. Visit Following to discover clubs.
                  </p>
                ) : (
                  <div style={layout.storyStrip}>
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
                            ...layout.storyPill,
                            ...(isSelected ? layout.uniformBtn : layout.uniformBtnLight),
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
                  <div style={layout.row}>
                    <button
                      type="button"
                      onClick={() => void handleToggleFollow(inspectedFeedClub.id)}
                      style={inspectedFeedClub.isFollowing ? layout.uniformBtnLight : layout.uniformBtn}
                    >
                      {inspectedFeedClub.isFollowing ? "UNFOLLOW" : "FOLLOW"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedFeedClub(null)}
                      style={layout.uniformBtnLight}
                    >
                      CLOSE CLUB INFO
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === "club" && (
            <div style={{ ...styles.darkPanel, marginBottom: "1rem" }}>
              <h2 style={{ ...styles.title, color: "#FFCC00", marginBottom: "0.5rem" }}>
                CLUB MANAGEMENT
              </h2>
              <p style={{ margin: "0 0 1rem 0" }}>
                Create events and manage each event&apos;s survey and responses below.
              </p>
              <button type="button" onClick={openCreateEventForm} style={layout.uniformBtnLight}>
                + CREATE NEW EVENT
              </button>
            </div>
          )}

          {mode === "club" && showEventForm && (
            <form onSubmit={handleSaveEvent} style={{ ...styles.panel, ...layout.formCard }}>
              <h2 style={styles.title}>{editingEventId ? "EDIT EVENT" : "CREATE NEW EVENT"}</h2>

              <div style={layout.rightAlignedBlock}>
                <label style={{ ...styles.label, width: "100%" }}>
                  TITLE
                  <input
                    type="text"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    required
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                  />
                </label>

                <div style={layout.spacer} />

                <label style={{ ...styles.label, width: "100%" }}>
                  STARTS AT
                  <input
                    type="datetime-local"
                    value={startsAtInput}
                    onChange={(e) => handleStartsAtChange(e.target.value)}
                    required
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                  />
                </label>

                <div style={layout.spacer} />

                <label style={{ ...styles.label, width: "100%" }}>
                  ENDS AT
                  <input
                    type="datetime-local"
                    value={endsAtInput}
                    onChange={(e) => setEndsAtInput(e.target.value)}
                    required
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
                  />
                </label>

                <div style={layout.spacer} />

                <label style={{ ...styles.label, width: "100%" }}>
                  LOCATION
                  <input
                    type="text"
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                  />
                </label>

                <div style={layout.spacer} />

                <label style={{ ...styles.label, width: "100%" }}>
                  DESCRIPTION
                  <textarea
                    rows={3}
                    value={eventDescription}
                    onChange={(e) => setEventDescription(e.target.value)}
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                  />
                </label>
              </div>

              <div style={layout.row}>
                <button type="submit" disabled={savingEvent} style={layout.uniformBtn}>
                  {savingEvent ? "SAVING..." : editingEventId ? "SAVE CHANGES" : "PUBLISH EVENT"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEventForm(false);
                    setEditingEventId(null);
                  }}
                  style={layout.uniformBtnLight}
                >
                  CANCEL
                </button>
              </div>
            </form>
          )}

          {mode === "club" && activeSurveyEvent && (
            <div style={{ ...styles.panel, ...layout.formCard }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                <h2 style={styles.title}>SURVEY: {activeSurveyEvent.title}</h2>
                <div style={layout.row}>
                  <button
                    type="button"
                    onClick={() => void openEventSurveyPanel(activeSurveyEvent, "edit")}
                    style={surveyMode === "edit" ? layout.uniformBtn : layout.uniformBtnLight}
                  >
                    {existingSurvey?.status === "draft" ? "EDIT DRAFT" : "SURVEY SETUP"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void openEventSurveyPanel(activeSurveyEvent, "results")}
                    style={surveyMode === "results" ? layout.uniformBtn : layout.uniformBtnLight}
                  >
                    VIEW RESPONSES
                  </button>
                </div>
              </div>

              {loadingSurveyPanel ? (
                <p style={styles.subtitle}>Loading survey...</p>
              ) : (
                <>
                  <p style={{ ...styles.subtitle, textAlign: "right" }}>
                    Status:{" "}
                    <strong>{existingSurvey ? existingSurvey.status.toUpperCase() : "NO SURVEY YET"}</strong>
                  </p>

                  {surveyMode === "edit" && canEditSurvey && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      <div style={layout.rightAlignedBlock}>
                        <label style={{ ...styles.label, width: "100%" }}>
                          SURVEY TITLE
                          <input
                            type="text"
                            value={surveyTitle}
                            onChange={(e) => setSurveyTitle(e.target.value)}
                            style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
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
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={styles.label}>QUESTION {idx + 1}</span>
                            {draftQuestions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftQuestions((prev) => prev.filter((_, i) => i !== idx))
                                }
                                style={layout.uniformBtnLight}
                              >
                                REMOVE
                              </button>
                            )}
                          </div>

                          <div style={layout.rightAlignedBlock}>
                            <input
                              type="text"
                              placeholder="Question text..."
                              value={q.text}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                                )
                              }
                              style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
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
                                style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                              />
                            )}

                            <label style={{ ...styles.subtitle, color: "#000000" }}>
                              {`Required `}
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
                            </label>
                          </div>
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
                          style={layout.uniformBtnLight}
                        >
                          + ADD QUESTION
                        </button>
                        <button
                          type="button"
                          disabled={savingSurvey}
                          onClick={() => void handleSaveSurvey("draft")}
                          style={layout.uniformBtnLight}
                        >
                          {savingSurvey ? "SAVING..." : "SAVE DRAFT"}
                        </button>
                        <button
                          type="button"
                          disabled={savingSurvey}
                          onClick={() => void handleSaveSurvey("open")}
                          style={layout.uniformBtn}
                        >
                          {savingSurvey ? "PUBLISHING..." : "PUBLISH SURVEY"}
                        </button>
                      </div>
                    </div>
                  )}

                  {surveyMode === "edit" && existingSurvey?.status === "open" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      <p style={{ ...styles.subtitle, textAlign: "right" }}>
                        This survey is currently open to students. Close it when finished collecting responses.
                      </p>
                      <div style={layout.row}>
                        <button
                          type="button"
                          disabled={savingSurvey}
                          onClick={() => void handleCloseSurvey()}
                          style={layout.uniformBtn}
                        >
                          {savingSurvey ? "CLOSING..." : "CLOSE SURVEY"}
                        </button>
                      </div>
                    </div>
                  )}

                  {surveyMode === "results" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      {existingSurvey?.status === "open" && (
                        <div style={layout.row}>
                          <button
                            type="button"
                            disabled={savingSurvey}
                            onClick={() => void handleCloseSurvey()}
                            style={layout.uniformBtn}
                          >
                            {savingSurvey ? "CLOSING..." : "CLOSE SURVEY"}
                          </button>
                        </div>
                      )}

                      {!surveyResults ? (
                        <p style={{ ...styles.subtitle, textAlign: "right" }}>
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
                            <div key={rq.questionId} style={{ marginTop: "0.75rem", textAlign: "right" }}>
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

              <div style={layout.row}>
                <button
                  type="button"
                  onClick={() => setActiveSurveyEvent(null)}
                  style={layout.uniformBtnLight}
                >
                  CLOSE SURVEY PANEL
                </button>
              </div>
            </div>
          )}

          {/* Search bar + removable active club filter chip */}
          <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
            <input
              type="search"
              aria-label="Search events or clubs"
              placeholder="Search events, clubs, or locations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
            />

            {activeClubFilter && (
              <div style={{ ...layout.row, marginTop: "0.75rem", alignItems: "center" }}>
                <span style={styles.subtitle}>Filtered by:</span>
                <span
                  style={{
                    ...styles.badge,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    fontSize: "0.85rem",
                    padding: "0.35rem 0.7rem",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveClubFilter(null)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "inherit",
                      font: "inherit",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {activeClubFilter.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${activeClubFilter.name} filter`}
                    onClick={() => setActiveClubFilter(null)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "inherit",
                      font: "inherit",
                      fontWeight: 900,
                      cursor: "pointer",
                      padding: 0,
                      lineHeight: 1,
                    }}
                  >
                    ×
                  </button>
                </span>
              </div>
            )}
          </div>

          {/* Student Event Details + Survey Form */}
          {selectedEvent && mode === "student" && (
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
                <form onSubmit={handleSubmitSurvey} style={styles.form}>
                  <h3 style={styles.title}>SURVEY: {survey.title}</h3>
                  <div style={layout.rightAlignedBlock}>
                    {survey.questions.map((q) => {
                      const currentVal = answers[q.id];
                      return (
                        <div key={q.id} style={{ ...styles.inputGroup, width: "100%", alignItems: "flex-end" }}>
                          <label style={styles.label}>
                            {q.text} {q.required ? "*" : ""}
                          </label>
                          {q.type === "text" && (
                            <input
                              type="text"
                              required={q.required}
                              value={typeof currentVal === "string" ? currentVal : ""}
                              onChange={(e) => handleSingleAnswer(q.id, e.target.value)}
                              style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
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
                  <button type="submit" disabled={submittingSurvey} style={layout.uniformBtn}>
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
                  style={layout.uniformBtnLight}
                >
                  CLOSE DETAILS
                </button>
              </div>
            </div>
          )}

          {/* Event Feed Cards */}
          <div style={layout.grid}>
            {loadingEvents ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>Loading events...</div>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>No matching events found.</div>
              </div>
            ) : (
              filteredEvents.map((event) => {
                const dateParts = formatDateParts(event.startsAt);
                return (
                  <article key={event.id} style={styles.panel}>
                    <div style={styles.cardHeaderYellow}>
                      {mode === "club" ? "MANAGED EVENT" : "UPCOMING EVENT"}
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
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <h3 style={styles.title}>{event.title}</h3>
                        <p style={styles.subtitle}>Hosted by: {event.clubName}</p>
                        {event.location && (
                          <p style={styles.subtitle}>Location: {event.location}</p>
                        )}
                      </div>
                    </div>

                    <div style={{ padding: "0 1rem 1rem 1rem", ...layout.row }}>
                      {mode === "student" ? (
                        <button
                          type="button"
                          onClick={() => void handleOpenEventDetails(event)}
                          style={{ ...layout.uniformBtn, flex: 1 }}
                        >
                          VIEW DETAILS &amp; SURVEY →
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void openEventSurveyPanel(event, "edit")}
                            style={styles.buttonDark}
                          >
                            ADD / EDIT SURVEY
                          </button>
                          <button
                            type="button"
                            onClick={() => void openEventSurveyPanel(event, "results")}
                            style={layout.uniformBtnLight}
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
                            style={layout.uniformBtnLight}
                          >
                            DELETE
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ==================== FOLLOWING TAB (STUDENT ONLY) ==================== */}
      {activeTab === "following" && mode === "student" && (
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
                placeholder="Search clubs by name or description..."
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                style={{ ...styles.input, flex: 1 }}
              />
              <button type="submit" style={layout.uniformBtn}>
                SEARCH
              </button>
            </div>
          </form>

          {inspectedClub && (
            <div style={{ ...styles.panel, padding: "1.5rem", marginBottom: "1.5rem" }}>
              <h2 style={styles.title}>{inspectedClub.name}</h2>
              <p style={styles.subtitle}>Followers: {inspectedClub.followerCount}</p>
              <p style={{ margin: "0.5rem 0 1rem 0", color: "#000000" }}>
                {inspectedClub.description || "No club description."}
              </p>
              <h3 style={{ ...styles.title, fontSize: "1rem", marginBottom: "0.5rem" }}>
                CLUB EVENTS
              </h3>
              {loadingClubEvents ? (
                <p style={styles.subtitle}>Loading club events...</p>
              ) : clubEvents.length === 0 ? (
                <p style={styles.subtitle}>No events listed for this club.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {clubEvents.map((ev) => (
                    <div
                      key={ev.id}
                      style={{
                        border: "2px solid #000000",
                        padding: "0.75rem",
                        backgroundColor: "#FAFAFA",
                      }}
                    >
                      <strong>{ev.title}</strong> — {formatDateParts(ev.startsAt).full}
                      {ev.location ? ` (${ev.location})` : ""}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ marginTop: "1rem" }}>
                <button
                  type="button"
                  onClick={() => setInspectedClub(null)}
                  style={layout.uniformBtnLight}
                >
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
                  <div style={styles.cardHeaderYellow}>
                    {club.isFollowing ? "FOLLOWING" : "CAMPUS CLUB"}
                  </div>
                  <div style={{ padding: "1rem" }}>
                    <h3 style={styles.title}>{club.name}</h3>
                    <p style={styles.subtitle}>Followers: {club.followerCount}</p>
                    <p style={{ margin: "0.5rem 0 1rem 0", color: "#000000" }}>
                      {club.description || "No description provided."}
                    </p>
                    <div style={layout.row}>
                      <button
                        type="button"
                        onClick={() => void handleOpenClub(club)}
                        style={layout.uniformBtnLight}
                      >
                        VIEW EVENTS
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleFollow(club.id)}
                        style={club.isFollowing ? layout.uniformBtnLight : layout.uniformBtn}
                      >
                        {club.isFollowing ? "UNFOLLOW" : "FOLLOW"}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* ==================== PROFILE TAB (UNIFIED CARD) ==================== */}
      {activeTab === "profile" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "1.5rem" }}>
            <h2 style={styles.title}>ACCOUNT DETAILS</h2>
            {loadingProfile ? (
              <p style={styles.subtitle}>Loading profile...</p>
            ) : (
              <div style={layout.rightAlignedBlock}>
                <p style={styles.subtitle}>Email: {profile?.user?.email ?? "N/A"}</p>
                {mode === "club" ? (
                  <>
                    <p style={styles.subtitle}>
                      Followers: {profile?.followerCount ?? followers.length} | Events:{" "}
                      {profile?.eventCount ?? events.length}
                    </p>
                    <div style={layout.spacer} />
                    <form
                      onSubmit={handleUpdateClubProfile}
                      style={{ ...styles.form, width: "100%", alignItems: "flex-end" }}
                    >
                      <label style={{ ...styles.label, width: "100%" }}>
                        CLUB NAME
                        <input
                          type="text"
                          value={editClubName}
                          onChange={(e) => setEditClubName(e.target.value)}
                          required
                          style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                        />
                      </label>
                      <div style={layout.spacer} />
                      <label style={{ ...styles.label, width: "100%" }}>
                        CLUB DESCRIPTION
                        <textarea
                          rows={3}
                          value={editClubDesc}
                          onChange={(e) => setEditClubDesc(e.target.value)}
                          style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                        />
                      </label>
                      <div style={layout.spacer} />
                      <button type="submit" disabled={savingProfile} style={layout.uniformBtn}>
                        {savingProfile ? "SAVING..." : "SAVE CLUB PROFILE"}
                      </button>
                    </form>

                    <div style={layout.spacer} />

                    <div style={{ width: "100%", textAlign: "right" }}>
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
                  </>
                ) : (
                  <>
                    <p style={styles.subtitle}>Name: {profile?.user?.name ?? "N/A"}</p>
                    <p style={styles.subtitle}>
                      Following: {profile?.followingCount ?? followedClubs.length} club(s)
                    </p>
                  </>
                )}
              </div>
            )}

            <hr style={{ border: "1px solid #000000", margin: "1.5rem 0" }} />

            <h3 style={styles.title}>CHANGE PASSWORD</h3>
            <form onSubmit={handleChangePassword} style={{ ...styles.form, marginTop: "0.75rem" }}>
              <div style={layout.rightAlignedBlock}>
                <label style={{ ...styles.label, width: "100%" }}>
                  CURRENT PASSWORD
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                  />
                </label>
                <div style={layout.spacer} />
                <label style={{ ...styles.label, width: "100%" }}>
                  NEW PASSWORD (MIN 8 CHARACTERS)
                  <input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                  />
                </label>
                <div style={layout.spacer} />
                <label style={{ ...styles.label, width: "100%" }}>
                  CONFIRM NEW PASSWORD
                  <input
                    type="password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    style={{ ...styles.input, width: "100%", boxSizing: "border-box", textAlign: "right" }}
                  />
                </label>
              </div>
              <div style={layout.spacer} />
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                <button type="button" onClick={handleLogout} style={layout.uniformBtnLight}>
                  LOG OUT
                </button>
                <button type="submit" disabled={changingPassword} style={layout.uniformBtn}>
                  {changingPassword ? "UPDATING..." : "UPDATE PASSWORD"}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}

const baseUniformBtn: CSSProperties = {
  ...styles.button,
  minHeight: "42px",
  padding: "0.55rem 1rem",
  fontSize: "0.875rem",
  lineHeight: 1.2,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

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
  uniformBtn: baseUniformBtn,
  uniformBtnLight: {
    ...baseUniformBtn,
    ...styles.buttonLight,
  },
  storyStrip: {
    display: "flex",
    gap: "0.6rem",
    overflowX: "auto",
    paddingTop: "0.5rem",
    paddingBottom: "0.25rem",
  },
  storyPill: {
    whiteSpace: "nowrap",
    borderRadius: "999px",
    minHeight: "36px",
    padding: "0.4rem 0.9rem",
    fontSize: "0.8rem",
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
  rightAlignedBlock: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    textAlign: "right",
    gap: "0.5rem",
    width: "100%",
  },
  spacer: {
    height: "0.5rem",
    width: "100%",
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
    alignItems: "center",
  },
};
