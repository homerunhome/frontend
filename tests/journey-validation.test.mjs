import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateJourney } from '../src/itinerary/journeyValidation.ts';

const journey = { arrivalPlace: '대전역', arrivalAt: '2026-06-20T12:30', departurePlace: '대전역', departureAt: '2026-06-20T22:00' };
test('왕복 입력과 다음 날 귀가를 허용한다', () => {
  assert.deepEqual(validateJourney(journey), {});
  assert.deepEqual(validateJourney({ ...journey, departureAt: '2026-06-21T00:30' }), {});
});
test('장소 누락 및 잘못된 날짜를 각각 안내한다', () => {
  const errors = validateJourney({ arrivalPlace: '  ', arrivalAt: '', departurePlace: '', departureAt: 'invalid' });
  assert.deepEqual(Object.keys(errors).sort(), ['arrivalAt', 'arrivalPlace', 'departureAt', 'departurePlace']);
});
test('도착 이전 또는 같은 시각의 귀가를 거절한다', () => {
  for (const departureAt of ['2026-06-20T11:00', journey.arrivalAt]) {
    assert.ok(validateJourney({ ...journey, departureAt }).departureAt);
  }
});
