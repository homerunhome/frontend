type ApiErrorBody = { code?: string; message?: string };

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export class ApiTransportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiTransportError';
  }
}

type RequestOptions<T> = {
  timeoutMs?: number;
  readSuccess?: (response: Response) => Promise<T>;
};

/** The deadline covers both response headers and the complete response body. */
export async function request<T>(path: string, init?: RequestInit, options: RequestOptions<T> = {}): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort(init?.signal?.reason);
  if (init?.signal?.aborted) abort();
  else init?.signal?.addEventListener('abort', abort, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? 15_000);
  let response: Response | undefined;
  try {
    const headers = new Headers(init?.headers);
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    response = await fetch(path, { ...init, headers, signal: controller.signal });
    if (response.ok && options.readSuccess) return await options.readSuccess(response);

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try { payload = JSON.parse(text) as unknown; }
      catch { if (response.ok) throw new ApiTransportError('서버 응답을 읽을 수 없어요. 다시 확인해 주세요.'); }
    }
    if (!response.ok) {
      const error = payload as ApiErrorBody | null;
      throw new ApiRequestError(response.status, error?.message || '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', error?.code);
    }
    return payload as T;
  } catch (cause) {
    if (init?.signal?.aborted) throw init.signal.reason;
    if (cause instanceof ApiRequestError || cause instanceof ApiTransportError) throw cause;
    // A received rejection is not an ambiguous save, even if its error body is interrupted.
    if (response && !response.ok) throw new ApiRequestError(response.status, '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
    throw new ApiTransportError(timedOut
      ? '서버 응답이 지연되고 있어요. 잠시 후 다시 시도해 주세요.'
      : '서버와 연결이 끊겼어요. 연결 상태를 확인하고 다시 시도해 주세요.');
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener('abort', abort);
  }
}
