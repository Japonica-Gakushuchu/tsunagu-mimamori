import { isBearerAuthorized } from "../../../lib/internal-api-auth.js";
import {
  BoundedJsonRequestError,
  readBoundedJson,
} from "../../../lib/bounded-json-request.js";
import {
  InternalFamilyCareSettingsConfigurationError,
  InternalFamilyCareSettingsStoreError,
  InternalFamilyCareSettingsValidationError,
  parseInternalFamilyCareSettingsInput,
  readInternalFamilyCareSettings,
} from "../../../lib/internal-family-care-settings-service.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAXIMUM_REQUEST_BYTES = 2_048;

function errorResponse(status: number, code: string) {
  return Response.json(
    { error: { code } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isBearerAuthorized(request, process.env.OBSERVATION_INGEST_KEY ?? "")) {
    return errorResponse(401, "family_care_settings_unauthorized");
  }
  try {
    const subject = parseInternalFamilyCareSettingsInput(
      await readBoundedJson(request, MAXIMUM_REQUEST_BYTES),
    );
    const settings = await readInternalFamilyCareSettings({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY
        ?? process.env.SUPABASE_SERVICE_ROLE_KEY
        ?? "",
    }, subject);
    return Response.json(settings, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
      return errorResponse(413, "family_care_settings_payload_too_large");
    }
    if (
      error instanceof InternalFamilyCareSettingsValidationError
      || error instanceof BoundedJsonRequestError
      || error instanceof SyntaxError
    ) {
      return errorResponse(400, "family_care_settings_invalid");
    }
    if (error instanceof InternalFamilyCareSettingsConfigurationError) {
      return errorResponse(503, "family_care_settings_not_configured");
    }
    if (
      error instanceof InternalFamilyCareSettingsStoreError
      && error.reason === "forbidden"
    ) {
      return errorResponse(403, "family_care_settings_forbidden");
    }
    return errorResponse(503, "family_care_settings_unavailable");
  }
}
