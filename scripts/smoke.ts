/**
 * Browser smoke test (T-002): boots the real game in a headless Chromium/Edge
 * browser against an ephemeral Vite dev server and drives it over the Chrome
 * DevTools Protocol using Node 24's built-in WebSocket and fetch.
 *
 * Run with `npm run smoke`. Set CHROME_PATH to override browser auto-detection.
 * Zero extra dependencies; fails on any console error, uncaught exception, or
 * failed resource load.
 */
import { withBrowserSession } from './lib/cdp.ts';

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

  await withBrowserSession('feiliheim-smoke-', async ({ cdp, baseUrl, browserPath, assertNoErrors, waitFor }) => {
    const step = async (index: number, label: string, fn: () => Promise<string | void>): Promise<void> => {
      const t0 = Date.now();
      const detail = await fn();
      assertNoErrors(label);
      const suffix = detail ? ` (${detail})` : '';
      console.log(`  [${index}/5] ok  ${label}${suffix} — ${Date.now() - t0} ms`);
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

    // 2. Begin works and the loading spinner disappears.
    await step(2, 'Begin starts the game and clears the loading spinner', async () => {
      await cdp.evaluate<void>(`document.querySelector('[data-start]').click()`);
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
      const dims = await cdp.evaluate<string>(
        `(() => {
          const c = document.querySelector('.g-viewport canvas');
          return c.width + 'x' + c.height;
        })()`,
      );
      return `canvas ${dims}`;
    });

    // 3. Player moves under injected input through window.__game.
    await step(3, 'Player moves under injected input', async () => {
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

    // 5. Esc returns to the title, and Begin works a second time.
    await step(5, 'Esc returns to title and Begin works again', async () => {
      await cdp.evaluate<void>(`window.__smokeFirstGame = window.__game`);
      await cdp.pressKey('Escape', 'Escape', 27);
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

    const elapsed = Date.now() - startedAt;
    if (elapsed > TOTAL_BUDGET_MS) {
      throw new Error(`Smoke test exceeded ${TOTAL_BUDGET_MS} ms budget (${elapsed} ms).`);
    }
    console.log(`smoke: 5/5 passed in ${(elapsed / 1000).toFixed(2)} s`);
  });
}

run().catch((err) => {
  console.error(`smoke: FAILED — ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
