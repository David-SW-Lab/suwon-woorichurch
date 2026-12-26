// 구름 위의 하늘, 그리고 언덕에서 자라는 나무. 한 공간에서 구름을 지나 내려옵니다
import * as T from './lib/three.js';
import { NOISE, rng, canvasTex, ridges, smooth, ramp, lerp, clamp } from './kit.js';

export const DECK = 130; // 구름 높이

// 시간에 따른 하늘빛: [시점, 하늘 꼭대기, 하늘 중간, 지평선, 햇빛, 그늘빛, 해 높이]
const C = s => new T.Color(s);
const SKY = [
  [60, C('#3b78d0'), C('#efb98e'), C('#ffd596'), C('#ffcb85').multiplyScalar(1.7), C('#8497dc'), .15],
  [73, C('#3f82d8'), C('#a9cbec'), C('#ffe3b4'), C('#ffdca6').multiplyScalar(1.7), C('#8ba2e0'), .22],
  [80, C('#4a8fdd'), C('#b9dcf2'), C('#f6f0dc'), C('#fff0d2').multiplyScalar(1.75), C('#9db8dc'), .42],
  [88, C('#4b86d2'), C('#c6d9e6'), C('#ffe7bd'), C('#ffe4b4').multiplyScalar(1.6), C('#98aed4'), .32],
  [93, C('#2a2f7e'), C('#a0689a'), C('#ff9f5c'), C('#ff9a50').multiplyScalar(1.1), C('#5c5c9c'), .05],
  [97, C('#070830'), C('#151a55'), C('#26396e'), C('#3a4488').multiplyScalar(.35), C('#232a62'), -.10],
];

export function makeTree({ lite }) {
  const scene = new T.Scene();
  const U = {
    uTime: { value: 0 }, uTop: { value: new T.Color() }, uMid: { value: new T.Color() }, uHor: { value: new T.Color() },
    uSun: { value: new T.Color() }, uAmb: { value: new T.Color() }, uL: { value: new T.Vector3(0, .3, -1) },
    uGrow: { value: 0 }, uNight: { value: 0 }, uFly: { value: 0 }, uCloud: { value: 1 }, uFruit: { value: 0 },
  };
  const VS = 'varying vec3 w,n;varying vec2 vU;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*q;}';
  const LIT = `uniform vec3 uSun,uAmb,uHor,uL;vec3 lit(vec3 a,vec3 n,float s){return a*(uAmb*(.62+.38*n.y)+uSun*max(dot(n,uL),0.)*s);}
    vec3 haze(vec3 c,vec3 w){float d=length(cameraPosition-w);return mix(c,uHor,1.-exp(-d*.0028));}`;

  // ---- 하늘 ----
  const sky = new T.Mesh(new T.SphereGeometry(1800, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 uTop,uMid,uHor,uSun,uL;uniform float uTime,uNight,uCloud;${NOISE}
    void main(){vec3 n=normalize(d);float h=n.y;
      vec3 c=mix(uHor,uMid,smoothstep(-.02,.20,h));c=mix(c,uTop,smoothstep(.12,.75,h));
      float s=max(dot(n,normalize(uL)),0.);
      c+=uSun*(pow(s,6.)*.10+pow(s,48.)*.26+pow(s,900.)*3.5)*(1.-uNight);
      vec2 p=n.xz/(max(h,.0)+.22);float f=fbm(p*1.6+vec2(uTime*.006,0.)),g=fbm(p*4.+f*2.);
      float cl=smoothstep(.52,.80,f*.75+g*.32)*smoothstep(.03,.25,h);
      c=mix(c,mix(uHor,uSun*.62+uMid*.45,.65),cl*.62*(1.-uNight*.85));
      vec3 q=n*190.;vec3 id=floor(q);float st=step(.9968,hash(id.xy+id.z*17.))*smoothstep(.5,.1,length(fract(q)-.5));
      c+=st*uNight*smoothstep(.05,.3,h)*vec3(.9,.95,1.2);
      gl_FragColor=vec4(c,1.);}`,
  }));
  scene.add(sky);
  scene.add(ridges([[900, 210, '#5f7fa6'], [660, 120, '#47687a'], [430, 62, '#3a5a4a']], U, [.60, .40, .18]));

  // ---- 구름바다 ----
  const puff = canvasTex(512, 512, (c, cv) => {
    // 빛을 받는 윗면(r)과 농도(a)를 함께 그립니다
    const R = rng(11), N = 128, im = c.createImageData(512, 512), blobs = [];
    for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * .30; blobs.push([.5 + Math.cos(a) * r * 1.25, .54 + Math.sin(a) * r * .72, .055 + R() * .105 * (1 - r)]); }
    const nz = []; for (let i = 0; i < N * N; i++) nz.push(R());
    const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a, b) => nz[((b % N) + N) % N * N + ((a % N) + N) % N]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v); };
    const fb = (x, y) => vn(x, y) * .5 + vn(x * 2.1, y * 2.1) * .27 + vn(x * 4.3, y * 4.3) * .15 + vn(x * 8.7, y * 8.7) * .08;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const e = fb(x / 34, y / 34) - .5, X = x / 512 + e * .085, Y = y / 512 + (fb(x / 34 + 40, y / 34 + 9) - .5) * .085;
      let den = 0, li = 0, wt = 0;
      for (const [a, b, r] of blobs) { const dx = (X - a) / r, dy = (Y - b) / r, q = dx * dx + dy * dy; if (q < 1) { const h = Math.sqrt(1 - q); den += h * .62; const ww = h * h * h + .01; li += (-dy * .72 + h * .38 - dx * .14) * ww; wt += ww; } }
      const k = (y * 512 + x) * 4, a = clamp(den - .10 + e * .6), l = clamp(.46 + (wt ? li / wt : 0) * .52 + e * .35);
      im.data[k] = im.data[k + 1] = im.data[k + 2] = l * 255; im.data[k + 3] = 255 * a * a * (3 - 2 * a) * smooth(Math.hypot(x - 256, y - 256), 256, 190);
    }
    c.putImageData(im, 0, 0);
  }, false);
  const R = rng(5), cl = [];
  for (let i = 0; i < (lite ? 340 : 760); i++) {
    const a = R() * 6.283, r = 16 + Math.pow(R(), .62) * 620;
    cl.push([Math.cos(a) * r, DECK - 9 + (R() - .5) * 13 + (R() < .10 ? 9 + R() * 16 : 0), Math.sin(a) * r, 34 + R() * 40 + r * .085, R()]);
  }
  for (let i = 0; i < 26; i++) cl.push([(R() - .5) * 40, DECK - 14 - R() * 26, 30 + (R() - .5) * 40, 30 + R() * 16, R()]); // 내려올 때 지나는 구름
  cl.sort((a, b) => Math.hypot(b[0], b[2] - 46) - Math.hypot(a[0], a[2] - 46));
  const quad = new T.PlaneGeometry(1, 1);
  const cg = new T.InstancedBufferGeometry(); cg.index = quad.index; cg.setAttribute('position', quad.attributes.position); cg.setAttribute('uv', quad.attributes.uv);
  cg.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(cl.flatMap(c => c.slice(0, 3))), 3));
  cg.setAttribute('iS', new T.InstancedBufferAttribute(new Float32Array(cl.flatMap(c => c.slice(3))), 2)); cg.instanceCount = cl.length;
  const clouds = new T.Mesh(cg, new T.ShaderMaterial({
    uniforms: { ...U, uMap: { value: puff } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 iP;attribute vec2 iS;uniform float uTime;varying vec2 vU;varying float vD,vR,vH;
    void main(){vU=uv;if(iS.y>.5)vU.x=1.-vU.x;vR=iS.y;vec3 p=iP;p.x+=sin(uTime*.03+iS.y*20.)*5.;p.y+=sin(uTime*.11+iS.y*40.)*.8;
      vec4 m=viewMatrix*vec4(p,1.);float a=(iS.y-.5)*.5;vec2 q=position.xy*vec2(1.28,.78)*iS.x;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;m.xy+=q;vD=-m.z;vH=p.y;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform sampler2D uMap;uniform vec3 uSun,uAmb,uHor,uMid;uniform float uCloud;varying vec2 vU;varying float vD,vR,vH;
    void main(){vec4 t=texture2D(uMap,vU);float l=t.r;vec3 c=mix(uAmb*.62,uSun*.44+uHor*.22,smoothstep(.20,.92,l));
      c=mix(c,uHor*.96,(1.-exp(-vD*.0022))*.70);
      float a=t.a*uCloud*smoothstep(3.,26.,vD);gl_FragColor=vec4(c,a*.94);}`,
  }));
  clouds.frustumCulled = false; clouds.renderOrder = 5; scene.add(clouds);

  // ---- 비둘기 ----
  const bird = (() => {
    const p = [], a = [], tri = (...v) => v.forEach(q => { p.push(q[0], q[1], q[2]); a.push(q[3] || 0); });
    for (const s of [-1, 1]) {
      tri([0, 0, -.16], [0, 0, .16], [s * .42, 0, -.02, 1]); tri([0, 0, -.16], [s * .42, 0, -.02, 1], [s * .40, 0, -.13, 1]);
      tri([s * .42, 0, -.02, 1], [s * .95, 0, .16, 2], [s * .40, 0, -.13, 1]);
      tri([0, .05, -.42], [s * .075, 0, -.1], [0, .07, .05]); tri([0, .07, .05], [s * .075, 0, -.1], [0, 0, .34]);
      tri([0, 0, .26], [s * .12, 0, .60], [0, 0, .56]);
    }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(a, 1));
    const n = 11, f = []; for (let i = 0; i < n; i++) f.push(R() * 6.28, (R() - .5) * 12, R());
    g.setAttribute('iF', new T.InstancedBufferAttribute(new Float32Array(f), 3)); g.instanceCount = n;
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: U, side: T.DoubleSide,
      vertexShader: `attribute float aW;attribute vec3 iF;uniform float uTime;varying float k;
      void main(){float t=uTime*(7.+iF.z*2.)+iF.x*9.;float glide=smoothstep(-.2,.5,sin(uTime*.5+iF.x*5.));float fl=sin(t)*mix(.75,.12,glide)+.16;
        vec3 p=position;float s=abs(p.x);p.y+=s*fl*(aW>0.?1.:0.)+max(aW-1.,0.)*sin(t-.9)*.2*(1.-glide);
        float a=iF.x+uTime*.055*(.8+iF.z*.4);float r=30.+iF.y;float bank=.25;p.xy=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*p.xy;
        float c=cos(a),q=sin(a);p=vec3(p.x*c+p.z*q,p.y,-p.x*q+p.z*c)*1.7;
        p+=vec3(-c*r,${DECK + 13}.+iF.y*.5+sin(a*2.+iF.x)*2.,q*r-28.);k=.75+.25*sin(t);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'uniform vec3 uSun,uAmb;varying float k;void main(){gl_FragColor=vec4(uAmb*.45+uSun*.62*k,1.);}',
    }));
    m.frustumCulled = false; scene.add(m); return m;
  })();

  // ---- 언덕 ----
  const hillY = (x, z) => { const r = Math.hypot(x, z); return -.0016 * r * r / (1 + r * .012) + Math.sin(x * .11 + 1) * Math.cos(z * .09) * .5 * Math.min(1, r / 14) + Math.sin(x * .031) * Math.sin(z * .027 + 2) * 4 * smooth(r, 20, 120); };
  const hv = [], hi = [], RN = 90, AN = 120;
  for (let i = 0; i <= RN; i++) for (let j = 0; j <= AN; j++) { const r = Math.pow(i / RN, 2.2) * 460, a = j / AN * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; hv.push(x, hillY(x, z), z); if (i < RN && j < AN) { const k = i * (AN + 1) + j, q = k + AN + 1; hi.push(k, k + 1, q, k + 1, q + 1, q); } }
  const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(hv, 3)); hg.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(hv.length / 3 * 2), 2)); hg.setIndex(hi); hg.computeVertexNormals();
  const SHADE = `uniform float uGrow;float shade(vec2 p){vec2 s=p-uL.xz*vec2(-3.4);float r=length(s*vec2(1.,.82));return 1.-.62*smoothstep(5.8,1.6,r)*smoothstep(.3,.9,uGrow)*smoothstep(-.05,.12,uL.y);}`;
  scene.add(new T.Mesh(hg, new T.ShaderMaterial({
    uniforms: U, side: T.DoubleSide, vertexShader: VS,
    fragmentShader: `varying vec3 w,n;${LIT}${NOISE}${SHADE}
    void main(){float a=fbm(w.xz*.10),b=noise(w.xz*2.6);vec3 g=mix(vec3(.070,.150,.030),vec3(.205,.265,.060),a);g=mix(g,vec3(.30,.27,.09),smoothstep(.55,.8,fbm(w.xz*.05+7.))*.6);g*=.72+.5*b;
      float soil=smoothstep(1.25,.25,length(w.xz)+b*.4);g=mix(g,vec3(.10,.055,.030)*(.7+.6*noise(w.xz*14.)),soil);
      gl_FragColor=vec4(haze(lit(g,normalize(n),.62)*shade(w.xz),w),1.);}`,
  })));

  // 풀
  const gn = lite ? 14000 : 46000, gp = [];
  for (let i = 0; i < gn; i++) { const r = .55 + Math.pow(R(), .62) * 27, a = R() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r; gp.push(x, hillY(x, z), z, R()); }
  const bg = new T.InstancedBufferGeometry();
  bg.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.32, .5, 0, .32, .5, 0, 0, 1, 0], 3)); bg.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  bg.setAttribute('iG', new T.InstancedBufferAttribute(new Float32Array(gp), 4)); bg.instanceCount = gn;
  const grass = new T.Mesh(bg, new T.ShaderMaterial({
    uniforms: U, side: T.DoubleSide,
    vertexShader: `attribute vec4 iG;uniform float uTime;varying vec3 w;varying float h,s;
    void main(){h=position.y;s=iG.w;float a=s*40.;float H=(.16+.26*fract(s*13.7))*(1.+smoothstep(4.,22.,length(iG.xz))*.7);
      vec3 p=vec3(position.x*.032*(1.+length(iG.xz)*.07),position.y*H,0.);float wind=sin(uTime*1.3+iG.x*.5+iG.z*.35)*.5+sin(uTime*2.7+iG.x*1.9)*.2;
      p.z+=h*h*(.10+.10*fract(s*7.1)+wind*.07);float c=cos(a),q=sin(a);p=vec3(p.x*c+p.z*q,p.y,-p.x*q+p.z*c);p.x+=h*h*wind*.05;
      w=p+iG.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 w;varying float h,s;${LIT}${SHADE}
    void main(){vec3 g=mix(vec3(.055,.120,.022),mix(vec3(.24,.36,.07),vec3(.42,.40,.13),fract(s*5.3)),h);
      vec3 V=normalize(w-cameraPosition);float back=pow(max(dot(V,uL),0.),3.);
      vec3 c=g*(uAmb*.72+uSun*(.44+back*1.2*h));gl_FragColor=vec4(haze(c*shade(w.xz),w),1.);}`,
  }));
  grass.frustumCulled = false; scene.add(grass);

  // ---- 나무 ----
  const TV = [], TN = [], TC = [], TB = [], TI = [], tips = [];
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const tube = (pts, r0, r1, b0, b1, seg, flare) => {
    const base = TV.length / 3; let ref = v3(1, 0, 0);
    pts.forEach((p, i) => {
      const t = i / (pts.length - 1), dir = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize();
      const s = ref.clone().addScaledVector(dir, -ref.dot(dir)).normalize(), q = dir.clone().cross(s); ref = s;
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2; let r = lerp(r0, r1, Math.pow(t, .8));
        if (flare) r *= 1 + Math.pow(1 - t, 7) * (1.0 + .55 * Math.cos(a * 5)) + .05 * Math.cos(a * 7 + t * 5);
        const n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(q, Math.sin(a));
        TV.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); TN.push(n.x, n.y, n.z); TC.push(p.x, p.y, p.z); TB.push(lerp(b0, b1, t), t * 6 + b0 * 9, k / seg);
        if (i < pts.length - 1 && k < seg) { const m = base + i * (seg + 1) + k, z = m + seg + 1; TI.push(m, m + 1, z, m + 1, z + 1, z); }
      }
    });
  };
  const branch = (p, dir, len, r, lvl, b0) => {
    const n = lvl ? 5 : 11, pts = [p.clone()], d = dir.clone();
    for (let i = 1; i <= n; i++) { d.add(v3((R() - .5) * .42, lvl > 1 ? .05 : .03, (R() - .5) * .42).multiplyScalar(lvl ? .8 : .36)).normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / n)); }
    const b1 = b0 + [.26, .15, .11, .09, .07][lvl], r1 = lvl === 4 ? r * .35 : r * .62;
    tube(pts, r, r1, b0, b1, lvl ? Math.max(4, 9 - lvl * 1.5 | 0) : 18, !lvl);
    if (lvl >= 3) for (let i = 2; i <= n; i++) tips.push([pts[i], lerp(b0, b1, i / n), d.clone()]);
    if (lvl === 4) return;
    const kids = [5, 4, 3, 3][lvl], off = R() * 6.28;
    for (let k = 0; k < kids; k++) {
      const end = k < (lvl ? 2 : 3), at = end ? n : Math.round(lerp(n * .5, n - 1, R())), a = off + k * 2.4 + R() * .5;
      const sp = lvl ? .72 + R() * .3 : .62 + R() * .38, side = v3(1, 0, 0); if (Math.abs(d.x) > .8) side.set(0, 0, 1);
      const s = side.addScaledVector(d, -side.dot(d)).normalize(), q = d.clone().cross(s);
      const nd = d.clone().multiplyScalar(Math.cos(sp)).addScaledVector(s, Math.sin(sp) * Math.cos(a)).addScaledVector(q, Math.sin(sp) * Math.sin(a)); nd.y += .10; nd.normalize();
      branch(pts[at], nd, len * ([.80, .74, .70, .64][lvl]) * (.85 + R() * .3), r1 * (end ? .82 : .62), lvl + 1, lerp(b0, b1, at / n));
    }
  };
  branch(v3(0, -.12, 0), v3(.05, 1, .02), 2.7, .27, 0, .03);
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.Float32BufferAttribute(TV, 3)); tg.setAttribute('normal', new T.Float32BufferAttribute(TN, 3)); tg.setAttribute('aC', new T.Float32BufferAttribute(TC, 3)); tg.setAttribute('aB', new T.Float32BufferAttribute(TB, 3)); tg.setIndex(TI);
  const SWAY = 'vec3 sway(vec3 p,float t){float k=smoothstep(1.2,7.,p.y);return vec3(sin(t*.8+p.y*.4)*.05+sin(t*1.9+p.x)*.018,0.,cos(t*.7+p.x*.3)*.04)*k;}';
  const wood = new T.Mesh(tg, new T.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 aC,aB;uniform float uGrow,uTime;varying vec3 w,n;varying vec2 u;${SWAY}
    void main(){float g=uGrow*1.02;float k=clamp((g-aB.x)*3.2,0.,1.);k=k*(2.-k)*mix(.55,1.,uGrow);vec3 p=mix(aC,position,k);p+=sway(p,uTime);w=p;n=normal;u=aB.yz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(aB.x>g)gl_Position=vec4(0.,0.,2.,0.);}`,
    fragmentShader: `varying vec3 w,n;varying vec2 u;${LIT}${NOISE}
    void main(){float r=noise(vec2(u.y*26.,w.y*2.4)),f=noise(vec2(u.y*70.,w.y*9.));float cr=smoothstep(.30,.55,r);vec3 c=mix(vec3(.050,.032,.022),vec3(.235,.165,.115),cr*.75+f*.25);
      vec3 N=normalize(n+vec3((r-.5)*.5,0.,(f-.5)*.4));gl_FragColor=vec4(haze(lit(c,N,1.05)*mix(.55,1.,smoothstep(6.5,2.,w.y)),w),1.);}`,
  }));
  wood.frustumCulled = false; scene.add(wood);
  const top = tips.reduce((m, t) => Math.max(m, t[0].y), 0), mid = tips.reduce((m, t) => m.add(t[0]), v3(0, 0, 0)).multiplyScalar(1 / tips.length);

  // 잎
  const leafG = new T.InstancedBufferGeometry();
  leafG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.30, .38, .05, .30, .38, .05, -.24, .72, .06, .24, .72, .06, 0, 1.08, -.04, 0, .5, -.02], 3));
  leafG.setIndex([0, 6, 1, 0, 2, 6, 1, 6, 3, 2, 4, 6, 3, 6, 5, 4, 5, 6]);
  const ln = lite ? 9000 : 24000, l1 = [], l2 = [];
  for (let i = 0; i < ln; i++) {
    const [p, b, d] = tips[Math.floor(R() * tips.length)], j = .30;
    l1.push(p.x + (R() - .5) * j, p.y + (R() - .5) * j, p.z + (R() - .5) * j, b * .92 + .05 + R() * .05);
    l2.push(R() * 6.28, (R() - .25) * 1.6, .13 + R() * .12, R());
  }
  leafG.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(l1), 4)); leafG.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(l2), 4)); leafG.instanceCount = ln;
  const leaves = new T.Mesh(leafG, new T.ShaderMaterial({
    uniforms: { ...U, uMidP: { value: mid } }, side: T.DoubleSide,
    vertexShader: `attribute vec4 iA,iB;uniform float uGrow,uTime;uniform vec3 uMidP;varying vec3 w,n;varying float r,ao,e;${SWAY}
    void main(){float g=smoothstep(0.,1.,clamp((uGrow*1.1-iA.w)*7.,0.,1.));vec3 p=position*iB.z*g;
      float fl=sin(uTime*2.6+iB.w*60.+iA.x*2.)*.16;float a=iB.y+fl,c=cos(a),s=sin(a);p.yz=mat2(c,s,-s,c)*p.yz;c=cos(iB.x);s=sin(iB.x);p.xz=mat2(c,s,-s,c)*p.xz;
      vec3 o=iA.xyz-uMidP;n=normalize(o*vec3(1.,1.2,1.)+vec3(0.,.6,0.)+p*3.);ao=smoothstep(.4,3.4,length(o))*.7+.3*smoothstep(-2.,2.4,o.y);r=iB.w;e=position.y;
      w=p+iA.xyz+sway(iA.xyz,uTime);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 w,n;varying float r,ao,e;${LIT}
    void main(){vec3 c=mix(vec3(.060,.165,.030),vec3(.215,.355,.065),r);c=mix(c,vec3(.40,.42,.09),step(.90,r)*.8);
      vec3 V=normalize(w-cameraPosition);float tr=pow(max(dot(V,uL),0.),2.);
      vec3 N=normalize(n);vec3 o=c*(uAmb*(.55+.35*N.y)+uSun*(max(dot(N,uL),0.)*.85+tr*.85*vec3(1.1,1.,.5)+.10))*mix(.38,1.08,ao);
      gl_FragColor=vec4(haze(o,w),1.);}`,
  }));
  leaves.frustumCulled = false; scene.add(leaves);

  // 열매. 해가 지면 등불처럼 빛나고, 하나씩 떠올라 이웃에게로 갑니다
  const fg = new T.InstancedBufferGeometry(), sp = new T.SphereGeometry(1, 18, 14); fg.index = sp.index; fg.setAttribute('position', sp.attributes.position); fg.setAttribute('normal', sp.attributes.normal);
  const outer = tips.filter(t => t[0].clone().sub(mid).length() > 1.7 && t[0].y > 2.3), fn = lite ? 54 : 84, f1 = [], f2 = [];
  for (let i = 0; i < fn; i++) { const [p] = outer[Math.floor((i + R() * .8) / fn * outer.length) % outer.length], o = p.clone().sub(mid).normalize(); f1.push(p.x + o.x * .16, p.y - .20, p.z + o.z * .16, R()); f2.push(R(), R(), R()); }
  fg.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(f1), 4)); fg.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(f2), 3)); fg.instanceCount = fn;
  const fruit = new T.Mesh(fg, new T.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec4 iA;attribute vec3 iB;uniform float uFruit,uTime,uFly;varying vec3 w,n,l;varying float r;${SWAY}
    void main(){float g=smoothstep(0.,1.,clamp(uFruit*1.7-iA.w*.7,0.,1.));float s=(.105+.045*iB.x)*g;r=iB.y;l=position;
      vec3 q=position;q.y*=.90;q.y-=.16*exp(-dot(q.xz,q.xz)*14.)*step(0.,q.y);n=normal;
      vec3 p=iA.xyz+sway(iA.xyz,uTime)*1.4;float f=smoothstep(0.,1.,clamp(uFly*1.9-iA.w*.9,0.,1.));
      vec3 dir=normalize(vec3(iA.x*.5+(iB.x-.5)*3.,0.,iA.z*.5+(iB.z-.3)*4.));
      p+=dir*f*f*24.*(.5+iB.y)+vec3(sin(uTime*.8+iB.x*20.)*.5*f,f*(3.+iB.z*9.)+sin(uTime+iB.y*20.)*.25*f,cos(uTime*.7+iB.z*20.)*.5*f);
      w=p+q*s*(1.-.35*f);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 w,n,l;varying float r;uniform float uNight;${LIT}
    void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);vec3 c=mix(vec3(.86,.20,.030),vec3(.98,.40,.045),r);c=mix(c,vec3(.28,.30,.05),smoothstep(.90,.99,l.y));
      vec3 H=normalize(uL+V);vec3 o=lit(c,N,1.)+uSun*pow(max(dot(N,H),0.),60.)*.7+c*.08+uAmb*pow(1.-max(dot(N,V),0.),3.)*.35;
      o=mix(o,vec3(2.5,.92,.20)*(.45+.6*pow(max(dot(N,V),0.),1.5)),uNight);gl_FragColor=vec4(o,1.);}`,
  }));
  fruit.frustumCulled = false; scene.add(fruit);

  // 하늘에서 내려와 땅에 심기는 빛의 씨앗
  const gl = canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.10, 'rgba(255,240,210,.95)'); g.addColorStop(.3, 'rgba(255,200,120,.25)'); g.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const seedG = new T.BufferGeometry(); seedG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3));
  const seedM = new T.ShaderMaterial({
    uniforms: { uMap: { value: gl }, uH: { value: 900 }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'uniform float uH;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(uH*1.5/-m.z,8.,420.);}',
    fragmentShader: 'uniform sampler2D uMap;uniform float k;void main(){vec4 t=texture2D(uMap,gl_PointCoord);gl_FragColor=vec4(vec3(2.6,1.9,1.05)*t.rgb*t.a*k,1.);}',
  });
  const seed = new T.Points(seedG, seedM); seed.frustumCulled = false; seed.renderOrder = 9; scene.add(seed);

  const keys = SKY.map(k => k[0]);
  return {
    scene, seed: seed.position, top,
    update(time, t, h) {
      U.uTime.value = time;
      let i = 0; while (i < keys.length - 2 && t > keys[i + 1]) i++;
      const s = smooth(t, keys[i], keys[i + 1]), a = SKY[i], b = SKY[i + 1];
      ['uTop', 'uMid', 'uHor', 'uSun', 'uAmb'].forEach((k, n) => U[k].value.lerpColors(a[n + 1], b[n + 1], s));
      const el = lerp(a[6], b[6], s), az = lerp(0, .95, smooth(t, 74, 80)); // 나무 앞에서는 해가 옆에서 비춥니다
      U.uL.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
      if (t > 74) { const k = smooth(t, 74, 80); U.uL.value.z = lerp(U.uL.value.z, .45, k); U.uL.value.normalize(); }
      U.uGrow.value = smooth(t, 78.6, 87.5) * .75 + ramp(t, 78.6, 87.5) * .25; U.uFruit.value = ramp(t, 85.5, 89.5);
      U.uNight.value = smooth(t, 91.6, 95.5); U.uFly.value = ramp(t, 94, 100); U.uCloud.value = 1 - smooth(t, 75.5, 77.5);
      clouds.visible = t < 77.6; bird.visible = t < 77; const low = t > 73; wood.visible = leaves.visible = t > 78; fruit.visible = t > 85; grass.visible = low;
      // 씨앗의 길
      const f = smooth(t, 70, 78.2);
      seed.position.set(Math.sin(f * 9) * 1.2 * (1 - f), lerp(DECK + 6.5, .05, f), lerp(8, 0, smooth(t, 70, 77)));
      seedM.uniforms.k.value = smooth(t, 66.5, 69.5) * (1 - smooth(t, 78.4, 80)); seedM.uniforms.uH.value = h; seed.visible = seedM.uniforms.k.value > 0;
    },
  };
}
