import * as THREE from "three";

// ========== 音效系統（Web Audio API，免外部檔案） ==========
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx && AudioCtx) audioCtx = new AudioCtx();
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
}

function playTone(freq, duration = 0.14, type = "sine", delay = 0, vol = 0.12) {
  try {
    ensureAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = audioCtx.currentTime + delay;
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(start);
    osc.stop(start + duration);
  } catch (e) {}
}

function playShutterRumble() {
  playTone(95, 0.45, "sawtooth", 0, 0.07);
  playTone(72, 0.55, "square", 0.12, 0.05);
  playTone(110, 0.4, "sawtooth", 0.3, 0.05);
}

function playDoorSound() {
  playTone(220, 0.09, "triangle", 0, 0.08);
  playTone(320, 0.12, "triangle", 0.06, 0.06);
}

function playMeow() {
  playTone(680, 0.12, "sine", 0, 0.055);
  playTone(540, 0.16, "sine", 0.08, 0.05);
}

function playFootstep() {
  playTone(120 + Math.random() * 25, 0.05, "triangle", 0, 0.025);
}

function feedbackCorrect() {
  playTone(523.25, 0.12, "triangle", 0, 0.14);
  playTone(659.25, 0.14, "triangle", 0.09, 0.14);
  playTone(783.99, 0.24, "triangle", 0.18, 0.14);
  const fx = document.getElementById("fx-flash");
  if (fx) {
    fx.style.background = "transparent";
    fx.style.boxShadow = "inset 0 0 80px rgba(52, 211, 153, 0.38)";
    fx.style.opacity = "1";
    setTimeout(() => { fx.style.opacity = "0"; }, 240);
  }
}

function feedbackWrong() {
  playTone(190, 0.16, "sawtooth", 0, 0.14);
  playTone(140, 0.28, "sawtooth", 0.14, 0.14);
  const fx = document.getElementById("fx-flash");
  if (fx) {
    fx.style.boxShadow = "none";
    fx.style.background = "rgba(239, 68, 68, 0.32)";
    fx.style.opacity = "1";
    setTimeout(() => { fx.style.opacity = "0"; }, 260);
  }
  document.body.classList.remove("shake");
  void document.body.offsetWidth;
  document.body.classList.add("shake");
}

// ========== 遊戲劇本與不重複題庫 ==========
const NARRATIONS = {
  classroom: "晚自習的鐘聲早就不響了，整層樓只剩你和黑炭。門從外面鎖住了，點名簿、考卷與識別證似乎藏著密碼……",
  corridor: "門開了，冷風從二樓走廊的窗縫吹進來。盡頭的鐵捲門拉得死死的，得先完成海報、便當盒、逃生牌與維修單上的句子重組。",
  guard_hall: "鐵捲門捲起後，你來到一樓川堂與警衛室。校門的電磁鎖還連著總開關，先去判斷室內的設備敘述是否正確。",
  school_gate: "走進前庭，冰冷的夜風吹過老舊校舍。高聳的鐵鑄校門就在前方，門外那輛計程車還亮著黃燈……推開校門就能回家了！"
};

const CLASSROOM_CLUES = [
  { id: "clue1", label: "講台上的點名簿（第 1 碼）", q: "教室黑板寫著『Don't look ______!』空格應填？", opts: ["A. back", "B. up", "C. in", "D. off"], ans: "A", hint: "想想『回頭看』的英文片語。", digitIndex: 0, digit: "4" },
  { id: "clue2", label: "課桌上的考卷（第 2 碼）", q: "『The door is ______ now.』表示門現在是鎖住的。", opts: ["A. open", "B. locked", "C. clean", "D. quiet"], ans: "B", hint: "把動詞加上過去分詞字尾，變成形容詞。", digitIndex: 1, digit: "7" },
  { id: "clue3", label: "掃具櫃旁的識別證（第 3 碼）", q: "『You must ______ silent in the library.』", opts: ["A. keep", "B. keeps", "C. keeping", "D. kept"], ans: "A", hint: "情態助動詞後面要接動詞原形。", digitIndex: 2, digit: "2" }
];

const CORRIDOR_CUBES = [
  { index: 0, letter: "F", label: "佈告欄海報（句子重組）", q: "請依序點擊單字按鈕，排成「你必須安靜地移動」：", words: ["quietly", "You", "must", "move"], answer: "You must move quietly", hint: "句型順序：主詞（You）→ 助動詞（must）→ 動詞原形（move）→ 副詞。" },
  { index: 1, letter: "S", label: "地面上的便當盒（句子重組）", q: "請依序點擊單字按鈕，排成「把燈關掉」：", words: ["the", "Turn", "light", "off"], answer: "Turn off the light", hint: "片語「關掉」是 Turn off，後面再接受詞 the light。" },
  { index: 2, letter: "E", label: "逃生箭頭牌（句子重組）", q: "請依序點擊單字按鈕，排成「她昨天在這裡」：", words: ["here", "yesterday", "She", "was"], answer: "She was here yesterday", hint: "yesterday（昨天）放句尾，動詞要用過去式 was。" },
  { index: 3, letter: "A", label: "牆邊維修單（句子重組）", q: "請依序點擊單字按鈕，排成「不要製造噪音」：", words: ["noise", "Do", "make", "not"], answer: "Do not make noise", hint: "否定祈使句開頭用 Do not，後面接受詞片語 make noise。" }
];

const CORRIDOR_TARGET_WORD = "SAFE";

const GUARD_TASKS = [
  { label: "警衛室監視器（是非題）", q: "『Keep the gate locked after 10 PM.』\n這句英文的文法是否正確？", ans: "T", hint: "keep + 受詞 + 過去分詞形容詞（locked）是正確用法。" },
  { label: "值班日誌（是非題）", q: "『You must shows your student ID.』\n這句英文的文法是否正確？", ans: "F", hint: "情態助動詞 must 後面要接動詞原形 show。" },
  { label: "大門電磁鎖總開關（是非題）", q: "『Neither the key nor the card can override this alone.』\n這句英文的連接詞用法是否正確？", ans: "T", hint: "neither ... nor ... 是正確的成對否定連接詞。" }
];

const DETENTION_NPCS = [
  { name: "值日生幽靈", color: 0x38bdf8, line: "答錯了！跟我來小房間，把這 3 個單字背起來才放你出去！", words: [{ zh: "安靜的", en: "quiet" }, { zh: "窗戶", en: "window" }, { zh: "影子", en: "shadow" }] },
  { name: "巡堂工友爺爺", color: 0xfacc15, line: "喔喔答錯囉！進小房間複習這 3 個單字，考過再回去開鐵捲門！", words: [{ zh: "樓梯", en: "stairs" }, { zh: "走廊", en: "hallway" }, { zh: "手電筒", en: "flashlight" }] },
  { name: "警衛室管理員", color: 0xf472b6, line: "錯題！先去小房間背熟這 3 個詞，全答對才能離開！", words: [{ zh: "鑰匙", en: "key" }, { zh: "警報", en: "alarm" }, { zh: "危險", en: "danger" }] }
];

const STAGES = [
  { key: "classroom", name: "關卡 1：深夜教室", doorLabel: "密碼鎖側門", floor: 0x263038, wall: 0x1b242b, fog: 0x0d1216, roomW: 16, roomD: 14, doorZ: -1.5, spawn: [-2.6, 1.4, 4.6], next: "corridor" },
  { key: "corridor", name: "關卡 2：二樓走廊", doorLabel: "鐵捲門", floor: 0x222a2d, wall: 0x171f22, fog: 0x0b1013, roomW: 9.2, roomD: 22, doorZ: -4.0, spawn: [0, 1.4, 7.2], next: "guard_hall" },
  { key: "guard_hall", name: "關卡 3：川堂警衛室", doorLabel: "通往校門側門", floor: 0x222d31, wall: 0x182126, fog: 0x0a1114, roomW: 15, roomD: 14, doorZ: -1.5, spawn: [-4.6, 1.4, 3.8], next: "school_gate" },
  { key: "school_gate", name: "最終關卡：高聳學校大門", doorLabel: "高聳鑄鐵校門", floor: 0x1c2328, wall: 0x12191e, fog: 0x0a1016, roomW: 24, roomD: 20, doorZ: 0, spawn: [-7.5, 1.4, 3.5], next: "victory" }
];

// ========== 獨立全螢幕開始封面 ==========
const coverStyle = document.createElement("style");
coverStyle.textContent = `
  #game-cover {
    position: fixed;
    inset: 0;
    background:
      linear-gradient(180deg, rgba(6, 10, 18, 0.55) 0%, rgba(10, 16, 28, 0.88) 100%),
      url('2739c6-3-copy.jpg') no-repeat center center,
      radial-gradient(circle at 50% 35%, #1e293b 0%, #06090f 100%);
    background-size: cover;
    z-index: 10000;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    padding: 80px 24px 60px;
    transition: opacity 0.9s ease, visibility 0.9s ease;
  }
  .cover-title-box {
    text-align: center;
    text-shadow: 0 6px 24px rgba(0, 0, 0, 0.9);
  }
  .cover-en {
    font-size: clamp(32px, 6vw, 56px);
    font-weight: 900;
    letter-spacing: 6px;
    color: #f8fafc;
    margin: 0;
  }
  .cover-zh {
    font-size: clamp(18px, 3vw, 26px);
    letter-spacing: 8px;
    color: #cbd5e1;
    margin-top: 10px;
  }
  #cover-btn-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    background: rgba(10, 15, 24, 0.72);
    padding: 22px 42px;
    border-radius: 12px;
    border: 1px solid rgba(148, 163, 184, 0.3);
    backdrop-filter: blur(8px);
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.8);
  }
  .cover-start-btn {
    background: linear-gradient(135deg, #1e293b, #0f172a);
    color: #e2e8f0;
    font-size: 19px;
    font-weight: bold;
    letter-spacing: 3px;
    padding: 14px 46px;
    border: 2px solid #64748b;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.25s ease;
  }
  .cover-start-btn:hover {
    border-color: #34d399;
    color: #34d399;
    box-shadow: 0 0 22px rgba(52, 211, 153, 0.45);
    transform: scale(1.04);
  }
  .cover-sub {
    font-size: 12px;
    color: #94a3b8;
    letter-spacing: 1.5px;
  }
`;
document.head.appendChild(coverStyle);

const coverDiv = document.createElement("div");
coverDiv.id = "game-cover";
coverDiv.innerHTML = `
  <div class="cover-title-box">
    <h1 class="cover-en">MIDNIGHT ESCAPE</h1>
    <div class="cover-zh">深夜校園逃脫</div>
  </div>
  <div id="cover-btn-box">
    <button class="cover-start-btn" id="cover-start-trigger">START GAME / 開始逃脫</button>
    <div class="cover-sub">▶ PRESS START TO ESCAPE ｜ FEATURING THE BLACK CAT</div>
  </div>
`;
document.body.appendChild(coverDiv);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0d1216, 0.032);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.domElement.tabIndex = 0;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x88a2ad, 0.96));

const flashlight = new THREE.SpotLight(0xfff3d1, 6.0, 34, Math.PI / 4.2, 0.55, 1.15);
flashlight.castShadow = true;
scene.add(flashlight);
scene.add(flashlight.target);

const roomGroup = new THREE.Group();
scene.add(roomGroup);
const propsGroup = new THREE.Group();
scene.add(propsGroup);

const floorMat = new THREE.MeshStandardMaterial({ color: 0x263038, roughness: 0.88 });
const wallMat = new THREE.MeshStandardMaterial({ color: 0x1b242b, roughness: 0.92 });

const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, 14), floorMat);
floorMesh.position.set(0, -0.2, 0);
floorMesh.receiveShadow = true;
roomGroup.add(floorMesh);

const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.5, 0.4), wallMat);
backWall.position.set(0, 3.0, -7);
roomGroup.add(backWall);

const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.5, 14), wallMat);
leftWall.position.set(-8, 3.0, 0);
roomGroup.add(leftWall);

const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.5, 14), wallMat);
rightWall.position.set(8, 3.0, 0);
roomGroup.add(rightWall);

// 側邊門／鐵捲門
const doorGroup = new THREE.Group();
roomGroup.add(doorGroup);

const frameMat = new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.8 });
const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 4.4), frameMat);
doorFrameTop.position.set(0, 3.85, 0);
const pillarLeft = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.2, 0.85), frameMat);
pillarLeft.position.set(0, 2.1, -1.85);
const pillarRight = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.2, 0.85), frameMat);
pillarRight.position.set(0, 2.1, 1.85);
const keypadMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.24, 0.6, 0.38),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xef4444, emissiveIntensity: 0.75 })
);
keypadMesh.position.set(-0.35, 1.65, -2.35);
doorGroup.add(doorFrameTop, pillarLeft, pillarRight, keypadMesh);

const doorPivot = new THREE.Group();
doorPivot.position.set(0, 0, -1.45);
doorGroup.add(doorPivot);

const doorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.25 });
const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.55, 2.9), doorMat);
doorMesh.position.set(0, 1.775, 1.45);
doorMesh.castShadow = true;
const handleMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.45, 0.14, 0.18),
  new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.3 })
);
handleMesh.position.set(0, 1.55, 2.45);
doorPivot.add(doorMesh, handleMesh);

// 鐵捲門
const rollerGroup = new THREE.Group();
rollerGroup.visible = false;
doorGroup.add(rollerGroup);

const railMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.8, roughness: 0.3 });
for (const rz of [-1.46, 1.46]) {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.7, 0.22), railMat);
  rail.position.set(0, 1.85, rz);
  rollerGroup.add(rail);
  const groove = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.65, 0.08), new THREE.MeshStandardMaterial({ color: 0x0b0f14 }));
  groove.position.set(-0.08, 1.85, rz > 0 ? rz - 0.08 : rz + 0.08);
  rollerGroup.add(groove);
}

const housingBox = new THREE.Mesh(
  new THREE.BoxGeometry(0.68, 0.62, 3.32),
  new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 })
);
housingBox.position.set(-0.04, 3.78, 0);
rollerGroup.add(housingBox);

const shutterSlats = [];
const SHUTTER_TOP_Y = 3.5;
const shutterHitGroup = new THREE.Group();
rollerGroup.add(shutterHitGroup);

for (let i = 0; i < 14; i++) {
  const isBottomBar = i === 0;
  const slat = new THREE.Mesh(
    new THREE.BoxGeometry(isBottomBar ? 0.22 : 0.14, isBottomBar ? 0.28 : 0.22, 2.78),
    new THREE.MeshStandardMaterial({ color: isBottomBar ? 0x475569 : (i % 2 === 0 ? 0x7c8b9b : 0x667586), metalness: 0.68, roughness: 0.32 })
  );
  const baseY = 0.14 + i * 0.25;
  slat.position.set(0, baseY, 0);
  slat.userData.baseY = baseY;
  slat.castShadow = true;
  if (isBottomBar) {
    const pullHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.55), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
    pullHandle.position.set(-0.14, -0.02, 0);
    slat.add(pullHandle);
  }
  shutterSlats.push(slat);
  shutterHitGroup.add(slat);
}

// 封面風格高聳雙扇鑄鐵校門（對稱往門洞中央延伸）
const gatePivotLeft = new THREE.Group();
const gatePivotRight = new THREE.Group();
gatePivotLeft.position.set(0, 0, -2.25);
gatePivotRight.position.set(0, 0, 2.25);
const gateGroup = new THREE.Group();
gateGroup.add(gatePivotLeft, gatePivotRight);
roomGroup.add(gateGroup);

function buildHighGate() {
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x26303c, metalness: 0.55, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.3 });

  const leafW = 0.16, leafH = 3.3, leafD = 2.2;
  for (const [pivot, dir] of [[gatePivotLeft, 1], [gatePivotRight, -1]]) {
    while (pivot.children.length > 0) pivot.remove(pivot.children[0]);

    for (const hy of [0.25, 1.65, leafH - 0.12]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.14, leafD), ironMat);
      rail.position.set(0, hy, dir * leafD / 2);
      pivot.add(rail);
    }
    for (const bz of [0.08, leafD - 0.08]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(leafW + 0.04, leafH, 0.14), ironMat);
      post.position.set(0, leafH / 2, dir * bz);
      pivot.add(post);
    }
    for (let i = 1; i <= 7; i++) {
      const zOffset = dir * (i * (leafD / 8));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, leafH, 8), ironMat);
      bar.position.set(0, leafH / 2, zOffset);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 4), goldMat);
      spike.position.set(0, leafH + 0.12, zOffset);
      pivot.add(bar, spike);
    }
  }
}

let shutterProgress = 0;
let colliders = [];
let interactables = [];
let floatingItems = [];
let flickerLamps = [];
let alarmLightObj = null;

function clearProps() {
  while (propsGroup.children.length > 0) propsGroup.remove(propsGroup.children[0]);
  colliders = [];
  interactables = [];
  floatingItems = [];
  flickerLamps = [];
  alarmLightObj = null;
}

function addColliderBox(x, z, w, d) {
  colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
}

function registerInteractable(mesh, onClick) {
  mesh.traverse((child) => {
    if (child.isMesh) child.userData.onClick = onClick;
  });
  interactables.push(mesh);
}

function addWallWindow(x, y, z, rotY = 0, w = 2.6, h = 1.9, glassColor = 0x16243a, addGlow = false) {
  const g = new THREE.Group();
  const fMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.6 });
  const bMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.35, roughness: 0.6 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.14), fMat);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: glassColor, side: THREE.DoubleSide }));
  glass.position.z = 0.08;
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.16), bMat);
  const barH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.16), bMat);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.12, 0.34), fMat);
  sill.position.set(0, -h / 2 - 0.08, 0.12);
  g.add(frame, glass, barV, barH, sill);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  propsGroup.add(g);

  if (addGlow) {
    const winGlow = new THREE.PointLight(glassColor === 0x3a2f1d ? 0xffd27d : 0x60a5fa, 0.9, 9);
    const offset = new THREE.Vector3(0, 0, 1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    winGlow.position.set(x + offset.x, y, z + offset.z);
    propsGroup.add(winGlow);
  }
}

function addClueMarker(x, y, z, colorHex, phase = 0) {
  const marker = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.24, 4),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 })
  );
  marker.rotation.x = Math.PI;
  marker.position.set(x, y, z);
  marker.userData.baseY = y;
  marker.userData.phase = phase;
  marker.userData.spin = true;
  propsGroup.add(marker);
  floatingItems.push(marker);
  return marker;
}

function createDeskSet(x, z, withBook = false) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.85 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.1, 0.85), woodMat);
  deskTop.position.set(0, 0.95, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  group.add(deskTop);
  for (const lx of [-0.58, 0.58]) {
    for (const lz of [-0.33, 0.33]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), metalMat);
      leg.position.set(lx, 0.475, lz);
      group.add(leg);
    }
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.72), woodMat);
  seat.position.set(0, 0.55, 0.76);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.5, 0.08), woodMat);
  backrest.position.set(0, 0.82, 1.1);
  group.add(seat, backrest);
  if (withBook) {
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.28), new THREE.MeshStandardMaterial({ color: 0x7c2d12 }));
    book.position.set(-0.2, 1.04, 0.05);
    book.rotation.y = 0.25;
    group.add(book);
  }
  group.position.set(x, 0, z);
  propsGroup.add(group);
  addColliderBox(x, z + 0.2, 1.15, 1.25);
}

function createAttendanceBook(x, y, z) {
  const g = new THREE.Group();
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.48), new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.7 }));
  const pageLeft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.42), new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfde68a, emissiveIntensity: 0.16 }));
  pageLeft.position.set(-0.15, 0.025, 0);
  const pageRight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.42), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, emissive: 0xfde68a, emissiveIntensity: 0.16 }));
  pageRight.position.set(0.15, 0.025, 0);
  g.add(cover, pageLeft, pageRight);
  g.position.set(x, y, z);
  g.rotation.y = -0.18;
  propsGroup.add(g);
  const marker = addClueMarker(x, y + 0.48, z, 0xfacc15, 0.2);
  marker.visible = !state.solvedClues[0];
  registerInteractable(g, () => openClassroomClue(0, marker));
}

function createExamPaper(x, y, z) {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.025, 0.66), new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.22 }));
  const redMark = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.08), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
  redMark.position.set(0.12, 0.01, -0.18);
  g.add(paper, redMark);
  g.position.set(x, y, z);
  g.rotation.y = 0.24;
  propsGroup.add(g);
  const marker = addClueMarker(x, y + 0.46, z, 0x38bdf8, 1.5);
  marker.visible = !state.solvedClues[1];
  registerInteractable(g, () => openClassroomClue(1, marker));
}

function createStudentIdCard(x, y, z) {
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.22), new THREE.MeshStandardMaterial({ color: 0xfce7f3, emissive: 0xf472b6, emissiveIntensity: 0.3 }));
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 6, 16), new THREE.MeshStandardMaterial({ color: 0xbe185d }));
  strap.rotation.x = Math.PI / 2;
  strap.position.set(0, 0, -0.22);
  g.add(card, strap);
  g.position.set(x, y, z);
  g.rotation.y = 0.6;
  propsGroup.add(g);
  const marker = addClueMarker(x, y + 0.48, z, 0xf472b6, 2.8);
  marker.visible = !state.solvedClues[2];
  registerInteractable(g, () => openClassroomClue(2, marker));
}

function createCorridorSign(x, y, z, rotY, colorHex, accentHex, idx, w = 1.1, h = 0.85) {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), new THREE.MeshStandardMaterial({ color: colorHex, emissive: accentHex, emissiveIntensity: 0.2 }));
  const border = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.04), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
  border.position.z = -0.02;
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.16, 0.075), new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: state.collectedLetters[idx] ? 0.05 : 0.45 }));
  headerBar.position.set(0, h / 2 - 0.18, 0.005);
  g.add(border, board, headerBar);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  propsGroup.add(g);
  const marker = addClueMarker(x + Math.sin(rotY) * 0.28, y + h / 2 + 0.34, z + Math.cos(rotY) * 0.28, accentHex, idx * 1.2);
  marker.visible = !state.collectedLetters[idx];
  registerInteractable(g, () => openCorridorCubeQuiz(idx, headerBar, marker));
}

function createLunchBox(x, y, z, idx) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.32), new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: state.collectedLetters[idx] ? 0.05 : 0.22 }));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.34), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: state.collectedLetters[idx] ? 0.05 : 0.28 }));
  lid.position.y = 0.1;
  g.add(base, lid);
  g.position.set(x, y, z);
  g.rotation.y = 0.35;
  propsGroup.add(g);
  const marker = addClueMarker(x, y + 0.55, z, 0x38bdf8, 1.4);
  marker.visible = !state.collectedLetters[idx];
  registerInteractable(g, () => openCorridorCubeQuiz(idx, lid, marker));
}

function buildClassroomProps() {
  const board = new THREE.Mesh(new THREE.BoxGeometry(7.8, 2.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x1b332b, roughness: 0.7 }));
  board.position.set(0, 2.45, -6.75);
  propsGroup.add(board);

  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x475569, emissiveIntensity: 0.25 }));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(5.2, 3.6, -6.72);
  propsGroup.add(clock);

  addWallWindow(-7.76, 3.2, -3.8, Math.PI / 2, 2.6, 2.0, 0x162844, true);
  addWallWindow(-7.76, 3.2, 0.0,  Math.PI / 2, 2.6, 2.0, 0x162844, false);
  addWallWindow(-7.76, 3.2, 3.8,  Math.PI / 2, 2.6, 2.0, 0x162844, true);

  const podium = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 1.15), new THREE.MeshStandardMaterial({ color: 0x4b3a2f }));
  podium.position.set(0, 0.575, -4.4);
  podium.castShadow = true;
  propsGroup.add(podium);
  addColliderBox(0, -4.4, 2.4, 1.0);

  const closet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.9, 2.6), new THREE.MeshStandardMaterial({ color: 0x3b4a52, roughness: 0.8 }));
  closet.position.set(-7.1, 1.45, -3.5);
  closet.castShadow = true;
  propsGroup.add(closet);
  addColliderBox(-7.1, -3.5, 1.1, 2.3);

  let idx = 0;
  for (const x of [-4.6, -0.9, 2.8]) {
    for (const z of [-2.2, 0.6, 3.2]) {
      createDeskSet(x, z, idx % 2 === 0);
      idx++;
    }
  }

  createAttendanceBook(0.2, 1.17, -4.4);
  createExamPaper(-0.9, 1.02, 0.6);
  createStudentIdCard(-5.8, 0.04, -2.6);
}

function buildCorridorProps() {
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x3b4a52, roughness: 0.75 });
  for (let i = -2; i <= 2; i++) {
    const z = i * 3.5;
    const leftLocker = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 2.5), lockerMat);
    leftLocker.position.set(-4.0, 1.4, z);
    leftLocker.castShadow = true;
    propsGroup.add(leftLocker);
    addColliderBox(-4.0, z, 0.8, 2.2);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.45), new THREE.MeshStandardMaterial({ color: 0xdbeafe, emissive: 0x60a5fa, emissiveIntensity: 0.55 }));
    lamp.position.set(0, 4.45, z);
    lamp.userData.phase = i * 1.9;
    propsGroup.add(lamp);
    flickerLamps.push(lamp);
  }

  addWallWindow(4.36, 3.3, 6.8,  -Math.PI / 2, 2.4, 1.6, 0x16243a, false);
  addWallWindow(4.36, 3.3, 2.6,  -Math.PI / 2, 2.4, 1.6, 0x16243a, true);
  addWallWindow(4.36, 3.3, -0.8, -Math.PI / 2, 1.8, 1.6, 0x16243a, false);
  addWallWindow(4.36, 3.3, -8.2, -Math.PI / 2, 2.4, 1.6, 0x16243a, true);

  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 2.8), new THREE.MeshStandardMaterial({ color: 0x5c4738 }));
  bench.position.set(-2.5, 0.275, 4.6);
  propsGroup.add(bench);
  addColliderBox(-2.5, 4.6, 0.9, 2.4);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 12), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  bucket.position.set(2.6, 0.28, 3.2);
  propsGroup.add(bucket);
  addColliderBox(2.6, 3.2, 0.55, 0.55);

  createCorridorSign(-3.48, 2.1, 1.4, Math.PI / 2, 0xfef3c7, 0xfacc15, 0, 1.2, 0.9);
  createLunchBox(-2.45, 0.64, 4.2, 1);
  createCorridorSign(4.28, 2.0, -7.2, -Math.PI / 2, 0xd1fae5, 0x34d399, 2, 1.0, 0.72);
  createCorridorSign(-3.48, 1.9, -5.6, Math.PI / 2, 0xf1f5f9, 0xa78bfa, 3, 0.92, 1.15);
}

function buildGuardHallProps() {
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 1.3), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 }));
  counter.position.set(-1.2, 0.575, -3.2);
  counter.castShadow = true;
  propsGroup.add(counter);
  addColliderBox(-1.2, -3.2, 4.5, 1.4);

  addWallWindow(3.2, 3.2, -6.76, 0, 3.2, 1.7, 0x3a2f1d, true);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  mug.position.set(-2.5, 1.26, -3.05);
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 14), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 }));
  keyRing.rotation.x = Math.PI / 2;
  keyRing.position.set(0.35, 1.17, -3.15);
  propsGroup.add(mug, keyRing);

  const monitorWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 0.25), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0ea5e9, emissiveIntensity: 0.45 }));
  monitorWall.position.set(-1.2, 2.5, -6.65);
  propsGroup.add(monitorWall);

  const alarmBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.34, 12), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.0 }));
  alarmBeacon.position.set(3.2, 2.5, -5.8);
  propsGroup.add(alarmBeacon);
  const alarmLight = new THREE.PointLight(0xef4444, 3.0, 12);
  alarmLight.position.set(3.2, 2.5, -5.2);
  propsGroup.add(alarmLight);
  alarmLightObj = { beacon: alarmBeacon, light: alarmLight };

  const monitorBtn = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.28), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.55 }));
  monitorBtn.position.set(-2.4, 2.4, -6.45);
  propsGroup.add(monitorBtn);
  const m0 = addClueMarker(-2.4, 3.05, -6.45, 0x38bdf8, 0.4);
  m0.visible = !state.guardDone[0];
  registerInteractable(monitorBtn, () => openGuardTask(0, monitorBtn, m0));

  const logBook = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.48), new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfacc15, emissiveIntensity: 0.35 }));
  logBook.position.set(-1.2, 1.2, -3.2);
  propsGroup.add(logBook);
  const m1 = addClueMarker(-1.2, 1.65, -3.2, 0xfacc15, 1.2);
  m1.visible = !state.guardDone[1];
  registerInteractable(logBook, () => openGuardTask(1, logBook, m1));

  const breakerBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.35), new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.45 }));
  breakerBox.position.set(3.2, 1.5, -5.8);
  propsGroup.add(breakerBox);
  const m2 = addClueMarker(3.2, 2.15, -5.8, 0xef4444, 2.2);
  m2.visible = !state.guardDone[2];
  registerInteractable(breakerBox, () => openGuardTask(2, breakerBox, m2));
}

function buildSchoolGateProps() {
  const wallBrickMat = new THREE.MeshStandardMaterial({ color: 0x333b45, roughness: 0.88 });
  const pillarStoneMat = new THREE.MeshStandardMaterial({ color: 0x47515e, roughness: 0.75 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.72, roughness: 0.35 });

  const guardHouse = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.4, 3.0), wallBrickMat);
  guardHouse.position.set(4.8, 1.7, -6.6);
  guardHouse.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 3.6), new THREE.MeshStandardMaterial({ color: 0x222933 }));
  roof.position.set(4.8, 3.5, -6.6);
  propsGroup.add(guardHouse, roof);
  addColliderBox(4.8, -6.6, 4.0, 3.5);
  addWallWindow(4.8, 1.9, -5.02, 0, 1.8, 1.2, 0x3a2f1d, true);

  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.5, 1.3), pillarStoneMat);
  leftPillar.position.set(11.4, 2.25, -2.85);
  const leftLantern = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.8 }));
  leftLantern.position.set(11.4, 4.6, -2.85);
  propsGroup.add(leftPillar, leftLantern);
  addColliderBox(11.4, -2.85, 1.5, 1.5);

  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.5, 1.3), pillarStoneMat);
  rightPillar.position.set(11.4, 2.25, 2.85);
  const rightLantern = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.8 }));
  rightLantern.position.set(11.4, 4.6, 2.85);
  propsGroup.add(rightPillar, rightLantern);
  addColliderBox(11.4, 2.85, 1.5, 1.5);

  const leftFence = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.9, 6.2), wallBrickMat);
  leftFence.position.set(11.4, 0.95, -6.5);
  const leftBars = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 6.0), ironMat);
  leftBars.position.set(11.4, 2.65, -6.5);
  propsGroup.add(leftFence, leftBars);
  addColliderBox(11.4, -6.5, 0.6, 6.5);

  const rightFence = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.9, 6.2), wallBrickMat);
  rightFence.position.set(11.4, 0.95, 6.5);
  const rightBars = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 6.0), ironMat);
  rightBars.position.set(11.4, 2.65, 6.5);
  propsGroup.add(rightFence, rightBars);
  addColliderBox(11.4, 6.5, 0.6, 6.5);

  const schoolBench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 2.4), new THREE.MeshStandardMaterial({ color: 0x47515e }));
  schoolBench.position.set(-2.0, 0.3, -7.5);
  propsGroup.add(schoolBench);
  addColliderBox(-2.0, -7.5, 1.1, 2.6);

  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 38), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }));
  sidewalk.position.set(15.2, -0.14, 0);
  const road = new THREE.Mesh(new THREE.BoxGeometry(18, 0.24, 40), new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.92 }));
  road.position.set(26.8, -0.18, 0);
  propsGroup.add(sidewalk, road);

  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  for (let i = -4; i <= 4; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.04, 0.62), stripeMat);
    stripe.position.set(21.5, -0.04, i * 1.35);
    propsGroup.add(stripe);
  }

  const taxi = new THREE.Group();
  const taxiBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 4.4), new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.2 }));
  taxiBody.position.y = 0.65;
  const taxiCabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 2.2), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
  taxiCabin.position.set(0, 1.32, 0.15);
  const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.28), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  taxiSign.position.set(0, 1.72, 0.15);
  taxi.add(taxiBody, taxiCabin, taxiSign);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  for (const wx of [-1.05, 1.05]) {
    for (const wz of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      taxi.add(wheel);
    }
  }
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const lx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), headMat);
    hl.position.set(lx, 0.72, -2.22);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), tailMat);
    tl.position.set(lx, 0.72, 2.22);
    taxi.add(hl, tl);
  }
  const taxiGlow = new THREE.PointLight(0xfef08a, 2.2, 12);
  taxiGlow.position.set(0, 1.1, -3.2);
  taxi.add(taxiGlow);
  taxi.position.set(24.5, 0, 1.5);
  propsGroup.add(taxi);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.0 });
  for (const [lx, lz] of [[7.2, -6.5], [7.2, 6.5], [16.2, -6.0], [16.2, 6.0], [29.5, -8.5], [29.5, 8.5]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.4, 10), poleMat);
    pole.position.set(lx, 2.7, lz);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), bulbMat);
    lamp.position.set(lx, 5.4, lz);
    propsGroup.add(pole, lamp);
    if (lx < 13) addColliderBox(lx, lz, 0.5, 0.5);
    const streetGlow = new THREE.PointLight(0xffd27d, 2.0, 16);
    streetGlow.position.set(lx, 5.0, lz);
    propsGroup.add(streetGlow);
  }
}

// 獨立的 3D 禁閉小房間
function buildDetentionRoom(npcIdx) {
  clearProps();
  floorMat.color.setHex(0x181316);
  wallMat.color.setHex(0x211519);
  scene.fog.color.setHex(0x0b0608);

  floorMesh.scale.set(7.5 / 16, 1, 7.5 / 14);
  backWall.visible = leftWall.visible = rightWall.visible = true;
  backWall.scale.set(7.5 / 16, 1, 1);
  backWall.position.set(0, 3.0, -3.75);
  leftWall.scale.set(1, 1, 7.5 / 14);
  leftWall.position.set(-3.75, 3.0, 0);
  rightWall.scale.set(1, 1, 7.5 / 14);
  rightWall.position.set(3.75, 3.0, 0);
  doorGroup.visible = false;
  gateGroup.visible = false;

  addWallWindow(-3.62, 3.5, 0, Math.PI / 2, 1.8, 0.7, 0x16243a, false);

  const miniBoard = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.12), new THREE.MeshStandardMaterial({ color: 0x16241f, roughness: 0.75 }));
  miniBoard.position.set(0, 2.3, -3.52);
  const dimLight = new THREE.PointLight(DETENTION_NPCS[npcIdx].color, 2.6, 12);
  dimLight.position.set(0, 3.2, -0.8);
  propsGroup.add(miniBoard, dimLight);

  detentionNpcMeshes.forEach((m, i) => {
    m.visible = i === npcIdx;
    if (i === npcIdx) m.position.set(0, 0, -1.6);
  });
}

const playerPos = new THREE.Vector3(-2.6, 1.4, 4.6);

// ========== 3D 主角（女高中生） ==========
const playerGroup = new THREE.Group();
scene.add(playerGroup);
const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.7 });
const hairMat = new THREE.MeshStandardMaterial({ color: 0x221a16, roughness: 0.85 });
const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
const skirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.6 });

const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.4), skinMat);
pHead.position.set(0, 1.56, 0);
pHead.castShadow = true;
const pHairTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.44), hairMat);
pHairTop.position.set(0, 1.72, 0.01);
const pHairBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 0.14), hairMat);
pHairBack.position.set(0, 1.5, 0.18);
const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.26), shirtMat);
pTorso.position.set(0, 1.1, 0);
pTorso.castShadow = true;
const pRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
pRibbon.position.set(0, 1.24, -0.14);
const pSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.36, 10), skirtMat);
pSkirt.position.set(0, 0.72, 0);
pSkirt.castShadow = true;
const pBackpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.2), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
pBackpack.position.set(0, 1.08, 0.22);
playerGroup.add(pHead, pHairTop, pHairBack, pTorso, pRibbon, pSkirt, pBackpack);

const pLeftArmPivot = new THREE.Group();
pLeftArmPivot.position.set(-0.29, 1.28, 0);
const pLeftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), shirtMat);
pLeftArm.position.set(0, -0.2, 0);
pLeftArmPivot.add(pLeftArm);
playerGroup.add(pLeftArmPivot);

const pRightArmPivot = new THREE.Group();
pRightArmPivot.position.set(0.29, 1.28, 0);
const pRightArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), shirtMat);
pRightArm.position.set(0, -0.2, 0);
const pTorchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 }));
pTorchBody.rotation.x = Math.PI / 2;
pTorchBody.position.set(0, -0.38, -0.14);
const pTorchLens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
pTorchLens.position.set(0, -0.38, -0.27);
pTorchLens.rotation.y = Math.PI;
pRightArmPivot.add(pRightArm, pTorchBody, pTorchLens);
playerGroup.add(pRightArmPivot);

const pLeftLegPivot = new THREE.Group();
pLeftLegPivot.position.set(-0.12, 0.56, 0);
const pLeftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), skinMat);
pLeftLeg.position.set(0, -0.24, 0);
const pLeftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), shoeMat);
pLeftShoe.position.set(0, -0.5, -0.04);
pLeftLegPivot.add(pLeftLeg, pLeftShoe);
playerGroup.add(pLeftLegPivot);

const pRightLegPivot = new THREE.Group();
pRightLegPivot.position.set(0.12, 0.56, 0);
const pRightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), skinMat);
pRightLeg.position.set(0, -0.24, 0);
const pRightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), shoeMat);
pRightShoe.position.set(0, -0.5, -0.04);
pRightLegPivot.add(pRightLeg, pRightShoe);
playerGroup.add(pRightLegPivot);

// 升級版校貓「黑炭」（加上深灰微光，暗處也清楚可見）
const catGroup = new THREE.Group();
const catMat = new THREE.MeshStandardMaterial({
  color: 0x262f3d,
  emissive: 0x1e293b,
  emissiveIntensity: 0.45,
  roughness: 0.8
});
const catEyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
const catBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.5), catMat);
catBody.position.set(0, 0.22, 0);
const catHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.26), catMat);
catHead.position.set(0, 0.42, -0.2);
const catCollar = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.05, 0.27), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 }));
catCollar.position.set(0, 0.31, -0.18);
const catBell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }));
catBell.position.set(0, 0.28, -0.32);
catGroup.add(catBody, catHead, catCollar, catBell);

for (const ex of [-0.09, 0.09]) {
  const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), catMat);
  ear.position.set(ex, 0.58, -0.2);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), catEyeMat);
  eye.position.set(ex * 0.8, 0.44, -0.33);
  catGroup.add(ear, eye);
}
const catTailPivot = new THREE.Group();
catTailPivot.position.set(0, 0.28, 0.24);
const catTail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 6), catMat);
catTail.position.set(0, 0.18, 0.12);
catTail.rotation.x = 0.5;
catTailPivot.add(catTail);
catGroup.add(catTailPivot);
scene.add(catGroup);

let catHopTimer = 0;
function catReact(msg) {
  catHopTimer = 0.45;
  playMeow();
  if (msg) showToast(`🐱 黑炭：${msg}`);
}

function createQuestionerMesh(colorHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.44, 1.35, 12),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.45, transparent: true, opacity: 0.92 })
  );
  body.position.y = 0.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: colorHex, emissiveIntensity: 0.25 }));
  head.position.y = 1.78;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 20), new THREE.MeshBasicMaterial({ color: colorHex }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 2.22;
  g.add(body, head, halo);
  return g;
}

const detentionNpcMeshes = DETENTION_NPCS.map((npc) => {
  const m = createQuestionerMesh(npc.color);
  m.visible = false;
  scene.add(m);
  return m;
});

let state = {
  active: false, stageIdx: 0, score: 0, hp: 3,
  discoveredDigits: ["?", "?", "?"],
  solvedClues: [false, false, false],
  collectedLetters: [false, false, false, false],
  guardDone: [false, false, false],
  doorLocked: true, doorOpen: false, modalOpen: false,
  inDetention: false, detentionNpcIdx: 0,
  savedPos: null, savedYaw: 0, savedDoorLocked: true, savedDoorOpen: false,
  yaw: 0, pitch: 0.08, dragging: false, lastX: 0, lastY: 0, stepTimer: 0
};

let playerFacingYaw = state.yaw;
let lastPlayerX = playerPos.x;
let lastPlayerZ = playerPos.z;

const codeKeys = {};
addEventListener("keydown", (e) => {
  codeKeys[e.code] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.code === "KeyE" && state.active && !state.modalOpen && !state.inDetention) onDoorInteract();
});
addEventListener("keyup", (e) => { codeKeys[e.code] = false; });
addEventListener("blur", () => {
  for (const k in codeKeys) codeKeys[k] = false;
  state.dragging = false;
});

document.querySelectorAll(".pad-btn").forEach((btn) => {
  const key = btn.dataset.key;
  const press = (e) => { e.preventDefault(); e.stopPropagation(); ensureAudio(); codeKeys[key] = true; };
  const release = (e) => { e.preventDefault(); e.stopPropagation(); codeKeys[key] = false; };
  btn.addEventListener("pointerdown", press);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointerleave", release);
  btn.addEventListener("pointercancel", release);
});

const mobileEBtn = document.getElementById("mobile-e-btn");
if (mobileEBtn) {
  mobileEBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    ensureAudio();
    if (state.active && !state.modalOpen && !state.inDetention) onDoorInteract();
  });
}

renderer.domElement.addEventListener("pointerdown", (e) => {
  ensureAudio();
  renderer.domElement.focus();
  state.dragging = true;
  state.lastX = e.clientX;
  state.lastY = e.clientY;
  if (!state.active || state.modalOpen || state.inDetention) return;

  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);

  const hitsObj = ray.intersectObjects(interactables, true);
  if (hitsObj.length > 0 && hitsObj[0].object.userData.onClick) {
    hitsObj[0].object.userData.onClick();
    return;
  }

  const doorTargets = state.stageIdx === 1 ? [shutterHitGroup, housingBox] : [doorMesh, keypadMesh];
  if (ray.intersectObjects(doorTargets, true).length > 0 || ray.intersectObject(keypadMesh, true).length > 0 || ray.intersectObject(gateGroup, true).length > 0) {
    onDoorInteract();
  }
});
addEventListener("pointermove", (e) => {
  if (!state.dragging) return;
  state.yaw -= (e.clientX - state.lastX) * 0.007;
  state.pitch = THREE.MathUtils.clamp(state.pitch + (e.clientY - state.lastY) * 0.004, -0.35, 0.55);
  state.lastX = e.clientX;
  state.lastY = e.clientY;
});
addEventListener("pointerup", () => { state.dragging = false; });

const narrationEl = document.getElementById("narration");
const narrationTextEl = document.getElementById("narration-text");
const toastEl = document.getElementById("toast");
let toastTimer = null;

function showNarration(text) {
  narrationTextEl.textContent = text;
  narrationEl.style.display = "flex";
}
document.getElementById("narration-close").onclick = () => {
  narrationEl.style.display = "none";
  renderer.domElement.focus();
};

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = "none"; }, 2600);
}

function getLetterProgressText() {
  return CORRIDOR_CUBES.map((item, i) => (state.collectedLetters[i] ? item.letter : "_")).join("");
}

function updateHUD() {
  const st = STAGES[state.stageIdx];
  if (state.inDetention) {
    document.getElementById("stage-label").textContent = `禁閉小房間｜${DETENTION_NPCS[state.detentionNpcIdx].name}罰背單字中`;
  } else {
    let extra = "";
    if (st.key === "classroom") extra = `｜密碼線索：${state.discoveredDigits.join("")}`;
    if (st.key === "corridor") extra = `｜收集字母：${getLetterProgressText()}`;
    if (st.key === "guard_hall") extra = `｜警衛室排查：${state.guardDone.filter(Boolean).length}/3`;
    const doorState = state.doorLocked ? "🔒門鎖" : state.doorOpen ? "🔓門開" : "🚪可開門";
    document.getElementById("stage-label").textContent = `${st.name}（${doorState}${extra}）`;
  }
  document.getElementById("score-label").textContent = `⭐ ${state.score}`;
  document.getElementById("hp-label").textContent = "❤️".repeat(state.hp) + "🖤".repeat(Math.max(0, 3 - state.hp));
  keypadMesh.material.emissive.setHex(state.doorLocked ? 0xef4444 : 0x10b981);
}

function applyStageTheme(restoreState = false) {
  const st = STAGES[state.stageIdx];
  floorMat.color.setHex(st.floor);
  wallMat.color.setHex(st.wall);
  scene.fog.color.setHex(st.fog);

  floorMesh.scale.set(st.roomW / 16, 1, st.roomD / 14);
  backWall.scale.set(st.roomW / 16, 1, 1);
  backWall.position.set(0, 3.0, -st.roomD / 2);
  leftWall.scale.set(1, 1, st.roomD / 14);
  leftWall.position.set(-st.roomW / 2, 3.0, 0);

  const isGate = st.key === "school_gate";
  rightWall.visible = backWall.visible = leftWall.visible = !isGate;
  rightWall.scale.set(1, 1, st.roomD / 14);
  rightWall.position.set(st.roomW / 2, 3.0, 0);

  doorGroup.visible = !isGate;
  gateGroup.visible = isGate;
  if (isGate) {
    gateGroup.position.set(11.4, 0, 0);
    buildHighGate();
  } else {
    doorGroup.position.set(st.roomW / 2 - 0.1, 0, st.doorZ);
    doorPivot.rotation.y = 0;
  }

  shutterProgress = 0;
  shutterSlats.forEach((slat) => { slat.visible = true; slat.position.y = slat.userData.baseY; });

  const isRoller = st.key === "corridor";
  rollerGroup.visible = isRoller;
  doorPivot.visible = !isRoller;

  clearProps();
  if (st.key === "classroom") buildClassroomProps();
  if (st.key === "corridor") buildCorridorProps();
  if (st.key === "guard_hall") buildGuardHallProps();
  if (st.key === "school_gate") buildSchoolGateProps();

  if (restoreState && state.savedPos) {
    playerPos.copy(state.savedPos);
    state.yaw = state.savedYaw;
    state.doorLocked = state.savedDoorLocked;
    state.doorOpen = state.savedDoorOpen;
  } else {
    playerPos.set(...st.spawn);
    state.doorLocked = !isGate;
    state.doorOpen = false;
    showNarration(NARRATIONS[st.key]);
  }

  lastPlayerX = playerPos.x;
  lastPlayerZ = playerPos.z;
  playerFacingYaw = state.yaw;
  playerGroup.position.set(playerPos.x, 0, playerPos.z);
  catGroup.position.set(playerPos.x - 1.15, 0, playerPos.z - 0.85);

  // 直接把相機定位到主角身後上方，一開場就能清楚看到主角與黑炭
  const initCamDist = 3.6;
  camera.position.set(
    playerPos.x + Math.sin(state.yaw) * initCamDist,
    2.4,
    playerPos.z + Math.cos(state.yaw) * initCamDist
  );
  camera.lookAt(playerPos.x, 1.35, playerPos.z - 1.2);

  doorMat.color.setHex(state.doorLocked ? 0x475569 : 0x10b981);
  updateHUD();
}

function triggerDetention(correctAnsMsg) {
  if (state.hp <= 0) return endGame(false);
  const npcIdx = Math.min(state.stageIdx, DETENTION_NPCS.length - 1);
  state.inDetention = true;
  state.detentionNpcIdx = npcIdx;
  state.savedPos = playerPos.clone();
  state.savedYaw = state.yaw;
  state.savedDoorLocked = state.doorLocked;
  state.savedDoorOpen = state.doorOpen;

  narrationEl.style.display = "none";
  buildDetentionRoom(npcIdx);
  playerPos.set(0, 1.4, 2.0);
  lastPlayerX = playerPos.x;
  lastPlayerZ = playerPos.z;
  state.yaw = playerFacingYaw = 0;
  playerGroup.position.set(0, 0, 2.0);
  catGroup.position.set(-1.3, 0, 1.2);
  camera.position.set(0, 2.3, 4.8);
  camera.lookAt(0, 1.3, -1.5);
  updateHUD();
  showDetentionMemorizeModal(npcIdx, correctAnsMsg);
}

function showDetentionMemorizeModal(npcIdx, correctAnsMsg) {
  const npc = DETENTION_NPCS[npcIdx];
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = `🚨 被 ${npc.name} 抓進小房間！`;
  document.getElementById("modal-title").textContent = `${correctAnsMsg ? correctAnsMsg + "\n" : ""}${npc.line}`;
  document.getElementById("modal-body").innerHTML = npc.words
    .map((w, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;margin:8px 0;background:#1f2933;border:1px solid #4b5563;border-radius:8px;font-size:16px;"><span style="color:#94a3b8;">${i + 1}. ${w.zh}</span><strong style="color:#34d399;letter-spacing:1px;">${w.en}</strong></div>`)
    .join("");
  document.getElementById("modal-footer").innerHTML = `<button id="start-vocab-quiz" class="primary-btn" style="margin-top:0;">我背好了，開始測驗</button>`;
  document.getElementById("modal").style.display = "flex";
  document.getElementById("start-vocab-quiz").onclick = () => showDetentionQuizStep(npcIdx, 0);
}

function showDetentionQuizStep(npcIdx, step) {
  const npc = DETENTION_NPCS[npcIdx];
  const word = npc.words[step];
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = `${npc.name} 單字抽考（第 ${step + 1}/3 題）`;
  document.getElementById("modal-title").textContent = `請輸入「${word.zh}」的英文單字：`;
  document.getElementById("modal-body").innerHTML = `
    <input id="vocab-input" placeholder="輸入英文單字" autocomplete="off"
      style="width:100%;box-sizing:border-box;padding:12px;font-size:18px;text-align:center;letter-spacing:2px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#f8fafc;" />
    <div id="vocab-msg" style="margin-top:8px;font-size:13px;color:#fca5a5;min-height:18px;"></div>`;
  document.getElementById("modal-footer").innerHTML = `<button id="vocab-submit" class="primary-btn" style="margin-top:0;">送出答案</button>`;
  document.getElementById("modal").style.display = "flex";

  const inputEl = document.getElementById("vocab-input");
  const msgEl = document.getElementById("vocab-msg");
  setTimeout(() => inputEl.focus(), 50);

  const checkAns = () => {
    if (inputEl.value.trim().toLowerCase() === word.en.toLowerCase()) {
      feedbackCorrect();
      if (step < npc.words.length - 1) showDetentionQuizStep(npcIdx, step + 1);
      else {
        state.inDetention = false;
        closeModal();
        applyStageTheme(true);
        catReact(`喵～好險！${npc.name} 放我們回去了！`);
      }
    } else {
      feedbackWrong();
      msgEl.textContent = `不對喔，開頭字母是「${word.en[0]}」，共有 ${word.en.length} 個字母，再試一次！`;
      inputEl.select();
    }
  };
  document.getElementById("vocab-submit").onclick = checkAns;
  inputEl.addEventListener("keydown", (e) => { if (e.key === "Enter") checkAns(); });
}

function onDoorInteract() {
  const st = STAGES[state.stageIdx];
  const targetPos = st.key === "school_gate" ? gateGroup.position : doorGroup.position;
  if (playerPos.distanceTo(targetPos) > 6.5) return showToast("先走到大門前再點擊或按 E。");

  if (!state.doorLocked) {
    state.doorOpen = !state.doorOpen;
    if (st.key === "corridor" && state.doorOpen) playShutterRumble();
    else playDoorSound();
    if (st.key === "school_gate" && state.doorOpen) catReact("喵！大門推開了！快上計程車逃走！");
    else showToast(state.doorOpen ? `🔓 ${st.doorLabel}已開啟！` : `🚪 ${st.doorLabel}已關上。`);
    updateHUD();
    return;
  }
  if (st.key === "classroom") openKeypadModal();
  else if (st.key === "corridor") openSpellingModal();
  else if (st.key === "guard_hall") {
    if (state.guardDone.every(Boolean)) {
      state.doorLocked = false;
      state.doorOpen = true;
      doorMat.color.setHex(0x10b981);
      playDoorSound();
      catReact("喵！總開關解除，快去學校大門！");
      updateHUD();
    } else showToast("⚠️ 還需要完成警衛室的 3 個是非題排查才能解鎖。");
  }
}

function closeModal() {
  state.modalOpen = false;
  document.getElementById("modal").style.display = "none";
  renderer.domElement.focus();
}

function openClassroomClue(idx, markerMesh) {
  const clue = CLASSROOM_CLUES[idx];
  if (state.solvedClues[idx]) return showToast(`這份線索已解開！第 ${clue.digitIndex + 1} 碼是 ${clue.digit}`);
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = clue.label;
  document.getElementById("modal-title").textContent = clue.q;
  const body = document.getElementById("modal-body");
  body.innerHTML = "";
  clue.opts.forEach((opt) => {
    const btn = document.createElement("button");
    btn.className = "opt-btn";
    btn.textContent = opt;
    btn.onclick = () => {
      if (opt[0] === clue.ans) {
        state.score += 100;
        state.solvedClues[idx] = true;
        state.discoveredDigits[clue.digitIndex] = clue.digit;
        if (markerMesh) markerMesh.visible = false;
        feedbackCorrect();
        catReact(`喵～找到第 ${clue.digitIndex + 1} 碼「${clue.digit}」！`);
        closeModal();
        updateHUD();
      } else {
        state.hp -= 1;
        feedbackWrong();
        updateHUD();
        triggerDetention(`答錯了（正確答案是 ${clue.ans}）！`);
      }
    };
    body.appendChild(btn);
  });
  document.getElementById("modal-footer").innerHTML = `<button id="m-close" class="opt-btn" style="width:auto;display:inline-block;">先關閉</button>`;
  document.getElementById("modal").style.display = "flex";
  document.getElementById("m-close").onclick = closeModal;
}

function openKeypadModal() {
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = "教室密碼鎖";
  document.getElementById("modal-title").textContent = `請輸入 3 位數密碼（已找到線索：${state.discoveredDigits.join("")}）`;
  document.getElementById("modal-body").innerHTML = `<input id="code-input" maxlength="3" placeholder="輸入 3 位數密碼" style="width:100%;box-sizing:border-box;padding:12px;font-size:20px;letter-spacing:8px;text-align:center;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#f8fafc;" />`;
  document.getElementById("modal-footer").innerHTML = `<button id="m-cancel" class="opt-btn" style="width:auto;display:inline-block;margin-right:8px;">取消</button><button id="m-submit" class="primary-btn" style="margin-top:0;">解鎖</button>`;
  document.getElementById("modal").style.display = "flex";
  document.getElementById("m-cancel").onclick = closeModal;
  document.getElementById("m-submit").onclick = () => {
    if (document.getElementById("code-input").value.trim() === "472") {
      state.doorLocked = false;
      state.doorOpen = true;
      doorMat.color.setHex(0x10b981);
      feedbackCorrect();
      playDoorSound();
      catReact("喵！門開了，跟我去二樓走廊！");
      closeModal();
      updateHUD();
    } else {
      state.hp -= 1;
      feedbackWrong();
      updateHUD();
      triggerDetention("密碼輸入錯誤！");
    }
  };
}

function openCorridorCubeQuiz(idx, accentMesh, markerMesh) {
  const item = CORRIDOR_CUBES[idx];
  if (state.collectedLetters[idx]) return showToast(`這個線索的字母「${item.letter}」已經收集到了！`);

  let selectedWords = [];
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = item.label;
  document.getElementById("modal-title").textContent = item.q;
  document.getElementById("modal-body").innerHTML = `
    <div id="sentence-preview" style="min-height:46px;padding:10px 14px;margin-bottom:12px;background:#0f172a;border:1px dashed #64748b;border-radius:8px;font-size:17px;color:#a7f3d0;display:flex;align-items:center;flex-wrap:wrap;gap:6px;"></div>
    <div id="word-bank" style="display:flex;flex-wrap:wrap;gap:8px;"></div>`;
  const previewEl = document.getElementById("sentence-preview");
  const bankEl = document.getElementById("word-bank");

  function renderWords() {
    if (selectedWords.length === 0) {
      previewEl.innerHTML = `<span style="color:#64748b;font-size:14px;">請依序點擊下方單字…</span>`;
    } else {
      previewEl.innerHTML = "";
      selectedWords.forEach((entry, sIdx) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.textContent = entry.word;
        chip.style.cssText = "padding:6px 12px;background:#134e4a;color:#a7f3d0;border:1px solid #34d399;border-radius:6px;font-size:15px;cursor:pointer;";
        chip.onclick = () => { selectedWords.splice(sIdx, 1); renderWords(); };
        previewEl.appendChild(chip);
      });
    }
    bankEl.innerHTML = "";
    item.words.forEach((w, wIdx) => {
      const used = selectedWords.some((e) => e.wIdx === wIdx);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = w;
      btn.disabled = used;
      btn.style.cssText = `padding:10px 16px;border-radius:8px;font-size:16px;border:1px solid ${used ? "#334155" : "#4b5563"};background:${used ? "#111827" : "#1f2933"};color:${used ? "#475569" : "#f3f4f6"};cursor:${used ? "default" : "pointer"};`;
      btn.onclick = () => { if (!used) { selectedWords.push({ word: w, wIdx }); renderWords(); } };
      bankEl.appendChild(btn);
    });
  }
  renderWords();

  document.getElementById("modal-footer").innerHTML = `
    <button id="m-reset" class="opt-btn" style="width:auto;display:inline-block;margin-right:8px;">重排</button>
    <button id="m-close" class="opt-btn" style="width:auto;display:inline-block;margin-right:8px;">先關閉</button>
    <button id="m-submit" class="primary-btn" style="margin-top:0;">送出句子</button>`;
  document.getElementById("modal").style.display = "flex";
  document.getElementById("m-reset").onclick = () => { selectedWords = []; renderWords(); };
  document.getElementById("m-close").onclick = closeModal;
  document.getElementById("m-submit").onclick = () => {
    if (selectedWords.length < item.words.length) return showToast("⚠️ 還沒把所有單字排完喔！");
    if (selectedWords.map((e) => e.word).join(" ") === item.answer) {
      state.score += 100;
      state.collectedLetters[idx] = true;
      if (accentMesh && accentMesh.material) accentMesh.material.emissiveIntensity = 0.05;
      if (markerMesh) markerMesh.visible = false;
      feedbackCorrect();
      catReact(`喵～拿到字母「${item.letter}」！（目前：${getLetterProgressText()}）`);
      closeModal();
      updateHUD();
    } else {
      state.hp -= 1;
      feedbackWrong();
      updateHUD();
      triggerDetention(`句子順序不對喔！（提示：${item.hint}）`);
    }
  };
}

function openSpellingModal() {
  const allFound = state.collectedLetters.every(Boolean);
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = "鐵捲門拼字鎖";
  document.getElementById("modal-title").textContent = `目前收集到的字母（順序已打亂）：${getLetterProgressText()}\n請將這 4 個字母重排成一個正確的英文單字：`;
  document.getElementById("modal-body").innerHTML = `<input id="spell-input" placeholder="輸入英文單字" style="width:100%;box-sizing:border-box;padding:12px;font-size:18px;text-align:center;text-transform:uppercase;letter-spacing:4px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#f8fafc;" />`;
  document.getElementById("modal-footer").innerHTML = `<button id="m-cancel" class="opt-btn" style="width:auto;display:inline-block;margin-right:8px;">取消</button><button id="m-submit" class="primary-btn" style="margin-top:0;">開啟鐵捲門</button>`;
  document.getElementById("modal").style.display = "flex";
  document.getElementById("m-cancel").onclick = closeModal;
  document.getElementById("m-submit").onclick = () => {
    if (!allFound) { showToast("⚠️ 還沒完成全部 4 個走廊線索喔！"); return closeModal(); }
    if (document.getElementById("spell-input").value.trim().toUpperCase() === CORRIDOR_TARGET_WORD) {
      state.score += 150;
      state.doorLocked = false;
      state.doorOpen = true;
      feedbackCorrect();
      playShutterRumble();
      catReact("喵～鐵捲門動起來了！快下去警衛室！");
      closeModal();
      updateHUD();
    } else {
      state.hp -= 1;
      feedbackWrong();
      updateHUD();
      triggerDetention("拼字不對喔！請再觀察這 4 個字母可以組成什麼單字。");
    }
  };
}

function openGuardTask(idx, mesh, markerMesh) {
  const task = GUARD_TASKS[idx];
  if (state.guardDone[idx]) return showToast(`${task.label}已經排查完成了。`);
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = task.label;
  document.getElementById("modal-title").textContent = task.q;
  const body = document.getElementById("modal-body");
  body.innerHTML = "";
  [{ code: "T", text: "⭕ 正確（True）" }, { code: "F", text: "❌ 有錯誤（False）" }].forEach((c) => {
    const btn = document.createElement("button");
    btn.className = "opt-btn";
    btn.textContent = c.text;
    btn.onclick = () => {
      if (c.code === task.ans) {
        state.score += 100;
        state.guardDone[idx] = true;
        mesh.material.emissive.setHex(0x10b981);
        mesh.material.emissiveIntensity = 0.35;
        if (markerMesh) markerMesh.visible = false;
        feedbackCorrect();
        if (state.guardDone.every(Boolean)) {
          state.doorLocked = false;
          state.doorOpen = true;
          doorMat.color.setHex(0x10b981);
          playDoorSound();
          catReact("喵！總開關解除，快去學校大門！");
        } else {
          catReact(`喵～${task.label}排查完成！`);
        }
        closeModal();
        updateHUD();
      } else {
        state.hp -= 1;
        feedbackWrong();
        updateHUD();
        triggerDetention(`判斷錯誤！（提示：${task.hint}）`);
      }
    };
    body.appendChild(btn);
  });
  document.getElementById("modal-footer").innerHTML = `<button id="m-close" class="opt-btn" style="width:auto;display:inline-block;">先關閉</button>`;
  document.getElementById("modal").style.display = "flex";
  document.getElementById("m-close").onclick = closeModal;
}

function openCatHint() {
  if (state.inDetention) return catReact("把這 3 個單字拼出來，就能離開小房間囉！");
  playMeow();
  const st = STAGES[state.stageIdx];
  let hint = "校門已經沒有上鎖了，走上前按 E 或點擊大門推開，逃向外面的計程車就成功了！";
  if (st.key === "classroom") {
    const nextIdx = state.solvedClues.findIndex((done) => !done);
    hint = nextIdx >= 0 ? `線索提示：${CLASSROOM_CLUES[nextIdx].hint}` : `線索都找到了（${state.discoveredDigits.join("")}），去點右側密碼門輸入！`;
  } else if (st.key === "corridor") {
    const nextIdx = state.collectedLetters.findIndex((done) => !done);
    hint = nextIdx >= 0 ? `走廊提示：先完成全部 4 個線索（${CORRIDOR_CUBES[nextIdx].hint}）` : `4 個字母都收集到了（${getLetterProgressText()}），試著重排拼出一個 4 個字母的英文單字開鐵捲門！`;
  } else if (st.key === "guard_hall") {
    const nextIdx = state.guardDone.findIndex((done) => !done);
    hint = nextIdx >= 0 ? `警衛室提示：${GUARD_TASKS[nextIdx].hint}` : "警衛室已完成，走進右側側門前往學校大門！";
  }
  state.modalOpen = true;
  document.getElementById("modal-tag").textContent = "校貓黑炭提示";
  document.getElementById("modal-title").textContent = hint;
  document.getElementById("modal-body").innerHTML = `<img src="assets/cat.png" alt="cat" style="width:96px;border-radius:8px;background:#0f172a;" onerror="this.style.display='none'">`;
  document.getElementById("modal-footer").innerHTML = `<button id="close-hint" class="opt-btn" style="width:auto;display:inline-block;">知道了</button>`;
  document.getElementById("modal").style.display = "flex";
  document.getElementById("close-hint").onclick = closeModal;
}

// 獨立背景的結局畫面
function endGame(win) {
  state.active = false;
  state.inDetention = false;
  narrationEl.style.display = "none";
  if (win) feedbackCorrect(); else feedbackWrong();

  const ov = document.getElementById("overlay");
  ov.style.background = win
    ? "radial-gradient(circle at 50% 40%, #163a2f 0%, #070d12 100%)"
    : "radial-gradient(circle at 50% 40%, #3b1218 0%, #090608 100%)";

  document.getElementById("ov-title").textContent = win ? "成功逃出校園" : "逃脫失敗";
  document.getElementById("ov-title").style.color = win ? "#34d399" : "#ef4444";
  const descEl = document.getElementById("ov-desc");
  descEl.textContent = win
    ? "暖黃色的路燈與計程車燈光照亮了眼前的斑馬線，你帶著黑炭走出校門、走向路旁的計程車，終於鬆了一口氣。你成功逃出校園了！"
    : "手電筒的電池耗盡，微弱的光芒熄滅了。空蕩蕩的走廊再度陷入寂靜……別灰心，記住學到的英文線索，再試一次吧！";
  descEl.style.display = "block";
  document.getElementById("start-btn").textContent = "重新逃脫";
  ov.style.display = "flex";
}

function hitsCollider(x, z, radius = 0.35) {
  return colliders.some((c) => x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ);
}

document.getElementById("cat-btn").onclick = openCatHint;

document.getElementById("cover-start-trigger").onclick = () => {
  ensureAudio();
  playTone(440, 0.22, "sine", 0, 0.15);
  playTone(554, 0.35, "sine", 0.08, 0.15);
  const cover = document.getElementById("game-cover");
  cover.style.opacity = "0";
  setTimeout(() => {
    cover.style.visibility = "hidden";
    startGameLoop();
  }, 900);
};

document.getElementById("start-btn").onclick = () => {
  startGameLoop();
};

function startGameLoop() {
  state.active = true;
  state.stageIdx = 0;
  state.score = 0;
  state.hp = 3;
  state.discoveredDigits = ["?", "?", "?"];
  state.solvedClues = [false, false, false];
  state.collectedLetters = [false, false, false, false];
  state.guardDone = [false, false, false];
  state.inDetention = false;
  state.savedPos = null;
  state.yaw = 0;
  state.pitch = 0.08;
  state.modalOpen = false;
  document.getElementById("modal").style.display = "none";
  document.getElementById("overlay").style.display = "none";
  document.getElementById("ov-desc").style.display = "none";
  applyStageTheme();
  renderer.domElement.focus();
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const st = STAGES[state.stageIdx];

  if (st.key === "school_gate") {
    const targetAngle = state.doorOpen ? Math.PI * 0.45 : 0;
    gatePivotLeft.rotation.y = THREE.MathUtils.lerp(gatePivotLeft.rotation.y, targetAngle, 0.09);
    gatePivotRight.rotation.y = THREE.MathUtils.lerp(gatePivotRight.rotation.y, -targetAngle, 0.09);
  } else {
    doorPivot.rotation.y = THREE.MathUtils.lerp(doorPivot.rotation.y, state.doorOpen ? Math.PI * 0.55 : 0, 0.12);
  }

  shutterProgress = THREE.MathUtils.lerp(shutterProgress, state.doorOpen ? 1 : 0, 0.045);
  shutterSlats.forEach((slat) => {
    const newY = slat.userData.baseY + shutterProgress * 3.55;
    slat.position.y = newY;
    slat.visible = newY < SHUTTER_TOP_Y + 0.12;
  });

  floatingItems.forEach((item) => {
    item.position.y = item.userData.baseY + Math.sin(now * 0.003 + (item.userData.phase || 0)) * 0.07;
    if (item.userData.spin) item.rotation.y += 0.025;
  });

  flickerLamps.forEach((lamp) => {
    const wave = Math.sin(now * 0.01 + lamp.userData.phase) * Math.sin(now * 0.037 + lamp.userData.phase);
    lamp.material.emissiveIntensity = wave > 0.88 ? 0.08 : 0.58;
  });

  if (alarmLightObj) {
    if (state.guardDone.every(Boolean)) {
      alarmLightObj.beacon.material.emissive.setHex(0x10b981);
      alarmLightObj.light.color.setHex(0x10b981);
      alarmLightObj.light.intensity = 1.2;
    } else {
      const pulse = (Math.sin(now * 0.008) + 1) * 0.5;
      alarmLightObj.beacon.material.emissiveIntensity = 0.25 + pulse * 0.95;
      alarmLightObj.light.intensity = 0.6 + pulse * 3.2;
    }
  }

  // 3 位提問者 NPC 平時就在各關卡現身漂浮；答錯時則切進禁閉小房間站在正前方
  const npcStagePositions = [
    [-5.8, 0, -4.6], // 關卡 1 教室：值日生幽靈
    [2.6, 0, -5.8],  // 關卡 2 走廊：巡堂工友爺爺
    [4.6, 0, -3.6]   // 關卡 3 警衛室：警衛室管理員
  ];
  detentionNpcMeshes.forEach((m, i) => {
    if (state.inDetention) {
      m.visible = i === state.detentionNpcIdx;
      if (m.visible) {
        m.position.set(0, Math.sin(now * 0.004) * 0.14, -1.6);
        m.lookAt(playerPos.x, m.position.y, playerPos.z);
      }
    } else if (state.active && i === state.stageIdx && i < npcStagePositions.length) {
      const [nx, ny, nz] = npcStagePositions[i];
      m.visible = true;
      m.position.set(nx, ny + Math.sin(now * 0.003 + i) * 0.12, nz);
      m.lookAt(playerPos.x, m.position.y, playerPos.z);
    } else {
      m.visible = false;
    }
  });

  if (state.active && !state.modalOpen && !state.inDetention) {
    const speed = 0.11;
    const forward = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const delta = new THREE.Vector3();
    if (codeKeys["KeyW"] || codeKeys["ArrowUp"]) delta.addScaledVector(forward, speed);
    if (codeKeys["KeyS"] || codeKeys["ArrowDown"]) delta.addScaledVector(forward, -speed);
    if (codeKeys["KeyA"] || codeKeys["ArrowLeft"]) delta.addScaledVector(right, -speed);
    if (codeKeys["KeyD"] || codeKeys["ArrowRight"]) delta.addScaledVector(right, speed);

    const maxLimitX = (st.key === "school_gate" && state.doorOpen) ? st.roomW / 2 + 12.0 : st.roomW / 2 - 1.0;
    const limitX = st.roomW / 2 - 1.0;
    const limitZ = st.roomD / 2 - 1.0;
    const nextX = THREE.MathUtils.clamp(playerPos.x + delta.x, -limitX, maxLimitX);
    if (!hitsCollider(nextX, playerPos.z, 0.35)) playerPos.x = nextX;
    const nextZ = THREE.MathUtils.clamp(playerPos.z + delta.z, -limitZ, limitZ);
    if (!hitsCollider(playerPos.x, nextZ, 0.35)) playerPos.z = nextZ;

    if (st.key === "school_gate") {
      if (state.doorOpen && playerPos.x > 14.5) endGame(true);
    } else if (state.doorOpen && playerPos.x > st.roomW / 2 - 1.75 && Math.abs(playerPos.z - st.doorZ) < 2.2) {
      state.stageIdx += 1;
      applyStageTheme();
    }
  }

  const dx = playerPos.x - lastPlayerX;
  const dz = playerPos.z - lastPlayerZ;
  const movedDist = Math.hypot(dx, dz);
  lastPlayerX = playerPos.x;
  lastPlayerZ = playerPos.z;

  if (movedDist > 0.002) {
    const diff = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - playerFacingYaw), Math.cos(Math.atan2(-dx, -dz) - playerFacingYaw));
    playerFacingYaw += diff * 0.18;
    if (!state.dragging) {
      state.yaw += Math.atan2(Math.sin(playerFacingYaw - state.yaw), Math.cos(playerFacingYaw - state.yaw)) * 0.06;
    }
    if (++state.stepTimer >= 18) { state.stepTimer = 0; playFootstep(); }
  } else if (state.dragging) {
    playerFacingYaw += Math.atan2(Math.sin(state.yaw - playerFacingYaw), Math.cos(state.yaw - playerFacingYaw)) * 0.12;
  }

  playerGroup.position.set(playerPos.x, 0, playerPos.z);
  playerGroup.rotation.y = playerFacingYaw;

  const isMoving = state.active && !state.modalOpen && !state.inDetention && movedDist > 0.002;
  const t = now * 0.01;
  pLeftLegPivot.rotation.x = isMoving ? Math.sin(t) * 0.65 : THREE.MathUtils.lerp(pLeftLegPivot.rotation.x, 0, 0.2);
  pRightLegPivot.rotation.x = isMoving ? -Math.sin(t) * 0.65 : THREE.MathUtils.lerp(pRightLegPivot.rotation.x, 0, 0.2);
  pLeftArmPivot.rotation.x = isMoving ? -Math.sin(t) * 0.5 : THREE.MathUtils.lerp(pLeftArmPivot.rotation.x, 0, 0.2);
  pRightArmPivot.rotation.x = isMoving ? 0.45 + Math.sin(t) * 0.15 : THREE.MathUtils.lerp(pRightArmPivot.rotation.x, 0.45, 0.2);

  // 校貓「黑炭」自動跟隨主角左前方（避免被主角身體擋住）
  if (!state.inDetention) {
    const targetCatX = playerPos.x - Math.cos(playerFacingYaw) * 1.05 - Math.sin(playerFacingYaw) * 0.9;
    const targetCatZ = playerPos.z + Math.sin(playerFacingYaw) * 1.05 - Math.cos(playerFacingYaw) * 0.9;
    catGroup.position.x = THREE.MathUtils.lerp(catGroup.position.x, targetCatX, 0.05);
    catGroup.position.z = THREE.MathUtils.lerp(catGroup.position.z, targetCatZ, 0.05);
  }
  if (catHopTimer > 0) {
    catHopTimer = Math.max(0, catHopTimer - 0.02);
    catGroup.position.y = Math.sin(catHopTimer * Math.PI * 2.2) * 0.35;
  } else {
    catGroup.position.y = 0;
  }
  catTailPivot.rotation.z = Math.sin(now * 0.004) * 0.35;
  catGroup.lookAt(playerPos.x, 0, playerPos.z);

  // 相機邊界限制（防止穿出牆壁黑屏）
  const camDist = state.inDetention ? 3.2 : 4.2;
  const desiredCamPos = playerPos.clone().add(
    new THREE.Vector3(
      Math.sin(state.yaw) * camDist,
      2.1 + state.pitch * 2.2,
      Math.cos(state.yaw) * camDist
    )
  );
  if (state.inDetention) {
    desiredCamPos.x = THREE.MathUtils.clamp(desiredCamPos.x, -3.1, 3.1);
    desiredCamPos.z = THREE.MathUtils.clamp(desiredCamPos.z, -3.1, 3.1);
  } else if (st.key !== "school_gate") {
    const camLimitX = st.roomW / 2 - 0.65;
    const camLimitZ = st.roomD / 2 - 0.65;
    desiredCamPos.x = THREE.MathUtils.clamp(desiredCamPos.x, -camLimitX, camLimitX);
    desiredCamPos.z = THREE.MathUtils.clamp(desiredCamPos.z, -camLimitZ, camLimitZ);
  }
  desiredCamPos.y = THREE.MathUtils.clamp(desiredCamPos.y, 1.1, 4.6);

  camera.position.lerp(desiredCamPos, 0.16);
  camera.lookAt(
    playerPos.x - Math.sin(state.yaw) * 4,
    playerPos.y + 0.15 - state.pitch * 2.5,
    playerPos.z - Math.cos(state.yaw) * 4
  );

  flashlight.position.copy(playerPos);
  flashlight.target.position.copy(playerPos).add(
    new THREE.Vector3(-Math.sin(state.yaw) * 8, -0.2, -Math.cos(state.yaw) * 8)
  );

  renderer.render(scene, camera);
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

animate();