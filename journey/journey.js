// 여정: 스크롤 위치(t, 0~122)에 따라 카메라가 끊기지 않는 한 길을 갑니다
import * as T from './lib/three.js';
import { path, smooth, ramp, lerp, clamp } from './kit.js';
import { makeCity } from './city.js';
import { makeEntrance } from './entrance.js?v=2';
import { makeHall, makeCross, BIBLE_TEXT } from './word.js?v=2';
import { makeTree } from './tree.js';

const END = 122, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const root = document.documentElement, wrap = $('#journey'), canvas = $('#view'), veil = $('#veil');
const q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lite = innerWidth < 760 || matchMedia('(pointer:coarse)').matches;
const chapters = $$('.ch').map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b, at: +el.dataset.at }));
const reach = () => wrap.offsetHeight - innerHeight;
const goTo = t => scrollTo({ top: wrap.offsetTop + reach() * t / END, behavior: 'instant' });
const read = () => clamp((scrollY - wrap.offsetTop) / reach()) * END;

// ---- 카메라 길: [t, 위치, 바라보는 곳, 화각] ----
const P1 = path([
  [0, 31, 27, 66, -4, 5.5, -14, 34], [5, 29, 25, 61, -4, 5.5, -13, 34], [13, 11, 6.2, 27, -1.0, 5.2, -2, 40], [18, 3.2, 1.9, 17, -1.0, 5.0, -2, 44], [21.5, 2.2, 1.8, 14.5, -.8, 4.3, -2, 44],
  [25.5, 0, 1.75, 3.6, 0, -.3, -5, 50], [28.5, 0, -.1, -2.6, 0, -1.7, -8, 54], [30.5, 0, -1.35, -6.0, 0, -1.6, -14, 56], [32.5, 0, -1.32, -9.4, 0, -1.45, -19, 54], [35, 0, -1.30, -14.6, 0, -1.5, -19.6, 50], [38, 0, -1.10, -17.18, 0, -1.76, -17.98, 44]]);
const P2 = path([[44.5, 0, .8, 31, 0, .8, 0, 46], [55, 0, .15, 14.5, 0, .15, 0, 46], [58, 0, .3, 13, 0, .3, 0, 46], [63.2, 0, 1.55, .9, 0, 1.55, -8, 52]]);
const P3 = path([
  [62.5, 0, 140, 66, 0, 146, -60, 46], [70, 0, 138.5, 40, 0, 141, -60, 46], [73.6, 0, 129, 22, 0, 120, -14, 48], [77.2, 0, 14, 17, 0, 3, 0, 46], [79.5, -.8, 1.25, 5.6, 0, .75, 0, 42],
  [84, -2.6, 2.0, 10.5, 0, 2.6, 0, 42], [89, -5, 2.5, 15.2, 0, 3.7, 0, 40], [93.5, -7, 2.3, 15.6, 0, 4.0, 0, 40], [99.5, -8, 3.4, 18, 0, 8, 0, 44]]);
const P4 = path([[98.5, -18, 12, 33, -2, 5, -8, 42], [102, -25, 19, 37, 1, 5, -14, 42], [107, -44, 36, 44, 16, 4, -34, 44], [112, 6, 46, 104, 0, 6, -30, 42], [118, 16, 70, 168, 0, 14, -60, 42], [122, 18, 74, 176, 0, 15, -60, 42]]);

const boot = async () => {
  const r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  r.toneMapping = T.ACESFilmicToneMapping; r.outputColorSpace = T.SRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
  const cam = new T.PerspectiveCamera(40, 1, .5, 4000);
  const rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 2 });
  const comp = new T.EffectComposer(r, rt), pass = new T.RenderPass(new T.Scene(), cam), bloom = new T.UnrealBloomPass(new T.Vector2(2, 2), .5, .6, 1);
  // 번지는 빛은 흐리므로 절반 크기로 그려도 차이가 없습니다
  const bs = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bs(w / 2, h / 2);
  comp.addPass(pass); comp.addPass(bloom); comp.addPass(new T.OutputPass());
  // 움직일 때는 기기에 맞춘 화질, 멈추면 화면이 낼 수 있는 가장 선명한 화질로 그립니다
  const fine = clamp(devicePixelRatio, 1.25, lite ? 2.5 : 2); let move = Math.min(fine, lite ? 1.75 : 1.5), ratio = move, W = 0, H = 0;
  const sharp = on => { const k = on ? fine : move, n = on || !lite ? 4 : 2; if (k === ratio && n === comp.renderTarget1.samples) return; ratio = k; for (const x of [comp.renderTarget1, comp.renderTarget2]) { x.samples = n; x.dispose(); } size(); };
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; r.setPixelRatio(ratio); r.setSize(W, H, false); comp.setPixelRatio(ratio); comp.setSize(W, H); };
  size(); addEventListener('resize', size);

  await Promise.all([['700 60px "Gowun Batang"', BIBLE_TEXT + '사랑은혜평안생명빛0123456789'], ['400 60px "Gowun Batang"', BIBLE_TEXT]].map(a => document.fonts.load(...a).catch(() => {})));
  const breath = () => new Promise(f => setTimeout(f));
  const church = await makeEntrance(); await breath();
  const city = makeCity({ lite, church }); await breath();
  const hall = makeHall({ floor: 0, at: new T.Vector3(0, -3, -7.05) }); city.scene.add(hall.group); await breath();
  const ink = makeCross({ lite }); await breath();
  const tree = makeTree({ lite });

  // 하늘은 맨 나중에, 건물과 산에 가려지지 않은 곳만 그립니다
  for (const s of [city.scene, tree.scene]) s.traverse(o => { if (o.material?.side === T.BackSide && !o.material.depthWrite) o.renderOrder = 6; });

  const A = new T.Vector3(), D = new T.Vector3(), aim = new T.Vector3();
  const setCam = (k, near, far) => { cam.position.set(k[0], k[1], k[2]); cam.up.set(0, 1, 0); aim.set(k[3], k[4], k[5]); cam.fov = k[6]; cam.near = near; cam.far = far; };
  let doorWas = -1, inWas = null;
  const door = (k, inside) => { if (k !== doorWas || inside !== inWas) { church.open(k); hall.group.visible = inside; doorWas = k; inWas = inside; r.shadowMap.needsUpdate = true; } };
  const frame = (t, time) => {
    const px = H * ratio, tall = W / H < .85; let shift = 0, look;
    if (t < 45) { // 동네 → 교회 → 계단 → 예배당 → 성경
      setCam(P1(Math.min(t, 38)), t < 24 ? .5 : .05, t < 31.5 ? 4000 : 60);
      if (t > 38) { // 성경의 한 글자 속으로, 거리를 배수로 줄이며 들어갑니다
        const s = ramp(t, 38, 45), e = s * s * (3 - 2 * s) * .35 + s * .65; A.copy(cam.position).sub(hall.center); const d0 = A.length(); A.normalize();
        const w = smooth(s, 0, .5); D.copy(A).lerp(hall.normal, w).normalize(); aim.copy(hall.center).lerp(hall.target, smooth(s, 0, .30));
        const d = Math.exp(lerp(Math.log(d0), Math.log(hall.inkR * .5), e)); cam.position.copy(aim).addScaledVector(D, d); cam.up.lerp(hall.up, w).normalize(); cam.near = Math.max(d * .05, .00002); cam.far = 40;
      }
      if (tall && t < 24) cam.fov *= lerp(1.18, 1.42, smooth(t, 0, 14));
      door(smooth(t, 26.8, 30), t > 20);
      city.update(time, { wave: 0, inside: smooth(t, 27, 31.5) }, px); hall.update(time, smooth(t, 38.6, 41));
      pass.scene = city.scene; shift = lerp(.13, .10, smooth(t, 10, 16)) * (1 - smooth(t, 22, 26)) + .13 * smooth(t, 35, 37.6) * (1 - smooth(t, 38.6, 42));
      look = [lerp(1.6, 1.0, smooth(t, 25, 31)), .30, .65, 1.0];
    } else if (t < 63.3) { // 글자 → 십자가
      setCam(P2(t), .1, 120); if (tall) cam.position.z *= lerp(1.28, 1, smooth(t, 58, 62));
      ink.update(time, t, px); pass.scene = ink.scene; shift = .17 * (1 - smooth(t, 57.5, 61)); look = [1.0, .42, .7, .9];
    } else if (t < 98.9) { // 하늘 → 나무
      setCam(P3(t), t > 77 ? .1 : 1, 3000);
      if (tall) { const k = smooth(t, 80, 88); D.copy(cam.position).sub(aim).multiplyScalar(1 + k * .45); cam.position.copy(aim).add(D); if (t > 79) cam.position.y = Math.max(cam.position.y, 1); }
      if (t < 73) cam.position.y += Math.sin(time * .3) * .5;
      tree.update(time, t, px); pass.scene = tree.scene; shift = .15 * smooth(t, 79, 85) * (1 - smooth(t, 95, 98)); look = [lerp(.92, 1.1, smooth(t, 90, 95)), lerp(.22, .6, smooth(t, 90, 96)), .6, 1.0];
    } else { // 이웃에게로
      setCam(P4(t), 1, 4000); if (tall) cam.fov *= 1.25; door(0, false);
      city.update(time, { wave: 1000 * Math.pow(ramp(t, 100, 118), 1.9) }, px); pass.scene = city.scene; shift = .10; look = [1.6, .45, .7, 1.0];
    }
    cam.aspect = W / H; cam.lookAt(aim);
    if (tall) cam.setViewOffset(W, H, 0, H * shift * 1.05, W, H); else cam.setViewOffset(W, H, -W * shift, 0, W, H);
    cam.updateProjectionMatrix();
    [r.toneMappingExposure, bloom.strength, bloom.radius, bloom.threshold] = look;
    // 장면이 바뀌는 순간은 잉크의 어둠, 십자가의 빛, 밤으로 덮습니다
    const v = t < 50 ? ['#0a0711', smooth(t, 43.7, 44.95) * (1 - smooth(t, 45, 47))] : t < 80 ? ['#fff3dc', smooth(t, 61.4, 63.25) * (1 - smooth(t, 63.4, 66.5))] : ['#0a0e36', smooth(t, 97.4, 98.85) * (1 - smooth(t, 98.95, 101))];
    veil.style.background = v[0]; veil.style.opacity = v[1];
    comp.render();
  };

  // ---- 움직임 ----
  let cur = read(), last = performance.now(), slow = 0, seen = true, busy = 0, rest = 0;
  const stops = chapters.map(c => c.at);
  const tick = now => {
    requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (play.on) { play.t += dt * (chapters.some(c => c.el.querySelector('blockquote') && play.t > c.at - 2 && play.t < c.at + 1.5) ? .55 : 1.9); play.t >= END ? (goTo(END), play(false)) : goTo(play.t); }
    if (!seen || document.hidden) return;
    let want = q.has('t') ? +q.get('t') : read();
    if (q.has('t')) cur = want;
    else if (still) cur = stops.reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a);
    else cur = Math.abs(want - cur) > 14 ? want : lerp(cur, want, 1 - Math.exp(-dt * 5.5));
    rest = Math.abs(want - cur) < .02 && !play.on ? rest + dt : 0; const on = rest > .3 || q.has('t'); if (on !== tick.on) { tick.on = on; sharp(on); busy = 0; }
    frame(cur, still ? 3 : now / 1000);
    // 느린 기기에서는 움직이는 동안만 해상도를 조금 낮춥니다
    if (!on && ++busy > 20) { slow = lerp(slow, dt, .06); if (slow > .045 && move > 1) { move = Math.max(1, move * .85); sharp(false); slow = 0; busy = 0; } }
  };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(wrap);
  frame(q.has('t') ? +q.get('t') : cur, 1); root.classList.add('ready');
  requestAnimationFrame(tick);
  window.__journey = { frame, pass, bloom, r, get ratio() { return ratio; }, get cur() { return cur; } };
};

// ---- 글자를 크게 쓰는 휴대폰에서도 겹치지 않게 ----
// 메뉴가 두 줄이 되면 한 줄에 맞추고, 메뉴의 실제 높이를 잰 뒤, 글이 메뉴에 닿으면 그 장면의 글자만 조금씩 줄입니다
const head = $('body > header'), stage = $('.stage');
const fit = () => {
  const menu = head.querySelector('nav'), rows = () => menu.offsetHeight > menu.firstElementChild.offsetHeight * 1.5;
  head.style.removeProperty('--nk');
  for (let k = .95; rows() && k > .63; k -= .05) head.style.setProperty('--nk', k.toFixed(2));
  root.style.setProperty('--hh', head.offsetHeight + 'px');
  const flat = root.classList.contains('flat');
  for (const { el } of chapters) {
    el.style.removeProperty('--k');
    if (flat) continue;
    const room = stage.clientHeight - parseFloat(getComputedStyle(el).bottom) - head.offsetHeight - 12;
    for (let k = .95; el.offsetHeight > room && k > .58; k -= .05) el.style.setProperty('--k', k.toFixed(2));
  }
};
fit(); document.fonts.ready.then(fit);
{ const ro = new ResizeObserver(fit); [head, stage, $('.ch .next')].forEach(e => ro.observe(e)); }

// ---- 글과 단추 ----
const dots = $$('#steps a'), btn = $('#play');
const words = () => {
  const t = q.has('t') ? +q.get('t') : read(); let on = 0;
  chapters.forEach((c, i) => {
    const k = Math.min(c.a <= 0 ? 1 : smooth(t, c.a, c.a + 1), c.b >= END ? 1 : 1 - smooth(t, c.b - 1, c.b));
    c.el.style.opacity = k; c.el.style.visibility = k > .01 ? 'visible' : 'hidden'; c.el.style.transform = k === 1 ? 'none' : `translateY(${Math.round((1 - k) * (t < c.at ? 26 : -26))}px)`;
    if (t >= c.a - 1) on = i;
  });
  dots.forEach((d, i) => i === on ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'));
  root.classList.toggle('past', scrollY > wrap.offsetTop + reach() + innerHeight * .8);
  btn.hidden = on === 0 && !play.on;
  root.classList.toggle('bright', t > 62.4 && t < 91.5);
};
const play = on => { play.on = on; if (on) { if (read() > END - 2) goTo(0); play.t = read(); } btn.textContent = on ? '멈추기' : '이어서 보기'; words(); };
btn.onclick = () => play(!play.on);
$('#start').onclick = () => play(true);
['wheel', 'touchmove', 'keydown'].forEach(e => addEventListener(e, x => { if (play.on && x.key !== 'Tab' && x.target !== btn) play(false); }, { passive: true }));
dots.forEach((d, i) => { d.onclick = e => { e.preventDefault(); play(false); goTo(chapters[i].at); }; });
addEventListener('scroll', words, { passive: true }); addEventListener('resize', words);
words();
boot().catch(e => { console.error(e); root.classList.add('flat'); fit(); });
