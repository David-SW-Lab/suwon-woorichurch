// 밤의 동네와 교회 건물. 처음과 마지막 장면에 씁니다. 단위는 미터, 교회 문이 원점입니다.
import * as T from './lib/three.js';
import { NOISE, rng, canvasTex, ridges } from './kit.js';

const PX = 52, PZ = 38, BW = 44, BD = 30, CZ = -14; // 블록 간격, 블록 크기, 교회 블록의 중심 z

export function makeCity({ lite, church }) {
  const scene = new T.Scene();
  const R = rng(7);
  const U = {
    uTime: { value: 0 }, uWave: { value: 0 }, uBase: { value: .07 },
    uFog: { value: new T.Color('#151a52') }, uDens: { value: .0017 },
  };

  // ---- 하늘 ----
  scene.add(new T.Mesh(new T.SphereGeometry(2600, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float uTime;${NOISE}
    void main(){vec3 n=normalize(d);float h=n.y;
      vec3 c=mix(vec3(.030,.085,.150),vec3(.012,.014,.085),smoothstep(-.02,.30,h));
      c=mix(c,vec3(.004,.004,.030),smoothstep(.25,.9,h));
      c+=vec3(.42,.20,.075)*exp(-max(h,0.)*17.)*(.35+.65*smoothstep(.9,-.6,n.z+n.x*.4))*.55;
      vec2 p=n.xz/(h+.25)*2.2;float cl=smoothstep(.5,.85,fbm(p+vec2(uTime*.004,0.)));
      c+=cl*vec3(.022,.026,.075)*smoothstep(.02,.2,h);
      vec3 q=n*210.;vec3 id=floor(q);float s=hash(id.xy+id.z*17.);
      float st=step(.9972,s)*smoothstep(.5,.1,length(fract(q)-.5))*smoothstep(.08,.35,h);
      c+=st*(.5+.5*sin(uTime*1.3+s*900.))*vec3(.8,.85,1.)*.9;
      gl_FragColor=vec4(c,1.);}`,
  })));
  scene.add(ridges([[1500, 150, '#0a1030'], [1150, 95, '#070b24']], U));

  // ---- 땅과 길 ----
  const ground = new T.Mesh(new T.PlaneGeometry(4200, 4200).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 w;uniform vec3 uFog;uniform float uDens,uWave;${NOISE}
    void main(){vec2 p=w.xz;if(abs(p.x)<1.3&&p.y<-.4&&p.y>-7.)discard;vec2 P=vec2(${PX}.,${PZ}.);vec2 c=p-vec2(0.,${CZ}.);
      vec2 id=floor(c/P+.5);vec2 q=c-id*P;            // 블록 중심 기준
      vec2 e=abs(q)-vec2(${BW / 2}.,${BD / 2}.);       // 양수면 길
      float road=smoothstep(-.1,.1,max(e.x,e.y));
      float plaza=step(abs(id.x),.5)*step(abs(id.y-1.),.5);
      float g=fbm(p*.7);float fine=noise(p*9.);
      vec3 lot=mix(vec3(.030,.030,.034),vec3(.050,.046,.043),g);
      plaza=max(plaza,step(abs(p.x),9.)*step(p.y,1.)*step(-9.,p.y));vec2 tile=abs(fract(p/1.2)-.5);float line=smoothstep(.47,.5,max(tile.x,tile.y));
      lot=mix(lot,mix(vec3(.085,.075,.070),vec3(.045),line)*(.75+.5*g),plaza);
      vec3 asp=vec3(.018,.019,.026)*(.8+.5*fine);
      vec2 r=abs(abs(c)-(abs(id)+.5*sign(abs(c)-abs(id)*P))*P);  // 길 가운데까지 거리
      float dash=step(.5,fract((r.x<r.y?p.y:p.x)/6.));
      float mid=1.-smoothstep(.07,.13,min(r.x,r.y));
      float cross=step(3.6,max(min(e.x,e.y),0.)+3.6-step(0.,min(e.x,e.y))*4.);
      asp+=vec3(.30,.26,.16)*mid*dash*(1.-step(0.,min(e.x,e.y)))*step(length(p),420.);
      vec3 col=mix(lot,asp,road);
      // 교회 앞 건널목
      float zb=step(abs(p.x-13.),2.2)*step(1.6,p.y)*step(p.y,8.4)*step(.5,fract(p.y/1.0));
      col=mix(col,vec3(.34),zb*.8);
      // 가로등 불빛
      vec2 la=vec2(mod(p.x+13.,26.)-13.,q.y-sign(q.y)*${BD / 2 + 1}.);
      vec2 lb=vec2(q.x-sign(q.x)*${BW / 2 + 1}.,mod(p.y+13.,26.)-13.);
      float pool=exp(-dot(la,la)/26.)+exp(-dot(lb,lb)/26.);
      vec3 light=vec3(.16,.18,.36)+vec3(2.6,1.45,.62)*pool;
      // 교회 문 앞의 불빛
      vec2 dd=p-vec2(0.,2.5);light+=vec3(4.6,2.5,1.05)*exp(-dot(dd,dd*vec2(1.,.55))/22.);
      light+=vec3(1.3,.72,.3)*smoothstep(60.,-60.,length(p)-uWave)*.6;
      col*=light;
      float dist=length(cameraPosition-w);
      gl_FragColor=vec4(mix(uFog*.16,col,exp(-dist*uDens*.75)),1.);}`,
  }));
  ground.renderOrder = 5; scene.add(ground); // 가려진 땅은 그리지 않도록 나중에

  // ---- 집들 ----
  const pos = [], dim = [], seed = [], tops = [], EXT = lite ? 520 : 900;
  const targets = [];
  const ni = Math.ceil(EXT / PX), nj = Math.ceil(EXT / PZ);
  const put = (x, z, w, h, d) => {
    pos.push(x, 0, z); dim.push(w, h, d); seed.push(R(), R(), R());
    if (h < 30 && R() < .85) { // 옥탑과 물탱크
      const s = 1.7 + R() * 1.3;
      tops.push([x + (R() - .5) * (w - s) * .7, h, z + (R() - .5) * (d - s) * .7, s * 1.25, 1.5 + R() * .9, s]);
    }
  };
  for (let i = -ni; i <= ni; i++) for (let j = -nj; j <= nj; j++) {
    const cx = i * PX, cz = CZ + j * PZ, far = Math.hypot(cx, cz);
    if (far > EXT || (i === 0 && j === 1)) continue; // 교회 앞은 광장
    const n = Math.sin(i * .9 + 1.7) * Math.cos(j * .7 - .6) + Math.sin(i * .31 - j * .43);
    if (far > 230 && n > .78) { // 아파트 단지
      const h = 38 + R() * 26;
      put(cx, cz - 9, 40, h, 11); put(cx + (R() - .5) * 6, cz + 9, 34, h * (.8 + R() * .3), 11);
      continue;
    }
    if (n < -1.35 && far > 90) continue; // 공원
    for (let a = -1; a <= 1; a++) for (const b of [-1, 1]) {
      if (i === 0 && j === 0 && a === 0 && b === 1) continue; // 교회 자리
      if (R() < .06) continue;
      const near = far < 40;
      const w = (near ? 10.5 : 9.5 + R() * 4), d = 10 + R() * 3, h = 3.1 * (2 + Math.floor(R() * (near ? 2.4 : 3.6))) + 1;
      const x = cx + a * 15 + (near ? a * 1.6 : 0), z = cz + b * 7.4;
      put(x, z, w, h, d);
      if (b === 1 && far < 620 && R() < .55) targets.push([x, h * .55, z + d / 2 + .3]);
    }
  }
  const box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const inst = (p, d, s) => {
    const g = new T.InstancedBufferGeometry();
    g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal);
    g.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(p), 3));
    g.setAttribute('iD', new T.InstancedBufferAttribute(new Float32Array(d), 3));
    g.setAttribute('iS', new T.InstancedBufferAttribute(new Float32Array(s), 3));
    g.instanceCount = p.length / 3;
    return g;
  };
  const houseMat = win => new T.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 iP,iD,iS;varying vec3 vN,vW,vD,vS;varying vec2 vF;varying float vR;
    void main(){vec3 p=position*iD;vN=normal;vD=iD;vS=iS;vW=p+iP;vR=length(iP.xz);
      vF=vec2(abs(normal.z)>.5?p.x+iD.x*.5:p.z+iD.z*.5,p.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `varying vec3 vN,vW,vD,vS;varying vec2 vF;varying float vR;uniform vec3 uFog;uniform float uDens,uWave,uBase,uTime;${NOISE}
    void main(){float len=abs(vN.z)>.5?vD.x:vD.z;
      vec3 wall=vS.x<.38?mix(vec3(.175,.088,.066),vec3(.24,.135,.10),vS.y):vS.x<.72?mix(vec3(.30,.25,.20),vec3(.38,.34,.29),vS.y):mix(vec3(.20,.20,.22),vec3(.32,.32,.34),vS.y);
      if(vD.y>30.)wall=mix(vec3(.30,.31,.34),vec3(.38,.36,.34),vS.y);
      float dist=length(cameraPosition-vW);
      float grain=.86+.28*noise(vF*vec2(1.2,.35)+vS.xy*40.);
      float course=smoothstep(.1,.16,fract(vF.y/3.1));
      wall*=grain*mix(.72,1.,course);
      vec3 L=vec3(.060,.070,.165)+vec3(.085,.10,.21)*max(dot(vN,normalize(vec3(-.5,.75,.55))),0.);
      L+=vec3(1.5,.82,.34)*exp(-vF.y*.34)*.50;
      vec3 col=wall*L;
      if(vN.y>.5){ vec3 roof=vS.z<.45?vec3(.035,.135,.085):vec3(.12,.12,.13);
        col=roof*vec3(.17,.20,.36)*(.8+.4*noise(vW.xz*.8)); }
      ${win ? `else {
        float cols=max(1.,floor(len/2.9));vec2 g=vec2(vF.x/len*cols,(vF.y-.3)/3.1);vec2 id=floor(g),f=fract(g);
        vec2 w=max(fwidth(g),vec2(1e-4));float rows=floor((vD.y-.3)/3.1);
        float bw=.26+.10*vS.y;
        float m=smoothstep(bw-w.x,bw+w.x,f.x)*smoothstep(1.-bw+w.x,1.-bw-w.x,f.x)*smoothstep(.30-w.y,.30+w.y,f.y)*smoothstep(.80+w.y,.80-w.y,f.y);
        float frame=smoothstep(.02+w.x,.02,abs(f.x-.5));
        m*=step(id.y,rows-.5)*step(0.,id.y);
        float face=dot(vN,vec3(3.,0.,7.));
        float h1=hash(id*1.37+vS.xy*91.+face),h2=hash(id*2.11+vS.yz*57.+face);
        float wave=smoothstep(-10.,70.,uWave-vR);
        float amt=mix(uBase,.70,wave);
        float on=smoothstep(h1-.02,h1+.02,amt);
        vec3 warm=mix(vec3(1.0,.52,.17),vec3(1.0,.74,.42),h2);if(h2>.9)warm=vec3(.75,.85,1.);
        vec3 glass=vec3(.018,.024,.060)+vec3(.02,.03,.08)*f.y;
        float inner=.55+.45*smoothstep(.3,.8,f.y);
        vec3 lit=warm*(.55+1.25*h2*h2)*inner*(1.-.75*frame);
        col=mix(col,mix(glass,lit,on),m);
        col+=warm*on*.028*wave;
      }` : ''}
      float ring=(vR-uWave)/(16.+uWave*.10);col+=wall*vec3(2.2,1.15,.42)*exp(-ring*ring)*smoothstep(2.,60.,uWave)*.22;
      col=mix(uFog*.17,col,exp(-dist*uDens));
      gl_FragColor=vec4(clamp(col,0.,4.),1.);}`,
  });
  const houses = new T.Mesh(inst(pos, dim, seed), houseMat(true));
  const tp = [], td = [], ts = [];
  tops.forEach(([x, y, z, w, h, d]) => { tp.push(x, y, z); td.push(w, h, d); ts.push(R(), R(), R()); });
  const roofs = new T.Mesh(inst(tp, td, ts), houseMat(false));
  houses.frustumCulled = roofs.frustumCulled = false;
  scene.add(houses, roofs);

  // ---- 가로등 ----
  const lp = [], posts = [];
  for (let i = -ni; i <= ni; i++) for (let j = -nj; j <= nj; j++) {
    const x = i * 26, zc = CZ + j * PZ;
    for (const s of [-1, 1]) { const z = zc + s * (BD / 2 + 1); if (Math.hypot(x, z) > EXT * .8 || (Math.abs(x) < 14 && z > 0 && z < 26)) continue; lp.push(x, 5.2, z); if (Math.hypot(x, z) < 110) posts.push([x, z, -s]); }
  }
  const dot = canvasTex(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(.18, 'rgba(255,255,255,.75)'); g.addColorStop(.45, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  const lampG = new T.BufferGeometry(); lampG.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
  const lamps = new T.Points(lampG, new T.ShaderMaterial({
    uniforms: { ...U, uMap: { value: dot }, uH: { value: 900 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'uniform float uH;varying float a;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;float s=uH*1.5/-m.z;a=min(1.,s/2.2)*exp(m.z*.0012);gl_PointSize=clamp(s,2.2,90.);}',
    fragmentShader: 'uniform sampler2D uMap;varying float a;void main(){gl_FragColor=vec4(vec3(1.5,.86,.40)*texture2D(uMap,gl_PointCoord).a*a,1.);}',
  }));
  lamps.frustumCulled = false; scene.add(lamps);

  // ---- 교회에서 이웃집으로 가는 빛 ----
  const TR = 14, tg = targets.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2])).slice(0, lite ? 130 : 260);
  const a1 = [], a2 = [];
  tg.forEach(p => { const s = R(); for (let k = 0; k < TR; k++) { a1.push(...p); a2.push(s, k / TR, Math.hypot(p[0], p[2])); } });
  const flyG = new T.BufferGeometry();
  flyG.setAttribute('position', new T.Float32BufferAttribute(a1, 3)); flyG.setAttribute('aI', new T.Float32BufferAttribute(a2, 3));
  const fly = new T.Points(flyG, new T.ShaderMaterial({
    uniforms: { ...U, uMap: { value: dot }, uH: lamps.material.uniforms.uH }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 aI;uniform float uWave,uH,uTime;varying float a;
    void main(){float D=aI.z+12.;float s=clamp((uWave+30.*aI.x-4.)/(D+22.)-aI.y*(.10+6./D),0.,1.);
      vec3 A=vec3(0.,3.2,2.2);vec3 B=position;vec3 p=mix(A,B,s);
      float up=min(34.,8.+D*.13);p.y+=4.*s*(1.-s)*up;
      p.x+=sin(s*7.+aI.x*30.+uTime*.6)*sin(s*3.1416)*2.4;
      vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
      float on=step(.001,s)*(1.-smoothstep(.93,1.,s))*smoothstep(3.,16.,-m.z)*smoothstep(0.,3.,uWave);
      float z=uH*mix(.95,.22,aI.y)/-m.z;a=on*pow(1.-aI.y,1.6)*min(1.,z/2.);gl_PointSize=clamp(z,2.,60.);}`,
    fragmentShader: 'uniform sampler2D uMap;varying float a;void main(){gl_FragColor=vec4(vec3(1.7,.92,.34)*texture2D(uMap,gl_PointCoord).a*a,1.);}',
  }));
  fly.frustumCulled = false; scene.add(fly);

  // ---- 전봇대와 전선 ----
  const dark = new T.MeshStandardMaterial({ color: '#3b3a40', roughness: .9 });
  const poles = [[-22, 1.9], [-10.5, 1.9], [17.8, 1.9], [30, 1.9]];
  const poleG = [], wires = [];
  poles.forEach(([x, z]) => { poleG.push(new T.CylinderGeometry(.11, .16, 9.4, 8).translate(x, 4.7, z), new T.BoxGeometry(.1, .1, 1.7).translate(x, 8.7, z)); });
  for (let k = 0; k < poles.length - 1; k++) for (const o of [-.7, 0, .7]) {
    const [x0, z] = poles[k], [x1] = poles[k + 1];
    for (let s = 0; s < 16; s++) for (const q of [s / 16, (s + 1) / 16]) wires.push(x0 + (x1 - x0) * q, 8.75 - 3.2 * q * (1 - q), z + o);
  }
  posts.forEach(([x, z, s]) => poleG.push(new T.CylinderGeometry(.05, .075, 5.3, 6).translate(x, 2.65, z + s * .9), new T.BoxGeometry(.06, .06, 1.0).translate(x, 5.3, z + s * .45)));
  scene.add(new T.Mesh(T.mergeGeometries(poleG.map(g => g.toNonIndexed())), dark));
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
  scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#0b0c1c' })));

  // ---- 조명 ----
  const hemi = new T.HemisphereLight('#7f8fe0', '#4a3a30', .62), hemiOut = hemi.color.clone(), hemiIn = new T.Color('#fff0dc');
  scene.add(hemi);
  const moon = new T.DirectionalLight('#aebcff', .9);
  moon.position.set(-22, 30, 26); moon.target.position.set(0, 4, -4);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -.0006; moon.shadow.normalBias = .03;
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 18, bottom: -14, near: 1, far: 90 });
  scene.add(moon, moon.target);
  const lampL = new T.PointLight('#ffb061', 7, 22, 1.8); lampL.position.set(0, 3.1, 4.2);
  const washL = new T.PointLight('#ff9d55', 9, 20, 1.8); washL.position.set(-6, 1.2, 3.2);
  const washR = new T.PointLight('#ff9d55', 5, 18, 1.8); washR.position.set(7, 5.6, 4.5);
  scene.add(lampL, washL, washR);
  scene.add(church.group);

  return {
    scene, U,
    update(time, { wave = 0, inside = 0 }, h) {
      moon.intensity = .9 * (1 - inside); hemi.color.lerpColors(hemiOut, hemiIn, inside); hemi.intensity = .62 + inside * .28;
      U.uTime.value = time; U.uWave.value = wave; lamps.material.uniforms.uH.value = h; },
  };
}
