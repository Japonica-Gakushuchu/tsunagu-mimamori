export type BoundedJsonFailure = "invalid" | "too_large";

export class BoundedJsonRequestError extends Error {
  readonly reason: BoundedJsonFailure;

  constructor(reason: BoundedJsonFailure) {
    super(`JSON request body is ${reason}`);
    this.name = "BoundedJsonRequestError";
    this.reason = reason;
  }
}

export async function readBoundedJson(
  request: Request,
  maximumBytes: number,
): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      throw new BoundedJsonRequestError("invalid");
    }
    const parsedLength = Number(contentLength);
    if (!Number.isSafeInteger(parsedLength)) {
      throw new BoundedJsonRequestError("invalid");
    }
    if (parsedLength > maximumBytes) {
      throw new BoundedJsonRequestError("too_large");
    }
  }

  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new BoundedJsonRequestError("invalid");
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      receivedBytes += value.byteLength;
      if (receivedBytes > maximumBytes) {
        await reader.cancel().catch(() => undefined);
        throw new BoundedJsonRequestError("too_large");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof BoundedJsonRequestError) throw error;
    throw new BoundedJsonRequestError("invalid");
  }

  try {
    const bytes = new Uint8Array(receivedBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return JSON.parse(text) as unknown;
  } catch {
    throw new BoundedJsonRequestError("invalid");
  }
}
