import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Preserve the location of the original Windows edition on the developer's PC.
// A standalone checkout has its own release directory.
const sibling = resolve('../Tale of Feiliheim Desktop');
export const desktopRoot = existsSync(join(sibling, 'desktop', 'package.json')) ? sibling : process.cwd();
export const releases = join(desktopRoot, 'release');
// Build and test a clean distributable even when the local game is open.
export const release = process.argv.includes('--archive') ? join(releases, '.archive') : releases;
export const gameName = 'Tale of Feiliheim';
export const application = join(release, gameName, 'resources', 'app');
export const executable = join(release, gameName, gameName + '.exe');
export const hasDesktop = () => process.platform === 'win32' && existsSync(executable) && existsSync(join(application, 'package.json'));
