// Sparks, dust, smoke, flying bits, and the final picture (glow, speed blur, colour).
'use strict';
class Fx {
  constructor(scene) {
    this.scene = scene; const R = this.R = rng(99);
    // soft puffs
    const n = this.nP = 260; this.p = Array.from({ length: n }, () => ({ life: 0 })); this.pi = 0; const g = this.pg = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pa = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.pb = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('a', this.pa); g.setAttribute('b', this.pb); g.instanceCount = 0;
    this.puffs = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { nz: { value: Assets.tex.t_noise } }, vertexShader: 'attribute vec4 a, b; varying vec2 u; varying vec4 c; varying float sd; void main(){ u = position.xy; c = b; sd = a.w * 3.1 + b.x * 7.; vec4 m = viewMatrix * vec4(a.xyz, 1.); float r = sd; m.xy += mat2(cos(r), -sin(r), sin(r), cos(r)) * position.xy * a.w; c.a *= smoothstep(7., 17., -m.z); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 u; varying vec4 c; varying float sd; uniform sampler2D nz; void main(){ float r = length(u); float n = texture2D(nz, u * .22 + sd).r; float a = smoothstep(1., .15, r + (n - .5) * 1.1) * c.a; if (a < .004) discard; vec3 k = c.rgb * (.72 + .5 * n + u.y * .16); gl_FragColor = vec4(k, a); }' })); this.puffs.frustumCulled = false; this.puffs.renderOrder = 5; scene.add(this.puffs);
    // sparks as bright streaks
    const m = this.nS = 220; this.s = Array.from({ length: m }, () => ({ life: 0 })); this.si = 0; this.sg = new THREE.BufferGeometry(); this.sp = new THREE.BufferAttribute(new Float32Array(m * 6), 3); this.sc = new THREE.BufferAttribute(new Float32Array(m * 6), 3); this.sg.setAttribute('position', this.sp); this.sg.setAttribute('color', this.sc);
    this.sparks = new THREE.LineSegments(this.sg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.sparks.frustumCulled = false; scene.add(this.sparks);
    // bits that fly off things
    this.kinds = {}; const mk = (k, geo, mat, n) => { const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.castShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) im.setMatrixAt(i, z); scene.add(im); this.kinds[k] = { im, i: 0, n, a: Array.from({ length: n }, () => ({ life: 0 })) }; };
    mk('plank', Assets.mesh.plank, Mats.props, 70); mk('brick', Assets.mesh.brick, Mats.props, 40); mk('book', Assets.mesh.book, Mats.props, 16); mk('envelope', Assets.mesh.envelope, Mats.props, 20);
    const fm = new THREE.MeshStandardMaterial({ roughness: .35 }); fm.onBeforeCompile = patchFog; fm.customProgramCacheKey = () => 'fogonly'; mk('fruit', new THREE.SphereGeometry(.17, 8, 6), fm, 60); const fc = ['#e8402c', '#ff9420', '#f4d030', '#7ab83a', '#8a3a78']; for (let i = 0; i < 60; i++) this.kinds.fruit.im.setColorAt(i, new THREE.Color(fc[i % 5]));
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.o = new THREE.Vector3();
  }
  puff(x, y, z, r, c, a, life, vx = 0, vy = .6, vz = 0, grow = 1.6) { const p = this.p[this.pi = (this.pi + 1) % this.nP]; Object.assign(p, { x, y, z, r, cr: c[0], cg: c[1], cb: c[2], a, life, max: life, vx, vy, vz, grow }); }
  spark(x, y, z, vx, vy, vz, life = .5) { const p = this.s[this.si = (this.si + 1) % this.nS]; Object.assign(p, { x, y, z, vx, vy, vz, life, max: life }); }
  bit(k, x, y, z, vx, vy, vz, sc = 1) { const K = this.kinds[k]; K.i = (K.i + 1) % K.n; Object.assign(K.a[K.i], { x, y, z, vx, vy, vz, sc, life: 2.6, rx: this.R() * 6, ry: this.R() * 6, wx: (this.R() - .5) * 16, wy: (this.R() - .5) * 16, floor: y - 1.2 }); }
  step(dt, floorAt) {
    let k = 0; const A = this.pa.array, B = this.pb.array; for (const p of this.p) { if (p.life <= 0) continue; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 1.4; p.vz *= 1 - dt * 1.4; p.r += p.grow * dt; const t = Math.max(0, p.life / p.max); A[k * 4] = p.x; A[k * 4 + 1] = p.y; A[k * 4 + 2] = p.z; A[k * 4 + 3] = p.r; B[k * 4] = p.cr; B[k * 4 + 1] = p.cg; B[k * 4 + 2] = p.cb; B[k * 4 + 3] = p.a * Math.min(1, t * 1.6) * Math.min(1, (1 - t) * 8); k++; } this.pg.instanceCount = k; this.pa.needsUpdate = this.pb.needsUpdate = true;
    const P = this.sp.array, C = this.sc.array; this.s.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } const t = Math.max(0, (p.life || 0) / (p.max || 1)), l = .045, j = i * 6; P[j] = p.x || 0; P[j + 1] = p.y || 0; P[j + 2] = p.z || 0; P[j + 3] = (p.x || 0) - (p.vx || 0) * l; P[j + 4] = (p.y || 0) - (p.vy || 0) * l; P[j + 5] = (p.z || 0) - (p.vz || 0) * l; const b = t * 9; C[j] = b; C[j + 1] = b * .55; C[j + 2] = b * .16; C[j + 3] = b * .5; C[j + 4] = b * .12; C[j + 5] = 0; }); this.sp.needsUpdate = this.sc.needsUpdate = true;
    for (const n in this.kinds) { const K = this.kinds[n]; let any = false; K.a.forEach((p, i) => { if (p.life <= 0) return; any = true; p.life -= dt; p.vy -= 15 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt; const f = floorAt(p) + .08; if (p.y < f) { p.y = f; p.vy = Math.abs(p.vy) * .38; p.vx *= .7; p.vz *= .7; p.wx *= .6; p.wy *= .6; } const s = p.sc * Math.min(1, Math.max(0, p.life) * 3); this.m.compose(this.v.set(p.x, p.y, p.z), this.q.setFromEuler(this.e.set(p.rx, p.ry, 0)), this.o.set(s, s, s)); K.im.setMatrixAt(i, this.m); }); if (any) K.im.instanceMatrix.needsUpdate = true; }
  }
}
class Post {
  constructor(r) {
    this.r = r; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: 4 }); this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); const vs = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', M = (fs, un) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, uniforms: un, depthTest: false, depthWrite: false });
    this.mBright = M('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.); vec3 s = min(texture2D(t, u + o * px).rgb, vec3(8.)); float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(.95, 2.2, l); } gl_FragColor = vec4(c * .25, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } }); this.mBright.toneMapped = false;
    this.mBlur = M('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, u).rgb * .227; c += (texture2D(t, u + px * 1.385).rgb + texture2D(t, u - px * 1.385).rgb) * .316; c += (texture2D(t, u + px * 3.231).rgb + texture2D(t, u - px * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } }); this.mBlur.toneMapped = false;
    this.mOut = M(`uniform sampler2D t, b0, b1; uniform float blur, asp, flash; uniform vec2 ctr;
      void main(){ vec2 d = u - ctr; vec2 dd = d * vec2(asp, 1.); float r = length(dd) / max(asp, 1.); float k = blur * smoothstep(.22, .8, r); vec3 c = vec3(0.); float w = 0.; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 8; i++) { float f = (float(i) + j) / 8.; vec2 q = u - d * k * f; float g = 1. - f * .4; c += texture2D(t, q).rgb * g; w += g; } c /= w;
        c += texture2D(b0, u).rgb * .30 + texture2D(b1, u).rgb * .34; float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.10); c *= mix(vec3(.93, .97, 1.08), vec3(1.05, 1.0, .94), smoothstep(.02, .75, l)); c *= 1. - .38 * smoothstep(.45, 1.05, length((u - .5) * vec2(1., .9)) * 1.25); c = mix(c, vec3(1.3, 1.2, 1.), flash);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, { t: { value: null }, b0: { value: null }, b1: { value: null }, blur: { value: 0 }, asp: { value: 1 }, flash: { value: 0 }, ctr: { value: new THREE.Vector2(.5, .55) } });
  }
  size(w, h) { this.w = w; this.h = h; this.rt.setSize(w, h); const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); this.b[0].setSize(a, b); this.b[1].setSize(a, b); this.b[2].setSize(a >> 2 || 1, b >> 2 || 1); this.b[3].setSize(a >> 2 || 1, b >> 2 || 1); }
  pass(m, src, dst, px, py) { this.q.material = m; m.uniforms.t.value = src.texture; if (m.uniforms.px) m.uniforms.px.value.set(px, py); this.r.setRenderTarget(dst); this.r.render(this.sc, this.cam); }
  render(scene, cam, vp, blur, flash) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const [a, b, c, d] = this.b;
    this.pass(this.mBright, this.rt, a, 1 / this.w, 1 / this.h); this.pass(this.mBlur, a, b, 1 / a.width, 0); this.pass(this.mBlur, b, a, 0, 1 / a.height); this.pass(this.mBlur, a, c, 1 / a.width * 2, 0); this.pass(this.mBlur, c, d, 0, 1 / c.height); this.pass(this.mBlur, d, c, 1 / c.width, 0);
    const u = this.mOut.uniforms; u.b0.value = a.texture; u.b1.value = c.texture; u.blur.value = blur; u.flash.value = flash; u.asp.value = this.w / this.h; r.setViewport(vp.x, vp.y, vp.w, vp.h); this.pass(this.mOut, this.rt, null); r.shadowMap.autoUpdate = au;
  }
}
