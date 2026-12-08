export interface Session {
  token: string;
  id: string;
  role: string;
}

const STORAGE_KEY = "user_data";

export function getSession(): Session | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const session = JSON.parse(stored) as Session;
    return session.token && session.id ? session : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export interface AuthResponse {
  token: string;
  user: {
    id?: string;
    _id?: string;
    role: string;
  };
}

export function startSession(data: AuthResponse): void {
  const id = data.user.id ?? data.user._id ?? "";
  saveSession({
    token: data.token,
    id,
    role: data.user.role,
  });
}
