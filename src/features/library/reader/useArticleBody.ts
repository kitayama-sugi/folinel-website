import { useQuery } from "@tanstack/react-query";
import { getSessionToken, sessionRevision } from "../../auth/session";
import {
  isContentAddressedBodyKey,
  loadArticleBody,
  type LibraryArticle,
} from "../api";

export interface ArticleBodyFetchPlan {
  hasInlineMarkdown: boolean;
  bodyKey: string;
  shouldFetch: boolean;
  immutable: boolean;
}

export interface ArticleBodyState {
  markdown: string;
  isReady: boolean;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  retry: () => void;
}

export function resolveArticleBodyFetchPlan(
  article: Pick<LibraryArticle, "markdown" | "content">,
  hasSession: boolean,
): ArticleBodyFetchPlan {
  const hasInlineMarkdown = article.markdown.length > 0;
  const bodyKey = article.content.body_key;
  const shouldFetch = !hasInlineMarkdown && Boolean(bodyKey) && hasSession;
  return {
    hasInlineMarkdown,
    bodyKey,
    shouldFetch,
    immutable: isContentAddressedBodyKey(bodyKey),
  };
}

export function resolveArticleBodyState(
  query: {
    data: string | undefined;
    isPending: boolean;
    isFetching: boolean;
    isError: boolean;
    error: unknown;
  },
  retry: () => void,
): ArticleBodyState {
  const { data } = query;
  const isReady = typeof data === "string";
  return {
    markdown: isReady ? data : "",
    isReady,
    isLoading: !isReady && query.isPending,
    isFetching: query.isFetching,
    error: query.isError ? query.error : null,
    retry,
  };
}

export function useArticleBody(article: LibraryArticle): ArticleBodyState {
  const revision = sessionRevision();
  const hasSession = Boolean(getSessionToken());
  const plan = resolveArticleBodyFetchPlan(article, hasSession);

  const query = useQuery({
    queryKey: ["library-body", revision, plan.bodyKey],
    queryFn: ({ signal }) => loadArticleBody(plan.bodyKey, signal),
    enabled: plan.shouldFetch,
    staleTime: plan.immutable ? Infinity : 0,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (!plan.shouldFetch) {
    return {
      markdown: article.markdown,
      isReady: true,
      isLoading: false,
      isFetching: false,
      error: null,
      retry: () => {},
    };
  }

  return resolveArticleBodyState(query, () => {
    void query.refetch();
  });
}
