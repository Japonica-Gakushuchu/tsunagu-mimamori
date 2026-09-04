import {
  DemoContractError,
  parseDemoAnalysisRequest,
} from "../../../demo/demo-call-contract.js";
import { analyzeDemoTranscript, DemoAnalysisError } from "../../../lib/demo-analysis-service.js";
import { authorizeDemoApiRequest } from "../../../lib/demo-api-auth.js";
import { demoCallMaximumSeconds } from "../../../lib/demo-realtime-service.js";
import { BoundedJsonRequestError, readBoundedJson } from "../../../lib/bounded-json-request.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAXIMUM_REQUEST_BYTES = 65_536;

type AnalysisErrorCode = DemoAnalysisError["code"] | "invalid_request" | "payload_too_large";

function errorMessage(code: AnalysisErrorCode) {
  switch (code) {
    case "invalid_request":
      return "会話記録の内容を確認してください。";
    case "payload_too_large":
      return "会話記録が大きすぎます。";
    case "not_configured":
      return "音声デモの設定を確認してください。";
    case "rate_limited":
      return "ただいま混み合っています。少し待ってからお試しください。";
    default:
      return "会話結果を作成できませんでした。時間をおいてお試しください。";
  }
}
function errorResponse(status: number, code: AnalysisErrorCode) {
  return Response.json(
    { error: { code, message: errorMessage(code) } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const authorization = await authorizeDemoApiRequest(request);
  if (!authorization.authorized) return authorization.response;

  try {
    const input = parseDemoAnalysisRequest(
      await readBoundedJson(request, MAXIMUM_REQUEST_BYTES),
      demoCallMaximumSeconds(),
    );
    const result = await analyzeDemoTranscript({
      request: input,
      safetyIdentifier: authorization.safetyIdentifier,
    });
    return Response.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof BoundedJsonRequestError) {
      return errorResponse(
        error.reason === "too_large" ? 413 : 400,
        error.reason === "too_large" ? "payload_too_large" : "invalid_request",
      );
    }
    if (error instanceof DemoContractError) {
      return errorResponse(
        error.code === "too_large" ? 413 : 400,
        error.code === "too_large" ? "payload_too_large" : "invalid_request",
      );
    }
    if (error instanceof DemoAnalysisError) {
      return errorResponse(error.status, error.code);
    }
    return errorResponse(502, "invalid_response");
  }
}
