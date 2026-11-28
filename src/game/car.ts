import * as THREE from 'three';
import { CarModelId, PALETTE } from './types';

export interface HypercarInstance {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelPivots: THREE.Group[];
  wheelSpinMeshes: THREE.Group[];
  thrusterMat: THREE.MeshStandardMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshStandardMaterial;
  setPaintColor: (hexColor: number) => void;
  setNumber: (numStr: string) => void;
  updateVisuals: (dt: number, speedMps: number, steerAngle: number, isBoosting: boolean) => void;
  dispose: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 62);
  grad.addColorStop(0, 'rgba(3, 6, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 6, 12, 0.35)');
  grad.addColorStop(1, 'rgba(3, 6, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNumberDecalTexture(numStr: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(7, 11, 20, 0.9)';
  ctx.beginPath();
  ctx.moveTo(22, 16);
  ctx.lineTo(106, 16);
  ctx.lineTo(118, 64);
  ctx.lineTo(106, 112);
  ctx.lineTo(22, 112);
  ctx.lineTo(10, 64);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(233, 238, 242, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#CBD5DF';
  ctx.font = 'bold 60px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 64, 67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function centerExtrudeXZ(geo: THREE.BufferGeometry): void {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  geo.translate(-cx, 0, -cz);
  geo.computeVertexNormals();
}

/**
 * Builds one of 3 distinct futuristic hypercar models (valkyrie, apex, nova) facing -Z.
 * Hierarchy: carRoot > bodyGroup + 4 wheelPivots > wheelSpinMeshes.
 */
export function createHypercar(
  paintHex: number,
  raceNumber: string,
  modelId: CarModelId = 'valkyrie'
): HypercarInstance {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMat = new THREE.MeshStandardMaterial({
    color: paintHex,
    metalness: 0.6,
    roughness: 0.35,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161c24,
    metalness: 0.35,
    roughness: 0.65,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x3b4554,
    metalness: 0.6,
    roughness: 0.35,
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x0b1620,
    metalness: 0.25,
    roughness: 0.2,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: PALETTE.warmAmber,
    emissive: PALETTE.warmAmber,
    emissiveIntensity: 1.15,
    roughness: 0.3,
    metalness: 0.1,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xc2d8d6,
    emissive: 0x6fa8a0,
    emissiveIntensity: 0.6,
    roughness: 0.25,
    metalness: 0.2,
  });

  const thrusterMat = new THREE.MeshStandardMaterial({
    color: PALETTE.auroraTeal,
    emissive: PALETTE.auroraTeal,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.1,
  });

  disposables.push(
    paintMat,
    carbonMat,
    titaniumMat,
    canopyMat,
    tailLightMat,
    headlightMat,
    thrusterMat
  );

  // 1. Central Monocoque Wedge (tailored slightly per Garage model)
  const hullShape = new THREE.Shape();
  if (modelId === 'nova') {
    // Longtail speed prototype
    hullShape.moveTo(-2.42, 0.2);
    hullShape.lineTo(-1.45, 0.44);
    hullShape.lineTo(-0.4, 0.60);
    hullShape.lineTo(1.0, 0.72);
    hullShape.lineTo(2.38, 0.58);
    hullShape.lineTo(2.44, 0.30);
    hullShape.lineTo(1.95, 0.16);
    hullShape.lineTo(-1.95, 0.16);
  } else if (modelId === 'apex') {
    // High-downforce aggressive wedge
    hullShape.moveTo(-2.22, 0.24);
    hullShape.lineTo(-1.32, 0.52);
    hullShape.lineTo(-0.35, 0.68);
    hullShape.lineTo(0.85, 0.76);
    hullShape.lineTo(2.14, 0.70);
    hullShape.lineTo(2.24, 0.34);
    hullShape.lineTo(1.88, 0.16);
    hullShape.lineTo(-1.86, 0.16);
  } else {
    // Balanced Valkyrie-X
    hullShape.moveTo(-2.3, 0.22);
    hullShape.lineTo(-1.4, 0.48);
    hullShape.lineTo(-0.4, 0.64);
    hullShape.lineTo(0.85, 0.74);
    hullShape.lineTo(2.2, 0.66);
    hullShape.lineTo(2.3, 0.32);
    hullShape.lineTo(1.9, 0.16);
    hullShape.lineTo(-1.9, 0.16);
  }
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  hullGeo.rotateY(-Math.PI / 2);
  centerExtrudeXZ(hullGeo);
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyGroup.add(hullMesh);
  disposables.push(hullGeo);

  // 2. Mid-Body Side Pods
  const podShape = new THREE.Shape();
  podShape.moveTo(-0.84, 0.2);
  podShape.lineTo(-0.55, 0.56);
  podShape.lineTo(0.65, 0.66);
  podShape.lineTo(0.86, 0.54);
  podShape.lineTo(0.86, 0.2);
  podShape.closePath();

  const podGeo = new THREE.ExtrudeGeometry(podShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  podGeo.rotateY(-Math.PI / 2);
  centerExtrudeXZ(podGeo);
  for (const side of [-1, 1] as const) {
    const pod = new THREE.Mesh(podGeo, paintMat);
    pod.position.set(side * 0.84, 0, 0);
    pod.castShadow = true;
    bodyGroup.add(pod);
  }
  disposables.push(podGeo);

  // 3. Sculpted Fender Wheel Arches
  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 0.50, -0.18, Math.PI + 0.18, false);
  archShape.absarc(0, 0, 0.41, Math.PI + 0.18, -0.18, true);
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 16,
  });
  archGeo.rotateY(-Math.PI / 2);
  centerExtrudeXZ(archGeo);
  disposables.push(archGeo);

  // 4. Nose & Rear Fender Bridges
  const frontBridgeGeo = new THREE.BoxGeometry(0.42, 0.26, 0.52);
  const rearBridgeGeo = new THREE.BoxGeometry(0.42, 0.36, 0.56);
  for (const side of [-1, 1] as const) {
    const fb = new THREE.Mesh(frontBridgeGeo, paintMat);
    fb.position.set(side * 0.84, 0.30, -2.02);
    fb.castShadow = true;
    bodyGroup.add(fb);

    const rb = new THREE.Mesh(rearBridgeGeo, paintMat);
    rb.position.set(side * 0.84, 0.42, 1.94);
    rb.castShadow = true;
    bodyGroup.add(rb);
  }
  disposables.push(frontBridgeGeo, rearBridgeGeo);

  // 5. Carbon Front Splitter, Side Skirts & Rear Diffuser
  const splitterGeo = new THREE.BoxGeometry(2.08, 0.07, 0.64);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.15, -2.14);
  bodyGroup.add(splitter);

  // Apex-R gets extra front dive-plane canards
  if (modelId === 'apex') {
    const canardGeo = new THREE.BoxGeometry(0.28, 0.04, 0.34);
    for (const side of [-1, 1] as const) {
      const canard = new THREE.Mesh(canardGeo, paintMat);
      canard.position.set(side * 1.06, 0.26, -1.96);
      canard.rotation.z = side * 0.18;
      bodyGroup.add(canard);
    }
    disposables.push(canardGeo);
  }

  const skirtGeo = new THREE.BoxGeometry(2.06, 0.08, 1.78);
  const skirt = new THREE.Mesh(skirtGeo, carbonMat);
  skirt.position.set(0, 0.16, 0);
  bodyGroup.add(skirt);

  const diffuserGeo = new THREE.BoxGeometry(1.76, 0.18, 0.42);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, 0.22, 2.16);
  diffuser.rotation.x = 0.22;
  bodyGroup.add(diffuser);
  disposables.push(splitterGeo, skirtGeo, diffuserGeo);

  // 6. Teardrop Glass Canopy
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-0.95, 0.56);
  canopyShape.lineTo(-0.25, 1.0);
  canopyShape.lineTo(0.65, 0.98);
  canopyShape.lineTo(1.38, 0.68);
  canopyShape.closePath();

  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 0.88,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  canopyGeo.rotateY(-Math.PI / 2);
  centerExtrudeXZ(canopyGeo);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.z = 0.18;
  canopyMesh.castShadow = true;
  bodyGroup.add(canopyMesh);

  const finGeo = new THREE.BoxGeometry(0.1, 0.22, 0.92);
  const fin = new THREE.Mesh(finGeo, carbonMat);
  fin.position.set(0, 0.82, 1.35);
  bodyGroup.add(fin);
  disposables.push(canopyGeo, finGeo);

  // 7. Rear Wing (model-specific aero package)
  const wingBladeGeo = new THREE.BoxGeometry(2.14, 0.07, 0.42);
  const wingBlade = new THREE.Mesh(wingBladeGeo, carbonMat);
  wingBlade.position.set(0, modelId === 'nova' ? 0.94 : 1.12, modelId === 'nova' ? 2.18 : 2.08);
  wingBlade.rotation.x = modelId === 'apex' ? 0.18 : 0.1;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  if (modelId === 'apex') {
    const upperWingGeo = new THREE.BoxGeometry(1.96, 0.05, 0.26);
    const upperWing = new THREE.Mesh(upperWingGeo, paintMat);
    upperWing.position.set(0, 1.28, 2.16);
    upperWing.rotation.x = 0.2;
    bodyGroup.add(upperWing);
    disposables.push(upperWingGeo);
  } else if (modelId === 'nova') {
    // Dual vertical tail stabilizers
    const stabGeo = new THREE.BoxGeometry(0.06, 0.42, 0.88);
    for (const side of [-1, 1] as const) {
      const stab = new THREE.Mesh(stabGeo, paintMat);
      stab.position.set(side * 0.62, 0.86, 1.88);
      bodyGroup.add(stab);
    }
    disposables.push(stabGeo);
  }

  const endplateGeo = new THREE.BoxGeometry(0.06, 0.34, 0.54);
  for (const side of [-1, 1] as const) {
    const ep = new THREE.Mesh(endplateGeo, paintMat);
    ep.position.set(side * 1.07, modelId === 'nova' ? 0.9 : 1.07, modelId === 'nova' ? 2.18 : 2.08);
    bodyGroup.add(ep);
  }

  const wingPylonGeo = new THREE.BoxGeometry(0.07, 0.44, 0.24);
  for (const side of [-1, 1] as const) {
    const pylon = new THREE.Mesh(wingPylonGeo, titaniumMat);
    pylon.position.set(side * 0.48, modelId === 'nova' ? 0.76 : 0.86, 1.98);
    pylon.rotation.x = -0.25;
    bodyGroup.add(pylon);
  }
  disposables.push(wingBladeGeo, endplateGeo, wingPylonGeo);

  // 8. Accent Details: Glowing Tail Light Strip, Twin Thrusters, Headlight Blades
  const tailStripGeo = new THREE.BoxGeometry(1.9, 0.075, 0.08);
  const tailStrip = new THREE.Mesh(tailStripGeo, tailLightMat);
  tailStrip.position.set(0, 0.54, 2.34);
  bodyGroup.add(tailStrip);

  const headGeo = new THREE.BoxGeometry(0.42, 0.055, 0.18);
  for (const side of [-1, 1] as const) {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(side * 0.64, 0.35, -2.14);
    hl.rotation.y = side * -0.22;
    bodyGroup.add(hl);
  }

  const thrusterRingGeo = new THREE.CylinderGeometry(0.15, 0.18, 0.16, 16);
  thrusterRingGeo.rotateX(Math.PI / 2);
  const thrusterCoreGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.14, 16);
  thrusterCoreGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const housing = new THREE.Mesh(thrusterRingGeo, titaniumMat);
    housing.position.set(side * 0.36, 0.35, 2.3);
    bodyGroup.add(housing);

    const core = new THREE.Mesh(thrusterCoreGeo, thrusterMat);
    core.position.set(side * 0.36, 0.35, 2.33);
    bodyGroup.add(core);
  }
  disposables.push(tailStripGeo, headGeo, thrusterRingGeo, thrusterCoreGeo);

  // 9. Number Decal on Hood
  let numberTex = createNumberDecalTexture(raceNumber);
  const decalGeo = new THREE.PlaneGeometry(0.66, 0.66);
  decalGeo.rotateX(-Math.PI / 2);
  const decalMat = new THREE.MeshBasicMaterial({
    map: numberTex,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const hoodDecal = new THREE.Mesh(decalGeo, decalMat);
  hoodDecal.position.set(0, 0.54, -1.28);
  hoodDecal.rotation.x = 0.18;
  bodyGroup.add(hoodDecal);
  disposables.push(decalGeo, decalMat);

  // 10. Center bodyGroup on X and Z, calculate wheel placements from body dimensions
  bodyGroup.updateMatrixWorld(true);
  const bodyBox = new THREE.Box3().setFromObject(bodyGroup);
  const bodyCenterX = (bodyBox.min.x + bodyBox.max.x) * 0.5;
  const bodyCenterZ = (bodyBox.min.z + bodyBox.max.z) * 0.5;
  bodyGroup.position.x -= bodyCenterX;
  bodyGroup.position.z -= bodyCenterZ;
  bodyGroup.updateMatrixWorld(true);

  const centeredBox = new THREE.Box3().setFromObject(bodyGroup);
  const bodyWidth = centeredBox.max.x - centeredBox.min.x;
  const bodyLength = centeredBox.max.z - centeredBox.min.z;

  const wheelRadius = 0.36;
  const wheelWidth = 0.28;
  const frontZ = -bodyLength * 0.285;
  const rearZ = bodyLength * 0.285;
  const wheelX = bodyWidth * 0.5 - wheelWidth * 0.56;

  const archCoords: Array<[number, number]> = [
    [-wheelX + 0.02, frontZ],
    [wheelX - 0.02, frontZ],
    [-wheelX + 0.02, rearZ],
    [wheelX - 0.02, rearZ],
  ];
  for (const [ax, az] of archCoords) {
    const archMesh = new THREE.Mesh(archGeo, paintMat);
    archMesh.position.set(ax, wheelRadius, az);
    archMesh.castShadow = true;
    bodyGroup.add(archMesh);
  }

  // 11. 4 Wheel Pivots directly under carRoot -> each contains wheelSpinMesh
  const wheelPivots: THREE.Group[] = [];
  const wheelSpinMeshes: THREE.Group[] = [];

  const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.21, 0.21, wheelWidth + 0.02, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(wheelWidth + 0.03, 0.36, 0.055);
  const rimRingGeo = new THREE.TorusGeometry(0.25, 0.022, 8, 24);
  rimRingGeo.rotateY(Math.PI / 2);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x10141c,
    roughness: 0.85,
    metalness: 0.08,
  });
  const rimGlowMat = new THREE.MeshStandardMaterial({
    color: PALETTE.auroraTeal,
    emissive: PALETTE.auroraTeal,
    emissiveIntensity: 1.05,
    roughness: 0.3,
    metalness: 0.1,
  });
  disposables.push(tireGeo, hubGeo, spokeGeo, rimRingGeo, tireMat, rimGlowMat);

  const wheelCoords: Array<[number, number, number]> = [
    [-wheelX, wheelRadius, frontZ],
    [wheelX, wheelRadius, frontZ],
    [-wheelX, wheelRadius, rearZ],
    [wheelX, wheelRadius, rearZ],
  ];

  for (let i = 0; i < 4; i++) {
    const [wx, wy, wz] = wheelCoords[i];
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);

    const spinMesh = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, titaniumMat);
    const spokeA = new THREE.Mesh(spokeGeo, titaniumMat);
    const spokeB = new THREE.Mesh(spokeGeo, titaniumMat);
    spokeB.rotation.x = Math.PI / 2;

    const outerRing = new THREE.Mesh(rimRingGeo, rimGlowMat);
    outerRing.position.x = wx < 0 ? -(wheelWidth * 0.5 + 0.008) : (wheelWidth * 0.5 + 0.008);

    spinMesh.add(tire, hub, spokeA, spokeB, outerRing);
    pivot.add(spinMesh);
    root.add(pivot);

    wheelPivots.push(pivot);
    wheelSpinMeshes.push(spinMesh);
  }

  // 12. Ground Contact Shadow Plane
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(3.0, 5.5);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  return {
    root,
    bodyGroup,
    wheelPivots,
    wheelSpinMeshes,
    thrusterMat,
    tailLightMat,
    paintMat,
    setPaintColor(hexColor: number) {
      paintMat.color.setHex(hexColor);
    },
    setNumber(numStr: string) {
      numberTex.dispose();
      numberTex = createNumberDecalTexture(numStr);
      decalMat.map = numberTex;
      decalMat.needsUpdate = true;
    },
    updateVisuals(dt: number, speedMps: number, steerAngle: number, isBoosting: boolean) {
      const angularSpeed = speedMps / wheelRadius;
      for (let i = 0; i < 4; i++) {
        wheelSpinMeshes[i].rotation.x -= angularSpeed * dt;
      }
      const targetSteerY = THREE.MathUtils.clamp(-steerAngle * 0.42, -0.45, 0.45);
      wheelPivots[0].rotation.y = THREE.MathUtils.damp(wheelPivots[0].rotation.y, targetSteerY, 14, dt);
      wheelPivots[1].rotation.y = THREE.MathUtils.damp(wheelPivots[1].rotation.y, targetSteerY, 14, dt);

      const targetThruster = isBoosting ? 1.18 : 0.7 + Math.min(0.35, (speedMps / 90) * 0.35);
      thrusterMat.emissiveIntensity = THREE.MathUtils.damp(
        thrusterMat.emissiveIntensity,
        targetThruster,
        10,
        dt
      );
    },
    dispose() {
      numberTex.dispose();
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
