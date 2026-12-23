/*
 * The bodies of hare, lynx and their young, the skeleton, and how legs, heads and ears move.
 *
 * Every body exists three times: with many small triangles for animals near the camera, with fewer
 * and larger ones behind them, and with very few far away, where nobody sees the difference.
 * The animals stand at height 0 and look in the direction +z. 1 is the length of a hare.
 */
'use strict';

// The three levels of detail. cell: how large the cells of the soft parts are, see addSoftShape()
// in shapes.js; the larger, the fewer triangles. round: how many corners a small ball has.
const NEAR = { cell: 1.25, round: 10, isNear: true };
const FAR = { cell: 2.65, round: 5, isNear: false };
const TINY = null;            // such a body is only made of a few balls

// The parts of a body that move. The graphics card knows them by these numbers.
const HEAD = 1;
const EARS = 2;
const EYES = 3;
const FRONT_LEFT = 4;
const FRONT_RIGHT = 5;
const HIND_LEFT = 6;
const HIND_RIGHT = 7;

const HARE_FUR = '#b99064';
const LIGHT_HARE_FUR = '#dab98f';
const CREAM = '#f7ead2';
const WHITE = '#fffaf0';
const LYNX_FUR = '#765f4c';
const DARK_LYNX_FUR = '#614a38';
const LIGHT_LYNX_FUR = '#f3e6d0';
const LYNX_SPOT = '#4d3928';
const YOUNG_LYNX_SPOT = '#543e2e';
const LYNX_EAR = '#f1e2c6';           // the light fur inside the ears
const PINK = '#e79a92';
const EAR_PINK = '#efaaa0';
const EAR_TIP = '#8a6747';
const DARK_BROWN = '#2b1c14';
const BLACK = '#1d1815';
const BONE = '#f3ecd9';


// ----- Parts that all animals have -----

const HEAD_SOFTNESS = 0.1;    // so far the parts of trunk and head melt into each other

/** A small nose on the surface of the head, only for animals near the camera. Farther away, the net
    of triangles is so coarse that the nose would float in front of it. There one sees the nose in
    the picture of the face. */
function addNose(body, { round, isNear }, head, y, size) {
  if (!isNear) {
    return;
  }
  const z = frontOf(head, HEAD_SOFTNESS, 0, y);
  body.addShape(new THREE.SphereGeometry(1, round, Math.ceil(round * 0.7)), PINK, [0, y, z],
    [size, size * 0.8, size * 0.55]);
}

/** Both eyes of a lynx: flat balls on the surface of the head, onto which the picture of an eye is
    projected. outwards: the angle by which they look to the sides. */
function addEyes(body, detail, head, [x, y], size, outwards) {
  const shape = new THREE.SphereGeometry(1, detail.isNear ? 20 : 8, detail.isNear ? 14 : 6);
  const { position } = shape.attributes;
  const z = frontOf(head, HEAD_SOFTNESS, x, y) - 0.1 * size;
  body.useJoint(EYES, [y, z]);
  for (const side of [1, -1]) {
    const first = body.addShape(shape, DARK_BROWN, [side * x, y, z],
      [size, size * 1.08, size * 0.5], [0, side * outwards, 0]);
    for (let i = 0; i < position.count; i += 1) {
      let right = position.getX(i);
      let up = position.getY(i);
      if (position.getZ(i) < 0) {                 // the back has the color of the edge
        const length = Math.hypot(right, up) || 1;
        right /= length;
        up /= length;
      }
      body.setPicturePlace(first + i, (0.97 * right + 3) / 4, (0.97 * up + 1) / 2);
    }
  }
}

/** Both eyes of a hare: like lenses on the fur. The edge touches the head everywhere and only the
    middle bulges, so that they do not stick out when one sees the hare from behind. */
function addLensEyes(body, detail, head, [x, y], size) {
  const BULGE = 0.25;                   // height in the middle, for an eye with the radius 1
  const OUTWARDS = 0.4;                 // 0: it looks to the front, 1: straight away from the head
  const lens = new THREE.RingGeometry(0, 1, detail.isNear ? 24 : 10, detail.isNear ? 6 : 2);
  const { position } = lens.attributes;
  const color = new THREE.Color(DARK_BROWN);
  const lift = detail.isNear ? 0.0015 : 0.007;    // otherwise some hairs would cover the edge
  const z = frontOf(head, HEAD_SOFTNESS, x, y);
  body.useJoint(EYES, [y, z]);
  for (const side of [1, -1]) {
    // The eye looks ahead. The directions right and up lie across that
    const middle = new THREE.Vector3(side * x, y, z);
    const ahead = new THREE.Vector3(0, 0, 1)
      .lerp(awayFromSurface(head, HEAD_SOFTNESS, middle), OUTWARDS).normalize();
    const right = new THREE.Vector3(ahead.z, 0, -ahead.x).normalize();
    const up = ahead.clone().cross(right);

    const first = body.places.length / 3;
    for (let i = 0; i < position.count; i += 1) {
      const sideways = position.getX(i);          // from -1 to 1, like upwards
      const upwards = position.getY(i);
      const inFront = middle.clone().addScaledVector(ahead, 0.12)
        .addScaledVector(right, 0.95 * size * sideways)
        .addScaledVector(up, 1.08 * size * upwards);
      const onFur = placeOnSurface(head, HEAD_SOFTNESS, inFront, ahead)
        .addScaledVector(ahead, lift);
      const height = BULGE * (1 - sideways ** 2 - upwards ** 2);
      const place = onFur.clone().addScaledVector(ahead, height * size);
      // The bulge tilts the surface to the outside, most of all at the edge
      const normal = awayFromSurface(head, HEAD_SOFTNESS, onFur)
        .addScaledVector(right, 2 * BULGE * sideways)
        .addScaledVector(up, 2 * BULGE * upwards).normalize();
      body.addPoint(place.x, place.y, place.z, normal.x, normal.y, normal.z, color,
        [(0.97 * sideways + 3) / 4, (0.97 * upwards + 1) / 2]);
    }
    for (let corner = 0; corner < lens.index.count; corner += 1) {
      body.triangles.push(first + lens.index.getX(corner));
    }
  }
}

/** Three thin hairs on each side of the nose, only for animals near the camera. */
function addWhiskers(body, detail, head, [x, y], length, colorName) {
  if (!detail.isNear) {
    return;
  }
  const z = frontOf(head, HEAD_SOFTNESS, x, y) - 0.01;
  const color = new THREE.Color(colorName);
  const halfThickness = 0.014 * length;           // at the root, the tip is a point
  for (const side of [1, -1]) {
    for (const hair of [-1, 0, 1]) {
      const rootY = y + 0.08 * hair * length;
      const addPoint = (pointX, pointY, pointZ) => {
        return body.addPoint(side * pointX, pointY, pointZ, 0, 1, 0.3, color);
      };
      const top = addPoint(x, rootY + halfThickness, z);
      const bottom = addPoint(x, rootY - halfThickness, z);
      const tip = addPoint(x + length, rootY + (0.3 * hair - 0.06) * length, z - 0.3 * length);
      body.triangles.push(top, bottom, tip, top, tip, bottom);          // visible from both sides
    }
  }
}

/** A leg on the left and the same one on the right, each with its own joint. */
function addLegs(body, cell, joint, [left, right], parts) {
  body.useJoint(left, joint);
  body.addSoftShape(parts, cell, 0.06);
  body.useJoint(right, joint);
  body.addSoftShape(parts.map(mirrored), cell, 0.06);
}

/** Both ears. They are thin and need small cells. */
function addEars(body, cell, parts) {
  body.addSoftShape(parts, cell, 0.04);
  body.addSoftShape(parts.map(mirrored), cell, 0.04);
}


// ----- Simple bodies for animals far away -----

/** Each ball is [part, joint, color, place, radii]. Large balls get a few more corners than small
    ones, which are only octahedrons. */
function buildTinyBody(balls) {
  const body = new Body();
  const large = new THREE.SphereGeometry(1, 5, 4);
  const small = new THREE.OctahedronGeometry(1);
  for (const [part, joint, color, place, radii] of balls) {
    body.useJoint(part, joint);
    body.addShape(Math.min(...radii) > 0.14 ? large : small, color, place, radii);
  }
  return body;
}

/** The same ball on both sides, for the parts left and right. */
function tinyPair([left, right], joint, color, [x, y, z], radii) {
  return [[left, joint, color, [x, y, z], radii], [right, joint, color, [-x, y, z], radii]];
}
const BOTH_EARS = [EARS, EARS];
const BOTH_EYES = [EYES, EYES];
const FRONT_LEGS = [FRONT_LEFT, FRONT_RIGHT];
const HIND_LEGS = [HIND_LEFT, HIND_RIGHT];


// ----- Hare -----

// The places around which the parts turn: height and depth. face: the height at which the picture
// of the face has its middle, and the distance from there to its edge, see faces.js.
const HARE_JOINTS = {
  neck: [0.45, 0.05],
  front: [0.36, 0.13],
  hind: [0.3, -0.2],
  knees: [0, 0, 0, 0],
  face: { height: 0.66, size: 0.27 },
};

/** The body of an adult hare: round like a soft toy, with a large head, full cheeks and short wide
    ears. detail: NEAR, FAR or TINY. The other animals are built the same way: soft parts for
    trunk and head, then nose, whiskers, eyes, ears and legs. The legs are thin: far away they get
    smaller cells than the body, otherwise the paws would be lost. */
function buildHare(detail) {
  const { neck, front, hind } = HARE_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, HARE_FUR, [0, 0.33, -0.12], [0.26, 0.28, 0.38]],
      [HEAD, neck, HARE_FUR, [0, 0.65, 0.25], [0.21, 0.19, 0.22]],
      [0, neck, WHITE, [0, 0.37, -0.5], [0.1, 0.1, 0.09]],
      ...tinyPair(BOTH_EARS, [0.79, 0.19], HARE_FUR, [0.1, 0.907, 0.15], [0.072, 0.173, 0.04]),
      ...tinyPair(FRONT_LEGS, front, CREAM, [0.09, 0.15, 0.2], [0.06, 0.18, 0.08]),
      ...tinyPair(HIND_LEGS, hind, WHITE, [0.17, 0.08, -0.12], [0.08, 0.1, 0.22]),
    ]).finish(1, HARE_JOINTS.face);
  }
  const body = new Body();
  const cell = 0.042 * detail.cell;
  const thinCell = detail.isNear ? cell : 0.07;

  // Trunk and head are one piece, so that the neck bends softly
  body.useJoint(HEAD, neck, (x, y, z) => {
    return smoothStep(0, 0.17, y - neck[0] + 0.4 * (z - neck[1]));
  });
  const trunkAndHead = [
    ball(HARE_FUR, [0, 0.33, -0.2], [0.248, 0.27, 0.29]),
    ball(HARE_FUR, [0, 0.37, 0.05], [0.184, 0.227, 0.21]),
    ball(CREAM, [0, 0.36, 0.17], [0.11, 0.14, 0.1]),
    ball(CREAM, [0, 0.17, -0.12], [0.173, 0.11, 0.26]),
    ball(HARE_FUR, [0, 0.685, 0.225], [0.22, 0.2, 0.205]),
    ...pair(ball(LIGHT_HARE_FUR, [0.115, 0.6, 0.3], [0.12, 0.1, 0.11])),
    ball(CREAM, [0, 0.595, 0.385], [0.08, 0.06, 0.065]),
    ball(WHITE, [0, 0.37, -0.5], [0.09, 0.09, 0.08]),
  ];
  body.addSoftShape(trunkAndHead, cell, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addNose(body, detail, trunkAndHead, 0.628, 0.03);
  addWhiskers(body, detail, trunkAndHead, [0.055, 0.59], 0.2, '#d6c2a6');
  addLensEyes(body, detail, trunkAndHead, [0.14, 0.705], 0.068);

  // The ears are thin. Far away they are thicker, otherwise the large cells there would lose them
  const earDepth = detail.isNear ? 1 : 1.5;
  body.useJoint(EARS, [0.79, 0.19]);
  addEars(body, detail.isNear ? 0.025 : 0.05, [
    ball(HARE_FUR, [0.113, 0.913, 0.167], [0.082, 0.155, 0.034 * earDepth], -0.28, -0.13),
    ball(EAR_TIP, [0.131, 1.042, 0.126], [0.053, 0.055, 0.026 * earDepth], -0.28, -0.13),
    ball(EAR_PINK, [0.113, 0.902, 0.182], [0.053, 0.119, 0.026 * earDepth], -0.28, -0.13),
  ]);
  addLegs(body, thinCell, front, FRONT_LEGS, [
    limb(HARE_FUR, [0.085, 0.36, 0.12], 0.07, [0.085, 0.1, 0.2], 0.045),
    ball(WHITE, [0.085, 0.045, 0.235], [0.052, 0.045, 0.08]),
  ]);
  addLegs(body, thinCell, hind, HIND_LEGS, [
    ball(HARE_FUR, [0.155, 0.25, -0.17], [0.1, 0.17, 0.2], 0.3),
    ball(HARE_FUR, [0.17, 0.1, -0.25], [0.06, 0.08, 0.07]),
    ball(WHITE, [0.17, 0.045, -0.105], [0.062, 0.045, 0.19]),
  ]);
  return body.finish(1, HARE_JOINTS.face);
}

// Young animals have the proportions of children: large round head, large eyes, short legs
const YOUNG_HARE_SIZE = 0.62;
const YOUNG_HARE_JOINTS = {
  neck: [0.4, -0.02],
  front: [0.25, 0.04],
  hind: [0.24, -0.2],
  knees: [0, 0, 0, 0],
  face: { height: 0.6, size: 0.32 },
};

/** Built at the size of an adult, finish() makes it smaller. */
function buildYoungHare(detail) {
  const { neck, front, hind } = YOUNG_HARE_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, LIGHT_HARE_FUR, [0, 0.29, -0.14], [0.265, 0.265, 0.3]],
      [HEAD, neck, LIGHT_HARE_FUR, [0, 0.59, 0.13], [0.3, 0.27, 0.28]],
      [0, neck, WHITE, [0, 0.3, -0.45], [0.11, 0.11, 0.1]],
      ...tinyPair(BOTH_EARS, [0.79, 0.07], LIGHT_HARE_FUR, [0.16, 0.882, 0.05],
        [0.092, 0.16, 0.05]),
      ...tinyPair(FRONT_LEGS, front, CREAM, [0.12, 0.1, 0.1], [0.08, 0.12, 0.1]),
      ...tinyPair(HIND_LEGS, hind, WHITE, [0.18, 0.08, -0.1], [0.09, 0.1, 0.18]),
    ]).finish(YOUNG_HARE_SIZE, YOUNG_HARE_JOINTS.face);
  }
  const body = new Body();
  const cell = 0.055 * detail.cell;
  const thinCell = detail.isNear ? cell : 0.1;
  body.useJoint(HEAD, neck, (x, y, z) => {
    return smoothStep(0, 0.2, y - neck[0] + 0.4 * (z - neck[1]));
  });
  const trunkAndHead = [
    ball(LIGHT_HARE_FUR, [0, 0.28, -0.18], [0.254, 0.254, 0.27]),
    ball(CREAM, [0, 0.27, 0.02], [0.15, 0.17, 0.14]),
    ball(LIGHT_HARE_FUR, [0, 0.6, 0.12], [0.29, 0.26, 0.26]),
    ...pair(ball(CREAM, [0.12, 0.5, 0.24], [0.135, 0.105, 0.115])),
    ball(CREAM, [0, 0.5, 0.335], [0.075, 0.06, 0.055]),
    ball(WHITE, [0, 0.3, -0.45], [0.1, 0.1, 0.09]),
  ];
  body.addSoftShape(trunkAndHead, cell, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addNose(body, detail, trunkAndHead, 0.522, 0.033);
  addWhiskers(body, detail, trunkAndHead, [0.06, 0.48], 0.2, '#e0d0b8');
  addLensEyes(body, detail, trunkAndHead, [0.16, 0.61], 0.086);

  const earDepth = detail.isNear ? 1 : 1.6;       // thicker far away, like those of the adults
  body.useJoint(EARS, [0.79, 0.07]);
  addEars(body, 0.028 * detail.cell, [
    ball(LIGHT_HARE_FUR, [0.164, 0.876, 0.062], [0.092, 0.148, 0.04 * earDepth], -0.22, -0.25),
    ball(EAR_PINK, [0.162, 0.868, 0.087], [0.06, 0.108, 0.03 * earDepth], -0.22, -0.25),
  ]);
  addLegs(body, thinCell, front, FRONT_LEGS, [
    limb(LIGHT_HARE_FUR, [0.11, 0.24, 0.03], 0.07, [0.11, 0.08, 0.09], 0.055),
    ball(WHITE, [0.11, 0.05, 0.12], [0.065, 0.05, 0.085]),
  ]);
  addLegs(body, thinCell, hind, HIND_LEGS, [
    ball(LIGHT_HARE_FUR, [0.17, 0.19, -0.18], [0.1, 0.14, 0.16], 0.3),
    ball(WHITE, [0.18, 0.05, -0.08], [0.072, 0.05, 0.17]),
  ]);
  return body.finish(YOUNG_HARE_SIZE, YOUNG_HARE_JOINTS.face);
}


// ----- Lynx -----

/** The black tips of the ears. Far away, large cells make the ears a bit shorter. There the tufts
    begin deeper inside, otherwise they would float above the ears. */
function addTufts(body, detail, [x, y, z], length, thickness) {
  const deeper = detail.isNear ? 0 : 0.08;
  for (const side of [1, -1]) {
    body.addShape(new THREE.ConeGeometry(1, 1, detail.isNear ? 6 : 3), BLACK,
      [side * x, y - deeper / 2, z], [thickness, length + deeper, thickness],
      [-0.15, 0, side * -0.2]);
  }
}

/** Dark spots in the fur: flat balls that lie in the surface on both sides of the body. Each
    place is given as height and depth, the surface is searched from the side. */
function buildSpots(trunk, color, places) {
  const spots = [];
  for (const [y, z] of places) {
    let x = 0.6;                                  // beside the body, then step by step onto it
    for (let round = 0; round < 40; round += 1) {
      x -= 0.7 * meltedDistance(trunk, HEAD_SOFTNESS, x, y, z);
    }
    spots.push(...pair(ball(color, [x - 0.02, y, z], [0.03, 0.045, 0.055])));
  }
  return spots;
}

/** Dark spots on the outside of a leg, at these places. */
function buildLegSpots(color, places) {
  return places.map((place) => ball(color, place, [0.03, 0.04, 0.04]));
}

// knees: height and depth, first of the front legs, then of the hind legs
const LYNX_JOINTS = {
  neck: [1.1, 0.46],
  front: [0.95, 0.34],
  hind: [1, -0.42],
  knees: [0.5, 0.36, 0.56, -0.36],
  face: { height: 1.45, size: 0.46 },
};

/** The body of a grown-up lynx: fur with dark spots, a large round head with full cheeks and a
    short beard, thick legs with large paws. Legs and tail are thin: far away they get smaller
    cells than the body. Otherwise the legs would fall apart into pieces, and the tail would be
    lost. */
function buildLynx(detail) {
  const { neck, front, hind } = LYNX_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, LYNX_FUR, [0, 0.98, -0.06], [0.27, 0.3, 0.68]],
      [0, neck, BLACK, [0, 1.12, -0.76], [0.1, 0.1, 0.2]],
      ...tinyPair(FRONT_LEGS, front, LYNX_FUR, [0.14, 0.48, 0.36], [0.12, 0.52, 0.156]),
      ...tinyPair(FRONT_LEGS, front, LIGHT_LYNX_FUR, [0.14, 0.09, 0.42], [0.13, 0.1, 0.204]),
      ...tinyPair(HIND_LEGS, hind, LYNX_FUR, [0.155, 0.52, -0.44], [0.13, 0.55, 0.192]),
      ...tinyPair(HIND_LEGS, hind, LIGHT_LYNX_FUR, [0.155, 0.09, -0.42], [0.13, 0.1, 0.216]),
      [HEAD, neck, LYNX_FUR, [0, 1.46, 0.72], [0.4, 0.355, 0.325]],
      [HEAD, neck, LIGHT_LYNX_FUR, [0, 1.28, 0.83], [0.38, 0.17, 0.2]],
      ...tinyPair([HEAD, HEAD], neck, LYNX_FUR, [0.27, 1.79, 0.69], [0.12, 0.2, 0.06]),
      ...tinyPair(BOTH_EYES, [1.49, 0.99], DARK_BROWN, [0.182, 1.49, 1.01], [0.065, 0.07, 0.05]),
      ...tinyPair([HEAD, HEAD], neck, BLACK, [0.32, 1.98, 0.655], [0.035, 0.11, 0.035]),
    ]).finish(1, LYNX_JOINTS.face);
  }
  const body = new Body();
  const cell = (detail.isNear ? 0.056 : 0.075) * detail.cell;
  const thinCell = detail.isNear ? cell : 0.12;
  body.useJoint(HEAD, neck, (x, y, z) => smoothStep(-0.05, 0.3, z - neck[1] + 0.3 * (y - neck[0])));
  const trunkAndHead = [
    // Trunk: deep chest, high rump, light belly, dark back
    ball(LYNX_FUR, [0, 0.96, 0.3], [0.25, 0.31, 0.34]),
    ball(LYNX_FUR, [0, 0.98, -0.1], [0.23, 0.27, 0.4]),
    ball(LYNX_FUR, [0, 1.04, -0.44], [0.25, 0.29, 0.3]),
    ball(LIGHT_LYNX_FUR, [0, 0.8, 0.05], [0.17, 0.16, 0.48]),
    ball(LIGHT_LYNX_FUR, [0, 0.93, 0.53], [0.19, 0.25, 0.17]),
    ball(DARK_LYNX_FUR, [0, 1.18, -0.14], [0.1, 0.1, 0.5]),
    ball(LYNX_FUR, [0, 1.2, 0.56], [0.21, 0.21, 0.2]),
    // Head: large and round, with full cheeks, a short beard with two points and a short muzzle
    ball(LYNX_FUR, [0, 1.46, 0.72], [0.4, 0.355, 0.325]),
    ...pair(ball(LIGHT_LYNX_FUR, [0.25, 1.34, 0.82], [0.17, 0.145, 0.14])),
    ...pair(limb(LIGHT_LYNX_FUR, [0.31, 1.33, 0.76], 0.09, [0.45, 1.23, 0.72], 0.04)),
    ...pair(limb(LIGHT_LYNX_FUR, [0.28, 1.27, 0.77], 0.09, [0.38, 1.13, 0.72], 0.04)),
    ...pair(ball(LIGHT_LYNX_FUR, [0.07, 1.32, 1.02], [0.1, 0.075, 0.075])),
    ball(LIGHT_LYNX_FUR, [0, 1.24, 0.95], [0.09, 0.055, 0.075]),
  ];
  const spots = buildSpots(trunkAndHead, LYNX_SPOT, [[1.16, 0.3], [1.02, 0.12], [1.18, 0.02],
    [0.92, -0.08], [1.1, -0.2], [1.22, -0.36], [0.96, -0.24], [1.24, 0.5]]);
  body.addSoftShape([...trunkAndHead, ...spots], cell, HEAD_SOFTNESS);
  body.addSoftShape([                             // short tail with a black tip
    ball(LYNX_FUR, [0, 1.12, -0.74], [0.095, 0.095, 0.15]),
    ball(BLACK, [0, 1.12, -0.88], [0.095, 0.095, 0.075]),
  ], thinCell, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addEars(body, detail.isNear ? 0.04 : 0.065, [
    limb(LYNX_FUR, [0.24, 1.67, 0.71], 0.15, [0.31, 1.91, 0.67], 0.045, 0.5),
    limb(LYNX_EAR, [0.245, 1.71, 0.765], 0.085, [0.295, 1.85, 0.72], 0.03, 0.5),
    limb(BLACK, [0.295, 1.82, 0.675], 0.06, [0.315, 1.93, 0.66], 0.024, 0.55),
  ]);
  addTufts(body, detail, [0.328, 2, 0.648], 0.15, 0.027);
  addNose(body, detail, trunkAndHead, 1.36, 0.045);
  addWhiskers(body, detail, trunkAndHead, [0.11, 1.3], 0.32, WHITE);
  addEyes(body, detail, trunkAndHead, [0.182, 1.49], 0.078, 0.3);
  addLegs(body, thinCell, front, FRONT_LEGS, [
    limb(LYNX_FUR, [0.13, 0.93, 0.32], 0.156, [0.14, 0.5, 0.36], 0.108),
    limb(LYNX_FUR, [0.14, 0.5, 0.36], 0.108, [0.14, 0.12, 0.36], 0.096),
    ball(LIGHT_LYNX_FUR, [0.14, 0.09, 0.42], [0.15, 0.09, 0.198]),
    ...buildLegSpots(LYNX_SPOT,
      [[0.27, 0.8, 0.31], [0.255, 0.62, 0.37], [0.24, 0.42, 0.34], [0.23, 0.27, 0.38]]),
  ]);
  addLegs(body, thinCell, hind, HIND_LEGS, [
    limb(LYNX_FUR, [0.14, 0.95, -0.42], 0.18, [0.155, 0.58, -0.35], 0.138),
    limb(LYNX_FUR, [0.155, 0.58, -0.35], 0.132, [0.155, 0.36, -0.56], 0.09),
    limb(LYNX_FUR, [0.155, 0.36, -0.56], 0.09, [0.155, 0.1, -0.5], 0.09),
    ball(LIGHT_LYNX_FUR, [0.155, 0.09, -0.42], [0.15, 0.09, 0.208]),
    ...buildLegSpots(LYNX_SPOT, [[0.31, 0.98, -0.36], [0.31, 0.8, -0.46], [0.285, 0.66, -0.34],
      [0.25, 0.46, -0.5], [0.24, 0.26, -0.52]]),
  ]);
  return body.finish(1, LYNX_JOINTS.face);
}

const YOUNG_LYNX_SIZE = 0.72;
const YOUNG_LYNX_JOINTS = {
  neck: [0.72, 0.08],
  front: [0.48, 0.08],
  hind: [0.5, -0.3],
  knees: [0.25, 0.1, 0.27, -0.28],
  face: { height: 0.96, size: 0.47 },
};

/** Like a soft toy: a large round head with full cheeks on a small body with short thick legs. */
function buildYoungLynx(detail) {
  const { neck, front, hind } = YOUNG_LYNX_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, LYNX_FUR, [0, 0.52, -0.14], [0.27, 0.27, 0.45]],
      [0, neck, BLACK, [0, 0.6, -0.62], [0.1, 0.1, 0.1]],
      ...tinyPair(FRONT_LEGS, front, LYNX_FUR, [0.15, 0.24, 0.1], [0.13, 0.28, 0.161]),
      ...tinyPair(HIND_LEGS, hind, LYNX_FUR, [0.16, 0.24, -0.32], [0.14, 0.28, 0.184]),
      [HEAD, neck, LYNX_FUR, [0, 0.97, 0.3], [0.41, 0.36, 0.34]],
      [HEAD, neck, LIGHT_LYNX_FUR, [0, 0.83, 0.43], [0.35, 0.16, 0.22]],
      ...tinyPair([HEAD, HEAD], neck, LYNX_FUR, [0.29, 1.33, 0.25], [0.12, 0.19, 0.06]),
      ...tinyPair(BOTH_EYES, [1, 0.6], DARK_BROWN, [0.19, 1, 0.62], [0.085, 0.09, 0.06]),
    ]).finish(YOUNG_LYNX_SIZE, YOUNG_LYNX_JOINTS.face);
  }
  const body = new Body();
  const cell = 0.06 * detail.cell;
  body.useJoint(HEAD, neck, (x, y, z) => {
    return smoothStep(0, 0.3, z - neck[1] + 0.5 * (y - neck[0]));
  });
  const trunkAndHead = [
    ball(LYNX_FUR, [0, 0.53, -0.28], [0.27, 0.27, 0.32]),
    ball(LYNX_FUR, [0, 0.52, 0.04], [0.23, 0.25, 0.28]),
    ball(LIGHT_LYNX_FUR, [0, 0.42, -0.1], [0.18, 0.18, 0.34]),
    ball(LIGHT_LYNX_FUR, [0, 0.52, 0.22], [0.17, 0.2, 0.14]),
    ball(LYNX_FUR, [0, 0.97, 0.3], [0.41, 0.36, 0.34]),
    ...pair(ball(LIGHT_LYNX_FUR, [0.26, 0.85, 0.4], [0.19, 0.15, 0.14])),
    ...pair(ball(LIGHT_LYNX_FUR, [0.055, 0.84, 0.62], [0.08, 0.06, 0.06])),
  ];
  const spots = buildSpots(trunkAndHead, YOUNG_LYNX_SPOT,
    [[0.66, -0.06], [0.56, -0.22], [0.7, -0.3], [0.6, -0.42], [0.5, -0.06]]);
  body.addSoftShape([...trunkAndHead, ...spots], cell, HEAD_SOFTNESS);
  body.addSoftShape([                             // the stub of a tail, lost far away otherwise
    ball(LYNX_FUR, [0, 0.6, -0.54], [0.1, 0.1, 0.1]),
    ball(BLACK, [0, 0.6, -0.63], [0.085, 0.085, 0.08]),
  ], detail.isNear ? cell : 0.1, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addEars(body, detail.isNear ? 0.045 : 0.065, [
    limb(LYNX_FUR, [0.25, 1.2, 0.28], 0.15, [0.32, 1.42, 0.24], 0.055, 0.5),
    limb(LYNX_EAR, [0.255, 1.24, 0.34], 0.085, [0.305, 1.36, 0.285], 0.035, 0.5),
  ]);
  addTufts(body, detail, [0.336, 1.485, 0.23], 0.1, 0.026);
  addNose(body, detail, trunkAndHead, 0.885, 0.038);
  addWhiskers(body, detail, trunkAndHead, [0.1, 0.82], 0.3, WHITE);
  addEyes(body, detail, trunkAndHead, [0.19, 1], 0.095, 0.32);
  addLegs(body, cell * 0.8, front, FRONT_LEGS, [
    limb(LYNX_FUR, [0.15, 0.46, 0.06], 0.15, [0.15, 0.13, 0.1], 0.109),
    ball(LIGHT_LYNX_FUR, [0.15, 0.085, 0.15], [0.144, 0.085, 0.161]),
    ...buildLegSpots(YOUNG_LYNX_SPOT, [[0.285, 0.36, 0.065], [0.265, 0.22, 0.095]]),
  ]);
  addLegs(body, cell * 0.8, hind, HIND_LEGS, [
    limb(LYNX_FUR, [0.16, 0.46, -0.3], 0.17, [0.165, 0.13, -0.34], 0.115),
    ball(LIGHT_LYNX_FUR, [0.165, 0.085, -0.27], [0.144, 0.085, 0.173]),
    ...buildLegSpots(YOUNG_LYNX_SPOT, [[0.32, 0.42, -0.3], [0.295, 0.26, -0.34]]),
  ]);
  return body.finish(YOUNG_LYNX_SIZE, YOUNG_LYNX_JOINTS.face);
}


// ----- Skeleton of an eaten hare -----

/** A bone between two places. */
function addBone(body, from, to, thickness) {
  const start = new THREE.Vector3(...from);
  const way = new THREE.Vector3(...to).sub(start);
  const turn = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), way.clone().normalize(),
    ),
  );
  const middle = start.clone().addScaledVector(way, 0.5);
  body.addShape(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), BONE, middle.toArray(),
    [thickness, way.length(), thickness], [turn.x, turn.y, turn.z]);
}

const NO_JOINTS = { neck: [0, 0], knees: [0, 0, 0, 0], face: { height: 0, size: 1 } };

/** It lies on its belly: skull with large eye holes, backbone, ribs and legs. */
function buildSkeleton(detail) {
  if (detail === TINY) {
    const rib = (z, width) => [0, [0, 0], BONE, [0, 0.12, z], [width, 0.1, 0.035]];
    return buildTinyBody([
      [0, [0, 0], BONE, [0, 0.15, 0.44], [0.13, 0.13, 0.19]],
      ...tinyPair([0, 0], [0, 0], BLACK, [0.06, 0.21, 0.49], [0.045, 0.05, 0.05]),
      [0, [0, 0], BONE, [0, 0.16, -0.1], [0.04, 0.04, 0.38]],
      rib(0.14, 0.14), rib(0.03, 0.16), rib(-0.08, 0.14), rib(-0.24, 0.24),
    ]).finish(1, NO_JOINTS.face);
  }
  const body = new Body();
  const knob = new THREE.IcosahedronGeometry(1, 0);
  const skull = detail.isNear ? new THREE.SphereGeometry(1, 14, 10) : knob;
  body.addShape(skull, BONE, [0.02, 0.15, 0.4], [0.13, 0.115, 0.15], [0.35, 0, 0]);
  body.addShape(skull, BONE, [0.02, 0.09, 0.54], [0.075, 0.06, 0.1], [0.2, 0, 0]);
  for (const side of [1, -1]) {
    body.addShape(skull, BLACK, [0.02 + side * 0.062, 0.195, 0.475], [0.042, 0.045, 0.045]);
    body.addShape(knob, BLACK, [0.02 + side * 0.02, 0.115, 0.625], [0.012, 0.016, 0.014]);
    body.addShape(new THREE.BoxGeometry(1, 1, 1), WHITE, [0.02 + side * 0.017, 0.045, 0.62],
      [0.026, 0.055, 0.016]);
  }

  // Backbone from the neck to the tail, with ribs that reach down to the ground
  const VERTEBRAE = 8;
  for (let i = 0; i < VERTEBRAE; i += 1) {
    const part = i / (VERTEBRAE - 1);
    const z = between(0.24, -0.46, part);
    const x = 0.05 * Math.sin(part * 5);
    const y = 0.07 + 0.13 * Math.sin(Math.PI * Math.min(1, part * 1.1 + 0.1));
    const size = between(0.042, 0.026, part);
    body.addShape(knob, BONE, [x, y, z], [size, size, size * 1.35]);
    if (i >= 1 && i <= 4) {
      const radius = 0.15 - 0.018 * Math.abs(i - 2);
      body.addShape(new THREE.TorusGeometry(1, 0.1, 3, detail.isNear ? 10 : 5, Math.PI), BONE,
        [x, 0.02, z], [radius, y, radius * 1.2]);
    }
  }
  for (const side of [1, -1]) {
    addBone(body, [side * 0.1, 0.06, 0.2], [side * 0.27, 0.04, 0.3], 0.02);
    addBone(body, [side * 0.27, 0.04, 0.3], [side * 0.25, 0.03, 0.48], 0.016);
    addBone(body, [side * 0.06, 0.1, -0.26], [side * 0.27, 0.07, -0.14], 0.025);
    addBone(body, [side * 0.27, 0.07, -0.14], [side * 0.31, 0.03, -0.42], 0.02);
    body.addShape(knob, BONE, [side * 0.27, 0.05, 0.3], [0.03, 0.03, 0.03]);
    body.addShape(knob, BONE, [side * 0.27, 0.07, -0.14], [0.034, 0.034, 0.034]);
    body.addShape(knob, BONE, [side * 0.32, 0.03, -0.46], [0.035, 0.025, 0.06]);
  }
  return body.finish(1, NO_JOINTS.face);
}


// ----- Movement of the parts. This is a program for the graphics card, in the language GLSL -----

// Every point of a body has:
//   joint   number of its part, height and depth of the joint, and how much it follows (0 to 1)
//   paint   its place in the picture of the face, and how strong the paint is there (0 to 1)
// Every animal has:
//   motion  four numbers for its movement, different for hares and lynxes
//   mood    closed eyes (0 to 1), fur: grey (1) or black with soot (2), light or dark (-1 to 1)
const JOINTS = `
  attribute vec4 joint;
  attribute vec4 motion;
  attribute vec3 mood;
  uniform vec2 neck;
  uniform vec4 knees;
  attribute vec3 paint;
  varying vec3 placeInFur;
  varying vec3 placeInFace;
  varying float grey;

  bool isPart(float number) {
    return abs(joint.x - number) < 0.5;
  }

  // Turns a point around a joint. Positive angles move what is below the joint backwards.
  void turnPart(inout vec3 place, inout vec3 normal, vec2 around, float angle) {
    float s = sin(angle);
    float c = cos(angle);
    vec2 arm = place.yz - around;
    place.yz = around + vec2(c * arm.x - s * arm.y, s * arm.x + c * arm.y);
    normal.yz = vec2(c * normal.y - s * normal.z, s * normal.y + c * normal.z);
  }

  void closeEyes(inout vec3 place) {
    if (isPart(${EYES}.0)) {
      place.y = joint.y + (place.y - joint.y) * (1.0 - 0.9 * mood.x);
    }
  }

  bool belongsToHead() {
    return joint.x > 0.5 && joint.x < ${EYES}.5;
  }
`;

// motion of a hare: the angles of hind legs, front legs, head and ears
const HARE_MOVES = `
  void moveParts(inout vec3 place, inout vec3 normal) {
    closeEyes(place);
    if (isPart(${EARS}.0)) {
      turnPart(place, normal, joint.yz, motion.w);
    }
    if (belongsToHead()) {
      turnPart(place, normal, neck, motion.z * joint.w);
    }
    if (isPart(${FRONT_LEFT}.0)) {
      turnPart(place, normal, joint.yz, motion.y * 1.15);
    }
    if (isPart(${FRONT_RIGHT}.0)) {
      turnPart(place, normal, joint.yz, motion.y * 0.85);
    }
    if (joint.x > ${FRONT_RIGHT}.5) {
      // The hind legs also stretch when they push off
      place.yz = joint.yz + (place.yz - joint.yz) * (1.0 + 0.3 * max(0.0, motion.x));
      turnPart(place, normal, joint.yz, motion.x);
    }
  }
`;

// motion of a lynx: place in the cycle of its steps (0 to 1), size of the steps as an angle,
// walking or galloping (0 to 1), angle of the head
const LYNX_MOVES = `
  // So much of the cycle the legs are ahead: front left, front right, hind left, hind right.
  // Walking, one leg follows the other. Galloping, the hind legs push together.
  const vec4 WALK = vec4(0.25, 0.75, 0.0, 0.5);
  const vec4 GALLOP = vec4(0.45, 0.57, 0.0, 0.1);

  void moveLeg(inout vec3 place, inout vec3 normal, vec2 knee) {
    int leg = int(joint.x + 0.5) - ${FRONT_LEFT};
    float cycle = fract(motion.x + mix(WALK[leg], GALLOP[leg], motion.z));

    // On the ground the paw goes back evenly. Then the leg bends and swings to the front.
    float onGround = mix(0.62, 0.36, motion.z);
    float angle = mix(-1.0, 1.0, cycle / onGround);
    float bend = 0.0;
    if (cycle > onGround) {
      float swing = (cycle - onGround) / (1.0 - onGround);
      angle = cos(swing * PI);
      bend = sin(swing * PI) * mix(0.9, 1.5, motion.z);
    }
    float below = 1.0 - smoothstep(knee.x - 0.12, knee.x + 0.12, place.y);
    turnPart(place, normal, knee, bend * below * min(1.0, motion.y * 2.5));
    turnPart(place, normal, joint.yz, angle * motion.y);
  }

  void moveParts(inout vec3 place, inout vec3 normal) {
    closeEyes(place);
    if (belongsToHead()) {
      turnPart(place, normal, neck, motion.w * joint.w);
    }
    if (joint.x > ${EYES}.5 && joint.x < ${FRONT_RIGHT}.5) {
      moveLeg(place, normal, knees.xy);
    }
    if (joint.x > ${FRONT_RIGHT}.5) {
      moveLeg(place, normal, knees.zw);
    }
  }
`;

const SKELETON_MOVES = `
  void moveParts(inout vec3 place, inout vec3 normal) {}
`;

/** Fur with joints and a painted face. Three.js builds the program for the graphics card, here it
    gets additions. */
function createFur({ neck, knees }, size, moves, facePicture) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (program) => {
    program.uniforms.neck = { value: new THREE.Vector2(...neck).multiplyScalar(size) };
    program.uniforms.knees = { value: new THREE.Vector4(...knees).multiplyScalar(size) };
    program.uniforms.noisePicture = { value: noisePicture };
    program.uniforms.facePicture = { value: facePicture };
    program.vertexShader = program.vertexShader
      .replace('void main() {', JOINTS + moves + 'void main() {')
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        vec3 movedPlace = position;
        moveParts(movedPlace, objectNormal);
        placeInFur = position;
        placeInFace = paint;
        grey = mood.y;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        transformed = movedPlace;`)
      .replace('#include <color_vertex>', `
        #include <color_vertex>
        vColor.rgb *= 0.72 + 0.28 * smoothstep(-0.05, 0.3, position.y);
        vColor.rgb *= 1.0 + 0.17 * mood.z;`);
    program.fragmentShader = program.fragmentShader
      .replace('void main() {', `
        uniform sampler2D noisePicture;
        uniform sampler2D facePicture;
        varying vec3 placeInFur;
        varying vec3 placeInFace;
        varying float grey;
        void main() {`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float hairs = texture2D(noisePicture,
          vec2(placeInFur.x * 1.3 + placeInFur.y, placeInFur.z * 0.45)).b;
        diffuseColor.rgb *= 0.84 + 0.32 * hairs;

        // The picture of the face is multiplied by its opacity, see faces.js: divided again,
        // it gives the color of the paint
        vec4 faceColor = texture2D(facePicture, placeInFace.xy);
        float cover = faceColor.a * placeInFace.z;
        if (cover > 0.004) {
          vec4 paintColor = sRGBTransferEOTF(vec4(faceColor.rgb / faceColor.a, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, paintColor.rgb, cover);
        }

        diffuseColor.rgb = mix(diffuseColor.rgb,
          vec3(0.62 * dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), 0.75 * min(1.0, grey));
        diffuseColor.rgb *= 1.0 - 0.78 * max(0.0, grey - 1.0);`)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        // The edge of fur catches the light
        float edge = 1.0 - max(0.0, dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += diffuseColor.rgb * 0.4 * edge * edge * edge;`);
  };
  material.customProgramCacheKey = () => moves;
  return material;
}
