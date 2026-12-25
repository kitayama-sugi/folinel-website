import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { resolveArticleBodyState } from "../src/features/library/reader/useArticleBody";

const retry = () => {};
const pending = {
  data: undefined,
  isPending: true,
  isFetching: true,
  isError: false,
  error: null,
};

test("a first load stays pending, and a first failure has no fallback body", () => {
  expect(resolveArticleBodyState(pending, retry)).toMatchObject({
    markdown: "",
    isReady: false,
    isLoading: true,
    error: null,
  });
  const error = new Error("First failure");
  expect(
    resolveArticleBodyState(
      { ...pending, isPending: false, isFetching: false, isError: true, error },
      retry,
    ),
  ).toMatchObject({
    markdown: "",
    isReady: false,
    isLoading: false,
    error,
  });
});

for (const data of ["cached body", ""]) {
  test(`a cached ${JSON.stringify(data)} remains ready during refetch and failure`, () => {
    expect(
      resolveArticleBodyState({ ...pending, data, isPending: false }, retry),
    ).toMatchObject({
      markdown: data,
      isReady: true,
      isLoading: false,
      isFetching: true,
    });
    const error = new Error("Refetch failure");
    expect(
      resolveArticleBodyState(
        {
          ...pending,
          data,
          isPending: false,
          isFetching: false,
          isError: true,
          error,
        },
        retry,
      ),
    ).toMatchObject({
      markdown: data,
      isReady: true,
      isLoading: false,
      error,
      retry,
    });
  });
}

test("actual query refetch failures retain data and a retry clears the error", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const key = ["library-body", 1, "mutable"];
  const failure = new Error("Temporary failure");
  let fail = true;
  client.setQueryData(key, "cached");
  const observer = new QueryObserver(client, {
    queryKey: key,
    queryFn: async () => {
      if (fail) throw failure;
      return "fresh";
    },
    retry: false,
  });
  try {
    const failed = await observer.refetch();
    expect(failed.isRefetchError).toBe(true);
    expect(resolveArticleBodyState(failed, retry)).toMatchObject({
      markdown: "cached",
      isReady: true,
      error: failure,
    });
    fail = false;
    expect(
      resolveArticleBodyState(await observer.refetch(), retry),
    ).toMatchObject({ markdown: "fresh", isReady: true, error: null });
  } finally {
    observer.destroy();
    client.clear();
  }
});

test("a different body key or session cannot reuse the previous query's data", () => {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  client.setQueryData(["library-body", 1, "first"], "private cached body");
  try {
    for (const queryKey of [
      ["library-body", 1, "second"],
      ["library-body", 2, "first"],
    ]) {
      const observer = new QueryObserver<string>(client, {
        queryKey,
        enabled: false,
      });
      expect(
        resolveArticleBodyState(observer.getCurrentResult(), retry),
      ).toMatchObject({ markdown: "", isReady: false });
      observer.destroy();
    }
  } finally {
    client.clear();
  }
});
