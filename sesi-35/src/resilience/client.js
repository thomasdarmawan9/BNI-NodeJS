export class CircuitBreaker {
  constructor({ threshold = 3, cooldownMs = 1000, now = Date.now } = {}) {
    this.threshold = threshold;
    this.cooldownMs = cooldownMs;
    this.now = now;
    this.failures = 0;
    this.openedAt = null;
    this.probing = false;
  }
  async run(task) {
    if (this.openedAt !== null) {
      if (this.now() - this.openedAt < this.cooldownMs || this.probing)
        throw new Error("CIRCUIT_OPEN");
      this.probing = true;
    }
    try {
      const result = await task();
      this.failures = 0;
      this.openedAt = null;
      return result;
    } catch (error) {
      this.failures++;
      if (this.failures >= this.threshold) this.openedAt = this.now();
      throw error;
    } finally {
      this.probing = false;
    }
  }
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function getJson(
  url,
  {
    timeoutMs = 1000,
    retries = 2,
    correlationId,
    fetchImpl = fetch,
    sleep = pause,
    random = Math.random,
    breaker,
  } = {},
) {
  if (
    !Number.isInteger(retries) ||
    retries < 0 ||
    retries > 3 ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1
  )
    throw new Error("INVALID_RETRY_OPTIONS");
  const attempt = async () => {
    for (let count = 0; count <= retries; count++) {
      try {
        // GET saja: tidak pernah mengulang POST transfer secara otomatis.
        const response = await fetchImpl(url, {
          method: "GET",
          signal: AbortSignal.timeout(timeoutMs),
          headers: correlationId ? { "X-Request-Id": correlationId } : {},
        });
        if (!response.ok) {
          const error = Object.assign(
            new Error("UPSTREAM_HTTP_" + response.status),
            { retryable: response.status >= 500 },
          );
          throw error;
        }
        return await response.json();
      } catch (error) {
        if (error.retryable === false || count === retries) throw error;
        await sleep(Math.floor(50 * 2 ** count * (0.5 + random())));
      }
    }
  };
  return breaker ? breaker.run(attempt) : attempt();
}
