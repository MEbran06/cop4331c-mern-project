import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import PasswordChange from "./PasswordChange";
import { apiFetch } from "../utils/api";
import { clearSession, getSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  formatDateParts,
  toDisplayClub,
  toDisplayEvent,
  type ClubItem,
  type DashboardTab,
  type EventItem,
  type FollowerItem,
  type ProfileData,
} from "../utils/dashboardHelpers";

export interface DashboardShellProps {
  mode: "student" | "club";
  heading: string;
  reloadKey?: number;
  activeClubFilter?: ClubItem | ClubItem[] | null;
  onClearClubFilter?: () => void;
  renderFeedTop?: (ctx: {
    events: EventItem[];
    clubs: ClubItem[];
    refreshEvents: () => Promise<void>;
    setBannerStatus: (msg: string) => void;
    setBannerError: (msg: string) => void;
  }) => ReactNode;
  renderFeedExtra?: (ctx: {
    events: EventItem[];
    refreshEvents: () => Promise<void>;
    setBannerStatus: (msg: string) => void;
    setBannerError: (msg: string) => void;
  }) => ReactNode;
  renderEventActions?: (
    event: EventItem,
    ctx: {
      refreshEvents: () => Promise<void>;
      setBannerStatus: (msg: string) => void;
      setBannerError: (msg: string) => void;
    }
  ) => ReactNode;
  renderProfileExtra?: (ctx: {
    profile: ProfileData | null;
    followers: FollowerItem[];
    loadingFollowers: boolean;
    eventsCount: number;
    refreshProfile: () => Promise<void>;
    setBannerStatus: (msg: string) => void;
    setBannerError: (msg: string) => void;
  }) => ReactNode;
}

function extractEventList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.events)) return obj.events;
    if (Array.isArray(obj.data)) return obj.data;
  }
  return [];
}

async function fetchEventsForMode(
  mode: "student" | "club",
  userId: string,
  fallbackClubName: string
): Promise<{ ok: boolean; events: EventItem[]; error?: string }> {
  if (mode === "club") {
    const [upcomingRes, pastRes] = await Promise.all([
      apiFetch<unknown>(
        `api/clubs/${encodeURIComponent(userId)}/managed-events?when=upcoming&limit=50&skip=0`
      ),
      apiFetch<unknown>(
        `api/clubs/${encodeURIComponent(userId)}/managed-events?when=past&limit=50&skip=0`
      ),
    ]);

    if (!upcomingRes.ok && !pastRes.ok) {
      return {
        ok: false,
        events: [],
        error: upcomingRes.error ?? pastRes.error ?? "Failed to load managed events.",
      };
    }

    const combined = [
      ...extractEventList(upcomingRes.data),
      ...extractEventList(pastRes.data),
    ].map((ev) => toDisplayEvent(ev, fallbackClubName));

    const seen = new Set<string>();
    const unique = combined.filter((ev) => {
      if (!ev.id) return true;
      if (seen.has(ev.id)) return false;
      seen.add(ev.id);
      return true;
    });

    return { ok: true, events: unique };
  }

  const res = await apiFetch<unknown>("api/events/feed");
  if (!res.ok) {
    return { ok: false, events: [], error: res.error ?? "Failed to load event feed." };
  }
  return { ok: true, events: extractEventList(res.data).map((ev) => toDisplayEvent(ev)) };
}

async function fetchClubsList(
  query: string
): Promise<{ ok: boolean; clubs: ClubItem[]; error?: string }> {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  const qs = params.toString() ? `?${params.toString()}` : "";

  const res = await apiFetch<{ clubs?: unknown[] }>(`api/clubs${qs}`);
  if (!res.ok) {
    return { ok: false, clubs: [], error: res.error ?? "Failed to load clubs." };
  }
  const rawClubs = Array.isArray(res.data?.clubs) ? res.data.clubs : [];
  return { ok: true, clubs: rawClubs.map(toDisplayClub) };
}

export default function DashboardShell({
  mode,
  heading,
  reloadKey = 0,
  activeClubFilter = null,
  onClearClubFilter,
  renderFeedTop,
  renderFeedExtra,
  renderEventActions,
  renderProfileExtra,
}: DashboardShellProps) {
  const navigate = useNavigate();
  const session = getSession();
  const userId = session?.id ?? "";

  const availableTabs: DashboardTab[] =
    mode === "club" ? ["feed", "profile"] : ["feed", "following", "profile"];

  const [activeTab, setActiveTab] = useState<DashboardTab>("feed");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Events & search
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Student Following tab state
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [clubSearch, setClubSearch] = useState("");
  const [loadingClubs, setLoadingClubs] = useState(false);
  const [inspectedClub, setInspectedClub] = useState<ClubItem | null>(null);
  const [clubEvents, setClubEvents] = useState<EventItem[]>([]);
  const [loadingClubEvents, setLoadingClubEvents] = useState(false);

  // Profile & password state
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [followers, setFollowers] = useState<FollowerItem[]>([]);
  const [loadingFollowers, setLoadingFollowers] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);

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

    const fallbackName = String(profile?.user?.name || "Your Club");
    const result = await fetchEventsForMode(mode, userId, fallbackName);
    setLoadingEvents(false);

    if (!result.ok) {
      setErrorMsg(result.error ?? "Failed to load events.");
      return;
    }
    setEvents(result.events);
  }

  async function loadClubs(query = "") {
    if (!session) {
      navigate("/");
      return;
    }
    setLoadingClubs(true);
    setErrorMsg("");

    const result = await fetchClubsList(query);
    setLoadingClubs(false);

    if (!result.ok) {
      setErrorMsg(result.error ?? "Failed to load clubs.");
      return;
    }
    setClubs(result.clubs);
  }

  async function handleOpenClub(club: ClubItem) {
    setInspectedClub(club);
    setLoadingClubEvents(true);
    setErrorMsg("");

    const res = await apiFetch<unknown>(`api/clubs/${encodeURIComponent(club.id)}/events`);
    setLoadingClubEvents(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to load club events.");
      return;
    }
    setClubEvents(extractEventList(res.data).map((ev) => toDisplayEvent(ev, club.name)));
  }

  const selectedClubs = useMemo(() => {
    if (!activeClubFilter) return [];
    return Array.isArray(activeClubFilter) ? activeClubFilter : [activeClubFilter];
  }, [activeClubFilter]);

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

    const { isFollowing, followerCount } = res.data;
    setClubs((prev) =>
      prev.map((c) => (c.id === clubId ? { ...c, isFollowing, followerCount } : c))
    );
    setInspectedClub((prev) =>
      prev && prev.id === clubId ? { ...prev, isFollowing, followerCount } : prev
    );
    if (!isFollowing && selectedClubs.some((c) => c.id === clubId)) {
      onClearClubFilter?.();
    }
    setStatusMsg(isFollowing ? "Followed club." : "Unfollowed club.");
    void loadFeedEvents();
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
    if (mode === "club") {
      void loadFollowers();
    }
  }

  useEffect(() => {
    if (!session) {
      navigate("/");
      return;
    }
    void loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, mode]);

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
  }, [activeTab, userId, mode, reloadKey]);

  const filteredEvents = useMemo(() => {
    const term = String(searchQuery ?? "").trim().toLowerCase();

    return events.filter((ev) => {
      const title = String(ev?.title ?? "");
      const clubName = String(ev?.clubName ?? "");
      const location = String(ev?.location ?? "");
      const evClubId = String(ev?.clubId ?? "");

      const matchesClub =
        selectedClubs.length === 0 ||
        selectedClubs.some((club) => {
          const filterName = String(club?.name ?? "").toLowerCase();
          return (
            (Boolean(club.id) && evClubId === club.id) ||
            (Boolean(filterName) && clubName.toLowerCase() === filterName)
          );
        });

      const matchesQuery =
        !term ||
        title.toLowerCase().includes(term) ||
        clubName.toLowerCase().includes(term) ||
        location.toLowerCase().includes(term);

      return matchesClub && matchesQuery;
    });
  }, [events, selectedClubs, searchQuery]);

  const followedClubs = useMemo(() => clubs.filter((c) => c.isFollowing), [clubs]);
  const signedInName =
    String(profile?.user?.name ?? "").trim() || String(mode ?? "user").toUpperCase();

  const slotCtx = {
    events,
    clubs,
    refreshEvents: loadFeedEvents,
    setBannerStatus: setStatusMsg,
    setBannerError: setErrorMsg,
  };

  return (
    <div style={styles.pageContainer}>
      <header style={dashboardLayout.header}>
        <div>
          <h1 style={styles.badge}>{String(heading ?? "DASHBOARD")}</h1>
          <div style={{ marginTop: "0.45rem" }}>
            <span
              style={{
                ...styles.badge,
                display: "inline-block",
                fontSize: "0.85rem",
                padding: "0.3rem 0.65rem",
              }}
            >
              SIGNED IN {signedInName}
            </span>
          </div>
        </div>
        <button type="button" onClick={handleLogout} style={dashboardLayout.uniformBtn}>
          LOG OUT
        </button>
      </header>

      <nav aria-label="Dashboard tabs" style={dashboardLayout.navBar}>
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
                ...(active ? dashboardLayout.uniformBtn : dashboardLayout.uniformBtnLight),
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

      {activeTab === "feed" && (
        <section style={styles.sectionWidth}>
          {renderFeedTop?.(slotCtx)}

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

          {renderFeedExtra?.(slotCtx)}

          <div style={dashboardLayout.grid}>
            {loadingEvents ? (
              <div style={styles.panel}>
                <div style={dashboardLayout.cardBody}>Loading events...</div>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div style={styles.panel}>
                <div style={dashboardLayout.cardBody}>No matching events found.</div>
              </div>
            ) : (
              filteredEvents.map((event) => {
                const dateParts = formatDateParts(event.startsAt);
                return (
                  <article key={event.id} style={styles.panel}>
                    <div style={styles.cardHeaderYellow}>
                      {mode === "club" ? "MANAGED EVENT" : "UPCOMING EVENT"}
                    </div>
                    <div style={dashboardLayout.cardBody}>
                      <div style={dashboardLayout.dateBlock}>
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

                    {renderEventActions && (
                      <div style={{ padding: "0 1rem 1rem 1rem", ...dashboardLayout.row }}>
                        {renderEventActions(event, slotCtx)}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {activeTab === "following" && mode === "student" && (
        <section style={styles.sectionWidth}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadClubs(clubSearch);
            }}
            style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}
          >
            <div style={dashboardLayout.filterRow}>
              <input
                type="search"
                placeholder="Search clubs by name or description..."
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                style={{ ...styles.input, flex: 1 }}
              />
              <button type="submit" style={dashboardLayout.uniformBtn}>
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
                  style={dashboardLayout.uniformBtnLight}
                >
                  CLOSE CLUB
                </button>
              </div>
            </div>
          )}

          <div style={dashboardLayout.grid}>
            {loadingClubs ? (
              <div style={styles.panel}>
                <div style={dashboardLayout.cardBody}>Loading clubs...</div>
              </div>
            ) : clubs.length === 0 ? (
              <div style={styles.panel}>
                <div style={dashboardLayout.cardBody}>No clubs found.</div>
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
                    <div style={dashboardLayout.row}>
                      <button
                        type="button"
                        onClick={() => void handleOpenClub(club)}
                        style={dashboardLayout.uniformBtnLight}
                      >
                        VIEW EVENTS
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleFollow(club.id)}
                        style={
                          club.isFollowing
                            ? dashboardLayout.uniformBtnLight
                            : dashboardLayout.uniformBtn
                        }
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

      {activeTab === "profile" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "1.5rem", textAlign: "left" }}>
            <h2 style={{ ...styles.title, textAlign: "left" }}>ACCOUNT DETAILS</h2>
            {loadingProfile ? (
              <p style={{ ...styles.subtitle, textAlign: "left" }}>Loading profile...</p>
            ) : (
              <div style={dashboardLayout.leftAlignedBlock}>
                <p style={{ ...styles.subtitle, textAlign: "left" }}>
                  Email: {profile?.user?.email ?? "N/A"}
                </p>
                {mode === "student" && (
                  <>
                    <p style={{ ...styles.subtitle, textAlign: "left" }}>
                      Name: {profile?.user?.name ?? "N/A"}
                    </p>
                    <p style={{ ...styles.subtitle, textAlign: "left" }}>
                      Following: {profile?.followingCount ?? followedClubs.length} club(s)
                    </p>
                  </>
                )}
              </div>
            )}

            {renderProfileExtra?.({
              profile,
              followers,
              loadingFollowers,
              eventsCount: events.length,
              refreshProfile: loadProfile,
              setBannerStatus: setStatusMsg,
              setBannerError: setErrorMsg,
            })}

            <hr style={{ border: "1px solid #000000", margin: "1.5rem 0" }} />

            <h3 style={{ ...styles.title, textAlign: "left" }}>CHANGE PASSWORD</h3>
            <PasswordChange
              topFields={
                <>
                  <label style={{ ...styles.label, width: "100%", textAlign: "left" }}>
                    CURRENT PASSWORD
                    <div style={{ position: "relative", width: "100%", marginTop: "0.25rem" }}>
                      <button
                        type="button"
                        aria-label="Hold to preview current password"
                        title="Hold to preview current password"
                        onMouseDown={() => setShowCurrentPassword(true)}
                        onMouseUp={() => setShowCurrentPassword(false)}
                        onMouseLeave={() => setShowCurrentPassword(false)}
                        onTouchStart={() => setShowCurrentPassword(true)}
                        onTouchEnd={() => setShowCurrentPassword(false)}
                        onBlur={() => setShowCurrentPassword(false)}
                        style={{
                          position: "absolute",
                          left: "0.5rem",
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "#FFFFFF",
                          border: "2px solid #000000",
                          cursor: "pointer",
                          padding: "0.2rem 0.45rem",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          lineHeight: 1,
                        }}
                      >
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#000000"
                          strokeWidth="2.25"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>

                      <input
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                        style={{
                          ...styles.input,
                          width: "100%",
                          boxSizing: "border-box",
                          textAlign: "left",
                          paddingLeft: "2.75rem",
                        }}
                      />
                    </div>
                  </label>
                  <div style={dashboardLayout.spacer} />
                </>
              }
              onValidationError={(msg) => setErrorMsg(msg)}
              onSubmitPasswords={async ({ newPassword: nextPwd }) => {
                clearBanners();
                const res = await apiFetch<null>("api/users/password", {
                  method: "PATCH",
                  body: { currentPassword, newPassword: nextPwd },
                });
                if (!res.ok) {
                  setErrorMsg(res.error ?? "Could not change password.");
                  return false;
                }
                setCurrentPassword("");
                setShowCurrentPassword(false);
                setStatusMsg("Password updated successfully.");
                return true;
              }}
              leftAction={
                <button
                  type="button"
                  onClick={handleLogout}
                  style={dashboardLayout.uniformBtnLight}
                >
                  LOG OUT
                </button>
              }
            />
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

export const dashboardLayout: Record<string, CSSProperties> = {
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
  leftAlignedBlock: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    textAlign: "left",
    gap: "0.5rem",
    width: "100%",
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
```[cite: 11, 12, 14]
