import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isCandidateInCourse } from '../src/course-edit/coursePlaces.ts';

test('최초 계획과 추천, 편집에서 저장한 장소의 중복을 모두 확인한다', () => {
  for (const id of ['17733090', 'recommended-kakao-17733090', 'KAKAO-17733090']) {
    assert.equal(isCandidateInCourse([{ id }], { provider: 'KAKAO', externalId: '17733090' }), true);
  }
  for (const id of ['recommended-tour_api-123', 'TOUR_API-123']) {
    assert.equal(isCandidateInCourse([{ id }], { provider: 'TOUR_API', externalId: '123' }), true);
  }
});

test('제공자가 다르거나 다른 지점인 장소를 중복으로 처리하지 않는다', () => {
  assert.equal(isCandidateInCourse([{ id: '123' }], { provider: 'TOUR_API', externalId: '123' }), false);
  assert.equal(isCandidateInCourse([{ id: 'KAKAO-123' }], { provider: 'KAKAO', externalId: '456' }), false);
  assert.equal(isCandidateInCourse([], { provider: 'KAKAO', externalId: '123' }), false);
});
