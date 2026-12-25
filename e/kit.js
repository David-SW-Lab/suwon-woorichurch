// 여러 장면이 함께 쓰는 작은 도구들
import * as T from './lib/three.js';

export const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
`;

export const rng = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (t, a, b) => { const x = ramp(t, a, b); return x * x * (3 - 2 * x); };

export const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), c);
  const t = new T.CanvasTexture(c);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// 카메라 길: [시점, 위치 x y z, 바라보는 곳 x y z, 화각] 을 부드럽게 잇습니다
export const path = keys => t => {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], p = keys[i - 1] || a, q = keys[i + 2] || b;
  const d = b[0] - a[0], s = clamp((t - a[0]) / d), s2 = s * s, s3 = s2 * s;
  return a.slice(1).map((v, k) => {
    k++;
    // 앞뒤 구간의 기울기가 반대면 멈춰서, 지나쳤다 돌아오지 않게 합니다
    const slope = (x, y) => (y[k] - x[k]) / ((y[0] - x[0]) || 1);
    const tan = (l, m, r) => { const u = slope(l, m), w = slope(m, r); return u * w <= 0 ? 0 : 2 * u * w / (u + w); };
    const m0 = p === a ? 0 : tan(p, a, b), m1 = q === b ? 0 : tan(a, b, q);
    return (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * d * m0 + (-2 * s3 + 3 * s2) * b[k] + (s3 - s2) * d * m1;
  });
};

// 멀리 겹쳐 보이는 산줄기
export const ridges = (rows, uniforms, haze) => {
  const g = new T.Group();
  rows.forEach(([r, h, color], k) => {
    const N = 360, v = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2;
      const y = h * (.42 + .30 * Math.sin(a * 3 + k * 2.1) + .16 * Math.sin(a * 7 + k) + .08 * Math.sin(a * 17 + k * 4) + .035 * Math.sin(a * 41 + k) + .018 * Math.sin(a * 97));
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      v.push(x, -60, z, x, Math.max(6, y), z);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const b = new T.BufferGeometry();
    b.setAttribute('position', new T.Float32BufferAttribute(v, 3)); b.setIndex(idx);
    const m = haze
      ? new T.ShaderMaterial({
        side: T.DoubleSide, uniforms: { ...uniforms, uC: { value: new T.Color(color) }, uK: { value: haze[k] } },
        vertexShader: 'varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying float y;uniform vec3 uC,uHor,uAmb;uniform float uK;void main(){float k=clamp(uK+.35*exp(-max(y,0.)/${(h * .3).toFixed(1)}),0.,1.);gl_FragColor=vec4(mix(uC*uAmb*1.4,uHor,k),1.);}`,
      })
      : new T.MeshBasicMaterial({ color, side: T.DoubleSide });
    g.add(new T.Mesh(b, m));
  });
  return g;
};
