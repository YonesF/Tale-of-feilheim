// Derived from Lemo-Opuscar styles/cel-anime-80s/demo/post.js (MIT; its copyright notice and licence are in LICENSE-lemo-opuscar.txt).
// The bloom chain (PRE / DOWN / BLUR) is the demo's; the videotape + CRT stage is replaced by the Dark Fantasy Cel
// Anime finish (style/STYLE.md §2): backlit bloom from the emissive canvas + halation tinted per age + grade +
// soft vignette + faint deterministic grain; then the captions (after the grade), a fade to a colour, a white flash.
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0,1); }`;
const PRE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D scene, glow; uniform vec2 px; uniform float thr, sk;
vec3 tap(vec2 q){ vec3 s = texture(scene,q).rgb; float l = dot(s, vec3(.3,.55,.15)); return texture(glow,q).rgb + s * smoothstep(thr, thr+.25, l) * sk; }
void main(){ vec3 c = tap(uv) * .4 + (tap(uv+px*vec2(1,1)) + tap(uv+px*vec2(-1,1)) + tap(uv+px*vec2(1,-1)) + tap(uv+px*vec2(-1,-1))) * .15; o = vec4(c,1); }`;
const DOWN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 px;
void main(){ vec3 c = texture(src,uv).rgb*.25 + (texture(src,uv+px*vec2(1,1)).rgb + texture(src,uv+px*vec2(-1,1)).rgb + texture(src,uv+px*vec2(1,-1)).rgb + texture(src,uv+px*vec2(-1,-1)).rgb)*.1875; o = vec4(c,1); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 dir;
void main(){ float w[5] = float[](.2270270270, .1945945946, .1216216216, .0540540541, .0162162162);
  vec3 c = texture(src,uv).rgb*w[0]; for(int i=1;i<5;i++){ c += (texture(src,uv+dir*float(i)*1.5).rgb + texture(src,uv-dir*float(i)*1.5).rgb)*w[i]; } o = vec4(c,1); }`;
const COMP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D scene, b1, b2, b3, b4, subs; uniform vec2 res; uniform float frame, bloom, halo, sat, lift, contrast, expo;
uniform float vig, grainA, hasSubs, fade, flash, desat;
uniform vec3 tint, shadowTint, haloTint, fadeCol;
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 c = texture(scene, uv).rgb * expo;
  vec3 B = texture(b1,uv).rgb*.55 + texture(b2,uv).rgb*.6 + texture(b3,uv).rgb*.5 + texture(b4,uv).rgb*.4;
  vec3 Hh = (texture(b3,uv).rgb + texture(b4,uv).rgb*1.3) * haloTint;
  c += B * bloom + Hh * halo;
  c = clamp(c, 0.0, 1.0);                                   // clamp before the S-curve: no black holes in highlights
  float l = dot(c, vec3(.299,.587,.114));
  c = clamp(mix(vec3(l), c, sat * (1.0 - desat)), 0.0, 1.0);
  c = mix(c, c*c*(3.0-2.0*c), contrast);
  c = c * tint;
  c = c*(1.0-lift) + lift*shadowTint;
  vec2 u2 = (uv - .5) * vec2(1.0, .82) * 2.0;               // soft vignette, a little wider than tall
  c *= 1.0 - vig * smoothstep(.35, 1.55, dot(u2, u2));
  vec2 P = floor(uv*res);
  c += (h2(P + mod(frame, 97.0)*17.0) - .5) * grainA * (1.0 - .6*l); // faint grain, stronger in the shadows
  if (hasSubs > 0.5) { vec4 sb = texture(subs, uv); c = mix(c, sb.rgb, sb.a); }
  c = mix(c, fadeCol, fade);
  c = mix(c, vec3(1.0, .98, .94), flash);
  o = vec4(clamp(c,0.,1.),1);
}`;

export function makePost(cv) {
  const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  const W = cv.width, H = cv.height;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const prog = fs => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  const P = { pre: prog(PRE), down: prog(DOWN), blur: prog(BLUR), comp: prog(COMP) };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const fbo = (w, h) => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const tScene = tex(W, H), tGlow = tex(W, H), tSubs = tex(W, H);
  const L = [2, 4, 8, 16].map(d => ({ a: fbo(Math.ceil(W / d), Math.ceil(H / d)), b: fbo(Math.ceil(W / d), Math.ceil(H / d)) }));
  const U = (p, n) => gl.getUniformLocation(p, n);
  const draw = (target) => { if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); } else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); } gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const bindT = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const upload = (t, c) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); };

  // The default finish; shots override per age (e.g. haloTint crimson-violet after the fall).
  const params = { bloom: .8, halo: .2, thr: .92, sk: .1, sat: 1.04, lift: .035, contrast: .12, expo: 1.03,
    vig: .32, grainA: .022, fade: 0, flash: 0, desat: 0,
    tint: [1.0, .99, .97], shadowTint: [.12, .07, .17], haloTint: [1.0, .55, .22], fadeCol: [5 / 255, 6 / 255, 9 / 255] };

  function render(scene, glow, frame, subs = null, over = {}) {
    const o = Object.assign({}, params, over);
    upload(tScene, scene); upload(tGlow, glow); if (subs) upload(tSubs, subs);
    gl.useProgram(P.pre); bindT(0, tScene); bindT(1, tGlow);
    gl.uniform1i(U(P.pre, 'scene'), 0); gl.uniform1i(U(P.pre, 'glow'), 1); gl.uniform2f(U(P.pre, 'px'), 1 / W, 1 / H);
    gl.uniform1f(U(P.pre, 'thr'), o.thr); gl.uniform1f(U(P.pre, 'sk'), o.sk);
    draw(L[0].a);
    for (let i = 0; i < L.length; i++) {
      const lv = L[i];
      if (i > 0) { gl.useProgram(P.down); bindT(0, L[i - 1].a.t); gl.uniform1i(U(P.down, 'src'), 0); gl.uniform2f(U(P.down, 'px'), 1 / L[i - 1].a.w, 1 / L[i - 1].a.h); draw(lv.a); }
      gl.useProgram(P.blur); gl.uniform1i(U(P.blur, 'src'), 0);
      bindT(0, lv.a.t); gl.uniform2f(U(P.blur, 'dir'), 1 / lv.a.w, 0); draw(lv.b);
      bindT(0, lv.b.t); gl.uniform2f(U(P.blur, 'dir'), 0, 1 / lv.a.h); draw(lv.a);
    }
    const p = P.comp; gl.useProgram(p);
    bindT(0, tScene); for (let i = 0; i < 4; i++) bindT(i + 1, L[i].a.t); bindT(5, tSubs);
    ['scene', 'b1', 'b2', 'b3', 'b4', 'subs'].forEach((n, i) => gl.uniform1i(U(p, n), i));
    gl.uniform2f(U(p, 'res'), W, H); gl.uniform1f(U(p, 'frame'), frame); gl.uniform1f(U(p, 'hasSubs'), subs ? 1 : 0);
    for (const k of ['bloom', 'halo', 'sat', 'lift', 'contrast', 'expo', 'vig', 'grainA', 'fade', 'flash', 'desat']) gl.uniform1f(U(p, k), o[k]);
    for (const k of ['tint', 'shadowTint', 'haloTint', 'fadeCol']) gl.uniform3fv(U(p, k), o[k]);
    draw(null);
  }
  return { render, params, gl, P };
}
