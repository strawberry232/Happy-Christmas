// 将真实礼物文件放入 public/gifts/，例如 public/gifts/photo1.jpg。
// 找到对应礼盒 ID，修改 title 和 message，再选择 mode 并填写 assetUrl（如 '/gifts/photo1.jpg'）。
// procedural 使用内置公仔，splat 支持 .spz/.ply，glb 支持 .glb/.gltf，photo 支持 .jpg/.png。
// 如使用 .gltf，请将它引用的 .bin 和纹理一并放入同一目录并保留相对路径。文件读取失败时会显示内置公仔。
// GLB/GLTF 礼物可设置 targetHeight（默认 .42 米）、rotationY（弧度）和 offsetY（米）。
// frontYaw 是模型原始正面相对 +Z 的弧度，设置后礼物登场会先朝向玩家，再缓慢转动。
// 右墙三只消极幽灵共用这个 GLB 文件。
export const hollowAssetUrl = '/gifts/hollow.glb';

// 1 号是树前的 C 位礼盒（gift-3），其余礼盒沿用现有场景 ID。
export const giftConfigs = {
  'gift-2': {
    id: 'gift-2',
    title: '苹果杯',
    message: '用苹果杯盛一杯喜欢的饮料，给圣诞夜添点甜。',
    mode: 'glb',
    assetUrl: '/gifts/apple_cup.glb',
    targetHeight: .52,
    rotationY: -Math.PI / 2,
    frontYaw: Math.PI / 2,
    environmentIntensity: .42,
    revealLight: { color: 0xffe6cc, intensity: .46, distance: 1.35, offset: [.15, .08, .48] },
  },
  'gift-3': {
    id: 'gift-3',
    title: '佩罗娜手办',
    message: '贺罗贺罗！今夜的烦恼就交给幽灵公主吧，圣诞快乐！',
    mode: 'glb',
    assetUrl: '/gifts/perona.glb',
    targetHeight: .68,
    rotationY: Math.PI / 2,
    offsetY: .12,
    frontYaw: Math.PI / 2,
    environmentIntensity: .35,
    revealLight: { color: 0xffdfb8, intensity: .40, distance: 1.5, offset: [.18, .11, -.68] },
  },
  'gift-4': {
    id: 'gift-4',
    title: '高卷杏',
    message: '送你一只 Q 版高卷杏，陪你度过这个圣诞夜。',
    mode: 'glb',
    assetUrl: '/gifts/panther.glb',
    targetHeight: .60,
    rotationY: -Math.PI / 2,
    frontYaw: Math.PI / 2,
    environmentIntensity: .40,
    revealLight: { color: 0xffe1bf, intensity: .48, distance: 1.38, offset: [-.12, .06, .48] },
  },
  'gift-5': {
    id: 'gift-5',
    title: '小莓好',
    message: '这瓶小莓好送给你，祝你圣诞快乐！',
    mode: 'glb',
    assetUrl: '/gifts/xiaomeihao.glb',
    targetHeight: .78,
    rotationY: -Math.PI / 2,
    frontYaw: Math.PI / 2,
    environmentIntensity: .55,
    revealLight: { color: 0xffead8, intensity: .74, distance: 1.55, offset: [.16, -.20, .57] },
  },
};

