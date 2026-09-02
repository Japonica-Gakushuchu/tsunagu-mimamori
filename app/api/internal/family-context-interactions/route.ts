import {
  FamilyContextInteractionConfigurationError,
  FamilyContextInteractionStoreError,
  FamilyContextInteractionValidationError,
  parseFamilyContextInteractionInput,
  saveFamilyContextInteractions,
} from "../../../lib/family-context-interaction-service.js";
import { isBearerAuthorized } from "../../../lib/internal-api-auth.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 16_384;

function errorResponse(status: number, code: string) {
  return Response.json(
    { error: { code } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isBearerAuthorized(request, process.env.OBSERVATION_INGEST_KEY ?? "")) {
    return errorResponse(401, "family_context_interaction_unauthorized");
  }

  try {
    const value = await readBoundedJson(request, MAX_REQUEST_BYTES);
    const input = parseFamilyContextInteractionInput(value);
    const stored = await saveFamilyContextInteractions({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY
        ?? process.env.SUPABASE_SERVICE_ROLE_KEY
        ?? "",
    }, input);
    return Response.json(
      { stored },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
      return errorResponse(413, "family_context_interaction_payload_too_large");
    }
    if (error instanceof FamilyContextInteractionValidationError || error instanceof BoundedJsonRequestError) {
      return errorResponse(400, "family_context_interaction_invalid");
    }
    if (error instanceof FamilyContextInteractionConfigurationError) {
      return errorResponse(503, "family_context_interaction_store_not_configured");
    }
    if (
      error instanceof FamilyContextInteractionStoreError
      && error.reason === "invalid_reference"
    ) {
      return errorResponse(409, "family_context_interaction_invalid_reference");
    }
    return errorResponse(503, "family_context_interaction_store_unavailable");
  }
}
