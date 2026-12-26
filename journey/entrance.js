// 교회 입구 모형. 3D Builds에서 설계한 church.bin 을 읽어 재질과 간판 글씨를 입힙니다
import * as T from './lib/three.js';
import { rng, canvasTex, clamp } from './kit.js';

const SANS = '"Gothic A1","Malgun Gothic",sans-serif';
export const NAME = '수원우리교회';

export async function makeEntrance() {
  const group = new T.Group(), doors = [];
  const [buf, motto] = await Promise.all([
    fetch('journey/church.bin?v=1').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }),
    fetch('data/motto.json').then(r => r.json()).catch(() => null),
  ]);
  const len = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));

  const speck = (base, v, n = 9000) => {
    const t = canvasTex(512, 512, c => {
      const R = rng(9); c.fillStyle = base; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${R() < .5 ? '20,20,30' : '255,255,255'},${R() * v})`; const s = 1 + R() * 2.4; c.fillRect(R() * 512, R() * 512, s, s); }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  };
  const brick = canvasTex(1024, 1024, c => {
    const R = rng(2); c.fillStyle = '#4b3a33'; c.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 32; y++) for (let x = -1; x < 9; x++) { c.fillStyle = `hsl(${13 + R() * 8} ${26 + R() * 12}% ${25 + R() * 9}%)`; c.fillRect(x * 128 + (y % 2) * 64 + 3, y * 32 + 3, 122, 26); }
  });
  const timber = canvasTex(1024, 512, c => { // 세로 나무살. 살 하나가 115mm
    const R = rng(6);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = `hsl(${29 + R() * 5} ${46 + R() * 10}% ${46 + R() * 12}%)`; c.fillRect(i * 64, 0, 64, 512);
      for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(70,34,8,${R() * .16})`; c.fillRect(i * 64 + R() * 62, 0, 1 + R() * 2, 512); }
    }
  });
  brick.wrapS = brick.wrapT = timber.wrapS = timber.wrapT = T.RepeatWrapping;
  const std = (color, o) => new T.MeshStandardMaterial({ color, roughness: .8, ...o });
  const light = (c, k) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
  const glass = (o = {}) => new T.MeshStandardMaterial({ color: '#9fb4d8', roughness: .08, metalness: .1, transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide, ...o });
  const stone = speck('#e9e4db', .10), gran = speck('#cfcac2', .22, 16000);
  const bronze = std('#3b322b', { roughness: .4, metalness: .5 }), blue = std('#2436a6', { roughness: .4, emissive: '#1c2fa8', emissiveIntensity: .5 });
  const wood = [std('#ffffff', { map: timber, roughness: .6 }), 1.84], pale = [std('#ffffff', { map: stone }), 1.2];
  const M = {
    stairs: [std('#ffffff', { map: gran, roughness: .6 }), .6], stairwalls: wood, slats: wood, basewall: pale,
    portal: [std('#ffffff', { map: stone, roughness: .55 }), 1.4], plaza: [std('#ffffff', { map: gran, roughness: .75 }), 1], crossbase: [std('#ffffff', { map: gran }), 1],
    steplights: [light('#ffc98a', 1.5)], walllights: [light('#ffc98a', 1.5)], portallight: [light('#ffd9a8', 2)], bladelight: [light('#8fb0ff', 1.6)],
    planter: [std('#ffffff', { map: stone }), 1.2], kerb: [std('#ffffff', { map: gran }), 1], bench: [std('#ffffff', { map: timber, roughness: .6 }), 1.84],
    cross: [std('#ffffff', { roughness: .45, emissive: '#fff0dc', emissiveIntensity: 1.12 })],
    sign_v1: [blue], sign_v2: [blue], sign_h: [blue], poster: [std('#e8e4da')],
    brackets: [std('#d8dae0', { roughness: .4, metalness: .5 })], railing: [std('#f4f4f6', { roughness: .4 })],
    portalglass: [glass()], railglass: [glass()], doorglass_l: [glass({ opacity: .12, color: '#ffe2bd' })], doorglass_r: [glass({ opacity: .12, color: '#ffe2bd' })],
    door_l: [bronze], door_r: [bronze], doorframe: [bronze],
    shop_low: [std('#9a958f', { roughness: .95 })], shop_glass: [std('#141a33', { roughness: .15, emissive: '#ffb469', emissiveIntensity: .12 })],
    shop_brick: [std('#d8c4b4', { map: brick, roughness: 1 }), 2.6], shop_win: [std('#0e1330', { roughness: .2, emissive: '#ffb973', emissiveIntensity: .10 })],
  };

  let at = 4 + len;
  for (const [name, n] of list) {
    const raw = new Int16Array(buf, at, n * 3); at += n * 6;
    const p = new Float32Array(n * 3), uv = new Float32Array(n * 2), [mat, rep = 1] = M[name] || (/light/.test(name) ? M.steplights : [std('#cfcac2')]);
    for (let i = 0; i < p.length; i++) p[i] = raw[i] / 500;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals();
    const N = g.attributes.normal.array;
    for (let i = 0; i < n; i++) { // 면이 향한 방향대로 무늬를 펼칩니다
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = Math.abs(N[i * 3]), b = Math.abs(N[i * 3 + 1]), c = Math.abs(N[i * 3 + 2]), flat = b > a && b > c;
      uv[i * 2] = (!flat && a > c ? z : x) / rep; uv[i * 2 + 1] = (flat ? z : y) / rep;
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const m = new T.Mesh(g, mat); m.name = name;
    m.castShadow = !mat.transparent && !/light|shop_/.test(name); m.receiveShadow = !mat.transparent;
    const d = name.match(/^door(?:glass)?_([lr])$/);
    if (d) { // 경첩을 축으로 안쪽으로 열립니다
      const s = d[1] === 'l' ? -1 : 1, hx = s * 1.0, hz = -7.0;
      g.translate(-hx, 0, -hz); m.position.set(hx, 0, hz); doors.push([m, s]);
    }
    group.add(m);
    if (name === 'poster') g.computeBoundingBox();
  }

  // ---- 간판 글씨 ----
  await Promise.all([['800 60px "Gothic A1"', NAME], ['700 60px "Gowun Batang"', motto ? motto.year + motto.lines.join('') + '년 표어' : '']].map(a => document.fonts.load(...a).catch(() => {})));
  const face = (w, h, W, draw, color = '#ffe2a6', k = 1.35) => {
    const t = canvasTex(W, Math.round(W * h / w), (c, cv) => { c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#fff'; draw(c, cv.width, cv.height); });
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, color: new T.Color(color).multiplyScalar(k), polygonOffset: true, polygonOffsetFactor: -2 }));
  };
  const h = face(3.5, .75, 1792, (c, w, H) => {
    c.font = `800 ${H * .58}px ${SANS}`; const gap = H * .05, ws = [...NAME].map(q => c.measureText(q).width);
    let x = (w - ws.reduce((a, b) => a + b, 0) - gap * (NAME.length - 1)) / 2; c.textAlign = 'left';
    [...NAME].forEach((ch, i) => { c.fillText(ch, x, H * .53); x += ws[i] + gap; });
  });
  h.position.set(0, 4.025, .632); group.add(h);
  const vert = () => face(1.5, 5.4, 512, (c, w, H) => { c.font = `800 ${w * .60}px ${SANS}`; [...NAME].forEach((ch, i) => c.fillText(ch, w / 2, H * (.105 + i * .158))); }, '#ffffff', 1.05);
  const v1 = vert(); v1.position.set(-2.0, 7.3, -1.438); group.add(v1);
  const d = new T.Vector3(-.55, 0, -.835).normalize(), nrm = new T.Vector3(d.z, 0, -d.x); // 왼쪽 뒤로 꺾인 간판
  const v2 = vert(); v2.position.set(-3.2, 7.3, -1.5).addScaledVector(d, .75).addScaledVector(nrm, .012); v2.rotation.y = Math.atan2(nrm.x, nrm.z); group.add(v2);

  // 계단 벽의 표어 액자
  const pm = group.children.find(m => m.name === 'poster');
  if (pm && motto) {
    const b = pm.geometry.boundingBox, w = b.max.z - b.min.z - .06, hh = b.max.y - b.min.y - .06;
    const t = canvasTex(720, Math.round(720 * hh / w), (c, cv) => {
      const g = c.createLinearGradient(0, 0, 720, cv.height); g.addColorStop(0, '#fdf6e6'); g.addColorStop(1, '#f7ddb0'); c.fillStyle = g; c.fillRect(0, 0, 720, cv.height);
      c.fillStyle = '#23307f'; c.textAlign = 'center'; c.font = '700 44px "Gowun Batang",serif'; c.fillText(`${motto.year}년 표어`, 360, 130);
      c.font = '700 92px "Gowun Batang",serif'; let y = 330;
      motto.lines.flatMap(l => l.split(' ')).forEach(s => { c.fillText(s, 360, y); y += 128; });
      c.fillStyle = '#1b8a4a'; c.fillRect(352, cv.height - 170, 16, 96); c.fillRect(322, cv.height - 142, 76, 14);
    });
    const p = new T.Mesh(new T.PlaneGeometry(w, hh), std('#ffffff', { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .25 }));
    p.rotation.y = Math.PI / 2; p.position.set(b.max.x + .004, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2); group.add(p);
  }

  // ---- 나무와 화단 ----
  const R = rng(31), leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.5, .5, .1, 0, 1.1, 0, .5, .5, .1], 3)); leaf.setIndex([0, 2, 1, 0, 3, 2]); leaf.computeVertexNormals();
  const spots = [[-6.9, .7, 4.6, 1.45, 1500], [-5.1, .75, .72, .55, 420], [-6.0, .8, .75, .6, 420], [-7.0, .9, .7, .5, 320], [-4.75, .7, .62, .4, 200], [12.4, .2, 5.2, 1.6, 1500]];
  const total = spots.reduce((a, s) => a + s[4], 0), leaves = new T.InstancedMesh(leaf, std('#ffffff', { side: T.DoubleSide }), total), o = new T.Object3D(), col = new T.Color();
  let k = 0; const trunk = [];
  for (const [x, z, y, r, n] of spots) {
    if (y > 3) trunk.push(new T.CylinderGeometry(.05, .10, y - .6, 7).translate(x, (y - .6) / 2, z));
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, b = Math.acos(2 * R() - 1), q = r * (.55 + .45 * Math.cbrt(R())) * (.82 + .3 * Math.sin(a * 3 + b * 4));
      o.position.set(x + Math.sin(b) * Math.cos(a) * q, y + Math.cos(b) * q * (y > 3 ? 1.15 : .62), z + Math.sin(b) * Math.sin(a) * q);
      o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.setScalar(y > 3 ? .24 : .15); o.updateMatrix();
      leaves.setMatrixAt(k, o.matrix); leaves.setColorAt(k++, col.setHSL(.27 + R() * .06, .42, .16 + R() * .14));
    }
  }
  leaves.castShadow = true; group.add(leaves, new T.Mesh(T.mergeGeometries(trunk), std('#4a3a30')));

  // ---- 입구 불빛 ----
  const pt = (c, i, dist, x, y, z) => { const l = new T.PointLight(c, i, dist, 1.8); l.position.set(x, y, z); group.add(l); };
  pt('#ffd3a0', 6, 13, 0, 2.95, -1.2); pt('#ffc083', 5, 9, 0, .1, -4.0); pt('#ffc083', 1.5, 6, 0, -1.2, -6.0);
  pt('#ffb974', 2.6, 8, -5.6, 1.3, 2.6); pt('#8fa6ff', 3, 12, -3.6, 7.4, 3.4); pt('#ffdcb0', 2.6, 9, -3, 1.0, .6);

  return { group, open(v) { v = clamp(v); doors.forEach(([m, s]) => { m.rotation.y = -s * 1.45 * v; }); } };
}
