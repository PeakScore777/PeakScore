/**
 * Bound how long the caller waits for a Promise-like operation.
 * The underlying operation is not cancelled; this is useful for UI/server
 * fallbacks when the upstream client does not expose AbortSignal support.
 */
export async function withTimeout<T>(
  operation: PromiseLike<T>,
  timeoutMs: number,
  message = "La operación tardó demasiado.",
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
  });

  try {
    return await Promise.race([Promise.resolve(operation), timeout]);
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}
