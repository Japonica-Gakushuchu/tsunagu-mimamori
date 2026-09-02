import {
  archiveFamilyConversationContext,
  createFamilyConversationContext,
  FamilyConversationContextError,
  listFamilyConversationContexts,
  listRecentFamilyConversationContextResponses,
} from "../../../lib/family-conversation-context-service.js";
import { authenticateSupabaseRequest } from "../../../lib/supabase-request-auth.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 4_096;

function serviceConfig() {
  return {
    supabaseUrl: process.env.SUPABASE_URL ?? "",
    supabaseSecretKey:
      process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  };
}

function errorMessage(code: string) {
  switch (code) {
    case "authentication_required":
      return "ログインが必要です。";
    case "family_account_not_found":
      return "ご家族のアカウント設定を確認してください。";
    case "invalid_context_content":
      return "1〜160文字で入力してください。";
    case "invalid_context_id":
      return "終了する話題を確認してください。";
    case "invalid_context_usage_mode":
      return "話題の種類を確認してください。";
    case "invalid_context_expiration":
      return "期限の日付を確認してください。";
    case "context_limit_reached":
      return "登録できる内容は5件までです。";
    case "context_not_found":
      return "指定された内容は見つかりませんでした。";
    default:
      return "MIMORIAへの伝言を処理できませんでした。時間をおいて再度お試しください。";
  }
}

function errorResponse(status: number, code: string) {
  return Response.json(
    { error: { code, message: errorMessage(code) } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

async function authenticatedUser(request: Request) {
  const auth = await authenticateSupabaseRequest(request);
  if (!auth.configured) return errorResponse(503, "authentication_not_configured");
  if (!auth.user) return errorResponse(401, "authentication_required");
  return auth.user;
}

function handleError(error: unknown, invalidBodyCode = "invalid_context_content") {
  if (error instanceof BoundedJsonRequestError && error.reason === "too_large") {
    return errorResponse(413, "family_context_payload_too_large");
  }
  if (error instanceof BoundedJsonRequestError) {
    return errorResponse(400, invalidBodyCode);
  }
  if (error instanceof FamilyConversationContextError) {
    return errorResponse(error.status, error.code);
  }
  return errorResponse(503, "family_context_unavailable");
}

export async function GET(request: Request) {
  const user = await authenticatedUser(request);
  if (user instanceof Response) return user;
  try {
    const [items, recentResponses] = await Promise.all([
      listFamilyConversationContexts(serviceConfig(), user.id),
      listRecentFamilyConversationContextResponses(serviceConfig(), user.id),
    ]);
    return Response.json(
      { items, recent_responses: recentResponses },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return handleError(error, "invalid_context_id");
  }
}

export async function POST(request: Request) {
  const user = await authenticatedUser(request);
  if (user instanceof Response) return user;
  try {
    const item = await createFamilyConversationContext(
      serviceConfig(),
      user.id,
      await readBoundedJson(request, MAX_REQUEST_BYTES),
    );
    return Response.json(
      { item },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  const user = await authenticatedUser(request);
  if (user instanceof Response) return user;
  try {
    await archiveFamilyConversationContext(
      serviceConfig(),
      user.id,
      await readBoundedJson(request, MAX_REQUEST_BYTES),
    );
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}
