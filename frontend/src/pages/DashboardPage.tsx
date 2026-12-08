import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { clearSession, getSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";

type TabKey = "feed" | "following" | "profile";
type ProfileSection = "settings" | "password";

interface EventItem {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string;
  description: string;
  clubId: string;
  clubName: string;
}

interface ClubItem {
  id: string;
  name: string;
  description: string;
  followerCount: number;
  isFollowing: boolean;
}

interface FollowerItem {
  id: string;
  name: string;
  followedAt: string;
}

interface SurveyQuestion {
  id: string;
  text: string;
  type: "text" | "single_choice" | "multiple_choice";
  options: string[];
  required: boolean;
}

interface SurveyData {
  id: string;
  title: string;
  status: "draft" | "open" | "closed";
  questions: SurveyQuestion[];
}

interface ProfileData {
  role: "student" | "club";
  user: {
    id?: string;
    _id?: string;
    name?: string;
    email?: string;
    description?: string;
  };
  followingCount?: number;
  following?: Array<{
    _id?: string;
    id?: string;
    name?: string;
    description?: string;
  }>;
  followerCount?: number;
  eventCount?: number;
}

function toIdString(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    return String(obj.id ?? obj._id ?? "");
  }
  return String(val);
}

function toDisplayEvent(raw: unknown): EventItem {
  const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const clubObj = item.club && typeof item.club === "object" ? (item.club as Record<string, unknown>) : {};

  return {
    id: toIdString(item.id ?? item._id),
    title: typeof item.title === "string" ? item.title : "Untitled Event",
    startsAt: typeof item.startsAt === "string" ? item.startsAt : new Date().toISOString(),
    endsAt: typeof item.endsAt === "string" ? item.endsAt : new Date().toISOString(),
    location: typeof item.location === "string" ? item.location : "",
    description: typeof item.description === "string" ? item.description : "",
    clubId: toIdString(item.clubId ?? item.club),
    clubName:
      typeof item.clubName === "string"
        ? item.clubName
        : typeof clubObj.name === "string"
          ? clubObj.name
          : "Club Event",
  };
}

function toDisplayClub(raw: unknown): ClubItem {
  const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    id: toIdString(item.id ?? item._id),
    name: typeof item.name === "string" ? item.name : "Unnamed Club",
    description: typeof item.description === "string" ? item.description : "",
    followerCount: typeof item.followerCount === "number" ? item.followerCount : 0,
    isFollowing: Boolean(item.isFollowing),
  };
}

function toDisplaySurvey(raw: unknown): SurveyData | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const rawQuestions = Array.isArray(item.questions) ? item.questions : [];
  const questions: SurveyQuestion[] = rawQuestions
    .filter((q) => q && typeof q === "object")
    .map((q) => {
      const qObj = q as Record<string, unknown>;
      const rawType = qObj.type;
      const type: SurveyQuestion["type"] =
        rawType === "single_choice" || rawType === "multiple_choice" ? rawType : "text";
      return {
        id: toIdString(qObj.id ?? qObj._id),
        text: typeof qObj.text === "string" ? qObj.text : "",
        type,
        options: Array.isArray(qObj.options) ? qObj.options.map(String) : [],
        required: Boolean(qObj.required),
      };
    });

  const rawStatus = item.status;
  const status: SurveyData["status"] =
    rawStatus === "draft" || rawStatus === "open" || rawStatus === "closed" ? rawStatus : "closed";

  return {
    id: toIdString(item.id ?? item._id),
    title: typeof item.title === "string" ? item.title : "Event Survey",
    status,
    questions,
  };
}

function formatDateParts(isoString: string): { day: string; month: string; full: string } {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { day: "--", month: "---", full: "Date TBD" };
  }
  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: date.toLocaleString("en-US", { month: "short" }).toUpperCase(),
    full: date.toLocaleString(),
  };
}

function toDatetimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const session = getSession();
  const userRole = session?.role ?? "student";
  const userId = session?.id ?? "";

  const [activeTab, setActiveTab] = useState<TabKey>("feed");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Feed / Events state
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [clubFilter, setClubFilter] = useState("ALL");
  const [searchFilter, setSearchFilter] = useState("");

  // Event detail + survey state
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [survey, setSurvey] = useState<SurveyData | null>(null);
  const [loadingSurvey, setLoadingSurvey] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [surveyThankYou, setSurveyThankYou] = useState("");
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

  // Club event create/edit state
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [savingEvent, setSavingEvent] = useState(false);

  // Following / Clubs state
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [clubSearch, setClubSearch] = useState("");
  const [loadingClubs, setLoadingClubs] = useState(false);
  const [inspectedClub, setInspectedClub] = useState<ClubItem | null>(null);
  const [clubEvents, setClubEvents] = useState<EventItem[]>([]);
  const [loadingClubEvents, setLoadingClubEvents] = useState(false);

  // Profile state
  const [profileSection, setProfileSection] = useState<ProfileSection>("settings");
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

  async function loadFeedEvents() {
    if (!session) {
      navigate("/");
      return;
    }
    setLoadingEvents(true);
    setErrorMsg("");

    if (userRole === "club") {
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
      setEvents(list.map(toDisplayEvent));
      return;
    }

    const res = await apiFetch<unknown[]>("api/events/feed");
    setLoadingEvents(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load event feed.");
      return;
    }
    setEvents((Array.isArray(res.data) ? res.data : []).map(toDisplayEvent));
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
    setClubEvents((Array.isArray(res.data) ? res.data : []).map(toDisplayEvent));
  }

  async function handleToggleFollow(clubId: string) {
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
    setStatusMsg(res.data.isFollowing ? "Followed club." : "Unfollowed club.");
    if (userRole === "student") {
      void loadFeedEvents();
    }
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
      const parsed = toDisplaySurvey(res.data);
      setSurvey(parsed);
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

    setSurveyThankYou("Thank you! Your survey response has been submitted.");
    setAnswers({});
  }

  function openCreateEventForm() {
    clearBanners();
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
    setStatusMsg("Event deleted.");
    await loadFeedEvents();
  }

  async function loadFollowers() {
    if (userRole !== "club" || !userId) return;
    setLoadingFollowers(true);
    const res = await apiFetch<{ followers?: FollowerItem[]; total?: number }>(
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
    setEditClubName(res.data.user?.name ?? "");
    setEditClubDesc(res.data.user?.description ?? "");

    if (res.data.role === "club") {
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
    } else if (activeTab === "following") {
      void loadClubs(clubSearch);
    } else if (activeTab === "profile") {
      void loadProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, userId, userRole]);

  const followedClubs = useMemo(
    () => clubs.filter((c) => c.isFollowing),
    [clubs]
  );

  const clubFilterOptions = useMemo(() => {
    const names = new Set<string>();
    for (const ev of events) {
      if (ev.clubName) names.add(ev.clubName);
    }
    return ["ALL", ...Array.from(names)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const term = searchFilter.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesClub = clubFilter === "ALL" || ev.clubName === clubFilter;
      const matchesQuery =
        !term ||
        ev.title.toLowerCase().includes(term) ||
        ev.clubName.toLowerCase().includes(term) ||
        ev.location.toLowerCase().includes(term);
      return matchesClub && matchesQuery;
    });
  }, [events, clubFilter, searchFilter]);

  return (
    <div style={styles.pageContainer}>
      <header style={layout.header}>
        <div>
          <h1 style={styles.badge}>WHAT&apos;S HAPPENING</h1>
          <p style={styles.subtitle}>
            Signed in as <strong>{userRole.toUpperCase()}</strong>
          </p>
        </div>
        <button type="button" onClick={handleLogout} style={styles.buttonDark}>
          LOG OUT
        </button>
      </header>

      <nav aria-label="Dashboard sections" style={layout.navBar}>
        {(["feed", "following", "profile"] as TabKey[]).map((tab) => {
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

      {/* ==================== TAB 1: FEED ==================== */}
      {activeTab === "feed" && (
        <section style={styles.sectionWidth}>
          {userRole === "student" && followedClubs.length > 0 && (
            <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
              <div style={styles.label}>FOLLOWED CLUBS</div>
              <div style={{ ...layout.row, marginTop: "0.5rem" }}>
                {followedClubs.map((club) => (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setClubFilter(club.name)}
                    style={{
                      ...(clubFilter === club.name ? styles.button : styles.buttonLight),
                      padding: "0.4rem 0.75rem",
                      fontSize: "0.8rem",
                    }}
                  >
                    {club.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {userRole === "club" && (
            <div style={{ ...styles.darkPanel, marginBottom: "1rem" }}>
              <h2 style={{ ...styles.title, color: "#FFCC00", marginBottom: "0.5rem" }}>
                CLUB MANAGEMENT
              </h2>
              <p style={{ margin: "0 0 1rem 0" }}>
                Create, edit, or delete upcoming events for your club.
              </p>
              <button type="button" onClick={openCreateEventForm} style={styles.buttonLight}>
                + CREATE NEW EVENT
              </button>
            </div>
          )}

          {showEventForm && userRole === "club" && (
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

          {/* Filter & Search Bar */}
          <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
            <div style={layout.filterRow}>
              <input
                type="search"
                placeholder="Search events or locations..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                style={{ ...styles.input, flex: 1, minWidth: "180px" }}
              />
              <select
                aria-label="Filter events by club"
                value={clubFilter}
                onChange={(e) => setClubFilter(e.target.value)}
                style={styles.input}
              >
                {clubFilterOptions.map((name) => (
                  <option key={name} value={name}>
                    {name === "ALL" ? "All Clubs" : name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Selected Event Details + Survey */}
          {selectedEvent && (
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
                <p style={styles.subtitle}>Checking event survey...</p>
              ) : surveyThankYou ? (
                <div style={{ ...styles.banner, backgroundColor: "#E6F4EA", marginBottom: "1rem" }}>
                  {surveyThankYou}
                </div>
              ) : survey && survey.status === "open" ? (
                <form onSubmit={handleSubmitSurvey} style={styles.form}>
                  <h3 style={styles.title}>SURVEY: {survey.title}</h3>
                  {survey.questions.map((q) => {
                    const currentVal = answers[q.id];
                    return (
                      <div key={q.id} style={styles.inputGroup}>
                        <label style={styles.label}>
                          {q.text} {q.required ? "*" : ""}
                        </label>
                        {q.type === "text" && (
                          <input
                            type="text"
                            required={q.required}
                            value={typeof currentVal === "string" ? currentVal : ""}
                            onChange={(e) => handleSingleAnswer(q.id, e.target.value)}
                            style={styles.input}
                          />
                        )}
                        {q.type === "single_choice" &&
                          q.options.map((opt) => (
                            <label key={opt} style={{ ...styles.subtitle, color: "#000000" }}>
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                value={opt}
                                checked={currentVal === opt}
                                onChange={() => handleSingleAnswer(q.id, opt)}
                              />{" "}
                              {opt}
                            </label>
                          ))}
                        {q.type === "multiple_choice" &&
                          q.options.map((opt) => {
                            const selectedList = Array.isArray(currentVal) ? currentVal : [];
                            return (
                              <label key={opt} style={{ ...styles.subtitle, color: "#000000" }}>
                                <input
                                  type="checkbox"
                                  checked={selectedList.includes(opt)}
                                  onChange={(e) => handleMultiAnswer(q.id, opt, e.target.checked)}
                                />{" "}
                                {opt}
                              </label>
                            );
                          })}
                      </div>
                    );
                  })}
                  <button type="submit" disabled={submittingSurvey} style={styles.button}>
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
                  style={styles.buttonLight}
                >
                  CLOSE DETAILS
                </button>
              </div>
            </div>
          )}

          {/* Events List */}
          <div style={layout.grid}>
            {loadingEvents ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>Loading events...</div>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div style={styles.panel}>
                <div style={layout.cardBody}>
                  {userRole === "club"
                    ? "No upcoming events found."
                    : "No matching events in your feed. Follow clubs in the Following tab to see events."}
                </div>
              </div>
            ) : (
              filteredEvents.map((event) => {
                const dateParts = formatDateParts(event.startsAt);
                return (
                  <article key={event.id} style={styles.panel}>
                    <div style={styles.cardHeaderYellow}>UPCOMING EVENT</div>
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
                      <button
                        type="button"
                        onClick={() => void handleOpenEventDetails(event)}
                        style={{ ...styles.button, flex: 1 }}
                      >
                        VIEW DETAILS &amp; SURVEY →
                      </button>
                      {userRole === "club" && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditEventForm(event)}
                            style={styles.buttonDark}
                          >
                            EDIT
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteEvent(event.id)}
                            style={styles.buttonLight}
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

      {/* ==================== TAB 2: FOLLOWING ==================== */}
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
                placeholder="Search clubs by name or description..."
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                style={{ ...styles.input, flex: 1 }}
              />
              <button type="submit" style={styles.button}>
                SEARCH
              </button>
            </div>
          </form>

          {userRole === "student" && (
            <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
              <h2 style={styles.title}>FOLLOWED CLUBS ({followedClubs.length})</h2>
              {followedClubs.length === 0 ? (
                <p style={styles.subtitle}>You aren&apos;t following any clubs yet.</p>
              ) : (
                <div style={{ ...layout.row, marginTop: "0.5rem" }}>
                  {followedClubs.map((club) => (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => void handleOpenClub(club)}
                      style={styles.buttonLight}
                    >
                      {club.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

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
                      style={{ border: "2px solid #000000", padding: "0.75rem", backgroundColor: "#FAFAFA" }}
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
                  style={styles.buttonLight}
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
                        style={styles.buttonLight}
                      >
                        VIEW EVENTS
                      </button>
                      {userRole === "student" && (
                        <button
                          type="button"
                          onClick={() => void handleToggleFollow(club.id)}
                          style={club.isFollowing ? styles.buttonDark : styles.button}
                        >
                          {club.isFollowing ? "UNFOLLOW" : "FOLLOW"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* ==================== TAB 3: PROFILE ==================== */}
      {activeTab === "profile" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...layout.row, marginBottom: "1rem" }}>
            <button
              type="button"
              onClick={() => {
                clearBanners();
                setProfileSection("settings");
              }}
              style={profileSection === "settings" ? styles.button : styles.buttonLight}
            >
              PROFILE &amp; SETTINGS
            </button>
            <button
              type="button"
              onClick={() => {
                clearBanners();
                setProfileSection("password");
              }}
              style={profileSection === "password" ? styles.button : styles.buttonLight}
            >
              CHANGE PASSWORD
            </button>
          </div>

          {loadingProfile ? (
            <div style={styles.panel}>
              <div style={layout.cardBody}>Loading profile...</div>
            </div>
          ) : profileSection === "settings" ? (
            <div style={{ ...styles.panel, padding: "1.5rem" }}>
              <h2 style={styles.title}>ACCOUNT DETAILS</h2>
              <p style={styles.subtitle}>Name: {profile?.user?.name ?? "N/A"}</p>
              <p style={styles.subtitle}>Email: {profile?.user?.email ?? "N/A"}</p>
              <p style={styles.subtitle}>Role: {profile?.role ?? userRole}</p>

              {profile?.role === "club" ? (
                <>
                  <p style={styles.subtitle}>
                    Followers: {profile.followerCount ?? 0} | Events: {profile.eventCount ?? 0}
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
              ) : (
                <div style={{ marginTop: "1rem" }}>
                  <p style={styles.subtitle}>
                    Following {profile?.followingCount ?? 0} club(s)
                  </p>
                </div>
              )}

              <div style={{ marginTop: "1.5rem" }}>
                <button type="button" onClick={handleLogout} style={styles.buttonDark}>
                  LOG OUT
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleChangePassword} style={{ ...styles.panel, ...layout.formCard }}>
              <h2 style={styles.title}>CHANGE PASSWORD</h2>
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
          )}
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

