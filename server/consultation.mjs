import http from 'node:http';
import { mkdir, readFile, open } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Resolver } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';

// Isolate SMS delivery from the host's unreliable local DNS stub. TLS still
// verifies the provider hostname; no IP address or certificate is hard-coded.
const smsResolver = new Resolver({ timeout: 2000, tries: 1 });
smsResolver.setServers(['1.1.1.1', '8.8.8.8']);
let smsDnsCache;
const smsLookup = (hostname, options, callback) => {
  if (hostname !== 'www.rastinsms.com') return callback(new Error('Unexpected SMS hostname'));
  const resolve = smsDnsCache?.until > Date.now()
    ? Promise.resolve(smsDnsCache.addresses)
    : smsResolver.resolve4(hostname, { ttl: true }).then(records => {
      const addresses = records.map(record => ({ address: record.address, family: 4 }));
      smsDnsCache = { addresses, until: Date.now() + Math.min(300, ...records.map(record => record.ttl)) * 1000 };
      return addresses;
    });
  resolve.then(addresses => options.all ? callback(null, addresses) : callback(null, addresses[0].address, 4), () => callback(new Error('SMS DNS unavailable')));
};
function providerFetch(url, { signal }) {
  return new Promise((resolve, reject) => {
    const req = httpsRequest(url, { lookup: smsLookup, signal }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => {
        body += chunk;
        if (body.length > 8192) req.destroy(new Error('SMS response too large'));
      });
      response.on('end', () => resolve({ ok: response.statusCode >= 200 && response.statusCode < 300, text: async () => body }));
      response.on('error', () => reject(new Error('SMS connection interrupted')));
    });
    req.on('error', () => reject(new Error('SMS connection unavailable')));
    req.end();
  });
}

const projects = { residential: 'مسکونی', office: 'اداری', commercial: 'تجاری و فروشگاهی', leisure: 'تفریحی و فرهنگی', hospitality: 'هتل و رستوران', purchase: 'خرید تجهیزات', other: 'سایر', '': 'مشخص نشده' };
export function normalizeMobile(value) {
  return String(value || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s()-]/g, '').replace(/^(?:\+98|0098|98)(9\d{9})$/, '0$1');
}
export function validateLead(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { name, mobile, project = '', requestId, website = '' } = body;
  if (typeof name !== 'string' || typeof mobile !== 'string' || typeof project !== 'string' || typeof website !== 'string') return null;
  const cleanName = name.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const cleanMobile = normalizeMobile(mobile);
  if (cleanName.length < 2 || cleanName.length > 80 || /[<>\p{Cc}\p{Cf}]/u.test(cleanName.replace(/\u200c/g, '')) || !/^09\d{9}$/.test(cleanMobile)) return null;
  if (!Object.hasOwn(projects, project) || website !== '' || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(requestId || '')) return null;
  return { name: cleanName, mobile: cleanMobile, project, requestId };
}

// The provider's GET interface is called only from this server. Never log its URL.
export async function sendSms(lead, config, fetchImpl = providerFetch) {
  const url = new URL('https://www.rastinsms.com/APISend.aspx');
  url.search = new URLSearchParams({ Username: config.username, Password: config.password, From: config.from, To: config.to,
    Text: `درخواست مشاوره وید\nنام: ${lead.name}\nموبایل: ${lead.mobile}\nموضوع: ${projects[lead.project]}\nکد: ${lead.requestId.slice(0, 8)}` }).toString();
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(15000), redirect: 'error' });
  const raw = (await response.text()).trim();
  // Reject HTML error pages and provider error codes; HTTP 200 alone is insufficient.
  const code = raw.replace(/^<string(?:\s[^>]*)?>\s*([\d-]+)\s*<\/string>$/i, '$1').trim();
  if (!response.ok || code !== '1') throw new Error('sms_not_confirmed');
  return code;
}

export async function createApp({ config, stateDir, fetchImpl = providerFetch, now = Date.now, retryDelays = [15000, 60000, 180000] }) {
  if (![config.username, config.password, config.from, config.to].every(Boolean)) throw new Error('SMS configuration is incomplete');
  await mkdir(stateDir, { recursive: true, mode: 0o700 });
  const journal = path.join(stateDir, 'requests.jsonl');
  const records = new Map();
  try {
    for (const line of (await readFile(journal, 'utf8')).split('\n').filter(Boolean)) {
      try { const record = JSON.parse(line); if (record.at > now() - 86400000) records.set(record.requestId, record); } catch { /* ignore incomplete trailing line */ }
    }
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const ipAttempts = new Map();
  let busy = false;
  const save = async record => {
    const file = await open(journal, 'a', 0o600);
    try { await file.writeFile(JSON.stringify(record) + '\n'); await file.sync(); } finally { await file.close(); }
    records.set(record.requestId, record);
  };
  let timer;
  let stopped = false;
  let worker;
  // A stable request code accompanies every attempt. Browser retries are
  // idempotent. Provider timeouts are retried at-least-once because its API
  // offers no delivery lookup/idempotency key; an ambiguous timeout can result
  // in a duplicate SMS carrying the same request code.
  for (const [key, record] of records) {
    if (record.status === 'pending') records.set(key, { ...record, status: 'queued', nextAt: now() });
  }
  const schedule = () => {
    if (stopped || worker) return;
    clearTimeout(timer);
    const queued = [...records.values()].filter(record => record.status === 'queued');
    if (!queued.length) return;
    const delay = Math.max(0, Math.min(...queued.map(record => record.nextAt || 0)) - now());
    timer = setTimeout(() => {
      worker = processQueue().catch(() => console.error('Consultation queue storage error')).finally(() => { worker = null; schedule(); });
    }, Math.min(delay, 2147483647));
    timer.unref();
  };
  const processQueue = async () => {
    const current = [...records.values()].find(record => record.status === 'queued' && (record.nextAt || 0) <= now());
    if (!current || stopped) return;
    const attempt = { ...current, status: 'pending', attempts: (current.attempts || 0) + 1 };
    await save(attempt);
    try {
      const providerCode = await sendSms(attempt, config, fetchImpl);
      await save({ ...attempt, status: 'sent', providerCode });
    } catch {
      const retry = attempt.attempts <= retryDelays.length;
      await save({ ...attempt, status: retry ? 'queued' : 'failed', nextAt: retry ? now() + retryDelays[attempt.attempts - 1] : null });
      console.error('Consultation SMS attempt was not confirmed:', attempt.requestId, 'attempt:', attempt.attempts);
    }
  };
  const reply = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(JSON.stringify(body));
  };
  const fail = (res, status, code) => reply(res, status, { ok: false, code });
  const server = http.createServer(async (req, res) => {
    if (req.url === '/health' && req.method === 'GET') return reply(res, 200, { ok: true });
    if (req.url !== '/api/consultation') return reply(res, 404, { ok: false });
    if (req.method !== 'POST') return reply(res, 405, { ok: false });
    if (!['https://voidacoustics.ir', 'https://www.voidacoustics.ir'].includes(req.headers.origin)) return fail(res, 403, 'origin_rejected');
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return reply(res, 415, { ok: false });
    const ip = req.headers['x-real-ip'] || req.socket.remoteAddress;
    const timestamp = now();
    for (const [key, value] of ipAttempts) if (value.until < timestamp) ipAttempts.delete(key);
    let input = '';
    try {
      for await (const chunk of req) {
        input += chunk.toString();
        if (Buffer.byteLength(input) > 4096) { reply(res, 413, { ok: false }); return; }
      }
      let body;
      try { body = JSON.parse(input); } catch { return reply(res, 400, { ok: false }); }
      const lead = validateLead(body);
      if (!lead) return fail(res, 400, 'invalid_form');
      const previous = records.get(lead.requestId);
      if (previous) {
        const matches = previous.mobile === lead.mobile && previous.name === lead.name && previous.project === lead.project;
        if (matches) return reply(res, 202, { ok: true, registered: true });
        return fail(res, 409, 'request_conflict');
      }
      for (const [key, record] of records) if (record.at < timestamp - 86400000) records.delete(key);
      const recent = [...records.values()].find(record => record.mobile === lead.mobile && record.at > timestamp - 600000);
      if (recent) {
        if (recent.name === lead.name && recent.project === lead.project) return reply(res, 202, { ok: true, registered: true });
        return fail(res, 429, 'phone_cooldown');
      }
      const attempts = ipAttempts.get(ip) || { count: 0, until: timestamp + 3600000 };
      if (attempts.count >= 12) return fail(res, 429, 'rate_limited');
      if (records.size >= 40) return fail(res, 429, 'daily_limit');
      if (busy) return fail(res, 503, 'temporarily_busy');
      attempts.count++;
      ipAttempts.set(ip, attempts);
      busy = true;
      try {
        await save({ ...lead, at: timestamp, status: 'queued', attempts: 0, nextAt: timestamp });
        // Respond immediately after durable storage, before any SMS connection.
        reply(res, 202, { ok: true, registered: true });
        schedule();
      } catch {
        fail(res, 503, 'temporarily_busy');
        console.error('Consultation request could not be stored');
      } finally { busy = false; }
    } catch {
      if (!res.headersSent) reply(res, 500, { ok: false });
    }
  });
  server.on('close', () => { stopped = true; clearTimeout(timer); });
  server.waitForWorker = async () => { if (worker) await worker; };
  schedule();
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await createApp({ config: { username: process.env.SMS_USERNAME, password: process.env.SMS_PASSWORD, from: process.env.SMS_FROM, to: process.env.SMS_TO }, stateDir: process.env.STATE_DIRECTORY || '/var/lib/void-consultation' });
  server.requestTimeout = 20000;
  server.listen(Number(process.env.PORT || 3108), '127.0.0.1', () => console.log('Consultation service listening on loopback'));
}
