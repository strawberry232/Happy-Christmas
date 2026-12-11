把要定制的真实礼物放在 public/gifts/，然后编辑 src/config/gifts.js 中相应礼盒的配置。
支持 .spz/.ply 高斯模型、.glb/.gltf 三维模型和 .jpg/.png 照片。
例如，放入 photo1.jpg 后，把 gift-1 的 mode 改成 'photo'，assetUrl 改成 '/gifts/photo1.jpg'。
.gltf 使用的 .bin 和纹理请一起复制，并保持原相对路径。
mode 为 'procedural' 或素材加载失败时，会显示内置的节日公仔。

