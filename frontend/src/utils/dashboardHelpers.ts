export type DashboardTab = "feed" | "following" | "profile";
export type QuestionType = "text" | "single_choice" | "multiple_choice";

export interface EventItem {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string;
  description: string;
  clubId: string;
  clubName: string;
}

export interface ClubItem {
  id: string;
  name: string;
  description: string;
  followerCount: number;
  isFollowing: boolean;
}

export interface FollowerItem {
  id: string;
  name: string;
  followedAt: string;
}

export interface SurveyQuestion {
  id: string;
  text: string;
  type: QuestionType;
  options: string[];
  required: boolean;
}

export interface SurveyData {
  id: string;
  title: string;
  status: "draft" | "open" | "closed";
  questions: SurveyQuestion[];
}

export interface SurveyResultsData {
  id: string;
  title: string;
  status: "open" | "closed";
  responseCount: number;
  questions: Array<{
    questionId: string;
    text: string;
    type: QuestionType;
    answeredCount: number;
    answers?: string[];
    options?: Array<{ label: string; count: number }>;
  }>;
}

export interface ProfileData {
  role: "student" | "club";
  user: {
    id?: string;
    _id?: string;
    name?: string;
    email?: string;
    description?: string;
  };
  followingCount?: number;
  followerCount?: number;
  eventCount?: number;
}

export function toIdString(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    return String(obj.id ?? obj._id ?? "");
  }
  return String(val);
}

export function toDisplayEvent(raw: unknown, fallbackClubName = "Club Event"): EventItem {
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
          : fallbackClubName,
  };
}

export function toDisplayClub(raw: unknown): ClubItem {
  const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    id: toIdString(item.id ?? item._id),
    name: typeof item.name === "string" ? item.name : "Unnamed Club",
    description: typeof item.description === "string" ? item.description : "",
    followerCount: typeof item.followerCount === "number" ? item.followerCount : 0,
    isFollowing: Boolean(item.isFollowing),
  };
}

export function toDisplaySurvey(raw: unknown): SurveyData | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const rawQuestions = Array.isArray(item.questions) ? item.questions : [];
  const rawStatus = item.status;
  const status: SurveyData["status"] =
    rawStatus === "draft" || rawStatus === "open" || rawStatus === "closed" ? rawStatus : "closed";

  return {
    id: toIdString(item.id ?? item._id),
    title: typeof item.title === "string" ? item.title : "Event Survey",
    status,
    questions: rawQuestions
      .filter((q) => q && typeof q === "object")
      .map((q) => {
        const qObj = q as Record<string, unknown>;
        const rawType = qObj.type;
        const type: QuestionType =
          rawType === "single_choice" || rawType === "multiple_choice" ? rawType : "text";
        return {
          id: toIdString(qObj.id ?? qObj._id),
          text: typeof qObj.text === "string" ? qObj.text : "",
          type,
          options: Array.isArray(qObj.options) ? qObj.options.map(String) : [],
          required: Boolean(qObj.required),
        };
      }),
  };
}

export function formatDateParts(isoString: string): { day: string; month: string; full: string } {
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

export function toDatetimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
