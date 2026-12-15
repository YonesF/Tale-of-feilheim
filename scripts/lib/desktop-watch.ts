import { spawn } from 'node:child_process';
import { relative } from 'node:path';
import type { Plugin } from 'vite';
import { hasDesktop } from './desktop-paths.ts';

export function refreshDesktop(): Plugin {
  return {
    name: 'refresh-local-desktop',
    apply: 'serve',
    configureServer(server) {
      // Browser tests and previews also start Vite. Only an editing session publishes changes.
      if (!hasDesktop() || (process.env.npm_lifecycle_event && process.env.npm_lifecycle_event !== 'dev')) return;
      let timer: NodeJS.Timeout | undefined;
      let running = false, pending = false, paint = false, closed = false;
      const refresh = () => {
        if (closed || running || !pending) return;
        pending = false;
        running = true;
        const args = ['scripts/desktop.ts', '--refresh'];
        if (paint) args.push('--paint');
        paint = false;
        const child = spawn(process.execPath, args, {
          windowsHide: true, stdio: 'inherit',
          env: { ...process.env, NODE_ENV: 'production' },
        });
        child.on('error', err => server.config.logger.error(err.message));
        child.once('close', code => {
          running = false;
          if (code !== 0) server.config.logger.error('Desktop refresh failed. Check the build output above.');
          if (pending) schedule();
        });
      };
      function schedule() {
        pending = true;
        clearTimeout(timer);
        timer = setTimeout(refresh, 1200);
      }
      server.watcher.on('all', (_, path) => {
        const file = relative(server.config.root, path).replaceAll('\\', '/');
        // Art generation writes both of these. Watching the outputs would loop.
        if (/^(src\/generated|public\/art)\//.test(file)) return;
        if (/^scripts\/(art\/|lib\/pixmap|build-art)/.test(file)) paint = true;
        else if (!/^(src\/|public\/licenses\/|public\/favicon.svg$|desktop\/|index.html$|vite.desktop.config.ts$)/.test(file)) return;
        schedule();
      });
      server.httpServer?.once('close', () => { closed = true; clearTimeout(timer); });
      schedule();
    },
  };
}
