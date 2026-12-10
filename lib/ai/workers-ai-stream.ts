/**
 * Decoder for Workers AI streamed text (stream: true → text/event-stream).
 *
 * The /ai/run endpoint sends Server-Sent Events, one per generated piece:
 *   data: {"response":"New"}\n\n
 *   data: {"response":" York"}\n\n
 *   data: [DONE]\n\n
 * Some models answer in the OpenAI shape instead
 * (data: {"choices":[{"delta":{"content":"…"}}]}), and an event may carry
 * extra fields ("p", "usage") or an error. Network chunks split anywhere:
 * inside a JSON event, between "\r" and "\n", or inside a multi-byte UTF-8
 * character, so bytes are decoded in streaming mode and events are only
 * parsed once their blank-line terminator has arrived.
 *
 * Pure (no network): the route feeds it bytes; tests feed it odd splits.
 */

export type WorkersAIStreamEvent =
  | { kind: "text"; text: string }
  | { kind: "done" }
  | { kind: "error"; message: string; code?: number };

export function createWorkersAIStreamDecoder(onEvent: (event: WorkersAIStreamEvent) => void) {
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let done = false;

  const handleEvent = (block: string) => {
    // An SSE event may span several "data:" lines; they join with "\n".
    const data = block.split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (!data) return;
    if (data.trim() === "[DONE]") {
      if (!done) { done = true; onEvent({ kind: "done" }); }
      return;
    }
    let payload: unknown;
    try {
      payload = JSON.parse(data);
    } catch {
      return; // a malformed event is skipped; the stream continues
    }
    if (!payload || typeof payload !== "object") return;
    const record = payload as Record<string, unknown>;
    const errors = Array.isArray(record.errors) ? record.errors as Array<{ message?: unknown; code?: unknown }> : null;
    if (record.error !== undefined || (errors && errors.length && record.success === false)) {
      const first = errors?.[0];
      onEvent({
        kind: "error",
        message: typeof record.error === "string" ? record.error : typeof first?.message === "string" ? first.message : "stream error",
        ...(typeof first?.code === "number" ? { code: first.code } : {}),
      });
      return;
    }
    const choice = Array.isArray(record.choices) ? record.choices[0] as { delta?: { content?: unknown }; text?: unknown } | undefined : undefined;
    const text = typeof record.response === "string" ? record.response
      : typeof choice?.delta?.content === "string" ? choice.delta.content
      : typeof choice?.text === "string" ? choice.text
      : "";
    if (text) onEvent({ kind: "text", text });
  };

  const drain = () => {
    buffer = buffer.replace(/\r\n?/g, "\n");
    for (let end = buffer.indexOf("\n\n"); end >= 0; end = buffer.indexOf("\n\n")) {
      handleEvent(buffer.slice(0, end));
      buffer = buffer.slice(end + 2);
    }
  };

  return {
    push(bytes: Uint8Array) {
      buffer += decoder.decode(bytes, { stream: true });
      // A lone "\r" at the end may be the first half of "\r\n": wait for more.
      if (buffer.endsWith("\r")) return;
      drain();
    },
    /** Flushes a last event that had no blank line after it. */
    end() {
      buffer += decoder.decode();
      drain();
      if (buffer.trim()) handleEvent(buffer.replace(/\r\n?/g, "\n"));
      buffer = "";
    },
    get done() {
      return done;
    },
  };
}
