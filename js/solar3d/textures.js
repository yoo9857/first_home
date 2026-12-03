// ==========================================================
// 태양계 3D — 행성 표면 그림을 코드로 직접 그려요 (이미지 파일 없음)
// 좌우가 이어지는 노이즈(fbm)로 표면 무늬를 만들어 CanvasTexture 로 써요.
// ==========================================================
window.S3D = window.S3D || {};

S3D.textures = (function () {
  // ── 시드가 같으면 항상 같은 무늬가 나오는 난수 ──
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  // ── 좌우(가로)가 이어지는 값 노이즈 + fbm ──
  function makeNoise(seed) {
    const N = 256;
    const r = rng(seed);
    const vals = new Float32Array(N * N);
    for (let i = 0; i < vals.length; i++) vals[i] = r();

    function lat(ix, iy, px) {
      ix = ((ix % px) + px) % px;
      iy = ((iy % N) + N) % N;
      return vals[iy * N + (ix % N)];
    }
    function noise(x, y, px) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const a = lat(ix, iy, px), b = lat(ix + 1, iy, px);
      const c = lat(ix, iy + 1, px), d = lat(ix + 1, iy + 1, px);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    // px: 가로 한 바퀴의 칸 수 (정수) — 구에 감았을 때 이음새가 안 보여요
    return function fbm(x, y, px, oct = 5) {
      let sum = 0, amp = 0.5, f = 1, norm = 0;
      for (let o = 0; o < oct; o++) {
        sum += amp * noise(x * f, y * f, px * f);
        norm += amp; amp *= 0.5; f *= 2;
      }
      return sum / norm;
    };
  }

  const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

  // ── 픽셀마다 fn(u, v) 로 색을 정해 캔버스에 그리기 ──
  function paint(w, h, fn) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const col = fn(x / w, v);
        const i = (y * w + x) * 4;
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
        d[i + 3] = col.length > 3 ? col[3] : 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function toTexture(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.anisotropy = 8;
    return t;
  }

  // ── 행성별 표면 ──
  const PAINTERS = {
    mercury() {
      const f = makeNoise(11);
      return paint(512, 256, (u, v) => {
        const n = f(u * 8, v * 4, 8);
        const m = f(u * 24, v * 12 + 7, 24, 3);
        let c = mix([92, 88, 84], [178, 170, 160], n);
        if (m > 0.66) c = mul(c, 0.72);
        return mul(c, 0.85 + 0.3 * m);
      });
    },
    moon() {
      const f = makeNoise(12);
      return paint(256, 128, (u, v) => {
        const n = f(u * 6, v * 3, 6);
        const m = f(u * 16, v * 8, 16, 3);
        let c = mix([105, 105, 108], [200, 200, 200], n);
        if (m < 0.36) c = mul(c, 0.7);
        return c;
      });
    },
    venus() {
      const f = makeNoise(21);
      return paint(512, 256, (u, v) => {
        const w = f(u * 4, v * 2, 4);
        const n = f(u * 6 + w * 3, v * 10, 6, 5);
        return mix([196, 150, 84], [246, 226, 172], n);
      });
    },
    earth() {
      const f = makeNoise(31);
      const g = makeNoise(32);
      return paint(1024, 512, (u, v) => {
        const n = f(u * 6, v * 3, 6, 6);
        const n2 = g(u * 20, v * 10, 20, 3);
        const lat = Math.abs(v - 0.5) * 2;
        if (lat > 0.88 - n2 * 0.06) return [236, 241, 246];         // 극지방 얼음
        const sea = 0.53;
        if (n > sea) {
          const t = clamp01((n - sea) / 0.22);
          const dry = clamp01(1 - lat * 1.6) * smooth(0.45, 0.7, n2);  // 적도 근처 사막
          let c = mix([58, 112, 48], [120, 128, 70], t);
          c = mix(c, [196, 170, 112], dry * 0.8);
          if (lat > 0.65) c = mix(c, [150, 160, 150], (lat - 0.65) * 2.5); // 툰드라
          return c;
        }
        const depth = clamp01((sea - n) / 0.25);
        return mix([38, 104, 168], [9, 32, 86], depth);
      });
    },
    clouds() {
      const f = makeNoise(41);
      return paint(1024, 512, (u, v) => {
        const w = f(u * 4, v * 2, 4, 3);
        const c = f(u * 8 + w * 2, v * 5, 8, 5);
        const lat = Math.abs(v - 0.5) * 2;
        const a = smooth(0.5, 0.74, c) * (0.9 - lat * 0.3) * 235;
        return [255, 255, 255, a];
      });
    },
    mars() {
      const f = makeNoise(51);
      return paint(512, 256, (u, v) => {
        const n = f(u * 6, v * 3, 6);
        const m = f(u * 14, v * 7, 14, 3);
        const lat = Math.abs(v - 0.5) * 2;
        if (lat > 0.9) return [238, 228, 222];                          // 극관(얼음)
        let c = mix([148, 58, 28], [216, 122, 72], n);
        if (m < 0.4) c = mul(c, 0.7);
        return c;
      });
    },
    jupiter() {
      const f = makeNoise(61);
      return paint(1024, 512, (u, v) => {
        const turb = f(u * 8, v * 16, 8, 4);
        const s = 0.5 + 0.5 * Math.sin(v * Math.PI * 22 + (turb - 0.5) * 4);
        let c = mix([196, 156, 116], [242, 228, 204], s);
        const pole = smooth(0.32, 0.48, Math.abs(v - 0.5));
        c = mix(c, [150, 140, 135], pole * 0.6);
        // 대적점
        const d = ((u - 0.68) / 0.06) ** 2 + ((v - 0.64) / 0.035) ** 2;
        if (d < 1) c = mix(c, [196, 92, 58], Math.pow(1 - d, 0.6));
        return c;
      });
    },
    saturn() {
      const f = makeNoise(71);
      return paint(512, 256, (u, v) => {
        const turb = f(u * 6, v * 12, 6, 3);
        const s = 0.5 + 0.5 * Math.sin(v * Math.PI * 18 + (turb - 0.5) * 2);
        const pole = smooth(0.35, 0.5, Math.abs(v - 0.5));
        return mix(mix([198, 166, 112], [236, 216, 168], s), [170, 160, 130], pole * 0.5);
      });
    },
    uranus() {
      const f = makeNoise(81);
      return paint(512, 256, (u, v) => {
        const n = f(u * 4, v * 8, 4, 3);
        const s = 0.5 + 0.15 * Math.sin(v * Math.PI * 10) + (n - 0.5) * 0.4;
        return mix([146, 202, 212], [182, 228, 234], s);
      });
    },
    neptune() {
      const f = makeNoise(91);
      return paint(512, 256, (u, v) => {
        const turb = f(u * 6, v * 12, 6, 4);
        const s = 0.5 + 0.5 * Math.sin(v * Math.PI * 14 + (turb - 0.5) * 3);
        let c = mix([38, 66, 176], [84, 132, 232], s);
        const d = ((u - 0.3) / 0.05) ** 2 + ((v - 0.6) / 0.03) ** 2;     // 대흑점
        if (d < 1) c = mix(c, [22, 36, 104], Math.pow(1 - d, 0.5));
        return c;
      });
    }
  };

  // ── 고리 (가로 = 안쪽→바깥쪽) ──
  const RINGS = {
    saturn() {
      const f = makeNoise(72);
      return paint(1024, 4, (u) => {
        const n = f(u * 64, 0.5, 64, 4);
        let a = 0.35 + 0.65 * n;
        if (u > 0.56 && u < 0.61) a *= 0.08;                             // 카시니 틈
        a *= smooth(0, 0.06, u) * (1 - smooth(0.94, 1, u));
        const c = mix([176, 156, 118], [232, 218, 184], n);
        return [c[0], c[1], c[2], a * 235];
      });
    },
    uranus() {
      return paint(512, 4, (u) => {
        const bands = [0.2, 0.45, 0.7, 0.92];
        let a = 0;
        bands.forEach(b => { a += Math.exp(-(((u - b) / 0.015) ** 2)); });
        return [200, 220, 230, Math.min(1, a) * 120];
      });
    }
  };

  // ── 빛 번짐 (태양 코로나 등) ──
  function glow(rgb, stops) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    (stops || [[0, 1], [0.18, 0.75], [0.45, 0.18], [1, 0]]).forEach(([p, a]) =>
      g.addColorStop(p, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return toTexture(c);
  }

  // ── 성운 (멀리 보이는 색 구름) ──
  function nebula(rgb, seed) {
    const f = makeNoise(seed);
    const c = paint(256, 256, (u, v) => {
      const d = Math.hypot(u - 0.5, v - 0.5) * 2;
      const n = f(u * 4, v * 4, 4, 5);
      const a = Math.pow(Math.max(0, 1 - d), 1.6) * Math.pow(n, 1.6) * 255;
      return [rgb[0], rgb[1], rgb[2], a];
    });
    return toTexture(c);
  }

  const cache = {};
  return {
    planet: key => cache[key] || (cache[key] = toTexture(PAINTERS[key]())),
    ring: key => toTexture(RINGS[key]()),
    glow,
    nebula,
    rng
  };
})();
