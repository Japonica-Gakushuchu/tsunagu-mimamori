import {
  FamilyAccountNotFoundError,
  FamilyHomeConfigurationError,
  resolveFamilyHomeTarget,
} from "../../../lib/family-home-service.js";
import {
  FamilyRecordsQueryError,
  FamilyRecordsRangeError,
  getFamilyRecords,
  parseFamilyRecordsRange,
} from "../../../lib/family-records-service.js";
import { authenticateSupabaseRequest } from "../../../lib/supabase-request-auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorMessage(code: string) {
  switch (code) {
    case "authentication_required":
      return "ログインが必要です。";
    case "family_account_not_found":
      return "見守り対象がまだ登録されていません。管理者へお問い合わせください。";
    case "invalid_date_range":
      return "日付は1か月、または93日以内の開始日と終了日で指定してください。";
    case "authentication_not_configured":
      return "ログイン設定を確認してください。";
    default:
      return "記録を取得できませんでした。時間をおいて再度お試しください。";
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

export async function GET(request: Request) {
  try {
    const auth = await authenticateSupabaseRequest(request);
    if (!auth.configured) return errorResponse(503, "authentication_not_configured");
    if (!auth.user) return errorResponse(401, "authentication_required");

    const config = serviceConfig();
    const range = parseFamilyRecordsRange(new URL(request.url).searchParams);
    const target = await resolveFamilyHomeTarget(config, auth.user.id);
    const payload = await getFamilyRecords(config, target, range);

    return Response.json(payload, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof FamilyRecordsRangeError) {
      return errorResponse(400, "invalid_date_range");
    }
    if (error instanceof FamilyAccountNotFoundError) {
      return errorResponse(403, "family_account_not_found");
    }
    if (
      error instanceof FamilyHomeConfigurationError
      || error instanceof FamilyRecordsQueryError
    ) {
      return errorResponse(503, "family_records_unavailable");
    }
    return errorResponse(503, "family_records_unavailable");
  }
}
