import type {
  Account,
  AccountBalance,
  Category,
  CreateAccountBody,
  CreateCategoryBody,
  CreateTransactionBody,
  ListAccountQuery,
  ListCategoryQuery,
  ListTransactionQuery,
  PaginatedResponse,
  Transaction,
  TransactionDetail,
  UpdateAccountBody,
  UpdateCategoryBody,
  UpdateTransactionBody,
} from "./types";

const DEMO_ACCOUNTS_KEY = "finledger_demo_accounts_v1";
const DEMO_BALANCES_KEY = "finledger_demo_balances_v1";
const DEMO_CATEGORIES_KEY = "finledger_demo_categories_v1";
const DEMO_TRANSACTIONS_KEY = "finledger_demo_transactions_v1";
const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";

function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `demo-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

/* ============================== Categories ================================ */
const INITIAL_CATEGORIES: Category[] = [
  {
    id: "c0000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    name: "Assets",
    parentId: null,
    createdAt: "2026-01-15T09:00:00.000Z",
    updatedAt: "2026-01-15T09:00:00.000Z",
  },
  {
    id: "c1000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    name: "Cash & Banking",
    parentId: "c0000000-0000-4000-8000-000000000001",
    createdAt: "2026-01-15T09:02:00.000Z",
    updatedAt: "2026-06-10T11:20:00.000Z",
  },
  {
    id: "c1000000-0000-4000-8000-000000000002",
    userId: DEMO_USER_ID,
    name: "Investments",
    parentId: "c0000000-0000-4000-8000-000000000001",
    createdAt: "2026-01-15T09:04:00.000Z",
    updatedAt: "2026-09-04T16:10:00.000Z",
  },
  {
    id: "c0000000-0000-4000-8000-000000000002",
    userId: DEMO_USER_ID,
    name: "Liabilities",
    parentId: null,
    createdAt: "2026-01-15T09:05:00.000Z",
    updatedAt: "2026-01-15T09:05:00.000Z",
  },
  {
    id: "c2000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    name: "Credit Cards",
    parentId: "c0000000-0000-4000-8000-000000000002",
    createdAt: "2026-01-15T09:07:00.000Z",
    updatedAt: "2026-08-19T14:00:00.000Z",
  },
  {
    id: "c2000000-0000-4000-8000-000000000002",
    userId: DEMO_USER_ID,
    name: "Installment Loans",
    parentId: "c0000000-0000-4000-8000-000000000002",
    createdAt: "2026-01-15T09:08:00.000Z",
    updatedAt: "2026-03-11T15:00:00.000Z",
  },
  {
    id: "c3000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    name: "Owner Equity",
    parentId: null,
    createdAt: "2026-01-15T09:10:00.000Z",
    updatedAt: "2026-01-18T08:55:00.000Z",
  },
  {
    id: "c4000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    name: "Employment & Income",
    parentId: null,
    createdAt: "2026-01-15T09:12:00.000Z",
    updatedAt: "2026-05-01T08:00:00.000Z",
  },
  {
    id: "c0000000-0000-4000-8000-000000000005",
    userId: DEMO_USER_ID,
    name: "Living Expenses",
    parentId: null,
    createdAt: "2026-01-15T09:14:00.000Z",
    updatedAt: "2026-01-15T09:14:00.000Z",
  },
  {
    id: "c5000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    name: "Housing & Utilities",
    parentId: "c0000000-0000-4000-8000-000000000005",
    createdAt: "2026-01-15T09:15:00.000Z",
    updatedAt: "2026-11-01T09:00:00.000Z",
  },
  {
    id: "c5000000-0000-4000-8000-000000000002",
    userId: DEMO_USER_ID,
    name: "Food & Dining",
    parentId: "c0000000-0000-4000-8000-000000000005",
    createdAt: "2026-01-15T09:16:00.000Z",
    updatedAt: "2026-12-01T18:30:00.000Z",
  },
];

function loadCategories(): Category[] {
  if (typeof window === "undefined") return INITIAL_CATEGORIES;
  const raw = window.localStorage.getItem(DEMO_CATEGORIES_KEY);
  if (!raw) {
    window.localStorage.setItem(
      DEMO_CATEGORIES_KEY,
      JSON.stringify(INITIAL_CATEGORIES),
    );
    return INITIAL_CATEGORIES;
  }
  try {
    return JSON.parse(raw) as Category[];
  } catch {
    return INITIAL_CATEGORIES;
  }
}

function saveCategories(items: Category[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_CATEGORIES_KEY, JSON.stringify(items));
}

export const demoCategoryStore = {
  list(query: ListCategoryQuery = {}): PaginatedResponse<Category> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    let items = loadCategories();

    if (query.parentId !== undefined) {
      items = items.filter((c) => c.parentId === query.parentId);
    }

    items = [...items].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return {
      data: items.slice(start, start + pageSize),
      pagination: { page, pageSize, total, totalPages },
    };
  },

  get(id: string): Category {
    const found = loadCategories().find((c) => c.id === id);
    if (!found) throw new Error("Category not found");
    return found;
  },

  create(body: CreateCategoryBody): { id: string } {
    const now = new Date().toISOString();
    const id = generateId();
    const created: Category = {
      id,
      userId: DEMO_USER_ID,
      name: body.name.trim(),
      parentId: body.parentId ? body.parentId.trim() : null,
      createdAt: now,
      updatedAt: now,
    };
    const items = loadCategories();
    saveCategories([...items, created]);
    return { id };
  },

  update(id: string, body: UpdateCategoryBody): Category {
    const items = loadCategories();
    const idx = items.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error("Category not found");
    const current = items[idx]!;
    const updated: Category = {
      ...current,
      name: body.name !== undefined ? body.name.trim() : current.name,
      parentId:
        body.parentId !== undefined
          ? body.parentId
            ? body.parentId.trim()
            : null
          : current.parentId,
      updatedAt: new Date().toISOString(),
    };
    items[idx] = updated;
    saveCategories(items);
    return updated;
  },

  remove(id: string): { success: boolean } {
    const items = loadCategories();
    // Detach children to root when parent is deleted
    const updated = items
      .filter((c) => c.id !== id)
      .map((c) => (c.parentId === id ? { ...c, parentId: null } : c));
    saveCategories(updated);
    return { success: true };
  },
};

/* =============================== Accounts ================================= */
interface DemoSeed {
  account: Account;
  balance: AccountBalance;
}

const INITIAL_SEEDS: DemoSeed[] = [
  {
    account: {
      id: "a1f9c210-1001-4a8e-9b11-000000000001",
      userId: DEMO_USER_ID,
      name: "Primary Checking",
      type: "asset",
      description: "Main operating bank account for salary deposits and bills",
      categoryId: "c1000000-0000-4000-8000-000000000001",
      createdAt: "2026-01-18T09:00:00.000Z",
      updatedAt: "2026-12-12T14:22:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1001-4a8e-9b11-000000000001",
      type: "asset",
      totalDebit: "48250.0000",
      totalCredit: "33810.5000",
      balance: "14439.5000",
    },
  },
  {
    account: {
      id: "a1f9c210-1002-4a8e-9b11-000000000002",
      userId: DEMO_USER_ID,
      name: "High-Yield Savings",
      type: "asset",
      description: "6-month emergency reserve fund earning 4.5% APY",
      categoryId: "c1000000-0000-4000-8000-000000000001",
      createdAt: "2026-01-18T09:05:00.000Z",
      updatedAt: "2026-12-10T08:15:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1002-4a8e-9b11-000000000002",
      type: "asset",
      totalDebit: "32000.0000",
      totalCredit: "2500.0000",
      balance: "29500.0000",
    },
  },
  {
    account: {
      id: "a1f9c210-1003-4a8e-9b11-000000000003",
      userId: DEMO_USER_ID,
      name: "Index ETF Brokerage",
      type: "asset",
      description: "Long-term global equity index portfolio",
      categoryId: "c1000000-0000-4000-8000-000000000002",
      createdAt: "2026-02-02T11:30:00.000Z",
      updatedAt: "2026-12-13T16:40:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1003-4a8e-9b11-000000000003",
      type: "asset",
      totalDebit: "64000.0000",
      totalCredit: "4200.0000",
      balance: "59800.0000",
    },
  },
  {
    account: {
      id: "a1f9c210-1004-4a8e-9b11-000000000004",
      userId: DEMO_USER_ID,
      name: "Sapphire Credit Card",
      type: "liability",
      description: "Daily spending card paid in full monthly",
      categoryId: "c2000000-0000-4000-8000-000000000001",
      createdAt: "2026-01-20T10:00:00.000Z",
      updatedAt: "2026-12-13T19:05:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1004-4a8e-9b11-000000000004",
      type: "liability",
      totalDebit: "18420.0000",
      totalCredit: "20285.4000",
      balance: "1865.4000",
    },
  },
  {
    account: {
      id: "a1f9c210-1005-4a8e-9b11-000000000005",
      userId: DEMO_USER_ID,
      name: "Auto Loan",
      type: "liability",
      description: "Fixed 3.9% installment vehicle financing",
      categoryId: "c2000000-0000-4000-8000-000000000002",
      createdAt: "2026-03-11T15:00:00.000Z",
      updatedAt: "2026-12-01T09:00:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1005-4a8e-9b11-000000000005",
      type: "liability",
      totalDebit: "6800.0000",
      totalCredit: "19200.0000",
      balance: "12400.0000",
    },
  },
  {
    account: {
      id: "a1f9c210-1006-4a8e-9b11-000000000006",
      userId: DEMO_USER_ID,
      name: "Opening Balance Equity",
      type: "equity",
      description: "Initial net worth baseline on ledger creation",
      categoryId: "c3000000-0000-4000-8000-000000000001",
      createdAt: "2026-01-18T08:55:00.000Z",
      updatedAt: "2026-01-18T08:55:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1006-4a8e-9b11-000000000006",
      type: "equity",
      totalDebit: "0.0000",
      totalCredit: "75000.0000",
      balance: "75000.0000",
    },
  },
  {
    account: {
      id: "a1f9c210-1007-4a8e-9b11-000000000007",
      userId: DEMO_USER_ID,
      name: "Engineering Salary",
      type: "income",
      description: "Bi-weekly net payroll compensation",
      categoryId: "c4000000-0000-4000-8000-000000000001",
      createdAt: "2026-01-22T12:00:00.000Z",
      updatedAt: "2026-12-05T07:00:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1007-4a8e-9b11-000000000007",
      type: "income",
      totalDebit: "0.0000",
      totalCredit: "92400.0000",
      balance: "92400.0000",
    },
  },
  {
    account: {
      id: "a1f9c210-1008-4a8e-9b11-000000000008",
      userId: DEMO_USER_ID,
      name: "Housing & Utilities",
      type: "expense",
      description: "Monthly apartment rent, electricity, fiber internet",
      categoryId: "c5000000-0000-4000-8000-000000000001",
      createdAt: "2026-01-25T13:10:00.000Z",
      updatedAt: "2026-12-02T10:12:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1008-4a8e-9b11-000000000008",
      type: "expense",
      totalDebit: "28650.0000",
      totalCredit: "0.0000",
      balance: "28650.0000",
    },
  },
  {
    account: {
      id: "a1f9c210-1009-4a8e-9b11-000000000009",
      userId: DEMO_USER_ID,
      name: "Dining & Groceries",
      type: "expense",
      description: "Supermarkets, coffee shops, and restaurants",
      categoryId: "c5000000-0000-4000-8000-000000000002",
      createdAt: "2026-01-25T13:15:00.000Z",
      updatedAt: "2026-12-13T20:45:00.000Z",
    },
    balance: {
      accountId: "a1f9c210-1009-4a8e-9b11-000000000009",
      type: "expense",
      totalDebit: "9420.8500",
      totalCredit: "145.0000",
      balance: "9275.8500",
    },
  },
];

function loadAccounts(): Account[] {
  if (typeof window === "undefined") {
    return INITIAL_SEEDS.map((s) => s.account);
  }
  const raw = window.localStorage.getItem(DEMO_ACCOUNTS_KEY);
  if (!raw) {
    const initial = INITIAL_SEEDS.map((s) => s.account);
    window.localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw) as Account[];
  } catch {
    return INITIAL_SEEDS.map((s) => s.account);
  }
}

function saveAccounts(accounts: Account[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
}

function loadBalances(): Record<string, AccountBalance> {
  const defaultMap: Record<string, AccountBalance> = {};
  for (const seed of INITIAL_SEEDS) {
    defaultMap[seed.account.id] = seed.balance;
  }

  if (typeof window === "undefined") return defaultMap;

  const raw = window.localStorage.getItem(DEMO_BALANCES_KEY);
  if (!raw) {
    window.localStorage.setItem(DEMO_BALANCES_KEY, JSON.stringify(defaultMap));
    return defaultMap;
  }
  try {
    return JSON.parse(raw) as Record<string, AccountBalance>;
  } catch {
    return defaultMap;
  }
}

function saveBalances(balances: Record<string, AccountBalance>): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_BALANCES_KEY, JSON.stringify(balances));
}

export const demoAccountStore = {
  list(query: ListAccountQuery = {}): PaginatedResponse<Account> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    let items = loadAccounts();

    if (query.type) {
      items = items.filter((a) => a.type === query.type);
    }

    items = [...items].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return {
      data: items.slice(start, start + pageSize),
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
      },
    };
  },

  get(id: string): Account {
    const found = loadAccounts().find((a) => a.id === id);
    if (!found) {
      throw new Error("Account not found");
    }
    return found;
  },

  getBalance(id: string): AccountBalance {
    const account = this.get(id);
    const balances = loadBalances();
    const existing = balances[id];
    if (existing) {
      return { ...existing, type: account.type };
    }
    return {
      accountId: account.id,
      type: account.type,
      totalDebit: "0.0000",
      totalCredit: "0.0000",
      balance: "0.0000",
    };
  },

  create(body: CreateAccountBody): { id: string } {
    const now = new Date().toISOString();
    const id = generateId();
    const accounts = loadAccounts();
    const created: Account = {
      id,
      userId: DEMO_USER_ID,
      name: body.name.trim(),
      type: body.type,
      description: body.description?.trim() || null,
      categoryId: body.categoryId.trim(),
      createdAt: now,
      updatedAt: now,
    };
    saveAccounts([created, ...accounts]);

    const balances = loadBalances();
    balances[id] = {
      accountId: id,
      type: created.type,
      totalDebit: "0.0000",
      totalCredit: "0.0000",
      balance: "0.0000",
    };
    saveBalances(balances);

    return { id };
  },

  update(id: string, body: UpdateAccountBody): Account {
    const accounts = loadAccounts();
    const index = accounts.findIndex((a) => a.id === id);
    if (index === -1) {
      throw new Error("Account not found");
    }
    const current = accounts[index]!;
    const updated: Account = {
      ...current,
      name: body.name !== undefined ? body.name.trim() : current.name,
      type: body.type !== undefined ? body.type : current.type,
      description:
        body.description !== undefined
          ? body.description.trim() || null
          : current.description,
      categoryId:
        body.categoryId !== undefined
          ? body.categoryId.trim()
          : current.categoryId,
      updatedAt: new Date().toISOString(),
    };
    accounts[index] = updated;
    saveAccounts(accounts);
    return updated;
  },

  remove(id: string): { success: boolean } {
    const accounts = loadAccounts();
    const filtered = accounts.filter((a) => a.id !== id);
    saveAccounts(filtered);
    return { success: true };
  },
};

/* ============================= Transactions =============================== */
const INITIAL_TRANSACTIONS: TransactionDetail[] = [
  {
    id: "t1000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    date: "2026-12-13T18:45:00.000Z",
    description: "Whole Foods Market — Weekly Groceries",
    reference: "POS-88412",
    createdAt: "2026-12-13T18:50:00.000Z",
    updatedAt: "2026-12-13T18:50:00.000Z",
    entries: [
      {
        id: "e1000000-0000-4000-8000-000000000001",
        accountId: "a1f9c210-1009-4a8e-9b11-000000000009",
        type: "debit",
        amount: "164.8500",
        description: "Produce & household staples",
      },
      {
        id: "e1000000-0000-4000-8000-000000000002",
        accountId: "a1f9c210-1004-4a8e-9b11-000000000004",
        type: "credit",
        amount: "164.8500",
        description: "Charged to Sapphire card",
      },
    ],
  },
  {
    id: "t1000000-0000-4000-8000-000000000002",
    userId: DEMO_USER_ID,
    date: "2026-12-12T10:00:00.000Z",
    description: "Monthly ETF Contribution — VTI & VXUS",
    reference: "ACH-202612-09",
    createdAt: "2026-12-12T10:05:00.000Z",
    updatedAt: "2026-12-12T10:05:00.000Z",
    entries: [
      {
        id: "e1000000-0000-4000-8000-000000000003",
        accountId: "a1f9c210-1003-4a8e-9b11-000000000003",
        type: "debit",
        amount: "1500.0000",
        description: "Automated brokerage purchase",
      },
      {
        id: "e1000000-0000-4000-8000-000000000004",
        accountId: "a1f9c210-1001-4a8e-9b11-000000000001",
        type: "credit",
        amount: "1500.0000",
        description: "Transfer from Primary Checking",
      },
    ],
  },
  {
    id: "t1000000-0000-4000-8000-000000000003",
    userId: DEMO_USER_ID,
    date: "2026-12-10T09:15:00.000Z",
    description: "Sapphire Credit Card Statement Payment",
    reference: "CC-DEC-2026",
    createdAt: "2026-12-10T09:20:00.000Z",
    updatedAt: "2026-12-10T09:20:00.000Z",
    entries: [
      {
        id: "e1000000-0000-4000-8000-000000000005",
        accountId: "a1f9c210-1004-4a8e-9b11-000000000004",
        type: "debit",
        amount: "1420.0000",
        description: "Pay down statement balance",
      },
      {
        id: "e1000000-0000-4000-8000-000000000006",
        accountId: "a1f9c210-1001-4a8e-9b11-000000000001",
        type: "credit",
        amount: "1420.0000",
        description: "ACH payment from checking",
      },
    ],
  },
  {
    id: "t1000000-0000-4000-8000-000000000004",
    userId: DEMO_USER_ID,
    date: "2026-12-05T07:00:00.000Z",
    description: "Bi-Weekly Payroll Split Deposit",
    reference: "PAY-2026-24",
    createdAt: "2026-12-05T07:02:00.000Z",
    updatedAt: "2026-12-05T07:02:00.000Z",
    entries: [
      {
        id: "e1000000-0000-4000-8000-000000000007",
        accountId: "a1f9c210-1001-4a8e-9b11-000000000001",
        type: "debit",
        amount: "3100.0000",
        description: "Operating checking allocation",
      },
      {
        id: "e1000000-0000-4000-8000-000000000008",
        accountId: "a1f9c210-1002-4a8e-9b11-000000000002",
        type: "debit",
        amount: "750.0000",
        description: "Emergency savings auto-split",
      },
      {
        id: "e1000000-0000-4000-8000-000000000009",
        accountId: "a1f9c210-1007-4a8e-9b11-000000000007",
        type: "credit",
        amount: "3850.0000",
        description: "Net salary income",
      },
    ],
  },
  {
    id: "t1000000-0000-4000-8000-000000000005",
    userId: DEMO_USER_ID,
    date: "2026-12-02T10:12:00.000Z",
    description: "December Apartment Rent & Fiber Internet",
    reference: "RENT-2026-12",
    createdAt: "2026-12-02T10:12:00.000Z",
    updatedAt: "2026-12-02T10:12:00.000Z",
    entries: [
      {
        id: "e1000000-0000-4000-8000-000000000010",
        accountId: "a1f9c210-1008-4a8e-9b11-000000000008",
        type: "debit",
        amount: "2385.0000",
        description: "Rent $2,300 + Fiber $85",
      },
      {
        id: "e1000000-0000-4000-8000-000000000011",
        accountId: "a1f9c210-1001-4a8e-9b11-000000000001",
        type: "credit",
        amount: "2385.0000",
        description: "Paid from Primary Checking",
      },
    ],
  },
  {
    id: "t1000000-0000-4000-8000-000000000006",
    userId: DEMO_USER_ID,
    date: "2026-12-01T09:00:00.000Z",
    description: "Monthly Auto Loan Installment",
    reference: "LOAN-039",
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
    entries: [
      {
        id: "e1000000-0000-4000-8000-000000000012",
        accountId: "a1f9c210-1005-4a8e-9b11-000000000005",
        type: "debit",
        amount: "520.0000",
        description: "Principal reduction",
      },
      {
        id: "e1000000-0000-4000-8000-000000000013",
        accountId: "a1f9c210-1001-4a8e-9b11-000000000001",
        type: "credit",
        amount: "520.0000",
        description: "Auto-debit checking",
      },
    ],
  },
];

function loadTransactions(): TransactionDetail[] {
  if (typeof window === "undefined") return INITIAL_TRANSACTIONS;
  const raw = window.localStorage.getItem(DEMO_TRANSACTIONS_KEY);
  if (!raw) {
    window.localStorage.setItem(
      DEMO_TRANSACTIONS_KEY,
      JSON.stringify(INITIAL_TRANSACTIONS),
    );
    return INITIAL_TRANSACTIONS;
  }
  try {
    return JSON.parse(raw) as TransactionDetail[];
  } catch {
    return INITIAL_TRANSACTIONS;
  }
}

function saveTransactions(items: TransactionDetail[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_TRANSACTIONS_KEY, JSON.stringify(items));
}

function assertDemoBalanced(entries: CreateTransactionBody["entries"]): void {
  if (!entries || entries.length < 2) {
    throw new Error("A transaction requires at least two valid entries.");
  }
  let debits = 0;
  let credits = 0;
  for (const e of entries) {
    const amt = Number(e.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      throw new Error("Every entry amount must be greater than zero.");
    }
    if (e.type === "debit") debits += amt;
    else credits += amt;
  }
  if (Math.abs(debits - credits) > 1e-6) {
    throw new Error(
      `Transaction is not balanced: debits (${debits.toFixed(2)}) must equal credits (${credits.toFixed(2)}).`,
    );
  }
}

function applyEntriesToDemoBalances(
  entries: Array<{ accountId: string; type: "debit" | "credit"; amount: number | string }>,
  direction: 1 | -1,
): void {
  const accounts = loadAccounts();
  const accountsById = new Map(accounts.map((a) => [a.id, a]));
  const balances = loadBalances();

  for (const entry of entries) {
    const account = accountsById.get(entry.accountId);
    if (!account) continue;

    const current = balances[entry.accountId] ?? {
      accountId: entry.accountId,
      type: account.type,
      totalDebit: "0.0000",
      totalCredit: "0.0000",
      balance: "0.0000",
    };

    const amount = Number(entry.amount) || 0;
    let totalDebit = Number(current.totalDebit) || 0;
    let totalCredit = Number(current.totalCredit) || 0;

    if (entry.type === "debit") {
      totalDebit = Math.max(0, totalDebit + direction * amount);
    } else {
      totalCredit = Math.max(0, totalCredit + direction * amount);
    }

    const isDebitNormal =
      account.type === "asset" || account.type === "expense";
    const balance = isDebitNormal
      ? totalDebit - totalCredit
      : totalCredit - totalDebit;

    balances[entry.accountId] = {
      accountId: entry.accountId,
      type: account.type,
      totalDebit: totalDebit.toFixed(4),
      totalCredit: totalCredit.toFixed(4),
      balance: balance.toFixed(4),
    };
  }

  saveBalances(balances);
}

export function resetDemoData(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DEMO_ACCOUNTS_KEY);
  window.localStorage.removeItem(DEMO_BALANCES_KEY);
  window.localStorage.removeItem(DEMO_CATEGORIES_KEY);
  window.localStorage.removeItem(DEMO_TRANSACTIONS_KEY);
}

export const demoTransactionStore = {
  list(query: ListTransactionQuery = {}): PaginatedResponse<Transaction> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    let items = loadTransactions();

    if (query.accountId) {
      items = items.filter((tx) =>
        tx.entries.some((e) => e.accountId === query.accountId),
      );
    }

    items = [...items].sort((a, b) => {
      const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    const data: Transaction[] = items
      .slice(start, start + pageSize)
      .map(({ entries: _entries, ...rest }) => rest);

    return {
      data,
      pagination: { page, pageSize, total, totalPages },
    };
  },

  get(id: string): TransactionDetail {
    const found = loadTransactions().find((tx) => tx.id === id);
    if (!found) throw new Error("Transaction not found");
    return found;
  },

  create(body: CreateTransactionBody): { id: string } {
    assertDemoBalanced(body.entries);
    const now = new Date().toISOString();
    const id = generateId();
    const created: TransactionDetail = {
      id,
      userId: DEMO_USER_ID,
      date: new Date(body.date).toISOString(),
      description: body.description.trim(),
      reference: body.reference?.trim() || null,
      createdAt: now,
      updatedAt: now,
      entries: body.entries.map((entry) => ({
        id: generateId(),
        accountId: entry.accountId,
        type: entry.type,
        amount: Number(entry.amount).toFixed(4),
        description: entry.description?.trim() || null,
      })),
    };
    const items = loadTransactions();
    saveTransactions([created, ...items]);
    applyEntriesToDemoBalances(created.entries, 1);
    return { id };
  },

  update(id: string, body: UpdateTransactionBody): TransactionDetail {
    const items = loadTransactions();
    const idx = items.findIndex((tx) => tx.id === id);
    if (idx === -1) throw new Error("Transaction not found");
    const current = items[idx]!;

    if (body.entries) {
      assertDemoBalanced(body.entries);
    }

    const updated: TransactionDetail = {
      ...current,
      date:
        body.date !== undefined
          ? new Date(body.date).toISOString()
          : current.date,
      description:
        body.description !== undefined
          ? body.description.trim()
          : current.description,
      reference:
        body.reference !== undefined
          ? body.reference.trim() || null
          : current.reference,
      entries: body.entries
        ? body.entries.map((entry) => ({
            id: generateId(),
            accountId: entry.accountId,
            type: entry.type,
            amount: Number(entry.amount).toFixed(4),
            description: entry.description?.trim() || null,
          }))
        : current.entries,
      updatedAt: new Date().toISOString(),
    };

    if (body.entries) {
      applyEntriesToDemoBalances(current.entries, -1);
      applyEntriesToDemoBalances(updated.entries, 1);
    }

    items[idx] = updated;
    saveTransactions(items);
    return updated;
  },

  remove(id: string): { success: boolean } {
    const items = loadTransactions();
    const target = items.find((tx) => tx.id === id);
    if (target) {
      applyEntriesToDemoBalances(target.entries, -1);
    }
    saveTransactions(items.filter((tx) => tx.id !== id));
    return { success: true };
  },
};
