import {
  FamilyHomeConfigurationError,
  FamilyHomeNotFoundError,
  getFamilyHome,
} from "../../../lib/family-home-service.js";
import { authenticateSupabaseRequest } from "../../../lib/supabase-request-auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(status: number, code: string) {
  return Response.json(
    {
      error: {
        code,
        message: "今日の様子を取得できませんでした。時間をおいて再度お試しください。",
      },
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  try {
    const auth = await authenticateSupabaseRequest(request);
    if (process.env.VERCEL && !auth.configured) {
      return Response.json(
        { error: { code: "authentication_not_configured", message: "ログイン設定を確認してください。" } },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (auth.configured && !auth.user) {
      return Response.json(
        { error: { code: "authentication_required", message: "ログインが必要です。" } },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const payload = await getFamilyHome({
      supabaseUrl: process.env.SUPABASE_URL ?? "",
      supabaseSecretKey:
        process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
      demoElderlyUserId: process.env.DEMO_ELDERLY_USER_ID ?? "",
      demoFamilyId: process.env.DEMO_FAMILY_ID ?? "",
    });

    return Response.json(payload, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof FamilyHomeConfigurationError) {
      return errorResponse(503, "family_home_not_configured");
    }
    if (error instanceof FamilyHomeNotFoundError) {
      return errorResponse(404, "elderly_user_not_found");
    }
    return errorResponse(503, "family_home_unavailable");
  }
}
