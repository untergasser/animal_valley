/*
 * The bodies of hare, lynx and their young, and the plants, put together from simple shapes.
 * The animals look in the direction +z; 1 is about the length of a hare.
 */
'use strict';

// The shapes have the radius or height 1, every part gives them its own size
const SPHERE = new THREE.IcosahedronGeometry(1, 1);
const ROUGH_SPHERE = new THREE.IcosahedronGeometry(1, 0);     // fewer triangles, for small parts
const CONE = new THREE.ConeGeometry(1, 1, 5);
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 6);

const HARE_FUR = '#a9784a';
const LIGHT_HARE_FUR = '#cfa678';
const LYNX_FUR = '#a89880';
const LIGHT_LYNX_FUR = '#e9e0cf';
const WHITE = '#fbf7ee';
const DARK_BROWN = '#2a1d15';
const BLACK = '#1c1815';

/** Joins all parts to one body, so that the graphics card draws it in one go.
    A part is [shape, color, [x, y, z], [width, height, length], [turn around x, y, z]]. */
function buildBody(parts, size = 1) {
  const positions = [];
  const normals = [];
  const colors = [];
  for (const [shape, colorName, place, scale, turn = [0, 0, 0]] of parts) {
    const part = shape.index ? shape.toNonIndexed() : shape.clone();
    part.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...place),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...scale),
    ));
    positions.push(...part.attributes.position.array);
    normals.push(...part.attributes.normal.array);
    const color = new THREE.Color(colorName);
    for (let corner = 0; corner < part.attributes.position.count; corner += 1) {
      colors.push(color.r, color.g, color.b);
    }
  }

  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  body.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
  body.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  body.scale(size, size, size);
  return body;
}

/** The same part on both sides, like ears and legs. */
function pair(shape, color, [x, y, z], scale, [turnX, turnY, turnZ] = [0, 0, 0]) {
  return [
    [shape, color, [x, y, z], scale, [turnX, turnY, turnZ]],
    [shape, color, [-x, y, z], scale, [turnX, -turnY, -turnZ]],
  ];
}

function buildHare() {
  return buildBody([
    // Body and head
    [SPHERE, HARE_FUR, [0, 0.36, -0.06], [0.25, 0.27, 0.42]],
    [ROUGH_SPHERE, HARE_FUR, [0, 0.36, -0.24], [0.28, 0.3, 0.25]],
    [SPHERE, LIGHT_HARE_FUR, [0, 0.64, 0.36], [0.16, 0.17, 0.21]],
    // Ears with dark tips, eyes
    ...pair(ROUGH_SPHERE, HARE_FUR, [0.08, 0.91, 0.27], [0.06, 0.21, 0.07], [-0.25, 0, -0.12]),
    ...pair(ROUGH_SPHERE, DARK_BROWN, [0.1, 1.07, 0.23], [0.045, 0.07, 0.05], [-0.25, 0, -0.12]),
    ...pair(ROUGH_SPHERE, DARK_BROWN, [0.135, 0.68, 0.43], [0.035, 0.04, 0.04]),
    // Tail, front and hind feet
    [ROUGH_SPHERE, WHITE, [0, 0.42, -0.5], [0.1, 0.11, 0.09]],
    ...pair(ROUGH_SPHERE, WHITE, [0.11, 0.09, 0.24], [0.06, 0.1, 0.1]),
    ...pair(ROUGH_SPHERE, WHITE, [0.2, 0.06, -0.1], [0.08, 0.07, 0.25]),
  ]);
}

/** Young animals have the proportions of children: large round head, large eyes, short legs. */
function buildYoungHare() {
  return buildBody([
    // Body and head
    [SPHERE, LIGHT_HARE_FUR, [0, 0.28, -0.12], [0.25, 0.25, 0.3]],
    [SPHERE, LIGHT_HARE_FUR, [0, 0.56, 0.16], [0.3, 0.28, 0.28]],
    // Ears, eyes and nose
    ...pair(ROUGH_SPHERE, HARE_FUR, [0.14, 0.88, 0.08], [0.075, 0.17, 0.07], [-0.2, 0, -0.2]),
    ...pair(ROUGH_SPHERE, DARK_BROWN, [0.2, 0.59, 0.35], [0.07, 0.085, 0.06]),
    [ROUGH_SPHERE, '#d98f86', [0, 0.52, 0.44], [0.04, 0.035, 0.03]],
    // Tail, front and hind feet
    [ROUGH_SPHERE, WHITE, [0, 0.3, -0.42], [0.11, 0.11, 0.1]],
    ...pair(ROUGH_SPHERE, WHITE, [0.13, 0.06, 0.1], [0.08, 0.07, 0.1]),
    ...pair(ROUGH_SPHERE, WHITE, [0.17, 0.06, -0.14], [0.08, 0.07, 0.16]),
  ], 0.62);
}

function buildLynx() {
  return buildBody([
    // Body, belly and head
    [SPHERE, LYNX_FUR, [0, 0.64, 0.02], [0.22, 0.25, 0.5]],
    [SPHERE, LYNX_FUR, [0, 0.7, -0.34], [0.24, 0.28, 0.28]],
    [ROUGH_SPHERE, LIGHT_LYNX_FUR, [0, 0.52, 0.1], [0.17, 0.19, 0.36]],
    [SPHERE, LYNX_FUR, [0, 0.9, 0.56], [0.25, 0.24, 0.23]],
    // Whiskers, muzzle and nose
    ...pair(ROUGH_SPHERE, LIGHT_LYNX_FUR, [0.23, 0.78, 0.54], [0.1, 0.2, 0.13], [0, 0, 0.3]),
    [ROUGH_SPHERE, LIGHT_LYNX_FUR, [0, 0.82, 0.76], [0.13, 0.1, 0.1]],
    [ROUGH_SPHERE, '#8a4b40', [0, 0.87, 0.86], [0.045, 0.035, 0.03]],
    // Ears with black tufts, eyes with pupils
    ...pair(CONE, LYNX_FUR, [0.16, 1.17, 0.52], [0.1, 0.2, 0.06], [0, 0, -0.2]),
    ...pair(CONE, BLACK, [0.19, 1.32, 0.52], [0.03, 0.15, 0.03], [0, 0, -0.2]),
    ...pair(ROUGH_SPHERE, '#e0a51c', [0.11, 0.95, 0.75], [0.05, 0.045, 0.04]),
    ...pair(ROUGH_SPHERE, BLACK, [0.112, 0.95, 0.785], [0.02, 0.035, 0.015]),
    // Legs and paws
    ...pair(TUBE, LYNX_FUR, [0.13, 0.28, 0.32], [0.065, 0.46, 0.075]),
    ...pair(TUBE, LYNX_FUR, [0.15, 0.32, -0.38], [0.08, 0.52, 0.1]),
    ...pair(ROUGH_SPHERE, LIGHT_LYNX_FUR, [0.13, 0.07, 0.37], [0.11, 0.08, 0.16]),
    ...pair(ROUGH_SPHERE, LIGHT_LYNX_FUR, [0.15, 0.07, -0.33], [0.11, 0.08, 0.18]),
    // Short tail with a black tip
    [ROUGH_SPHERE, LYNX_FUR, [0, 0.78, -0.62], [0.06, 0.07, 0.12]],
    [ROUGH_SPHERE, BLACK, [0, 0.79, -0.74], [0.065, 0.075, 0.07]],
  ], 1.25);
}

function buildYoungLynx() {
  return buildBody([
    // Body and head
    [SPHERE, LYNX_FUR, [0, 0.46, -0.14], [0.26, 0.26, 0.38]],
    [SPHERE, LYNX_FUR, [0, 0.78, 0.28], [0.33, 0.31, 0.29]],
    // Whiskers, muzzle and nose
    ...pair(ROUGH_SPHERE, LIGHT_LYNX_FUR, [0.24, 0.66, 0.34], [0.12, 0.16, 0.12]),
    [ROUGH_SPHERE, LIGHT_LYNX_FUR, [0, 0.68, 0.55], [0.13, 0.09, 0.08]],
    [ROUGH_SPHERE, '#b5736a', [0, 0.73, 0.63], [0.04, 0.03, 0.03]],
    // Ears with black tufts, eyes
    ...pair(CONE, LYNX_FUR, [0.2, 1.12, 0.24], [0.11, 0.2, 0.07], [0, 0, -0.2]),
    ...pair(CONE, BLACK, [0.225, 1.24, 0.24], [0.03, 0.09, 0.03], [0, 0, -0.2]),
    ...pair(ROUGH_SPHERE, BLACK, [0.15, 0.83, 0.53], [0.075, 0.085, 0.05]),
    // Legs and paws
    ...pair(TUBE, LYNX_FUR, [0.14, 0.17, 0.06], [0.09, 0.3, 0.09]),
    ...pair(TUBE, LYNX_FUR, [0.15, 0.17, -0.34], [0.1, 0.3, 0.1]),
    ...pair(ROUGH_SPHERE, LIGHT_LYNX_FUR, [0.14, 0.07, 0.1], [0.12, 0.08, 0.14]),
    ...pair(ROUGH_SPHERE, LIGHT_LYNX_FUR, [0.15, 0.07, -0.3], [0.12, 0.08, 0.14]),
    // Tail
    [ROUGH_SPHERE, BLACK, [0, 0.55, -0.54], [0.07, 0.07, 0.09]],
  ], 0.72);
}

function buildSpruce() {
  return buildBody([
    [TUBE, '#4a3526', [0, 0.3, 0], [0.12, 0.6, 0.12]],
    [CONE, '#24483a', [0, 1.15, 0], [0.72, 1.4, 0.72]],
    [CONE, '#2b5544', [0, 1.95, 0], [0.55, 1.3, 0.55], [0, 0.6, 0]],
    [CONE, '#33634f', [0, 2.7, 0], [0.36, 1.1, 0.36], [0, 1.1, 0]],
  ]);
}

function buildBush() {
  return buildBody([
    [ROUGH_SPHERE, '#66702f', [0, 0.14, 0], [0.44, 0.24, 0.44]],
    [ROUGH_SPHERE, '#98853a', [0.14, 0.25, 0.1], [0.27, 0.18, 0.27], [0, 0.8, 0]],
  ]);
}
