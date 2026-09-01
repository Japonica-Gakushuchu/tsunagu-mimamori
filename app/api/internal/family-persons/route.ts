import {
  FamilyPersonConfigurationError,
  FamilyPersonStoreError,
  FamilyPersonValidationError,
  parseFamilyPersonInput,
  provisionFamilyPerson,
} from "../../../lib/family-person-service.js";
import { isBearerAuthorized } from "../../../lib/internal-api-auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(status: number, code: string) {
  return Response.json(
    { error: { code } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isBearerAuthorized(request, process.env.OBSERVATION_INGEST_KEY ?? "")) {
    return errorResponse(401, "family_person_unauthorized");
  }
  try {
    const input = parseFamilyPersonInput(await request.json());
    await provisionFamilyPerson({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    }, input);
    return Response.json(
      { stored: true },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof FamilyPersonValidationError || error instanceof SyntaxError) {
      return errorResponse(400, "family_person_invalid");
    }
    if (error instanceof FamilyPersonConfigurationError) {
      return errorResponse(503, "family_person_store_not_configured");
    }
    if (error instanceof FamilyPersonStoreError) {
      return errorResponse(503, "family_person_store_unavailable");
    }
    return errorResponse(503, "family_person_store_unavailable");
  }
}
