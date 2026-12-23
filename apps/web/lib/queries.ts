import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  accountApi,
  authApi,
  categoryApi,
  transactionApi,
  userApi,
} from "./api";
import { saveSession } from "./auth";
import type {
  AccountBalance,
  CreateAccountBody,
  CreateCategoryBody,
  CreateTransactionBody,
  ListAccountQuery,
  ListCategoryQuery,
  ListTransactionQuery,
  LoginBody,
  TransactionDetail,
  UpdateAccountBody,
  UpdateCategoryBody,
  UpdateTransactionBody,
} from "./types";

export const queryKeys = {
  userProfile: ["user", "profile"] as const,
  accounts: {
    all: ["accounts"] as const,
    list: (query: ListAccountQuery) => ["accounts", "list", query] as const,
    balance: (id: string) => ["accounts", "balance", id] as const,
    balancesAll: ["accounts", "balance"] as const,
  },
  categories: {
    all: ["categories"] as const,
    list: (query: ListCategoryQuery) => ["categories", "list", query] as const,
  },
  transactions: {
    all: ["transactions"] as const,
    list: (query: ListTransactionQuery) =>
      ["transactions", "list", query] as const,
    detail: (id: string) => ["transactions", "detail", id] as const,
    detailsAll: ["transactions", "detail"] as const,
  },
};

/* ---------------------------------- Auth ---------------------------------- */
export function useUserProfileQuery(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.userProfile,
    queryFn: () => userApi.getProfile(),
    enabled,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: LoginBody & { remember: boolean }) => {
      const tokens = await authApi.login({
        username: params.username,
        password: params.password,
      });
      saveSession({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        remember: params.remember,
      });
      const profile = await userApi.getProfile().catch(() => null);
      if (profile) {
        queryClient.setQueryData(queryKeys.userProfile, profile);
      }
      return tokens;
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      queryClient.clear();
    },
  });
}

/* -------------------------------- Accounts -------------------------------- */
export function useAccountsQuery(query: ListAccountQuery, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.accounts.list(query),
    queryFn: () => accountApi.list(query),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useAccountBalancesQueries(
  accountIds: readonly string[],
  enabled: boolean,
) {
  return useQueries({
    queries: accountIds.map((id) => ({
      queryKey: queryKeys.accounts.balance(id),
      queryFn: () => accountApi.getBalance(id),
      enabled: enabled && Boolean(id),
    })),
    combine: (results) => {
      const balances: Record<string, AccountBalance> = {};
      const loadingBalances: Record<string, boolean> = {};

      accountIds.forEach((id, index) => {
        const result = results[index];
        if (!result) return;
        loadingBalances[id] = result.isPending || result.isFetching;
        if (result.data) {
          balances[id] = result.data;
        }
      });

      return { balances, loadingBalances };
    },
  });
}

export function useCreateAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateAccountBody) => accountApi.create(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
}

export function useUpdateAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateAccountBody }) =>
      accountApi.update(id, body),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.accounts.balance(updated.id),
        }),
      ]);
    },
  });
}

export function useDeleteAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => accountApi.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
}

/* ------------------------------- Categories ------------------------------- */
export function useCategoriesQuery(
  query: ListCategoryQuery,
  enabled: boolean,
) {
  return useQuery({
    queryKey: queryKeys.categories.list(query),
    queryFn: () => categoryApi.list(query),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useCreateCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCategoryBody) => categoryApi.create(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.categories.all,
      });
    },
  });
}

export function useUpdateCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCategoryBody }) =>
      categoryApi.update(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.categories.all,
      });
    },
  });
}

export function useDeleteCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => categoryApi.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.categories.all,
      });
    },
  });
}

/* ------------------------------ Transactions ------------------------------ */
export function useTransactionsQuery(
  query: ListTransactionQuery,
  enabled: boolean,
) {
  return useQuery({
    queryKey: queryKeys.transactions.list(query),
    queryFn: () => transactionApi.list(query),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useTransactionDetailsQueries(
  transactionIds: readonly string[],
  enabled: boolean,
) {
  return useQueries({
    queries: transactionIds.map((id) => ({
      queryKey: queryKeys.transactions.detail(id),
      queryFn: () => transactionApi.get(id),
      enabled: enabled && Boolean(id),
    })),
    combine: (results) => {
      const detailsById: Record<string, TransactionDetail> = {};
      const loadingDetails: Record<string, boolean> = {};

      transactionIds.forEach((id, index) => {
        const result = results[index];
        if (!result) return;
        loadingDetails[id] = result.isPending || result.isFetching;
        if (result.data) {
          detailsById[id] = result.data;
        }
      });

      return { detailsById, loadingDetails };
    },
  });
}

export function useCreateTransactionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateTransactionBody) => transactionApi.create(body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.accounts.balancesAll,
        }),
      ]);
    },
  });
}

export function useUpdateTransactionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateTransactionBody }) =>
      transactionApi.update(id, body),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        queryKeys.transactions.detail(updated.id),
        updated,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.accounts.balancesAll,
        }),
      ]);
    },
  });
}

export function useDeleteTransactionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => transactionApi.remove(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.accounts.balancesAll,
        }),
      ]);
    },
  });
}
