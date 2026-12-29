import { afterEach, describe, expect, it } from "vitest";
import { RequestError, request } from "../src/common/http.ts";
import { mockFetch } from "./fetch-mock.ts";

const endpoint = "https://api.github.com/graphql";
const mock = mockFetch();

afterEach(() => {
  mock.reset();
});

describe("request", () => {
  it("parses a successful JSON response", async () => {
    mock.onPost(endpoint, { data: { ok: true } });

    const res = await request({ query: "query { viewer { login } }" });

    expect(res.status).toBe(200);
    expect(res.data).toStrictEqual({ data: { ok: true } });
  });

  it("keeps the API message for JSON error responses", async () => {
    mock.onPost(endpoint, {
      status: 403,
      statusText: "Forbidden",
      payload: { message: "Bad credentials" },
    });

    const err = await request({ query: "q" }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(RequestError);
    expect((err as RequestError).message).toBe("Bad credentials");
    expect((err as RequestError).response).toStrictEqual({
      status: 403,
      data: { message: "Bad credentials" },
    });
  });

  it("turns an HTML error page into a RequestError with its HTTP status", async () => {
    mock.onPost(endpoint, {
      status: 502,
      statusText: "Bad Gateway",
      rawText: "<html><body>502 Bad Gateway</body></html>",
    });

    const err = await request({ query: "q" }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(RequestError);
    expect((err as RequestError).message).toBe(
      "GitHub API responded with HTTP 502 Bad Gateway",
    );
    expect((err as RequestError).response).toStrictEqual({
      status: 502,
      data: { message: "GitHub API responded with HTTP 502 Bad Gateway" },
    });
  });

  it("rejects malformed JSON on a 2xx response without a response object", async () => {
    mock.onPost(endpoint, { status: 200, rawText: "<html>oops</html>" });

    const err = await request({ query: "q" }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(RequestError);
    expect((err as RequestError).message).toBe(
      "GitHub API returned an invalid JSON response",
    );
    expect((err as RequestError).response).toBeUndefined();
  });

  it("rejects JSON null payloads instead of treating them as an object", async () => {
    mock.onPost(endpoint, { status: 200, rawText: "null" });

    await expect(request({ query: "q" })).rejects.toThrow(
      "GitHub API returned an unexpected JSON payload",
    );
  });
});
