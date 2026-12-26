// 예배당 안의 펼친 성경, 그리고 글자 속 십자가
import * as T from './lib/three.js';
import { NOISE, rng, canvasTex, smooth, ramp } from './kit.js';

const SERIF = '"Gowun Batang","Batang",serif';

// 성경 본문: 개역개정판
const LEFT = { head: '시편 23편', big: 23, title: '다윗의 시', verses: [
  '여호와는 나의 목자시니 내게 부족함이 없으리로다',
  '그가 나를 푸른 풀밭에 누이시며 쉴 만한 물 가로 인도하시는도다',
  '내 영혼을 소생시키시고 자기 이름을 위하여 의의 길로 인도하시는도다',
  '내가 사망의 음침한 골짜기로 다닐지라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라 주의 지팡이와 막대기가 나를 안위하시나이다',
  '주께서 내 원수의 목전에서 내게 상을 차려 주시고 기름을 내 머리에 부으셨으니 내 잔이 넘치나이다',
  '내 평생에 선하심과 인자하심이 반드시 나를 따르리니 내가 여호와의 집에 영원히 살리로다'], from: 1 };
const RIGHT = { head: '요한복음 3장', big: 3, title: '하나님의 사랑', verses: [
  '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 그를 믿는 자마다 멸망하지 않고 영생을 얻게 하려 하심이라',
  '하나님이 그 아들을 세상에 보내신 것은 세상을 심판하려 하심이 아니요 그로 말미암아 세상이 구원을 받게 하려 하심이라'], from: 16 };
export const BIBLE_TEXT = [LEFT, RIGHT].flatMap(p => [p.head, p.title, ...p.verses]).join('');

const W = .25, H = .35, TW = 1500, TH = 2100; // 한 쪽의 크기(미터)와 그림 크기

const drawPage = (c, page, side) => {
  const g = c.createLinearGradient(side > 0 ? 0 : TW, 0, side > 0 ? TW : 0, 0);
  g.addColorStop(0, '#cdb58d'); g.addColorStop(.10, '#ecdcbb'); g.addColorStop(.5, '#f6ebd2'); g.addColorStop(1, '#efdfbf');
  c.fillStyle = g; c.fillRect(0, 0, TW, TH);
  const R = rng(side + 5);
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(120,80,30,${R() * .05})`; c.fillRect(R() * TW, R() * TH, 1 + R() * 8, 1); }
  const x0 = side > 0 ? 190 : 130, x1 = TW - (side > 0 ? 130 : 190);
  c.fillStyle = '#5c4326'; c.textBaseline = 'alphabetic';
  c.font = `400 40px ${SERIF}`; c.textAlign = side > 0 ? 'right' : 'left'; c.fillText(page.head, side > 0 ? x1 : x0, 140);
  c.fillRect(x0, 172, x1 - x0, 3);
  c.textAlign = 'left'; c.fillStyle = '#7a1f16'; c.font = `700 210px ${SERIF}`; c.fillText(String(page.big), x0 - 6, 400);
  const nx = x0 + c.measureText(String(page.big)).width + 34;
  c.fillStyle = '#2a1c10'; c.font = `700 66px ${SERIF}`; c.fillText(page.title, nx, 388);
  let y = 540, mark = null;
  const size = page.verses.length > 3 ? 56 : 82, lh = size * 1.75;
  page.verses.forEach((v, i) => {
    let x = x0 + 20;
    c.font = `700 ${size * .6}px ${SERIF}`; c.fillStyle = '#7a1f16';
    const n = String(page.from + i); c.fillText(n, x, y - size * .28); x += c.measureText(n).width + 12;
    c.font = `700 ${size}px ${SERIF}`; c.fillStyle = '#1c120a';
    for (const word of v.split(' ')) {
      const w = c.measureText(word).width;
      if (x + w > x1) { x = x0; y += lh; }
      if (word === '사랑하사') mark = { x, y, size };
      c.fillText(word, x, y); x += w + size * .30;
    }
    y += lh * 1.18;
  });
  return mark;
};

// 책장이 부드럽게 휘는 모양. u: 가운데(0)→바깥(1), v: 아래→위
const surf = (side, u, v, lift = 0) => [side * u * W, (v - .5) * H, .034 * (1 - Math.exp(-u * 13)) * (1 - .62 * u * u) + .004 + lift];
const sheet = (side, u0, u1, v0, v1, nu, nv, lift = 0) => {
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = i / nu, b = j / nv;
    p.push(...surf(side, u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, lift));
    uv.push(side > 0 ? a : 1 - a, b);
    if (i < nu && j < nv) { const k = j * (nu + 1) + i, q = k + nu + 1; side > 0 ? ix.push(k, k + 1, q, k + 1, q + 1, q) : ix.push(k, q, k + 1, k + 1, q, q + 1); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
};

// ---- 예배당 안 (교회 문이 원점인 같은 공간) ----
export function makeHall({ floor = 0, at }) {
  const group = new T.Group();
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .8, ...o });
  // 밴드 사진 속 실제 예배당: 크림색 벽과 연한 나무 몰딩, 조각 타일 벽의 빛나는 십자가, 투명 강대상, 짙은 체리색 장의자
  const grain = (h, s, l, v) => {
    const t = canvasTex(1024, 512, c => {
      const R = rng(h * 7 + 3); c.fillStyle = `hsl(${h} ${s}% ${l}%)`; c.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 520; i++) { const y = R() * 512; c.strokeStyle = `rgba(${R() < .7 ? '30,10,0' : '255,220,180'},${R() * v})`; c.lineWidth = .6 + R() * 2.4; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(340, y + R() * 16 - 8, 680, y + R() * 16 - 8, 1024, y + R() * 8 - 4); c.stroke(); }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  };
  const oak = std('#ffffff', { map: grain(33, 36, 70, .10), roughness: .6 }), cherry = std('#ffffff', { map: grain(10, 58, 21, .22), roughness: .32 });
  const speck = (base, n, a) => { const t = canvasTex(512, 512, c => { const R = rng(n); c.fillStyle = base; c.fillRect(0, 0, 512, 512); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${R() < .55 ? '60,52,44' : '255,252,244'},${R() * a})`; c.fillRect(R() * 512, R() * 512, 1.6, 1.6); } }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(8, 9); return t; };
  const cream = std('#efe5d2', { roughness: .95 }), white = std('#f1eee8', { roughness: .95, emissive: '#e8d9c4', emissiveIntensity: .16 });
  const add = (g, m, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = sh; group.add(o); return o; };
  const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const F = floor, X = 5.2, Z0 = -.12, Z1 = -13.6, TOP = 2.85, D = Z0 - Z1, ZC = (Z0 + Z1) / 2;

  add(new T.PlaneGeometry(X * 2, D).rotateX(-Math.PI / 2).translate(0, F + .004, ZC), std('#ffffff', { map: speck('#a59a8a', 26000, .30), roughness: 1 }));
  add(new T.PlaneGeometry(X * 2, TOP).translate(0, F + TOP / 2, Z1), cream);
  for (const s of [-1, 1]) {
    add(new T.PlaneGeometry(D, TOP).rotateY(-s * Math.PI / 2).translate(s * X, F + TOP / 2, ZC), cream);
    add(new T.PlaneGeometry(X - 1.02, TOP).rotateY(Math.PI).translate(s * (1.02 + (X - 1.02) / 2), F + TOP / 2, Z0), cream);
    add(box(.62, TOP, .62, s * 3.55, F, -10.2), cream);
  }
  add(new T.PlaneGeometry(2.04, TOP - 2.42).rotateY(Math.PI).translate(0, F + 2.42 + (TOP - 2.42) / 2, Z0), cream);
  // 천장: 앞쪽은 한 단 높게 열려 있습니다
  const zr = -10.7, up1 = .11;
  add(new T.PlaneGeometry(X * 2, Z0 - zr).rotateX(Math.PI / 2).translate(0, F + TOP, (Z0 + zr) / 2), white, false);
  for (const s of [-1, 1]) { add(new T.PlaneGeometry(X - 2.5, zr - Z1).rotateX(Math.PI / 2).translate(s * (2.5 + (X - 2.5) / 2), F + TOP, (zr + Z1) / 2), white, false); add(box(.02, up1, zr - Z1, s * 2.5, F + TOP, (zr + Z1) / 2), white, false); }
  add(new T.PlaneGeometry(5, zr - Z1).rotateX(Math.PI / 2).translate(0, F + TOP + up1, (zr + Z1) / 2), white, false);
  add(box(5, up1, .02, 0, F + TOP, zr), white, false);
  // 나무 몰딩과 아래쪽 나무 판
  const trim = [], T1 = .035;
  for (const y of [.05, .93, TOP - .09]) { trim.push(box(X * 2, .07, T1, 0, F + y, Z1 + .02)); for (const s of [-1, 1]) trim.push(box(T1, .07, D, s * (X - .02), F + y, ZC)); }
  for (let z = -1.2; z > Z1; z -= 2.05) for (const s of [-1, 1]) trim.push(box(T1, TOP, .08, s * (X - .02), F, z));
  for (let x = -X + .1; x < X; x += .3) trim.push(box(.012, .86, T1 * .7, x, F + .08, Z1 + .02));
  for (const s of [-1, 1]) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) trim.push(box(.05, TOP, .05, s * 3.55 + a * .30, F, -10.2 + b * .30));
  for (const s of [-1, 1]) trim.push(box(.09, 1.86, .06, s * 2.36, F + .99, Z1 + .04));
  trim.push(box(4.8, .09, .06, 0, F + 2.76, Z1 + .04), box(1.9 + .22, .08, .1, 0, F + 2.40, Z0 - .02));
  add(T.mergeGeometries(trim), oak);
  // 조각 타일 벽: 조각마다 조금씩 다르게 기울어 빛이 어른거립니다
  const tiles = new T.InstancedMesh(new T.BoxGeometry(.148, .108, .03), std('#ffffff', { roughness: .85 }), 30 * 16), o3 = new T.Object3D(), tc = new T.Color(), Rt = rng(14);
  for (let i = 0; i < 480; i++) {
    const c = i % 30, r = Math.floor(i / 30); o3.position.set((c - 14.5) * .153, F + 1.07 + r * .1125, Z1 + .04 + Rt() * .02); o3.rotation.set((Rt() - .5) * .16, (Rt() - .5) * .16, 0); o3.updateMatrix();
    tiles.setMatrixAt(i, o3.matrix); tiles.setColorAt(i, tc.setHSL(.105 + Rt() * .02, .34 + Rt() * .2, .70 + Rt() * .16));
  }
  tiles.receiveShadow = true; group.add(tiles);

  const cz = Z1 + .10, cy = F + 2.02;
  add(T.mergeGeometries([box(.13, 1.5, .05, 0, cy - .85, cz), box(.98, .13, .05, 0, cy + .13, cz)]), new T.MeshBasicMaterial({ color: new T.Color('#fff4e4').multiplyScalar(1.15) }), false);
  const halo = new T.Mesh(new T.PlaneGeometry(6, 6).translate(0, cy, Z1 + .085), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 p;void main(){p=(uv-.5)*6.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p;float b(vec2 q,vec2 s){return length(max(abs(q)-s,0.));}void main(){float d=min(b(p-vec2(0.,-.10),vec2(.065,.75)),b(p-vec2(0.,.195),vec2(.49,.065)));vec3 c=vec3(1.1,.80,.50)*(exp(-d*11.)*.6+exp(-d*2.6)*.15);c*=smoothstep(2.4,1.2,length(p));gl_FragColor=vec4(c,1.);}',
  }));
  group.add(halo);

  // 장의자와 청록색 찬송가
  const seats = [], pads = [], books = [], Rb = rng(8);
  for (let r = 0; r < 6; r++) for (const s of [-1, 1]) {
    const z = -3.2 - r * 1.08, x = s * 2.62, w = 3.1;
    seats.push(box(w, .05, .42, x, F + .40, z), box(w, .50, .04, x, F + .46, z + .24).rotateX(0), box(w, .035, .17, x, F + .94, z + .30), box(w, .07, .05, x, F + .87, z + .37));
    for (const e of [-1, 1]) seats.push(box(.055, .98, .58, x + e * w / 2, F, z + .08));
    pads.push(box(w - .1, .035, .38, x, F + .45, z));
    for (let k = 0; k < 3; k++) if (Rb() < .6) books.push(new T.BoxGeometry(.15, .03, .21).rotateY((Rb() - .5) * .5).translate(x + (Rb() - .5) * 2.6, F + .99, z + .31));
  }
  add(T.mergeGeometries(seats), cherry); add(T.mergeGeometries(pads), std('#5c1a18', { roughness: .45 })); add(T.mergeGeometries(books), std('#1f8a8c', { roughness: .5 }));

  // 천장 조명
  const panels = [], pots = [];
  for (const z of [-2.6, -5.4, -8.2]) for (const x of [-3.4, 0, 3.4]) panels.push(box(.34, .012, 1.25, x, F + TOP - .012, z));
  for (const z of [-4.0, -6.8, -9.4]) for (const x of [-1.7, 1.7]) pots.push(new T.CylinderGeometry(.075, .075, .014, 20).translate(x, F + TOP - .007, z));
  for (const x of [-1.6, 0, 1.6]) pots.push(new T.CylinderGeometry(.06, .06, .014, 20).translate(x, F + TOP + up1 - .007, -12.3));
  add(T.mergeGeometries(panels), new T.MeshBasicMaterial({ color: new T.Color('#fff3df').multiplyScalar(1.05) }), false);
  add(T.mergeGeometries(pots), new T.MeshBasicMaterial({ color: new T.Color('#ffc887').multiplyScalar(1.6) }), false);

  // 투명 강대상
  const tz = -10.95, ty = F + .16;
  add(box(3.4, .16, 2.4, 0, F, -11.6), oak);
  const acrylic = std('#cfeee6', { roughness: .06, transparent: true, opacity: .26, depthWrite: false, side: T.DoubleSide });
  const clear = add(T.mergeGeometries([box(.92, .025, .56, 0, ty + .905, tz), box(.60, .84, .02, 0, ty + .06, tz + .16), box(.80, .05, .5, 0, ty, tz), box(.56, .84, .02, 0, ty + .06, tz - .16)]), acrylic, false); clear.renderOrder = 2;
  add(T.mergeGeometries([-1, 1].map(s => new T.CylinderGeometry(.045, .045, .86, 24).translate(s * .33, ty + .48, tz + .12))), std('#e6fbf5', { roughness: .08, transparent: true, opacity: .5 }), false);
  const ao = canvasTex(512, 256, c => { c.fillStyle = '#2f4a48'; c.font = `400 120px ${SERIF}`; c.textAlign = 'center'; c.fillText('Α  Ω', 256, 165); });
  add(new T.PlaneGeometry(.5, .25).translate(0, ty + .52, tz + .172), new T.MeshBasicMaterial({ map: ao, transparent: true }), false).renderOrder = 3;
  const wood = oak;

  // 성경
  const book = new T.Group();
  const TILT = .62;
  book.position.set(0, ty + 1.075, tz + .02); book.rotation.x = -Math.PI / 2 + TILT;
  add(box(.42, .018, .34, 0, 0, 0).translate(0, -.009, 0).rotateX(TILT).translate(0, ty + 1.045, tz + .02), wood);
  add(box(.30, .17, .05, 0, ty + .93, tz - .10), wood);
  const mb = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; book.add(o); return o; };
  mb(new T.BoxGeometry(W * 2 + .024, H + .02, .008).translate(0, 0, -.004), std('#2a1210', { roughness: .5 }));
  let mark;
  const pages = {};
  for (const [side, page] of [[-1, LEFT], [1, RIGHT]]) {
    const map = canvasTex(TW, TH, c => { const m = drawPage(c, page, side); if (m) mark = m; });
    pages[side] = mb(sheet(side, 0, 1, 0, 1, 48, 8), std('#ffffff', { map, roughness: .92, side: T.DoubleSide }));
    // 책장 두께
    const edge = [], ix = [];
    for (let i = 0; i <= 24; i++) for (const v of [0, 1]) { const [x, y, z] = surf(side, i / 24, v); edge.push(x, y, z, x, y, 0); }
    for (let i = 0; i < 24; i++) for (const k of [0, 2]) { const a = i * 4 + k; ix.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    const o = edge.length / 3; const [ex, , ez] = surf(side, 1, 0); edge.push(ex, -H / 2, 0, ex, H / 2, 0, ex, -H / 2, ez, ex, H / 2, ez); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(edge, 3)); g.setIndex(ix); g.computeVertexNormals();
    mb(g, std('#d9c49a', { side: T.DoubleSide }));
  }
  mb(new T.BoxGeometry(.008, H * 1.16, .0012).translate(.012, -H * .09, .012), std('#8d1d1a', { roughness: .6 }));

  // 파고들 글자 "사랑" 을 아주 선명하게 다시 그린 조각
  const m = mark, pw = m.size * 4.6, ph = m.size * 1.9, px = m.x - m.size * .35, py = m.y - m.size * 1.3, K = 4096 / pw;
  let ink = null;
  const zoomTex = canvasTex(4096, Math.round(ph * K), (c, cv) => {
    const src = pages[1].material.map.image;
    c.imageSmoothingQuality = 'high';
    c.fillStyle = '#f4e8cd'; c.fillRect(0, 0, cv.width, cv.height);
    const d0 = src.getContext('2d').getImageData(px | 0, py | 0, 1, 1).data; c.fillStyle = `rgb(${d0[0]},${d0[1]},${d0[2]})`; c.fillRect(0, 0, cv.width, cv.height);
    const R = rng(12);
    for (let i = 0; i < 2600; i++) { c.strokeStyle = `rgba(${R() < .5 ? '110,75,30' : '255,250,235'},${R() * .10})`; c.lineWidth = 1 + R() * 2; const x = R() * 4096, y = R() * cv.height, a = R() * 6.3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30, x + Math.cos(a + .6) * 70, y + Math.sin(a + .6) * 70); c.stroke(); }
    c.fillStyle = '#1c120a'; c.font = `700 ${m.size * K}px ${SERIF}`; c.textBaseline = 'alphabetic'; c.fillText('사랑하사', (m.x - px) * K, (m.y - py) * K);
    // 가장자리를 흐려 종이와 이어지게 합니다
    c.globalCompositeOperation = 'destination-in';
    for (const [w, h, x, y] of [[cv.width, 0, .10, .90], [0, cv.height, .16, .84]]) { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0000'); g.addColorStop(x, '#000'); g.addColorStop(y, '#000'); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height); }
    c.globalCompositeOperation = 'source-over';
    // 가장 두꺼운 획을 찾아 그 속으로 들어갑니다
    const s = 8, w = 4096 / s, h = Math.floor(cv.height / s), id = c.getImageData(0, 0, 4096, cv.height).data;
    const dark = (x, y) => x >= 0 && y >= 0 && x < w && y < h && x * s > m.size * K * .5 && x * s < m.size * K * 2.3 && id[((y * s) * 4096 + x * s) * 4] < 90 && id[((y * s) * 4096 + x * s) * 4 + 3] > 200;
    let best = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dark(x, y)) {
      let r = 1;
      while (r < 40 && dark(x + r, y) && dark(x - r, y) && dark(x, y + r) && dark(x, y - r) && dark(x + r * .7 | 0, y + r * .7 | 0) && dark(x - r * .7 | 0, y - r * .7 | 0)) r++;
      if (r > best) { best = r; ink = [x * s, y * s, r * s]; }
    }
    ink = ink || [1024, 500, 30];
  });
  const patch = new T.Mesh(sheet(1, px / TW, (px + pw) / TW, 1 - (py + ph) / TH, 1 - py / TH, 16, 6), std('#ffffff', { map: zoomTex, roughness: .92, transparent: true }));
  patch.renderOrder = 3; patch.material.depthTest = false; patch.receiveShadow = true; patch.material.opacity = 0; book.add(patch);
  group.add(book); group.updateMatrixWorld(true);
  const u = (px + ink[0] / K) / TW, v = 1 - (py + ink[1] / K) / TH;
  const target = book.localToWorld(new T.Vector3(...surf(1, u, v)));
  const e = 1e-3, A = new T.Vector3(...surf(1, u - e, v)), B = new T.Vector3(...surf(1, u + e, v));
  const normal = new T.Vector3().crossVectors(B.sub(A), new T.Vector3(0, 1, 0)).normalize().transformDirection(book.matrixWorld);
  const up = new T.Vector3(0, 1, 0).transformDirection(book.matrixWorld);
  const inkR = ink[2] / K / TW * W;
  const center = book.localToWorld(new T.Vector3(0, .02, .02));

  // 빛
  const spot = new T.SpotLight('#ffe0b0', 7.5, 9, .46, .75, 1.7);
  spot.position.set(.7, F + 3.3, -9.9); spot.target.position.copy(center);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0004; spot.shadow.normalBias = .004; spot.shadow.radius = 5;
  spot.shadow.camera.near = .4; spot.shadow.camera.far = 9;
  const back = new T.PointLight('#ffd0a0', 1.6, 9, 1.8); back.position.set(0, cy, Z1 + .9);
  const fill = new T.PointLight('#ffdcb4', 9, 14, 1.5); fill.position.set(0, F + 2.9, -6.4);
  const entry = new T.PointLight('#ffdcb4', 5, 9, 1.6); entry.position.set(0, F + 2.4, -1.8);
  group.add(spot, spot.target, back, fill, entry);
  // 빛줄기와 떠다니는 먼지
  const beamLen = 2.5;
  const cone = new T.Mesh(new T.CylinderGeometry(.07, .95, beamLen, 40, 1, true).translate(0, -beamLen / 2, 0), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 1 } },
    vertexShader: 'varying vec2 u;varying float f;void main(){u=uv;vec3 n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);f=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec2 u;varying float f;uniform float k;void main(){gl_FragColor=vec4(vec3(1.,.66,.33)*.13*k*pow(clamp(f,0.,1.),2.2)*smoothstep(0.,.35,u.y)*clamp(u.y,0.,1.),1.);}',
  }));
  cone.position.copy(spot.position); cone.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), center.clone().sub(spot.position).normalize());
  group.add(cone);
  const R = rng(4), dp = [];
  for (let i = 0; i < 260; i++) dp.push((R() - .5) * 2.6, F + .8 + R() * 2.6, tz + (R() - .5) * 2.6);
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3));
  const dust = new T.Points(dg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader: 'uniform float t;varying float a;void main(){vec3 p=position;p+=vec3(sin(t*.21+p.y*9.),sin(t*.17+p.x*7.),cos(t*.19+p.z*8.))*.12;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(5./-m.z,1.,5.);a=smoothstep(.25,.8,-m.z)*(.4+.6*sin(p.x*50.+t));}',
    fragmentShader: 'varying float a;uniform float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.72,.40)*.55*k*max(a,0.)*smoothstep(.5,.1,d),1.);}',
  }));
  group.add(dust);

  // 예배당 전체를 지하의 제자리로 옮깁니다
  group.position.copy(at); target.add(at); center.add(at);

  return {
    group, target, normal, up, inkR, center, spot,
    update(time, near) { dust.material.uniforms.t.value = time; patch.material.opacity = near; cone.material.uniforms.k.value = dust.material.uniforms.k.value = 1 - near; patch.visible = near > 0; },
  };
}

// ---- 글자들이 모여 십자가가 되는 공간 ----
export function makeCross({ lite }) {
  const scene = new T.Scene();
  const chars = [...new Set((RIGHT.verses.join('') + '사랑은혜평안생명빛').replace(/\s/g, ''))].slice(0, 100);
  const N = 10, S = 1280;
  const atlas = canvasTex(S, S, c => {
    c.clearRect(0, 0, S, S); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${S / N * .76}px ${SERIF}`;
    for (let i = 0; i < N * N; i++) c.fillText(chars[i % chars.length], (i % N + .5) * S / N, (Math.floor(i / N) + .52) * S / N);
  }, false);
  const R = rng(21), n = lite ? 3600 : 8000, from = [], to = [], info = [];
  const V = [.52, 8.6], HZ = [5.0, .52], cy = 1.55; // 세로대와 가로대의 굵기와 길이
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = 1.6 + Math.pow(R(), .6) * 17;
    from.push(Math.cos(a) * r, Math.sin(a) * r * .8 + 1, 34 - R() * 58);
    const vert = R() < .64;
    let x, y; const z = (R() - .5) * .52, face = R() < .72 ? Math.sign(z) * .27 : z;
    if (vert) { x = (R() - .5) * V[0]; y = (R() - .5) * V[1]; } else { x = (R() - .5) * HZ[0]; y = cy + (R() - .5) * HZ[1]; }
    to.push(x, y, face);
    info.push(Math.floor(R() * N * N), R(), .6 + R() * .8);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(from, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(to, 3)); g.setAttribute('aI', new T.Float32BufferAttribute(info, 3));
  const U = { uM: { value: 0 }, uT: { value: 0 }, uH: { value: 900 }, uMap: { value: atlas }, uG: { value: 0 } };
  const pts = new T.Points(g, new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 aT,aI;uniform float uM,uT,uH;varying float vA,vI,vG;
    void main(){float d=length(aT.xy-vec2(0.,1.55))/6.;float s=smoothstep(0.,1.,clamp((uM*1.75-aI.y*.45-d*.30),0.,1.));
      vec3 p=position;float a=uT*.05*(.5+aI.y)+s*2.6*(1.-s);float c=cos(a),q=sin(a);
      p.xy=mat2(c,q,-q,c)*p.xy;p+=vec3(sin(uT*.3+aI.y*40.),cos(uT*.26+aI.y*31.),0.)*.25;
      vec3 w=mix(p,aT,s);w+=(1.-s)*s*vec3(sin(aI.y*50.),cos(aI.y*70.),0.)*2.2;
      w+=s*vec3(sin(uT*.9+aI.y*60.),cos(uT*.8+aI.y*47.),sin(uT+aI.y*20.))*.012;
      vec4 m=modelViewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;
      float z=mix(.34*aI.z,.21*aI.z,s);gl_PointSize=clamp(uH*z/-m.z,1.5,150.);
      vA=smoothstep(.4,2.2,-m.z)*smoothstep(46.,20.,-m.z)*mix(.55,.34,s*s);vI=aI.x;vG=s;}`,
    fragmentShader: `uniform sampler2D uMap;uniform float uG;varying float vA,vI,vG;
    void main(){float i=floor(vI+.5);vec2 c=vec2(mod(i,10.),floor(i/10.));vec2 u=(c+gl_PointCoord)/10.;u.y=1.-u.y;
      float a=texture2D(uMap,u).a;vec3 col=mix(vec3(.62,.58,.95),vec3(1.35,.80,.34),vG);gl_FragColor=vec4(col*a*vA*(1.+uG*2.),1.);}`,
  }));
  pts.frustumCulled = false; scene.add(pts);
  // 십자가 뒤의 빛
  const glow = new T.Mesh(new T.PlaneGeometry(60, 60).translate(0, 0, -1.2), new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float uM,uT,uG;${NOISE}
    float b(vec2 q,vec2 s){return length(max(abs(q)-s,0.));}
    void main(){float d=min(b(p,vec2(.24,4.3)),b(p-vec2(0.,1.55),vec2(2.5,.24)));
      vec2 q=p-vec2(0.,1.55);float a=atan(q.y,q.x),r=length(q);
      float ray=noise(vec2(a*5.,uT*.10))*noise(vec2(a*13.+4.,uT*.16));
      float k=smoothstep(.35,1.,uM);
      vec3 c=vec3(1.5,.80,.32)*(exp(-d*4.5)*.13+exp(-d*.8)*.11)*k;
      c+=vec3(1.4,.85,.42)*ray*exp(-r*.13)*k*(.11+uG*1.2);
      c+=vec3(2.2,1.6,1.0)*exp(-r*mix(1.8,.10,uG))*uG*2.6;
      c+=vec3(.020,.020,.085)*exp(-r*.05);
      c*=smoothstep(30.,18.,length(p));gl_FragColor=vec4(c,1.);}`,
  }));
  scene.add(glow);
  return { scene, cy, update(time, t, h) { U.uT.value = time; U.uM.value = ramp(t, 45, 55); U.uG.value = smooth(t, 57, 63); U.uH.value = h; } };
}
