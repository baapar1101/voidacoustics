import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createApp, normalizeMobile, validateLead, sendSms } from './consultation.mjs';

const config = { username: 'test-user', password: 'test-password', from: 'test-sender', to: 'test-owner' };
const lead = () => ({ name: 'آزمون فرم', mobile: '۰۹۱۲۳۴۵۶۷۸۹', project: 'commercial', requestId: randomUUID(), website: '' });
const until = async check => { for (let n = 0; n < 150; n++) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 10)); } throw new Error('Background worker deadline'); };
const latest = async dir => JSON.parse((await readFile(path.join(dir, 'requests.jsonl'), 'utf8')).trim().split('\n').at(-1));
test('Iranian mobile normalization and strict validation', () => {
  assert.equal(normalizeMobile('+98 (912) 345 6789'), '09123456789');
  assert.equal(normalizeMobile('٠٩١٢٣٤٥٦٧٨٩'), '09123456789');
  assert.equal(validateLead(lead()).mobile, '09123456789');
  for (const invalid of [{ mobile: '1234' }, { name: 'x' }, { project: '__proto__' }, { website: 'spam' }, { requestId: 'bad' }, { name: '<script>' }, { mobile: {} }]) assert.equal(validateLead({ ...lead(), ...invalid }), null);
});
test('provider response and destination cannot be chosen by visitor', async () => {
  let url;
  assert.equal(await sendSms(validateLead(lead()), config, async value => { url = value; return new Response('1'); }), '1');
  assert.equal(url.origin, 'https://www.rastinsms.com');
  assert.equal(url.searchParams.get('To'), 'test-owner');
  assert.match(url.searchParams.get('Text'), /تجاری و فروشگاهی/);
  for (const response of ['-1', '0', '2', '<html>Error</html>', '']) await assert.rejects(sendSms(validateLead(lead()), config, async () => new Response(response)));
});
test('HTTP origin, validation, idempotency, cooldown and restart recovery', async () => {
  const stateDir = await mkdtemp(path.join(tmpdir(), 'void-consult-test-'));
  let calls = 0;
  const options = { config, stateDir, fetchImpl: async () => { calls++; return new Response('1'); } };
  let server;
  const start = async () => { server = await createApp(options); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); return `http://127.0.0.1:${server.address().port}/api/consultation`; };
  const stop = () => new Promise(resolve => server.close(resolve));
  try {
    let url = await start();
    const request = (body, origin = 'https://voidacoustics.ir') => fetch(url, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await request(lead(), 'https://other.example')).status, 403);
    assert.equal((await request({ ...lead(), mobile: '12' })).status, 400);
    const valid = lead();
    const first = await request(valid);
    assert.equal(first.status, 202); assert.deepEqual(await first.json(), { ok: true, registered: true });
    assert.equal((await request(valid)).status, 202);
    assert.equal((await request({ ...valid, name: 'نام دیگر' })).status, 409);
    assert.equal((await request({ ...valid, requestId: randomUUID() })).status, 202);
    const cooldown = await request({ ...valid, name: 'درخواست متفاوت', requestId: randomUUID() });
    assert.equal(cooldown.status, 429); assert.equal((await cooldown.json()).code, 'phone_cooldown');
    await until(async () => (await latest(stateDir)).status === 'sent');
    assert.equal(calls, 1);
    await stop(); url = await start();
    assert.equal((await request(valid)).status, 202); assert.equal(calls, 1);
    const saved = await readFile(path.join(stateDir, 'requests.jsonl'), 'utf8');
    assert.match(saved, /"status":"sent"/); assert.ok(!saved.includes(config.password));
  } finally { await stop(); await server.waitForWorker(); await rm(stateDir, { recursive: true, force: true }); }
});
test('slow SMS provider does not delay durable browser acknowledgement', async () => {
  const stateDir = await mkdtemp(path.join(tmpdir(), 'void-consult-test-'));
  let finishSms;
  const provider = new Promise(resolve => { finishSms = resolve; });
  const server = await createApp({ config, stateDir, fetchImpl: async () => provider });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/consultation`, { method: 'POST', headers: { Origin: 'https://voidacoustics.ir', 'Content-Type': 'application/json' }, body: JSON.stringify(lead()) });
    assert.equal(response.status, 202);
    assert.equal((await response.json()).registered, true);
    assert.ok(['queued', 'pending'].includes((await latest(stateDir)).status));
    finishSms(new Response('1'));
    await until(async () => (await latest(stateDir)).status === 'sent');
  } finally { finishSms(new Response('1')); await new Promise(resolve => server.close(resolve)); await server.waitForWorker(); await rm(stateDir, { recursive: true, force: true }); }
});
test('background retries are bounded and duplicate browser requests create no new jobs', async () => {
  const stateDir = await mkdtemp(path.join(tmpdir(), 'void-consult-test-'));
  let calls = 0;
  const server = await createApp({ config, stateDir, retryDelays: [10], fetchImpl: async () => { calls++; throw new Error('timeout'); } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const body = lead();
    const request = () => fetch(`http://127.0.0.1:${server.address().port}/api/consultation`, { method: 'POST', headers: { Origin: 'https://voidacoustics.ir', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await request()).status, 202);
    assert.equal((await request()).status, 202);
    await until(async () => (await latest(stateDir)).status === 'failed');
    assert.equal(calls, 2);
    assert.match(await readFile(path.join(stateDir, 'requests.jsonl'), 'utf8'), /"status":"failed"/);
  } finally { await new Promise(resolve => server.close(resolve)); await server.waitForWorker(); await rm(stateDir, { recursive: true, force: true }); }
});
test('persisted queue resumes after restart and recovers from a temporary provider error', async () => {
  const stateDir = await mkdtemp(path.join(tmpdir(), 'void-consult-test-'));
  const queued = { ...validateLead(lead()), status: 'queued', at: Date.now(), attempts: 0, nextAt: 0 };
  await writeFile(path.join(stateDir, 'requests.jsonl'), JSON.stringify(queued) + '\n');
  let calls = 0;
  const server = await createApp({ config, stateDir, retryDelays: [10], fetchImpl: async () => { calls++; if (calls === 1) throw new Error('temporary'); return new Response('1'); } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await until(async () => (await latest(stateDir)).status === 'sent');
    assert.equal(calls, 2);
  } finally { await new Promise(resolve => server.close(resolve)); await server.waitForWorker(); await rm(stateDir, { recursive: true, force: true }); }
});
