/**
 * Motor 3D de las vistas previas de la flota. Solo se carga en el navegador
 * (import dinámico desde CarPreview).
 *
 * Dos usos, dos contextos WebGL en total, sin importar cuántos carros haya:
 *  - snapshot(): dibuja cada combinación carrocería + color una sola vez y la
 *    devuelve como imagen. La lista muestra imágenes normales: no gasta GPU
 *    al hacer scroll y no hay límite de tarjetas (los navegadores cortan a
 *    las 8–16 WebGL por página).
 *  - attach(): un único lienzo vivo que se muda a la tarjeta activa para
 *    girar el carro y dejar arrastrarlo.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BODY_MODEL_URL, type BodyType } from '@/lib/car-model';

// Ángulo de la toma: tres cuartos de frente, un poco desde arriba, como la
// foto de un anuncio de carros.
const VIEW_AZIMUTH = THREE.MathUtils.degToRad(-38);
const VIEW_ELEVATION = THREE.MathUtils.degToRad(20);
const FOV = 26;

// ---------------------------------------------------------------------------
// Modelos y pintura

const loader = new GLTFLoader();
const bodyCache = new Map<BodyType, Promise<THREE.Group>>();

function loadBody(type: BodyType): Promise<THREE.Group> {
  let pending = bodyCache.get(type);
  if (!pending) {
    pending = loader.loadAsync(BODY_MODEL_URL[type]).then((gltf) => {
      const root = gltf.scene;
      // Apoya el carro en el suelo y lo centra: los modelos no comparten origen.
      const box = new THREE.Box3().setFromObject(root);
      const center = box.getCenter(new THREE.Vector3());
      root.position.set(-center.x, -box.min.y, -center.z);
      const group = new THREE.Group();
      group.add(root);
      return group;
    });
    bodyCache.set(type, pending);
  }
  return pending;
}

/**
 * La paleta del kit es una sola textura de celdas de color. En las cinco
 * carrocerías que usamos, la pintura es la única celda de la segunda fila
 * (v entre 0,25 y 0,5); vidrios, llantas y luces están en otras filas. Se
 * repinta esa fila conservando el degradado de cada celda, y el resto del
 * carro queda intacto.
 */
const paintCache = new Map<string, THREE.Texture>();

function paintedTexture(base: THREE.Texture, hex: string): THREE.Texture {
  const cached = paintCache.get(hex);
  if (cached) return cached;

  const image = base.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);

  const rowTop = Math.round(canvas.height * 0.25);
  const rowHeight = Math.round(canvas.height * 0.25);
  const cell = Math.round(canvas.width / 16);
  const data = ctx.getImageData(0, rowTop, canvas.width, rowHeight);
  const paint = new THREE.Color(hex);
  const lum = (i: number) => 0.2126 * data.data[i] + 0.7152 * data.data[i + 1] + 0.0722 * data.data[i + 2];

  for (let cx = 0; cx < canvas.width; cx += cell) {
    let max = 1;
    for (let y = 0; y < rowHeight; y++) {
      for (let x = cx; x < cx + cell; x++) max = Math.max(max, lum((y * canvas.width + x) * 4));
    }
    for (let y = 0; y < rowHeight; y++) {
      for (let x = cx; x < cx + cell; x++) {
        const i = (y * canvas.width + x) * 4;
        // El degradado original pasa a ser un sombreado suave sobre la pintura.
        const shade = 0.86 + 0.14 * (lum(i) / max);
        data.data[i] = Math.min(255, paint.r * 255 * shade);
        data.data[i + 1] = Math.min(255, paint.g * 255 * shade);
        data.data[i + 2] = Math.min(255, paint.b * 255 * shade);
      }
    }
  }
  ctx.putImageData(data, 0, rowTop);

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = base.flipY;
  texture.colorSpace = base.colorSpace;
  texture.magFilter = base.magFilter;
  texture.minFilter = base.minFilter;
  texture.wrapS = base.wrapS;
  texture.wrapT = base.wrapT;
  paintCache.set(hex, texture);
  return texture;
}

const materialCache = new Map<string, THREE.MeshStandardMaterial>();

async function buildCar(type: BodyType, hex: string): Promise<THREE.Object3D> {
  const template = await loadBody(type);
  const car = template.clone(true);
  car.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const base = mesh.material as THREE.MeshStandardMaterial;
    if (!base.map) return;
    const key = `${base.uuid}|${hex}`;
    let material = materialCache.get(key);
    if (!material) {
      material = base.clone();
      material.map = paintedTexture(base.map, hex);
      // Un poco de brillo de laca: el kit viene mate.
      material.roughness = 0.5;
      material.metalness = 0.05;
      material.envMapIntensity = 0.9;
      materialCache.set(key, material);
    }
    mesh.material = material;
  });
  return car;
}

// ---------------------------------------------------------------------------
// Escenario

function shadowTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(17,20,24,0.55)');
  gradient.addColorStop(0.55, 'rgba(17,20,24,0.18)');
  gradient.addColorStop(1, 'rgba(17,20,24,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  slot: THREE.Group;
  shadow: THREE.Mesh;
}

function createStage(canvas?: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.2;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-4, 6, 5);
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c0c8, 0.9));

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  scene.add(shadow);

  const slot = new THREE.Group();
  scene.add(slot);

  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.01, 100);
  return { renderer, scene, camera, slot, shadow };
}

/** Pone el carro en escena y encuadra la cámara para que quepa entero. */
function mount(stage: Stage, car: THREE.Object3D, aspect: number, fit = 0.8) {
  stage.slot.clear();
  stage.slot.add(car);

  const box = new THREE.Box3().setFromObject(car);
  const size = box.getSize(new THREE.Vector3());
  stage.shadow.scale.set(size.x * 1.45, size.z * 1.3, 1);

  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const vFov = THREE.MathUtils.degToRad(FOV);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  // Distancia para que la esfera quepa en el lado más estrecho. La imagen
  // fija aprieta el encuadre (solo se ve en tres cuartos); la vista viva deja
  // aire para que el carro no se corte al girar de costado.
  const distance = (sphere.radius / Math.sin(Math.min(vFov, hFov) / 2)) * fit;

  const target = new THREE.Vector3(0, size.y * 0.55, 0);
  stage.camera.aspect = aspect;
  stage.camera.position.set(
    target.x + distance * Math.cos(VIEW_ELEVATION) * Math.sin(VIEW_AZIMUTH),
    target.y + distance * Math.sin(VIEW_ELEVATION),
    target.z + distance * Math.cos(VIEW_ELEVATION) * Math.cos(VIEW_AZIMUTH),
  );
  stage.camera.lookAt(target);
  stage.camera.updateProjectionMatrix();
  return target;
}

// ---------------------------------------------------------------------------
// Imágenes fijas

let snapshotStage: Stage | null = null;
const snapshotCache = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

export function snapshot(type: BodyType, hex: string, width: number, height: number, fit = 0.8): Promise<string> {
  const key = `${type}|${hex}|${width}x${height}|${fit}`;
  let pending = snapshotCache.get(key);
  if (!pending) {
    // En fila: un solo lienzo dibuja todas las imágenes, una tras otra.
    pending = queue.then(async () => {
      const car = await buildCar(type, hex);
      snapshotStage ??= createStage();
      const stage = snapshotStage;
      stage.renderer.setPixelRatio(1);
      stage.renderer.setSize(width, height, false);
      mount(stage, car, width / height, fit);
      stage.renderer.render(stage.scene, stage.camera);
      // toBlob en la misma tarea que el render: el búfer todavía tiene el dibujo.
      const blob = await new Promise<Blob | null>((resolve) =>
        (stage.renderer.domElement as HTMLCanvasElement).toBlob(resolve, 'image/png'),
      );
      if (!blob) throw new Error('No se pudo generar la vista previa');
      return URL.createObjectURL(blob);
    });
    queue = pending.catch(() => undefined);
    snapshotCache.set(key, pending);
    pending.catch(() => snapshotCache.delete(key));
  }
  return pending;
}

// ---------------------------------------------------------------------------
// Vista viva

let live: { stage: Stage; controls: OrbitControls } | null = null;
let activeToken = 0;
let frame = 0;

export interface AttachOptions {
  autoRotate: boolean;
  onReady?: () => void;
}

/**
 * Muda el lienzo vivo al contenedor y empieza a girar. Devuelve la función
 * que lo suelta. Si otra tarjeta lo pide, la anterior lo pierde.
 */
export function attach(container: HTMLElement, type: BodyType, hex: string, options: AttachOptions): () => void {
  const token = ++activeToken;

  if (!live) {
    const stage = createStage();
    const canvas = stage.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('aria-hidden', 'true');
    const controls = new OrbitControls(stage.camera, canvas);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.7;
    // Sin pasar por debajo del suelo ni ponerse cenital.
    controls.minPolarAngle = THREE.MathUtils.degToRad(35);
    controls.maxPolarAngle = THREE.MathUtils.degToRad(84);
    live = { stage, controls };
  }
  const { stage, controls } = live;

  void buildCar(type, hex).then((car) => {
    if (token !== activeToken) return;
    const { width, height } = container.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    stage.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    stage.renderer.setSize(width, height, false);
    const target = mount(stage, car, width / height, 0.98);
    controls.target.copy(target);
    controls.autoRotate = options.autoRotate;
    controls.autoRotateSpeed = 2.2;
    controls.update();
    container.appendChild(stage.renderer.domElement);

    cancelAnimationFrame(frame);
    const loop = () => {
      if (token !== activeToken) return;
      controls.update();
      stage.renderer.render(stage.scene, stage.camera);
      frame = requestAnimationFrame(loop);
    };
    loop();
    options.onReady?.();
  });

  return () => {
    if (token !== activeToken) return;
    activeToken++;
    cancelAnimationFrame(frame);
    stage.renderer.domElement.remove();
  };
}
