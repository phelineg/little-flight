// Aircraft use metres. The nose points down local -Z, and Y=0 is the tyre contact plane.
// Each gear pivot is a named Blender empty, placed at the top of its strut.
export const fleet = [
  {
    name: 'Concorde',
    file: 'concorde.glb',
    centerHeight: 4.8,
    mainAxle: 5.43,
    gear: [['NoseGear',1], ['LeftGear',-1], ['RightGear',-1]],
    exhausts: [-6.826,-5.055,5.055,6.826].map(x => [x,3,20.05]),
    rotationSpeed: 73,
    cruiseMin: 86,
    cruiseMax: 255,
    cameraScale: 1,
    apronMaterials: ['Porcelain','Midnight','Azure','Vermilion','Smoked glass','Tyres','Titanium','Carbon']
  }
];
