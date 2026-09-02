import { isBearerAuthorized } from "../../../lib/internal-api-auth.js";
import {
  InternalFamilyContextConfigurationError,
  InternalFamilyContextStoreError,
  InternalFamilyContextValidationError,
  listInternalFamilyConversationContexts,
  parseInternalFamilyContextInput,
} from "../../../lib/internal-family-conversation-context-service.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 4_096;

function errorResponse(status: number, code: string) {
  return Response.json(
    { error: { code } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isBearerAuthorized(request, process.env.OBSERVATION_INGEST_KEY ?? "")) {
    return errorResponse(401, "family_context_unauthorized");
  }
  try {
    const subject = parseInternalFamilyContextInput(await readBoundedJson(request, MAX_REQUEST_BYTES));
    const items = await listInternalFamilyConversationContexts({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY
        ?? process.env.SUPABASE_SERVICE_ROLE_KEY
        ?? "",
    }, subject);
    return Response.json(
      { items },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (
      error instanceof InternalFamilyContextValidationError
      || (error instanceof BoundedJsonRequestError && error.reason === "invalid")
    ) {
      return errorResponse(400, "family_context_invalid");
    }
    if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
      return errorResponse(413, "family_context_payload_too_large");
    }
    if (error instanceof InternalFamilyContextConfigurationError) {
      return errorResponse(503, "family_context_not_configured");
    }
    if (
      error instanceof InternalFamilyContextStoreError
      && error.reason === "forbidden"
    ) {
      return errorResponse(403, "family_context_forbidden");
    }
    return errorResponse(503, "family_context_unavailable");
  }
}
