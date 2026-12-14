export type AccountType =
  | "asset"
  | "liability"
  | "equity"
  | "income"
  | "expense";

export const ACCOUNT_TYPES: readonly AccountType[] = [
  "asset",
  "liability",
  "equity",
  "income",
  "expense",
] as const;

export interface AccountTypeMeta {
  value: AccountType;
  label: string;
  pluralLabel: string;
  normalBalance: "debit" | "credit";
  hint: string;
}

export const ACCOUNT_TYPE_META: Record<AccountType, AccountTypeMeta> = {
  asset: {
    value: "asset",
    label: "Asset",
    pluralLabel: "Assets",
    normalBalance: "debit",
    hint: "Cash, bank accounts, investments, receivables",
  },
  liability: {
    value: "liability",
    label: "Liability",
    pluralLabel: "Liabilities",
    normalBalance: "credit",
    hint: "Credit cards, loans, mortgages, payables",
  },
  equity: {
    value: "equity",
    label: "Equity",
    pluralLabel: "Equity",
    normalBalance: "credit",
    hint: "Opening balances, retained net worth, capital",
  },
  income: {
    value: "income",
    label: "Income",
    pluralLabel: "Income",
    normalBalance: "credit",
    hint: "Salary, freelance revenue, dividends, interest",
  },
  expense: {
    value: "expense",
    label: "Expense",
    pluralLabel: "Expenses",
    normalBalance: "debit",
    hint: "Housing, groceries, utilities, subscriptions",
  },
};

export interface LoginBody {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  username: string;
  createdAt?: string;
  updatedAt?: string;
}

/* --------------------------------- Account -------------------------------- */
export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  description: string | null;
  categoryId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountBalance {
  accountId: string;
  type: AccountType;
  totalDebit: string;
  totalCredit: string;
  balance: string;
}

export interface CreateAccountBody {
  name: string;
  type: AccountType;
  description?: string;
  categoryId: string;
}

export interface UpdateAccountBody {
  name?: string;
  type?: AccountType;
  description?: string;
  categoryId?: string;
}

export interface ListAccountQuery {
  page?: number;
  pageSize?: number;
  type?: AccountType;
}

/* -------------------------------- Category -------------------------------- */
export interface Category {
  id: string;
  userId: string;
  name: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryBody {
  name: string;
  parentId?: string | null;
}

export interface UpdateCategoryBody {
  name?: string;
  parentId?: string | null;
}

export interface ListCategoryQuery {
  page?: number;
  pageSize?: number;
  parentId?: string;
}

/* ------------------------------- Transaction ------------------------------ */
export type EntryType = "debit" | "credit";

export interface TransactionEntryBody {
  accountId: string;
  type: EntryType;
  amount: number;
  description?: string;
}

export interface TransactionEntry {
  id: string;
  accountId: string;
  type: EntryType;
  amount: string;
  description: string | null;
}

export interface Transaction {
  id: string;
  userId: string;
  date: string;
  description: string;
  reference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionDetail extends Transaction {
  entries: TransactionEntry[];
}

export interface CreateTransactionBody {
  date: string;
  description: string;
  reference?: string;
  entries: TransactionEntryBody[];
}

export interface UpdateTransactionBody {
  date?: string;
  description?: string;
  reference?: string;
  entries?: TransactionEntryBody[];
}

export interface ListTransactionQuery {
  page?: number;
  pageSize?: number;
  accountId?: string;
}

/* --------------------------------- Common --------------------------------- */
export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface ApiErrorPayload {
  statusCode?: number;
  errorCode?: string;
  message?: string | string[];
  details?: Record<string, unknown>;
}
