import { ApiRequestError, ApiTransportError, request } from './http.ts';

export type SavedItinerary = { id: number };

export class SaveResultUnknownError extends Error {
  readonly itineraryId: number | null;

  constructor(itineraryId: number | null) {
    super(itineraryId
      ? '저장 결과를 확인하지 못했어요. 저장된 일정을 다시 열어 변경 내용이 반영됐는지 확인해 주세요. 입력 내용은 유지됩니다.'
      : '저장 결과를 확인하지 못했어요. 서버에 저장됐을 수 있어 자동으로 다시 저장하지 않습니다. 다시 저장하면 중복 일정이 생길 수 있어요.');
    this.name = 'SaveResultUnknownError';
    this.itineraryId = itineraryId;
  }
}

function idFromPath(path: string): number | null {
  const match = path.match(/^\/api\/itineraries\/([1-9]\d*)(?:\/(?:plan|places))?\/?$/);
  const id = Number(match?.[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** A committed save must not wait for its optional representation to finish streaming. */
export async function saveItinerary(
  path: string,
  method: 'POST' | 'PUT',
  body: unknown,
  options: { timeoutMs?: number } = {},
): Promise<SavedItinerary> {
  const existingId = method === 'PUT' ? idFromPath(path) : null;
  try {
    return await request<SavedItinerary>(path, { method, body: JSON.stringify(body) }, {
      ...options,
      readSuccess: async (response) => {
        if (response.status !== (method === 'POST' ? 201 : 200)) {
          void response.body?.cancel().catch(() => undefined);
          throw new ApiTransportError('저장 완료 응답을 확인하지 못했어요.');
        }
        const location = response.headers.get('Location');
        // Only extract an ID; never follow a host or arbitrary URL supplied in a header.
        const locationId = !existingId && location ? idFromPath(new URL(location, 'http://local.invalid').pathname) : null;
        const id = existingId ?? locationId;
        if (id) {
          void response.body?.cancel().catch(() => undefined);
          return { id };
        }
        // Compatibility for servers that omit Location. This body read shares the deadline.
        const result = await response.json() as SavedItinerary;
        if (!Number.isSafeInteger(result?.id) || result.id <= 0) throw new ApiTransportError('저장한 일정 번호를 확인하지 못했어요.');
        return { id: result.id };
      },
    });
  } catch (cause) {
    if (cause instanceof ApiTransportError || (cause instanceof ApiRequestError && (cause.status >= 500 || cause.status === 408))) {
      throw new SaveResultUnknownError(existingId);
    }
    throw cause;
  }
}
