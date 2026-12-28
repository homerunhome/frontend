import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSchedulesToDaejeon, getSchedulesFromDaejeon } from '../src/features/trains/api.ts';

test('왕복 시간표 요청에 화면에서 선택한 대전 역을 전달한다', async (t) => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(new URL(url, 'https://local.invalid'));
    return new Response('[]', { status: 200 });
  });
  await getSchedulesToDaejeon('SEOUL', '2027-01-03', 'DAEJEON');
  await getSchedulesFromDaejeon('SEOUL', '2027-01-03', 'SEODAEJEON');
  assert.equal(urls[0].searchParams.get('departureStationId'), 'SEOUL');
  assert.equal(urls[0].searchParams.get('daejeonStationId'), 'DAEJEON');
  assert.equal(urls[1].searchParams.get('arrivalStationId'), 'SEOUL');
  assert.equal(urls[1].searchParams.get('daejeonStationId'), 'SEODAEJEON');
  assert.equal(urls[1].searchParams.get('date'), '2027-01-03');
});
