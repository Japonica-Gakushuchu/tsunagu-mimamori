import {
  FamilyAccountNotFoundError,
  FamilyHomeConfigurationError,
  FamilyHomeNotFoundError,
  getFamilyHome,
  resolveFamilyHomeTarget,
} from "../../../lib/family-home-service.js";
import { authenticateSupabaseRequest } from "../../../lib/supabase-request-auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorMessage(code: string) {
  switch (code) {
    case "authentication_required":
      return "ログインが必要です。";
    case "family_account_not_found":
    case "family_home_target_not_found":
      return "見守り対象がまだ登録されていません。管理者へお問い合わせください。";
    case "authentication_not_configured":
      return "ログイン設定を確認してください。";
    default:
      return "今日の様子を取得できませんでした。時間をおいて再度お試しください。";
  }
}

function errorResponse(status: number, code: string) {
  return Response.json(
    {
      error: {
        code,
        message: errorMessage(code),
      },
    },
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

function localDemoScope(request: Request) {
  if (process.env.ALLOW_LOCAL_DEMO_DATA !== "true" || process.env.VERCEL) return null;
  const hostname = new URL(request.url).hostname;
  if (hostname !== "localhost" && hostname !== "127.0.0.1") return null;
  return {
    familyId: process.env.DEMO_FAMILY_ID ?? "",
    elderlyUserId: process.env.DEMO_ELDERLY_USER_ID ?? "",
  };
}

export async function GET(request: Request) {
  try {
    const auth = await authenticateSupabaseRequest(request);
    if (auth.configured && !auth.user) {
      return errorResponse(401, "authentication_required");
    }

    const config = serviceConfig();
    const scope = auth.user
      ? await resolveFamilyHomeTarget(config, auth.user.id)
      : localDemoScope(request);
    if (!scope) return errorResponse(503, "authentication_not_configured");

    const payload = await getFamilyHome(config, scope);

    return Response.json(payload, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof FamilyAccountNotFoundError) {
      return errorResponse(403, "family_account_not_found");
    }
    if (error instanceof FamilyHomeConfigurationError) {
      return errorResponse(503, "family_home_not_configured");
    }
    if (error instanceof FamilyHomeNotFoundError) {
      return errorResponse(403, "family_home_target_not_found");
    }
    return errorResponse(503, "family_home_unavailable");
  }
}
