/** Item icon templates: wear (T-065). Filled in by its own pass; see core.ts for the mask format. */
import type { Template } from './core.ts';

/** Replaces rows of a mask (row index → new row), so a higher grade is visibly the same object plus a detail. */
const edit = (base: readonly string[], rows: Record<number, string>): string[] => base.map((r, y) => rows[y] ?? r);

const HELM = [
  '................',
  '......2334......',
  '....12233344....',
  '...1222333344...',
  '..112223333344..',
  '..112223333334..',
  '..000000000000..',
  '..123333333344..',
  '..12aaa23aaa34..',
  '..12aaa23aaa34..',
  '..122a.12.a334..',
  '..122......334..',
  '..122......334..',
  '...12......34...',
  '................',
  '................',
];
const HELM_FINE = edit(HELM, { 7: '..124242424244..' });
const HELM_ORNATE = edit(HELM_FINE, {
  1: '......2344......', 2: '....12234344....', 3: '...1222343344...', 4: '..112223433344..', 5: '..112223433334..',
  7: '..12424CE24244..',
});

const CUIRASS = [
  '................',
  '...1223..2334...',
  '.11222200333344.',
  '.11222223333344.',
  '.11012223333034.',
  '...1222433334...',
  '...1222433334...',
  '...1222433334...',
  '....12243334....',
  '....bbccccdd....',
  '...1222433334...',
  '...1000000004...',
  '..112222333344..',
  '..112222333344..',
  '................',
  '................',
];
const CUIRASS_FINE = edit(CUIRASS, { 3: '.14222223333444.', 9: '....bbc34cdd....' });
const CUIRASS_ORNATE = edit(CUIRASS_FINE, { 6: '...1222CE3334...' });

// A pair of greaves, the back leg higher: knee cop, shin, strapped at knee and ankle, a sabaton foot.
const GREAVES = [
  '................',
  '...........2344.',
  '..........12334.',
  '...2344....bccd.',
  '..12334....1234.',
  '...bccd....1234.',
  '...1234....1234.',
  '...1234....1234.',
  '...1234....bccd.',
  '...1234....1234.',
  '...bccd...12234.',
  '...1234..122334.',
  '..12234..111122.',
  '.122334.........',
  '.111122.........',
  '................',
];
const GREAVES_FINE = edit(GREAVES, { 3: '...2344....bc4d.', 5: '...bc4d....1234.', 8: '...1234....bc4d.', 10: '...bc4d...12234.' });
const GREAVES_ORNATE = edit(GREAVES_FINE, { 2: '..........12CE4.', 4: '..12CE4....1234.' });

const SHIELD = [
  '................',
  '.....223344.....',
  '...23bccccb34...',
  '..2ccbccccbdd4..',
  '..2ccbccccbdd3..',
  '.1cccbccccbddd3.',
  '.1cccbc23cbddd3.',
  '.1cccb1234bddd3.',
  '.1cccb1223bddd3.',
  '.1cccbc11cbddd2.',
  '.1cccbccccbddd2.',
  '..1ccbccccbdd2..',
  '..1ccbccccbdd2..',
  '...11bccccb12...',
  '.....111112.....',
  '................',
];
const SHIELD_FINE = edit(SHIELD, { 4: '..2c3bccccb4d3..', 11: '..1c2bccccb3d2..' });
const SHIELD_ORNATE = edit(SHIELD_FINE, {
  6: '.1cccb1234bddd3.', 7: '.12223CE34333 3.'.replace(' ', '4'), 8: '.11122DC2333323.', 9: '.1cccb1123bddd2.',
});

const TORCH = [
  '................',
  '........B.......',
  '.......BC.......',
  '......BCDC......',
  '.....BCDEDB.....',
  '.....BCEEDC.....',
  '.....ABCDCB.....',
  '.....122334.....',
  '......1234......',
  '.......23.......',
  '.......23.......',
  '.......23.......',
  '.......23.......',
  '.......23.......',
  '.......12.......',
  '................',
];
const TORCH_FINE = edit(TORCH, { 11: '......1234......' });
const TORCH_ORNATE = edit(TORCH_FINE, {
  5: '.....BCE*DC.....', 9: '..23...23.......', 10: '..23221234......', 11: '..12..1234......', 12: '..12...23.......',
});

const LANTERN = [
  '................',
  '.......34.......',
  '......2..4......',
  '.......23.......',
  '.....122334.....',
  '...1122233344...',
  '....1bcccdd4....',
  '....1bccDcd4....',
  '....1bcDEcd4....',
  '....1bcCDcd4....',
  '....1bc12cd4....',
  '....1bbccdd4....',
  '...1122233344...',
  '....12223334....',
  '................',
  '................',
];
const LANTERN_FINE = edit(LANTERN, {
  6: '....1b2cc3d4....', 7: '....1b2cD3d4....', 8: '....1b2DE3d4....', 9: '....1b2CD3d4....', 10: '....1b2123d4....', 11: '....1b2cc3d4....',
});
const LANTERN_ORNATE = edit(LANTERN_FINE, { 4: '.....124434.....', 7: '....1b2cD3*4....' });

const CANDLE = [
  '................',
  '........C.......',
  '.......CD.......',
  '.......DE.......',
  '.......AB.......',
  '.......de.......',
  '.......de.......',
  '.......de.......',
  '.......de.......',
  '......1234......',
  '...1122233344...',
  '....12223334....',
  '.......23.......',
  '......1234......',
  '....11222334....',
  '................',
];
const CANDLE_FINE = edit(CANDLE, { 12: '......1234......', 13: '.......23.......' });
const CANDLE_ORNATE = edit(CANDLE_FINE, { 9: '......1234..34..', 10: '...1122233344.4.', 11: '....12223334.23.' });

// Hung from a ring by two chains; three candles stand on the arm, the hub below.
const CHANDELIER = [
  '................',
  '.......34.......',
  '......2..4......',
  '.......23.......',
  '......1..3......',
  '..D..1..D.3...D.',
  '.DE..1.DE.3..DE.',
  '.de.1..de..3.de.',
  '.de.1..de..3.de.',
  '.12222233333344.',
  '...12.1234.34...',
  '.....122334.....',
  '......1234......',
  '.......23.......',
  '................',
  '................',
];
const CHANDELIER_FINE = edit(CHANDELIER, { 9: '.12322233333434.', 14: '.......12.......' });
const CHANDELIER_ORNATE = edit(CHANDELIER_FINE, { 6: '.DE..1.D*.3..DE.', 10: '.3.12.1234.34.3.', 11: '.2...122334...2.' });

export const TEMPLATES: Record<string, Template> = {
  helm: { s: 'leather', a: 'topaz', masks: [HELM, HELM_FINE, HELM_ORNATE] },
  cuirass: { s: 'leather', a: 'topaz', masks: [CUIRASS, CUIRASS_FINE, CUIRASS_ORNATE] },
  greaves: { s: 'leather', a: 'topaz', masks: [GREAVES, GREAVES_FINE, GREAVES_ORNATE] },
  shield: { s: 'timber', a: 'topaz', masks: [SHIELD, SHIELD_FINE, SHIELD_ORNATE] },
  torch: { a: 'fire', masks: [TORCH, TORCH_FINE, TORCH_ORNATE] },
  lantern: { s: 'glass', a: 'fire', masks: [LANTERN, LANTERN_FINE, LANTERN_ORNATE] },
  candle: { s: 'white', a: 'fire', masks: [CANDLE, CANDLE_FINE, CANDLE_ORNATE] },
  chandelier: { s: 'white', a: 'fire', masks: [CHANDELIER, CHANDELIER_FINE, CHANDELIER_ORNATE] },
};
