import {
  CallResultStoreConfigurationError,
  CallResultStoreError,
  CallResultValidationError,
  parseCallResultInput,
  saveCallResult,
} from "../../../lib/call-result-service.js";
import { isBearerAuthorized } from "../../../lib/internal-api-auth.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 32_768;

function errorResponse(status: number, code: string) {
  return Response.json(
    { error: { code } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isBearerAuthorized(request, process.env.OBSERVATION_INGEST_KEY ?? "")) {
    return errorResponse(401, "call_result_unauthorized");
  }

  try {
    const rawInput = await readBoundedJson(request, MAX_REQUEST_BYTES);
    const input = parseCallResultInput(rawInput);
    await saveCallResult({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY
        ?? process.env.SUPABASE_SERVICE_ROLE_KEY
        ?? "",
    }, input);

    return Response.json(
      { stored: true },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
      return errorResponse(413, "call_result_payload_too_large");
    }
    if (error instanceof CallResultValidationError || error instanceof BoundedJsonRequestError) {
      return errorResponse(400, "call_result_invalid");
    }
    if (error instanceof CallResultStoreConfigurationError) {
      return errorResponse(503, "call_result_store_not_configured");
    }
    if (error instanceof CallResultStoreError) {
      return errorResponse(503, "call_result_store_unavailable");
    }
    return errorResponse(503, "call_result_store_unavailable");
  }
}
