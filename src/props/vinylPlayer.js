import * as THREE from 'three';
import { batchStaticMeshes } from '../core/staticMeshes.js';
import { freezeTransform } from '../core/staticTransform.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TRACKS } from '../core/audio.js';
import { compassRose, ghostCrest } from '../world/maritimeArt.js';
import { createFloorContact } from '../world/floorContact.js';
import { emit, on, registerMovableProp } from '../core/state.js';

const colors = [0xb98370, 0xbd7897, 0xa99269, 0x957b91, 0x849990];

function paintMap(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function add(parent, geometry, material, x, y, z, shadow = false) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, material, x, y, z, w, h, d, radius = 0.025, shadow = false) {
  return add(parent, new RoundedBoxGeometry(w, h, d, 2, radius), material, x, y, z, shadow);
}

function textile(relief = false) {
  const map = paintMap(640, 480, ctx => {
    ctx.fillStyle = relief ? '#929292' : '#572e29';
    ctx.fillRect(0, 0, 640, 480);
    if (!relief) {
      ctx.lineWidth = 6;
      for (const [inset, color] of [[10,'#b58c61'],[24,'#2f2829'],[35,'#9b6644'],[53,'#342b2b']]) {
        ctx.strokeStyle = color;
        ctx.strokeRect(inset, inset, 640 - inset * 2, 480 - inset * 2);
      }
      for (const [x,y,r] of [[320,240,133],[117,240,54],[523,240,54]]) {
        for (const [scale, color] of [[1,'#bc8c65'],[.77,'#6e3932'],[.55,'#322b2a'],[.31,'#c29c75']]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(x,y-r*scale);
          ctx.lineTo(x+r*scale,y);
          ctx.lineTo(x,y+r*scale);
          ctx.lineTo(x-r*scale,y);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.strokeStyle = '#c39972';
      ctx.lineWidth = 2;
      for (let x=73;x<570;x+=32) {
        for (const y of [78,402]) {
          ctx.beginPath();
          ctx.moveTo(x-8,y);ctx.lineTo(x,y-6);ctx.lineTo(x+8,y);ctx.lineTo(x,y+6);ctx.closePath();ctx.stroke();
        }
      }
    }
    for (let i=0;i<25500;i++) {
      ctx.fillStyle = i%3 ? 'rgba(30,14,10,.18)' : 'rgba(242,220,181,.20)';
      ctx.fillRect(i*89.618%640,i*135.627%480,i%7?1:2.3,1.15);
    }
  });
  if (relief) map.colorSpace = THREE.NoColorSpace;
  return map;
}

function woodGrain() {
  return paintMap(384, 256, ctx => {
    const tint = ctx.createLinearGradient(0, 0, 0, 256);
    tint.addColorStop(0, '#463023');
    tint.addColorStop(0.47, '#624432');
    tint.addColorStop(1, '#3f2b22');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, 384, 256);
    for (let i=0;i<205;i++) {
      const y = i * 1.30;
      ctx.strokeStyle = i % 6 ? 'rgba(38,22,18,.29)' : 'rgba(191,129,70,.27)';
      ctx.beginPath();
      ctx.moveTo(0,y);
      ctx.bezierCurveTo(148,y+2.4*Math.sin(i),246,y+3.9*Math.cos(i),384,y);
      ctx.stroke();
    }
  });
}

function coverArt(index) {
  return paintMap(320, 320, ctx => {
    const accent = '#' + colors[index].toString(16).padStart(6, '0');
    const edge = ['#4f2a35', '#352641', '#362d2b', '#302b3c'][index];
    const paper = ctx.createRadialGradient(158, 141, 30, 162, 144, 212);
    paper.addColorStop(0, edge);
    paper.addColorStop(1, '#211620');
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 320, 320);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(11, 11, 298, 298);
    ctx.lineWidth = 1;
    ctx.strokeRect(18, 18, 284, 284);
    for (let i = 0; i < 1660; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(246,200,171,.11)' : 'rgba(16,11,17,.18)';
      ctx.fillRect(i * 97.387 % 320, i * 163.117 % 320, i % 5 ? 1 : 2, 1);
    }
    if (index === 0) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#b49168';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(160, 133, 45 + i * 4, Math.PI * .18, Math.PI * .82);
        ctx.stroke();
      }
      compassRose(ctx, 160, 130, 56, '#cb9099', '#b69064');
    } else if (index === 1) {
      ghostCrest(ctx, 160, 137, 112, { paper: '#d7bda5', ink: '#372338', rose: '#c17a94' });
      ctx.strokeStyle = '#97657a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(160, 130, 79, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      compassRose(ctx, 160, 132, 77, '#a96980', '#c49266');
      ctx.strokeStyle = '#b4727b';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.ellipse(160, 132, 101, 50, -.46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0c3a5';
    ctx.font = '600 24px "Microsoft YaHei", sans-serif';
    ctx.fillText(TRACKS[index].title, 160, 246);
    ctx.fillStyle = accent;
    ctx.font = '13px Georgia, serif';
    ctx.fillText(`THOUSAND SUNNY · 0${index + 1}`, 160, 274);
  });
}

function recordArt(index) {
  return paintMap(512, 512, ctx => {
    ctx.fillStyle = '#191719';
    ctx.fillRect(0,0,512,512);
    for (let r=75;r<249;r+=2) {
      ctx.strokeStyle = r%7 ? 'rgba(118,110,105,.36)' : 'rgba(19,17,17,.80)';
      ctx.beginPath();ctx.arc(256,256,r,0,Math.PI*2);ctx.stroke();
    }
    ctx.fillStyle = '#'+colors[index].toString(16).padStart(6,'0');
    ctx.beginPath();ctx.arc(256,256,68,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle = '#d3ba92';
    for (const r of [38,58]) {
      ctx.beginPath();ctx.arc(256,256,r,0,Math.PI*2);ctx.stroke();
    }
    ctx.fillStyle = '#d7c5a3';
    ctx.font = '18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(index < TRACKS.length ? `SIDE 0${index + 1}` : 'CUSTOM',256,245);
    ctx.fillStyle = '#201c1e';
    ctx.beginPath();ctx.arc(256,256,5,0,Math.PI*2);ctx.fill();
  });
}

export function createVinylCorner(audio) {
  const group = new THREE.Group();
  group.name = 'Vinyl lounge';
  const wood = new THREE.MeshStandardMaterial({ map: woodGrain(), roughness: 0.62 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xaa7949, metalness: 0.75, roughness: 0.35 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x272126, metalness: 0.26, roughness: 0.50 });
  const leatherRelief = paintMap(256,256,ctx=>{
    ctx.fillStyle='#919191'; ctx.fillRect(0,0,256,256);
    ctx.fillStyle='rgba(20,20,20,.26)';
    for(let i=0;i<11500;i++)ctx.fillRect(i*91.973%256,i*59.137%256,1.14,1);
  });
  leatherRelief.colorSpace = THREE.NoColorSpace;
  const leather = new THREE.MeshStandardMaterial({ color: 0x4b2e24, bumpMap: leatherRelief, bumpScale: 0.017, roughness: 0.85 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0x64423a, bumpMap: leatherRelief, bumpScale: 0.009, roughness: 0.90 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0x8d5c4b, bumpMap: leatherRelief, bumpScale: 0.013, roughness: 0.94 });

  const rug = add(group, new THREE.PlaneGeometry(3.72,4.12),
    new THREE.MeshStandardMaterial({ map: textile(), bumpMap: textile(true), bumpScale: 0.015, roughness: 0.98 }),
    -2.03,0.009,.93);
  rug.name = 'Woven lounge rug';
  rug.rotation.x = -Math.PI/2;
  const chair = new THREE.Group();
  chair.name = 'Leather armchair';
  chair.position.set(-2.99,0,2.25);
  chair.rotation.y = 2.10;
  group.add(chair);
  box(chair,wood,0,0.21,0,0.88,0.205,0.81,0.066,true);
  for (const x of [-0.30,0.30]) {
    for (const z of [-0.29,0.29]) box(chair,wood,x,0.075,z,.079,.15,.080,.017);
  }
  box(chair,leather,0,0.34,-0.002,0.94,0.21,0.86,0.094,true);
  box(chair,cushion,0,0.48,0.075,0.69,0.16,0.69,0.076);
  const back = box(chair,leather,0,0.76,-0.355,0.84,0.69,0.21,0.098,true);
  back.rotation.x = -0.15;
  for (const x of [-0.395,0.395]) {
    box(chair,leather,x,0.56,0.05,0.19,0.29,0.76,0.084);
    box(chair,cushion,x,0.69,0.052,0.178,0.11,0.70,0.050);
  }
  const throwPillow = box(chair,pillowMat,-.133,0.731,-0.244,0.34,0.34,0.11,0.054);
  throwPillow.rotation.set(-0.19,0.12,-0.22);
  registerMovableProp(throwPillow, {
    kind: 'pillow', radius: .247, halfExtents: [.17, .17, .055], fixedParent: true,
  });

  const lamp = new THREE.Group();
  lamp.name = 'Lounge floor lamp';
  lamp.position.set(-3.48,0,1.37);
  group.add(lamp);
  add(lamp,new THREE.CylinderGeometry(0.16,0.18,0.044,24),iron,0,0.028,0);
  add(lamp,new THREE.CylinderGeometry(0.014,0.019,1.32,12),brass,0,0.70,0);
  add(lamp,new THREE.CylinderGeometry(0.131,0.220,0.278,28,1,true),
    new THREE.MeshStandardMaterial({ color: 0xcfaa73, roughness: 0.87, emissive: 0xffb36c,
      emissiveIntensity: 0.48, side: THREE.DoubleSide }),0,1.45,0);
  add(lamp,new THREE.SphereGeometry(.038,14,10),new THREE.MeshBasicMaterial({color:0xffcd87}),0,1.38,0);
  const glow = new THREE.PointLight(0xffbc74,5.8,3.8,1.75);
  glow.name = 'Lounge amber pool';
  glow.position.set(0,1.32,0);
  lamp.add(glow);

  const table = new THREE.Group();
  table.name = 'Vinyl side table';
  table.position.set(-1.79,0,2.56);
  table.rotation.y = 2.69;
  group.add(table);
  for (const x of [-0.292,0.292]) {
    for (const z of [-0.217,0.217]) {
      box(table,wood,x,0.302,z,0.067,0.604,0.068,0.012);
      box(table,brass,x,0.045,z,0.071,0.068,0.072,0.008);
    }
  }
  box(table,wood,0,0.230,0,0.655,0.058,0.510,0.025);
  box(table,wood,0,0.632,0,0.706,0.084,0.563,0.031,true);
  const colliders = [chair, table, lamp.children[0]].map(object => new THREE.Box3().setFromObject(object));
  const chairContact = createFloorContact('Armchair contact shadow', 1.48, 1.47, .53);
  const tableContact = createFloorContact('Record table contact shadow', .92, .78, .52);
  chairContact.position.y = tableContact.position.y = .011;
  chair.add(chairContact);
  table.add(tableContact);
  batchStaticMeshes(chair, () => 'Armchair trim', object => object !== throwPillow);
  batchStaticMeshes(table, () => 'Record table trim', () => true);
  chair.traverse(object => { if (object !== throwPillow) freezeTransform(object); });
  table.traverse(freezeTransform);
  lamp.traverse(freezeTransform);

  const player = new THREE.Group();
  player.name = 'Walnut record player';
  player.position.set(0,0.674,0.012);
  table.add(player);
  box(player,wood,0,0.050,0,0.562,0.1,0.443,0.027,true);
  box(player,brass,0,0.103,0,0.554,0.020,0.429,0.009);
  box(player,iron,0,0.116,0,0.528,0.012,0.402,0.006);
  box(player,brass,0.211,0.074,0.222,0.081,0.028,0.011,0.007);
  const ledMat = new THREE.MeshBasicMaterial({color:0x482816});
  const led = add(player,new THREE.SphereGeometry(.012,12,8),ledMat,.213,.079,.228);
  led.scale.z = 0.36;
  add(player,new THREE.CylinderGeometry(0.165,0.165,0.016,40),brass,-0.069,.132,.019);
  add(player,new THREE.CylinderGeometry(0.159,0.159,0.009,40),iron,-0.069,.140,.019);
  add(player,new THREE.CylinderGeometry(0.005,0.005,0.037,10),brass,-0.069,.152,.019);

  const disc = new THREE.Group();
  disc.name = 'Vinyl record';
  const recordY = .149;
  disc.position.set(-.069,recordY,.019);
  add(disc,new THREE.CylinderGeometry(.155,.155,.004,44),iron,0,0,0);
  const recordMaps = colors.map((_, index) => recordArt(index));
  const labelMat = new THREE.MeshStandardMaterial({map:recordMaps[0],roughness:.57,metalness:.10});
  add(disc,new THREE.CircleGeometry(.1545,44),labelMat,0,.0023,0).rotation.x=-Math.PI/2;
  player.add(disc);

  add(player,new THREE.CylinderGeometry(.031,.033,.037,18),brass,.191,.140,-.129);
  const arm = new THREE.Group();
  arm.name = 'Moving tonearm';
  arm.position.set(.191,.161,-.129);
  arm.rotation.y = .24;
  player.add(arm);
  const cantilever = new THREE.Group();
  cantilever.rotation.x = -.055;
  arm.add(cantilever);
  const tubing = new THREE.CatmullRomCurve3([
    [0,0,-.044],[0,0,0],[.013,0,.105],[-.008,0,.195],[-.031,0,.251],
  ].map(p=>new THREE.Vector3(...p)));
  add(cantilever,new THREE.TubeGeometry(tubing,22,.0062,7),brass,0,0,0);
  add(cantilever,new THREE.CylinderGeometry(.015,.015,.038,15),iron,0,0,-.044).rotation.x=Math.PI/2;
  box(cantilever, iron, -0.033, -0.004, 0.254, 0.035, 0.015, 0.043, 0.004);
  const stylus = add(cantilever,new THREE.ConeGeometry(.005,.014,7),brass,-.034,-.019,.267);
  stylus.rotation.z = Math.PI;

  const sleeves = TRACKS.map((song,index)=>{
    const sleeve=new THREE.Group();
    sleeve.name='Record sleeve '+(index+1);
    sleeve.position.copy(table.localToWorld(new THREE.Vector3(-.193+index*.13,.372,-.10+index*.075)));
    sleeve.rotation.set(-.28,table.rotation.y+(.15-index*.17),-.08+index*.082,'YXZ');
    group.add(sleeve);
    box(sleeve,new THREE.MeshStandardMaterial({map:coverArt(index),roughness:.78}),0,0,0,.275,.275,.013,.005);
    sleeve.userData.interactable = {label:'换碟 · '+song.title,sound:'vinyl-sleeve',onClick:()=>requestSwap(index)};
    return sleeve;
  });

  const fleckMap = paintMap(64,64,ctx=>{
    const aura=ctx.createRadialGradient(32,32,1,32,32,30);
    aura.addColorStop(0,'rgba(255,215,141,.90)');
    aura.addColorStop(.26,'rgba(255,186,101,.40)');
    aura.addColorStop(1,'rgba(255,169,86,0)');
    ctx.fillStyle=aura;
    ctx.fillRect(0,0,64,64);
  });
  const noteMap = paintMap(64,64,ctx=>{
    ctx.fillStyle='#ffd596';
    ctx.font='45px Georgia';
    ctx.textAlign='center';
    ctx.fillText('♪',32,48);
  });
  const flecks = Array.from({length:12},(_,i)=>{
    const fleck=new THREE.Sprite(new THREE.SpriteMaterial({
      map:i%4===0?noteMap:fleckMap,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,
    }));
    fleck.visible=false;
    group.add(fleck);
    return fleck;
  });

  let wanted=false;
  let active=false;
  let pending=false;
  let swap;
  let orbit=0;
  let motor=0;
  let playEpoch=0;
  const dustOrigin=new THREE.Vector3();
  const tau=Math.PI*2;
  const ease=(value,target,rate,delta)=>THREE.MathUtils.damp(value,target,rate,delta);

  function stop() {
    playEpoch++;
    pending=false;
    active=false;
    audio.pause();
  }

  function toggle() {
    void audio.unlock();
    wanted=!wanted;
    if(!wanted)stop();
  }

  function requestSwap(index) {
    void audio.unlock();
    stop();
    wanted=true;
    swap={progress:0,index,changed:false};
  }

  function nextTrack() {
    const index = swap && !swap.changed ? swap.index : audio.current().index;
    requestSwap((index + 1) % TRACKS.length);
  }

  player.userData.interactable = {
    get label(){return wanted?'点击暂停唱片':'点击播放唱片';},
    sound: 'vinyl-control',
    onClick:toggle,
  };
  disc.userData.interactable = {
    label: '点击唱片播放下一首',
    sound: 'vinyl-sleeve',
    onClick: nextTrack,
  };
  on('navigation:board', () => {
    wanted = true;
    emit('audio:track', audio.current());
  });
  on('vinyl:next', nextTrack);
  on('audio:ended', nextTrack);
  on('audio:local-ready',()=>requestSwap(-1));

  function update(delta) {
    orbit+=delta;
    if(swap){
      swap.progress=Math.min(1,swap.progress+delta*1.43);
      if(swap.progress>=.51&&!swap.changed){
        swap.changed=true;
        if(swap.index>=0) audio.selectTrack(swap.index);
        const song=audio.current();
        labelMat.map=recordMaps[song.local?TRACKS.length:song.index];
        disc.rotation.y=0;
      }
      if(swap.progress===1) swap=undefined;
    }
    const shouldPlay=wanted&&!swap;
    const yaw=shouldPlay?-.577:.24;
    const traveling=Math.abs(arm.rotation.y-yaw)>.023;
    const pitch = traveling || swap ? -.24 : shouldPlay ? -.012 : -.07;
    cantilever.rotation.x=ease(cantilever.rotation.x,pitch,10,delta);
    if(cantilever.rotation.x<-.152||!traveling){
      arm.rotation.y=ease(arm.rotation.y,yaw,6.3,delta);
    }
    if(shouldPlay&&!traveling&&cantilever.rotation.x>-.038&&!active&&!pending){
      const epoch=++playEpoch;
      pending=true;
      void audio.play().then(ok=>{
        if(epoch!==playEpoch)return;
        pending=false;
        active=ok;
        if(ok) emit('audio:sfx','needle');
        else wanted=false;
      });
    }
    motor=ease(motor,active?tau*(33+1/3)/60:0,7.6,delta);
    disc.rotation.y=(disc.rotation.y+motor*delta)%tau;
    const exchanging=swap?Math.sin(swap.progress*Math.PI):0;
    disc.position.set(-.069+exchanging*.13,recordY+exchanging*.158,.019);
    ledMat.color.setHex(active?0xff983c:0x482816).multiplyScalar(active?1.24:1);
    if(active) group.worldToLocal(stylus.getWorldPosition(dustOrigin));
    for(const [i,fleck] of flecks.entries()){
      fleck.visible=active;
      if(!active)continue;
      const age=(orbit*.29+i/flecks.length)%1;
      fleck.position.copy(dustOrigin);
      fleck.position.x+=Math.sin(i*.92+age*3)*age*.13;
      fleck.position.y+=.039+age*.50;
      fleck.position.z+=Math.sin(i*1.21)*age*.14;
      const size=.024+age*.071;
      fleck.scale.set(size,size,1);
      fleck.material.opacity=Math.sin(age*Math.PI)*(i%4===0?.32:.25);
    }
  }

  return {
    group, colliders, update,
    interactableTargets: [
      ...player.children.filter(child => child.isMesh),
      ...cantilever.children,
      ...disc.children,
      ...sleeves.flatMap(sleeve => sleeve.children),
    ],
  };
}

