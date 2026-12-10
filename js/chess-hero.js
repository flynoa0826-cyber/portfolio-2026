/* 상단 비주얼: 체스 기물(퀸·킹·비숍)과 문구가 마우스 움직임에 반응하는 3D 장면 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const stage = document.querySelector('.hero__stage');
const canvas = stage && stage.querySelector('canvas');
if (stage && canvas) init();

async function init() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  // 커서를 따라다니는 조명(골드·광택면이 반짝이도록)
  const lamp = new THREE.PointLight(0xfff2dd, 26, 18, 1.6);
  lamp.position.set(0, 1, 4);
  scene.add(lamp);
  const rim = new THREE.DirectionalLight(0xbfd6ff, 1.2);
  rim.position.set(-4, 5, -6);
  scene.add(rim);

  // ── 문구: 캔버스에 그려 평면에 입힘(크리스탈 퀸이 글자를 굴절시키도록 불투명 처리)
  if (document.fonts && document.fonts.load) {
    try { await Promise.all([document.fonts.load('800 200px Pretendard'), document.fonts.load('800 200px Inter')]); } catch (e) {}
  }
  const textCanvas = document.createElement('canvas');
  const TW = 4096, TH = 1800;
  textCanvas.width = TW; textCanvas.height = TH;
  const g = textCanvas.getContext('2d');
  const family = '"Pretendard", "Inter", "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffffff';
  g.font = '800 640px ' + family;
  if (g.letterSpacing !== undefined) g.letterSpacing = '-20px';
  g.fillText('UX UI', TW / 2, 700);
  g.fillStyle = '#d4ff3d';
  g.font = '800 470px ' + family;
  if (g.letterSpacing !== undefined) g.letterSpacing = '-12px';
  g.fillText('AFFORDANCE', TW / 2, 1220);
  g.fillStyle = 'rgba(255,255,255,0.78)';
  g.font = '600 150px ' + family;
  if (g.letterSpacing !== undefined) g.letterSpacing = '-2px';
  g.fillText('Where Vision Meets Creation', TW / 2, 1560);
  const textTex = new THREE.CanvasTexture(textCanvas);
  textTex.colorSpace = THREE.SRGBColorSpace;
  textTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const textMat = new THREE.MeshBasicMaterial({ map: textTex, alphaTest: 0.5, alphaToCoverage: true, toneMapped: false });
  const textPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, TH / TW), textMat);
  scene.add(textPlane);

  // ── 크리스탈에만 비치는 배경판(화면에는 그리지 않고 굴절 계산에만 사용)
  const bg = document.createElement('canvas'); bg.width = 512; bg.height = 256;
  const bgc = bg.getContext('2d');
  bgc.fillStyle = '#07060a'; bgc.fillRect(0, 0, 512, 256);
  [['rgba(214,92,210,0.55)', 150, 70, 150], ['rgba(70,210,230,0.45)', 360, 160, 170], ['rgba(230,220,110,0.35)', 250, 210, 120], ['rgba(150,120,255,0.4)', 430, 50, 120]]
    .forEach(([c, x, y, r]) => { const gr = bgc.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); bgc.fillStyle = gr; bgc.fillRect(0, 0, 512, 256); });
  const bgTex = new THREE.CanvasTexture(bg); bgTex.colorSpace = THREE.SRGBColorSpace;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: bgTex, toneMapped: false }));
  backdrop.position.z = -9;
  backdrop.onBeforeRender = (r, s, cam, geo, mat) => { const t = r.getRenderTarget() !== null; mat.colorWrite = t; mat.depthWrite = t; };
  scene.add(backdrop);

  // ── 기물 불러오기
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const url = new URL('../models/chess.glb', import.meta.url).href;
  let gltf;
  try { gltf = await loader.loadAsync(url); } catch (e) { console.warn('chess model', e); return; }

  const pieces = {};
  ['Queen', 'King', 'Bishop'].forEach((name) => {
    const node = gltf.scene.getObjectByName(name);
    if (!node) return;
    node.position.set(0, 0, 0);
    // 기물 중심을 회전축으로 쓰도록 감싸기
    const box = new THREE.Box3().setFromObject(node);
    const c = box.getCenter(new THREE.Vector3());
    node.position.sub(c);
    const pivot = new THREE.Group();
    pivot.add(node);
    pivot.userData.height = box.max.y - box.min.y;
    scene.add(pivot);
    pieces[name] = pivot;
    node.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m && m.transmission > 0) { // 크리스탈: 두께를 줘서 실제로 굴절되게
        m.thickness = 1.2; m.ior = 1.5; m.roughness = 0.0; m.envMapIntensity = 1.0; m.specularIntensity = 1; m.color.set(0xffffff);
      } else if (m && m.metalness > 0.5) { // 골드
        m.envMapIntensity = 1.35; m.roughness = Math.min(m.roughness, 0.2);
      } else if (m) { m.envMapIntensity = 1.1; }
    });
  });

  // ── 배치(피그마 기준: 퀸은 문구 앞, 킹·비숍은 문구 뒤)
  const layouts = {
    wide:   { text: { x: 0, y: 0.06, w: 0.5 }, Queen: { x: -0.06, y: -0.02, z: 2.2, h: 0.78, rz: -0.42 }, King: { x: 0.33, y: 0.06, z: -1.6, h: 0.62, rz: 0.62 }, Bishop: { x: -0.33, y: 0.1, z: -2.6, h: 0.44, rz: 0.3 } },
    narrow: { text: { x: 0, y: 0.1, w: 0.9 }, Queen: { x: -0.2, y: -0.1, z: 2.0, h: 0.6, rz: -0.38 }, King: { x: 0.3, y: 0.22, z: -1.6, h: 0.42, rz: 0.55 }, Bishop: { x: -0.32, y: 0.26, z: -2.6, h: 0.3, rz: 0.28 } }
  };
  const base = {};
  function visibleAt(z) { const d = camera.position.z - z; const h = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); return { h, w: h * camera.aspect }; }
  function layout() {
    const L = camera.aspect < 1.25 ? layouts.narrow : layouts.wide;
    const v0 = visibleAt(0);
    textPlane.scale.setScalar(v0.w * L.text.w);
    if (camera.aspect < 1.25) textPlane.scale.setScalar(Math.min(v0.w * L.text.w, v0.h * 1.6));
    textPlane.position.set(v0.w * L.text.x, v0.h * L.text.y, 0);
    const vb = visibleAt(-9); backdrop.scale.set(vb.w * 1.3, vb.w * 1.3, 1);
    base.text = textPlane.position.clone();
    Object.keys(pieces).forEach((n) => {
      const p = pieces[n], s = L[n], v = visibleAt(s.z);
      p.scale.setScalar((v.h * s.h) / p.userData.height);
      p.position.set(v.w * s.x, v.h * s.y, s.z);
      base[n] = { pos: p.position.clone(), rz: s.rz };
    });
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 640 ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    layout();
  }
  resize();
  window.addEventListener('resize', resize);

  // ── 마우스 반응
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  let hasPointer = false;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    target.x = Math.max(-1.5, Math.min(1.5, ((e.clientX - r.left) / r.width) * 2 - 1));
    target.y = Math.max(-1.5, Math.min(1.5, ((e.clientY - r.top) / r.height) * 2 - 1));
    hasPointer = true;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { target.x = 0; target.y = 0; });

  const depth = { Queen: 1.0, King: 0.55, Bishop: 0.4 };
  const spin = { Queen: 0.55, King: -0.4, Bishop: 0.35 };
  const clock = new THREE.Clock();
  let visible = true, raf = 0;
  function frame() {
    raf = 0;
    const t = clock.getElapsedTime();
    const k = reduce ? 1 : 0.06;
    if (!hasPointer && !reduce) { target.x = Math.sin(t * 0.35) * 0.35; target.y = Math.cos(t * 0.27) * 0.2; }
    cur.x += (target.x - cur.x) * k; cur.y += (target.y - cur.y) * k;
    const v0 = visibleAt(0);
    // 문구: 기물과 반대로 조금 움직여 층이 나뉘어 보이게
    textPlane.position.set(base.text.x - cur.x * v0.w * 0.012, base.text.y + cur.y * v0.h * 0.012, 0);
    textPlane.rotation.set(cur.y * 0.04, cur.x * 0.06, 0);
    Object.keys(pieces).forEach((n, i) => {
      const p = pieces[n], b = base[n], d = depth[n];
      const bob = reduce ? 0 : Math.sin(t * 0.8 + i * 1.7) * 0.06;
      p.position.set(b.pos.x + cur.x * d * 0.55, b.pos.y - cur.y * d * 0.32 + bob, b.pos.z);
      p.rotation.set(cur.y * 0.22 * d, cur.x * spin[n] + (reduce ? 0 : t * 0.12 * (i % 2 ? -1 : 1)), b.rz - cur.x * 0.08 * d);
    });
    lamp.position.set(cur.x * v0.w * 0.45, -cur.y * v0.h * 0.45, 4.5);
    renderer.render(scene, camera);
    if (visible) raf = requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    }).observe(stage);
  }
  raf = requestAnimationFrame(frame);
  requestAnimationFrame(() => stage.classList.add('is-ready'));
  window.__chess = { renderer, scene, camera, pieces, textPlane, target, cur, frame, layout };
}
