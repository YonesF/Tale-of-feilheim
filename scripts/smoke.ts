/**
 * Browser smoke test (T-002): boots the real game in a headless Chromium/Edge
 * browser against an ephemeral Vite dev server and drives it over the Chrome
 * DevTools Protocol using Node 24's built-in WebSocket and fetch.
 *
 * Run with `npm run smoke`. Set CHROME_PATH to override browser auto-detection.
 * Zero extra dependencies; fails on any console error, uncaught exception, or
 * failed resource load.
 */
import { readFileSync } from 'node:fs';
import { OPENING_SEEN, beginFromTitle, sleep, withBrowserSession, type BrowserSession } from './lib/cdp.ts';
import { parseVtt } from '../src/game/systems/opening-state.ts';
import { BOUTS, COLOSSEUM } from '../src/game/data/colosseum.ts';

const TOTAL_BUDGET_MS = 60_000;
const MIN_WALK_DISTANCE_PX = 40;

interface MoveResult {
  startX: number;
  endX: number;
  deltaX: number;
  running: boolean;
}

async function run(): Promise<void> {
  const startedAt = Date.now();

  await withBrowserSession('feiliheim-smoke-', async (session) => {
    const { cdp, baseUrl, browserPath, assertNoErrors, waitFor } = session;
    const step = async (index: number, label: string, fn: () => Promise<string | void>): Promise<void> => {
      const t0 = Date.now();
      const detail = await fn();
      assertNoErrors(label);
      const suffix = detail ? ` (${detail})` : '';
      console.log(`  [${index}/16] ok  ${label}${suffix} — ${Date.now() - t0} ms`);
    };

    console.log(`smoke: ${baseUrl} (${browserPath})`);

    // 1. Title screen loads with no console errors.
    await step(1, 'Title loads with no console errors', async () => {
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(
        `document.readyState === 'complete'
          && !document.querySelector('[data-title]')?.hidden
          && Boolean(document.querySelector('[data-start]'))
          && Boolean(document.querySelector('#adventure')?.hidden)`,
        'title screen ready',
      );
      const titleText = await cdp.evaluate<string>(`document.querySelector('.title-name')?.textContent?.trim() ?? ''`);
      if (titleText !== 'Tale of Feiliheim') {
        throw new Error(`Unexpected title heading: "${titleText}"`);
      }
      return titleText;
    });

    // 2. The first Begin opens the creator; only its Begin saves the chosen wanderer (T-045). Redrawn in T-051: it fits
    //    1280 × 720 without scrolling, the altar stays pixel-crisp, and every field names its choice.
    await step(2, 'Create a wanderer, begin and keep the look after reload', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const click = (selector: string) => cdp.evaluate<void>(`document.querySelector(${JSON.stringify(selector)}).click()`);
      const creatorReady = () => waitFor(
        `Boolean(document.querySelector('[data-creator]'))
          && !document.querySelector('[data-creator-begin]')?.disabled
          && (document.querySelector('[data-creator-preview]')?.width ?? 0) > 0`,
        'creator and preview ready',
      );
      const pixels = () => cdp.evaluate<string>(`document.querySelector('[data-creator-preview]').toDataURL()`);
      await cdp.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
      await click('[data-start]');
      await creatorReady();
      expect(await cdp.evaluate<boolean>(`!window.__game && localStorage.getItem('yf:adventure') === null`),
        'opening the creator started the game or wrote a save');
      expect(await cdp.evaluate<boolean>(`document.activeElement?.dataset.value === 'blade'`), 'Blade was not focused on open');
      await click('[data-creator-back]');
      expect(await cdp.evaluate<boolean>(`!document.querySelector('[data-title]').hidden
        && !document.querySelector('[data-creator]') && document.activeElement?.matches('[data-start]')
        && localStorage.getItem('yf:adventure') === null`), 'Back did not return to Begin without saving');
      await click('[data-start]');
      await creatorReady();

      const classPixels = new Set<string>();
      const captions = ['class-name', 'blurb', 'lean', 'skill'].map((part) => ({ part, seen: new Set<string>() }));
      for (const cls of ['blade', 'wind', 'ember', 'bulwark']) {
        await click(`[data-setting="cls"] [data-value="${cls}"]`);
        expect(await cdp.evaluate<boolean>(`document.querySelector('[data-setting="cls"] [data-value="${cls}"]')
          ?.getAttribute('aria-checked') === 'true'`), `${cls} was not selected`);
        classPixels.add(await pixels());
        for (const c of captions) c.seen.add(await cdp.evaluate<string>(`document.querySelector('[data-creator-${c.part}]').textContent`));
      }
      expect(classPixels.size === 4, `the four classes produced only ${classPixels.size} different previews`);
      for (const c of captions) expect(c.seen.size === 4, `the four classes showed only ${c.seen.size} different ${c.part} lines`);
      // Appearance controls uncover the head so the player can see the change immediately.
      for (const [field, value] of [['hair', 'braid'], ['hairColour', 'auburn'], ['skin', 'bronze'], ['face', 'scar']]) {
        const before = await pixels();
        await click(`[data-setting="${field}"] [data-value="${value}"]`);
        expect(await cdp.evaluate<boolean>(`document.querySelector('[data-setting="${field}"] [data-value="${value}"]')
          ?.getAttribute('aria-checked') === 'true'
          && document.querySelector('[data-setting="helm"]').getAttribute('aria-checked') === 'false'`),
          `${field} did not select ${value} with the helm off`);
        expect((await pixels()) !== before, `${field} did not change the live preview`);
        expect(await cdp.evaluate<boolean>(`document.querySelector('[data-creator-value="${field}"]')?.textContent
          === document.querySelector('[data-setting="${field}"] [data-value="${value}"]').dataset.name`),
          `${field} does not name ${value}`);
      }
      const bare = await pixels();
      await click('[data-setting="helm"]');
      expect((await pixels()) !== bare, 'putting the helm on did not change the preview');
      await click('[data-setting="helm"]');
      expect((await pixels()) === bare, 'removing the helm did not restore the selected hair and face');

      // The footer is reachable without scrolling the choices, including short phone landscapes. At 1280 × 720 every
      // choice shows without scrolling; the altar scales by whole pixels everywhere, and on a phone it leads.
      for (const [width, height] of [[1280, 720], [360, 640], [640, 360]]) {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        // The new size's styles apply on the next frames; measuring sooner reads the previous size's layout.
        await cdp.evaluate<void>(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
        const issues = await cdp.evaluate<string[]>(`(() => {
          const out = [];
          if (document.documentElement.scrollWidth > innerWidth) out.push('horizontal overflow');
          const c = document.querySelector('[data-creator-preview]'), p = c.getBoundingClientRect(), k = p.width / c.width;
          if (!Number.isInteger(k) || p.height !== k * c.height || k < (innerWidth >= 1024 ? 5 : 3)) out.push('altar at ' + p.width + 'x' + p.height);
          if (getComputedStyle(c).imageRendering === 'auto') out.push('altar smoothed');
          if (p.left < 0 || p.right > innerWidth) out.push('altar outside viewport');
          if (innerWidth < 640 && p.bottom > document.querySelector('[data-setting="cls"]').getBoundingClientRect().top) out.push('altar after classes');
          if (innerWidth === 1280) {
            const body = document.querySelector('.creator-body');
            if (body.scrollHeight > body.clientHeight + 1) out.push('choices scroll (' + body.scrollHeight + ' > ' + body.clientHeight + ')');
            for (const el of document.querySelectorAll('[data-creator] [role="radio"], [data-creator] [role="switch"]')) {
              const r = el.getBoundingClientRect();
              if (r.top < 0 || r.bottom > innerHeight || !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) {
                out.push((el.dataset.value ?? el.dataset.setting) + ' hidden');
                break;
              }
            }
          }
          for (const sel of ['[data-creator-back]', '[data-creator-begin]']) {
            const el = document.querySelector(sel), r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
              out.push(sel + ' outside viewport');
            if (!el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) out.push(sel + ' covered');
          }
          return out;
        })()`);
        expect(issues.length === 0, `creator at ${width}x${height}: ${issues.join(', ')}`);
      }
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await click('[data-creator-begin]');
      await waitFor(
        `Boolean(document.querySelector('[data-title]')?.hidden)
          && !document.querySelector('#adventure')?.hidden
          && Boolean(document.querySelector('[data-adv-loading]')?.hidden)
          && !document.querySelector('[data-adv-fail]')
          && Boolean(window.__game)
          && Boolean(window.__game.loop?.isRunning)
          && (document.querySelector('.g-viewport canvas')?.width ?? 0) > 0`,
        'game mounted and spinner hidden',
      );
      const expectedLook = { cls: 'bulwark', hair: 'braid', hairColour: 'auburn', skin: 'bronze', face: 'scar', cape: 'none', helm: false };
      const checkLook = () => cdp.evaluate<boolean>(`(() => {
        const g = window.__game, expected = ${JSON.stringify(expectedLook)};
        const saved = JSON.parse(localStorage.getItem('yf:adventure') ?? 'null')?.character?.look;
        return g.combat.hp === 6 && g.maxHp === 6 && Object.entries(expected).every(([k, v]) => g.heroLook[k] === v && saved?.[k] === v);
      })()`);
      await waitFor(`JSON.parse(localStorage.getItem('yf:adventure') ?? 'null')?.character?.look?.cls === 'bulwark'`, 'chosen look saved');
      expect(await checkLook(), 'Bulwark did not start with six hearts and the saved appearance');
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title after creator reload');
      await click('[data-start]');
      await waitFor(`Boolean(window.__game?.loop?.isRunning) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'saved wanderer resumed');
      expect(await checkLook(), 'reloading lost the chosen appearance or class lean');
      expect(await cdp.evaluate<boolean>(`!document.querySelector('[data-creator]')`), 'a saved wanderer reopened the creator');
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });
      return 'four classes, every appearance control, fit at 1280 × 720, three viewport sizes, Back and saved Bulwark';
    });

    // 3. Player moves under injected input through window.__game.
    await step(3, 'Player moves and left click strikes once', async () => {
      const move = await cdp.evaluate<MoveResult>(
        `(() => {
          const g = window.__game;
          g.loop.stop();
          const startX = g.player.x;
          g.input.down.add('right');
          for (let i = 0; i < 60; i++) g.update(1 / 60);
          g.render(1);
          g.input.down.clear();
          const endX = g.player.x;
          const click = () => g.r.canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0 }));
          click();
          g.update(1 / 60);
          if (!g.pc.atk || g.mouseUse) throw new Error('Left click must strike without using an item');
          for (let i = 0; i < 24; i++) g.update(1 / 60);
          if (g.pc.atk) throw new Error('A single press repeated the strike');
          g.loop.start();
          return { startX, endX, deltaX: endX - startX, running: g.loop.isRunning };
        })()`,
      );
      if (!Number.isFinite(move.deltaX) || move.deltaX < MIN_WALK_DISTANCE_PX) {
        throw new Error(
          `Expected player to move >= ${MIN_WALK_DISTANCE_PX} px right, got ${move.deltaX} px (${move.startX} -> ${move.endX})`,
        );
      }
      if (!move.running) {
        throw new Error('Game loop did not restart after harness step.');
      }
      return `+${move.deltaX.toFixed(1)} px`;
    });

    // 4. A panel opens and closes cleanly.
    await step(4, 'Panel opens and closes', async () => {
      // Press M to open the map panel through the real keyboard listener.
      await cdp.pressKey('m', 'KeyM', 77);
      await waitFor(
        `!document.querySelector('.g-panel')?.hidden
          && Boolean(document.querySelector('#g-panel-h')?.textContent?.trim())
          && !window.__game.loop.isRunning`,
        'map panel open',
      );
      const panelHeading = await cdp.evaluate<string>(`document.querySelector('#g-panel-h')?.textContent?.trim() ?? ''`);

      // Press Escape to close the panel without exiting the game.
      await cdp.pressKey('Escape', 'Escape', 27);
      await waitFor(
        `Boolean(document.querySelector('.g-panel')?.hidden)
          && !document.querySelector('#adventure')?.hidden
          && Boolean(window.__game.loop.isRunning)`,
        'panel closed and game resumed',
      );
      return panelHeading;
    });

    // 5. Esc opens the pause menu, its Return to title leaves the game, and Begin works a second time.
    await step(5, 'Esc pauses, Return to title works, and Begin works again', async () => {
      await cdp.evaluate<void>(`window.__smokeFirstGame = window.__game`);
      await cdp.pressKey('Escape', 'Escape', 27);
      await waitFor(
        `window.__game.panelKind === 'pause'
          && Boolean(document.querySelector('.g-panel:not([hidden]) [data-pause-view="main"]'))
          && !window.__game.loop.isRunning
          && document.activeElement?.dataset.pause === 'resume'`,
        'pause menu open, game stopped, Resume focused',
      );
      await cdp.evaluate<void>(`document.querySelector('[data-pause="title"]').click()`);
      await waitFor(
        `!document.querySelector('[data-title]')?.hidden
          && Boolean(document.querySelector('#adventure')?.hidden)
          && document.querySelector('[data-adv-stage]')?.children.length === 0
          && !window.__smokeFirstGame.loop.isRunning`,
        'returned to title screen with first game loop stopped',
      );

      await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
      await waitFor(
        `Boolean(document.querySelector('[data-title]')?.hidden)
          && !document.querySelector('#adventure')?.hidden
          && Boolean(document.querySelector('[data-adv-loading]')?.hidden)
          && !document.querySelector('[data-adv-fail]')
          && Boolean(window.__game)
          && window.__game !== window.__smokeFirstGame
          && !window.__smokeFirstGame.loop.isRunning
          && Boolean(window.__game.loop?.isRunning)
          && (document.querySelector('.g-viewport canvas')?.width ?? 0) > 0`,
        'second Begin mounted fresh game',
      );
      return 'restarted cleanly';
    });

    // 6. Every panel keeps its actions reachable, uncovered and inside the frame (BUG-001 / T-007).
    await step(6, 'All panels keep actions reachable and uncovered (desktop and touch)', async () => {
      const checkPanelsForMode = async (
        session: BrowserSession,
        touch: boolean,
      ): Promise<{ checked: number; failures: string[] }> => {
        const modeLabel = touch ? 'touch' : 'desktop';
        const sizes: ReadonlyArray<readonly [number, number]> = [
          [1280, 600],
          [360, 640],
        ];
        // Instant modal-in animation (base.css prefers-reduced-motion) keeps smoke fast.
        await session.cdp.send('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        });
        await session.cdp.send('Emulation.setTouchEmulationEnabled', {
          enabled: touch,
          maxTouchPoints: touch ? 5 : 1,
        });
        await session.cdp.send('Emulation.setDeviceMetricsOverride', {
          width: sizes[0][0],
          height: sizes[0][1],
          deviceScaleFactor: 1,
          mobile: touch,
        });
        if (touch) {
          // Reload before Begin so GameUI detects touch on mount and shows the touch pads.
          await session.cdp.send('Page.navigate', { url: session.baseUrl });
          await session.waitFor(
            `document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`,
            'title screen ready for touch pass',
          );
          await session.cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
          await session.waitFor(
            `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden) && Boolean(window.__game.loop?.isRunning)`,
            'touch game mounted',
          );
          const isTouch = await session.cdp.evaluate<boolean>(`Boolean(window.__game.ui.isTouch)`);
          if (!isTouch) {
            throw new Error('Touch pass expected window.__game.ui.isTouch === true, got false.');
          }
        }

        const panelReqs = await session.cdp.evaluate<Array<{ label: string; expr: string }>>(`(() => {
          const g = window.__game;
          const reqs = [];
          const seen = new Set();
          for (const a of Object.values(g.areas)) {
            if (!a) continue;
            for (const e of a.entities) {
              if (!e.panel) continue;
              const k = JSON.stringify(e.panel);
              if (!seen.has(k)) {
                seen.add(k);
                reqs.push({ label: k, expr: 'g.openContent(' + k + ')' });
              }
            }
          }
          if (!seen.has('{"kind":"quests"}')) {
            reqs.push({ label: '{"kind":"quests"}', expr: 'g.openContent({"kind":"quests"})' });
          }
          reqs.push({ label: 'map', expr: 'g.openMap()' });
          reqs.push({
            label: 'map+portal',
            expr: 'const prev = g.save.progress.flags.guardian; g.save.progress.flags.guardian = true; g.openMap(); g.save.progress.flags.guardian = prev;',
          });
          reqs.push({ label: 'help', expr: 'g.openHelp()' });
          reqs.push({ label: 'wardrobe', expr: 'g.openWardrobe()' });
          reqs.push({ label: 'pause', expr: 'g.openPause()' });
          reqs.push({ label: 'pause:settings', expr: "g.openPause(); g.showPause('settings')" });
          reqs.push({ label: 'pause:settings:display', expr: "g.openPause(); g.showPause('settings'); document.querySelector('[data-tab=display]').click()" });
          reqs.push({ label: 'pause:controls', expr: "g.openPause(); g.showPause('controls')" });
          return reqs;
        })()`);

        const failures: string[] = [];
        let checked = 0;

        for (const [w, h] of sizes) {
          await session.cdp.send('Emulation.setDeviceMetricsOverride', {
            width: w,
            height: h,
            deviceScaleFactor: 1,
            mobile: touch,
          });
          await session.cdp.evaluate<void>(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

          const batchIssues = await session.cdp.evaluate<string[]>(`(() => {
            const g = window.__game;
            const panels = ${JSON.stringify(panelReqs)};
            const issues = [];
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const probePoints = (r) => [0.25, 0.5, 0.75].map((fx) => [r.left + r.width * fx, r.top + r.height / 2]);
            const isTopmost = (el) => {
              const r = el.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0) return false;
              return probePoints(r).every(([x, y]) => {
                const t = document.elementFromPoint(x, y);
                return Boolean(t && (t === el || el.contains(t)));
              });
            };
            const clipFor = (el, frame, body) => {
              const fr = frame.getBoundingClientRect();
              const cs = getComputedStyle(frame);
              const bt = parseFloat(cs.borderTopWidth) || 0;
              const bb = parseFloat(cs.borderBottomWidth) || 0;
              const bl = parseFloat(cs.borderLeftWidth) || 0;
              const br = parseFloat(cs.borderRightWidth) || 0;
              const inBody = body.contains(el);
              const b = body.getBoundingClientRect();
              return {
                top: Math.max(0, fr.top + bt, inBody ? b.top : -1e9),
                bottom: Math.min(vh, fr.bottom - bb, inBody ? b.bottom : 1e9),
                left: Math.max(0, fr.left + bl, inBody ? b.left : -1e9),
                right: Math.min(vw, fr.right - br, inBody ? b.right : 1e9),
              };
            };
            const fitsIn = (el, frame, body) => {
              const c = clipFor(el, frame, body);
              const r = el.getBoundingClientRect();
              return r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5 && r.left >= c.left - 0.5 && r.right <= c.right + 0.5;
            };

            const isInsideClosedDetails = (el) => {
              let cur = el.parentElement;
              while (cur) {
                if (cur.tagName === 'DETAILS' && !cur.open) {
                  const summary = el.closest('summary');
                  if (!summary || summary.parentElement !== cur) return true;
                }
                cur = cur.parentElement;
              }
              return false;
            };

            for (const p of panels) {
              if (g.ui.panelOpen) g.ui.closePanel();
              new Function('g', p.expr)(g);
              const root = document.querySelector('.g-root');
              const panel = document.querySelector('.g-panel');
              const frame = document.querySelector('.g-panel-frame');
              const body = document.querySelector('.g-panel-body');
              const foot = document.querySelector('.g-panel-foot');
              const close = document.querySelector('.g-panel-close');
              const title = document.querySelector('#g-panel-h')?.textContent?.trim() ?? '';
              const reasons = [];

              if (${JSON.stringify(touch)}) {
                const touchEl = document.querySelector('.g-touch');
                const disp = touchEl ? getComputedStyle(touchEl).display : 'missing';
                if (disp !== 'none') {
                  reasons.push('.g-touch visible while panel open (display=' + disp + ')');
                }
              }

              for (const ctrl of panel.querySelectorAll('a, button')) {
                // Controls in a closed <details> or a hidden tab panel are meant to be unrendered.
                if (!isInsideClosedDetails(ctrl) && !ctrl.closest('[hidden]') && ctrl.getClientRects().length === 0) {
                  reasons.push(
                    'unrendered control: ' +
                      (ctrl.textContent?.trim().replace(/\\s+/g, ' ') || ctrl.getAttribute('aria-label') || ctrl.tagName),
                  );
                }
              }

              const fr = frame.getBoundingClientRect();
              if (fr.top < -0.5 || fr.left < -0.5 || fr.bottom > vh + 0.5 || fr.right > vw + 0.5) {
                reasons.push('frame leaves viewport');
              }

              const cr = close.getBoundingClientRect();
              if (cr.top < -0.5 || cr.left < -0.5 || cr.bottom > vh + 0.5 || cr.right > vw + 0.5 || !isTopmost(close)) {
                reasons.push('close button off-screen or covered');
              }

              const hasFoot = Boolean(foot && !foot.hidden && foot.querySelector('a, button'));
              const bodyActionRows = [...body.querySelectorAll(':scope > .g-actions')];
              const lastRow = hasFoot ? foot : bodyActionRows[bodyActionRows.length - 1] ?? null;
              const otherRows = hasFoot ? bodyActionRows : bodyActionRows.slice(0, -1);

              // Last action row must be fully inside frame & viewport and topmost at open (no scrolling).
              if (lastRow) {
                for (const ctrl of lastRow.querySelectorAll('a, button')) {
                  if (!fitsIn(ctrl, frame, body)) {
                    reasons.push('last-row control cut off at open: ' + (ctrl.textContent?.trim() || ctrl.tagName));
                  } else if (!isTopmost(ctrl)) {
                    reasons.push('last-row control covered: ' + (ctrl.textContent?.trim() || ctrl.tagName));
                  }
                }
              }

              // Other top-level action rows must be reachable by scrolling the body and topmost in view.
              for (const row of otherRows) {
                for (const ctrl of row.querySelectorAll('a, button')) {
                  if (!fitsIn(ctrl, frame, body)) {
                    const b = body.getBoundingClientRect();
                    const r = ctrl.getBoundingClientRect();
                    body.scrollTop += r.bottom - b.bottom + 8;
                  }
                  if (!fitsIn(ctrl, frame, body)) {
                    reasons.push('other top-level control not scrollable into view: ' + (ctrl.textContent?.trim() || ctrl.tagName));
                  } else if (!isTopmost(ctrl)) {
                    reasons.push('other top-level control covered: ' + (ctrl.textContent?.trim() || ctrl.tagName));
                  }
                }
              }
              body.scrollTop = 0;

              if (root.scrollTop !== 0) {
                reasons.push('.g-root scrolled (' + root.scrollTop + ' px)');
              }

              if (reasons.length) {
                issues.push('${modeLabel} ${w}x${h} ' + p.label + ' ("' + title + '"): ' + reasons.join('; '));
              }
            }
            if (g.ui.panelOpen) g.ui.closePanel();
            return issues;
          })()`);

          checked += panelReqs.length;
          failures.push(...batchIssues);

          // Follow a tome's [data-quest] link to the quest board and confirm .g-root does not scroll.
          await session.cdp.evaluate<void>(`(() => {
            const g = window.__game;
            if (g.ui.panelOpen) g.ui.closePanel();
            g.openContent({ kind: 'skills', branch: 'frontend' });
            const link = document.querySelector('.g-panel-body [data-quest]');
            if (!link) throw new Error('No [data-quest] link found in frontend tome');
            link.click();
          })()`);
          await sleep(120); // allow game.ts's 60 ms later() scrollIntoView() to run
          const questFlowIssue = await session.cdp.evaluate<string | null>(`(() => {
            const root = document.querySelector('.g-root');
            const close = document.querySelector('.g-panel-close');
            const cr = close.getBoundingClientRect();
            const vh = window.innerHeight;
            const vw = window.innerWidth;
            const reasons = [];
            if (root.scrollTop !== 0) reasons.push('.g-root scrolled (' + root.scrollTop + ' px)');
            if (cr.top < -0.5 || cr.left < -0.5 || cr.bottom > vh + 0.5 || cr.right > vw + 0.5) {
              reasons.push('close button off-screen (top=' + Math.round(cr.top) + ')');
            }
            window.__game.ui.closePanel();
            return reasons.length ? '${modeLabel} ${w}x${h} [data-quest] flow: ' + reasons.join('; ') : null;
          })()`);
          if (questFlowIssue) failures.push(questFlowIssue);
        }

        if (touch) {
          const tapCases: ReadonlyArray<{
            label: string;
            w: number;
            h: number;
            area: string;
            spawn: string;
            matchExpr: string;
          }> = [
            { label: 'bonfire', w: 390, h: 844, area: 'kingdom', spawn: 'bonfire', matchExpr: `e.kind === 'bonfire'` },
            {
              label: 'kartverket milestone',
              w: 390,
              h: 844,
              area: 'kingdom',
              spawn: 'road',
              matchExpr: `e.kind === 'milestone' && e.id === 'kartverket'`,
            },
            {
              label: 'tangen milestone',
              w: 360,
              h: 640,
              area: 'kingdom',
              spawn: 'road',
              matchExpr: `e.kind === 'milestone' && e.id === 'tangen'`,
            },
            {
              label: 'data lectern',
              w: 640,
              h: 360,
              area: 'library',
              spawn: 'entry',
              matchExpr: `e.kind === 'lectern' && e.id === 'data'`,
            },
          ];

          for (const tc of tapCases) {
            await session.cdp.send('Emulation.setDeviceMetricsOverride', {
              width: tc.w,
              height: tc.h,
              deviceScaleFactor: 1,
              mobile: true,
            });
            await session.cdp.evaluate<void>(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
            await session.cdp.evaluate<void>(`(() => {
              const g = window.__game;
              if (g.ui.panelOpen) g.ui.closePanel();
              g.enter(${JSON.stringify(tc.area)}, ${JSON.stringify(tc.spawn)}, false);
              const e = g.ents.find((e) => ${tc.matchExpr});
              if (!e) throw new Error('Tap-through entity not found: ' + ${JSON.stringify(tc.label)});
              g.player.x = e.x - g.player.w / 2;
              g.player.y = g.grid.groundBelow(e.x) - g.player.h;
              g.player.vx = 0;
              g.player.vy = 0;
            })()`);
            await session.waitFor(
              `document.querySelector('[data-t="interact"]')?.classList.contains('is-ready')`,
              `Act pad ready for ${tc.label}`,
              2000,
            );
            const pt = await session.cdp.evaluate<{ x: number; y: number }>(`(() => {
              const r = document.querySelector('[data-t="interact"]').getBoundingClientRect();
              return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
            })()`);
            await session.cdp.evaluate<void>(`(() => {
              window.__smokeTapClicks = [];
              window.__smokeTapListener = (ev) => {
                const t = ev.target instanceof Element ? ev.target : null;
                if (t?.closest('a')) ev.preventDefault();
                if (t?.closest('.g-panel')) {
                  const tag = t.tagName.toLowerCase();
                  const cls = typeof t.className === 'string' && t.className.trim()
                    ? '.' + t.className.trim().split(/\\s+/).join('.')
                    : '';
                  const txt = (t.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40);
                  window.__smokeTapClicks.push(tag + cls + (txt ? ' "' + txt + '"' : ''));
                }
              };
              document.addEventListener('click', window.__smokeTapListener, true);
            })()`);
            try {
              await session.cdp.send('Input.dispatchTouchEvent', {
                type: 'touchStart',
                touchPoints: [{ x: pt.x, y: pt.y, id: 1 }],
              });
              let opened = true;
              try {
                await session.waitFor(`window.__game.ui.panelOpen`, `panel open on ${tc.label} Act tap`, 1000);
              } catch {
                opened = false;
              }
              await session.cdp.send('Input.dispatchTouchEvent', {
                type: 'touchEnd',
                touchPoints: [],
              });
              if (!opened) {
                failures.push(`touch ${tc.w}x${tc.h} Act tap (${tc.label}): panel did not open within 1 s`);
              } else {
                await sleep(300);
                const result = await session.cdp.evaluate<{ open: boolean; clicks: string[]; heading: string }>(`(() => ({
                  open: window.__game.ui.panelOpen,
                  clicks: window.__smokeTapClicks ?? [],
                  heading: document.querySelector('#g-panel-h')?.textContent?.trim() ?? '',
                }))()`);
                const reasons: string[] = [];
                if (!result.open) reasons.push('panel closed after lift');
                if (result.clicks.length > 0) {
                  reasons.push(`click reached .g-panel (${result.clicks.join(', ')})`);
                }
                if (reasons.length > 0) {
                  failures.push(
                    `touch ${tc.w}x${tc.h} Act tap (${tc.label}, heading "${result.heading}"): ${reasons.join('; ')}`,
                  );
                }
              }
            } finally {
              await session.cdp.evaluate<void>(`(() => {
                if (window.__smokeTapListener) {
                  document.removeEventListener('click', window.__smokeTapListener, true);
                  delete window.__smokeTapListener;
                }
                delete window.__smokeTapClicks;
                if (window.__game.ui.panelOpen) window.__game.ui.closePanel();
              })()`);
            }
            checked += 1;
          }
        }

        return { checked, failures };
      };

      const desktop = await checkPanelsForMode(session, false);
      const touch = await checkPanelsForMode(session, true);

      // Restore default emulation state cleanly.
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });

      const allFailures = [...desktop.failures, ...touch.failures];
      if (allFailures.length > 0) {
        throw new Error(`Panel overflow/coverage failures (${allFailures.length}):\n  ${allFailures.join('\n  ')}`);
      }
      return `${desktop.checked} desktop + ${touch.checked} touch panel/tap checks`;
    });

    // 7. Achievement toasts show over the game, take no input and leave on their own (BUG-002).
    await step(7, 'Achievement toasts show over the game without taking input', async () => {
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: true });
      // Forget earlier unlocks, so Begin shows "The Awakening" and the chest shows "Treasure Hunter".
      await cdp.evaluate<void>(`localStorage.removeItem('yf:ach')`);
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title for the toast check');
      await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
      await waitFor(`Boolean(window.__game?.loop?.isRunning) && window.__game.ui.isTouch`, 'touch game for the toast check');
      // The CV chest sits on a ledge, so stand on it rather than below it.
      await cdp.evaluate<void>(`(() => {
        const g = window.__game;
        g.enter('kingdom', 'start', false);
        const e = g.ents.find((x) => x.kind === 'chest' && x.panel?.id === 'cv');
        g.player.x = e.x - g.player.w / 2;
        g.player.y = e.y - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
      })()`);
      await waitFor(`window.__game.near?.kind === 'chest'`, 'CV chest in reach', 3000);
      const act = await cdp.evaluate<{ x: number; y: number }>(`(() => {
        const r = document.querySelector('[data-t="interact"]').getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      })()`);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: act.x, y: act.y, id: 1 }] });
      await waitFor(`window.__game.ui.panelOpen`, 'loot panel open', 1000);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await waitFor(`[...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Treasure Hunter'))`, 'Treasure Hunter toast', 2000);
      const shownAt = Date.now();
      // Every toast on screen: inside the viewport, opaque, on top, and it takes no input or focus from what is under it.
      const inspect = (when: string) => `(() => {
        const toasts = [...document.querySelectorAll('.toast')];
        const issues = [];
        if (!toasts.some((t) => t.textContent.includes('Treasure Hunter'))) issues.push('Treasure Hunter toast gone too early');
        const name = (el) => (el ? String(el.getAttribute?.('aria-label') || el.className || el.tagName).slice(0, 40) : 'nothing');
        const hitOverride = document.createElement('style');
        hitOverride.textContent = '.toast { pointer-events: auto !important; }';
        for (const t of toasts) {
          const label = t.querySelector('span')?.textContent?.trim() || 'toast';
          const r = t.getBoundingClientRect();
          if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) issues.push(label + ' leaves the viewport');
          const opacity = getComputedStyle(t).opacity;
          if (opacity !== '1') issues.push(label + ' has opacity ' + opacity);
          const focusable = 'a, button, input, select, textarea, [tabindex]';
          if (t.matches(focusable) || t.querySelector(focusable)) issues.push(label + ' is focusable');
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          // On top: hit-test with a test-only override, because the toast itself must not take input.
          document.head.append(hitOverride);
          const top = document.elementFromPoint(cx, cy);
          hitOverride.remove();
          if (!top || !t.contains(top)) issues.push(label + ' is not on top (' + name(top) + ' is)');
          if (document.elementFromPoint(cx, cy)?.closest('.toasts')) issues.push(label + ' takes input');
          for (const el of document.querySelectorAll('.g-tbtn, .g-panel:not([hidden]) a, .g-panel:not([hidden]) button')) {
            const b = el.getBoundingClientRect();
            if (!b.width || !b.height || b.left >= r.right || b.right <= r.left || b.top >= r.bottom || b.bottom <= r.top) continue;
            const px = (Math.max(b.left, r.left) + Math.min(b.right, r.right)) / 2;
            const py = (Math.max(b.top, r.top) + Math.min(b.bottom, r.bottom)) / 2;
            const hit = document.elementFromPoint(px, py);
            if (!hit || !el.contains(hit)) issues.push(label + ' blocks ' + name(el));
          }
        }
        if (document.activeElement?.closest?.('.toasts')) issues.push('a toast took focus');
        return issues.map((i) => '${when}: ' + i);
      })()`;
      const issues = await cdp.evaluate<string[]>(inspect('over the loot panel'));
      const shown = await cdp.evaluate<number>(`document.querySelectorAll('.toast').length`);
      await cdp.evaluate<void>(`window.__game.ui.closePanel()`);
      await cdp.evaluate<void>(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      issues.push(...(await cdp.evaluate<string[]>(inspect('over the touch pads'))));
      try {
        await waitFor(`!document.querySelector('.toast')`, 'toasts leave on their own', 6000);
      } catch {
        issues.push('a toast was still shown 6 s after Treasure Hunter appeared');
      }
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });
      if (issues.length > 0) throw new Error(`Toast failures (${issues.length}):\n  ${issues.join('\n  ')}`);
      return `${shown} toasts over the loot panel and the touch pads; all gone ${((Date.now() - shownAt) / 1000).toFixed(1)} s after Treasure Hunter appeared`;
    });

    // 8. The pause menu and Settings work by keyboard, mouse and touch, and Settings persist (T-009).
    await step(8, 'Pause menu and settings work by keyboard, mouse and touch, and persist', async () => {
      const issues: string[] = [];
      const expect = (ok: boolean, what: string) => {
        if (!ok) issues.push(what);
      };
      const frames = () => cdp.evaluate<void>(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      const KEYS: Record<string, [number, string]> = {
        Escape: [27, ''],
        Enter: [13, '\r'],
        Space: [32, ' '],
        Tab: [9, ''],
        ArrowUp: [38, ''],
        ArrowDown: [40, ''],
        ArrowLeft: [37, ''],
        ArrowRight: [39, ''],
        KeyM: [77, 'm'],
      };
      // A real key press; Enter and Space carry text, so they press the focused button.
      const press = async (code: string, opts: { repeat?: boolean } = {}) => {
        const [vk, text] = KEYS[code];
        const base = { key: code === 'Space' ? ' ' : code === 'KeyM' ? 'm' : code, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
        await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}), autoRepeat: Boolean(opts.repeat) });
        if (!opts.repeat) await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
        await frames();
      };
      const centre = async (sel: string) =>
        cdp.evaluate<{ x: number; y: number } | null>(`(() => {
          const el = document.querySelector(${JSON.stringify(sel)});
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        })()`);
      const click = async (sel: string) => {
        const p = await centre(sel);
        if (!p) return issues.push(`nothing to click: ${sel}`);
        for (const type of ['mousePressed', 'mouseReleased']) {
          await cdp.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
        }
        await frames();
      };
      const tap = async (sel: string) => {
        const p = await centre(sel);
        if (!p) return issues.push(`nothing to tap: ${sel}`);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await frames();
      };
      const focused = () =>
        cdp.evaluate<string>(`(() => {
          const a = document.activeElement;
          return a?.dataset?.pause || a?.dataset?.tab || a?.dataset?.setting || ('invite' in (a?.dataset ?? {}) && 'invite') || a?.getAttribute?.('aria-label') || a?.tagName || 'none';
        })()`);
      const stored = () => cdp.evaluate<{ volume: Record<string, number>; screenShake: boolean; motion: string } | null>(`JSON.parse(localStorage.getItem('yf:settings') ?? 'null')`);
      const pauseState = () => cdp.evaluate<{ kind: string | null; view: string; running: boolean }>(`({ kind: window.__game.panelKind, view: window.__game.pauseView, running: window.__game.loop.isRunning })`);
      const begin = async (label: string) => {
        await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, `title (${label})`);
        await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
        await waitFor(`Boolean(window.__game?.loop?.isRunning) && !(window.__game.awakeningT > 0)`, `game running (${label})`, 8000);
      };
      const frameAnimation = () => cdp.evaluate<string>(`getComputedStyle(document.querySelector('.g-panel-frame')).animationDuration`);
      // Trauma 0.8 then one camera offset; the decay afterwards leaves no shake behind for the next check.
      const shakeOffset = () => cdp.evaluate<number[]>(`(() => { const f = window.__game.feel; f.shake(0.8); const o = f.offset(1.234); f.update(10); return o; })()`);

      // Touch: the Menu button is the way into the pause menu.
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: true });
      await cdp.evaluate<void>(`localStorage.removeItem('yf:settings')`);
      await cdp.send('Page.navigate', { url: baseUrl });
      await begin('touch');
      // The silenced profile (yf:sound = 'off', rule 11) becomes master 0 and the old key goes.
      const first = await stored();
      expect(first?.volume?.master === 0 && (await cdp.evaluate<string | null>(`localStorage.getItem('yf:sound')`)) === null, `yf:sound 'off' did not become master 0 (${JSON.stringify(first)})`);
      expect(await cdp.evaluate<boolean>(`!document.querySelector('[data-g="sound"]') && !document.querySelector('[data-g="exit"]')`), 'the HUD still has a sound or exit button');
      await tap('[data-g="menu"]');
      let s = await pauseState();
      expect(s.kind === 'pause' && !s.running, `tapping Menu did not pause (${JSON.stringify(s)})`);
      await tap('[data-pause="resume"]');
      s = await pauseState();
      expect(s.kind === null && s.running, `tapping Resume did not resume (${JSON.stringify(s)})`);
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await cdp.send('Emulation.clearDeviceMetricsOverride');

      // Keyboard, desktop.
      await cdp.send('Page.navigate', { url: baseUrl });
      await begin('keyboard');
      await press('Escape');
      s = await pauseState();
      expect(s.kind === 'pause' && s.view === 'main' && !s.running, `Esc did not pause (${JSON.stringify(s)})`);
      expect((await focused()) === 'resume', `focus did not start on Resume (${await focused()})`);
      const walk: string[] = [];
      // Skills (T-076) sits under Resume, and the invitation to friends (T-180) under the list.
      for (let i = 0; i < 6; i++) {
        await press('ArrowDown');
        walk.push(await focused());
      }
      expect(walk.join() === 'skills,settings,controls,title,invite,resume', `ArrowDown walked ${walk.join()}`);
      await press('ArrowUp');
      expect((await focused()) === 'invite', `ArrowUp from Resume reached ${await focused()}`);
      await press('ArrowUp');
      await press('ArrowUp');
      await press('ArrowUp');
      await press('Enter');
      s = await pauseState();
      expect(s.view === 'settings' && (await focused()) === 'sound', `Enter on Settings gave view ${s.view}, focus ${await focused()}`);
      await press('ArrowRight');
      expect((await focused()) === 'display' && (await cdp.evaluate<string | null>(`document.querySelector('[data-tab="display"]')?.getAttribute('aria-selected') ?? null`)) === 'true', 'ArrowRight did not select Display');
      await press('ArrowLeft');
      await press('ArrowDown');
      await press('ArrowDown');
      expect((await focused()) === 'volume.music', `ArrowDown x2 from the tabs reached ${await focused()}`);
      for (let i = 0; i < 4; i++) await press('ArrowLeft');
      expect((await stored())?.volume?.music === 80, `ArrowLeft x4 on Music stored ${JSON.stringify((await stored())?.volume)}`);
      expect((await cdp.evaluate<string | null>(`document.querySelector('[data-setting="volume.music"]')?.parentElement?.querySelector('output')?.textContent ?? null`)) === '80%', 'the Music value does not read 80%');
      // Tab never leaves the panel, and reaches every slider on the way.
      const tabbed = new Set<string>();
      for (let i = 0; i < 10; i++) {
        await press('Tab');
        tabbed.add(await focused());
        if (!(await cdp.evaluate<boolean>(`document.querySelector('.g-panel').contains(document.activeElement)`))) {
          issues.push(`Tab left the panel (focus on ${await focused()})`);
          break;
        }
      }
      for (const ch of ['master', 'music', 'effects', 'ambience']) expect(tabbed.has(`volume.${ch}`), `Tab never reached the ${ch} slider`);
      // The arrows also change the Display tab's switch and radio group (stepControl(), which T-010's d-pad will drive).
      await cdp.evaluate<void>(`document.querySelector('[data-tab="sound"]').focus()`);
      await press('ArrowRight');
      await press('ArrowDown');
      expect((await focused()) === 'screenShake', `ArrowDown from the Display tab reached ${await focused()}`);
      await press('ArrowLeft');
      expect((await stored())?.screenShake === false, 'ArrowLeft did not turn Screen shake off');
      await press('ArrowRight');
      expect((await stored())?.screenShake === true, 'ArrowRight did not turn Screen shake back on');
      await press('ArrowDown');
      await press('ArrowRight');
      expect((await stored())?.motion === 'reduce', `ArrowRight from System stored motion ${(await stored())?.motion}`);
      await press('ArrowLeft');
      expect((await stored())?.motion === 'system', `ArrowLeft back to System stored motion ${(await stored())?.motion}`);
      await press('Escape');
      s = await pauseState();
      expect(s.kind === 'pause' && s.view === 'main' && (await focused()) === 'settings', `Esc in Settings gave view ${s.view}, focus ${await focused()}`);
      await press('Escape');
      s = await pauseState();
      expect(s.kind === null && s.running, `Esc on the list did not resume (${JSON.stringify(s)})`);
      // A held Esc opens the menu once and leaves it open.
      await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
      await frames();
      for (let i = 0; i < 3; i++) {
        await press('Escape', { repeat: true });
        if ((await pauseState()).kind !== 'pause') {
          issues.push(`held Esc closed the pause menu at repeat ${i + 1}`);
          break;
        }
      }
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
      await press('Escape');

      // Text panels keep their keys (TD-031): Space scrolls, Enter opens a quest's details.
      await cdp.evaluate<void>(`window.__game.openContent({ kind: 'quests' })`);
      await frames();
      const scroll = await cdp.evaluate<{ can: boolean; top: number }>(`(() => {
        const b = document.querySelector('.g-panel-body');
        b.focus();
        return { can: b.scrollHeight > b.clientHeight + 4, top: b.scrollTop };
      })()`);
      await press('Space');
      await cdp.evaluate<void>(`new Promise((r) => setTimeout(r, 250))`);
      const top = await cdp.evaluate<number>(`document.querySelector('.g-panel-body')?.scrollTop ?? -1`);
      expect(!scroll.can || top > scroll.top, `Space did not scroll the quest panel (${scroll.top} -> ${top})`);
      const wasOpen = await cdp.evaluate<boolean | null>(`(() => {
        const s = document.querySelector('.g-panel summary');
        if (!s) return null;
        s.focus();
        return s.parentElement.open;
      })()`);
      if (wasOpen === null) issues.push('the quest panel has no <summary> to test');
      else {
        await press('Enter');
        expect((await cdp.evaluate<boolean | null>(`document.querySelector('.g-panel summary')?.parentElement?.open ?? null`)) === !wasOpen, 'Enter did not toggle a quest <summary>');
      }
      await press('Escape');

      // Mouse: Display settings, applied at once.
      await click('[data-g="menu"]');
      await click('[data-pause="settings"]');
      await click('[data-tab="display"]');
      // The system asks for reduced motion here (emulated). Reduced motion Off overrides it: the panel animates and the camera shakes.
      await click('[data-setting="motion"] [data-value="full"]');
      expect((await stored())?.motion === 'full' && (await cdp.evaluate<string>(`document.documentElement.dataset.motion ?? ''`)) === 'full', 'Reduced motion Off was not stored or applied');
      expect(!(await cdp.evaluate<boolean>(`window.__game.reduced`)) && (await frameAnimation()) === '0.2s', `motion Off: game reduced or panel animation ${await frameAnimation()}`);
      const moved = await shakeOffset();
      expect(moved[0] !== 0 || moved[1] !== 0, 'the camera did not shake with Screen shake on and motion Off');
      // Screen shake off stops the shake on its own.
      await click('[data-setting="screenShake"]');
      expect((await stored())?.screenShake === false, 'clicking Screen shake did not store false');
      const still = await shakeOffset();
      expect(still[0] === 0 && still[1] === 0, `the camera shook with Screen shake off (${still})`);
      // System follows the device again, and reduced motion stops the shake even with Screen shake on (R-V4).
      await click('[data-setting="screenShake"]');
      await click('[data-setting="motion"] [data-value="system"]');
      expect((await cdp.evaluate<boolean>(`window.__game.reduced && !('motion' in document.documentElement.dataset)`)) && (await frameAnimation()) === '1e-05s', 'motion System did not follow the emulated system setting');
      const calm = await shakeOffset();
      expect(calm[0] === 0 && calm[1] === 0, `the camera shook under reduced motion (${calm})`);
      // Reduced motion On works without the system setting.
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });
      await click('[data-setting="motion"] [data-value="reduce"]');
      expect((await cdp.evaluate<boolean>(`window.__game.reduced`)) && (await frameAnimation()) === '1e-05s', 'motion On did not reduce motion without the system setting');
      await click('[data-setting="screenShake"]');
      await click('[data-pause="back"]');
      expect((await pauseState()).view === 'main' && (await focused()) === 'settings', 'Back did not return to the list on Settings');
      await click('[data-pause="controls"]');
      expect((await cdp.evaluate<boolean>(`Boolean(document.querySelector('[data-pause-view="controls"] .g-keys'))`)) && (await focused()) === 'back', 'Controls did not show the key list with Back focused');
      await click('[data-pause="back"]');
      await click('[data-pause="resume"]');
      expect((await pauseState()).kind === null, 'clicking Resume did not resume');

      // A reload keeps everything, and the motion override applies before Begin.
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title after reload');
      expect((await cdp.evaluate<string>(`document.documentElement.dataset.motion ?? ''`)) === 'reduce', 'the stored motion override is not applied on the title screen');
      await begin('after reload');
      const kept = await stored();
      expect(kept?.volume?.music === 80 && kept?.volume?.master === 0 && kept?.screenShake === false && kept?.motion === 'reduce', `settings after reload: ${JSON.stringify(kept)}`);
      await press('Escape');
      await click('[data-pause="settings"]');
      expect((await cdp.evaluate<string | null>(`document.querySelector('[data-setting="volume.music"]')?.value ?? null`)) === '80', 'the Music slider does not show 80 after reload');
      await click('[data-tab="display"]');
      expect(
        await cdp.evaluate<boolean>(`document.querySelector('[data-setting="screenShake"]')?.getAttribute('aria-checked') === 'false'
          && document.querySelector('[data-setting="motion"] [aria-checked="true"]')?.dataset.value === 'reduce'`),
        'the Display tab does not show the stored settings after reload',
      );
      // M opens the map from a focused slider too, as from any other control.
      await click('[data-tab="sound"]');
      await cdp.evaluate<void>(`document.querySelector('[data-setting="volume.music"]').focus()`);
      await press('KeyM');
      expect((await pauseState()).kind === 'map', `M with a slider focused left panel ${(await pauseState()).kind}`);
      await press('Escape');
      await cdp.evaluate<void>(`localStorage.removeItem('yf:settings')`);

      if (issues.length > 0) throw new Error(`Pause menu failures (${issues.length}):\n  ${issues.join('\n  ')}`);
      return 'touch, keyboard, mouse, text-panel keys, motion override and a reload';
    });

    // 9. A gamepad plays, works every menu, and prompts name its buttons while it is the device in use (T-010).
    await step(9, 'A gamepad plays, works the menus and names its buttons', async () => {
      const issues: string[] = [];
      const expect = (ok: boolean, what: string) => {
        if (!ok) issues.push(what);
      };
      const frames = () => cdp.evaluate<void>(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'];
      // A stand-in Gamepad API on every new page: window.__pad is one standard pad, or null for none.
      // A real GamepadEvent will not carry a stand-in pad, so connecting dispatches a plain Event.
      const { identifier } = (await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `window.__pad = null;
          Object.defineProperty(navigator, 'getGamepads', {
            configurable: true,
            value: () => (window.__pad ? [{ id: 'smoke pad', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(),
              buttons: window.__pad.buttons.map((v) => ({ pressed: v > 0.1, touched: v > 0, value: v })), axes: window.__pad.axes.slice() }] : []),
          });`,
      })) as { identifier: string };
      const connect = async (held: Record<string, number> = {}) => {
        await cdp.evaluate<void>(`(() => {
          const buttons = Array(17).fill(0);
          for (const [k, v] of Object.entries(${JSON.stringify(held)})) buttons[${JSON.stringify(BUTTONS)}.indexOf(k)] = v;
          window.__pad = { buttons, axes: [0, 0, 0, 0] };
          window.dispatchEvent(new Event('gamepadconnected'));
        })()`);
        await frames();
      };
      // Sets buttons (0 to 1) and, if given, the four axes; the poller reads them on the next frames.
      const pad = async (buttons: Record<string, number>, axes?: [number, number, number, number]) => {
        await cdp.evaluate<void>(`(() => {
          const p = window.__pad;
          for (const [k, v] of Object.entries(${JSON.stringify(buttons)})) p.buttons[${JSON.stringify(BUTTONS)}.indexOf(k)] = v;
          ${axes ? `p.axes = ${JSON.stringify(axes)};` : ''}
        })()`);
        await frames();
      };
      const tapPad = async (b: string) => {
        await pad({ [b]: 1 });
        await pad({ [b]: 0 });
      };
      const game = <T>(expr: string) => cdp.evaluate<T>(`(() => { const g = window.__game; return ${expr}; })()`);
      const tick = (n: number) => cdp.evaluate<void>(`(() => { for (let i = 0; i < ${n}; i++) window.__game.update(1 / 60); })()`);
      const focused = () =>
        cdp.evaluate<string>(`(() => {
          const a = document.activeElement;
          return a?.dataset?.pause || a?.dataset?.tab || a?.dataset?.setting || a?.dataset?.travel || a?.getAttribute?.('aria-label') || a?.tagName || 'none';
        })()`);
      // The focused control shows the ring the keyboard gives it: a button's pixel border turns --focus with no
      // plain outline (a ghost button gets an outline), a slider's row gets the four corners, and anything else an outline.
      const ring = () =>
        cdp.evaluate<boolean>(`(() => {
          const a = document.activeElement;
          if (!a || a === document.body) return false;
          const s = getComputedStyle(a);
          const focus = getComputedStyle(document.documentElement).getPropertyValue('--focus').trim();
          if (a.matches('.btn:not(.btn--ghost)')) return s.getPropertyValue('--btn-outline').trim() === focus && s.outlineStyle === 'none';
          // A slider's mark is the kit's four corners round its whole row (T-174).
          const row = a.closest('.g-slider');
          if (row) {
            const mark = getComputedStyle(row, '::after');
            return mark.content !== 'none' && mark.borderImageSource !== 'none' && mark.visibility === 'visible' && Number(mark.opacity) === 1;
          }
          return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
        })()`);
      const click = async (selector: string) => {
        const p = await cdp.evaluate<{ x: number; y: number }>(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
        for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
      };
      const hint = () => cdp.evaluate<string>(`document.querySelector('.g-hint')?.textContent ?? ''`);
      const stored = () => cdp.evaluate<{ volume: Record<string, number>; screenShake: boolean } | null>(`JSON.parse(localStorage.getItem('yf:settings') ?? 'null')`);
      const pauseState = () => game<{ kind: string | null; view: string; running: boolean }>(`({ kind: g.panelKind, view: g.pauseView, running: g.loop.isRunning })`);
      const titleShown = () => cdp.evaluate<boolean>(`!document.querySelector('[data-title]')?.hidden && Boolean(document.querySelector('#adventure')?.hidden)`);
      const selected = (tab: string) => cdp.evaluate<boolean>(`document.querySelector('[data-tab="${tab}"]')?.getAttribute('aria-selected') === 'true'`);
      try {
        await cdp.evaluate<void>(`window.__game.exit(); localStorage.removeItem('yf:settings'); localStorage.removeItem('yf:adventure')`);
        await cdp.send('Page.navigate', { url: baseUrl });
        await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title (gamepad)');

        // Headless Edge gives a page no window focus until real input arrives, so :focus (and the ring) would never
        // match on a gamepad-only start; a real window has focus.
        await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
        // The creator: a held wake press opens it once, B cancels without saving, and d-pad + A can make a hero.
        await connect({ a: 1 });
        await waitFor(`Boolean(document.querySelector('[data-creator]')) && !document.querySelector('[data-creator-begin]')?.disabled`, 'creator (gamepad)');
        await sleep(200);
        expect(await cdp.evaluate<boolean>(`!window.__game && document.activeElement?.dataset.value === 'blade'`), 'a held A skipped the creator or did not focus Blade');
        expect(await ring(), 'no gamepad focus ring in the creator');
        await pad({ a: 0 });
        await tapPad('b');
        expect(await titleShown(), 'B did not return from the creator to the title');
        expect(await cdp.evaluate<boolean>(`localStorage.getItem('yf:adventure') === null`), 'B saved an unconfirmed character');
        await tapPad('a');
        await waitFor(`Boolean(document.querySelector('[data-creator]')) && !document.querySelector('[data-creator-begin]')?.disabled`, 'creator reopened (gamepad)');
        await tapPad('right');
        expect(await cdp.evaluate<boolean>(`document.querySelector('[data-setting="cls"] [data-value="wind"]')?.getAttribute('aria-checked') === 'true'`), 'd-pad right did not choose Wind');
        await tapPad('left');
        for (let i = 0; i < 20 && !(await cdp.evaluate<boolean>(`document.activeElement?.matches('[data-creator-begin]')`)); i++) await tapPad('down');
        expect(await cdp.evaluate<boolean>(`document.activeElement?.matches('[data-creator-begin]')`), 'd-pad could not reach the creator Begin');
        await tapPad('a');
        await waitFor(`Boolean(window.__game?.loop?.isRunning) && !(window.__game.awakeningT > 0)`, 'game running (gamepad)', 8000);
        expect(await game<boolean>(`g.input.usingPad`), 'Begin by gamepad did not start with gamepad prompts');
        // The tip is set a frame or so after the loop starts: wait for it rather than race it (it once read "").
        await waitFor(`(document.querySelector('.g-hint')?.textContent ?? '') !== ''`, 'first tip (gamepad)', 3000).catch(() => {});
        expect((await hint()) === 'Left stick or D-pad — Walk · A — Jump · Y — Talk, read, enter', `the first tip reads "${await hint()}"`);

        // Play, one update at a time: the left stick walks past the dead zone only.
        await game<void>(`g.loop.stop()`);
        await pad({}, [0.2, 0, 0, 0]);
        expect(!(await game<boolean>(`g.input.isDown('right')`)), 'a stick inside the dead zone walks');
        await pad({}, [0.9, 0, 0, 0]);
        const x0 = await game<number>(`g.player.x`);
        await tick(30);
        const x1 = await game<number>(`g.player.x`);
        expect(x1 > x0 + 20, `the left stick walked ${x1 - x0} px`);
        await pad({}, [0, 0, 0, 0]);
        expect(!(await game<boolean>(`g.input.isDown('right')`)), 'walking did not stop with the stick centred');
        await tick(30);
        // A jumps, X strikes, B dashes; RT dashes only when pulled past half.
        await tapPad('a');
        await tick(1);
        expect((await game<number>(`g.player.vy`)) < 0, 'A did not jump');
        await tick(90);
        await tapPad('x');
        await tick(1);
        expect(await game<boolean>(`Boolean(g.pc.atk)`), 'X did not strike');
        await tick(60);
        await tapPad('b');
        await tick(1);
        expect(await game<boolean>(`Boolean(g.pc.dash)`), 'B did not dash');
        await tick(90);
        await pad({ rt: 0.3 });
        await tick(1);
        expect(!(await game<boolean>(`Boolean(g.pc.dash)`)), 'RT at 0.3 dashed');
        await pad({ rt: 1 });
        await tick(1);
        expect(await game<boolean>(`Boolean(g.pc.dash)`), 'RT pulled all the way did not dash');
        await pad({ rt: 0 });
        await tick(90);

        // The mouse opens the map from the HUD, and B closes it, back to the map button. After focus from a mouse
        // click, Chrome rings no focus that a script moves (until a key is pressed), so the rings below need [data-pad].
        await click('[data-g="map"]');
        expect((await pauseState()).kind === 'map', 'clicking the HUD map button did not open the map');
        await tapPad('b');
        expect((await pauseState()).kind === null && (await focused()) === 'Map and fast travel (M)', `B did not close the map back to its button (focus ${await focused()})`);
        await game<void>(`g.loop.stop()`);

        // Y talks to the Old Wanderer: his control lines name the pad's buttons, and A reveals a line.
        await game<void>(`(() => { const e = g.ents.find((e) => e.name === 'Old Wanderer'); g.player.x = e.x; g.player.vx = 0; })()`);
        await tick(2);
        expect(await game<boolean>(`g.near?.name === 'Old Wanderer'`), 'the Old Wanderer is not in reach');
        expect((await hint()) === 'Y — Talk · Old Wanderer', `the hint by the Wanderer reads "${await hint()}"`);
        // The prompt over him is the pad's Y button, from its own image.
        const drawn = await cdp.evaluate<number>(`(() => {
          let n = 0;
          const proto = CanvasRenderingContext2D.prototype;
          const orig = proto.drawImage;
          proto.drawImage = function (img, ...rest) {
            if (String(img?.src ?? '').includes('/art/pad-prompt.png')) n++;
            return orig.call(this, img, ...rest);
          };
          try { window.__game.render(1); } finally { proto.drawImage = orig; }
          return n;
        })()`);
        expect(drawn === 1, `the pad's Y prompt was drawn ${drawn} times`);
        await tapPad('y');
        await tick(1);
        const said = await game<string[] | null>(`g.ui.dialogueState?.lines ?? null`);
        expect(
          Boolean(said?.includes('Walk with the left stick or the d-pad, jump with A, and press Y to talk, read and open. View shows the map, and Menu pauses: settings, controls and the way back to the title screen.'))
            && Boolean(said?.includes('Strike with X and dash with B or RT — the straw post by the mausoleum will not mind.')),
          `the Wanderer on a gamepad: ${JSON.stringify(said)}`,
        );
        await tapPad('a');
        expect((await game<number>(`g.ui.dialogueState?.shown ?? 0`)) > 0 && (await game<number>(`g.player.vy`)) === 0, 'A did not reveal the line, or it jumped');

        // Menu pauses over the talk, and the rings show from here on.
        await tapPad('menu');
        let s = await pauseState();
        expect(s.kind === 'pause' && s.view === 'main' && (await focused()) === 'resume', `Menu over the talk gave ${JSON.stringify(s)}, focus ${await focused()}`);
        expect(await ring(), 'no focus ring on Resume');
        // The d-pad walks the list, A chooses, RB and LB switch tabs, and ◀ ▶ change controls.
        await tapPad('down');
        expect((await focused()) === 'skills', `d-pad down from Resume reached ${await focused()}, not Skills (T-076)`);
        await tapPad('down');
        expect((await focused()) === 'settings' && (await ring()), `d-pad down from Skills reached ${await focused()}, ring ${await ring()}`);
        await tapPad('a');
        s = await pauseState();
        expect(s.view === 'settings' && (await focused()) === 'sound', `A on Settings gave view ${s.view}, focus ${await focused()}`);
        await tapPad('rb');
        expect((await selected('display')) && (await ring()), `RB did not select Display, or no ring (${await ring()})`);
        await tapPad('down');
        expect((await focused()) === 'screenShake', `d-pad down on Display reached ${await focused()}`);
        await tapPad('left');
        expect((await stored())?.screenShake === false, 'd-pad left did not turn Screen shake off');
        await tapPad('right');
        expect((await stored())?.screenShake === true && (await ring()), `d-pad right did not turn Screen shake back on, or no ring on it (${await ring()})`);
        await tapPad('down');
        expect((await focused()) !== 'screenShake' && (await ring()), `no ring on the chosen motion option (focus ${await focused()})`);
        await tapPad('lb');
        expect((await selected('sound')) && (await focused()) === 'sound', `LB gave focus ${await focused()}`);
        await tapPad('down');
        await tapPad('down');
        expect((await focused()) === 'volume.music' && (await ring()), `d-pad down x2 from the tabs reached ${await focused()}, ring ${await ring()}`);
        await tapPad('left');
        expect((await stored())?.volume?.music === 95, `d-pad left on Music stored ${JSON.stringify((await stored())?.volume)}`);
        // Held, the d-pad repeats after a pause.
        await pad({ left: 1 });
        await sleep(700);
        await pad({ left: 0 });
        const music = (await stored())?.volume?.music ?? 100;
        expect(music <= 85, `0.7 s of d-pad left took Music only to ${music}`);
        await tapPad('b');
        s = await pauseState();
        expect(s.view === 'main' && (await focused()) === 'settings', `B in Settings gave view ${s.view}, focus ${await focused()}`);
        await tapPad('down');
        await tapPad('a');
        const rows = await cdp.evaluate<string[]>(`[...document.querySelectorAll('[data-pause-view="controls"] .g-keys dt')].map((d) => d.textContent ?? '')`);
        expect(rows.join('|') === 'Left stick or D-pad|A|Left stick down + A|X|B or RT|LB|RB|Press the right stick|Press the left stick|Y|View|Menu|In menus' && (await focused()) === 'back', `Controls on a gamepad: ${rows.join('|')}, focus ${await focused()}`);
        await tapPad('b');
        expect((await pauseState()).view === 'main' && (await focused()) === 'controls', `B in Controls left focus on ${await focused()}`);
        await tapPad('b');
        s = await pauseState();
        expect(s.kind === null && s.running && (await game<boolean>(`Boolean(g.ui.dialogueState)`)), `B on the list did not resume into the talk (${JSON.stringify(s)})`);
        await tapPad('b');
        expect(!(await game<boolean>(`g.ui.busy`)), 'B did not end the talk');

        // B held from the pause menu into play is no dash.
        await tapPad('menu');
        await pad({ b: 1 });
        await frames();
        s = await pauseState();
        expect(s.kind === null && !(await game<boolean>(`Boolean(g.pc.dash) || g.pc.dashCd > 0`)), `B held into play dashed, or did not resume (${JSON.stringify(s)})`);
        await pad({ b: 0 });

        // A key hands the prompts back to the keyboard, word for word as before; the next pad press takes them again.
        for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, key: 'q', code: 'KeyQ', windowsVirtualKeyCode: 81, nativeVirtualKeyCode: 81 });
        await frames();
        expect(!(await game<boolean>(`g.input.usingPad`)) && (await hint()) === 'E — Talk · Old Wanderer', `after a key press the hint reads "${await hint()}"`);
        // The keyboard rings the chosen tab too: the rule that rings it for the pad also mends T-009's keyboard ring.
        // A panel takes focus a frame after it opens, so each key waits for it. Enter carries text, so it presses
        // the focused button.
        const key = async (k: string, vk: number) => {
          const base = { key: k, code: k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
          await cdp.send('Input.dispatchKeyEvent', k === 'Enter' ? { type: 'keyDown', ...base, text: '\r' } : { type: 'rawKeyDown', ...base });
          await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
          await frames();
        };
        await key('Escape', 27);
        await key('ArrowDown', 40);
        await key('ArrowDown', 40);
        await key('Enter', 13);
        expect((await focused()) === 'sound' && (await ring()), `no ring on the chosen Sound tab from the keyboard (focus ${await focused()})`);
        await key('Escape', 27);
        await key('Escape', 27);
        expect((await pauseState()).kind === null, `Esc twice did not step back and resume (${JSON.stringify(await pauseState())})`);
        // The left stick's click opens the skill tree and closes it again (T-076; LB would cast the class skill), so only
        // the device changes.
        await tapPad('ls');
        expect((await pauseState()).kind === 'tree', `LS did not open the skill tree (${JSON.stringify(await pauseState())})`);
        await tapPad('ls');
        expect((await hint()) === 'Y — Talk · Old Wanderer', `after a pad press the hint reads "${await hint()}"`);

        // View opens the world map (T-091), the d-pad walks its markers, A picks one (the card's Travel button
        // takes the focus) and A again travels.
        await tapPad('view');
        expect((await pauseState()).kind === 'map', 'View did not open the map');
        const onMarker = () => cdp.evaluate<string>(`document.activeElement?.dataset?.marker ?? ''`);
        for (let i = 0; i < 40 && (await onMarker()) !== 'town'; i++) await tapPad('down');
        expect((await onMarker()) === 'town', `the d-pad never reached Feilheim on the map (${await focused()})`);
        await tapPad('a');
        expect((await focused()) === 'kingdom:hall', `A on Feilheim did not move the focus to its Travel button (${await focused()})`);
        await tapPad('a');
        await waitFor(`window.__game.area?.id === 'kingdom' && window.__game.loop.isRunning && !window.__game.transitioning && document.querySelector('.g-panel')?.hidden`, 'travel to Feilheim by gamepad', 6000);

        // The right stick scrolls a text panel, the d-pad walks its controls, and Menu closes it.
        await game<void>(`g.openContent({ kind: 'quests' })`);
        await frames();
        const top0 = await cdp.evaluate<{ can: boolean; top: number }>(`(() => { const b = document.querySelector('.g-panel-body'); return { can: b.scrollHeight > b.clientHeight + 4, top: b.scrollTop }; })()`);
        await pad({}, [0, 0, 0, 1]);
        await sleep(250);
        await pad({}, [0, 0, 0, 0]);
        const top1 = await cdp.evaluate<number>(`document.querySelector('.g-panel-body')?.scrollTop ?? -1`);
        expect(top0.can && top1 > top0.top + 50, `the right stick did not scroll the quest panel (${top0.top} -> ${top1}, scrollable ${top0.can})`);
        await tapPad('down');
        expect(await cdp.evaluate<boolean>(`(() => { const a = document.activeElement; return Boolean(a?.closest('.g-panel-frame')) && !a.matches('.g-panel-body, .g-panel-close'); })()`), `the d-pad did not reach a control in the text panel (${await focused()})`);
        await tapPad('menu');
        expect((await pauseState()).kind === null, 'Menu did not close the text panel');

        // The pad goes away mid-play: the game pauses, and prompts go back to the keyboard.
        await cdp.evaluate<void>(`window.__pad = null`);
        await frames();
        s = await pauseState();
        expect(s.kind === 'pause' && !(await game<boolean>(`g.input.usingPad`)), `losing the pad gave ${JSON.stringify(s)}`);
        await cdp.pressKey('Escape', 'Escape', 27);
        await frames();

        // Return to title by A: the title does not take that held A as Begin, and the next A begins.
        await connect();
        await tapPad('menu');
        await tapPad('up');
        expect(await cdp.evaluate<boolean>(`document.activeElement?.matches('[data-invite]')`), `d-pad up from Resume reached ${await focused()}`);
        await tapPad('up');
        expect((await focused()) === 'title', `d-pad up from the invitation reached ${await focused()}`);
        await pad({ a: 1 });
        await sleep(200);
        expect(await titleShown(), 'A on Return to title did not reach the title');
        await pad({ a: 0 });
        await sleep(100);
        expect(await titleShown(), 'the A held from Return to title began a new game');
        await tapPad('a');
        await waitFor(`Boolean(window.__game?.loop?.isRunning) && !(window.__game.awakeningT > 0) && window.__game.input.usingPad`, 'the next A begins with gamepad prompts', 8000);
      } catch (err) {
        // A wait that times out ends the walk, but the failures found before it still count.
        issues.push(`stopped: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
        await cdp.evaluate<void>(`localStorage.removeItem('yf:settings')`);
      }
      if (issues.length > 0) throw new Error(`Gamepad failures (${issues.length}):\n  ${issues.join('\n  ')}`);
      return 'title, play, talk, pause and settings with focus rings, prompts, map travel, a text panel, a disconnect and Return to title';
    });

    // 10. Choosing a first character never rewrites an existing player's class or progress (T-045).
    await step(10, 'Existing saves bypass creation and keep their progress', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const legacy = {
        version: 1,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        progress: { chests: ['saved-chest'], read: ['saved-note'], flags: { guardian: true } },
        character: { relics: ['emberheart'], souls: 17 },
      };
      const loadTitle = async (raw: string | null) => {
        // Exit flushes and removes save listeners before replacing the fixture.
        await cdp.evaluate<void>(`(() => {
          window.__game?.exit();
          const raw = ${JSON.stringify(raw)};
          if (raw === null) localStorage.removeItem('yf:adventure');
          else localStorage.setItem('yf:adventure', raw);
        })()`);
        await cdp.send('Page.navigate', { url: baseUrl });
        await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title with save fixture');
      };
      const begin = async () => {
        await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
        await waitFor(`Boolean(window.__game?.loop?.isRunning) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'existing save resumed');
        expect(await cdp.evaluate<boolean>(`!document.querySelector('[data-creator]')`), 'existing save opened the creator');
      };
      const keptLegacy = () => cdp.evaluate<boolean>(`(() => {
        const g = window.__game, s = g.save;
        return !s.character.look && g.heroLook.cls === 'blade' && g.heroLook.helm === true
          && s.character.souls === 17 && s.character.relics.includes('emberheart')
          && s.progress.chests.includes('saved-chest') && s.progress.read.includes('saved-note') && s.progress.flags.guardian;
      })()`);
      await loadTitle(JSON.stringify(legacy));
      await begin();
      expect(await keptLegacy(), 'the pre-creator v1 save changed its look or progress');
      const v0 = { chests: ['saved-chest'], read: ['saved-note'], guardian: true, relics: ['emberheart'], souls: 17 };
      await loadTitle(JSON.stringify(v0));
      await begin();
      expect(await keptLegacy(), 'the v0 save changed its look or progress');

      const newer = JSON.stringify({ ...legacy, version: 999 });
      await loadTitle(newer);
      await begin();
      await cdp.evaluate<void>(`window.__game.saves.markDirty(); window.__game.saves.flush()`);
      expect(await cdp.evaluate<boolean>(`localStorage.getItem('yf:adventure') === ${JSON.stringify(newer)} && window.__game.saves.readOnly`),
        'a newer-version save was overwritten');

      const corrupt = '{unfinished save';
      await loadTitle(corrupt);
      await begin();
      expect(await cdp.evaluate<boolean>(`Object.keys(localStorage).some((key) => key.startsWith('yf:adventure:backup:corrupted:')
        && localStorage.getItem(key) === ${JSON.stringify(corrupt)}) && !window.__game.save.character.look`),
        'a corrupt save was not backed up, or was given a new class');

      // A save can appear from another tab while the creator is open; Begin must recheck it.
      await loadTitle(null);
      await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
      await waitFor(`Boolean(document.querySelector('[data-creator]')) && !document.querySelector('[data-creator-begin]')?.disabled`, 'creator before save race');
      await cdp.evaluate<void>(`document.querySelector('[data-setting="cls"] [data-value="bulwark"]').click();
        localStorage.setItem('yf:adventure', ${JSON.stringify(JSON.stringify(legacy))});
        document.querySelector('[data-creator-begin]').click()`);
      await waitFor(`Boolean(window.__game?.loop?.isRunning)`, 'game after save race');
      expect(await keptLegacy(), 'Begin replaced the save that appeared while choosing a character');
      return 'v1 without a look, v0 migration, newer/corrupt saves and a save arriving during creation';
    });

    // 11. The main menu (T-047, D-037): Continue only with a journey; Settings and Credits open over the title;
    // New game asks first, keeps the journey on "Keep my journey" and on the creator's Back, and backs it up at Begin.
    await step(11, 'The main menu continues, starts anew safely, and opens settings and credits', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const click = (selector: string) => cdp.evaluate<void>(`document.querySelector(${JSON.stringify(selector)}).click()`);
      const shown = (selector: string) => cdp.evaluate<boolean>(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        // What is drawn, not the attribute: a [hidden] .btn still renders if CSS gives it a display.
        return Boolean(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      })()`);
      const text = (selector: string) => cdp.evaluate<string>(`document.querySelector(${JSON.stringify(selector)})?.textContent?.trim() ?? ''`);
      const focusedOn = (selector: string) => cdp.evaluate<boolean>(`Boolean(document.activeElement?.matches(${JSON.stringify(selector)}))`);
      const stored = () => cdp.evaluate<string | null>(`localStorage.getItem('yf:adventure')`);
      const replaced = () => cdp.evaluate<string[]>(`Object.keys(localStorage).filter((k) => k.startsWith('yf:adventure:backup:replaced:')).map((k) => localStorage.getItem(k))`);
      const loadTitle = async (raw: string | null) => {
        // Exit flushes and removes save listeners before replacing the fixture.
        await cdp.evaluate<void>(`(() => {
          window.__game?.exit();
          for (const k of Object.keys(localStorage)) if (k.startsWith('yf:adventure:backup:replaced:')) localStorage.removeItem(k);
          localStorage.removeItem('yf:settings');
          const raw = ${JSON.stringify(raw)};
          if (raw === null) localStorage.removeItem('yf:adventure');
          else localStorage.setItem('yf:adventure', raw);
        })()`);
        await cdp.send('Page.navigate', { url: baseUrl });
        await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title for the main menu');
      };

      // A fresh start: New game leads, and there is nothing to continue.
      await loadTitle(null);
      expect((await text('[data-start]')) === 'New game', `a fresh title led with "${await text('[data-start]')}"`);
      expect(!(await shown('[data-new-game]')) && !(await shown('[data-title-save]')), 'a fresh title offered a second New game or a save line');
      expect((await shown('[data-title-settings]')) && (await shown('[data-title-credits]')), 'Settings or Credits is missing');

      // Credits name every font and link the licence texts, which are served; Esc closes and returns focus.
      await click('[data-title-credits]');
      expect(await shown('[data-title-view="credits"]'), 'Credits did not open');
      const credits = await text('[data-title-panel]');
      for (const font of ['Jersey 10', 'Alegreya Sans', 'Pixel Operator']) expect(credits.includes(font), `Credits do not name ${font}`);
      expect(await cdp.evaluate<boolean>(`fetch(document.querySelector('[data-title-panel] a').href).then((r) => r.ok)`), 'the licence link is broken');
      expect(await cdp.evaluate<boolean>(`document.querySelector('[data-title-menu]').inert`), 'the menu stayed reachable behind Credits');
      await cdp.pressKey('Escape', 'Escape', 27);
      expect(!(await shown('[data-title-panel]')) && (await focusedOn('[data-title-credits]')), 'Esc did not close Credits back to its button');

      // Settings from the title persist like the pause menu's, under the game's name.
      await click('[data-title-settings]');
      expect(await shown('[data-pause-view="settings"]'), 'Settings did not open');
      expect((await text('[data-title-panel] .kicker')) === 'Tale of Feiliheim', 'title Settings still say Paused');
      await cdp.evaluate<void>(`(() => {
        const s = document.querySelector('[data-setting="volume.master"]');
        s.value = '40';
        s.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      expect(await cdp.evaluate<boolean>(`JSON.parse(localStorage.getItem('yf:settings') ?? '{}').volume?.master === 40`), 'a title setting was not saved');
      await click('[data-title-panel] [data-pause="back"]');
      expect(!(await shown('[data-title-panel]')) && (await focusedOn('[data-title-settings]')), 'Back did not close Settings');

      // A journey: Continue leads, with a summary, and New game appears.
      const journey = JSON.stringify({
        version: 1,
        createdAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-11T12:00:00.000Z',
        progress: { chests: ['saved-chest'], read: [], flags: { guardian: true } },
        character: { relics: ['emberheart'], souls: 42, look: { cls: 'wind', hair: 'long', hairColour: 'auburn', skin: 'olive', face: 'scar', cape: 'none', helm: false } },
      });
      await loadTitle(journey);
      expect((await text('[data-start]')) === 'Continue' && (await shown('[data-new-game]')), 'a journey did not offer Continue and New game');
      expect((await text('[data-title-save]')) === 'Wind · 42 souls · 1 relic · 11 Dec 2026', `the save line read "${await text('[data-title-save]')}"`);

      // New game asks first; keeping the journey is the default and changes nothing.
      await click('[data-new-game]');
      expect((await shown('[data-title-view="new-game"]')) && (await focusedOn('[data-title-back]')), 'New game did not ask, focused on keeping the journey');
      await click('[data-title-back]');
      expect((await stored()) === journey && (await focusedOn('[data-new-game]')), '"Keep my journey" changed the save or lost focus');

      // Start anew opens the creator; its Back still keeps the journey.
      await click('[data-new-game]');
      await click('[data-title-confirm]');
      await waitFor(`Boolean(document.querySelector('[data-creator-begin]')) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'creator for a new game');
      expect((await stored()) === journey, 'opening the creator for a new game changed the save');
      await click('[data-creator-back]');
      expect((await stored()) === journey && (await replaced()).length === 0, 'the creator\'s Back replaced the journey');

      // Begin backs the old journey up, then starts the new wanderer from nothing.
      await click('[data-new-game]');
      await click('[data-title-confirm]');
      await waitFor(`Boolean(document.querySelector('[data-creator-begin]')) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'creator for a new game (2)');
      await click('[data-setting="cls"] [data-value="ember"]');
      await click('[data-creator-begin]');
      await waitFor(`Boolean(window.__game?.loop?.isRunning) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'the new journey began');
      const backups = await replaced();
      expect(backups.length === 1 && backups[0] === journey, `the old journey was not backed up once (${backups.length})`);
      const fresh = JSON.parse((await stored()) ?? '{}');
      expect(fresh.character?.souls === 0 && fresh.character?.relics?.length === 0 && fresh.character?.look?.cls === 'ember'
        && !fresh.progress?.flags?.guardian, `the new journey kept old progress: ${JSON.stringify(fresh.character)}`);

      // Back on the title, Continue now names the new wanderer.
      await cdp.evaluate<void>(`window.__game.exit()`);
      await waitFor(`!document.querySelector('[data-title]').hidden`, 'title after the new journey');
      expect((await text('[data-start]')) === 'Continue' && (await text('[data-title-save]')).startsWith('Ember · 0 souls'),
        `the menu after a new journey read "${await text('[data-start]')}" / "${await text('[data-title-save]')}"`);
      await loadTitle(null);
      return 'fresh and saved menus, credits and their licence link, title settings, Keep, creator Back and a backed-up new game';
    });

    // 12. The Cloakwright's stall sells capes for souls; one is worn at once, and a New game keeps it (T-046, D-038).
    await step(12, 'The Cloakwright sells capes for souls, and bought capes outlive the journey', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const click = (selector: string) => cdp.evaluate<void>(`document.querySelector(${JSON.stringify(selector)}).click()`);
      const state = (id: string) => cdp.evaluate<string>(`document.querySelector('[data-cape="${id}"]')?.dataset.state ?? ''`);
      const owned = () => cdp.evaluate<string | null>(`localStorage.getItem('yf:capes')`);
      const saved = () => cdp.evaluate<{ souls: number; cape: string }>(`(() => {
        const c = JSON.parse(localStorage.getItem('yf:adventure') ?? 'null')?.character;
        return { souls: c?.souls, cape: c?.look?.cape };
      })()`);
      // The hero's idle frame as the world draws it, from the Renderer's atlas.
      const heroPixels = () => cdp.evaluate<string>(`(() => {
        const r = window.__game.r, f = r.frames['hero.idle.0'], c = document.createElement('canvas');
        c.width = f[2];
        c.height = f[3];
        c.getContext('2d').drawImage(r.atlas, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
        return c.toDataURL();
      })()`);
      const reset = async (raw: string | null) => {
        await cdp.evaluate<void>(`(() => {
          window.__game?.exit();
          for (const k of Object.keys(localStorage)) if (k.startsWith('yf:adventure:backup:')) localStorage.removeItem(k);
          localStorage.removeItem('yf:capes');
          const raw = ${JSON.stringify(raw)};
          if (raw === null) localStorage.removeItem('yf:adventure');
          else localStorage.setItem('yf:adventure', raw);
        })()`);
        await cdp.send('Page.navigate', { url: baseUrl });
        await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title for the stall');
      };

      await reset(JSON.stringify({
        version: 1,
        createdAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-11T12:00:00.000Z',
        progress: { chests: [], read: [], flags: {} },
        character: { relics: [], souls: 100, look: { cls: 'blade', hair: 'long', hairColour: 'auburn', skin: 'olive', face: 'scar', cape: 'none', helm: false } },
      }));
      await click('[data-start]');
      await waitFor(`Boolean(window.__game?.loop?.isRunning) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'journey with 100 souls');

      // Walk up to the stall: the prompt names it, and E opens it.
      await cdp.evaluate<void>(`(() => {
        const g = window.__game, s = g.ents.find((e) => e.kind === 'stall');
        g.player.x = s.x - g.player.w / 2;
        g.player.y = s.y - g.player.h;
        g.player.vx = 0;
      })()`);
      await waitFor(`window.__game.near?.kind === 'stall'`, 'the stall is the nearest thing to use');
      await cdp.pressKey('e', 'KeyE', 69);
      await waitFor(`window.__game.panelKind === 'wardrobe' && Boolean(document.querySelector('[data-wardrobe]')) && !window.__game.loop.isRunning`, 'the stall opened');
      // The panel focuses its button a moment after it opens.
      await waitFor(`document.activeElement?.dataset.cape === 'none'`, 'the worn cape focused on open');
      expect((await state('none')) === 'worn' && (await state('mantle')) === 'buy' && (await state('ember')) === 'poor',
        `the rows read ${await state('none')} / ${await state('mantle')} / ${await state('ember')}`);
      expect(await cdp.evaluate<boolean>(`document.querySelector('[data-wardrobe-purse]').textContent.includes('100 souls')`), 'the purse is wrong');

      // Too dear: nothing is spent or owned.
      await click('[data-cape="ember"]');
      expect((await owned()) === null && (await cdp.evaluate<number>(`window.__game.save.character.souls`)) === 100,
        'pressing a cape you cannot afford changed something');
      expect(await cdp.evaluate<boolean>(`document.querySelector('[data-wardrobe-note]').textContent.includes('40 more')`), 'the shortfall was not named');

      // Affordable: bought, saved, worn and drawn.
      const before = await heroPixels();
      await click('[data-cape="mantle"]');
      expect((await owned()) === '["mantle"]', `the cape was not kept: ${await owned()}`);
      const afterBuy = await saved();
      expect(afterBuy.souls === 70 && afterBuy.cape === 'mantle', `the save after buying holds ${JSON.stringify(afterBuy)}`);
      expect((await state('mantle')) === 'worn', 'the bought cape is not marked worn');
      await waitFor(`document.activeElement?.dataset.cape === 'mantle'`, 'the bought cape focused');
      const wearing = await heroPixels();
      expect(wearing !== before, 'the wanderer in the world was not repainted with the cape');

      // Taking it off is free and keeps it owned.
      await click('[data-cape="none"]');
      const afterOff = await saved();
      expect(afterOff.souls === 70 && afterOff.cape === 'none' && (await owned()) === '["mantle"]', `taking the cape off: ${JSON.stringify(afterOff)}`);
      expect((await heroPixels()) === before, 'taking the cape off did not restore the wanderer');
      await click('[data-cape="mantle"]');
      expect((await saved()).souls === 70, 'wearing an owned cape again cost souls');

      // On a phone the rows wrap: nothing is cut off and the panel never scrolls sideways.
      for (const [width, height] of [[360, 640], [640, 360]]) {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        const issues = await cdp.evaluate<string[]>(`(() => {
          const out = [], body = document.querySelector('[data-wardrobe]').closest('.g-panel-body');
          if (body.scrollWidth > body.clientWidth + 1) out.push('the panel scrolls sideways');
          const edge = body.getBoundingClientRect().right + 1;
          for (const el of document.querySelectorAll('[data-wardrobe] button, [data-wardrobe] p')) {
            if (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > edge) out.push((el.dataset.cape ?? el.className) + ' is cut off');
          }
          return out;
        })()`);
        expect(issues.length === 0, `the stall at ${width}x${height}: ${issues.join(', ')}`);
      }
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      await cdp.pressKey('Escape', 'Escape', 27);
      await waitFor(`window.__game.panelKind === null && window.__game.loop.isRunning`, 'the stall closed');

      // A New game starts without souls, but the creator offers the bought cape and keeps the rest locked.
      await cdp.evaluate<void>(`window.__game.exit()`);
      await waitFor(`!document.querySelector('[data-title]').hidden`, 'title after the stall');
      await click('[data-new-game]');
      await click('[data-title-confirm]');
      await waitFor(`Boolean(document.querySelector('[data-creator-begin]')) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'creator after buying');
      const locked = await cdp.evaluate<string[]>(`[...document.querySelectorAll('[data-setting="cape"] [aria-disabled="true"]')].map((b) => b.dataset.value)`);
      expect(JSON.stringify(locked) === '["long","tattered","ember","royal"]', `the creator locked ${JSON.stringify(locked)}`);
      const plain = await cdp.evaluate<string>(`document.querySelector('[data-creator-preview]').toDataURL()`);
      await click('[data-setting="cape"] [data-value="royal"]');
      expect(await cdp.evaluate<boolean>(`document.querySelector('[data-setting="cape"] [data-value="royal"]').getAttribute('aria-checked') === 'false'`),
        'a locked cape could be chosen');
      await click('[data-setting="cape"] [data-value="mantle"]');
      expect((await cdp.evaluate<string>(`document.querySelector('[data-creator-preview]').toDataURL()`)) !== plain, 'the cape did not show in the preview');
      // The arrows step over locked capes: from the mantle, right wraps to No cape and left comes back.
      await cdp.pressKey('ArrowRight', 'ArrowRight', 39);
      expect(await cdp.evaluate<boolean>(`document.activeElement?.dataset.value === 'none' && document.activeElement.getAttribute('aria-checked') === 'true'`),
        'ArrowRight did not skip the locked capes');
      await cdp.pressKey('ArrowLeft', 'ArrowLeft', 37);
      await click('[data-creator-begin]');
      await waitFor(`Boolean(window.__game?.loop?.isRunning) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'the new journey with a cape');
      const fresh = await saved();
      expect(fresh.souls === 0 && fresh.cape === 'mantle' && (await owned()) === '["mantle"]', `the new journey: ${JSON.stringify(fresh)}, owned ${await owned()}`);
      await reset(null);
      return 'stall prompt, a refused and a bought cape, repaint, take off and re-wear for free, creator locks and arrows, New game keeps it';
    });


    // 13. Each class casts its own skill on R (LB on a pad), and the HUD and the touch button show it recharging (T-048, D-039).
    await step(13, 'Each class casts its own skill: Rising Arc, Phantom Step, Ember Bolt and Shield Bash', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const game = <T>(expr: string) => cdp.evaluate<T>(`(() => { const g = window.__game; return ${expr}; })()`);
      // Runs frames by hand, drawing the last one, so the effects' drawing runs too.
      const tick = (n: number) => cdp.evaluate<void>(`(() => { const g = window.__game; for (let i = 0; i < ${n}; i++) g.update(1 / 60); g.render(1); })()`);
      const cast = () => game<void>(`void g.input.pressed.add('skill')`);
      const touchLabel = () => cdp.evaluate<{ text: string; cooling: boolean }>(`(() => {
        const b = document.querySelector('[data-t="skill"]');
        return { text: b.textContent, cooling: b.classList.contains('is-cooling') };
      })()`);
      // The wanderer on the kingdom's open road facing right, nothing in flight, and blows cannot land (the foes keep still
      // that way; the Shield Bash's guard is tested with the blow let through).
      const ready = (cls: string | null) => game<void>(`(() => {
        if (${JSON.stringify(cls)}) g.save.character.look = { ...g.heroLook, cls: ${JSON.stringify(cls)} };
        g.foes = [];
        g.skills.clear();
        g.pc.skill = null;
        g.pc.skillCd = 0;
        g.combat.hp = g.maxHp;
        g.combat.inv = 99;
        const x = g.area.spawns.start + 40;
        g.player.x = x - g.player.w / 2;
        g.player.y = g.grid.groundBelow(x) - g.player.h;
        g.player.vx = 0;
        g.player.vy = 0;
        g.pc.facing = 1;
      })()`);
      const spawn = (kind: string, dx: number, dy = 0) => game<number>(`(() => {
        const x = g.player.x + g.player.w / 2 + ${dx};
        g.spawnFoe({ kind: 'foe', foe: ${JSON.stringify(kind)}, x, y: g.grid.groundBelow(x) + ${dy} });
        const f = g.foes[g.foes.length - 1];
        if (f.kind === 'skeleton') f.state = 'patrol';
        return g.foes.length - 1;
      })()`);
      const foe = (i: number) => game<{ hp: number; dead: boolean; state: string; stunT: number; x: number; t: number }>(`(({ hp, dead, state, stunT, x, t }) => ({ hp, dead, state, stunT, x, t }))(g.foes[${i}])`);

      // A save from before characters carries the Blade's Rising Arc.
      await cdp.evaluate<void>(`(() => {
        window.__game?.exit();
        for (const k of Object.keys(localStorage)) if (k.startsWith('yf:adventure:backup:')) localStorage.removeItem(k);
        localStorage.setItem('yf:adventure', ${JSON.stringify(JSON.stringify({
          version: 1,
          createdAt: '2026-12-01T12:00:00.000Z',
          updatedAt: '2026-12-11T12:00:00.000Z',
          progress: { chests: [], read: [], flags: {} },
          character: { relics: [], souls: 0 },
        }))});
      })()`);
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title for the skills');
      await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
      await waitFor(`Boolean(window.__game?.loop?.isRunning) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'journey from an old save');
      await game<void>(`(g.loop.stop(), g.awakeningT = 0, g.sitting = false, g.resting = 0, g.ui.closePanel?.(), undefined)`);
      expect((await game<string>(`g.skillId`)) === 'rising-arc', 'a save without a look does not carry the Rising Arc');

      // Blade: the real R key; the sweep cuts the skeleton in front and the crow over your head.
      await ready(null);
      const skel = await spawn('skeleton', 20);
      const crow = await spawn('crow', 6, -32);
      await cdp.pressKey('r', 'KeyR', 82);
      await tick(1);
      expect((await game<string>(`g.pc.skill?.id ?? ''`)) === 'rising-arc', 'R did not cast the Rising Arc');
      await tick(29);
      const s1 = await foe(skel);
      expect(s1.hp === 1 && s1.state === 'hurt', `the skeleton after the Rising Arc: ${JSON.stringify(s1)}`);
      expect((await foe(crow)).dead, 'the crow over your head was not cut down');
      const cd = await game<number>(`g.pc.skillCd`);
      expect(cd > 4 && cd < 5, `the cooldown after the arc is ${cd}`);
      expect(JSON.stringify(await touchLabel()) === '{"text":"Arc","cooling":true}', `the touch button reads ${JSON.stringify(await touchLabel())}`);
      // The hit's freeze holds the sweep a moment longer; then a press while it recharges does nothing.
      await tick(30);
      expect((await game<boolean>(`g.pc.skill === null`)), 'the Rising Arc did not end');
      await cast();
      await tick(2);
      expect((await game<boolean>(`g.pc.skill === null`)), 'the skill cast again while recharging');
      await tick(300);
      expect((await game<number>(`g.pc.skillCd`)) === 0 && !(await touchLabel()).cooling, 'not recharged after five seconds');

      // Wind: a long untouchable step through two skeletons; the phantom cuts both.
      await ready('wind');
      const w1 = await spawn('skeleton', 25);
      const w2 = await spawn('skeleton', 50);
      const x0 = await game<number>(`g.player.x`);
      await cast();
      await tick(1);
      expect((await game<number>(`g.pc.dashShield`)) > 0.2, 'the Phantom Step is not untouchable');
      await tick(14);
      const moved = (await game<number>(`g.player.x`)) - x0;
      expect(moved > 60, `the Phantom Step travelled ${moved}px`);
      await tick(10);
      const cut = [(await foe(w1)).hp, (await foe(w2)).hp];
      expect(JSON.stringify(cut) === '[2,2]', `the phantom's cut left ${JSON.stringify(cut)}`);
      expect((await touchLabel()).text === 'Step', 'the touch button did not follow the class');

      // Ember: the bolt leaves after its wind-up and bursts on a skeleton seven tiles off.
      await ready('ember');
      const e1 = await spawn('skeleton', 110);
      await cast();
      await tick(6);
      expect((await game<number>(`g.skills.bolts.length`)) === 0, 'the bolt left before its wind-up');
      await tick(3);
      expect((await game<number>(`g.skills.bolts.length`)) === 1, 'no bolt after the wind-up');
      await tick(40);
      expect((await foe(e1)).hp === 1 && (await game<number>(`g.skills.bolts.length`)) === 0, `the bolt's target: ${JSON.stringify(await foe(e1))}`);

      // Bulwark: the guard turns a blow from the front aside; the bash stuns, and a stunned foe neither moves nor acts.
      await ready('bulwark');
      const b1 = await spawn('skeleton', 40);
      await cast();
      await tick(1);
      const hp = await game<number>(`(g.combat.inv = 0, g.combat.hurtPlayer(1, g.player.x + 40), g.combat.inv = 99, g.combat.hp)`);
      expect(hp === (await game<number>(`g.maxHp`)), `a blow from the front got through the guard (hp ${hp})`);
      await tick(20);
      const bashed = await foe(b1);
      expect(bashed.hp === 2 && bashed.stunT > 0.8, `the bashed skeleton: ${JSON.stringify(bashed)}`);
      await tick(30);
      const still = await foe(b1);
      expect(still.x === bashed.x && still.state === bashed.state && still.t === bashed.t && still.stunT < bashed.stunT - 0.4, `the stunned skeleton moved or acted: ${JSON.stringify(still)}`);

      // The HUD chip, where foes are: the skill's icon, its key, and the cooldown draining.
      await game<void>(`(g.enter('crypt', 'entry', false), g.foes = [], g.pc.skillCd = 0, undefined)`);
      await tick(1);
      const chip = () => cdp.evaluate<{ hidden: boolean; skill: string; label: string; key: string; cd: string }>(`(() => {
        const c = document.querySelector('.g-skill');
        return { hidden: !c.getClientRects().length, skill: c.dataset.skill, label: c.getAttribute('aria-label'), key: c.querySelector('.g-skill-key').textContent, cd: c.querySelector('.g-skill-cd').style.height };
      })()`);
      const c0 = await chip();
      expect(!c0.hidden && c0.skill === 'shield-bash' && c0.label === 'Shield Bash ready (R)' && c0.key === 'R', `the chip at rest: ${JSON.stringify(c0)}`);
      await cast();
      await tick(2);
      const c1 = await chip();
      expect(c1.label === 'Shield Bash recharging' && c1.cd === '100%', `the chip recharging: ${JSON.stringify(c1)}`);
      await game<void>(`void (g.input.usingPad = true)`);
      await tick(1);
      expect((await chip()).key === 'LB', 'the chip does not name LB on a gamepad');
      await game<void>(`void (g.input.usingPad = false)`);

      // The abilities show in every kind of place (T-141), at the foot of the screen and clear of the hint.
      for (const [area, spawn] of [['kingdom', 'start'], ['hall', 'entry'], ['wilds', 'west'], ['hartgate', 'entry'], ['crypt', 'entry']]) {
        await game<void>(`(g.enter('${area}', '${spawn}', false), undefined)`);
        await tick(2);
        const bad = await cdp.evaluate<string>(`(() => {
          const rect = (el) => el.getBoundingClientRect();
          const slots = [...document.querySelectorAll('.g-dock .g-skill')].map(rect);
          if (slots.length !== 2 || slots.some((r) => r.width < 40)) return 'a slot is missing';
          if (slots.some((r) => r.bottom > innerHeight || r.top < innerHeight - 90)) return 'not at the foot of the screen';
          if (document.querySelector('.g-hotbar')) return 'a hotbar: nothing is built in the story (D-148)';
          const top = Math.min(...slots.map((r) => r.top));
          return rect(document.querySelector('.g-hint')).bottom > top + 1 ? 'the hint is over the abilities' : '';
        })()`);
        expect(!bad, `abilities in ${area}: ${bad}`);
      }
      // The Well leads nowhere, and I opens the equipment with no bag and no crafting in it (T-179).
      await game<void>(`(g.enter('kingdom', 'start', false), g.player.x = g.area.entities.find((e) => e.sprite === 'dig.well').x - g.player.w / 2, undefined)`);
      await tick(2);
      expect(await game<boolean>(`g.near === null && !('well' in g.area.spawns)`), 'the Well still offers a way down');
      await game<void>(`(g.openGear(), undefined)`);
      expect(await cdp.evaluate<boolean>(`Boolean(document.querySelector('[data-gear-screen]')) && document.querySelectorAll('[data-gear^="slot-"]').length === 4
        && !document.querySelector('[data-item], [data-hslot], [data-craft], [data-tab]')`), 'the equipment screen');
      await game<void>(`(g.ui.closePanel(), undefined)`);
      await game<void>(`(g.foes = [], g.pc.skillCd = 0, undefined)`);

      // Slot 2 (T-077): empty, it shows an empty slot with its key and no touch button; with Iron Gyre in it, a second chip (Q, RB on a
      // pad) and the touch button in the top-left cell, and Q casts it.
      const chip2 = () => cdp.evaluate<{ hidden: boolean; skill: string; label: string; key: string; btn: boolean; btnText: string }>(`(() => {
        const c = document.querySelector('.g-skill[data-slot="2"]');
        const empty = c.classList.contains('is-empty');
        const b = document.querySelector('[data-t="skill2"]');
        return { hidden: empty, skill: c.dataset.skill ?? '', label: c.getAttribute('aria-label') ?? '', key: c.querySelector('.g-skill-key').textContent, btn: !b.hidden, btnText: b.textContent };
      })()`);
      const s2a = await chip2();
      expect(s2a.hidden && !s2a.btn && s2a.label === 'Ability slot 2 empty (Q)' && s2a.key === 'Q', `slot 2 empty shows: ${JSON.stringify(s2a)}`);
      await game<void>(`(g.save.character.tree.ranks['iron-gyre'] = 1, g.save.character.tree.slots[1] = 'iron-gyre', g.skills.clear(), g.pc.skill = null, g.pc.cds = {}, undefined)`);
      await tick(2);
      const s2b = await chip2();
      expect(!s2b.hidden && s2b.skill === 'iron-gyre' && s2b.label === 'Iron Gyre ready (Q)' && s2b.key === 'Q' && s2b.btn && s2b.btnText === 'Gyre', `slot 2's chip: ${JSON.stringify(s2b)}`);
      await game<void>(`void (g.input.usingPad = true)`);
      await tick(1);
      expect((await chip2()).key === 'RB', 'the second chip does not name RB on a gamepad');
      await game<void>(`void (g.input.usingPad = false)`);
      await game<void>(`void g.input.pressed.add('skill2')`);
      await tick(2);
      expect((await game<string>(`g.pc.skill?.id ?? ''`)) === 'iron-gyre', 'Q did not cast slot 2');
      await tick(60);
      expect((await chip2()).label === 'Iron Gyre recharging' && (await game<number>(`g.pc.skillCd`)) === 0, 'slot 2 recharges on its own');

      // Narrow phones: the six touch actions (slot 2's shown) and the walk pad fit side by side, in portrait and landscape.
      for (const [w, h] of [[360, 640], [640, 360]]) {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
        const fit = await cdp.evaluate<string>(`new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
          const t = document.querySelector('.g-touch');
          const was = t.hidden;
          t.hidden = false;
          const rect = (el) => el.getBoundingClientRect();
          const btns = [...t.querySelectorAll('.g-tbtn')].map((b) => [b.dataset.t, rect(b)]);
          const walk = rect(t.querySelector('.g-pad:not(.g-pad--actions)'));
          const acts = rect(t.querySelector('.g-pad--actions'));
          const bad = btns.filter(([, r]) => r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5).map(([k]) => k);
          if (walk.right > acts.left) bad.push('the walk pad runs into the actions');
          const a = btns.filter(([k]) => !['left', 'right'].includes(k));
          for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
            const p = a[i][1], q = a[j][1];
            if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) bad.push(a[i][0] + ' overlaps ' + a[j][0]);
          }
          t.hidden = was;
          done(bad.join(', '));
        })))`);
        expect(fit === '', `the touch pads at ${w}x${h}: ${fit}`);
      }
      await cdp.send('Emulation.clearDeviceMetricsOverride');

      await cdp.evaluate<void>(`(() => {
        window.__game?.exit();
        for (const k of Object.keys(localStorage)) if (k.startsWith('yf:adventure:backup:')) localStorage.removeItem(k);
        localStorage.removeItem('yf:adventure');
      })()`);
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title after the skills');
      return 'old save carries the Arc; arc over the head, phantom cut, bolt, guard and stun; cooldown, HUD chips (slot 2: Q / RB), LB, touch labels and phone fit';
    });

    // 14. The opening film (T-082, D-060) plays before a new adventure's first frame and never blocks play. The harness
    //     preset marks it seen on every new document, so it is removed here without navigating. Begin plays it muted
    //     (rule 11), captions showing and no game yet; a pause from outside shows the Paused layer and a play from outside
    //     does not get past it; a failing source turns it into its words (the text mode); Esc skips
    //     into the kneel and marks it seen. The title replays it by keyboard and gives focus back to its item, and with
    //     reduced motion it waits for a Watch or Skip choice, where Skip counts as seen.
    await step(14, 'The opening film: muted with captions, text mode, Esc into the kneel, replay, reduced motion', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const key = async (k: string, code: string, vk: number, text = '') => {
        const base = { key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
        await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) });
        await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      };
      const film = () =>
        cdp.evaluate<{ overlay: boolean; game: boolean; t: number; paused: boolean; muted: boolean; caption: string; text: boolean; active: string }>(`(() => {
          const o = document.querySelector('[data-opening]');
          const v = o?.querySelector('video');
          const c = o?.querySelector('[data-op-caption]');
          const a = document.activeElement;
          return {
            overlay: Boolean(o), game: Boolean(window.__game), t: v ? v.currentTime : -1, paused: v ? v.paused : true, muted: Boolean(v?.muted),
            caption: c && !c.hidden ? c.textContent : '', text: Boolean(o?.classList.contains('is-text')),
            active: a === o ? 'overlay' : a?.dataset?.op ?? (a?.hasAttribute?.('data-title-opening') ? 'title-opening' : a?.tagName ?? ''),
          };
        })()`);
      const stored = () => cdp.evaluate<string | null>(`localStorage.getItem('yf:opening')`);
      const toTitle = async (label: string) => {
        await cdp.evaluate<void>(`(() => { window.__game?.exit(); localStorage.removeItem('yf:adventure'); })()`);
        await cdp.send('Page.navigate', { url: baseUrl });
        await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, `title (${label})`);
      };
      const begin = async (label: string) => {
        await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
        await waitFor(`Boolean(document.querySelector('[data-creator-begin]:not(:disabled)'))`, `creator (${label})`);
        await cdp.evaluate<void>(`document.querySelector('[data-creator-begin]').click()`);
      };
      const inPlay = (label: string) => waitFor(`Boolean(window.__game?.loop?.isRunning) && !document.querySelector('[data-opening]')`, label, 8000);
      // The film's first caption, wherever the film puts it (the stand-in or the real one); a title line never shows
      // over the film.
      const vtt = readFileSync(new URL('../src/film/opening.en.vtt', import.meta.url), 'utf8');
      const first = parseVtt(vtt).find((c) => !c.title);
      if (!first) throw new Error('src/film/opening.en.vtt has no caption cues');

      // New game → Begin: the film, muted, its words showing, and no game below it yet.
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title before the film');
      expect((await stored()) === OPENING_SEEN, `the harness preset left yf:opening ${await stored()}`);
      await cdp.evaluate<void>(`localStorage.removeItem('yf:opening')`);
      await begin('the film');
      await waitFor(`(document.querySelector('[data-opening] video')?.currentTime ?? 0) > 0`, 'the film playing');
      await cdp.evaluate<void>(`void (document.querySelector('[data-opening] video').currentTime = ${first.start + 0.2})`);
      await waitFor(`Boolean(document.querySelector('[data-op-caption]:not([hidden])')?.textContent)`, 'a caption showing');
      const playing = await film();
      expect(playing.overlay && !playing.game, `the film did not hold the game back: ${JSON.stringify(playing)}`);
      expect(!playing.paused && playing.muted, `the film is not playing muted: ${JSON.stringify(playing)}`);
      expect(playing.caption === first.text && playing.active === 'overlay', `the caption and focus: ${JSON.stringify(playing)}`);

      // A pause from outside the player (as media keys and the system's media controls do) shows the Paused layer, and a
      // play from outside does not start the film again behind it; Resume does.
      await cdp.evaluate<void>(`document.querySelector('[data-opening] video').pause()`);
      await waitFor(`!document.querySelector('[data-op-paused]').hidden`, 'the Paused layer after an outside pause');
      await cdp.evaluate<void>(`void document.querySelector('[data-opening] video').play().catch(() => undefined)`);
      await sleep(300);
      const held = await film();
      expect(held.paused && held.active === 'resume', `an outside play started the paused film: ${JSON.stringify(held)}`);
      await cdp.evaluate<void>(`document.querySelector('[data-op="resume"]').click()`);
      await waitFor(`!document.querySelector('[data-opening] video').paused && document.querySelector('[data-op-paused]').hidden`, 'the film resumed');
      await cdp.evaluate<void>(`void (document.querySelector('[data-opening] video').currentTime = ${first.start + 0.2})`);

      // A source that fails: its words carry on over the poster, with no console error.
      await cdp.evaluate<void>(`(() => { const s = document.querySelectorAll('[data-opening] source'); s[s.length - 1].dispatchEvent(new Event('error')); })()`);
      const text = await film();
      expect(text.text && text.paused && text.caption.length > 0, `no text mode after a source error: ${JSON.stringify(text)}`);

      // Esc skips into play: the kneel, and the film counts as seen.
      await key('Escape', 'Escape', 27);
      await inPlay('the game after the skip');
      const kneel = await cdp.evaluate<{ opening: boolean; awakening: number }>(`({ opening: window.__game.opts.opening === true, awakening: window.__game.awakeningT })`);
      expect(kneel.opening && kneel.awakening > 0, `no kneel after the film: ${JSON.stringify(kneel)}`);
      const seen = JSON.parse((await stored()) ?? 'null') as { version?: number; seen?: boolean } | null;
      expect(seen?.version === 1 && seen.seen === true, `yf:opening after the skip: ${JSON.stringify(seen)}`);

      // The title replays it by keyboard, then gives focus back to its item.
      await toTitle('the replay');
      await cdp.evaluate<void>(`document.querySelector('[data-title-opening]').focus()`);
      await key('Enter', 'Enter', 13, '\r');
      await waitFor(`(document.querySelector('[data-opening] video')?.currentTime ?? 0) > 0`, 'the replay playing');
      await key('Escape', 'Escape', 27);
      await waitFor(`!document.querySelector('[data-opening]') && !document.querySelector('[data-title]').hidden`, 'the title after the replay');
      const back = await film();
      expect(back.active === 'title-opening' && !back.game, `after the replay: ${JSON.stringify(back)}`);

      // Reduced motion: nothing plays until a choice; Watch has focus, and Skip counts as seen.
      await toTitle('reduced motion');
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await cdp.evaluate<void>(`localStorage.removeItem('yf:opening')`);
      await begin('reduced motion');
      await waitFor(`Boolean(document.querySelector('[data-opening]')) && !document.querySelector('[data-op-prompt]').hidden`, 'the Watch choice');
      const choice = await film();
      expect(choice.active === 'watch' && choice.t === -1 && !choice.game, `the Watch choice: ${JSON.stringify(choice)}`);
      await cdp.evaluate<void>(`document.querySelector('[data-op-prompt] [data-op="skip"]').click()`);
      await inPlay('the game after Skip');
      expect(JSON.parse((await stored()) ?? 'null')?.seen === true, 'Skip on the Watch choice did not count as seen');
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });
      await toTitle('after the film');
      return `muted, "${first.text.slice(0, 20)}…" at ${first.start} s, outside pause held, text mode, Esc into the kneel, keyboard replay, Watch or Skip`;
    });

    // 15. Display settings (T-083, D-061): Fullscreen and Resolution in Settings; a fixed resolution lays the whole game
    // out at that size and scales it to fit, and the mouse still finds the right spot on the canvas.
    await step(15, 'Display settings: Fullscreen and Resolution, the frame fits, the mouse maps exactly', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const centre = (selector: string) =>
        cdp.evaluate<{ x: number; y: number }>(`(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
      const mouseClick = async (selector: string) => {
        const p = await centre(selector);
        for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
      };
      await cdp.evaluate<void>(`(window.__game?.exit(), localStorage.removeItem('yf:settings'))`);
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-title-settings]'))`, 'title for display settings');
      await mouseClick('[data-title-settings]');
      await mouseClick('[data-title-panel] [data-tab="display"]');
      const fields = await cdp.evaluate<string>(`[...document.querySelectorAll('[data-title-panel] .g-field-label')].map((e) => e.textContent).join()`);
      expect(fields.endsWith('Screen shake,Reduced motion,Fullscreen,Camera zoom,Resolution'), `Display shows ${fields}`);
      const win = await cdp.evaluate<{ w: number; h: number }>(`({ w: innerWidth, h: innerHeight })`);
      await mouseClick('[data-setting="resolution"] [data-value="1280x720"]');
      const frame = () =>
        cdp.evaluate<{ res: string | null; lw: number; lh: number; x: number; y: number; w: number; h: number }>(`(() => {
          const f = document.querySelector('[data-game-frame]'), b = f.getBoundingClientRect();
          return { res: document.documentElement.dataset.resolution ?? null, lw: f.offsetWidth, lh: f.offsetHeight, x: b.left, y: b.top, w: b.width, h: b.height };
        })()`);
      const k = Math.min(win.w / 1280, win.h / 720);
      let f = await frame();
      const fits = (a: number, b: number) => Math.abs(a - b) <= 1;
      expect(
        f.res === '1280x720' && f.lw === 1280 && f.lh === 720 && fits(f.w, 1280 * k) && fits(f.h, 720 * k) && fits(f.x, (win.w - f.w) / 2) && fits(f.y, (win.h - f.h) / 2),
        `1280 × 720 in ${win.w} × ${win.h}: ${JSON.stringify(f)}`,
      );
      expect(JSON.parse((await cdp.evaluate<string>(`localStorage.getItem('yf:settings')`)) ?? '{}').resolution === '1280x720', 'the resolution was not stored');
      await cdp.evaluate<void>(`document.querySelector('[data-title-panel] [data-pause="back"]').click()`);
      await beginFromTitle(cdp, waitFor);
      await waitFor(`Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden)`, 'the game under 1280 × 720');
      const r = await cdp.evaluate<{ s: number; w: number; h: number }>(`({ s: __game.r.scale, w: __game.r.w, h: __game.r.h })`);
      expect(r.s === 3 && r.w === 426 && r.h === 240, `the renderer did not work from 1280 × 720: ${JSON.stringify(r)}`);
      // A point on the canvas, found from the frame's own numbers (not the canvas's client rect), reads back exactly.
      const at = await cdp.evaluate<{ x: number; y: number; vx: number; vy: number }>(`(() => {
        const fr = document.querySelector('[data-game-frame]'), c = __game.r.canvas, b = fr.getBoundingClientRect(), k = b.width / fr.offsetWidth;
        let ox = 0, oy = 0; for (let e = c; e && e !== fr; e = e.offsetParent) { ox += e.offsetLeft; oy += e.offsetTop; }
        const vx = 123.4, vy = 87.6, sx = parseFloat(c.style.width) / __game.r.w, sy = parseFloat(c.style.height) / __game.r.h;
        return { vx, vy, x: b.left + k * (ox + vx * sx), y: b.top + k * (oy + vy * sy) };
      })()`);
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
      await waitFor(`Boolean(window.__game.pointer)`, 'the pointer over the canvas');
      const got = await cdp.evaluate<{ x: number; y: number }>(`window.__game.pointer`);
      expect(Math.abs(got.x - at.vx) < 0.2 && Math.abs(got.y - at.vy) < 0.2, `the mouse at view (${at.vx}, ${at.vy}) read as (${got.x}, ${got.y})`);
      // Camera zoom (T-147), from the pause menu: more of the town, sky and soil past its edges, and the mouse still exact.
      await cdp.evaluate<void>(`window.__game.openPause()`);
      await waitFor(`Boolean(document.querySelector('[data-pause="settings"]'))`, 'the pause menu');
      await mouseClick('[data-pause="settings"]');
      await waitFor(`Boolean(document.querySelector('[data-tab="display"]'))`, 'the settings');
      await mouseClick('[data-tab="display"]');
      await mouseClick('[data-setting="zoom"] [data-value="far"]');
      const z = await cdp.evaluate<{ s: number; w: number; h: number; skirt: number }>(`({ s: __game.r.scale, w: __game.r.w, h: __game.r.h, skirt: document.querySelector('.g-skirt')?.height ?? 0 })`);
      expect(z.s === 2 && z.w === 640 && z.h === 240 && z.skirt === 360, `zoomed out: ${JSON.stringify(z)}`);
      await cdp.evaluate<void>(`window.__game.ui.closePanel()`);
      const far = await cdp.evaluate<{ x: number; y: number; vx: number; vy: number }>(`(() => {
        const fr = document.querySelector('[data-game-frame]'), c = __game.r.canvas, b = fr.getBoundingClientRect(), k = b.width / fr.offsetWidth;
        let ox = 0, oy = parseFloat(c.style.transform.slice(11)) || 0; for (let e = c; e && e !== fr; e = e.offsetParent) { ox += e.offsetLeft; oy += e.offsetTop; }
        const vx = 223.4, vy = 87.6; return { vx, vy, x: b.left + k * (ox + vx * 2), y: b.top + k * (oy + vy * 2) };
      })()`);
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: far.x, y: far.y });
      await waitFor(`Math.abs((window.__game.pointer?.x ?? 0) - ${far.vx}) < 0.3 && Math.abs((window.__game.pointer?.y ?? 0) - ${far.vy}) < 0.3`, 'the mouse reading exactly while zoomed out');
      // Back to Auto: the frame is the window again.
      await cdp.evaluate<void>(`(window.__game.exit(), localStorage.removeItem('yf:settings'))`);
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title on Auto');
      f = await frame();
      expect(f.res === null && f.w === win.w && f.h === win.h, `Auto: ${JSON.stringify(f)}`);
      return `frame ${f.w} × ${f.h} on Auto, 1280 × 720 scaled by ${k.toFixed(3)}, renderer 3× 426 × 240, zoomed out 2× 640 × 240, mouse exact`;
    });

    // 16. The Colosseum’s death screen (T-152): a fall in a bout shows YOU DIED with the champion’s own line instead of
    //     a title card; a key pressed at once does not skip it unread; after a moment Space lets you up, and you stand
    //     whole at the gate with the sand cleared and the screen gone.
    await step(16, 'A fall in the Colosseum: YOU DIED with the champion’s own line, then up at the gate', async () => {
      const expect = (ok: boolean, what: string) => {
        if (!ok) throw new Error(what);
      };
      const space = async () => {
        for (const type of ['keyDown', 'keyUp'] as const)
          await cdp.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32, ...(type === 'keyDown' ? { text: ' ' } : {}) });
      };
      await beginFromTitle(cdp, waitFor);
      await waitFor(`Boolean(window.__game?.area) && window.__game.fade.dir === 0`, 'the game');
      await cdp.evaluate<void>(`window.__game.enter('colosseum', 'entry')`);
      await waitFor(`window.__game.area.id === 'colosseum' && window.__game.fade.dir === 0 && !window.__game.transitioning`, 'the Colosseum', 30_000);
      await cdp.evaluate<void>(`window.__game.colosseum.start(9)`);
      await waitFor(`window.__game.colosseum.phase === 'fight'`, 'the Briar Maw on the sand');
      await cdp.evaluate<void>(`(() => { const g = window.__game; g.combat.inv = 0; g.combat.hp = 1; g.combat.hurtPlayer(3, g.player.x + 20); })()`);
      await waitFor(`!document.querySelector('.g-fallen').hidden && Boolean(window.__game.fallen) && window.__game.fallen.over !== null`, 'the death screen');
      const shown = await cdp.evaluate<{ head: string; line: string; where: string; title: boolean; hint: string }>(`(() => {
        const f = document.querySelector('.g-fallen'), t = (p) => f.querySelector('.g-fallen-' + p).textContent;
        return { head: t('head'), line: t('line'), where: t('where'), title: document.querySelector('.g-title').classList.contains('is-on'), hint: document.querySelector('.g-hint').textContent };
      })()`);
      expect(shown.head === 'You died' && shown.line === BOUTS[9]!.death && shown.where === 'The Bone Ring · Bout 10 of 25', `the screen said ${JSON.stringify(shown)}`);
      expect(!shown.title, 'a title card showed under the death screen');
      await space();
      await sleep(200);
      expect(await cdp.evaluate<boolean>(`Boolean(window.__game.combat.dying) && !document.querySelector('.g-fallen').hidden && window.__game.fade.dir === 0`), 'a key pressed at once skipped the screen unread');
      await waitFor(`document.querySelector('.g-hint').textContent === 'Space / E — Rise'`, 'the hint offers to rise', (COLOSSEUM.fallen.early + 2) * 1000);
      const t0 = Date.now();
      await space();
      await waitFor(`!window.__game.combat.dying && window.__game.fade.dir === 0 && document.querySelector('.g-fallen').hidden`, 'up at the gate');
      const up = await cdp.evaluate<{ area: string; whole: boolean; foes: number; running: boolean; fallen: unknown }>(`(() => { const g = window.__game; return { area: g.area.id, whole: g.combat.hp === g.maxHp, foes: g.foes.length, running: g.colosseum.running, fallen: g.fallen }; })()`);
      expect(up.area === 'colosseum' && up.whole && up.foes === 0 && !up.running && up.fallen === null, `after rising: ${JSON.stringify(up)}`);
      await cdp.evaluate<void>(`window.__game.exit()`);
      return `"${shown.line}", a key at once ignored, up by Space in ${Date.now() - t0} ms`;
    });

    const elapsed = Date.now() - startedAt;
    if (elapsed > TOTAL_BUDGET_MS) {
      throw new Error(`Smoke test exceeded ${TOTAL_BUDGET_MS} ms budget (${elapsed} ms).`);
    }
    console.log(`smoke: 16/16 passed in ${(elapsed / 1000).toFixed(2)} s`);
  });
}

run().catch((err) => {
  console.error(`smoke: FAILED — ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
