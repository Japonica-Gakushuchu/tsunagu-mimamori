import {
  ObservationStoreConfigurationError,
  ObservationStoreError,
  ObservationValidationError,
  parseObservationInput,
  saveObservation,
} from "../../../lib/observation-service.js";
import { isBearerAuthorized } from "../../../lib/internal-api-auth.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 16_384;

function response(status: number, code: string) {
  return Response.json(
    { error: { code } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const ingestKey = process.env.OBSERVATION_INGEST_KEY ?? "";
  if (!isBearerAuthorized(request, ingestKey)) {
    return response(401, "observation_unauthorized");
  }

  try {
    const rawInput = await readBoundedJson(request, MAX_REQUEST_BYTES);
    const input = parseObservationInput(rawInput);
    await saveObservation({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    }, input);

    return Response.json(
      { stored: true },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
      return response(413, "observation_payload_too_large");
    }
    if (error instanceof ObservationValidationError || error instanceof BoundedJsonRequestError) {
      return response(400, "observation_invalid");
    }
    if (error instanceof ObservationStoreConfigurationError) {
      return response(503, "observation_store_not_configured");
    }
    if (error instanceof ObservationStoreError) {
      return response(503, "observation_store_unavailable");
    }
    return response(503, "observation_store_unavailable");
  }
}
