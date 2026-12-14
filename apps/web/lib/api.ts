import {
  clearSession,
  getSession,
  isDemoSession,
  saveCachedUser,
  updateAccessToken,
} from "./auth";
import {
  demoAccountStore,
  demoCategoryStore,
  demoTransactionStore,
} from "./demo-data";
import type {
  Account,
  AccountBalance,
  ApiErrorPayload,
  Category,
  CreateAccountBody,
  CreateCategoryBody,
  CreateTransactionBody,
  ListAccountQuery,
  ListCategoryQuery,
  ListTransactionQuery,
  LoginBody,
  LoginResponse,
  PaginatedResponse,
  RefreshTokenResponse,
  Transaction,
  TransactionDetail,
  UpdateAccountBody,
  UpdateCategoryBody,
  UpdateTransactionBody,
  UserProfile,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/gateway";

export class ApiClientError extends Error {
  statusCode: number;
  errorCode: string;

  constructor(message: string, statusCode = 500, errorCode = "UNKNOWN_ERROR") {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

async function parseErrorResponse(res: Response): Promise<ApiClientError> {
  try {
    const data = (await res.json()) as ApiErrorPayload;
    const rawMsg = data?.message;
    const message = Array.isArray(rawMsg)
      ? rawMsg.join(", ")
      : rawMsg || `Request failed (${res.status})`;
    return new ApiClientError(
      message,
      data?.statusCode ?? res.status,
      data?.errorCode ?? `HTTP_${res.status}`,
    );
  } catch {
    return new ApiClientError(
      res.status >= 500
        ? "Unable to reach the backend gateway. Check that services are running or try Demo Mode."
        : `Request failed with status ${res.status}`,
      res.status,
      `HTTP_${res.status}`,
    );
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const session = getSession();
    if (!session?.refreshToken) return null;

    try {
      const res = await fetch(`${API_BASE}/auth-service/api/auth/refreshToken`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });

      if (!res.ok) return null;
      const data = (await res.json()) as RefreshTokenResponse;
      if (!data.accessToken) return null;
      updateAccessToken(data.accessToken);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: boolean;
    retryOnUnauthorized?: boolean;
  } = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    auth = true,
    retryOnUnauthorized = true,
  } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth) {
    const session = getSession();
    if (session?.accessToken) {
      headers["Authorization"] = `Bearer ${session.accessToken}`;
    }
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(
      "Cannot connect to API gateway. Ensure backend services are running or use Demo Mode.",
      0,
      "NETWORK_ERROR",
    );
  }

  if (res.status === 401 && auth && retryOnUnauthorized) {
    const nextToken = await attemptTokenRefresh();
    if (nextToken) {
      return request<T>(path, {
        ...options,
        retryOnUnauthorized: false,
      });
    }
    clearSession();
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const text = await res.text();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

export const authApi = {
  async login(body: LoginBody): Promise<LoginResponse> {
    return request<LoginResponse>("/auth-service/api/auth/login", {
      method: "POST",
      body,
      auth: false,
    });
  },

  async logout(): Promise<void> {
    if (isDemoSession()) {
      clearSession();
      return;
    }
    try {
      await request<{ success: boolean }>("/auth-service/api/auth/logout", {
        method: "POST",
        auth: true,
        retryOnUnauthorized: false,
      });
    } catch {
      // Clear local session even if server logout fails
    } finally {
      clearSession();
    }
  },
};

export const userApi = {
  async getProfile(): Promise<UserProfile | null> {
    const session = getSession();
    if (!session) return null;
    if (session.isDemo) return session.user;

    try {
      const profile = await request<UserProfile>("/user-service/api/user", {
        method: "GET",
        auth: true,
      });
      saveCachedUser(profile);
      return profile;
    } catch {
      return session.user;
    }
  },
};

export const accountApi = {
  async list(query: ListAccountQuery = {}): Promise<PaginatedResponse<Account>> {
    if (isDemoSession()) {
      return demoAccountStore.list(query);
    }

    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.pageSize) params.set("pageSize", String(query.pageSize));
    if (query.type) params.set("type", query.type);

    const qs = params.toString();
    return request<PaginatedResponse<Account>>(
      `/finance-service/api/account${qs ? `?${qs}` : ""}`,
    );
  },

  async get(id: string): Promise<Account> {
    if (isDemoSession()) {
      return demoAccountStore.get(id);
    }
    return request<Account>(
      `/finance-service/api/account/${encodeURIComponent(id)}`,
    );
  },

  async getBalance(id: string): Promise<AccountBalance> {
    if (isDemoSession()) {
      return demoAccountStore.getBalance(id);
    }
    return request<AccountBalance>(
      `/finance-service/api/account/${encodeURIComponent(id)}/balance`,
    );
  },

  async create(body: CreateAccountBody): Promise<{ id: string }> {
    if (isDemoSession()) {
      return demoAccountStore.create(body);
    }
    return request<{ id: string }>("/finance-service/api/account", {
      method: "POST",
      body,
    });
  },

  async update(id: string, body: UpdateAccountBody): Promise<Account> {
    if (isDemoSession()) {
      return demoAccountStore.update(id, body);
    }
    return request<Account>(
      `/finance-service/api/account/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body,
      },
    );
  },

  async remove(id: string): Promise<{ success: boolean }> {
    if (isDemoSession()) {
      return demoAccountStore.remove(id);
    }
    return request<{ success: boolean }>(
      `/finance-service/api/account/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    );
  },
};

export const categoryApi = {
  async list(
    query: ListCategoryQuery = {},
  ): Promise<PaginatedResponse<Category>> {
    if (isDemoSession()) {
      return demoCategoryStore.list(query);
    }

    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.pageSize) params.set("pageSize", String(query.pageSize));
    if (query.parentId) params.set("parentId", query.parentId);

    const qs = params.toString();
    return request<PaginatedResponse<Category>>(
      `/finance-service/api/category${qs ? `?${qs}` : ""}`,
    );
  },

  async get(id: string): Promise<Category> {
    if (isDemoSession()) {
      return demoCategoryStore.get(id);
    }
    return request<Category>(
      `/finance-service/api/category/${encodeURIComponent(id)}`,
    );
  },

  async create(body: CreateCategoryBody): Promise<{ id: string }> {
    if (isDemoSession()) {
      return demoCategoryStore.create(body);
    }
    return request<{ id: string }>("/finance-service/api/category", {
      method: "POST",
      body,
    });
  },

  async update(id: string, body: UpdateCategoryBody): Promise<Category> {
    if (isDemoSession()) {
      return demoCategoryStore.update(id, body);
    }
    return request<Category>(
      `/finance-service/api/category/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body,
      },
    );
  },

  async remove(id: string): Promise<{ success: boolean }> {
    if (isDemoSession()) {
      return demoCategoryStore.remove(id);
    }
    return request<{ success: boolean }>(
      `/finance-service/api/category/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    );
  },
};

export const transactionApi = {
  async list(
    query: ListTransactionQuery = {},
  ): Promise<PaginatedResponse<Transaction>> {
    if (isDemoSession()) {
      return demoTransactionStore.list(query);
    }

    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.pageSize) params.set("pageSize", String(query.pageSize));
    if (query.accountId) params.set("accountId", query.accountId);

    const qs = params.toString();
    return request<PaginatedResponse<Transaction>>(
      `/finance-service/api/transaction${qs ? `?${qs}` : ""}`,
    );
  },

  async get(id: string): Promise<TransactionDetail> {
    if (isDemoSession()) {
      return demoTransactionStore.get(id);
    }
    return request<TransactionDetail>(
      `/finance-service/api/transaction/${encodeURIComponent(id)}`,
    );
  },

  async create(body: CreateTransactionBody): Promise<{ id: string }> {
    if (isDemoSession()) {
      return demoTransactionStore.create(body);
    }
    return request<{ id: string }>("/finance-service/api/transaction", {
      method: "POST",
      body,
    });
  },

  async update(
    id: string,
    body: UpdateTransactionBody,
  ): Promise<TransactionDetail> {
    if (isDemoSession()) {
      return demoTransactionStore.update(id, body);
    }
    return request<TransactionDetail>(
      `/finance-service/api/transaction/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body,
      },
    );
  },

  async remove(id: string): Promise<{ success: boolean }> {
    if (isDemoSession()) {
      return demoTransactionStore.remove(id);
    }
    return request<{ success: boolean }>(
      `/finance-service/api/transaction/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    );
  },
};
