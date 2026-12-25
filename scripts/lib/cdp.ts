/**
 * Shared headless browser and Chrome DevTools Protocol plumbing for
 * scripts/smoke.ts and scripts/measure.ts. Zero extra dependencies: drives an
 * installed Chromium/Edge binary over Node 24's built-in WebSocket and fetch.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';

export const STEP_TIMEOUT_MS = 15_000;
const CDP_TIMEOUT_MS = 10_000;
/** yf:opening as the film leaves it once seen (T-082): the preset every harness page starts with. */
export const OPENING_SEEN = '{"version":1,"seen":true,"captions":true}';

interface CdpMessage {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

interface CdpTarget {
  type: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

export function findBrowser(): string {
  const override = process.env.CHROME_PATH;
  if (override) {
    if (!existsSync(override)) {
      throw new Error(`CHROME_PATH does not exist: ${override}`);
    }
    return override;
  }

  const pf = process.env.ProgramFiles ?? 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
  const localApp = process.env.LocalAppData ?? '';

  const candidates =
    process.platform === 'win32'
      ? [
          join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
          join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
          localApp ? join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
          join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
          join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
          localApp ? join(localApp, 'Microsoft', 'Edge', 'Application', 'msedge.exe') : '',
          join(pf, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
          ]
        : [
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/usr/bin/microsoft-edge',
          ];

  for (const path of candidates) {
    if (path && existsSync(path)) return path;
  }
  throw new Error('No Chromium or Edge binary found. Install Chrome/Edge or set CHROME_PATH.');
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Minimal Chrome DevTools Protocol client over Node's built-in WebSocket. */
export class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (value: Record<string, unknown>) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }
  >();
  private listeners = new Map<string, Array<(params: Record<string, unknown>) => void>>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data)) as CdpMessage;
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.reject(new Error(`CDP error ${msg.error.code}: ${msg.error.message}`));
        } else {
          entry.resolve(msg.result ?? {});
        }
        return;
      }
      if (msg.method) {
        const handlers = this.listeners.get(msg.method);
        if (handlers) {
          for (const handler of handlers) handler(msg.params ?? {});
        }
      }
    });
    ws.addEventListener('close', () => {
      for (const [id, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error(`CDP socket closed while waiting for command ${id}`));
      }
      this.pending.clear();
    });
  }

  static connect(wsUrl: string): Promise<CdpClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error(`Timed out connecting to CDP at ${wsUrl}`));
      }, CDP_TIMEOUT_MS);
      ws.addEventListener(
        'open',
        () => {
          clearTimeout(timer);
          resolve(new CdpClient(ws));
        },
        { once: true },
      );
      ws.addEventListener(
        'error',
        () => {
          clearTimeout(timer);
          reject(new Error(`Failed to connect to CDP at ${wsUrl}`));
        },
        { once: true },
      );
    });
  }

  on(method: string, handler: (params: Record<string, unknown>) => void): void {
    const list = this.listeners.get(method) ?? [];
    list.push(handler);
    this.listeners.set(method, list);
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command timed out: ${method}`));
      }, CDP_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate<T>(expression: string): Promise<T> {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    const ex = res.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
    if (ex) {
      throw new Error(`Page evaluation failed: ${ex.exception?.description ?? ex.text ?? 'unknown error'}`);
    }
    const result = res.result as { value?: T } | undefined;
    return result?.value as T;
  }

  async pressKey(key: string, code: string, windowsVirtualKeyCode: number): Promise<void> {
    await this.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key,
      code,
      windowsVirtualKeyCode,
      nativeVirtualKeyCode: windowsVirtualKeyCode,
    });
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode,
      nativeVirtualKeyCode: windowsVirtualKeyCode,
    });
  }

  close(): void {
    if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
      this.ws.close();
    }
  }
}

export async function launchBrowser(
  browserPath: string,
  userDataDir: string,
): Promise<{ proc: ChildProcess; debugPort: number }> {
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-extensions',
    '--disable-sync',
    '--mute-audio',
    '--window-size=1280,800',
    'about:blank',
  ];

  const proc = spawn(browserPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const stderrChunks: string[] = [];

  let debugPort: number;
  try {
    debugPort = await new Promise<number>((resolve, reject) => {
      const onData = (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        stderrChunks.push(text);
        const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(stderrChunks.join(''));
        if (match) {
          cleanup();
          resolve(Number(new URL(match[1]).port));
        }
      };
      const onError = (err: Error) => {
        cleanup();
        reject(err);
      };
      const onExit = (code: number | null) => {
        cleanup();
        reject(new Error(`Browser exited early (code ${String(code)}). Stderr:\n${stderrChunks.join('')}`));
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timed out waiting for browser DevTools port. Stderr:\n${stderrChunks.join('')}`));
      }, STEP_TIMEOUT_MS);
      const cleanup = () => {
        clearTimeout(timer);
        proc.off('error', onError);
        proc.off('exit', onExit);
        proc.stderr?.off('data', onData);
      };

      proc.once('error', onError);
      proc.once('exit', onExit);
      proc.stderr?.on('data', onData);
    });
  } catch (err) {
    if (proc.exitCode === null) {
      proc.kill();
      await Promise.race([new Promise<void>((resolve) => proc.once('exit', () => resolve())), sleep(2000)]);
    }
    throw err;
  }

  return { proc, debugPort };
}

export async function findPageTargetWsUrl(debugPort: number): Promise<string> {
  const deadline = Date.now() + STEP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      if (res.ok) {
        const targets = (await res.json()) as CdpTarget[];
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch {
      /* DevTools HTTP endpoint may still be starting */
    }
    await sleep(50);
  }
  throw new Error('Timed out waiting for a browser page target.');
}

export interface BrowserSession {
  cdp: CdpClient;
  baseUrl: string;
  browserPath: string;
  errors: string[];
  assertNoErrors(context: string): void;
  waitFor(expression: string, description: string, timeoutMs?: number): Promise<void>;
}

/** Starts from the title, accepting the default wanderer when a fresh save opens the creator (T-045). */
export async function beginFromTitle(cdp: CdpClient, waitFor: BrowserSession['waitFor'], opts?: { helmeted?: boolean }): Promise<void> {
  await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
  await waitFor(
    `(Boolean(document.querySelector('[data-creator-begin]:not(:disabled)')) || Boolean(window.__game)) &&
      Boolean(document.querySelector('[data-adv-loading]')?.hidden)`,
    'character creator or game mounted',
  );
  if (opts?.helmeted) await cdp.evaluate<void>(`document.querySelector('[data-creator] [data-setting="helm"][aria-checked="false"]')?.click()`);
  await cdp.evaluate<void>(`document.querySelector('[data-creator-begin]')?.click()`);
}

/**
 * Runs a callback with a live ephemeral Vite dev server and headless Chromium/Edge
 * page silenced via localStorage['yf:sound'] = 'off', tearing down cleanly in finally.
 * Every new document also finds the opening film seen (yf:opening, T-082), so New game → Begin
 * goes straight into play; smoke step 14 removes the key without navigating to watch it.
 */
export async function withBrowserSession<T>(prefix: string, fn: (session: BrowserSession) => Promise<T>): Promise<T> {
  const browserPath = findBrowser();
  const userDataDir = mkdtempSync(join(tmpdir(), prefix));

  let server: ViteDevServer | null = null;
  let browserProc: ChildProcess | null = null;
  let cdp: CdpClient | null = null;

  const errors: string[] = [];

  const assertNoErrors = (context: string): void => {
    if (errors.length > 0) {
      throw new Error(`Errors captured during "${context}":\n  - ${errors.join('\n  - ')}`);
    }
  };

  try {
    server = await createServer({
      logLevel: 'silent',
      // A file saved meanwhile must not load the page again in the middle of a run.
      server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false },
    });
    await server.listen();
    const baseUrl = server.resolvedUrls?.local[0];
    if (!baseUrl) throw new Error('Vite dev server did not report a local URL.');

    const launched = await launchBrowser(browserPath, userDataDir);
    browserProc = launched.proc;
    const wsUrl = await findPageTargetWsUrl(launched.debugPort);
    cdp = await CdpClient.connect(wsUrl);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    // Silence audio before page scripts run (CLAUDE.md rule 11), and mark the opening film seen (T-082).
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { localStorage.setItem('yf:sound', 'off'); localStorage.setItem('yf:opening', '${OPENING_SEEN}'); } catch {}`,
    });

    cdp.on('Runtime.exceptionThrown', (params) => {
      const details = params.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
      errors.push(`Uncaught exception: ${details?.exception?.description ?? details?.text ?? 'unknown'}`);
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const args = (params.args as Array<{ value?: unknown; description?: string }> | undefined) ?? [];
        const text = args.map((a) => a.description ?? String(a.value ?? '')).join(' ');
        errors.push(`console.error: ${text}`);
      }
    });
    cdp.on('Network.responseReceived', (params) => {
      const response = params.response as { status?: number; url?: string } | undefined;
      if (response?.status && response.status >= 400) {
        errors.push(`HTTP ${response.status} for ${response.url ?? 'unknown URL'}`);
      }
    });
    cdp.on('Network.loadingFailed', (params) => {
      if (params.canceled) return;
      errors.push(`Network load failed: ${String(params.errorText ?? 'unknown')}`);
    });

    const waitFor = async (expression: string, description: string, timeoutMs = STEP_TIMEOUT_MS): Promise<void> => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (errors.length > 0) assertNoErrors(description);
        if (await cdp!.evaluate<boolean>(`Boolean(${expression})`)) return;
        await sleep(50);
      }
      assertNoErrors(description);
      throw new Error(`Timed out after ${timeoutMs} ms waiting for: ${description}`);
    };

    return await fn({ cdp, baseUrl, browserPath, errors, assertNoErrors, waitFor });
  } finally {
    if (cdp) {
      try {
        await cdp.send('Browser.close');
      } catch {
        /* browser may already be closing */
      }
      cdp.close();
    }
    if (browserProc && browserProc.exitCode === null) {
      await Promise.race([new Promise<void>((resolve) => browserProc!.once('exit', () => resolve())), sleep(3000)]);
      if (browserProc.exitCode === null) {
        browserProc.kill();
      }
    }
    if (server) {
      await server.close();
    }
    try {
      rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      /* temp profile cleanup is best-effort on Windows */
    }
  }
}
