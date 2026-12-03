import { ApiRequest } from "@events/api";

export interface StudentProfile {
    id: string;
    name: string;
    email: string;
    //bio?: string;
}

export interface ClubProfile {
    id: string;
    name: string;
    email: string;
    description?:string
}

export interface Follower {
    id: string;
    name: string;
    followedAt: string; 
}

export async function fetchProfile(userId: string, api: ApiRequest): Promise<StudentProfile> {
    const res = await api<StudentProfile>(`users/${userId}`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No user profile data");
    return res.data;
}

export async function fetchClubProfile(userId: string, api: ApiRequest): Promise<ClubProfile> {
    const res = await api<ClubProfile>(`users/${userId}`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No club profile data");
    return res.data;
}

export async function updateClubProfile(data: {name: string, description: string}, api: ApiRequest) {
    const res = await api<ClubProfile>('users/profile', {method:"PATCH", body:data});
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No club profile data");
    return res.data;
}

// One page of followers plus the total count, so the UI can show
// "FOLLOWERS · 48" without downloading all 48.
export interface FollowersPage {
    followers: Follower[];
    total: number;
}

// GET /api/clubs/:clubId/followers?limit=&skip=
export async function fetchClubFollowers(
    clubId: string,
    api: ApiRequest,
    { limit = 20, skip = 0 }: { limit?: number; skip?: number } = {},
): Promise<FollowersPage> {
    const res = await api<FollowersPage>(`clubs/${clubId}/followers?limit=${limit}&skip=${skip}`);
    if (!res.ok) throw new Error(res.error);
    if (!res.data) throw new Error("No followers data");
    return res.data;
}