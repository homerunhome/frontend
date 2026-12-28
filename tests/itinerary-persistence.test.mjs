import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveItinerary, SaveResultUnknownError } from '../src/api/itineraryPersistence.ts';

function streamThatNeverEnds(status, location, cancelled) {
  return new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode('{"id":4,')); },
    cancel() { cancelled.value = true; },
  }), { status, headers: location ? { Location: location } : {} });
}

async function within(promise) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('save remained pending')), 250); })]); }
  finally { clearTimeout(timer); }
}

test('201과 Location을 받으면 본문이 멈춰도 생성은 완료되고 재전송하지 않는다', async (t) => {
  const cancelled = { value: false };
  const fetch = t.mock.method(globalThis, 'fetch', async () => streamThatNeverEnds(201, '/api/itineraries/4', cancelled));
  assert.deepEqual(await within(saveItinerary('/api/itineraries/generate/optimized', 'POST', {})), { id: 4 });
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(cancelled.value, true);
});

test('이동·코스 수정은 200 응답으로 완료하고 본문을 기다리지 않는다', async (t) => {
  for (const resource of ['plan', 'places']) {
    const cancelled = { value: false };
    t.mock.method(globalThis, 'fetch', async () => streamThatNeverEnds(200, null, cancelled));
    assert.deepEqual(await within(saveItinerary(`/api/itineraries/4/${resource}`, 'PUT', {})), { id: 4 });
    assert.equal(cancelled.value, true);
  }
});

test('Location을 생략한 서버는 유효한 응답 ID를 사용한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 4 }, { status: 201 }));
  assert.deepEqual(await saveItinerary('/api/itineraries/generate/optimized', 'POST', {}), { id: 4 });
});

test('Location의 외부 호스트를 호출하지 않고 일정 ID만 사용한다', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201, headers: { Location: 'https://untrusted.invalid/api/itineraries/4' } }));
  assert.deepEqual(await saveItinerary('/api/itineraries/generate/optimized', 'POST', {}), { id: 4 });
  assert.equal(fetch.mock.callCount(), 1);
});

test('저장 응답이 없으면 결과 불명 상태로 종료하며 POST를 자동 재전송하지 않는다', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (_path, init) => new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
  }));
  await assert.rejects(within(saveItinerary('/api/itineraries/generate/optimized', 'POST', {}, { timeoutMs: 25 })), error => error instanceof SaveResultUnknownError && error.itineraryId === null);
  assert.equal(fetch.mock.callCount(), 1);
});

test('서버의 입력 거절이나 미완료 응답을 저장 성공으로 표시하지 않는다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ code: 'VALIDATION_ERROR', message: '입력 확인' }, { status: 400 }));
  await assert.rejects(saveItinerary('/api/itineraries/generate/optimized', 'POST', {}), error => error.status === 400 && !(error instanceof SaveResultUnknownError));
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 202, headers: { Location: '/api/itineraries/4' } }));
  await assert.rejects(saveItinerary('/api/itineraries/generate/optimized', 'POST', {}), SaveResultUnknownError);
});

test('Location 없는 생성 응답의 본문도 제한 시간 이후 안전하게 종료한다', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (_path, init) => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"id":'));
      init.signal.addEventListener('abort', () => controller.error(init.signal.reason), { once: true });
    },
  }), { status: 201 }));
  await assert.rejects(within(saveItinerary('/api/itineraries/generate/optimized', 'POST', {}, { timeoutMs: 25 })), SaveResultUnknownError);
  assert.equal(fetch.mock.callCount(), 1);
});

test('프록시 오류는 저장 실패로 단정하거나 자동으로 재전송하지 않는다', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'upstream timeout' }, { status: 504 }));
  await assert.rejects(saveItinerary('/api/itineraries/4/plan', 'PUT', {}), error => error instanceof SaveResultUnknownError && error.itineraryId === 4);
  assert.equal(fetch.mock.callCount(), 1);
});
