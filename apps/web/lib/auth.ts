import type { UserProfile } from "./types";

const ACCESS_TOKEN_KEY = "finledger_access_token";
const REFRESH_TOKEN_KEY = "finledger_refresh_token";
const DEMO_MODE_KEY = "finledger_demo_mode";
const USER_KEY = "finledger_user";

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  isDemo: boolean;
  user: UserProfile | null;
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function readKey(key: string): string | null {
  if (!isBrowser()) return null;
  return (
    window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key)
  );
}

function removeKey(key: string): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(key);
  window.sessionStorage.removeItem(key);
}

export interface DecodedJwtUser {
  userId?: string;
  name?: string;
  email?: string;
  exp?: number;
}

export function decodeJwtPayload(token: string): DecodedJwtUser | null {
  try {
    const parts = token.split(".");
    const payloadSegment = parts[1];
    if (!payloadSegment) return null;
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    const json = atob(padded);
    return JSON.parse(json) as DecodedJwtUser;
  } catch {
    return null;
  }
}

export function getSession(): AuthSession | null {
  if (!isBrowser()) return null;

  const isDemo = readKey(DEMO_MODE_KEY) === "true";
  const accessToken = readKey(ACCESS_TOKEN_KEY);
  const refreshToken = readKey(REFRESH_TOKEN_KEY) ?? "";

  if (!isDemo && !accessToken) {
    return null;
  }

  let user: UserProfile | null = null;
  const rawUser = readKey(USER_KEY);
  if (rawUser) {
    try {
      user = JSON.parse(rawUser) as UserProfile;
    } catch {
      user = null;
    }
  }

  if (!user && accessToken && !isDemo) {
    const decoded = decodeJwtPayload(accessToken);
    if (decoded?.userId) {
      user = {
        id: decoded.userId,
        name: decoded.name || "Account Owner",
        email: decoded.email || "",
        username: decoded.name || decoded.email || "user",
      };
    }
  }

  return {
    accessToken: accessToken ?? "demo-token",
    refreshToken,
    isDemo,
    user,
  };
}

export function saveSession(params: {
  accessToken: string;
  refreshToken: string;
  remember?: boolean;
  user?: UserProfile | null;
}): void {
  if (!isBrowser()) return;

  clearSession();

  const storage =
    params.remember === false ? window.sessionStorage : window.localStorage;
  storage.setItem(ACCESS_TOKEN_KEY, params.accessToken);
  storage.setItem(REFRESH_TOKEN_KEY, params.refreshToken);
  storage.setItem(DEMO_MODE_KEY, "false");

  const decoded = decodeJwtPayload(params.accessToken);
  const user: UserProfile | null =
    params.user ??
    (decoded?.userId
      ? {
          id: decoded.userId,
          name: decoded.name || "Account Owner",
          email: decoded.email || "",
          username: decoded.name || "user",
        }
      : null);

  if (user) {
    storage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function updateAccessToken(accessToken: string): void {
  if (!isBrowser()) return;
  if (window.localStorage.getItem(REFRESH_TOKEN_KEY)) {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  } else if (window.sessionStorage.getItem(REFRESH_TOKEN_KEY)) {
    window.sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  }
}

export function saveCachedUser(user: UserProfile): void {
  if (!isBrowser()) return;
  if (window.localStorage.getItem(ACCESS_TOKEN_KEY) || isDemoSession()) {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else if (window.sessionStorage.getItem(ACCESS_TOKEN_KEY)) {
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function enterDemoSession(): AuthSession {
  const demoUser: UserProfile = {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Alex Morgan",
    email: "alex@finledger.app",
    username: "alex.morgan",
    createdAt: "2026-01-15T08:00:00.000Z",
    updatedAt: "2026-12-01T10:30:00.000Z",
  };

  if (isBrowser()) {
    clearSession();
    window.localStorage.setItem(DEMO_MODE_KEY, "true");
    window.localStorage.setItem(ACCESS_TOKEN_KEY, "demo-access-token");
    window.localStorage.setItem(USER_KEY, JSON.stringify(demoUser));
  }

  return {
    accessToken: "demo-access-token",
    refreshToken: "",
    isDemo: true,
    user: demoUser,
  };
}

export function isDemoSession(): boolean {
  return readKey(DEMO_MODE_KEY) === "true";
}

export function clearSession(): void {
  removeKey(ACCESS_TOKEN_KEY);
  removeKey(REFRESH_TOKEN_KEY);
  removeKey(DEMO_MODE_KEY);
  removeKey(USER_KEY);
}
