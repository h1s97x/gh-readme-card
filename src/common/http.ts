/** GitHub's GraphQL endpoint; the only host the project talks to for user data. */
const GITHUB_GRAPHQL_ENDPOINT = "https://api.github.com/graphql";

/**
 * Identifies this project to GitHub's API.
 *
 * GitHub requires a `User-Agent` on every request and rejects calls without
 * one. Set `USER_AGENT` to identify your own deployment.
 */
const USER_AGENT =
  process.env.USER_AGENT ??
  "gh-readme-card (https://github.com/h1s97x/gh-readme-card)";

/** A response from the GitHub API, or the error response it rejected with. */
export interface GitHubResponse<TData = unknown> {
  data: TData;
  /** HTTP status, for callers that branch on it. */
  status: number;
  /** HTTP status text, surfaced in error messages. */
  statusText: string;
}

/**
 * A rejected GitHub call, carrying the response so callers can read the error
 * body instead of only a message.
 */
export class RequestError extends Error {
  response?: {
    status: number;
    data: { message?: string };
  };

  constructor(message: string, response?: RequestError["response"]) {
    super(message);
    this.name = "RequestError";
    this.response = response;
  }
}

/**
 * Parse a JSON response body, turning HTML error pages or malformed payloads
 * into a RequestError instead of a raw SyntaxError.
 *
 * Non-2xx responses keep their status so callers can still inspect them; a
 * 2xx response with an invalid body is thrown without a response and is not
 * mistaken for an API answer.
 *
 * @param response Fetch response to read.
 * @returns The parsed object body.
 * @throws {RequestError} When the body is not a JSON object.
 */
const readJsonResponse = async <T>(response: Response): Promise<T> => {
  const text = await response.text();
  const httpMessage = `GitHub API responded with HTTP ${response.status}${
    response.statusText ? ` ${response.statusText}` : ""
  }`;
  const failureResponse = response.ok
    ? undefined
    : { status: response.status, data: { message: httpMessage } };

  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new RequestError(
      response.ok
        ? "GitHub API returned an invalid JSON response"
        : httpMessage,
      failureResponse,
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestError(
      response.ok
        ? "GitHub API returned an unexpected JSON payload"
        : httpMessage,
      failureResponse,
    );
  }

  return body as T;
};

/**
 * Send a GraphQL request to the GitHub API.
 *
 * Uses the global `fetch` rather than a client library, which is what lets the
 * action run straight from a checkout with nothing installed.
 *
 * @typeParam TResponse Shape the caller expects back in `data`.
 * @param data Request data — the query text and its variables.
 * @param headers Request headers, including the `Authorization` token.
 * @returns The parsed response body.
 * @throws {RequestError} When GitHub answers with a non-2xx status.
 */
const request = async <TResponse = unknown>(
  data: { query: string; variables?: unknown },
  headers: Record<string, string> = {},
): Promise<GitHubResponse<TResponse>> => {
  const response = await fetch(GITHUB_GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
      ...headers,
    },
    body: JSON.stringify(data),
  });

  const body = await readJsonResponse<TResponse>(response);

  if (!response.ok) {
    throw new RequestError(
      (body as { message?: string }).message ?? response.statusText,
      {
        status: response.status,
        data: body as { message?: string },
      },
    );
  }

  return {
    data: body,
    status: response.status,
    statusText: response.statusText,
  };
};

export { GITHUB_GRAPHQL_ENDPOINT, USER_AGENT, readJsonResponse, request };
