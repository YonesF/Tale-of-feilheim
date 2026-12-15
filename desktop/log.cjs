'use strict';
/**
 * logs/game.log (T-130, D-110): a few lines a run, for when a player reports a problem. It stays small, it never holds
 * the name of the player's folder, and nothing sends it anywhere.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/** Past this size (bytes) the log becomes game.old.log at the next start. */
const FULL = 256 * 1024;
/** The most lines in one run and characters in one line: an error on every frame must not fill the disk. */
const MAX_LINES = 400;
const MAX_CHARS = 1500;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Puts `~` for the player's own folder, however the path is written. */
function tidy(text, home = os.homedir()) {
  const anySlash = home.split(/[\\/]+/).map(escape).join('(?:[\\\\/]|%5C|%2F)+');
  return text.replace(new RegExp(anySlash, 'gi'), '~');
}

/** Returns a function that adds one line to the log. It never throws: the game does not need its log. */
function createLog(folder) {
  const file = path.join(folder, 'game.log');
  try {
    fs.mkdirSync(folder, { recursive: true });
    if (fs.statSync(file, { throwIfNoEntry: false })?.size > FULL) fs.renameSync(file, path.join(folder, 'game.old.log'));
  } catch {
    /* no log, then */
  }
  let lines = 0;
  return (text) => {
    if (++lines > MAX_LINES) return;
    const line = lines === MAX_LINES ? 'more lines were left out' : tidy(String(text)).slice(0, MAX_CHARS).replace(/\s*\n\s*/g, ' | ');
    try {
      fs.appendFileSync(file, `${new Date().toISOString()} ${line}\n`);
    } catch {
      /* no log, then */
    }
  };
}

module.exports = { createLog, tidy };
