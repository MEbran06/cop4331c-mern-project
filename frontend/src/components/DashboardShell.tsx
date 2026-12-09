import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import PasswordChange, { EyeballPasswordInput } from "./PasswordChange";
import { apiFetch } from "../utils/api";
import { clearStoredSession } from "../utils/auth";
import { retroStyles as styles } from "../utils/retroStyles";
import {
  formatDateParts,
  normalizeClub,
  normalizeEvent,
  normalizeProfile,
  type ClubItem,
  type EventItem,
  type ProfileData,
} from "../utils/dashboardHelpers";

export const dashboardLayout: Record<string, CSSProperties> = {
  header: {
    width: "100%",
    maxWidth: "600px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "0.75rem",
    marginBottom: "1rem",
  },
  nav: {
    width: "100%",
    maxWidth: "600px",
    display: "flex",
    gap: "0.5rem",
    flexWrap: "wrap",
    marginBottom: "1.25rem",
  },
  row: {
    display: "flex",
    gap: "0.75rem",
    flexWrap: "wrap",
    alignItems: "center",
  },
  uniformBtn: {
    ...styles.button,
    minHeight: "42px",
    padding: "0.6rem 1.1rem",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "0.85rem",
    boxSizing: "border-box",
  },
  uniformBtnLight: {
    ...styles.buttonLight,
    minHeight: "42px",
    padding: "0.6rem 1.1rem",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "0.85rem",
    boxSizing: "border-box",
  },
  uniformBtnDark: {
    ...styles.buttonDark,
    minHeight: "42px",
    padding: "0.6rem 1.1rem",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "0.85rem",
    boxSizing: "border-box",
  },
  storyStrip: {
    display: "flex",
    gap: "0.6rem",
    overflowX: "auto",
    paddingBottom: "0.35rem",
    marginTop: "0.5rem",
  },
  storyPill: {
    flex: "0 0 auto",
    maxWidth: "160px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  rightAlignedBlock: {
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    textAlign: "right",
  },
  leftAlignedBlock: {
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    textAlign: "left",
  },
  spacer: {
    height: "0.6rem",
  },
};

export interface FeedContext {
  events: EventItem[];
  clubs: ClubItem[];
  profile: ProfileData | null;
  refreshEvents: () => Promise<void>;
  setBannerStatus: (msg: string) => void;
  setBannerError: (msg: string) => void;
}

export interface ProfileContext {
  profile: ProfileData | null;
  eventsCount: number;
  refreshProfile: () => Promise<void>;
  setBannerStatus: (msg: string) => void;
  setBannerError: (msg: string) => void;
}

export interface DashboardShellProps {
  mode: "student" | "club";
  heading: string;
  reloadKey?: number;
  activeClubFilter?: ClubItem | ClubItem[] | null;
  onClearClubFilter?: () => void;
  renderFeedTop?: (ctx: FeedContext) => ReactNode;
  renderFeedExtra?: (ctx: FeedContext) => ReactNode;
  renderEventActions?: (event: EventItem, ctx: FeedContext) => ReactNode;
  renderProfileExtra?: (ctx: ProfileContext) => ReactNode;
}

export default function DashboardShell({
  mode,
  heading,
  reloadKey = 0,
  activeClubFilter = null,
  renderFeedTop,
  renderFeedExtra,
  renderEventActions,
  renderProfileExtra,
}: DashboardShellProps) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"feed" | "following" | "profile">("feed");

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [clubs, setClubs] = useState<ClubItem[]>([]);

  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingClubs, setLoadingClubs] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [clubSearch, setClubSearch] = useState("");
  const [selectedClub, setSelectedClub] = useState<ClubItem | null>(null);

  const [bannerStatus, setBannerStatus] = useState("");
  const [bannerError, setBannerError] = useState("");

  // Club profile edit state
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");

  const fetchEvents = useCallback(async () => {
    setLoadingEvents(true);
    const res = await apiFetch<unknown[]>("api/events");
    setLoadingEvents(false);

    if (!res.ok) {
      setBannerError(res.error ?? "Failed to load events.");
      setEvents([]);
      return;
    }

    const list = Array.isArray(res.data)
      ? res.data
          .map(normalizeEvent)
          .filter((ev): ev is EventItem => ev !== null && Boolean(ev.id))
      : [];
    setEvents(list);
  }, []);

  const fetchClubs = useCallback(async (query = "") => {
    setLoadingClubs(true);
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    const res = await apiFetch<unknown[]>(`api/clubs${qs}`);
    setLoadingClubs(false);

    if (!res.ok) {
      setBannerError(res.error ?? "Failed to load clubs.");
      setClubs([]);
      return;
    }

    const list = Array.isArray(res.data)
      ? res.data
          .map(normalizeClub)
          .filter((club): club is ClubItem => club !== null && Boolean(club.id))
      : [];
    setClubs(list);
  }, []);

  const fetchProfile = useCallback(async () => {
    setLoadingProfile(true);
    const res = await apiFetch<unknown>("api/users/profile");
    setLoadingProfile(false);

    if (!res.ok) {
      setBannerError(res.error ?? "Failed to load profile.");
      return;
    }

    const normalized = normalizeProfile(res.data);
    setProfile(normalized);
    if (normalized) {
      setEditName(normalized.name);
      setEditDescription(normalized.description);
    }
  }, []);

  useEffect(() => {
    void fetchEvents();
    void fetchProfile();
    if (mode === "student") {
      void fetchClubs();
    }
  }, [mode, reloadKey, fetchEvents, fetchProfile, fetchClubs]);

  useEffect(() => {
    if (activeTab === "following" && mode === "student") {
      void fetchClubs(clubSearch);
    }
  }, [activeTab, mode, clubSearch, fetchClubs]);

  const selectedClubs = useMemo(() => {
    if (!activeClubFilter) return [];
    return Array.isArray(activeClubFilter) ? activeClubFilter : [activeClubFilter];
  }, [activeClubFilter]);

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

  async function handleToggleFollow(club: ClubItem) {
    setBannerError("");
    setBannerStatus("");

    const res = await apiFetch<{ clubId: string; isFollowing: boolean; followerCount: number }>(
      `api/clubs/${encodeURIComponent(club.id)}/follow`,
      { method: "POST" }
    );

    if (!res.ok) {
      setBannerError(res.error ?? "Could not update follow status.");
      return;
    }

    const updated: ClubItem = {
      ...club,
      isFollowing: res.data.isFollowing,
      followerCount: res.data.followerCount,
    };

    setClubs((prev) => prev.map((c) => (c.id === club.id ? updated : c)));
    if (selectedClub?.id === club.id) {
      setSelectedClub(updated);
    }

    setBannerStatus(res.data.isFollowing ? `Following ${club.name}.` : `Unfollowed ${club.name}.`);
    await Promise.all([fetchEvents(), fetchProfile()]);
  }

  async function handleInspectClub(club: ClubItem) {
    setSelectedClub(club);
    const res = await apiFetch<unknown>(`api/clubs/${encodeURIComponent(club.id)}`);
    if (res.ok && res.data) {
      const detailed = normalizeClub(res.data);
      if (detailed) {
        setSelectedClub(detailed);
      }
    }
  }

  async function handleSaveClubProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBannerError("");
    setBannerStatus("");

    const trimmedName = editName.trim();
    if (!trimmedName) {
      setBannerError("Club name cannot be empty.");
      return;
    }

    setSavingProfile(true);
    const res = await apiFetch<unknown>("api/users/profile", {
      method: "PATCH",
      body: {
        name: trimmedName,
        description: editDescription.trim(),
      },
    });
    setSavingProfile(false);

    if (!res.ok) {
      setBannerError(res.error ?? "Failed to update club profile.");
      return;
    }

    setBannerStatus("Club profile updated.");
    await Promise.all([fetchProfile(), fetchEvents()]);
  }

  async function handleUpdatePassword({ newPassword }: { newPassword: string }): Promise<boolean> {
    setBannerError("");
    setBannerStatus("");

    if (!currentPassword) {
      setBannerError("Current password is required.");
      return false;
    }

    const res = await apiFetch<null>("api/users/password", {
      method: "PATCH",
      body: {
        currentPassword,
        newPassword,
      },
    });

    if (!res.ok) {
      setBannerError(res.error ?? "Failed to change password.");
      return false;
    }

    setCurrentPassword("");
    setBannerStatus("Password updated successfully.");
    return true;
  }

  function handleLogout() {
    clearStoredSession();
    navigate("/", { replace: true });
  }

  const feedContext: FeedContext = {
    events,
    clubs,
    profile,
    refreshEvents: fetchEvents,
    setBannerStatus,
    setBannerError,
  };

  const profileContext: ProfileContext = {
    profile,
    eventsCount: events.length,
    refreshProfile: fetchProfile,
    setBannerStatus,
    setBannerError,
  };

  return (
    <main style={styles.pageContainer}>
      <header style={dashboardLayout.header}>
        <div>
          <h1 style={styles.badge}>{heading}</h1>
          {profile && (
            <p style={styles.subtitle}>
              Signed in as <strong>{profile.name}</strong> ({profile.email})
            </p>
          )}
        </div>
        <button type="button" onClick={handleLogout} style={dashboardLayout.uniformBtnDark}>
          LOG OUT
        </button>
      </header>

      <nav aria-label="Dashboard sections" style={dashboardLayout.nav}>
        <button
          type="button"
          onClick={() => setActiveTab("feed")}
          style={
            activeTab === "feed" ? dashboardLayout.uniformBtn : dashboardLayout.uniformBtnLight
          }
        >
          EVENTS FEED
        </button>
        {mode === "student" && (
          <button
            type="button"
            onClick={() => setActiveTab("following")}
            style={
              activeTab === "following"
                ? dashboardLayout.uniformBtn
                : dashboardLayout.uniformBtnLight
            }
          >
            FOLLOWING
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          style={
            activeTab === "profile" ? dashboardLayout.uniformBtn : dashboardLayout.uniformBtnLight
          }
        >
          PROFILE
        </button>
      </nav>

      {bannerStatus && (
        <div
          role="status"
          aria-live="polite"
          style={{ ...styles.banner, backgroundColor: "#E6F4EA" }}
        >
          {bannerStatus}
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          aria-live="polite"
          style={{ ...styles.banner, backgroundColor: "#FCE8E6" }}
        >
          {bannerError}
        </div>
      )}

      {activeTab === "feed" && (
        <section style={styles.sectionWidth}>
          {renderFeedTop?.(feedContext)}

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

          {renderFeedExtra?.(feedContext)}

          {loadingEvents ? (
            <div style={{ ...styles.panel, padding: "1.5rem" }}>
              <p style={styles.subtitle}>Loading events...</p>
            </div>
          ) : filteredEvents.length === 0 ? (
            <div style={{ ...styles.panel, padding: "1.5rem" }}>
              <p style={styles.title}>NO EVENTS TO SHOW</p>
              <p style={styles.subtitle}>
                {mode === "student"
                  ? "Follow clubs in the Following tab or clear your search filter to see upcoming events."
                  : "Create your first event above to publish it to your followers."}
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {filteredEvents.map((ev) => {
                const startParts = formatDateParts(ev.startsAt);
                const endParts = formatDateParts(ev.endsAt);

                return (
                  <article key={ev.id} style={styles.panel}>
                    <div
                      style={{
                        ...styles.cardHeaderYellow,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.5rem",
                      }}
                    >
                      <span>{ev.clubName}</span>
                      <span>
                        {startParts.date} · {startParts.time}
                      </span>
                    </div>

                    <div style={{ padding: "1.25rem" }}>
                      <h2 style={styles.title}>{ev.title}</h2>
                      <p style={styles.subtitle}>
                        Starts: {startParts.full} | Ends: {endParts.full}
                      </p>
                      {ev.location && <p style={styles.subtitle}>Location: {ev.location}</p>}
                      {ev.description && (
                        <p style={{ margin: "0.75rem 0 0 0", color: "#000000" }}>
                          {ev.description}
                        </p>
                      )}

                      {renderEventActions && (
                        <div style={{ ...dashboardLayout.row, marginTop: "1rem" }}>
                          {renderEventActions(ev, feedContext)}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === "following" && mode === "student" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "1rem", marginBottom: "1rem" }}>
            <div style={dashboardLayout.row}>
              <input
                type="search"
                aria-label="Search clubs"
                placeholder="Search clubs by name..."
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                style={{ ...styles.input, flex: 1 }}
              />
              <button
                type="button"
                onClick={() => void fetchClubs(clubSearch)}
                style={dashboardLayout.uniformBtn}
              >
                SEARCH
              </button>
            </div>
          </div>

          {selectedClub && (
            <div style={{ ...styles.panel, padding: "1.25rem", marginBottom: "1rem" }}>
              <h2 style={styles.title}>{selectedClub.name}</h2>
              <p style={styles.subtitle}>Followers: {selectedClub.followerCount}</p>
              <p style={{ margin: "0.5rem 0 1rem 0", color: "#000000" }}>
                {selectedClub.description || "No club description provided."}
              </p>
              <div style={dashboardLayout.row}>
                <button
                  type="button"
                  onClick={() => void handleToggleFollow(selectedClub)}
                  style={
                    selectedClub.isFollowing
                      ? dashboardLayout.uniformBtnLight
                      : dashboardLayout.uniformBtn
                  }
                >
                  {selectedClub.isFollowing ? "UNFOLLOW" : "FOLLOW"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedClub(null)}
                  style={dashboardLayout.uniformBtnLight}
                >
                  CLOSE
                </button>
              </div>
            </div>
          )}

          {loadingClubs ? (
            <div style={{ ...styles.panel, padding: "1.5rem" }}>
              <p style={styles.subtitle}>Loading clubs...</p>
            </div>
          ) : clubs.length === 0 ? (
            <div style={{ ...styles.panel, padding: "1.5rem" }}>
              <p style={styles.title}>NO CLUBS FOUND</p>
              <p style={styles.subtitle}>Try a different search query.</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              {clubs.map((club) => (
                <div
                  key={club.id}
                  style={{
                    ...styles.panel,
                    padding: "1rem 1.25rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "1rem",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ flex: 1, minWidth: "200px" }}>
                    <h2 style={styles.title}>{club.name}</h2>
                    <p style={styles.subtitle}>Followers: {club.followerCount}</p>
                    {club.description && <p style={styles.subtitle}>{club.description}</p>}
                  </div>

                  <div style={dashboardLayout.row}>
                    <button
                      type="button"
                      onClick={() => void handleInspectClub(club)}
                      style={dashboardLayout.uniformBtnLight}
                    >
                      DETAILS
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleFollow(club)}
                      style={
                        club.isFollowing
                          ? dashboardLayout.uniformBtnLight
                          : dashboardLayout.uniformBtn
                      }
                    >
                      {club.isFollowing ? "FOLLOWING" : "FOLLOW"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "profile" && (
        <section style={styles.sectionWidth}>
          <div style={{ ...styles.panel, padding: "1.5rem", marginBottom: "1.25rem" }}>
            <h2 style={styles.title}>ACCOUNT DETAILS</h2>
            {loadingProfile && !profile ? (
              <p style={styles.subtitle}>Loading profile...</p>
            ) : (
              profile && (
                <div style={dashboardLayout.leftAlignedBlock}>
                  <p style={{ ...styles.subtitle, textAlign: "left" }}>Name: {profile.name}</p>
                  <p style={{ ...styles.subtitle, textAlign: "left" }}>Email: {profile.email}</p>
                  <p style={{ ...styles.subtitle, textAlign: "left" }}>
                    Role: {profile.role.toUpperCase()}
                  </p>
                  {mode === "student" ? (
                    <p style={{ ...styles.subtitle, textAlign: "left" }}>
                      Following: {profile.followingCount} club(s)
                    </p>
                  ) : (
                    <>
                      <p style={{ ...styles.subtitle, textAlign: "left" }}>
                        Followers: {profile.followerCount}
                      </p>
                      <p style={{ ...styles.subtitle, textAlign: "left" }}>
                        Events Created: {profile.eventCount ?? events.length}
                      </p>
                    </>
                  )}
                </div>
              )
            )}

            {renderProfileExtra?.(profileContext)}

            {mode === "club" && (
              <form
                onSubmit={(e) => void handleSaveClubProfile(e)}
                style={{ ...styles.form, marginTop: "1rem" }}
              >
                <div style={dashboardLayout.rightAlignedBlock}>
                  <label style={{ ...styles.label, width: "100%" }}>
                    CLUB NAME
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                      style={{
                        ...styles.input,
                        width: "100%",
                        boxSizing: "border-box",
                        textAlign: "right",
                      }}
                    />
                  </label>
                  <div style={dashboardLayout.spacer} />
                  <label style={{ ...styles.label, width: "100%" }}>
                    CLUB DESCRIPTION
                    <textarea
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      style={{
                        ...styles.input,
                        width: "100%",
                        boxSizing: "border-box",
                        textAlign: "right",
                      }}
                    />
                  </label>
                </div>
                <div style={dashboardLayout.spacer} />
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    style={dashboardLayout.uniformBtn}
                  >
                    {savingProfile ? "SAVING..." : "SAVE CLUB PROFILE"}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div style={{ ...styles.panel, padding: "1.5rem" }}>
            <h2 style={styles.title}>CHANGE PASSWORD</h2>
            <PasswordChange
              onValidationError={(msg) => setBannerError(msg)}
              topFields={
                <>
                  <EyeballPasswordInput
                    label="CURRENT PASSWORD"
                    value={currentPassword}
                    onChange={setCurrentPassword}
                  />
                  <div style={dashboardLayout.spacer} />
                </>
              }
              onSubmitPasswords={handleUpdatePassword}
            />
          </div>
        </section>
      )}
    </main>
  );
}
