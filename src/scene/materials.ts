import * as THREE from 'three';

export interface CockpitMaterials {
  pearlShell: THREE.MeshPhysicalMaterial;
  pearlInner: THREE.MeshPhysicalMaterial;
  pearlFloor: THREE.MeshStandardMaterial;
  roseGold: THREE.MeshPhysicalMaterial;
  roseGoldSatin: THREE.MeshPhysicalMaterial;
  blushAccent: THREE.MeshStandardMaterial;
  needleSpine: THREE.MeshPhysicalMaterial;
  needleTip: THREE.MeshStandardMaterial;
  sapphireGlass: THREE.MeshPhysicalMaterial;
  backPlate: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createCockpitMaterials(
  brushedTex: THREE.CanvasTexture,
  isSoftwareGl: boolean
): CockpitMaterials {
  const pearlShell = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FDF9FB'),
    metalness: 0.08,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: isSoftwareGl ? 0 : 0.38,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [180, 420],
  });

  const pearlInner = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F5ECF1'),
    metalness: 0.04,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
  });

  const pearlFloor = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F8F2F6'),
    roughness: 0.88,
    metalness: 0.02,
  });

  const roseGold = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E3B0B6'),
    metalness: 0.92,
    roughness: 0.2,
    roughnessMap: brushedTex,
    anisotropy: isSoftwareGl ? 0 : 0.72,
    clearcoat: 0.4,
    clearcoatRoughness: 0.14,
  });

  const roseGoldSatin = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#CFA0A8'),
    metalness: 0.82,
    roughness: 0.44,
    roughnessMap: brushedTex,
  });

  const blushAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F2C5D3'),
    metalness: 0.28,
    roughness: 0.35,
  });

  const needleSpine = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D59BA3'),
    metalness: 0.95,
    roughness: 0.16,
  });

  const needleTip = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#D63A6D'),
    emissive: new THREE.Color('#E84E82'),
    emissiveIntensity: 0.65,
    roughness: 0.24,
    metalness: 0.2,
  });

  const sapphireGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    metalness: 0,
    roughness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? 0.14 : 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.52,
    reflectivity: 0.9,
    depthWrite: false,
  });

  const backPlate = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ECE1E7'),
    metalness: 0.55,
    roughness: 0.46,
    roughnessMap: brushedTex,
  });

  const all = [
    pearlShell,
    pearlInner,
    pearlFloor,
    roseGold,
    roseGoldSatin,
    blushAccent,
    needleSpine,
    needleTip,
    sapphireGlass,
    backPlate,
  ];

  return {
    pearlShell,
    pearlInner,
    pearlFloor,
    roseGold,
    roseGoldSatin,
    blushAccent,
    needleSpine,
    needleTip,
    sapphireGlass,
    backPlate,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
