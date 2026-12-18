// Aircraft use metres. The nose points down local -Z, and Y=0 is the tyre contact plane.
// Each gear pivot is a named Blender empty, placed at the top of its strut.
export const fleet = [
  {
    id:'concorde', name:'Concorde',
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
  },
  {
    id:'mustang', name:'P-51 Mustang', file:'mustang.glb',
    centerHeight:1.67, mainAxle:-1.666, tailAngle:.184,
    gear:[['TailGear',1],['LeftGear',-1],['RightGear',1]],
    propeller:'Propeller', exhausts:[],
    rotationSpeed:42, cruiseMin:52, cruiseMax:148,
    cameraScale:.214, framing:-.09, turnRate:1.18
  },
  {
    id:'b52', name:'B-52 Stratofortress', file:'b52.glb',
    centerHeight:4.15, mainAxle:5.03,
    gear:[['FrontL',1],['FrontR',1],['RearL',-1],['RearR',-1],['TipL',-1],['TipR',-1]],
    exhausts:[], rotationSpeed:68, cruiseMin:80, cruiseMax:222,
    cameraScale:1, turnRate:.8
  },
  {
    id:'blackbird', name:'SR-71 Blackbird', file:'blackbird.glb',
    centerHeight:2.41, mainAxle:5.37,
    gear:[['NoseGear',1],['LeftGear',-1],['RightGear',-1]],
    exhausts:[[-4.615,2.58,13.62],[4.615,2.58,13.62]],
    rotationSpeed:76, cruiseMin:98, cruiseMax:325,
    cameraScale:.506
  }
];
