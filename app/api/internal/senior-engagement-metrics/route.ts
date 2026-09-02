import { isBearerAuthorized } from "../../../lib/internal-api-auth.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";
import {
  parseSeniorEngagementMetrics,
  saveSeniorEngagementMetrics,
  SeniorEngagementConfigurationError,
  SeniorEngagementStoreError,
  SeniorEngagementValidationError,
} from "../../../lib/senior-engagement-service.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(status: number, code: string) {
  return Response.json({ error: { code } }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  if (!isBearerAuthorized(request, process.env.OBSERVATION_INGEST_KEY ?? "")) {
    return errorResponse(401, "senior_engagement_unauthorized");
  }
  try {
    const value = await readBoundedJson(request, 16_384);
    const storedCallSequenceNumber = await saveSeniorEngagementMetrics({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY
        ?? process.env.SUPABASE_SERVICE_ROLE_KEY
        ?? "",
    }, parseSeniorEngagementMetrics(value));
    return Response.json({ stored: true, call_sequence_number: storedCallSequenceNumber }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
      return errorResponse(413, "senior_engagement_payload_too_large");
    }
    if (error instanceof SeniorEngagementValidationError || error instanceof BoundedJsonRequestError) {
      return errorResponse(400, "senior_engagement_invalid");
    }
    if (error instanceof SeniorEngagementConfigurationError) {
      return errorResponse(503, "senior_engagement_store_not_configured");
    }
    if (error instanceof SeniorEngagementStoreError && error.reason === "invalid_reference") {
      return errorResponse(409, "senior_engagement_invalid_reference");
    }
    return errorResponse(503, "senior_engagement_store_unavailable");
  }
}
