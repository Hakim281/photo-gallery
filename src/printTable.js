import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer
} from 'three';
import {photoUrl, thumbUrl} from './sharedGalleryStore.js';

// Loose prints sliding out of the yellow envelope. [x, y, tilt, width]
const PLACES = [
  [-1.35, 1.0, 0.2, 1.75], [1.2, 1.25, -0.13, 1.6], [-0.1, 0.35, -0.05, 2.1], [1.55, -0.35, 0.16, 1.55], [-1.6, -0.6, -0.17, 1.5]
];
const BLANKS = ['#c9d2c8', '#b4c2b8', '#dcd6c6', '#a3b5ab', '#cfcab9'];

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

// Draws a photo with a paper border, the way a lab print looks.
function drawPrint(image, tint) {
  const ratio = image ? Math.min(1.6, Math.max(0.65, image.naturalWidth / image.naturalHeight)) : 1.35;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = Math.round(640 / ratio);
  const context = canvas.getContext('2d');
  const border = 26;
  const w = canvas.width - border * 2;
  const h = canvas.height - border * 2;
  context.fillStyle = '#fffefa';
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (image) {
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const sw = w / scale;
    const sh = h / scale;
    context.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, border, border, w, h);
  } else {
    context.fillStyle = tint;
    context.fillRect(border, border, w, h);
  }
  return {canvas, ratio};
}

// A lab envelope: thumb notch at the mouth, a seam, and ruled lines for the order details.
function drawEnvelope() {
  const canvas = document.createElement('canvas');
  canvas.width = 1050;
  canvas.height = 450;
  const context = canvas.getContext('2d');
  context.fillStyle = '#f2c230';
  context.fillRect(0, 0, 1050, 450);
  context.strokeStyle = '#16302b';
  context.lineWidth = 5;
  for (const [y, end] of [[250, 560], [310, 560], [370, 400]]) {
    context.beginPath();
    context.moveTo(70, y);
    context.lineTo(end, y);
    context.stroke();
  }
  context.strokeRect(800, 235, 180, 140);
  context.globalCompositeOperation = 'destination-out';
  context.beginPath();
  context.arc(525, -20, 95, 0, Math.PI * 2);
  context.fill();
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function createPrintTable(host, photos, still) {
  const renderer = new WebGLRenderer({antialias: true, alpha: true}); // throws without WebGL
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  const table = new Group();
  scene.add(table);

  let disposed = false;
  let frame = 0;
  let visible = true;
  const aim = {x: 0, y: 0};
  const prints = [];

  const addPlane = (width, height, material, z) => {
    const mesh = new Mesh(new PlaneGeometry(width, height), material);
    mesh.position.z = z;
    return mesh;
  };

  const envelope = addPlane(3.5, 1.5, new MeshBasicMaterial({map: drawEnvelope(), transparent: true}), 0.75);
  envelope.position.y = -1.75;
  envelope.rotation.z = -0.03;
  table.add(envelope);

  const render = () => renderer.render(scene, camera);

  Promise.all(PLACES.map((_, i) => {
    const photo = photos[i];
    return photo ? loadImage(thumbUrl(photo, 640)).catch(() => loadImage(photoUrl(photo))).catch(() => null) : null;
  })).then(images => {
    if (disposed) return;
    images.forEach((image, i) => {
      const [x, y, tilt, width] = PLACES[i];
      const {canvas, ratio} = drawPrint(image, BLANKS[i]);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 4;
      const area = width * Math.min(1, Math.sqrt(ratio / 1.2));
      const print = new Group();
      const shadow = addPlane(area * 1.02, (area / ratio) * 1.02, new MeshBasicMaterial({color: '#16302b', transparent: true, opacity: 0.16}), -0.01);
      shadow.position.x = 0.05;
      shadow.position.y = -0.06;
      print.add(shadow, addPlane(area, area / ratio, new MeshBasicMaterial({map}), 0));
      print.userData = {x, y, tilt, delay: i * 0.09};
      print.position.z = i * 0.12;
      table.add(print);
      prints.push(print);
    });
    if (still) place(100);
    render();
  });

  function place(seconds) {
    for (const print of prints) {
      const {x, y, tilt, delay} = print.userData;
      const t = Math.min(1, Math.max(0, (seconds - delay) / 1.3));
      const out = 1 - (1 - t) ** 4;
      const drift = still ? 0 : Math.sin(seconds * 0.5 + x * 2) * 0.035;
      print.position.x = x * out;
      print.position.y = -1.8 + (y + 1.8) * out + drift;
      print.rotation.z = tilt * out;
    }
  }

  let printsReadyAt = null;
  function tick(now) {
    frame = 0;
    if (disposed || !visible) return;
    if (prints.length && printsReadyAt === null) printsReadyAt = now;
    place(printsReadyAt === null ? 0 : (now - printsReadyAt) / 1000);
    table.rotation.y += (aim.x * 0.16 - table.rotation.y) * 0.05;
    table.rotation.x += (aim.y * 0.1 - table.rotation.x) * 0.05;
    render();
    frame = requestAnimationFrame(tick);
  }

  const resize = new ResizeObserver(() => {
    const {clientWidth: width, clientHeight: height} = host;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.position.z = 9.2 * Math.max(1, 1.08 / camera.aspect);
    camera.updateProjectionMatrix();
    render();
  });
  resize.observe(host);

  const watch = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !still && !frame) frame = requestAnimationFrame(tick);
  });
  watch.observe(host);

  const onPointer = event => {
    aim.x = (event.clientX / innerWidth) * 2 - 1;
    aim.y = (event.clientY / innerHeight) * 2 - 1;
  };
  if (!still) addEventListener('pointermove', onPointer, {passive: true});

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    watch.disconnect();
    removeEventListener('pointermove', onPointer);
    scene.traverse(node => {
      node.geometry?.dispose();
      node.material?.map?.dispose();
      node.material?.dispose();
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
}
