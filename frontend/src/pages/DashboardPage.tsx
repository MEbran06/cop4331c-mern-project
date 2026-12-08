import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { clearSession, getSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";

interface EventItem {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string;
  description: string;
  clubName: string;
}

interface ManagedEventsResponse {
  events?: unknown[];
  total?: number;
}

function toDisplayEvent(raw: unknown): EventItem {
  const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const clubObj = item.club && typeof item.club === "object" ? (item.club as Record<string, unknown>) : {};

  return {
    id: String(item.id ?? item._id ?? ""),
    title: typeof item.title === "string" ? item.title : "Untitled Event",
    startsAt: typeof item.startsAt === "string" ? item.startsAt : new Date().toISOString(),
    endsAt: typeof item.endsAt === "string" ? item.endsAt : new Date().toISOString(),
    location: typeof item.location === "string" ? item.location : "",
    description: typeof item.description === "string" ? item.description : "",
    clubName:
      typeof item.clubName === "string"
        ? item.clubName
        : typeof clubObj.name === "string"
          ? clubObj.name
          : "Club Event",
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

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  // Create / Edit event form state for clubs
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [endsAtInput, setEndsAtInput] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadEvents() {
    setLoading(true);
    setErrorMsg("");

    if (!session) {
      navigate("/");
      return;
    }

    if (userRole === "club") {
      const res = await apiFetch<ManagedEventsResponse | unknown[]>(
        `api/clubs/${encodeURIComponent(userId)}/managed-events?when=upcoming&limit=20&skip=0`
      );
      if (!res.ok) {
        setErrorMsg(res.error ?? "Failed to load managed events.");
        setLoading(false);
        return;
      }

      const list = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.events)
          ? res.data.events
          : [];
      setEvents(list.map(toDisplayEvent));
    } else {
      const res = await apiFetch<unknown[]>("api/events/feed");
      if (!res.ok) {
        setErrorMsg(res.error ?? "Failed to load event feed.");
        setLoading(false);
        return;
      }

      const list = Array.isArray(res.data) ? res.data : [];
      setEvents(list.map(toDisplayEvent));
    }

    setLoading(false);
  }

  useEffect(() => {
    void loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, userRole]);

  function handleLogout() {
    clearSession();
    navigate("/");
  }

  function openCreateForm() {
    setEditingId(null);
    setTitle("");
    setStartsAtInput("");
    setEndsAtInput("");
    setLocation("");
    setDescription("");
    setStatusMsg("");
    setErrorMsg("");
    setShowForm(true);
  }

  function openEditForm(event: EventItem) {
    setEditingId(event.id);
    setTitle(event.title);
    setStartsAtInput(toDatetimeLocalValue(event.startsAt));
    setEndsAtInput(toDatetimeLocalValue(event.endsAt));
    setLocation(event.location);
    setDescription(event.description);
    setStatusMsg("");
    setErrorMsg("");
    setShowForm(true);
  }

  async function handleSaveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setStatusMsg("");

    const startsAt = new Date(startsAtInput);
    const endsAt = new Date(endsAtInput);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
      setErrorMsg("Please provide valid start and end dates/times.");
      setSubmitting(false);
      return;
    }

    const payload = {
      title: title.trim(),
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      location: location.trim(),
      description: description.trim(),
    };

    const route = editingId ? `api/events/${encodeURIComponent(editingId)}` : "api/events";
    const method = editingId ? "PATCH" : "POST";

    const res = await apiFetch<unknown>(route, {
      method,
      body: payload,
    });

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not save event.");
      return;
    }

    setShowForm(false);
    setEditingId(null);
    setStatusMsg(editingId ? "Event updated." : "Event created.");
    await loadEvents();
  }

  async function handleDeleteEvent(eventId: string) {
    setErrorMsg("");
    setStatusMsg("");

    const res = await apiFetch<null>(`api/events/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not delete event.");
      return;
    }

    if (selectedEvent?.id === eventId) {
      setSelectedEvent(null);
    }
    setStatusMsg("Event deleted.");
    await loadEvents();
  }

  return (
    <div style={styles.pageContainer}>
      <div style={layout.header}>
        <h1 style={styles.badge}>WHAT&apos;S HAPPENING</h1>
        <button type="button" onClick={handleLogout} style={styles.buttonDark}>
          LOG OUT
        </button>
      </div>

      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          style={{ ...styles.banner, backgroundColor: "#E6F4EA" }}
        >
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          aria-live="polite"
          style={{ ...styles.banner, backgroundColor: "#FCE8E6" }}
        >
          {errorMsg}
        </div>
      )}

      {userRole === "club" && (
        <div style={{ ...styles.darkPanel, marginBottom: "1.5rem" }}>
          <h2 style={{ ...styles.title, color: "#FFCC00", marginBottom: "0.5rem" }}>
            CLUB MANAGEMENT
          </h2>
          <p style={{ margin: "0 0 1rem 0" }}>
            Create, edit, or remove upcoming events for your club.
          </p>
          <button type="button" onClick={openCreateForm} style={styles.buttonLight}>
            + CREATE NEW EVENT
          </button>
        </div>
      )}

      {showForm && userRole === "club" && (
        <form
          onSubmit={handleSaveEvent}
          style={{ ...styles.panel, ...layout.formCard }}
        >
          <h2 style={styles.title}>{editingId ? "EDIT EVENT" : "CREATE NEW EVENT"}</h2>

          <label style={styles.label}>
            TITLE
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
            />
          </label>

          <label style={styles.label}>
            DESCRIPTION
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ ...styles.input, width: "100%", boxSizing: "border-box" }}
            />
          </label>

          <div style={layout.row}>
            <button type="submit" disabled={submitting} style={styles.button}>
              {submitting ? "SAVING..." : editingId ? "SAVE CHANGES" : "PUBLISH EVENT"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              style={styles.buttonLight}
            >
              CANCEL
            </button>
          </div>
        </form>
      )}

      {selectedEvent && (
        <div style={{ ...styles.panel, padding: "1.5rem", marginBottom: "1.5rem" }}>
          <h2 style={styles.title}>{selectedEvent.title}</h2>
          <p style={styles.subtitle}>Hosted by: {selectedEvent.clubName}</p>
          <p style={styles.subtitle}>When: {formatDateParts(selectedEvent.startsAt).full}</p>
          {selectedEvent.location && (
            <p style={styles.subtitle}>Location: {selectedEvent.location}</p>
          )}
          <p style={{ margin: "0.75rem 0 1rem 0", color: "#000000" }}>
            {selectedEvent.description || "No description provided."}
          </p>
          <button
            type="button"
            onClick={() => setSelectedEvent(null)}
            style={styles.buttonLight}
          >
            CLOSE DETAILS
          </button>
        </div>
      )}

      <div style={layout.grid}>
        {loading ? (
          <div style={styles.panel}>
            <div style={layout.cardBody}>Loading events...</div>
          </div>
        ) : events.length === 0 ? (
          <div style={styles.panel}>
            <div style={layout.cardBody}>
              {userRole === "club"
                ? "No upcoming events yet. Click '+ CREATE NEW EVENT' to add one."
                : "No upcoming events in your feed yet. Follow clubs to see their events."}
            </div>
          </div>
        ) : (
          events.map((event) => {
            const dateParts = formatDateParts(event.startsAt);
            return (
              <div key={event.id} style={styles.panel}>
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
                    onClick={() => setSelectedEvent(event)}
                    style={{ ...styles.button, flex: 1 }}
                  >
                    VIEW DETAILS →
                  </button>

                  {userRole === "club" && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditForm(event)}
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
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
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
    marginBottom: "1.5rem",
  },
  formCard: {
    padding: "1.5rem",
    marginBottom: "1.5rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.9rem",
  },
  grid: {
    ...styles.sectionWidth,
    display: "flex",
    flexDirection: "column",
    gap: "1.5rem",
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

