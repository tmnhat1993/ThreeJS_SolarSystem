import * as THREE from "three";
import { createScene } from "./scene-setup.js";

const container = document.getElementById("canvas-container");
const clock = new THREE.Clock();

let scene, camera, updateOrbits, renderer, sunGlowMesh, solarSystemGroup, orbitLinesGroup, sunMesh;
const SUN_ROTATION_SPEED = 0.08; // rad/s, tự quay quanh trục Y
let updateDebugInputsRef = null; // gọi mỗi frame để đồng bộ ô debug với camera
let cameraTargets = []; // [{ mesh, radius, name }]
let currentCameraTarget = null; // { mesh, radius } khi đang follow
const CAMERA_OFFSET_DIR = new THREE.Vector3(1, 0, 1).normalize();
let initialCameraPosition = new THREE.Vector3();
let initialCameraFov = 60;
let cameraZoomZ; // Z khi không follow, scroll trong khoảng 2 đơn vị
let isDragging = false;
let prevMouseX = 0;
let prevMouseY = 0;
const ROTATE_SENSITIVITY = 0.005;
const ZOOM_RANGE = 20; // quãng đường zoom cho phép khi scroll chuột
const _worldPos = new THREE.Vector3();

const BASE = import.meta.env.BASE_URL;
const imgPath = (file) => BASE + "img/" + file;

// Thông tin hiển thị trong dialog (thứ tự trùng cameraTargets: Sun, Mercury, Venus, ...)
const PLANET_INFO = [
  {
    name: "Mặt Trời",
    thumb: imgPath("2k_sun.jpg"),
    desc: "<p>Mặt Trời là ngôi sao ở trung tâm Hệ Mặt Trời, chiếm khoảng 99,86% khối lượng hệ. Nó là quả cầu plasma với đường kính khoảng 1,39 triệu km, chủ yếu gồm hydro và heli.</p><p>Năng lượng từ Mặt Trời (bức xạ và gió mặt trời) duy trì khí hậu Trái Đất và là nguồn năng lượng chính cho sự sống. Nhiệt độ bề mặt khoảng 5.778 K, lõi lên tới hàng chục triệu K do phản ứng nhiệt hạch.</p>",
  },
  {
    name: "Mercury",
    thumb: imgPath("2k_mercury.jpg"),
    desc: "<p>Mercury (Sao Thủy) là hành tinh gần Mặt Trời nhất và nhỏ nhất trong hệ, với bán kính khoảng 2.440 km. Chu kỳ quỹ đạo khoảng 88 ngày Trái Đất, bề mặt nhiều hố va chạm tương tự Mặt Trăng.</p><p>Không có khí quyển đáng kể, nhiệt độ ngày/đêm chênh lệch cực lớn (khoảng 430°C ban ngày và -180°C ban đêm). Lõi sắt chiếm phần lớn khối lượng, từ trường yếu.</p>",
  },
  {
    name: "Venus",
    thumb: imgPath("2k_venus_atmosphere.jpg"),
    desc: "<p>Venus (Sao Kim) là hành tinh thứ hai từ Mặt Trời, bán kính khoảng 6.052 km, thường gọi là \"hành tinh chị em\" của Trái Đất do kích thước và khối lượng gần bằng. Khí quyển dày chủ yếu CO₂, áp suất bề mặt gấp hơn 90 lần Trái Đất.</p><p>Hiệu ứng nhà kính khiến bề mặt nóng khoảng 465°C. Venus quay ngược chiều quỹ đạo và một ngày dài hơn một năm. Bề mặt có núi, cao nguyên và hàng nghìn núi lửa.</p>",
  },
  {
    name: "Earth",
    thumb: imgPath("2k_earth_daymap.jpg"),
    desc: "<p>Earth (Trái Đất) là hành tinh thứ ba, bán kính khoảng 6.371 km, có sự sống và nước lỏng trên bề mặt. Khí quyển chứa nitơ, oxy, hơi nước; từ trường bảo vệ khỏi gió mặt trời.</p><p>Khoảng 71% bề mặt là đại dương. Chu kỳ quay quanh trục ~24 giờ, quanh Mặt Trời ~365,25 ngày. Mặt Trăng là vệ tinh tự nhiên duy nhất, ảnh hưởng thủy triều và độ sáng đêm.</p>",
  },
  {
    name: "Mars",
    thumb: imgPath("2k_mars.jpg"),
    desc: "<p>Mars (Sao Hỏa) là hành tinh thứ tư, bán kính khoảng 3.390 km, màu đỏ do oxit sắt trên bề mặt. Khí quyển mỏng chủ yếu CO₂, áp suất rất thấp so với Trái Đất. Có hai vệ tinh nhỏ: Phobos và Deimos.</p><p>Bề mặt có núi lửa khổng lồ (Olympus Mons), hẻm núi (Valles Marineris), dấu hiệu sông/hồ cổ. Nhiệt độ trung bình khoảng -60°C. Là mục tiêu thám hiểm và nghiên cứu khả năng sự sống ngoài Trái Đất.</p>",
  },
  {
    name: "Jupiter",
    thumb: imgPath("2k_jupiter.jpg"),
    desc: "<p>Jupiter (Sao Mộc) là hành tinh lớn nhất Hệ Mặt Trời, bán kính khoảng 69.911 km, chủ yếu khí hydro và heli. Vết Đỏ Lớn là cơn bão khổng lồ tồn tại hàng trăm năm. Khối lượng gấp hơn 300 lần Trái Đất.</p><p>Có vành đai mỏng và rất nhiều vệ tinh (hơn 80), trong đó Ganymede, Callisto, Io, Europa là lớn nhất. Từ trường mạnh, phát sóng vô tuyến. Quay rất nhanh, một ngày chỉ khoảng 10 giờ Trái Đất.</p>",
  },
  {
    name: "Saturn",
    thumb: imgPath("2k_saturn.jpg"),
    desc: "<p>Saturn (Sao Thổ) là hành tinh thứ sáu, bán kính khoảng 58.232 km, nổi tiếng với vành đai băng và đá rõ rệt. Thành phần chủ yếu hydro và heli, mật độ thấp đến mức có thể \"nổi\" trên nước (trong bồn đủ lớn).</p><p>Có hơn 80 vệ tinh, Titan lớn nhất và có khí quyển dày. Một ngày Saturn khoảng 10,5 giờ. Vành đai trải rộng nhưng rất mỏng, phản chiếu ánh sáng Mặt Trời rất đẹp khi quan sát.</p>",
  },
  {
    name: "Uranus",
    thumb: imgPath("2k_uranus.jpg"),
    desc: "<p>Uranus (Sao Thiên Vương) là hành tinh thứ bảy, bán kính khoảng 25.362 km, chủ yếu băng và khí (nước, amoniac, methane). Màu xanh lục nhạt do methane hấp thụ ánh đỏ. Trục tự quay gần vuông góc với mặt phẳng quỹ đạo nên \"nằm nghiêng\" khi quay.</p><p>Có vành đai mờ và 27 vệ tinh đã biết. Khí quyển lạnh, nhiệt độ tầng mây khoảng -224°C. Chu kỳ quỹ đạo khoảng 84 năm Trái Đất.</p>",
  },
  {
    name: "Neptune",
    thumb: imgPath("2k_neptune.jpg"),
    desc: "<p>Neptune (Sao Hải Vương) là hành tinh thứ tám và xa nhất (sau khi Pluto bị xếp lại), bán kính khoảng 24.622 km. Thành phần tương tự Uranus: băng, khí, methane tạo màu xanh dương. Gió mạnh nhất trong hệ, có thể trên 2.000 km/h.</p><p>Có vành đai và 14 vệ tinh đã biết, Triton lớn nhất và quay ngược. Được phát hiện bằng tính toán (sự nhiễu quỹ đạo Uranus) rồi quan sát năm 1846. Chu kỳ quỹ đạo khoảng 165 năm Trái Đất.</p>",
  },
];

async function init() {
  const result = await createScene();
  scene = result.scene;
  camera = result.camera;
  updateOrbits = result.updateOrbits;
  sunGlowMesh = result.sunGlowMesh;
  solarSystemGroup = result.solarSystemGroup;
  orbitLinesGroup = result.orbitLinesGroup;
  sunMesh = result.sunMesh;

  cameraTargets = [
    { mesh: result.sunMesh, radius: result.sunRadius, name: "Mặt Trời" },
    ...result.planetMeshes.map((m, i) => ({
      mesh: m,
      radius: result.planetRadii[i],
      name: m.userData.name,
    })),
  ];

  initialCameraPosition.copy(camera.position);
  initialCameraFov = camera.fov;
  cameraZoomZ = initialCameraPosition.z;

  setupPlanetInfoDialog();
  setupInfoPopup();
  setupCameraTargetList();
  setupTargetListToggle();
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  setupPointerAndWheel();
  /* setupDebugCamera(); */
  window.addEventListener("resize", onResize);
  onResize(); // áp dụng aspect + FOV ngay (kể cả màn hình rộng)
  animate();
}

function setupPointerAndWheel() {
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - prevMouseX;
    const dy = e.clientY - prevMouseY;
    solarSystemGroup.rotation.y += dx * ROTATE_SENSITIVITY;
    solarSystemGroup.rotation.x -= dy * ROTATE_SENSITIVITY;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  });
  canvas.addEventListener("pointerup", () => { isDragging = false; });
  canvas.addEventListener("pointerleave", () => { isDragging = false; });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const half = ZOOM_RANGE / 2;
    cameraZoomZ += e.deltaY * 0.02;
    cameraZoomZ = Math.max(initialCameraPosition.z - half, Math.min(initialCameraPosition.z + half, cameraZoomZ));
  }, { passive: false });
}

function showPlanetDialog(index) {
  const info = PLANET_INFO[index];
  if (!info) return;
  const dialog = document.getElementById("planet-info-dialog");
  const titleEl = dialog.querySelector(".dialog-title");
  const thumb = document.getElementById("planet-dialog-thumb");
  const nameEl = document.getElementById("planet-dialog-name");
  const descEl = document.getElementById("planet-dialog-desc");
  if (titleEl) titleEl.textContent = info.name;
  thumb.src = info.thumb;
  thumb.alt = info.name;
  nameEl.textContent = info.name;
  descEl.innerHTML = info.desc;
  dialog.classList.add("visible");
  descEl.scrollTop = 0;
}

function hidePlanetDialog() {
  document.getElementById("planet-info-dialog").classList.remove("visible");
}

function setupPlanetInfoDialog() {
  document.getElementById("planet-dialog-close").addEventListener("click", hidePlanetDialog);
}

function setupInfoPopup() {
  const overlay = document.getElementById("info-popup-overlay");
  const openBtn = document.getElementById("credit-info-btn");
  const closeBtn = document.getElementById("info-popup-close");
  openBtn.addEventListener("click", () => overlay.classList.add("visible"));
  closeBtn.addEventListener("click", () => overlay.classList.remove("visible"));
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.classList.remove("visible");
  });
}

const MOBILE_BREAKPOINT = 540;

function setupTargetListToggle() {
  const listEl = document.getElementById("camera-target-list");
  const minimizeBtn = document.getElementById("target-list-minimize");
  const openBtn = document.getElementById("target-list-open");

  minimizeBtn.addEventListener("click", () => {
    if (window.innerWidth < MOBILE_BREAKPOINT) {
      listEl.classList.remove("drawer-open");
    } else {
      listEl.classList.toggle("minimized");
      minimizeBtn.textContent = listEl.classList.contains("minimized") ? "›" : "−";
      minimizeBtn.setAttribute("aria-label", listEl.classList.contains("minimized") ? "Mở rộng" : "Thu nhỏ");
    }
  });

  openBtn.addEventListener("click", () => {
    listEl.classList.add("drawer-open");
  });
}

function setupCameraTargetList() {
  const container = document.getElementById("camera-target-buttons");
  container.innerHTML = "";
  const btnBack = document.createElement("button");
  btnBack.type = "button";
  btnBack.textContent = "Trở về";
  btnBack.classList.add("camera-back", "target-btn");
  btnBack.addEventListener("click", () => {
    currentCameraTarget = null;
    hidePlanetDialog();
    container.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    btnBack.classList.add("active");
  });
  container.appendChild(btnBack);
  cameraTargets.forEach((item, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = item.name;
    btn.classList.add("target-btn");
    btn.dataset.index = String(index);
    btn.addEventListener("click", () => {
      currentCameraTarget = item;
      container.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      showPlanetDialog(index);
    });
    container.appendChild(btn);
  });
}

function setupDebugCamera() {
  const debugEl = document.getElementById("debug-camera");
  debugEl.innerHTML = `
  <h3>Camera</h3>
  <div class="row"><label>X</label><input type="number" id="cam-x" step="0.5" /></div>
  <div class="row"><label>Y</label><input type="number" id="cam-y" step="0.5" /></div>
  <div class="row"><label>Z</label><input type="number" id="cam-z" step="0.5" /></div>
  <div class="row"><label>FOV</label><input type="number" id="cam-fov" min="1" max="120" step="1" /></div>
`;
  const inputX = document.getElementById("cam-x");
  const inputY = document.getElementById("cam-y");
  const inputZ = document.getElementById("cam-z");
  const inputFov = document.getElementById("cam-fov");

  function updateDebugInputs() {
    const active = document.activeElement;
    if (active === inputX || active === inputY || active === inputZ || active === inputFov) return;
    inputX.value = camera.position.x;
    inputY.value = camera.position.y;
    inputZ.value = camera.position.z;
    inputFov.value = camera.fov;
  }
  updateDebugInputsRef = updateDebugInputs;
  updateDebugInputs();

  function onCameraInput() {
    const x = parseFloat(inputX.value);
    const y = parseFloat(inputY.value);
    const z = parseFloat(inputZ.value);
    const fov = parseFloat(inputFov.value);
    if (!Number.isNaN(x)) camera.position.x = x;
    if (!Number.isNaN(y)) camera.position.y = y;
    if (!Number.isNaN(z)) camera.position.z = z;
    if (!Number.isNaN(fov) && fov >= 1 && fov <= 120) {
      camera.fov = fov;
      initialCameraFov = fov;
      camera.updateProjectionMatrix();
    }
    // Cập nhật vị trí ban đầu khi "Trở về" theo giá trị debug
    initialCameraPosition.copy(camera.position);
    cameraZoomZ = camera.position.z;
  }

  inputX.addEventListener("input", onCameraInput);
  inputY.addEventListener("input", onCameraInput);
  inputZ.addEventListener("input", onCameraInput);
  inputFov.addEventListener("input", onCameraInput);
}

function onResize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  // Màn hình rất ngang (ultrawide): giảm FOV theo aspect để hạn chế stretch
  const baseAspect = 16 / 9;
  camera.fov = aspect > baseAspect
    ? initialCameraFov * (baseAspect / aspect)
    : initialCameraFov;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function updateCameraFollow() {
  // Orbit lines: chỉ hiện khi view ban đầu (Trở về), ẩn khi focus Mặt Trời hoặc hành tinh
  if (orbitLinesGroup) {
    orbitLinesGroup.visible = !currentCameraTarget;
  }
  if (!currentCameraTarget) {
    camera.position.copy(initialCameraPosition);
    camera.position.z = cameraZoomZ;
    camera.lookAt(0, 0, 0);
    return;
  }
  const { mesh, radius } = currentCameraTarget;
  mesh.getWorldPosition(_worldPos);
  const dist = 4 * radius; // khoảng cách = 4 lần bán kính hành tinh
  camera.position.copy(_worldPos).add(CAMERA_OFFSET_DIR.clone().multiplyScalar(dist));
  camera.lookAt(_worldPos);
}

function animate() {
  requestAnimationFrame(animate);
  const time = clock.getElapsedTime();
  updateOrbits(time);
  if (sunMesh) sunMesh.rotation.y = time * SUN_ROTATION_SPEED;
  updateCameraFollow();
  if (updateDebugInputsRef) updateDebugInputsRef();
  if (sunGlowMesh?.material?.uniforms?.uCameraPosition)
    sunGlowMesh.material.uniforms.uCameraPosition.value.copy(camera.position);
  renderer.render(scene, camera);
}

init();
