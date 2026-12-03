import { ApiRequest } from "@events/api";
import { Club, ClubEvent, ClubManagedEvent, ClubSurvey, SurveyResults } from "./events";
import type { EventFormResult } from "@/components/EventForm";
import type { SurveyFormResult } from "@/components/SurveyForm";

interface ApiClub {
    _id: string,
    name: string,
    description?: string,
    followerCount: number,
    isFollowing: boolean
}

export interface EventsPage {
    events: ClubManagedEvent[];
    total: number;
}

export async function getFeed(api: ApiRequest): Promise<ClubEvent[]> {
    const res = await api<ClubEvent[]>(`events/feed`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No feed data")
    return res.data;
}


export async function getEvent(eventId:string, api: ApiRequest): Promise<ClubEvent> {
    const res = await api<ClubEvent>(`events/${eventId}`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No event data");
    return res.data;
}

export async function toggleFollow(clubId: string, api: ApiRequest): Promise<boolean> {
    const res = await api<{isFollowing: boolean}>(`clubs/${clubId}/follow`, {method:'POST'});
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No follow data");
    return res.data.isFollowing;
}

function toClub(club: ApiClub): Club {
    return {
        id: club._id,
        followers: club.followerCount,
        description: club.description,
        name: club.name,
        isFollowing: club.isFollowing
    };
}

export async function searchClubs(search:string, api: ApiRequest): Promise<Club[]> {
    const res = await api<{clubs: ApiClub[]}>(`clubs?q=${encodeURIComponent(search.trim())}`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No clubs data");
    const resAsClub = res.data.clubs.map(toClub);
    return resAsClub;
}

export async function getFollowedClubs(api: ApiRequest): Promise<Club[]> {
    const res = await api<{clubs: ApiClub[]}>("clubs?followedOnly=true");
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No followed clubs data");
    const resAsClub = res.data.clubs.map(toClub);
    return resAsClub;
}

export async function getClub(clubId:string, api: ApiRequest) : Promise<Club> {
    const res = await api<Club>(`clubs/${clubId}`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No club data");
    return res.data;
}

export async function getClubEvents(clubId: string, api: ApiRequest): Promise<ClubEvent[]> {
    const res = await api<ClubEvent[]>(`clubs/${clubId}/events`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No club events data")
    return res.data;
}

type ApiSurveyAnswer = {
    questionId: string;
    value: string | string[];
}[];

export async function submitSurveyResponse(eventId: string, answers: ApiSurveyAnswer, api: ApiRequest) : Promise<void> {
    const res = await api(`events/${eventId}/survey/responses`, {method: 'POST', body: {answers}})
    if (!res.ok) throw new Error(res.error);
}

export async function getClubManagedEvents(
    clubId: string,
    api: ApiRequest,
    { when, limit = 20, skip = 0 }: { when: 'upcoming' | 'past'; limit?: number; skip?: number },
): Promise<EventsPage>
{
    const res = await api<EventsPage>(`clubs/${clubId}/managed-events?when=${when}&limit=${limit}&skip=${skip}`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No club events data")
    return res.data;
}

export async function createEvent(event: EventFormResult, api: ApiRequest): Promise<ClubManagedEvent> {
    const res = await api<ClubManagedEvent>('events', {method:'POST', body:event})
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No event data");
    return res.data;
}

export async function getClubManagedEvent(eventId: string, api: ApiRequest): Promise<ClubManagedEvent> {
    const res = await api<ClubManagedEvent>(`events/${eventId}/manage`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No event data");
    return res.data;
}

export async function updateEvent(eventId: string, event: EventFormResult, api: ApiRequest): Promise<ClubManagedEvent> {
    const res = await api<ClubManagedEvent>(`events/${eventId}`, {method:'PATCH', body:event})
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No event data");
    return res.data;
}

export async function deleteEvent(eventId: string, api: ApiRequest): Promise<void> {
    const res = await api(`events/${eventId}`, {method:'DELETE'});
    if (!res.ok) throw new Error(res.error);
}

type SurveyStatus = "draft" | "open";

export async function createSurvey(eventId: string, status: SurveyStatus, survey: SurveyFormResult, api: ApiRequest): Promise<ClubSurvey> {
    const res = await api<ClubSurvey>(`events/${eventId}/survey`, {method: 'POST', body:{status, ...survey}});
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("Survey data could not be retrieved");
    return res.data;
}

export async function updateSurvey(eventId: string, status: SurveyStatus, survey: SurveyFormResult, api: ApiRequest): Promise<ClubSurvey> {
    const res = await api<ClubSurvey>(`events/${eventId}/survey`, {method: 'PATCH', body:{status, ...survey}});
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("Survey data could not be retrieved");
    return res.data;
}

export async function closeSurvey(eventId: string, api: ApiRequest): Promise<ClubSurvey> {
    const res = await api<ClubSurvey>(`events/${eventId}/survey`, {method: 'PATCH', body:{status:'closed'}});
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("Survey data could not be retrieved");
    return res.data;
}

export async function getSurveyResults(eventId: string, api: ApiRequest): Promise<SurveyResults> {
    const res = await api<SurveyResults>(`events/${eventId}/survey/results`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("Survey results could not be retrieved");
    return res.data;
}

export async function requestPasswordReset(email: string, api: ApiRequest) {
    const res = await api<{message: string}>('auth/forgot-password', {method:'POST', body:{email}});
    if (!res.ok) throw new Error(res.error);
}

export async function resetPassword(token: string, newPassword: string, api: ApiRequest) : Promise<void> {
    const res = await api('auth/reset-password', {method:'POST', body:{token, newPassword}});
    if (!res.ok) throw new Error(res.error);
}

type UserData = {
    role: "student"|"club",
    name: string,
    email: string,
    password: string
};

export async function register(data: UserData, api: ApiRequest) {
    const res = await api<{message: string}>('users', {method: "POST", body:data});
    if (!res.ok) throw new Error(res.error);
}

export async function verifyEmail(email:string, code: string, api: ApiRequest) {
    const res = await api<{token: string}>('auth/verify-email', {method: "POST", body:{email, code}});
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No token received");
    return res.data.token;
}

export async function resendVerification(email:string, api: ApiRequest) {
    const res = await api('auth/resend-verification', {method: "POST", body:{email}});
    if (!res.ok) throw new Error(res.error);

}

export async function verifyResetCode(email:string, code:string, api: ApiRequest) {
    const res = await api<{resetToken: string}>('auth/verify-reset-code', {method: "POST", body:{email, code}});
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No token received");
    return res.data.resetToken;
}

export async function changePassword(currentPassword: string, newPassword: string, api: ApiRequest) {
    const res = await api('users/password', {method: 'PATCH', body: {currentPassword, newPassword}});
    if (!res.ok) throw new Error(res.error);
}