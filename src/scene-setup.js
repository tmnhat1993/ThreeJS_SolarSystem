import * as THREE from "three";

// Bán kính thực (km) – tỉ lệ giữa các hành tinh (8 hành tinh, không Pluto)
const PLANET_RADII_KM = [2440, 6052, 6371, 3390, 69911, 58232, 25362, 24622];
// Khoảng cách trung bình đến Mặt Trời (km) – quỹ đạo
const ORBIT_DISTANCE_KM = [
  57.9e6, 108.2e6, 149.6e6, 228e6, 778.5e6, 1434e6, 2871e6, 4495e6,
];

const PLANET_NAMES = [
  "Mercury",
  "Venus",
  "Earth",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
];

const PLANET_COLORS = [
  0x8c7853, 0xe6c229, 0x223399, 0xc1440e, 0xc88b3a, 0xe6d5a8, 0x4fd0e7,
  0x4166f5,
];

// Download về, giảm kích thước rồi đặt vào public/textures/ (tên file giữ hoặc đổi tương ứng)
// https://www.solarsystemscope.com/textures/download/2k_mercury.jpg
// https://www.solarsystemscope.com/textures/download/2k_venus_atmosphere.jpg
// https://www.solarsystemscope.com/textures/download/2k_earth_daymap.jpg
// https://www.solarsystemscope.com/textures/download/2k_mars.jpg
// https://www.solarsystemscope.com/textures/download/2k_jupiter.jpg
// https://www.solarsystemscope.com/textures/download/2k_saturn.jpg
// https://www.solarsystemscope.com/textures/download/2k_uranus.jpg
// https://www.solarsystemscope.com/textures/download/2k_neptune.jpg

const PLANET_TEXTURE_FILES = [
  "2k_mercury.jpg",
  "2k_venus_atmosphere.jpg",
  "2k_earth_daymap.jpg",
  "2k_mars.jpg",
  "2k_jupiter.jpg",
  "2k_saturn.jpg",
  "2k_uranus.jpg",
  "2k_neptune.jpg",
];

const SUN_RADIUS_KM = 696_000;

// Texture Mặt Trời (2K) – tải về đặt vào public/img/
// https://www.solarsystemscope.com/textures/download/2k_sun.jpg
const SUN_TEXTURE_FILE = "2k_sun.jpg";

// Background vũ trụ – đặt 2k_stars_milky_way.jpg vào public/img/
const SPACE_BG_FILE = "2k_stars_milky_way.jpg";

const BASE = import.meta.env.BASE_URL;

function loadTexture(url) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, resolve, undefined, reject);
  });
}

/**
 * Scene: Mặt Trời ở (0,0,0), 8 hành tinh quay quanh orbit. Preload tất cả texture trước khi render.
 */
export async function createScene() {
  const scene = new THREE.Scene();
  const defaultBgColor = new THREE.Color(0x0a0a12);
  scene.background = defaultBgColor;

  try {
    const bgTex = await loadTexture(BASE + "img/" + SPACE_BG_FILE);
    if (bgTex) {
      scene.background = bgTex;
      if (bgTex.colorSpace !== undefined)
        bgTex.colorSpace = THREE.SRGBColorSpace;
    }
  } catch (e) {
    console.warn(
      "Không tải background vũ trụ. Đặt 2k_stars_milky_way.jpg vào public/img/.",
      e,
    );
  }

  const light = new THREE.DirectionalLight(0xffffff, 1.5);
  light.position.set(5, 10, 5);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));

  const SCALE = 2; // kích thước và khoảng cách gấp đôi

  let sunRadius = 0.1 * SCALE * 1.3 * 1.3; // to thêm 30% nữa (tổng ~69% so với gốc)

  const distanceScale = (8 / 4495e6) * 0.5;
  let positionsX = ORBIT_DISTANCE_KM.map((d) => d * distanceScale);
  const mercuryX = positionsX[0];
  positionsX = positionsX.map((x, i) =>
    i === 0 ? x : mercuryX + (x - mercuryX) * 0.5,
  );
  positionsX = positionsX.map((x) => x + sunRadius);

  const planetRadiusScale = (0.06 * 2) / 69911;
  let planetRadii = PLANET_RADII_KM.map((r) => r * planetRadiusScale);
  let radiusOffset = 0;
  positionsX = positionsX.map((x, i) => {
    if (i > 0) radiusOffset += planetRadii[i - 1] + planetRadii[i];
    return x + radiusOffset;
  });

  positionsX = positionsX.map((x) => x * SCALE);
  planetRadii = planetRadii.map((r) => r * SCALE);

  // Scale toàn hệ sao cho không hành tinh nào có radius < 0.1 (camera focus vẫn thấy rõ)
  const MIN_PLANET_RADIUS = 0.1;
  const minPlanetR = Math.min(...planetRadii);
  const systemScale =
    minPlanetR < MIN_PLANET_RADIUS ? MIN_PLANET_RADIUS / minPlanetR : 1;
  if (systemScale > 1) {
    planetRadii = planetRadii.map((r) => r * systemScale);
    positionsX = positionsX.map((x) => x * systemScale);
    sunRadius *= systemScale;
  }

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.set(0, 30, 45);

  let sunTexture = null;
  try {
    sunTexture = await loadTexture(BASE + "img/" + SUN_TEXTURE_FILE);
    if (sunTexture.colorSpace !== undefined)
      sunTexture.colorSpace = THREE.SRGBColorSpace;
    sunTexture.flipY = false;
  } catch (e) {
    console.warn(
      "Không tải được texture Mặt Trời. Đặt 2k_sun.jpg vào public/img/. Dùng màu vàng cam.",
      e,
    );
  }

  const sunGeom = new THREE.SphereGeometry(sunRadius, 32, 32);
  const sunMat = new THREE.MeshBasicMaterial({
    map: sunTexture,
    color: 0xffaa44,
    toneMapped: false,
  });
  const solarSystemGroup = new THREE.Group();

  const sun = new THREE.Mesh(sunGeom, sunMat);
  sun.position.set(0, 0, 0);
  solarSystemGroup.add(sun);

  // Hiệu ứng phát sáng mềm: shader radial falloff theo góc nhìn (sáng ở tâm, mờ dần ra rìa)
  const glowRadius = sunRadius * 4.5 * 1.5 * 0.8; // thu nhỏ radius ánh sáng ~20%
  const sunGlowGeom = new THREE.SphereGeometry(glowRadius, 48, 48);
  const glowUniforms = {
    uCameraPosition: { value: new THREE.Vector3(0, 0, 10) },
    uGlowColor: { value: new THREE.Color(0xffcc66) }, // nghiêng vàng hơn (vàng–cam)
    uPower: { value: 1.8 }, // càng cao càng mềm từ tâm ra
    uIntensity: { value: 0.65 * 0.6 }, // alpha ~70% so với trước
  };
  const sunGlowMat = new THREE.ShaderMaterial({
    uniforms: glowUniforms,
    vertexShader: `
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      void main() {
        vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uCameraPosition;
      uniform vec3 uGlowColor;
      uniform float uPower;
      uniform float uIntensity;
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      void main() {
        vec3 viewDir = normalize(uCameraPosition - vWorldPosition);
        float d = max(0.0, dot(vNormal, viewDir));
        float intensity = pow(d, uPower) * uIntensity;
        gl_FragColor = vec4(uGlowColor, intensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sunGlow = new THREE.Mesh(sunGlowGeom, sunGlowMat);
  sunGlow.position.set(0, 0, 0);
  solarSystemGroup.add(sunGlow);

  const orbitLinesGroup = new THREE.Group();
  const orbitMaterial = new THREE.LineBasicMaterial({ color: 0xffffff });
  const orbitSegments = 64;
  for (let i = 0; i < 8; i++) {
    const radius = positionsX[i];
    const points = [];
    for (let s = 0; s <= orbitSegments; s++) {
      const a = (s / orbitSegments) * Math.PI * 2;
      points.push(
        new THREE.Vector3(radius * Math.cos(a), 0, radius * Math.sin(a)),
      );
    }
    const orbitGeom = new THREE.BufferGeometry().setFromPoints(points);
    const orbitLine = new THREE.LineLoop(orbitGeom, orbitMaterial);
    orbitLinesGroup.add(orbitLine);
  }
  solarSystemGroup.add(orbitLinesGroup);

  const orbitRadii = [...positionsX];
  const orbitSpeeds = orbitRadii.map((r, i) => 0.15 / (i + 1));

  // Preload tất cả texture trước khi tạo hành tinh
  const textureUrls = PLANET_TEXTURE_FILES.map((f) => BASE + "img/" + f);
  const textures = await Promise.all(
    textureUrls.map((url) => loadTexture(url)),
  );

  textures.forEach((tex) => {
    if (tex.colorSpace !== undefined) tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
  });

  const planetMeshes = [];
  for (let i = 0; i < 8; i++) {
    const geometry = new THREE.SphereGeometry(planetRadii[i], 32, 32);
    const material = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: textures[i],
    });
    const sphere = new THREE.Mesh(geometry, material);
    sphere.userData.name = PLANET_NAMES[i];
    sphere.userData.orbitRadius = orbitRadii[i];
    sphere.userData.orbitSpeed = orbitSpeeds[i];
    sphere.userData.orbitPhase = (i / 8) * Math.PI * 2;
    sphere.userData.selfRotationSpeed = (0.1 + (i % 3) * 0.05) * 9; // tự quay quanh trục Y (rad/s), nhanh gấp 3 lần so với trước
    solarSystemGroup.add(sphere);
    planetMeshes.push(sphere);
  }

  scene.add(solarSystemGroup);

  function updateOrbits(time) {
    planetMeshes.forEach((sphere) => {
      const r = sphere.userData.orbitRadius;
      const speed = sphere.userData.orbitSpeed;
      const phase = sphere.userData.orbitPhase;
      const angle = phase + time * speed;
      sphere.position.x = r * Math.cos(angle);
      sphere.position.y = 0;
      sphere.position.z = r * Math.sin(angle);
      sphere.rotation.y = time * sphere.userData.selfRotationSpeed; // tự quay quanh trục Y
    });
  }

  return {
    scene,
    camera,
    updateOrbits,
    solarSystemGroup,
    orbitLinesGroup,
    sunMesh: sun,
    sunGlowMesh: sunGlow,
    planetMeshes,
    sunRadius,
    planetRadii,
  };
}
