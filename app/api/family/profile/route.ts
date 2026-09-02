import {
  FamilyProfileConfigurationError,
  FamilyProfileNotFoundError,
  FamilyProfileStoreError,
  FamilyProfileValidationError,
  getFamilyProfile,
  parseFamilyProfileUpdate,
  updateFamilyProfile,
} from "../../../lib/family-profile-service.js";
import {
  FamilyAccountNotFoundError,
  FamilyHomeConfigurationError,
  resolveFamilyHomeTarget,
} from "../../../lib/family-home-service.js";
import { authenticateSupabaseRequest } from "../../../lib/supabase-request-auth.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 16_384;

function errorMessage(code: string) {
  switch (code) {
    case "authentication_required":
      return "ログインが必要です。";
    case "family_account_not_found":
    case "family_profile_not_found":
      return "見守り対象がまだ登録されていません。管理者へお問い合わせください。";
    case "family_profile_invalid":
      return "入力内容を確認してください。";
    case "authentication_not_configured":
      return "ログイン設定を確認してください。";
    default:
      return "プロフィールを処理できませんでした。時間をおいて再度お試しください。";
  }
}

function errorResponse(status: number, code: string) {
  return Response.json(
    { error: { code, message: errorMessage(code) } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function serviceConfig() {
  return {
    supabaseUrl: process.env.SUPABASE_URL ?? "",
    supabaseSecretKey:
      process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  };
}

async function authenticatedTarget(request: Request) {
  const auth = await authenticateSupabaseRequest(request);
  if (!auth.configured) return { error: errorResponse(503, "authentication_not_configured") };
  if (!auth.user) return { error: errorResponse(401, "authentication_required") };
  const config = serviceConfig();
  const target = await resolveFamilyHomeTarget(config, auth.user.id);
  return { config, target };
}

function handledError(error: unknown) {
  if (error instanceof FamilyAccountNotFoundError) {
    return errorResponse(403, "family_account_not_found");
  }
  if (error instanceof FamilyProfileNotFoundError) {
    return errorResponse(403, "family_profile_not_found");
  }
  if (error instanceof FamilyHomeConfigurationError || error instanceof FamilyProfileConfigurationError) {
    return errorResponse(503, "family_profile_not_configured");
  }
  if (error instanceof FamilyProfileStoreError) {
    return errorResponse(503, "family_profile_unavailable");
  }
  return errorResponse(503, "family_profile_unavailable");
}

export async function GET(request: Request) {
  try {
    const auth = await authenticatedTarget(request);
    if (auth.error) return auth.error;
    const payload = await getFamilyProfile(auth.config!, auth.target!);
    return Response.json(payload, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return handledError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await authenticatedTarget(request);
    if (auth.error) return auth.error;
    const input = parseFamilyProfileUpdate(await readBoundedJson(request, MAX_REQUEST_BYTES));
    const payload = await updateFamilyProfile(auth.config!, auth.target!, input);
    return Response.json(payload, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
      return errorResponse(413, "family_profile_payload_too_large");
    }
    if (error instanceof FamilyProfileValidationError || error instanceof BoundedJsonRequestError) {
      return errorResponse(400, "family_profile_invalid");
    }
    return handledError(error);
  }
}
