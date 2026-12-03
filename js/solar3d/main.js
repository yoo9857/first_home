// ==========================================================
// 태양계 3D — 장면 만들기 (Three.js r147)
// 순서: 렌더러·카메라 → 배경 우주(별·은하수·성운) → 태양 → 행성·달·고리
//       → 소행성대 → 궤도선·이름표 → 화면 조작(UI) → 매 프레임 움직이기
// 필요한 파일: js/solar3d/data.js, js/solar3d/textures.js (먼저 불러오기)
// ==========================================================
(function () {
  const stage = document.getElementById("solar3d-stage");
  const loading = document.getElementById("s3d-loading");
  if (!stage) return;

  if (typeof THREE === "undefined" || !THREE.OrbitControls) {
    loading.classList.add("error");
    loading.innerHTML = "3D 엔진(Three.js)을 불러오지 못했어요.<br>인터넷 연결을 확인하고 새로고침해 주세요.";
    return;
  }

  // 로딩 화면이 먼저 그려지도록 한 박자 쉬고 시작
  requestAnimationFrame(() => setTimeout(init, 30));

  function init() {
    const T = S3D.textures;
    const TAU = Math.PI * 2;
    let W = stage.clientWidth, H = stage.clientHeight;

    // ── 1. 렌더러 · 장면 · 카메라 ─────────────────────────
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(W, H);
    stage.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000003);

    const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 6000);
    const HOME_CAM = new THREE.Vector3(0, 46, 92);
    const HOME_TGT = new THREE.Vector3(0, 0, 0);
    camera.position.copy(HOME_CAM);

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.6;
    controls.zoomSpeed = 0.9;
    controls.minDistance = 1.2;
    controls.maxDistance = 500;

    scene.add(new THREE.AmbientLight(0xffffff, 0.08));
    scene.add(new THREE.PointLight(0xfff2dc, 1.3, 0, 0)); // 태양 빛 (거리 감쇠 없음)

    // ── 2. 배경 우주: 반짝이는 별 · 은하수 · 성운 ──────────
    const starUniforms = { time: { value: 0 }, pr: { value: renderer.getPixelRatio() } };
    const starMaterial = new THREE.ShaderMaterial({
      uniforms: starUniforms,
      vertexShader: `
        attribute float size; attribute float phase; attribute vec3 starColor;
        uniform float time; uniform float pr;
        varying vec3 vColor; varying float vTw;
        void main() {
          vColor = starColor;
          vTw = 0.7 + 0.3 * sin(time * (0.8 + fract(phase) * 1.6) + phase * 6.2831);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * pr * (0.85 + 0.15 * vTw);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vTw;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = pow(smoothstep(0.5, 0.0, d), 1.8);
          gl_FragColor = vec4(vColor * vTw, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });

    function makePoints(count, place) {
      const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
      const size = new Float32Array(count), phase = new Float32Array(count);
      const tmp = { p: new THREE.Vector3(), c: [1, 1, 1], s: 1 };
      for (let i = 0; i < count; i++) {
        place(tmp, i);
        pos.set([tmp.p.x, tmp.p.y, tmp.p.z], i * 3);
        col.set(tmp.c, i * 3);
        size[i] = tmp.s;
        phase[i] = Math.random() * 10;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("starColor", new THREE.BufferAttribute(col, 3));
      g.setAttribute("size", new THREE.BufferAttribute(size, 1));
      g.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
      return new THREE.Points(g, starMaterial);
    }

    const STAR_COLORS = [[1, 1, 1], [0.75, 0.85, 1], [1, 0.95, 0.8], [1, 0.8, 0.6], [0.7, 0.8, 1]];
    const randDir = v => v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
    const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;

    // 흩어진 별
    scene.add(makePoints(7000, (o) => {
      randDir(o.p).multiplyScalar(1200 + Math.random() * 600);
      const k = Math.random();
      o.c = STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)].map(x => x * (0.5 + 0.5 * Math.random()));
      o.s = k > 0.985 ? 4 + Math.random() * 2 : k > 0.9 ? 2.4 + Math.random() : 1 + Math.random() * 1.2;
    }));

    // 은하수 띠
    const bandTilt = new THREE.Euler(1.05, 0.3, 0.5);
    scene.add(makePoints(14000, (o) => {
      const th = Math.random() * TAU;
      const spread = gauss() * 0.16;
      o.p.set(Math.cos(th) * Math.cos(spread), Math.sin(spread), Math.sin(th) * Math.cos(spread))
        .applyEuler(bandTilt).multiplyScalar(1500);
      const w = 0.25 + Math.random() * 0.35;
      o.c = [w * 0.9, w * 0.92, w];
      o.s = 0.8 + Math.random() * 1.1;
    }));

    // 성운: 아주 멀리 있는 옅은 색 구름
    [
      { rgb: [120, 70, 200], seed: 101, at: [-900, 300, -1100], s: 900 },
      { rgb: [40, 120, 200], seed: 102, at: [1100, -200, -700], s: 800 },
      { rgb: [200, 70, 140], seed: 103, at: [300, 600, 1200], s: 700 },
      { rgb: [60, 160, 170], seed: 104, at: [-1200, -400, 600], s: 750 },
      { rgb: [90, 80, 220], seed: 105, at: [new THREE.Vector3(1, 0, 0).applyEuler(bandTilt).x * 1300, 0, -300], s: 1000 }
    ].forEach(n => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: T.nebula(n.rgb, n.seed), transparent: true, opacity: 0.22,
        depthWrite: false, blending: THREE.AdditiveBlending
      }));
      sp.position.set(...n.at);
      sp.scale.set(n.s, n.s, 1);
      scene.add(sp);
    });

    // ── 3. 태양: 끓어오르는 표면(셰이더) + 코로나 ───────────
    const sunUniforms = { time: { value: 0 } };
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(S3D.SUN.radius, 96, 64),
      new THREE.ShaderMaterial({
        uniforms: sunUniforms,
        vertexShader: `
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          void main() {
            vPos = normalize(position);
            vN = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float time;
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
          vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
          vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
          vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
          float snoise(vec3 v){
            const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
            vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
            vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g;
            vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
            vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
            i=mod289(i);
            vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
            float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
            vec4 j=p-49.0*floor(p*ns.z*ns.z);
            vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
            vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
            vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
            vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
            vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
            vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
            vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
            p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
            vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
            return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
          }
          void main() {
            float n = snoise(vPos * 2.0 + vec3(0.0, time * 0.06, 0.0)) * 0.5
                    + snoise(vPos * 5.0 - vec3(time * 0.09)) * 0.3
                    + snoise(vPos * 12.0 + vec3(time * 0.15)) * 0.2;
            float t = clamp(n * 0.5 + 0.5, 0.0, 1.0);
            vec3 col = mix(vec3(0.95, 0.32, 0.04), vec3(1.0, 0.86, 0.42), t);
            col = mix(col, vec3(1.0, 0.97, 0.85), smoothstep(0.72, 0.95, t));
            float limb = pow(max(dot(vN, vView), 0.0), 0.45);   // 가장자리 어둡게
            gl_FragColor = vec4(col * (0.55 + 0.65 * limb), 1.0);
          }`
      })
    );
    scene.add(sun);
    [[0, 26, 0.9], [1, 58, 0.45]].forEach(([i, size, op]) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: T.glow(i === 0 ? [255, 200, 110] : [255, 140, 60]),
        transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending
      }));
      sp.scale.set(size, size, 1);
      sun.add(sp);
    });

    // ── 4. 행성 · 달 · 고리 · 대기 ─────────────────────────
    function atmosphere(radius, color, strength) {
      return new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.15, 48, 32),
        new THREE.ShaderMaterial({
          uniforms: { c: { value: new THREE.Color(color) }, s: { value: strength } },
          vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `uniform vec3 c; uniform float s; varying vec3 vN;
            void main(){ float k = clamp(-vN.z * 2.0, 0.0, 1.0); float i = pow(k, 2.4) * s; gl_FragColor = vec4(c * i, 1.0); }`,
          side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
        })
      );
    }

    function ringMesh(key, inner, outer, opacity) {
      const g = new THREE.RingGeometry(inner, outer, 160, 1);
      const pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
      }
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
        map: T.ring(key), transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false
      }));
      m.rotation.x = -Math.PI / 2;
      return m;
    }

    const orbitGroup = new THREE.Group();
    scene.add(orbitGroup);
    const sunEntry = { data: S3D.SUN, mesh: sun, radius: S3D.SUN.radius };
    sun.userData.entry = sunEntry;
    const entries = [];
    const pickables = [sun];

    S3D.PLANETS.forEach(p => {
      const pivot = new THREE.Object3D();          // 태양 둘레를 도는 축
      const holder = new THREE.Object3D();         // 궤도 위의 위치
      const tilt = new THREE.Object3D();           // 자전축 기울기
      holder.position.x = p.dist;
      tilt.rotation.z = THREE.MathUtils.degToRad(p.tilt);
      scene.add(pivot); pivot.add(holder); holder.add(tilt);

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(p.radius, 64, 48),
        new THREE.MeshStandardMaterial({ map: T.planet(p.tex), roughness: 1, metalness: 0 })
      );
      tilt.add(mesh);

      const entry = {
        data: p, pivot, holder, tilt, mesh, radius: p.radius,
        spin: 0.5 / Math.sqrt(Math.max(p.rot, 0.3))   // 보기 좋은 자전 속도
      };
      mesh.userData.entry = entry;
      pickables.push(mesh);

      if (p.clouds) {
        entry.clouds = new THREE.Mesh(
          new THREE.SphereGeometry(p.radius * 1.015, 64, 48),
          new THREE.MeshStandardMaterial({ map: T.planet("clouds"), transparent: true, depthWrite: false, roughness: 1 })
        );
        tilt.add(entry.clouds);
      }
      if (p.atmo) tilt.add(atmosphere(p.radius, p.atmo, p.atmoStrength || 0.9));
      if (p.ring === "saturn") tilt.add(ringMesh("saturn", p.radius * 1.25, p.radius * 2.35, 0.95));
      if (p.ring === "uranus") tilt.add(ringMesh("uranus", p.radius * 1.6, p.radius * 2.0, 0.6));

      if (p.moon) {
        entry.moonPivot = new THREE.Object3D();
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(p.radius * 0.27, 32, 24),
          new THREE.MeshStandardMaterial({ map: T.planet("moon"), roughness: 1 })
        );
        moon.position.x = p.radius * 2.4;
        entry.moonPivot.rotation.x = THREE.MathUtils.degToRad(5.1);   // 달 궤도 기울기
        entry.moonPivot.add(moon);
        holder.add(entry.moonPivot);
      }

      // 궤도선
      const pts = [];
      for (let i = 0; i <= 256; i++) {
        const a = (i / 256) * TAU;
        pts.push(new THREE.Vector3(Math.cos(a) * p.dist, 0, Math.sin(a) * p.dist));
      }
      entry.orbit = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x9db4ff, transparent: true, opacity: 0.16 })
      );
      orbitGroup.add(entry.orbit);

      entries.push(entry);
    });

    // ── 5. 소행성대 ───────────────────────────────────────
    const belt = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.07, 0),
      new THREE.MeshStandardMaterial({ color: 0x8c8276, roughness: 1, flatShading: true }),
      S3D.BELT.count
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < S3D.BELT.count; i++) {
      const r = S3D.BELT.inner + Math.random() * (S3D.BELT.outer - S3D.BELT.inner);
      const a = Math.random() * TAU;
      dummy.position.set(Math.cos(a) * r, gauss() * 0.5, Math.sin(a) * r);
      dummy.rotation.set(Math.random() * TAU, Math.random() * TAU, 0);
      const s = 0.4 + Math.random() * 1.4;
      dummy.scale.set(s, s * (0.6 + Math.random() * 0.6), s);
      dummy.updateMatrix();
      belt.setMatrixAt(i, dummy.matrix);
    }
    scene.add(belt);

    // ── 6. 빛 번짐 효과 (블룸) — 불러오지 못하면 그냥 그리기 ──
    let composer = null;
    if (THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass) {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));
      composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(W, H), 0.85, 0.5, 0.93));
    }

    // ── 7. 이름표 · 천체 목록 · 정보 패널 · 조작 막대 ───────
    const labelsBox = document.getElementById("s3d-labels");
    const listBox = document.getElementById("s3d-list");
    const all = [sunEntry, ...entries];
    const labelItems = [];
    const listButtons = new Map();

    all.forEach(e => {
      const label = document.createElement("button");
      label.type = "button";
      label.className = "s3d-label";
      label.textContent = e.data.name;
      label.addEventListener("click", () => focusOn(e));
      labelsBox.appendChild(label);
      labelItems.push({ el: label, e });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.innerHTML = `<span>${e.data.emoji}</span>${e.data.name}`;
      btn.addEventListener("click", () => focusOn(e));
      listBox.appendChild(btn);
      listButtons.set(e, btn);
    });

    const info = {
      box: document.getElementById("s3d-info"),
      emoji: document.getElementById("s3d-info-emoji"),
      name: document.getElementById("s3d-info-name"),
      desc: document.getElementById("s3d-info-desc"),
      facts: document.getElementById("s3d-info-facts")
    };
    document.getElementById("s3d-info-close").addEventListener("click", overview);
    document.getElementById("s3d-home").addEventListener("click", overview);

    let daysPerSec = 10;
    const speedBox = document.getElementById("s3d-speed");
    speedBox.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      daysPerSec = Number(b.dataset.speed);
      speedBox.querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
    }));

    const orbitsToggle = document.getElementById("s3d-orbits");
    orbitsToggle.addEventListener("change", () => (orbitGroup.visible = orbitsToggle.checked));
    const labelsToggle = document.getElementById("s3d-labels-toggle");
    labelsToggle.addEventListener("change", () => (labelsBox.style.display = labelsToggle.checked ? "" : "none"));

    const timeEl = document.getElementById("s3d-time");

    // ── 8. 행성 따라가기 (부드럽게 날아가서, 그 뒤엔 같이 움직이기) ──
    const tmpV = new THREE.Vector3();
    const worldPos = (e, out = new THREE.Vector3()) => e.mesh.getWorldPosition(out);
    let focus = null, fly = null;
    const lastFocusPos = new THREE.Vector3();

    function setActive(e) {
      listButtons.forEach((b, key) => b.classList.toggle("active", key === e));
      labelItems.forEach(l => l.el.classList.toggle("active", l.e === e));
      entries.forEach(x => (x.orbit.material.opacity = x === e ? 0.55 : 0.16));
    }

    function startFly(getTo) {
      fly = { t: 0, fromCam: camera.position.clone(), fromTgt: controls.target.clone(), getTo };
      controls.enabled = false;
    }

    function focusOn(e) {
      focus = e;
      const dist = e === sunEntry ? e.radius * 5.5 : e.radius * 6 + 1.5;
      const dir = camera.position.clone().sub(controls.target).normalize();
      dir.y = Math.max(dir.y, 0.25);
      dir.normalize();
      startFly(() => {
        const p = worldPos(e);
        return [p.clone().add(dir.clone().multiplyScalar(dist)), p];
      });
      setActive(e);
      showInfo(e.data);
    }

    function overview() {
      focus = null;
      startFly(() => [HOME_CAM, HOME_TGT]);
      setActive(null);
      info.box.hidden = true;
    }

    function showInfo(d) {
      info.emoji.textContent = d.emoji;
      info.name.textContent = d.name;
      info.desc.textContent = d.desc;
      info.facts.innerHTML = d.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
      info.box.hidden = false;
    }

    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    function updateCamera(dt) {
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / 1.4);
        const k = ease(fly.t);
        const [toCam, toTgt] = fly.getTo();
        camera.position.lerpVectors(fly.fromCam, toCam, k);
        controls.target.lerpVectors(fly.fromTgt, toTgt, k);
        if (fly.t >= 1) {
          fly = null;
          controls.enabled = true;
          if (focus) worldPos(focus, lastFocusPos);
        }
      } else if (focus) {
        worldPos(focus, tmpV);
        const delta = tmpV.clone().sub(lastFocusPos);
        camera.position.add(delta);
        controls.target.add(delta);
        lastFocusPos.copy(tmpV);
      }
    }

    // ── 9. 클릭 · 마우스 올리기 ──────────────────────────
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null;
    function pick(ev) {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(pickables, false)[0];
      return hit ? hit.object.userData.entry : null;
    }
    renderer.domElement.addEventListener("pointerdown", ev => (down = [ev.clientX, ev.clientY]));
    renderer.domElement.addEventListener("pointerup", ev => {
      if (!down) return;
      const moved = Math.hypot(ev.clientX - down[0], ev.clientY - down[1]);
      down = null;
      if (moved > 6) return;                       // 드래그였으면 무시
      const e = pick(ev);
      if (e) focusOn(e);
    });
    renderer.domElement.addEventListener("pointermove", ev => {
      if (down) return;
      renderer.domElement.style.cursor = pick(ev) ? "pointer" : "";
    });
    document.addEventListener("keydown", ev => { if (ev.key === "Escape") overview(); });

    // ── 10. 화면 크기 바뀔 때 ────────────────────────────
    function resize() {
      W = stage.clientWidth; H = stage.clientHeight;
      if (!W || !H) return;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      renderer.setSize(W, H);
      if (composer) composer.setSize(W, H);
    }
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

    // ── 11. 매 프레임 ───────────────────────────────────
    const clock = new THREE.Clock();
    let simDays = 0;

    function updateLabels() {
      if (!labelsToggle.checked) return;
      labelItems.forEach(({ el, e }) => {
        worldPos(e, tmpV);
        tmpV.y += e.radius * 1.25;
        tmpV.project(camera);
        if (tmpV.z > 1 || tmpV.z < -1) { el.style.display = "none"; return; }
        el.style.display = "";
        const x = (tmpV.x * 0.5 + 0.5) * W, y = (-tmpV.y * 0.5 + 0.5) * H;
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      });
    }

    function updateTime() {
      const d = Math.floor(simDays);
      const y = Math.floor(d / 365.25), rest = Math.floor(d - y * 365.25);
      timeEl.textContent = `경과 ${y ? y + "년 " : ""}${rest}일`;
    }

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      simDays += dt * daysPerSec;
      const spinBoost = daysPerSec > 0 ? Math.pow(daysPerSec / 10, 0.3) : 0;

      entries.forEach(e => {
        const d = e.data;
        e.pivot.rotation.y = d.start + (TAU * simDays) / (d.period * 365.25);
        e.mesh.rotation.y += dt * e.spin * spinBoost;
        if (e.clouds) e.clouds.rotation.y += dt * e.spin * spinBoost * 1.15;
        if (e.moonPivot) e.moonPivot.rotation.y = (TAU * simDays) / S3D.MOON.period;
      });
      belt.rotation.y = (TAU * simDays) / (S3D.BELT.period * 365.25);
      sun.rotation.y += dt * 0.02;
      sunUniforms.time.value = t;
      starUniforms.time.value = t;

      updateCamera(dt);
      controls.update();
      updateLabels();
      updateTime();

      if (composer) composer.render();
      else renderer.render(scene, camera);
    }

    animate();
    loading.classList.add("hide");
    window.S3D.debug = { focusOn, overview, entries, sunEntry }; // 확인용
  }
})();
