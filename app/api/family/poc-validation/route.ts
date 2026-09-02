import { getPocValidation, PocValidationError } from "../../../lib/poc-validation-service.js";
import { authenticateSupabaseRequest } from "../../../lib/supabase-request-auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(status: number, code: string) {
  return Response.json({ error: { code } }, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const auth = await authenticateSupabaseRequest(request);
  if (!auth.configured) return errorResponse(503, "authentication_not_configured");
  if (!auth.user) return errorResponse(401, "authentication_required");
  const personId = new URL(request.url).searchParams.get("person_id");
  try {
    const summary = await getPocValidation({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY
        ?? process.env.SUPABASE_SERVICE_ROLE_KEY
        ?? "",
    }, auth.user.id, personId);
    return Response.json(summary, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof PocValidationError && error.code === "forbidden") {
      return errorResponse(403, "poc_validation_forbidden");
    }
    if (error instanceof PocValidationError && error.code === "not_configured") {
      return errorResponse(503, "poc_validation_not_configured");
    }
    return errorResponse(503, "poc_validation_unavailable");
  }
}
