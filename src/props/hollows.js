import * as THREE from 'three';
import { hollowAssetUrl } from '../config/gifts.js';
import { emit } from '../core/state.js';
import { freezeTransform } from '../core/staticTransform.js';
import { loadGiftAsset } from '../splats/giftModels.js';

export function createNegativeHollows(parent, environment, applyGiftLighting) {
  const pick = new THREE.BoxGeometry(1, 1, 1);
  const pickMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const placements = [
    [2.98, 2.28, -1.65, -1.02, .85, '贺罗贺罗！烦恼交给我，甜点留给你。'],
    [2.84, 1.99, -.74, -1.18, 1, '呜……我连当圣诞装饰都怕被裁员。'],
    [2.98, 2.40, .10, -1.28, 1.15, '今天的消极额度用完了，去拆个礼物吧！'],
  ];
  const hollows = placements.map(([x, y, z, yaw, scale, quip], index) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    root.name = 'Negative Hollow ' + (index + 1);
    root.visible = false;
    parent.add(root);

    const puppet = new THREE.Group();
    const target = new THREE.Mesh(pick, pickMaterial);
    puppet.add(target);
    root.add(puppet);
    let wobble = 0;
    root.userData.interactable = {
      label: '点击消极幽灵',
      sound: 'hollow',
      onClick() {
        wobble = 1;
        emit('props:notice', quip);
      },
    };

    return {
      target,
      mount(node, bounds) {
        const halfSize = bounds.getSize(new THREE.Vector3()).multiplyScalar(scale * .5);
        const model = node.clone();
        model.name = 'Hollow GLTF';
        model.scale.setScalar(scale);
        model.position.y = -bounds.getCenter(new THREE.Vector3()).y * scale;
        target.scale.copy(halfSize).multiplyScalar(2).addScalar(.04);
        puppet.add(model);
        model.traverse(freezeTransform);
        freezeTransform(target);
        root.visible = true;
      },
      update(delta, time) {
        wobble *= Math.exp(-3.4 * delta);
        puppet.position.y = Math.sin(time * 1.18 + index * 2.1) * .029;
        puppet.rotation.z = Math.sin(time * .89 + index * 1.7) * .067 + Math.sin(time * 18) * wobble * .22;
      },
    };
  });

  // 将附件的 +X 正面转到 +Z，再由挂点统一朝向舱内。
  loadGiftAsset({ mode: 'glb', assetUrl: hollowAssetUrl, targetHeight: .52, rotationY: -Math.PI / 2 }, {
    environment, fillLight: false, environmentIntensity: .28, emissive: 0xdce9ff, emissiveIntensity: .008,
  }).then(({ node, bounds }) => {
    for (const hollow of hollows) hollow.mount(node, bounds);
    applyGiftLighting(node);
  }).catch(error => console.warn('消极幽灵模型加载失败', error));

  let time = 0;
  return {
    targets: hollows.map(hollow => hollow.target),
    update(delta) {
      time += delta;
      for (const hollow of hollows) hollow.update(delta, time);
    },
  };
}
