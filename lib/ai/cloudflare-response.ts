/**
 * Extract plain text from Cloudflare Workers AI model results.
 *
 * The REST /ai/run endpoint wraps a model-specific result in { result }.
 * Chat models such as Gemma 4 return an OpenAI-compatible completion inside
 * that result: { choices: [{ message: { content } }] }. Other tasks may expose
 * response or text directly.
 */
export function extractCloudflareText(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  const result = value as Record<string, unknown>;
  for (const candidate of [result.response, result.text]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }

  if (Array.isArray(result.choices)) {
    const first = result.choices[0];
    if (first && typeof first === "object" && !Array.isArray(first)) {
      const message = (first as { message?: unknown }).message;
      if (message && typeof message === "object" && !Array.isArray(message)) {
        const content = (message as { content?: unknown }).content;
        if (typeof content === "string") return content.trim();
        if (Array.isArray(content)) {
          return content
            .map((part) => {
              if (!part || typeof part !== "object" || Array.isArray(part)) return "";
              const text = (part as { text?: unknown }).text;
              return typeof text === "string" ? text : "";
            })
            .join("")
            .trim();
        }
      }
    }
  }

  if (result.response && typeof result.response === "object") {
    return extractCloudflareText(result.response);
  }
  return "";
}
