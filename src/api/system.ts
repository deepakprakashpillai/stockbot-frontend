import { getRuntimeConfig } from "../lib/config";
import { authenticatedFetch } from "./client";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly requestId?: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

function requestId(response: Response): string | undefined {
  return response.headers.get("X-Request-ID") ?? undefined;
}

type HealthResponse = { status: string };
type ReadinessResponse = { status: string; checks?: Record<string, string> };
type SystemResponse = { api_version: string; [key: string]: unknown };

async function getJson<T>(path: string, failure: string, allowError = false) {
  const response = await authenticatedFetch(
    `${getRuntimeConfig().apiBaseUrl}${path}`,
    { headers: { Accept: "application/json" } },
  );
  if (!response.ok && !allowError) {
    throw new ApiError(failure, requestId(response), response.status);
  }
  try {
    return { data: (await response.json()) as T, response };
  } catch {
    throw new ApiError(failure, requestId(response), response.status);
  }
}

/** Health checks used by the live backend smoke test (`pnpm test:live-api`). */
export async function getSystemStatus() {
  const [health, readiness, system] = await Promise.all([
    getJson<HealthResponse>("/health", "The API health check failed."),
    getJson<ReadinessResponse>(
      "/ready",
      "The API readiness check returned no details.",
      true,
    ),
    getJson<SystemResponse>("/api/v1/system", "The API system check failed."),
  ]);
  return {
    health: health.data,
    readiness: readiness.data,
    system: system.data,
    requestId: requestId(readiness.response),
  };
}
