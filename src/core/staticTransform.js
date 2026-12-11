export function freezeTransform(object) {
  object.updateMatrix();
  object.matrixAutoUpdate = false;
}
