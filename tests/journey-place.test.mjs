import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journeyPlaceName } from '../src/features/trains/stationName.ts';

test('열차로 선택한 귀가역을 지역명 대신 역 이름으로 좌표 검색한다', () => {
  assert.equal(journeyPlaceName('대전', '대전'), '대전역');
  assert.equal(journeyPlaceName('서대전', '서대전'), '서대전역');
  assert.equal(journeyPlaceName('대전', '대전역'), '대전역');
});

test('열차 없는 직접 입력 장소는 역 이름으로 바꾸지 않는다', () => {
  assert.equal(journeyPlaceName(' 대전복합터미널 ', null), '대전복합터미널');
  assert.equal(journeyPlaceName('숙소'), '숙소');
});
