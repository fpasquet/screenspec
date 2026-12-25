/**
 * Chrome sans interface, piloté par le protocole DevTools sur un tube (--remote-debugging-pipe) : messages JSON
 * séparés par un octet nul, sans WebSocket ni dépendance. Commun à audit.mjs et conform.mjs.
 *
 * launchChrome(withoutChrome) démarre Chrome (CHROME_PATH si le chemin n'est pas standard, CHROME_ARGS pour des options
 * en plus, « --no-sandbox » dans un conteneur) et rend { send, waitFor, evaluate, sleep, quit }. Sans Chrome, le
 * processus s'arrête avec le message withoutChrome (code 1).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function launchChrome(withoutChrome) {
  const chrome = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].filter(Boolean).find((c) => existsSync(c));
  if (!chrome) {
    console.error(`No Chrome/Chromium found (set CHROME_PATH): ${withoutChrome}`);
    process.exit(1);
  }

  const profile = mkdtempSync(join(tmpdir(), 'ui-audit-'));
  const proc = spawn(
    chrome,
    ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--remote-debugging-pipe', ...(process.env.CHROME_ARGS ?? '').split(/\s+/).filter(Boolean), 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] },
  );
  let stderr = '';
  proc.stderr.on('data', (d) => (stderr += d));
  const exited = new Promise((ok) => proc.once('exit', ok));
  const toChrome = proc.stdio[3];
  const fromChrome = proc.stdio[4];
  let nextId = 1;
  const pending = new Map();
  const listeners = new Set();
  let buffer = '';
  fromChrome.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (message.id && pending.has(message.id)) {
        const { ok, ko } = pending.get(message.id);
        pending.delete(message.id);
        message.error ? ko(new Error(message.error.message)) : ok(message.result);
      } else listeners.forEach((listener) => listener(message));
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, ko) => {
      const id = nextId++;
      pending.set(id, { ok, ko });
      toChrome.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
    });
  const waitFor = (method, sessionId, timeout) =>
    new Promise((ok) => {
      const done = (value) => {
        clearTimeout(timer);
        listeners.delete(listener);
        ok(value);
      };
      const timer = setTimeout(() => done(false), timeout);
      const listener = (m) => m.method === method && m.sessionId === sessionId && done(true);
      listeners.add(listener);
    });
  const evaluate = async (sessionId, expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  // Chrome écrit encore dans son profil juste après l'arrêt : attendre sa sortie avant de supprimer le profil
  const quit = async () => {
    proc.kill();
    await Promise.race([exited, sleep(5000)]);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      // profil temporaire : le système le nettoiera
    }
  };
  const startup = setTimeout(() => {
    console.error(`Chrome did not answer (${chrome}). In a container, CHROME_ARGS=--no-sandbox. ${stderr.split('\n').find((l) => /error|fatal/i.test(l)) ?? ''}`.trim());
    quit().then(() => process.exit(1));
  }, 30000);
  await send('Browser.getVersion');
  clearTimeout(startup);
  return { send, waitFor, evaluate, sleep, quit };
}
