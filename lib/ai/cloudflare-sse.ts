/**
 * Extract incremental text from a Cloudflare Workers AI server-sent event.
 * Gemma chat streaming uses OpenAI-compatible choices[].delta.content chunks.
 */
export function extractCloudflareTextDelta(serialized: string): string | null {
  const value = serialized.trim();
  if (!value || value === "[DONE]") return null;

  let payload: unknown;
  try {
    payload = JSON.parse(value);
  } catch {
    return null;
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;

  const event = payload as {
    error?: unknown;
    response?: unknown;
    text?: unknown;
    result?: { response?: unknown } | unknown;
    choices?: Array<{
      delta?: { content?: unknown };
      message?: { content?: unknown };
    }>;
  };

  if (event.error) {
    const detail = typeof event.error === "string"
      ? event.error
      : typeof (event.error as { message?: unknown })?.message === "string"
        ? String((event.error as { message: string }).message)
        : "Workers AI stream returned an error.";
    throw new Error(detail.slice(0, 220));
  }

  const choice = event.choices?.[0];
  const content = choice?.delta?.content
    ?? choice?.message?.content
    ?? event.response
    ?? event.text
    ?? (event.result && typeof event.result === "object"
      ? (event.result as { response?: unknown }).response
      : undefined);

  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.flatMap((part) => (
      part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string"
        ? [(part as { text: string }).text]
        : []
    )).join("");
  }
  return null;
}
