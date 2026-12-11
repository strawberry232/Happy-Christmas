import * as THREE from 'three';

const geometry = new THREE.PlaneGeometry(1, 1);
let mask;

export function createFloorContact(name, width, depth, opacity) {
  if (!mask) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const fade = ctx.createRadialGradient(48, 48, 4, 48, 48, 48);
    fade.addColorStop(0, 'rgba(255,255,255,.95)');
    fade.addColorStop(.48, 'rgba(255,255,255,.72)');
    fade.addColorStop(.80, 'rgba(255,255,255,.21)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 96, 96);
    mask = new THREE.CanvasTexture(canvas);
  }
  const shadow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: 0x070507, map: mask, transparent: true, depthWrite: false, opacity,
  }));
  shadow.name = name;
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .005;
  shadow.scale.set(width, depth, 1);
  return shadow;
}
