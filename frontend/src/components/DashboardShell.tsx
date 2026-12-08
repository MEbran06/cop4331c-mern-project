import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { clearSession, getSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  formatDateParts,
  toDisplayClub,
  toDisplayEvent,
  toDisplaySurvey,
  type ClubItem,
  type DashboardTab,
  type EventItem,
  type ProfileData,
  type SurveyData,
} from "../utils/dashboardHelpers";

export interface DashboardShellProps {
  heading?: string;
}

export default function DashboardShell({ heading = "WHAT'S HAPPENING" }: DashboardShellProps) {
  const navigate = useNavigate();
  const session = getSession();
  const userId = session?.id ?? "";

  const [activeTab, setActiveTab] = useState<DashboardTab>("feed");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Events & search
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [activeClubFilter, setActiveClubFilter] = useState<ClubItem | null>(null);
  const [inspectedFeedClub, setInspectedFeedClub] = useState<ClubItem | null>(null);

  // Student survey state
  const [survey, setSurvey] = useState<SurveyData | null>(null);
  const [loadingSurvey, setLoadingSurvey] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [surveyThankYou, setSurveyThankYou] = useState("");
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

  // Clubs & following state
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [clubSearch, setClubSearch] = useState("");
  const [loadingClubs, setLoadingClubs] = useState(false);
  const [inspectedClub, setInspectedClub] = useState<ClubItem | null>(null);
  const [clubEvents, setClubEvents] = useState<EventItem[]>([]);
  const [loadingClubEvents, setLoadingClubEvents] = useState(false);

  // Profile & password state
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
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
    setClubEvents(
      (Array.isArray(res.data) ? res.data : []).map((ev) => toDisplayEvent(ev, club.name))
    );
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
    void loadFeedEvents();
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

    const res = await apiFetch<null>(
      `api/events/${encodeURIComponent(selectedEvent.id)}/survey/responses`,
      {
        method: "POST",
        body: { answers: payloadAnswers },
      }
    );

    setSubmittingSurvey(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not submit survey response.");
      return;
    }

    setSurveyThankYou("Thank you! Your response has been submitted.");
    setAnswers({});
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
      if (clubs.length === 0) void loadClubs("");
    } else if (activeTab === "following") {
      void loadClubs(clubSearch);
    } else if (activeTab === "profile") {
      void loadProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, userId]);

  const followedClubs = useMemo(() => clubs.filter((c) => c.isFollowing), [clubs]);

  const filteredEvents = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
    const matchesClub =
      !activeClubFilter ||
      (activeClubFilter.id && ev.clubId === activeClubFilter.id) ||
      ev.clubName.toLowerCase() === activeClubFilter.name.toLowerCase();

    const matchesQuery =
      !term ||
      ev.title.toLowerCase().includes(term) ||
      ev.clubName.toLowerCase().includes(term) ||
      ev.location.toLowerCase().includes(term);

    return matchesClub && matchesQuery;
  });
}, [events, activeClubFilter, searchQuery]);  return (
    <div style={styles.pageContainer}>
      <header style={layout.header}>
        <div>
          <h1 style={styles.badge}>{heading}</h1>
          <p style={styles.subtitle}>
            Signed in as <strong>STUDENT</strong>
          </p>
        </div>
        <button type="button" onClick={handleLogout} style={styles.buttonDark}>
          LOG OUT
        </button>
      </header>

      <nav aria-label="Dashboard tabs" style={layout.navBar}>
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

      {/* ==================== FEED TAB ==================== */}
      {activeTab === "feed" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "0.75rem 1rem", marginBottom: "1rem" }}>
            <div style={styles.label}>FOLLOWED CLUBS</div>
            {followedClubs.length === 0 ? (
              <p style={{ ...styles.subtitle, marginTop: "0.4rem" }}>
                No followed clubs yet. Visit Following to discover clubs.
              </p>
            ) : (
              <div style={layout.storyStrip}>
                {followedClubs.map((club) => (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => {
                      setActiveTab("following");
                      void handleOpenClub(club);
                    }}
                    style={layout.storyPill}
                  >
                    {club.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
            <input
              type="search"
              aria-label="Search events or clubs"
              placeholder="Search events, clubs, or locations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
            />
          </div>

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
                <p style={styles.subtitle}>Loading survey...</p>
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
                      <div key={q.id} style={layout.alignedFieldRow}>
                        <label style={styles.label}>
                          {q.text} {q.required ? "*" : ""}
                        </label>
                        <div style={layout.rightFieldCell}>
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
                              <label key={opt} style={layout.rightChoiceLabel}>
                                <span>{opt}</span>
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
                                <label key={opt} style={layout.rightChoiceLabel}>
                                  <span>{opt}</span>
                                  <input
                                    type="checkbox"
                                    checked={selectedList.includes(opt)}
                                    onChange={(e) => handleMultiAnswer(q.id, opt, e.target.checked)}
                                  />
                                </label>
                              );
                            })}
                        </div>
                      </div>
                    );
                  })}
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" disabled={submittingSurvey} style={styles.button}>
                      {submittingSurvey ? "SUBMITTING..." : "SUBMIT SURVEY"}
                    </button>
                  </div>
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
                      <button
                        type="button"
                        onClick={() => void handleToggleFollow(club.id)}
                        style={club.isFollowing ? styles.buttonDark : styles.button}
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

      {/* ==================== PROFILE TAB ==================== */}
      {activeTab === "profile" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "1.5rem" }}>
            <h2 style={styles.title}>ACCOUNT DETAILS</h2>
            {loadingProfile ? (
              <p style={styles.subtitle}>Loading profile...</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", marginTop: "0.75rem" }}>
                <div style={layout.alignedFieldRow}>
                  <span style={styles.label}>NAME</span>
                  <span style={layout.rightValueText}>{profile?.user?.name ?? "N/A"}</span>
                </div>
                <div style={layout.alignedFieldRow}>
                  <span style={styles.label}>EMAIL</span>
                  <span style={layout.rightValueText}>{profile?.user?.email ?? "N/A"}</span>
                </div>
                <div style={layout.alignedFieldRow}>
                  <span style={styles.label}>FOLLOWING</span>
                  <span style={layout.rightValueText}>
                    {profile?.followingCount ?? followedClubs.length} club(s)
                  </span>
                </div>
              </div>
            )}

            <hr style={{ border: "1px solid #000000", margin: "1.25rem 0" }} />

            <form onSubmit={handleChangePassword} style={styles.form}>
              <h3 style={styles.title}>CHANGE PASSWORD</h3>
              <div style={layout.alignedFieldRow}>
                <label htmlFor="student-curr-pw" style={styles.label}>
                  CURRENT PASSWORD
                </label>
                <input
                  id="student-curr-pw"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>
              <div style={layout.alignedFieldRow}>
                <label htmlFor="student-new-pw" style={styles.label}>
                  NEW PASSWORD (MIN 8)
                </label>
                <input
                  id="student-new-pw"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  style={layout.rightInput}
                />
              </div>
              <div style={layout.alignedFieldRow}>
                <label htmlFor="student-confirm-pw" style={styles.label}>
                  CONFIRM PASSWORD
                </label>
                <input
                  id="student-confirm-pw"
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
  storyStrip: {
    display: "flex",
    gap: "0.6rem",
    overflowX: "auto",
    paddingTop: "0.5rem",
    paddingBottom: "0.25rem",
  },
  storyPill: {
    ...styles.buttonLight,
    whiteSpace: "nowrap",
    borderRadius: "999px",
    padding: "0.45rem 0.9rem",
    fontSize: "0.8rem",
  },
  filterRow: {
    display: "flex",
    gap: "0.75rem",
    flexWrap: "wrap",
    alignItems: "center",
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
  rightFieldCell: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "0.35rem",
    textAlign: "right",
  },
  rightChoiceLabel: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: "0.5rem",
    fontSize: "0.9rem",
    color: "#000000",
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
};
