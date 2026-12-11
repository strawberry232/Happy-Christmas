import * as THREE from 'three';

export function ghostCrest(ctx, x, y, size, { paper = '#efd9bd', ink = '#351b29', rose = '#a34b68' } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineCap = 'round';
  ctx.lineWidth = .095;
  ctx.strokeStyle = paper;
  for (const flip of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-.57, -.29 * flip);
    ctx.lineTo(.57, .35 * flip);
    ctx.stroke();
  }
  ctx.fillStyle = paper;
  for (const offset of [-.57, .57]) {
    for (const row of [-.32, .32]) {
      ctx.beginPath();
      ctx.arc(offset, row, .067, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.ellipse(0, -.045, .367, .294, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-.153, .12, .306, .15);
  ctx.fillStyle = ink;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(.127 * side, -.068, .071, .084, -.18 * side, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(.075 * side - .007, .219, .014, .062);
  }
  ctx.strokeStyle = rose;
  ctx.lineWidth = .052;
  ctx.beginPath();
  ctx.moveTo(-.06, .092);
  ctx.quadraticCurveTo(0, .142, .06, .092);
  ctx.stroke();
  ctx.fillStyle = rose;
  ctx.beginPath();
  ctx.moveTo(-.18, -.33);
  ctx.lineTo(-.23, -.57);
  ctx.lineTo(-.075, -.48);
  ctx.lineTo(0, -.666);
  ctx.lineTo(.086, -.48);
  ctx.lineTo(.23, -.57);
  ctx.lineTo(.18, -.33);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function strawHatSkull(ctx, x, y, size, paper = '#ead9bb') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.strokeStyle = paper;
  ctx.lineWidth = .085;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-.46, side * .29);
    ctx.lineTo(.46, -side * .29);
    ctx.stroke();
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(-.46, side * .29, .060, 0, Math.PI * 2);
    ctx.arc(.46, side * .29, .060, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, .29, .255, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-.123, .134, .246, .167);
  ctx.fillStyle = '#432528';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * .109, .015, .068, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(side * .052, .237, .013, .065);
  }
  ctx.fillStyle = '#c89d53';
  ctx.beginPath();
  ctx.ellipse(0, -.211, .259, .163, -.07, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#983d42';
  ctx.fillRect(-.253, -.254, .504, .071);
  ctx.fillStyle = '#d0a15b';
  ctx.beginPath();
  ctx.ellipse(0, -.183, .39, .045, -.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function hollowBadge(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = '#e6d9cc';
  ctx.beginPath();
  ctx.moveTo(-.33, .05);
  ctx.bezierCurveTo(-.47, -.59, .61, -.53, .39, .01);
  ctx.bezierCurveTo(.32, .19, .05, .43, -.37, .38);
  ctx.quadraticCurveTo(-.10, .27, -.33, .05);
  ctx.fill();
  ctx.fillStyle = '#482e3a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(.045 + side * .11, -.113, .045, .062, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(.051, .032, .091, .054, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#be7c92';
  ctx.beginPath();
  ctx.ellipse(.079, .094, .049, .084, -.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function anchorBadge(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.strokeStyle = '#dbbd91';
  ctx.lineWidth = .059;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -.31, .076, 0, Math.PI * 2);
  ctx.moveTo(0, -.232);
  ctx.lineTo(0, .33);
  ctx.moveTo(-.178, -.119);
  ctx.lineTo(.178, -.119);
  ctx.moveTo(-.321, .035);
  ctx.bezierCurveTo(-.27, .46, .29, .46, .321, .035);
  ctx.moveTo(-.365, .129);
  ctx.lineTo(-.321, .035);
  ctx.lineTo(-.235, .095);
  ctx.moveTo(.235, .095);
  ctx.lineTo(.321, .035);
  ctx.lineTo(.365, .129);
  ctx.stroke();
  ctx.restore();
}

export function createWantedPosters() {
  const canvas = document.createElement('canvas');
  const tile = 384;
  canvas.width = 1152;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const posters = [
    ['PERONA', '฿ 25,000,000', 'CABIN EDITION', '#936e76'],
    ['MONKEY D. LUFFY', '฿ 3,000,000,000', 'STRAW HAT', '#a47b55'],
    ['RORONOA ZORO', '฿ 1,111,000,000', 'PIRATE HUNTER', '#737754'],
  ];
  posters.forEach(([name, bounty, subtitle, tint], index) => {
    ctx.save();
    ctx.translate(index * tile, 0);
    const paper = ctx.createRadialGradient(194, 236, 75, 194, 247, 299);
    paper.addColorStop(0, '#edcda0');
    paper.addColorStop(.62, '#c39e74');
    paper.addColorStop(1, '#735344');
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, tile, 512);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(73,40,26,.18)' : 'rgba(253,230,181,.24)';
      ctx.fillRect(i * 157 % tile, i * 113 % 503, 1 + i * 7 % 5, 1);
    }
    ctx.strokeStyle = '#72503e';
    ctx.lineWidth = 2;
    ctx.strokeRect(15, 15, 354, 482);
    ctx.strokeRect(21, 21, 342, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3d291f';
    ctx.font = 'bold 69px Georgia, serif';
    ctx.fillText('WANTED', 192, 87, 326);
    ctx.font = '700 23px Georgia, serif';
    ctx.fillText('DEAD OR ALIVE', 192, 116);
    ctx.fillStyle = tint;
    ctx.fillRect(37, 134, 310, 205);
    ctx.strokeStyle = '#50382d';
    ctx.strokeRect(37, 134, 310, 205);
    ctx.fillStyle = '#49352d';
    ctx.beginPath();
    ctx.ellipse(192, 270, 95, 69, 0, Math.PI, 0);
    ctx.lineTo(287, 314);
    ctx.lineTo(97, 314);
    ctx.closePath();
    ctx.fill();
    if (index === 0) ghostCrest(ctx, 192, 247, 141, { paper: '#e1bba3', ink: '#512d38', rose: '#a5536c' });
    if (index === 1) strawHatSkull(ctx, 192, 240, 160, '#e3c59d');
    if (index === 2) {
      ctx.save();
      ctx.translate(193, 239);
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#d4b996';
      for (const angle of [-.66, .48, .82]) {
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, -74);
        ctx.quadraticCurveTo(-8, -22, 6, 71);
        ctx.moveTo(-15, 37);
        ctx.lineTo(18, 33);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.fillStyle = '#3d291f';
    ctx.font = 'bold 35px Georgia, serif';
    ctx.fillText(name, 192, 383, 323);
    ctx.font = 'bold 31px Georgia, "Segoe UI", serif';
    ctx.fillText(bounty, 192, 426, 322);
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(subtitle, 192, 465, 320);
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return {
    material: new THREE.MeshBasicMaterial({ color: 0xb4a297, map }),
    geometry(index, width, height) {
      const geometry = new THREE.PlaneGeometry(width, height);
      const uv = geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (index * tile + 2 + uv.getX(i) * (tile - 4)) / canvas.width);
      return geometry;
    },
  };
}

export function compassRose(ctx, x, y, radius, primary = '#ad756b', secondary = '#b18a51') {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(1, radius * .018);
  ctx.strokeStyle = secondary;
  for (const ring of [.86, 1]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * ring, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const length = radius * (i % 2 ? .65 : 1.05);
    ctx.fillStyle = i % 2 ? secondary : primary;
    ctx.beginPath();
    ctx.moveTo(0, -length);
    ctx.lineTo(radius * .095, 0);
    ctx.lineTo(0, radius * .14);
    ctx.lineTo(-radius * .095, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

