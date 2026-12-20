/*
 * The bodies of hare, lynx and their young, the skeleton, and how legs, heads and ears move.
 *
 * Every body exists three times: with many small triangles for animals near the camera, with fewer
 * and larger ones behind them, and with very few far away, where nobody sees the difference.
 * The animals stand at height 0 and look in the direction +z. 1 is the length of a hare.
 */
'use strict';

const NEAR = { cell: 1.25, round: 10, isNear: true };
const FAR = { cell: 2.9, round: 5, isNear: false };
const TINY = null;            // such a body is only made of a few balls

// The parts of a body that move. The graphics card knows them by these numbers.
const HEAD = 1;
const EARS = 2;
const EYES = 3;
const FRONT_LEFT = 4;
const FRONT_RIGHT = 5;
const HIND_LEFT = 6;
const HIND_RIGHT = 7;

const HARE_FUR = '#a5815c';
const LIGHT_HARE_FUR = '#c9a883';
const CREAM = '#f1e2c6';
const WHITE = '#fffaf0';
const LYNX_FUR = '#b09c84';
const DARK_LYNX_FUR = '#8b7a68';
const LIGHT_LYNX_FUR = '#f0e9dd';
const PINK = '#e79a92';
const DARK_BROWN = '#2b1c14';
const BLACK = '#1d1815';
const BONE = '#f3ecd9';


// ----- Parts that all animals have -----

const HEAD_SOFTNESS = 0.1;    // so far the parts of trunk and head melt into each other

/** A small nose on the surface of the head. */
function addNose(body, { round }, head, y, size) {
  const z = frontOf(head, HEAD_SOFTNESS, 0, y);
  body.addShape(new THREE.SphereGeometry(1, round, Math.ceil(round * 0.7)), PINK, [0, y, z],
    [size, size * 0.8, size * 0.55]);
}

/** Both eyes: flat balls on the surface of the head, onto which the picture of an eye is projected.
    outwards: the angle by which they look to the sides. */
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

/** Slight ridges above the eyes of lynxes: a bow from its inner end over the middle to its outer
    end, each given as [x, y]. */
function buildBrows(head, places, thickness) {
  const [inner, middle, outer] = places.map(([x, y]) => {
    return [x, y, frontOf(head, HEAD_SOFTNESS, x, y)];
  });
  return [
    ...pair(limb(LYNX_FUR, inner, 0.6 * thickness, middle, thickness)),
    ...pair(limb(LYNX_FUR, middle, thickness, outer, 0.5 * thickness)),
  ];
}

/** The eyes of lynxes lie on the surface of the head like contact lenses and are only slightly
    domed. They are pointed at both corners, and the outer corner is a little higher.
    size: half of the width. */
function addFlatEyes(body, detail, head, [x, y], size) {
  const TILT = 0.14;
  const RINGS = detail.isNear ? 5 : 2;
  const SIDES = detail.isNear ? 20 : 8;
  const color = new THREE.Color(DARK_BROWN);

  for (const side of [1, -1]) {
    const z = frontOf(head, HEAD_SOFTNESS, side * x, y);
    const middleOfEye = new THREE.Vector3(side * x, y, z);
    const away = new THREE.Vector3(...surfaceNormal(head, HEAD_SOFTNESS, side * x, y, z));
    const toRight = new THREE.Vector3(away.z, 0, -away.x).normalize();
    const upwards = away.clone().cross(toRight);

    // A point of a flat lens, pulled onto the head. part: from the middle (0) to the edge (1)
    const addEyePoint = (part, angle) => {
      const [right, up] = lynxEyeEdge(angle).map((way) => part * way);
      const tiltedRight = right * Math.cos(TILT) - side * up * Math.sin(TILT);
      const tiltedUp = up * Math.cos(TILT) + side * right * Math.sin(TILT);
      const place = middleOfEye.clone().addScaledVector(toRight, tiltedRight * size)
        .addScaledVector(upwards, tiltedUp * size).addScaledVector(away, size);
      for (let round = 0; round < 20; round += 1) {
        place.addScaledVector(away, -0.8 * meltedDistance(head, HEAD_SOFTNESS, ...place.toArray()));
      }
      const normal = new THREE.Vector3(
        ...surfaceNormal(head, HEAD_SOFTNESS, ...place.toArray()));
      normal.addScaledVector(toRight, 0.3 * right).addScaledVector(upwards, 0.3 * up);
      place.addScaledVector(away, size * (0.04 + 0.16 * (1 - part * part)));          // domed
      return body.addPoint(...place.toArray(), ...normal.toArray(), color,
        [(right + 3) / 4, (up + 1) / 2]);
    };

    body.useJoint(EYES, [y, z]);
    const middle = addEyePoint(0, 0);
    let inner = null;
    for (let ring = 1; ring <= RINGS; ring += 1) {
      const points = [];
      for (let k = 0; k < SIDES; k += 1) {
        points.push(addEyePoint(ring / RINGS, (k / SIDES) * 2 * Math.PI));
      }
      points.forEach((point, k) => {
        const next = (k + 1) % SIDES;
        if (inner === null) {
          body.triangles.push(middle, point, points[next]);
        } else {
          body.addSquare(inner[k], point, points[next], inner[next]);
        }
      });
      inner = points;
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
  const thick = 0.014 * length;
  for (const side of [1, -1]) {
    for (const hair of [-1, 0, 1]) {
      const rootY = y + 0.08 * hair * length;
      const addPoint = (pointX, pointY, pointZ) => {
        return body.addPoint(side * pointX, pointY, pointZ, 0, 1, 0.3, color);
      };
      const top = addPoint(x, rootY + thick, z);
      const bottom = addPoint(x, rootY - thick, z);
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

/** Each ball is [part, joint, color, place, radii]. */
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
  face: { height: 0.65, size: 0.25 },
};

function buildHare(detail) {
  const { neck, front, hind } = HARE_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, HARE_FUR, [0, 0.33, -0.12], [0.24, 0.26, 0.38]],
      [HEAD, neck, HARE_FUR, [0, 0.65, 0.25], [0.18, 0.17, 0.21]],
      [0, neck, WHITE, [0, 0.37, -0.5], [0.1, 0.1, 0.09]],
      ...tinyPair(BOTH_EARS, [0.79, 0.19], HARE_FUR, [0.1, 0.96, 0.15], [0.06, 0.24, 0.04]),
      ...tinyPair(FRONT_LEGS, front, CREAM, [0.09, 0.15, 0.2], [0.06, 0.18, 0.08]),
      ...tinyPair(HIND_LEGS, hind, CREAM, [0.17, 0.08, -0.12], [0.08, 0.1, 0.22]),
    ]).finish(1, HARE_JOINTS.face);
  }
  const body = new Body();
  const cell = 0.042 * detail.cell;

  // Trunk and head are one piece, so that the neck bends softly
  body.useJoint(HEAD, neck, (x, y, z) => {
    return smoothStep(0, 0.17, y - neck[0] + 0.4 * (z - neck[1]));
  });
  const trunkAndHead = [
    ball(HARE_FUR, [0, 0.33, -0.2], [0.23, 0.25, 0.29]),
    ball(HARE_FUR, [0, 0.37, 0.05], [0.17, 0.21, 0.21]),
    ball(CREAM, [0, 0.36, 0.17], [0.11, 0.14, 0.1]),
    ball(CREAM, [0, 0.17, -0.12], [0.16, 0.11, 0.26]),
    ball(HARE_FUR, [0, 0.675, 0.235], [0.195, 0.178, 0.19]),
    ...pair(ball(LIGHT_HARE_FUR, [0.1, 0.605, 0.305], [0.1, 0.085, 0.1])),
    ball(CREAM, [0, 0.588, 0.385], [0.085, 0.066, 0.07]),
    ball(WHITE, [0, 0.37, -0.5], [0.09, 0.09, 0.08]),
  ];
  body.addSoftShape(trunkAndHead, cell, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addNose(body, detail, trunkAndHead, 0.622, 0.032);
  addWhiskers(body, detail, trunkAndHead, [0.055, 0.585], 0.2, '#c9b49a');
  addEyes(body, detail, trunkAndHead, [0.125, 0.7], 0.062, 0.6);

  body.useJoint(EARS, [0.79, 0.19]);
  addEars(body, 0.02 * detail.cell, [
    ball(HARE_FUR, [0.105, 0.97, 0.15], [0.068, 0.215, 0.034], -0.28, -0.13),
    ball(DARK_BROWN, [0.13, 1.15, 0.094], [0.044, 0.055, 0.026], -0.28, -0.13),
    ball(PINK, [0.105, 0.955, 0.172], [0.044, 0.165, 0.026], -0.28, -0.13),
  ]);
  addLegs(body, cell, front, FRONT_LEGS, [
    limb(HARE_FUR, [0.085, 0.36, 0.12], 0.07, [0.085, 0.1, 0.2], 0.045),
    ball(WHITE, [0.085, 0.045, 0.235], [0.052, 0.045, 0.08]),
  ]);
  addLegs(body, cell, hind, HIND_LEGS, [
    ball(HARE_FUR, [0.155, 0.25, -0.17], [0.1, 0.17, 0.2], 0.3),
    ball(HARE_FUR, [0.17, 0.1, -0.25], [0.06, 0.08, 0.07]),
    ball(WHITE, [0.17, 0.045, -0.1], [0.062, 0.045, 0.2]),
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
  face: { height: 0.6, size: 0.3 },
};

function buildYoungHare(detail) {
  const { neck, front, hind } = YOUNG_HARE_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, LIGHT_HARE_FUR, [0, 0.29, -0.14], [0.25, 0.25, 0.3]],
      [HEAD, neck, LIGHT_HARE_FUR, [0, 0.59, 0.13], [0.28, 0.26, 0.27]],
      [0, neck, WHITE, [0, 0.3, -0.45], [0.11, 0.11, 0.1]],
      ...tinyPair(BOTH_EARS, [0.79, 0.07], LIGHT_HARE_FUR, [0.16, 0.92, 0.05], [0.08, 0.2, 0.05]),
      ...tinyPair(FRONT_LEGS, front, CREAM, [0.12, 0.1, 0.1], [0.08, 0.12, 0.1]),
      ...tinyPair(HIND_LEGS, hind, CREAM, [0.18, 0.08, -0.1], [0.09, 0.1, 0.18]),
    ]).finish(YOUNG_HARE_SIZE, YOUNG_HARE_JOINTS.face);
  }
  const body = new Body();
  const cell = 0.055 * detail.cell;
  body.useJoint(HEAD, neck, (x, y, z) => {
    return smoothStep(0, 0.2, y - neck[0] + 0.4 * (z - neck[1]));
  });
  const trunkAndHead = [
    ball(LIGHT_HARE_FUR, [0, 0.28, -0.18], [0.24, 0.24, 0.27]),
    ball(CREAM, [0, 0.27, 0.02], [0.15, 0.17, 0.14]),
    ball(LIGHT_HARE_FUR, [0, 0.6, 0.12], [0.27, 0.245, 0.25]),
    ...pair(ball(CREAM, [0.11, 0.51, 0.24], [0.12, 0.1, 0.11])),
    ball(CREAM, [0, 0.5, 0.33], [0.08, 0.065, 0.06]),
    ball(WHITE, [0, 0.3, -0.45], [0.1, 0.1, 0.09]),
  ];
  body.addSoftShape(trunkAndHead, cell, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addNose(body, detail, trunkAndHead, 0.52, 0.036);
  addWhiskers(body, detail, trunkAndHead, [0.06, 0.48], 0.2, '#d8c6ac');
  addEyes(body, detail, trunkAndHead, [0.15, 0.61], 0.08, 0.5);

  body.useJoint(EARS, [0.79, 0.07]);
  addEars(body, 0.028 * detail.cell, [
    ball(LIGHT_HARE_FUR, [0.155, 0.91, 0.055], [0.08, 0.185, 0.04], -0.22, -0.25),
    ball(PINK, [0.153, 0.9, 0.08], [0.052, 0.135, 0.03], -0.22, -0.25),
  ]);
  addLegs(body, cell, front, FRONT_LEGS, [
    limb(LIGHT_HARE_FUR, [0.11, 0.24, 0.03], 0.07, [0.11, 0.08, 0.09], 0.055),
    ball(WHITE, [0.11, 0.05, 0.12], [0.065, 0.05, 0.085]),
  ]);
  addLegs(body, cell, hind, HIND_LEGS, [
    ball(LIGHT_HARE_FUR, [0.17, 0.19, -0.18], [0.1, 0.14, 0.16], 0.3),
    ball(WHITE, [0.18, 0.05, -0.08], [0.072, 0.05, 0.17]),
  ]);
  return body.finish(YOUNG_HARE_SIZE, YOUNG_HARE_JOINTS.face);
}


// ----- Lynx -----

/** The black tips of the ears. */
function addTufts(body, detail, [x, y, z], size) {
  for (const side of [1, -1]) {
    body.addShape(new THREE.ConeGeometry(1, 1, detail.isNear ? 6 : 3), BLACK, [side * x, y, z],
      [size * 0.13, size, size * 0.13], [-0.15, 0, side * -0.22]);
  }
}

// knees: height and depth, first of the front legs, then of the hind legs
const LYNX_JOINTS = {
  neck: [1.1, 0.46],
  front: [0.95, 0.34],
  hind: [1, -0.42],
  knees: [0.5, 0.36, 0.56, -0.36],
  face: { height: 1.42, size: 0.38 },
};

function buildLynx(detail) {
  const { neck, front, hind } = LYNX_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, LYNX_FUR, [0, 0.98, -0.06], [0.27, 0.3, 0.68]],
      [HEAD, neck, LYNX_FUR, [0, 1.43, 0.72], [0.35, 0.31, 0.29]],
      [HEAD, neck, LIGHT_LYNX_FUR, [0, 1.27, 0.82], [0.34, 0.16, 0.2]],
      [0, neck, BLACK, [0, 1.12, -0.83], [0.1, 0.1, 0.14]],
      ...tinyPair([HEAD, HEAD], neck, LYNX_FUR, [0.26, 1.74, 0.68], [0.11, 0.18, 0.06]),
      ...tinyPair([HEAD, HEAD], neck, BLACK, [0.31, 1.91, 0.65], [0.035, 0.11, 0.035]),
      ...tinyPair(BOTH_EYES, [1.44, 0.96], DARK_BROWN, [0.16, 1.44, 0.98], [0.08, 0.09, 0.06]),
      ...tinyPair(FRONT_LEGS, front, LYNX_FUR, [0.14, 0.48, 0.36], [0.12, 0.52, 0.13]),
      ...tinyPair(FRONT_LEGS, front, LIGHT_LYNX_FUR, [0.14, 0.09, 0.42], [0.13, 0.1, 0.17]),
      ...tinyPair(HIND_LEGS, hind, LYNX_FUR, [0.155, 0.52, -0.44], [0.13, 0.55, 0.16]),
      ...tinyPair(HIND_LEGS, hind, LIGHT_LYNX_FUR, [0.155, 0.09, -0.42], [0.13, 0.1, 0.18]),
    ]).finish(1, LYNX_JOINTS.face);
  }
  const body = new Body();
  const cell = (detail.isNear ? 0.056 : 0.075) * detail.cell;
  const legCell = detail.isNear ? cell : 0.12;
  body.useJoint(HEAD, neck, (x, y, z) => smoothStep(-0.05, 0.3, z - neck[1] + 0.3 * (y - neck[0])));
  const trunkAndHead = [
    // Trunk: deep chest, high rump, light belly, dark back
    ball(LYNX_FUR, [0, 0.96, 0.3], [0.25, 0.31, 0.34]),
    ball(LYNX_FUR, [0, 0.98, -0.1], [0.23, 0.27, 0.4]),
    ball(LYNX_FUR, [0, 1.04, -0.44], [0.25, 0.29, 0.3]),
    ball(LIGHT_LYNX_FUR, [0, 0.8, 0.05], [0.17, 0.16, 0.48]),
    ball(LIGHT_LYNX_FUR, [0, 0.93, 0.53], [0.17, 0.23, 0.15]),
    ball(DARK_LYNX_FUR, [0, 1.18, -0.14], [0.1, 0.1, 0.5]),
    ball(LYNX_FUR, [0, 1.19, 0.56], [0.2, 0.2, 0.2]),
    // Head with a short muzzle, light rings around the eyes, and a beard on both cheeks
    ball(LYNX_FUR, [0, 1.43, 0.72], [0.35, 0.31, 0.29]),
    ball(DARK_LYNX_FUR, [0, 1.67, 0.76], [0.08, 0.08, 0.15]),
    ...pair(ball(LIGHT_LYNX_FUR, [0.16, 1.41, 0.93], [0.13, 0.12, 0.08])),
    ...pair(ball(LIGHT_LYNX_FUR, [0.25, 1.28, 0.78], [0.15, 0.15, 0.14])),
    ...pair(limb(LIGHT_LYNX_FUR, [0.31, 1.26, 0.74], 0.1, [0.37, 1.12, 0.72], 0.035, 0.8)),
    ...pair(ball(LIGHT_LYNX_FUR, [0.065, 1.29, 0.98], [0.09, 0.07, 0.065])),
    ball(LIGHT_LYNX_FUR, [0, 1.21, 0.92], [0.1, 0.06, 0.08]),
    // Short tail with a black tip
    ball(LYNX_FUR, [0, 1.12, -0.74], [0.095, 0.095, 0.15]),
    ball(BLACK, [0, 1.12, -0.88], [0.095, 0.095, 0.075]),
  ];
  const brows = buildBrows(trunkAndHead, [[0.07, 1.585], [0.165, 1.61], [0.265, 1.57]], 0.04);
  body.addSoftShape([...trunkAndHead, ...brows], cell, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addEars(body, detail.isNear ? 0.04 : 0.065, [
    limb(LYNX_FUR, [0.22, 1.62, 0.7], 0.14, [0.29, 1.84, 0.66], 0.045, 0.5),
    limb(CREAM, [0.225, 1.66, 0.755], 0.08, [0.275, 1.79, 0.71], 0.03, 0.5),
    limb(BLACK, [0.293, 1.81, 0.665], 0.04, [0.3, 1.87, 0.655], 0.02, 0.6),
  ]);
  addTufts(body, detail, [0.312, 1.93, 0.645], 0.15);
  addNose(body, detail, trunkAndHead, 1.335, 0.046);
  addWhiskers(body, detail, trunkAndHead, [0.1, 1.27], 0.32, WHITE);
  addFlatEyes(body, detail, trunkAndHead, [0.165, 1.443], 0.118);
  addLegs(body, legCell, front, FRONT_LEGS, [
    limb(LYNX_FUR, [0.13, 0.93, 0.32], 0.13, [0.14, 0.5, 0.36], 0.09),
    limb(LYNX_FUR, [0.14, 0.5, 0.36], 0.09, [0.14, 0.12, 0.36], 0.08),
    ball(LIGHT_LYNX_FUR, [0.14, 0.09, 0.42], [0.125, 0.09, 0.165]),
  ]);
  addLegs(body, legCell, hind, HIND_LEGS, [
    limb(LYNX_FUR, [0.14, 0.95, -0.42], 0.18, [0.155, 0.58, -0.35], 0.115),
    limb(LYNX_FUR, [0.155, 0.58, -0.35], 0.11, [0.155, 0.36, -0.56], 0.075),
    limb(LYNX_FUR, [0.155, 0.36, -0.56], 0.075, [0.155, 0.1, -0.5], 0.075),
    ball(LIGHT_LYNX_FUR, [0.155, 0.09, -0.42], [0.125, 0.09, 0.175]),
  ]);
  return body.finish(1, LYNX_JOINTS.face);
}

const YOUNG_LYNX_SIZE = 0.72;
const YOUNG_LYNX_JOINTS = {
  neck: [0.72, 0.08],
  front: [0.48, 0.08],
  hind: [0.5, -0.3],
  knees: [0.25, 0.1, 0.27, -0.28],
  face: { height: 0.95, size: 0.42 },
};

function buildYoungLynx(detail) {
  const { neck, front, hind } = YOUNG_LYNX_JOINTS;
  if (detail === TINY) {
    return buildTinyBody([
      [0, neck, LYNX_FUR, [0, 0.52, -0.14], [0.27, 0.27, 0.45]],
      [HEAD, neck, LYNX_FUR, [0, 0.95, 0.3], [0.38, 0.33, 0.33]],
      [HEAD, neck, LIGHT_LYNX_FUR, [0, 0.82, 0.42], [0.3, 0.16, 0.22]],
      [0, neck, BLACK, [0, 0.6, -0.62], [0.1, 0.1, 0.1]],
      ...tinyPair([HEAD, HEAD], neck, LYNX_FUR, [0.28, 1.32, 0.25], [0.11, 0.2, 0.06]),
      ...tinyPair(BOTH_EYES, [0.985, 0.55], BLACK, [0.17, 0.985, 0.6], [0.09, 0.1, 0.07]),
      ...tinyPair(FRONT_LEGS, front, LYNX_FUR, [0.15, 0.24, 0.1], [0.13, 0.28, 0.14]),
      ...tinyPair(HIND_LEGS, hind, LYNX_FUR, [0.16, 0.24, -0.32], [0.14, 0.28, 0.16]),
    ]).finish(YOUNG_LYNX_SIZE, YOUNG_LYNX_JOINTS.face);
  }
  const body = new Body();
  const cell = (detail.isNear ? 0.06 : 0.075) * detail.cell;
  body.useJoint(HEAD, neck, (x, y, z) => {
    return smoothStep(0, 0.3, z - neck[1] + 0.5 * (y - neck[0]));
  });
  const trunkAndHead = [
    ball(LYNX_FUR, [0, 0.53, -0.28], [0.27, 0.27, 0.32]),
    ball(LYNX_FUR, [0, 0.52, 0.04], [0.23, 0.25, 0.28]),
    ball(LIGHT_LYNX_FUR, [0, 0.42, -0.1], [0.18, 0.18, 0.34]),
    ball(LIGHT_LYNX_FUR, [0, 0.52, 0.22], [0.16, 0.19, 0.13]),
    ball(LYNX_FUR, [0, 0.95, 0.3], [0.38, 0.33, 0.32]),
    ball(DARK_LYNX_FUR, [0, 1.22, 0.36], [0.08, 0.08, 0.15]),
    ...pair(ball(LIGHT_LYNX_FUR, [0.27, 0.8, 0.36], [0.15, 0.17, 0.12])),
    ...pair(ball(LIGHT_LYNX_FUR, [0.17, 0.97, 0.54], [0.12, 0.11, 0.08])),
    ...pair(ball(LIGHT_LYNX_FUR, [0.06, 0.82, 0.6], [0.085, 0.07, 0.07])),
    ball(BLACK, [0, 0.6, -0.62], [0.09, 0.09, 0.09]),
  ];
  const brows = buildBrows(trunkAndHead, [[0.08, 1.14], [0.18, 1.167], [0.29, 1.125]], 0.036);
  body.addSoftShape([...trunkAndHead, ...brows], cell, HEAD_SOFTNESS);

  body.useJoint(HEAD, neck);
  addEars(body, detail.isNear ? 0.045 : 0.065, [
    limb(LYNX_FUR, [0.23, 1.16, 0.28], 0.13, [0.31, 1.42, 0.24], 0.035, 0.5),
    limb(CREAM, [0.235, 1.2, 0.34], 0.075, [0.295, 1.35, 0.285], 0.025, 0.5),
  ]);
  addTufts(body, detail, [0.325, 1.48, 0.23], 0.15);
  addNose(body, detail, trunkAndHead, 0.858, 0.044);
  addWhiskers(body, detail, trunkAndHead, [0.1, 0.8], 0.3, WHITE);
  addFlatEyes(body, detail, trunkAndHead, [0.18, 0.985], 0.132);
  addLegs(body, cell * 0.8, front, FRONT_LEGS, [
    limb(LYNX_FUR, [0.15, 0.46, 0.06], 0.13, [0.15, 0.13, 0.1], 0.095),
    ball(LIGHT_LYNX_FUR, [0.15, 0.085, 0.15], [0.125, 0.085, 0.14]),
  ]);
  addLegs(body, cell * 0.8, hind, HIND_LEGS, [
    limb(LYNX_FUR, [0.16, 0.46, -0.3], 0.17, [0.165, 0.13, -0.34], 0.1),
    ball(LIGHT_LYNX_FUR, [0.165, 0.085, -0.27], [0.125, 0.085, 0.15]),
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

        vec4 faceColor = texture2D(facePicture, placeInFace.xy);
        float cover = faceColor.a * placeInFace.z;
        if (cover > 0.004) {
          vec4 pure = sRGBTransferEOTF(vec4(faceColor.rgb / faceColor.a, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, pure.rgb, cover);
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
