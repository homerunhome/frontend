import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from '../src/api/http.ts';

function stalledResponse(signal, status = 200) {
  return new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"id":4,'));
      signal?.addEventListener('abort', () => controller.error(signal.reason), { once: true });
    },
  }), { status, headers: { 'Content-Type': 'application/json', Location: '/api/itineraries/4' } });
}

async function within(promise, milliseconds = 250) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('request remained pending')), milliseconds);
    })]);
  } finally { clearTimeout(timer); }
}

test('응답 헤더 뒤 본문이 멈춰도 요청 제한 시간 안에 종료한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_path, init) => stalledResponse(init.signal));
  await assert.rejects(within(request('/api/itineraries/4', {}, { timeoutMs: 25 })), /응답.*지연/);
});

test('응답 헤더조차 오지 않는 요청도 종료한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_path, init) => new Promise((_, reject) => {
    init.signal?.addEventListener('abort', () => reject(init.signal.reason), { once: true });
  }));
  await assert.rejects(within(request('/api/itineraries/4', {}, { timeoutMs: 25 })), /응답.*지연/);
});

test('HTTP 검증 실패는 응답 오류로 유지한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ code: 'VALIDATION_ERROR', message: '입력값 확인' }, { status: 400 }));
  await assert.rejects(request('/api/itineraries/4'), error => error.status === 400 && error.code === 'VALIDATION_ERROR');
});

test('사용자가 취소한 요청은 재시도 오류로 바꾸지 않는다', async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (_path, init) => new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
  }));
  const pending = request('/api/itineraries/4', { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, error => error.name === 'AbortError');
});

test('오류 본문이 멈춰도 수신한 HTTP 거절 상태를 보존한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_path, init) => stalledResponse(init.signal, 400));
  await assert.rejects(within(request('/api/itineraries/4', {}, { timeoutMs: 25 })), error => error.status === 400);
});
