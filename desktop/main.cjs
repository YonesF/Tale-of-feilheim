'use strict';
/**
 * The desktop game's window (T-130, D-110). It opens the built game (game/, put there by scripts/desktop.ts), keeps its
 * saves in files, and does what a browser would otherwise do around it: fullscreen, leaving, starting again after a
 * crash. The game reaches it only through preload.cjs.
 *
 * Everything it keeps is in %APPDATA%\Tale of Feiliheim: saves\ (store.cjs), window.json, logs\, and browser\, which is
 * Chromium's own and safe to delete. Only the main process checks GitHub for signed game updates.
 *
 * For scripts/desktop-smoke.ts: --user-data-dir=<folder> keeps all of that in another folder, and --unattended opens the
 * window outside the screen, never in front, without a sound or a question.
 */
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, screen, session, shell } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createLog } = require('./log.cjs');
const { BROKERS, ORIGIN, SCHEME, createServer } = require('./serve.cjs');
const { SaveFiles } = require('./store.cjs');

const NAME = 'Tale of Feiliheim';
const { selectGame } = require('./update.cjs');
const { identity, runtimeManager } = require('./runtime.cjs');
let runtime;
let GAME = path.join(__dirname, 'game');
/**
 * The smallest the window may be made (CSS px): the title and the pause menu still show every button. Electron counts the
 * frame in, except while the window has the size it gives itself (roomy()).
 */
const SMALLEST = { width: 960, height: 540 };
/** What Windows puts around the page: the borders and the title bar (CSS px). */
const FRAME = { width: 16, height: 40 };

const unattended = app.commandLine.hasSwitch('unattended');
const home = path.resolve(app.commandLine.getSwitchValue('user-data-dir') || path.join(app.getPath('appData'), NAME));

let log = () => {};
/** @type {SaveFiles | null} */
let saves = null;
/** @type {BrowserWindow | null} */
let win = null;

// ── Asking and telling ─────────────────────────────────────────────────

/** Shows a question over the game (which pauses, its window no longer being in front) and gives the button's number. */
async function ask(options) {
  const box = { title: NAME, noLink: true, ...options };
  const { response } = await (win && !win.isDestroyed() ? dialog.showMessageBox(win, box) : dialog.showMessageBox(box));
  return response;
}

/** The game cannot run at all: says so and ends. Nothing has been played, so there is nothing to save. */
function fail(err) {
  log(`could not start: ${err?.stack ?? err}`);
  if (!unattended) dialog.showErrorBox(NAME, `The game could not start.\n\n${err?.message ?? err}`);
  app.exit(1);
}

/** When the player last heard that saving fails, and how long it is not said again (ms): every file fails at once. */
let toldAt = -Infinity;
const TOLD = 10 * 60_000;
/** A save keeps failing (a full disk, a folder that may not be written to). Said while it can still be helped. */
function onTrouble(err) {
  if (unattended || performance.now() - toldAt < TOLD) return;
  toldAt = performance.now();
  void ask({
    type: 'warning',
    message: 'Your progress is not being saved.',
    detail: `${err.code === 'ENOSPC' ? 'The disk is full.' : `Windows will not write the save file (${err.code ?? err.message}).`} The game keeps trying for as long as it is open.`,
    buttons: ['OK'],
  });
}

// ── Saves ──────────────────────────────────────────────────────────────

/** Opens the save files. One that is there but cannot be read must not look like a missing journey, so then null. */
function openSaves() {
  for (;;) {
    const files = new SaveFiles(path.join(home, 'saves'), { log, onTrouble });
    try {
      files.load();
      return files;
    } catch (err) {
      log(`saves not opened: ${err.code ?? err.message}`);
      const again =
        !unattended &&
        dialog.showMessageBoxSync({
          type: 'error',
          title: NAME,
          message: 'Your saved journey could not be opened.',
          detail: 'It is still there, but another program may be holding it. Close that program, then try again.',
          buttons: ['Try again', 'Quit'],
          cancelId: 1,
          noLink: true,
        }) === 0;
      if (!again) return null;
    }
  }
}

/** Only the game's own page may ask. While a page is leaving it has no frame to name, and no other page was ever let in. */
const ours = (event) =>
  Boolean(win) && event.sender === win.webContents && (event.senderFrame?.url ?? `${ORIGIN}/`).startsWith(`${ORIGIN}/`);

/** Answers a call the page waits for. A call that fails must be answered too, or the page would wait for good. */
function reply(channel, work) {
  ipcMain.on(channel, (event, ...args) => {
    let answer = null;
    try {
      if (ours(event)) answer = work(...args);
    } catch (err) {
      log(`${channel}: ${err.stack ?? err}`);
    }
    event.returnValue = answer ?? null;
  });
}

function listen() {
  reply('saves:all', () => saves.entries());
  reply('saves:write', (key, text) => saves.write(key, text));
  reply('saves:remove', (key) => saves.remove(key));
  reply('window:is-fullscreen', () => win.isFullScreen());
  ipcMain.on('window:set-fullscreen', (event, on) => {
    if (ours(event)) setFullscreen(on === true);
  });
  // The world of a shared game belongs to everyone in it, so it goes on behind another window (T-143).
  ipcMain.on('window:shared', (event, on) => {
    if (ours(event) && !unattended) win.webContents.setBackgroundThrottling(on !== true);
  });
  ipcMain.on('app:quit', (event) => {
    if (ours(event)) app.quit();
  });
}

// ── The window ─────────────────────────────────────────────────────────

const windowFile = path.join(home, 'window.json');
/** How the window was left, `{ fullscreen, maximized, bounds }`: read at the start and kept up to date by remember(). */
let last = {};
/** The bounds the window was opened with, and what Electron made of them. */
let given = null;
let opened = null;

function recall() {
  try {
    const state = JSON.parse(fs.readFileSync(windowFile, 'utf8'));
    if (state && typeof state === 'object') last = state;
  } catch {
    /* the first start, or a file that cannot be read: the window opens at its own size */
  }
}

/**
 * Where the window is, and how large. What the player has left alone is as it was given: Electron rounds bounds up on a
 * scaled screen, and a window that was written down as it opened would grow a little with every start.
 */
function currentBounds() {
  const now = win.getNormalBounds();
  const same = (...sides) => sides.every((side) => now[side] === opened[side]);
  const { x, y } = same('x', 'y') ? given : now;
  const { width, height } = same('width', 'height') ? given : now;
  return { x, y, width, height };
}

/** Writes down how the window is. What it is underneath, Windows cannot say in fullscreen, so there the last answer stands. */
function remember() {
  const fullscreen = win.isFullScreen();
  last = {
    fullscreen,
    maximized: fullscreen || win.isMinimized() ? last.maximized === true : win.isMaximized(),
    bounds: fullscreen ? last.bounds : currentBounds(),
  };
  try {
    fs.writeFileSync(windowFile, JSON.stringify(last));
  } catch (err) {
    log(`window.json: not written (${err.code ?? err.message})`);
  }
}

/** The last size and place, if they still fit a screen. */
function fitting(bounds) {
  if (!bounds || !['x', 'y', 'width', 'height'].every((side) => Number.isInteger(bounds[side]))) return null;
  const { x, y, width, height } = bounds;
  const { workArea: area } = screen.getDisplayMatching(bounds);
  const across = x >= area.x - 16 && x + width <= area.x + area.width + 16;
  const down = y >= area.y - 16 && y + height <= area.y + area.height + 16;
  return across && down ? { x, y, width, height } : null;
}

/** A 16:9 window that leaves some of the desktop in view. `least` is the smallest it may be. */
function roomy({ width, height }, least) {
  const h = Math.max(least.height, Math.round(Math.min(height, (width * 9) / 16) * 0.9));
  return { width: Math.max(least.width, Math.round((h * 16) / 9)), height: h, useContentSize: true };
}

function setFullscreen(on) {
  if (unattended || win.isFullScreen() === on) return;
  remember();
  win.setFullScreen(on);
}

function openWindow() {
  recall();
  const full = last.fullscreen === true && !unattended;
  given = fitting(last.bounds);
  const { workAreaSize: room } = given ? screen.getDisplayMatching(given) : screen.getPrimaryDisplay();
  // A small screen on which Windows enlarges everything may have less room than that.
  const least = {
    width: Math.min(SMALLEST.width, room.width - FRAME.width),
    height: Math.min(SMALLEST.height, room.height - FRAME.height),
  };
  win = new BrowserWindow({
    ...(given ?? roomy(room, least)),
    minWidth: least.width,
    minHeight: least.height,
    title: NAME,
    backgroundColor: '#070711',
    show: false,
    ...(full ? { fullscreen: true } : {}),
    ...(unattended ? { focusable: false, skipTaskbar: true } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: !unattended,
    },
  });
  opened = win.getNormalBounds();
  given ??= opened;
  const page = win.webContents;

  win.once('ready-to-show', () => {
    if (unattended) {
      // Open all the same: a hidden window is drawn once a second, and the test plays at full speed.
      win.setPosition(-20_000, 0);
      win.showInactive();
      return;
    }
    if (last.maximized === true && !full) win.maximize();
    win.show();
  });
  for (const changed of ['maximize', 'unmaximize']) win.on(changed, remember);
  for (const moved of ['enter-full-screen', 'leave-full-screen']) {
    win.on(moved, () => {
      const on = win.isFullScreen();
      page.send('window:fullscreen', on);
      // It was maximized before it filled the screen, perhaps on another day.
      if (!on && last.maximized === true) win.maximize();
      remember();
    });
  }
  // Behind another window the game is paused, and silent too.
  for (const [event, silent] of [['blur', true], ['focus', unattended]]) {
    win.on(event, () => {
      if (!page.isDestroyed()) page.setAudioMuted(silent);
    });
  }
  // Quit, Alt+F4 and the window's own X all come through here.
  win.on('close', (event) => {
    remember();
    if (saves.flush() || unattended) return;
    toldAt = performance.now(); // this question says it too
    const back = dialog.showMessageBoxSync(win, {
      type: 'warning',
      title: NAME,
      message: 'Your latest progress could not be saved.',
      detail: 'The disk may be full, or another program may be holding the save file.',
      buttons: ['Go back to the game', 'Quit without saving'],
      cancelId: 0,
      noLink: true,
    });
    if (back !== 0) return;
    event.preventDefault();
    // After a crash there is no game to go back to, so it starts again.
    if (page.isCrashed()) page.reload();
  });
  // Windows is shutting down and waits for no one.
  for (const ending of ['query-session-end', 'session-end']) win.on(ending, () => saves.flush());
  win.on('closed', () => {
    win = null;
  });

  page.on('console-message', ({ level, message, sourceId, lineNumber }) => {
    if (level === 'error' || level === 'warning') log(`${level}: ${message} (${sourceId}:${lineNumber})`);
  });
  // Asked a little later: until its graphics process has answered, Chromium says that everything runs in software.
  page.once('did-finish-load', () => {
    try { runtime?.ready(process.execPath); }
    catch (error) { log('Runtime cleanup deferred: ' + error.message); }
  });
  page.once('did-finish-load', () => setTimeout(() => log(`graphics: ${JSON.stringify(app.getGPUFeatureStatus())}`), 5000));
  // Without its bridge the page would take itself for a website and keep its saves where the game never looks.
  page.on('preload-error', (_event, _file, err) => fail(err));
  page.on('did-fail-load', (_event, code, why, _url, isMain) => {
    if (isMain && code !== -3) fail(new Error(`${why} (${code})`)); // -3: a load that another one replaced
  });
  page.on('render-process-gone', async (_event, { reason, exitCode }) => {
    if (reason === 'clean-exit') return;
    log(`the page stopped: ${reason} (${exitCode})`);
    const kept = saves.flush();
    const choice = unattended
      ? 0
      : await ask({
          type: 'error',
          message: 'The game stopped unexpectedly.',
          detail: kept
            ? 'Your journey is saved up to about a second before that.'
            : 'Your latest progress is not on the disk yet. Start again to play on, and the game keeps trying to save it.',
          buttons: ['Start again', 'Quit'],
          cancelId: 1,
        });
    if (!win) return;
    if (choice === 0) page.reload();
    else app.quit();
  });
  win.on('unresponsive', async () => {
    log('the page is not answering');
    if (unattended) return;
    const choice = await ask({ type: 'warning', message: 'The game is not answering.', buttons: ['Wait', 'Quit'], cancelId: 0 });
    if (choice === 1 && win) win.destroy();
  });

  void win.loadURL(`${ORIGIN}/index.html`).catch(() => {
    /* did-fail-load has the reason */
  });
}

/** The game's one link, in the Credits: the licence texts, in whatever the player reads texts with. */
function openLicences() {
  log('opened the licence texts');
  if (!unattended) void shell.openPath(path.join(GAME, 'licenses', 'README.txt'));
}

/** The page may show the game and nothing else: no other address, no new window, no permission, no download, and of the network only the
 * brokers that introduce the players of a shared world (T-143). */
function guard() {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.on('will-attach-webview', (event) => event.preventDefault());
    contents.setWindowOpenHandler(({ url }) => {
      if (url === `${ORIGIN}/licenses/README.txt`) openLicences();
      return { action: 'deny' };
    });
  });
  const own = session.defaultSession;
  // No language, no dictionary: `spellcheck: false` keeps the spell checker from the page but not from fetching one.
  own.setSpellCheckerLanguages([]);
  own.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  own.setPermissionCheckHandler(() => false);
  own.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (request, answer) => answer({ cancel: !BROKERS.some((b) => request.url.startsWith(`${b}/`)) }));
  own.on('will-download', (event) => event.preventDefault());
}

async function start() {
  Menu.setApplicationMenu(null);
  guard();
  let splash;
  function show(message) {
    splash ??= new BrowserWindow({ width: 400, height: 145, title: NAME, resizable: false,
      backgroundColor: '#121018', webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true } });
    const page = '<body style="color:#efd49c;text-align:center;font:20px Georgia;padding:24px">Tale of Feiliheim<br><small>' + message + '</small>';
    void splash.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(page)).catch(() => {});
  }
  const timer = unattended ? null : setTimeout(() => show('Checking for updates…'), 650);
  let last = -1;
  if (!unattended) runtime = runtimeManager({
    home, version: app.getVersion(), id: identity(__dirname, process.versions.electron),
    key: require('./updates.json').key, log,
    launch(execPath) {
      log('Switching to verified Windows runtime');
      app.relaunch({ execPath, args: ['--user-data-dir=' + home] });
    },
  });
  GAME = await selectGame({ home, bundled: GAME, version: app.getVersion(), online: !unattended, log, runtime,
    progress(fraction, full) {
      const percent = Math.floor(fraction * 100);
      if (splash?.isDestroyed() || percent === last) return;
      if (last < 0) { clearTimeout(timer); show(full ? 'Updating the Windows runtime…' : 'Downloading the latest game…'); }
      last = percent;
      splash.setProgressBar(fraction);
      splash.setTitle('Updating — ' + percent + '%');
    },
  });
  clearTimeout(timer);
  if (!GAME) return app.quit();
  log(GAME === path.join(__dirname, 'game') ? 'Playing bundled game' : 'Playing update ' + path.basename(path.dirname(GAME)));
  protocol.handle(SCHEME, createServer(GAME));
  saves = openSaves();
  if (!saves) return app.exit(1);
  listen();
  openWindow();
  splash?.destroy();
}

// ── The run ────────────────────────────────────────────────────────────

try {
  fs.mkdirSync(path.join(home, 'browser'), { recursive: true });
  app.setPath('userData', home);
  app.setPath('sessionData', path.join(home, 'browser'));
} catch (err) {
  fail(err);
}
// The game uses no network until the player shares a world (T-143), and neither may the browser it runs in. Left alone, that one looks for a proxy server on every
// start and downloads a spelling dictionary on the first (guard()). Whatever a later one may want, no name leads anywhere
// but the brokers, the server that tells a player's own address (WebRTC asks for it with a dot at the end), and the names
// players on one home network go by. Without that server two homes never meet, though two copies on one computer do.
// scripts/desktop-smoke.ts reads Chromium's own record of what it asked for.
app.commandLine.appendSwitch('no-proxy-server');
app.commandLine.appendSwitch('host-resolver-rules', ['MAP * ~NOTFOUND', ...BROKERS.map((b) => new URL(b).hostname), 'stun.cloudflare.com', 'stun.cloudflare.com.', '*.local'].join(', EXCLUDE '));
if (unattended) {
  app.commandLine.appendSwitch('mute-audio');
  // Chromium stops drawing a window that Windows says nobody can see.
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
}
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } },
]);

// One game at a time: two would write over each other's saves. A second start brings the first one forward.
if (!app.requestSingleInstanceLock()) {
  // Chromium gives the same answer when the folder takes no new files, for the lock is one. Then the player is told.
  try {
    const trial = path.join(home, `${process.pid}.tmp`);
    fs.closeSync(fs.openSync(trial, 'w'));
    fs.rmSync(trial, { recursive: true, maxRetries: 5 });
  } catch (err) {
    fail(err);
  }
  app.quit();
} else {
  log = createLog(path.join(home, 'logs'));
  log(`started: ${NAME} ${app.getVersion()}, Electron ${process.versions.electron}, Windows ${os.release()}`);
  process.on('uncaughtException', (err) => log(`error: ${err.stack ?? err}`));
  process.on('unhandledRejection', (err) => log(`error: ${err?.stack ?? err}`));
  app.on('second-instance', () => {
    if (!win || unattended) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  // Windows may take the graphics card away for a moment: a new driver, or one that hung. What the game had painted ahead
  // was kept there and is gone, and the world would stay empty. So the page saves, and opens at the title with Continue.
  // Two minutes into a run Chromium starts a second such process, only to ask the driver questions. That one draws nothing.
  app.on('child-process-gone', (_event, { type, reason, exitCode }) => {
    if (type !== 'GPU') return;
    const drawing = app.getAppMetrics().some((other) => other.type === 'GPU');
    log(`${drawing ? 'a helper of the graphics process' : 'the graphics process'} stopped: ${reason} (${exitCode})`);
    if (win && !drawing) win.webContents.reload();
  });
  app.on('window-all-closed', () => app.quit());
  // The page handed over its last save while its window closed. One too busy for that loses about a second of play.
  app.on('will-quit', () => {
    if (saves && !saves.flush()) log('left with a save that would not write');
    log('ended');
  });
  app.whenReady().then(start).catch(fail);
}
