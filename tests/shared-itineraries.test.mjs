import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getItineraries } from '../src/features/itinerary/api.ts';

test('브라우저 기록 없이 서버 공통 목록을 조회하고 새 요청에 변경 내용을 반영한다', async (t) => {
  let saved = [{ id: 11, arrivalAt: '2027-01-24T13:30:00' }];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, '/api/itineraries');
    assert.equal(init.cache, 'no-store');
    return Response.json(saved);
  });
  assert.deepEqual(await getItineraries(), saved);
  saved = [{ id: 12, arrivalAt: '2027-01-24T12:30:00' }, ...saved];
  assert.deepEqual(await getItineraries(), saved);
});

test('공통 목록 오류를 빈 목록으로 숨기지 않는다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: '조회 실패' }, { status: 503 }));
  await assert.rejects(getItineraries(), /조회 실패/);
});
