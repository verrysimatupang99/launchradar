import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';

const output = resolve(process.argv[2] || 'out');
const shotsDir = resolve(process.argv[3] || 'screenshots');
mkdirSync(shotsDir, { recursive: true });

function chromePath() {
  for (const path of [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (path && existsSync(path)) return path;
  }
  throw new Error('no Chrome or Chromium executable found');
}

function wait(ms) {
  return new Promise((resolveWait) => setTimeout(resolveWait, ms));
}

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = [];
    this.opened = new Promise((resolveOpen, rejectOpen) => {
      this.ws.addEventListener('open', resolveOpen, { once: true });
      this.ws.addEventListener('error', rejectOpen, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve: done, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else done(msg.result);
      } else if (msg.method) {
        for (const listener of this.listeners) listener(msg);
      }
    });
  }
  async connect() { await this.opened; }
  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const message = { id, method, params };
    if (sessionId) message.sessionId = sessionId;
    this.ws.send(JSON.stringify(message));
    return new Promise((resolveSend, rejectSend) => this.pending.set(id, { resolve: resolveSend, reject: rejectSend }));
  }
  waitFor(method, sessionId, timeoutMs = 8000) {
    return new Promise((resolveWait, rejectWait) => {
      const timer = setTimeout(() => rejectWait(new Error(`timeout waiting for ${method}`)), timeoutMs);
      const listener = (msg) => {
        if (msg.method === method && (!sessionId || msg.sessionId === sessionId)) {
          clearTimeout(timer);
          this.listeners = this.listeners.filter((x) => x !== listener);
          resolveWait(msg.params);
        }
      };
      this.listeners.push(listener);
    });
  }
  close() { this.ws.close(); }
}

async function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'radar-chrome-'));
  const child = spawn(chromePath(), [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,840', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolveLaunch, rejectLaunch) => {
    let text = '';
    const timer = setTimeout(() => rejectLaunch(new Error('Chrome did not expose DevTools')), 8000);
    child.stderr.on('data', (chunk) => {
      text += chunk.toString();
      const match = text.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) {
        clearTimeout(timer);
        resolveLaunch(match[1]);
      }
    });
    child.on('exit', () => rejectLaunch(new Error(`Chrome exited before DevTools: ${text}`)));
  });
  return { child, profile, wsUrl };
}

async function capture(cdp, url, file, quality) {
  const target = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const attached = await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
  const sessionId = attached.sessionId;
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 840, deviceScaleFactor: 1, mobile: false }, sessionId);
  const loaded = cdp.waitFor('Page.loadEventFired', sessionId);
  await cdp.send('Page.navigate', { url }, sessionId);
  await loaded;
  await wait(900);
  const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, captureBeyondViewport: false }, sessionId);
  writeFileSync(file, Buffer.from(shot.data, 'base64'));
  await cdp.send('Target.closeTarget', { targetId: target.targetId });
}

const qualities = (process.env.SHOT_QUALITY || '98,93,98').split(',').map((x) => Number(x.trim()));
const base = `file://${join(output, 'dashboard', 'index.html')}`;
const captures = [
  [`${base}?shot=board`, join(shotsDir, '1-board.jpg')],
  [`${base}?shot=detail`, join(shotsDir, '2-detail.jpg')],
  [`${base}?shot=filtered&q=RWA`, join(shotsDir, '3-filtered.jpg')],
];
const browser = await launch();
const cdp = new Cdp(browser.wsUrl);
try {
  await cdp.connect();
  for (let i = 0; i < captures.length; i++) await capture(cdp, captures[i][0], captures[i][1], qualities[i] ?? qualities[0]);
} finally {
  cdp.close();
  browser.child.kill('SIGTERM');
  await wait(150);
  rmSync(browser.profile, { recursive: true, force: true });
}
for (const [, file] of captures) console.log(`${file}`);
