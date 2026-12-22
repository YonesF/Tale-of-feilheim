/** Short, reusable crowd recordings synthesised locally. No audio context or DOM at import. */
export const GALLERY_RATE = 22050;
export type Voice = 'roar' | 'feet' | 'teeth' | 'clunk' | 'boo' | 'yell';

/** Resonant bands for a hollow open vowel, stone impact or a jaw snapping shut. */
function resonator(hz: number, width: number) {
  const radius = Math.exp(-Math.PI * width / GALLERY_RATE);
  const a = 2 * radius * Math.cos(2 * Math.PI * hz / GALLERY_RATE);
  const b = radius * radius;
  let last = 0, prev = 0;
  return (input: number) => {
    const sample = input + a * last - b * prev;
    prev = last;
    last = sample;
    return sample;
  };
}

export function gallerySample(voice: Voice, random = Math.random): Float32Array {
  const rate = GALLERY_RATE;
  const seconds = voice === 'boo' ? 1.58 : voice === 'yell' ? .78 : voice === 'roar' ? 1.21 : .48;
  const data = new Float32Array(Math.floor(rate * seconds));
  if (voice === 'boo' || voice === 'yell') {
    // Rounded, falling "oo" from the benches. A few higher, ragged open vowels answer.
    const boo = voice === 'boo';
    for (let v = 0; v < (boo ? 16 : 4); v++) {
      const start = Math.floor(random() * rate * (boo ? .28 : .13));
      const length = Math.floor(rate * (boo ? .81 + random() * .4 : .36 + random() * .24));
      const pitch = boo ? 109 + random() * 86 : 230 + random() * 160;
      const low = resonator(boo ? 330 + random() * 95 : 680 + random() * 190, boo ? 96 : 170);
      const high = resonator(boo ? 810 + random() * 210 : 1440 + random() * 410, 190);
      let phase = random();
      for (let i = 0; i < length; i++) {
        const u = i / length;
        const sweep = boo ? 1.1 - .28 * u : .91 + .42 * Math.sin(4 * u);
        const step = pitch * (sweep + .025 * Math.sin(31 * u + v)) / rate;
        phase += step;
        const pulse = phase >= 1 ? 1 : 0;
        phase -= pulse;
        const breath = pulse - step + (random() - .5) * (boo ? .055 : .28);
        const env = Math.min(1, u * (boo ? 7 : 13), (1 - u) * 2.6);
        data[start + i] += (low(breath) + high(breath) * 1.25) * env;
      }
    }
  } else if (voice === 'roar') {
    // Loose unison. Each throat has a different pitch, entrance, rise and two vowel resonances.
    for (let v = 0; v < 23; v++) {
      const freq = 122 + random() * 175;
      const low = resonator(610 + random()*280, 190);
      const high = resonator(1120 + random()*670, 240);
      const start = Math.floor(random() * .32 * rate);
      const length = Math.floor((.52 + random() * .36) * rate);
      const swoop = .1+random()*.55;
      let phase = random();
      for (let i=0; i<length; i++) {
        const u = i / length;
        phase += freq * (.94 + u * (swoop - .47*u)) / rate;
        const pulse = phase >= 1 ? 1 : 0;
        phase -= pulse;
        const breath = pulse - freq/rate + (random()-.5)*.54;
        data[start+i] += (low(breath) + 1.45*high(breath)) * Math.min(1, u*6, (1-u)*3);
      }
    }
  } else {
    const feet = voice === 'feet';
    const teeth = voice === 'teeth';
    const count = feet ? 12 : teeth ? 5 : 3;
    for (let n=0; n<count; n++) {
      const start = Math.floor(rate * (feet ? random()**2*.105 : teeth ? n*.068 : [0,.155,.237][n]));
      const pitch = feet ? 84+random()*89 : teeth ? 980+random()*580 : 410+n*165;
      const body = resonator(pitch, feet ? 32 : 60);
      const edge = resonator(pitch*2.45, feet ? 150 : 115);
      let envelope = feet ? 1 : 1 - n*.14;
      const decay = Math.exp(-(feet ? 24 : 64)/rate);
      for(let i=start;i<data.length;i++) {
        const grit = (random()-.5) * envelope;
        data[i] += (body(grit) + edge(grit)*(feet ? 1.8 : .84))*envelope;
        envelope *= decay;
      }
    }
  }
  // Short stone reflections. Normalise each one-shot so variations leave predictable headroom.
  let peak = .001;
  for (let i=0; i<data.length; i++) {
    if (i>1387) data[i] += data[i-1387]*.21;
    if (i>2393) data[i] += data[i-2393]*.12;
    data[i] *= Math.min(1, i/48, (data.length-1-i)/900);
    peak = Math.max(peak,Math.abs(data[i]));
  }
  for (let i=0;i<data.length;i++) data[i] /= peak;
  return data;
}
