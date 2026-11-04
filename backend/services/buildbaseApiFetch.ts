type ApiResponse = { ok: boolean; status: number; statusText: string; text(): Promise<string> };
export async function fetchBuildbaseWithRetry<T>(options: {
 request: () => Promise<ApiResponse>; attempts: number;
 onHealth: (healthy: boolean) => Promise<void>;
 valid: (payload: unknown) => payload is T;
 pause?: (milliseconds: number) => Promise<void>;
}): Promise<T> {
 let lastError: Error | null = null;
 const pause = options.pause ?? (milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)));
 const report = async (healthy: boolean) => {
  try { await options.onHealth(healthy); }
  catch { console.error('Unable to update the automatic Buildbase announcement.'); }
 };
 for (let attempt = 1; attempt <= options.attempts; attempt++) {
  let retryable = true;
  try {
   const response = await options.request();
   const body = await response.text();
   if (!response.ok) {
    lastError = new Error(`BuildBase sync failed (${response.status}): ${(body.trim() || response.statusText || 'empty response body').slice(0, 500)}`);
    retryable = response.status >= 500 || response.status === 429;
   } else if (!body.trim()) {
    lastError = new Error(`BuildBase returned an empty response (HTTP ${response.status})`);
   } else {
    let payload: unknown;
    try { payload = JSON.parse(body); }
    catch { lastError = new Error(`BuildBase returned invalid JSON (HTTP ${response.status}): ${body.slice(0, 500)}`); }
    if (options.valid(payload)) { await report(true); return payload; }
    lastError ??= new Error('BuildBase returned an invalid inventory payload');
   }
  } catch (error) { lastError = error instanceof Error ? error : new Error(String(error)); }
  // Publish before waiting for an internal retry.
  await report(false);
  if (!retryable) throw lastError;
  if (attempt < options.attempts) await pause(attempt * 500);
 }
 throw new Error(`BuildBase fetch failed after ${options.attempts} attempts: ${lastError?.message ?? 'Unknown error'}`);
}
