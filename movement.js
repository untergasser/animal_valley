/*
 * How the animals are shown: from places in the model to hops, steps, meals and rest.
 *
 * In the model, an animal is a point that runs evenly. Here, a hare sits, leaps to a place ahead
 * and sits again, and a lynx puts its paws down so that they do not slide over the ground. This
 * changes nothing in the model.
 *
 * All times here are seconds in front of the screen. When the time of the model runs faster, the
 * leaps get longer, not more frequent. Otherwise one would only see flickering.
 */
'use strict';

// ----- Crowds of animals -----

const FINE_UNTIL = 18;        // up to this distance from the camera, animals have fine bodies
const MEDIUM_UNTIL = 52;

/** Three crowds for one kind of animal: near the camera, behind that, and far away. */
function addAnimalCrowds(build, joints, size, moves, facePicture) {
  const add = (detail, limit) => {
    const shape = build(detail);
    const crowd = addCrowd(shape, createFur(joints, size, moves, facePicture), limit);
    crowd.motion = new THREE.InstancedBufferAttribute(new Float32Array(limit * 4), 4);
    crowd.mood = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
    shape.setAttribute('motion', crowd.motion);
    shape.setAttribute('mood', crowd.mood);
    return crowd;
  };
  return [add(NEAR, 250), add(FAR, 1200), add(TINY, 8000)];
}

const faces = paintFaces();
const noFace = new THREE.DataTexture(new Uint8Array(4), 1, 1);          // one transparent pixel
noFace.needsUpdate = true;
const hareCrowds = addAnimalCrowds(buildHare, HARE_JOINTS, 1, HARE_MOVES, faces.hare);
const youngHareCrowds = addAnimalCrowds(
  buildYoungHare, YOUNG_HARE_JOINTS, YOUNG_HARE_SIZE, HARE_MOVES, faces.youngHare);
const lynxCrowds = addAnimalCrowds(buildLynx, LYNX_JOINTS, 1, LYNX_MOVES, faces.lynx);
const youngLynxCrowds = addAnimalCrowds(
  buildYoungLynx, YOUNG_LYNX_JOINTS, YOUNG_LYNX_SIZE, LYNX_MOVES, faces.youngLynx);
const skeletonCrowds = addAnimalCrowds(buildSkeleton, NO_JOINTS, 1, SKELETON_MOVES, noFace);
const animalCrowds = [
  ...hareCrowds, ...youngHareCrowds, ...lynxCrowds, ...youngLynxCrowds, ...skeletonCrowds,
];

/** The crowd for an animal at this distance that still has room, or null. */
function chooseCrowd(crowdsOfKind, distance) {
  let level = 2;
  if (distance < FINE_UNTIL) {
    level = 0;
  } else if (distance < MEDIUM_UNTIL) {
    level = 1;
  }
  while (level < 3) {
    const crowd = crowdsOfKind[level];
    if (crowd.count < roomIn(crowd)) {
      return crowd;
    }
    level += 1;
  }
  return null;
}

/** Sends the changed numbers to the graphics card, but only as many as are drawn. */
function sendToGraphicsCard(numbers, count) {
  numbers.clearUpdateRanges();
  if (count > 0) {
    numbers.addUpdateRange(0, count * numbers.itemSize);
    numbers.needsUpdate = true;
  }
}


// ----- Shadows below the animals: soft dark spots that stay on the ground during a leap -----

/** A round spot that gets transparent towards its edge. */
function paintSoftSpot() {
  const PIXELS = 32;
  const pixels = new Uint8Array(PIXELS * PIXELS * 4);
  for (let i = 0; i < PIXELS * PIXELS; i += 1) {
    const x = ((i % PIXELS) + 0.5) / PIXELS - 0.5;
    const y = (Math.floor(i / PIXELS) + 0.5) / PIXELS - 0.5;
    pixels.set([255, 255, 255, 255 * (1 - smoothStep(0.08, 0.48, Math.hypot(x, y)))], i * 4);
  }
  const picture = new THREE.DataTexture(pixels, PIXELS, PIXELS, THREE.RGBAFormat);
  picture.magFilter = THREE.LinearFilter;
  picture.needsUpdate = true;
  return picture;
}
const softSpotPicture = paintSoftSpot();

/** Copies of a soft spot that lie on the meadow and follow its hills. */
function addSpots(settings, limit) {
  const material = new THREE.MeshBasicMaterial({
    map: softSpotPicture, transparent: true, depthWrite: false, ...settings,
  });
  material.onBeforeCompile = (program) => {
    program.uniforms.noisePicture = { value: noisePicture };
    program.uniforms.grassPicture = { value: grassPicture };
    program.vertexShader = program.vertexShader
      .replace('void main() {', MEADOW + 'void main() {')
      .replace('#include <project_vertex>', `
        vec4 onGround = instanceMatrix * vec4(transformed, 1.0);
        onGround.y = floorHeight(onGround.xz) + 0.05;
        vec4 mvPosition = viewMatrix * onGround;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  material.customProgramCacheKey = () => 'spot on the meadow';
  return addCrowd(new THREE.PlaneGeometry(1, 1, 2, 2).rotateX(-Math.PI / 2), material, limit);
}
const shadows = addSpots({ color: '#26331a', opacity: 0.6 }, 9000);

function addShadow(x, z, sin, cos, width, length) {
  if (shadows.count < roomIn(shadows)) {
    putCopy(shadows, shadows.count, x, 0, z, sin, cos, 0, width, 1, length);
    shadows.count += 1;
  }
}


// ----- What the camera sees. Animals outside of its picture are not drawn -----

const view = {
  place: new THREE.Vector3(),
  ahead: new THREE.Vector3(),
  side: new THREE.Vector3(),
  widthPerDepth: 1,
};

function lookThrough(camera) {
  const { place, ahead, side } = view;
  camera.updateMatrixWorld();
  side.setFromMatrixColumn(camera.matrixWorld, 0);
  ahead.setFromMatrixColumn(camera.matrixWorld, 2).negate();
  place.setFromMatrixPosition(camera.matrixWorld);
  view.widthPerDepth = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
}

/** The distance of a place from the camera, or -1 if it is outside of the picture. */
function seenDistance(x, y, z) {
  const { place, ahead, side, widthPerDepth } = view;
  const awayX = x - place.x;
  const awayY = y - place.y;
  const awayZ = z - place.z;
  const depth = awayX * ahead.x + awayY * ahead.y + awayZ * ahead.z;
  const sideways = Math.abs(awayX * side.x + awayY * side.y + awayZ * side.z);
  if (depth < -3 || sideways > depth * widthPerDepth + 4) {
    return -1;
  }
  return Math.hypot(awayX, awayY, awayZ);
}


// ----- What the drawing remembers about each animal -----

/** Adds more numbers to every animal. Those of a newborn are 0. */
function rememberMore(animals, names) {
  for (const name of names) {
    animals[name] = animals.addList(Float32Array);
  }
}

/** Every new model needs this before its animals can be shown. */
function prepareAnimals(model) {
  rememberMore(model.hares, [
    'isShown', 'fromX', 'fromY', 'toX', 'toY', 'leap', 'satFor', 'shownDirectionX',
    'shownDirectionY', 'lowered', 'afraid',
  ]);
  rememberMore(model.lynxes, [
    'isShown', 'shownX', 'shownY', 'shownDirectionX', 'shownDirectionY', 'cycle', 'pace',
    'gallop', 'lowered',
  ]);
}


// ----- Tools for movement -----

/** Comes closer to the goal, quickly at first and then slower. time: after that, it is close. */
const approach = (value, goal, seconds, time) => {
  return goal + (value - goal) * Math.exp((-3 * seconds) / time);
};

/** Turns the shown direction of an animal towards x, y. */
function turnTowards(animals, i, x, y, seconds, time) {
  const length = Math.hypot(x, y);
  if (length < 1e-6) {
    return;
  }
  const oldX = animals.shownDirectionX[i];
  const oldY = animals.shownDirectionY[i];
  let newX = approach(oldX, x / length, seconds, time);
  let newY = approach(oldY, y / length, seconds, time);
  if (oldX * x + oldY * y < -0.9 * length) {      // to turn around completely it needs a side
    newX -= 0.2 * oldY;
    newY += 0.2 * oldX;
  }
  const newLength = Math.hypot(newX, newY) || 1;
  animals.shownDirectionX[i] = newX / newLength;
  animals.shownDirectionY[i] = newY / newLength;
}

/** Lighter and darker animals. */
const shadeOf = (id) => ((id * 7919) % 201) / 100 - 1;

/** Now and then an animal closes its eyes for a moment. */
const isBlinking = (id, time) => (time * 0.27 + id * 0.377) % 1 > 0.965;


// ----- Hares -----

const SIT_TIME = 0.12;        // between two leaps, in seconds
const SHORTEST_LEAP = 0.35;

// Poses of a hare during a leap. part: share of the leap. Angles: hind legs, front legs, head,
// ears, tilt of the body. Last number: length of the body.
const LEAP = [
  { part: 0.00, pose: [0.15, 0.10, 0.00, -0.15, -0.05, 0.94] },
  { part: 0.14, pose: [1.10, 0.35, -0.05, -0.45, -0.38, 1.05] },
  { part: 0.40, pose: [1.30, -0.50, -0.10, -0.85, -0.16, 1.13] },
  { part: 0.70, pose: [0.55, -1.05, -0.05, -0.80, 0.12, 1.10] },
  { part: 0.90, pose: [-0.35, -0.55, 0.05, -0.50, 0.24, 0.98] },
  { part: 1.00, pose: [-0.10, -0.10, 0.10, -0.25, 0.08, 0.93] },
];
const pose = new Float32Array(6);       // the pose at the moment

function poseInLeap(part) {
  let next = 1;
  while (next < LEAP.length - 1 && part > LEAP[next].part) {
    next += 1;
  }
  const from = LEAP[next - 1];
  const to = LEAP[next];
  const way = smoothStep(from.part, to.part, part);
  for (let i = 0; i < pose.length; i += 1) {
    pose[i] = between(from.pose[i], to.pose[i], way);
  }
}

/** Puts a hare on its place without a leap: newborns, and those that nobody saw. */
function setDown(hares, i, x, y) {
  hares.isShown[i] = 1;
  hares.fromX[i] = x;
  hares.fromY[i] = y;
  hares.leap[i] = 0;
  hares.shownDirectionX[i] = hares.directionX[i];
  hares.shownDirectionY[i] = hares.directionY[i];
}

/** Lets a hare sit, take off, fly or land. x, y: where the model has it, speed: how many times
    faster its time runs. */
function moveHare(hares, i, x, y, seconds, speed, isYoung) {
  const leapTime = (isYoung ? 0.22 : 0.28) / (1 + 0.04 * (speed - 1));
  if (hares.leap[i] > 0) {
    hares.leap[i] += seconds / leapTime;
    if (hares.leap[i] >= 1) {                     // it lands
      hares.fromX[i] = hares.toX[i];
      hares.fromY[i] = hares.toY[i];
      hares.leap[i] = 0;
      hares.satFor[i] = 0;
    }
    return;
  }

  // It sits. The next leap goes to the place that the model reaches when it lands.
  hares.satFor[i] += seconds;
  const ahead = (leapTime * speed) / STEP_TIME;
  const toX = Math.max(0, Math.min(SIZE, x + (hares.x[i] - hares.lastX[i]) * ahead));
  const toY = Math.max(0, Math.min(SIZE, y + (hares.y[i] - hares.lastY[i]) * ahead));
  const wayX = toX - hares.fromX[i];
  const wayY = toY - hares.fromY[i];
  const way = Math.hypot(wayX, wayY);
  if (way > SHORTEST_LEAP) {
    turnTowards(hares, i, wayX, wayY, seconds, 0.12);
    if (hares.satFor[i] > SIT_TIME / (1 + 0.15 * (speed - 1))) {
      hares.toX[i] = toX;
      hares.toY[i] = toY;
      hares.leap[i] = 0.001;
    }
  }
}

/** The pose during a leap, or the way from landing to rest. */
function poseHare(hares, i) {
  if (hares.leap[i] > 0) {
    poseInLeap(hares.leap[i]);
    return;
  }
  const rest = smoothStep(0, 0.14, hares.satFor[i]);
  const landing = LEAP.at(-1).pose;
  for (let k = 0; k < pose.length; k += 1) {
    const atRest = k === 5 ? 1 : 0;               // all angles 0, normal length
    pose[k] = between(landing[k], atRest, rest);
  }
}

function showHare(model, i, part, seconds, speed, time) {
  const { hares, settings } = model;
  const x = between(hares.lastX[i], hares.x[i], part);
  const y = between(hares.lastY[i], hares.y[i], part);
  const distance = seenDistance(x - HALF, 0, y - HALF);
  if (distance < 0 || hares.isShown[i] === 0) {
    setDown(hares, i, x, y);
  }
  if (distance < 0) {
    return;
  }
  const isYoung = hares.age[i] < settings.hareAdultAge;
  moveHare(hares, i, x, y, seconds, speed, isYoung);

  // Where it is now, and how high
  const leap = hares.leap[i];
  let shownX = hares.fromX[i] - HALF;
  let shownZ = hares.fromY[i] - HALF;
  let height = 0;
  if (leap > 0) {
    const wayX = hares.toX[i] - hares.fromX[i];
    const wayY = hares.toY[i] - hares.fromY[i];
    const highest = Math.min(1.1, 0.1 + 0.2 * Math.hypot(wayX, wayY)) * (isYoung ? 0.75 : 1);
    shownX += leap * wayX;
    shownZ += leap * wayY;
    height = 4 * leap * (1 - leap) * highest;
    turnTowards(hares, i, wayX, wayY, seconds, 0.12);
  }
  const crowd = chooseCrowd(isYoung ? youngHareCrowds : hareCrowds, distance);
  if (crowd !== null) {
    drawHare(model, i, crowd, shownX, shownZ, height, isYoung, seconds, time);
  }
}

function drawHare(model, i, crowd, x, z, height, isYoung, seconds, time) {
  const { hares, settings } = model;
  const id = hares.id[i];
  const action = hares.action[i];
  const copy = crowd.count;
  crowd.count += 1;
  poseHare(hares, i);

  // Eating, it lowers its head. Fear turns its ears back.
  const isEating = action === EATS && hares.leap[i] === 0;
  const isAfraid = action === FLEES || action === HIDES;
  hares.lowered[i] = approach(hares.lowered[i], isEating ? 1 : 0, seconds, 0.2);
  hares.afraid[i] = approach(hares.afraid[i], isAfraid ? 1 : 0, seconds, 0.2);
  const lowered = hares.lowered[i];
  const afraid = hares.afraid[i];
  const chewing = lowered * 0.07 * Math.sin(time * 24 + id);
  const twitch = 0.3 * Math.max(0, Math.sin(time * 1.7 + id * 2.1)) ** 24;

  // Pregnant females get rounder until the birth, hiding hares duck down
  let width = 1;
  if (hares.pregnant[i] > 0) {
    width += 0.12 + 0.3 * (1 - hares.pregnant[i] / settings.harePregnancy);
  }
  const breathing = 1 + 0.012 * Math.sin(time * 6 + id);
  const ducking = action === HIDES ? 1 - 0.2 * afraid : 1;
  const tallness = (2 - pose[5]) * breathing * ducking;       // a long body is a low one

  const sin = hares.shownDirectionX[i];
  const cos = hares.shownDirectionY[i];
  putCopy(crowd, copy, x, floorHeight(x, z) + height, z, sin, cos,
    pose[4] + 0.1 * lowered, width, tallness, pose[5]);
  const motion = crowd.motion.array;
  motion[copy * 4] = pose[0];
  motion[copy * 4 + 1] = pose[1];
  motion[copy * 4 + 2] = pose[2] + 1.12 * lowered + chewing;
  motion[copy * 4 + 3] = pose[3] - 0.75 * afraid - 0.25 * lowered + twitch;
  setMood(crowd, copy, isBlinking(id, time) ? 1 : 0, 0, shadeOf(id));

  const size = (isYoung ? YOUNG_HARE_SIZE : 1) * (1 - 0.35 * height);
  addShadow(x, z, sin, cos, 0.85 * size * width, 1.35 * size);
}

function setMood(crowd, copy, closedEyes, grey, shade) {
  const mood = crowd.mood.array;
  mood[copy * 3] = closedEyes;
  mood[copy * 3 + 1] = grey;
  mood[copy * 3 + 2] = shade;
}


// ----- Lynxes -----

const LYNX_LEG = 0.95;
const YOUNG_LYNX_LEG = 0.36;
const WALK_ANGLE = 0.5;       // so far the legs swing forwards and backwards
const GALLOP_ANGLE = 0.8;
const MOST_STRIDES = 4.2;     // per second, otherwise the legs flicker

/** Follows the place in the model on a smooth path, and counts the steps on the way. */
function moveLynx(lynxes, i, x, y, seconds, speed, leg) {
  const LAG = 0.14;
  const perSecond = speed / STEP_TIME;
  const aheadX = x + (lynxes.x[i] - lynxes.lastX[i]) * perSecond * LAG;
  const aheadY = y + (lynxes.y[i] - lynxes.lastY[i]) * perSecond * LAG;
  const part = 1 - Math.exp(-seconds / LAG);
  const wayX = (aheadX - lynxes.shownX[i]) * part;
  const wayY = (aheadY - lynxes.shownY[i]) * part;
  const way = Math.hypot(wayX, wayY);
  lynxes.shownX[i] += wayX;
  lynxes.shownY[i] += wayY;
  if (seconds === 0) {
    return;
  }

  const pace = approach(lynxes.pace[i], way / seconds, seconds, 0.15);
  lynxes.pace[i] = pace;
  if (pace > 0.4) {
    turnTowards(lynxes, i, wayX, wayY, seconds, 0.3);
  } else {
    turnTowards(lynxes, i, lynxes.directionX[i], lynxes.directionY[i], seconds, 0.4);
  }

  // So long is a stride in which the paws do not slide. onGround: see LYNX_MOVES
  lynxes.gallop[i] = approach(lynxes.gallop[i], pace > 3.4 ? 1 : 0, seconds, 0.4);
  const gallop = lynxes.gallop[i];
  const angle = between(WALK_ANGLE, GALLOP_ANGLE, gallop);
  const onGround = between(0.62, 0.36, gallop);
  const stride = Math.max((2 * leg * Math.sin(angle)) / onGround, pace / MOST_STRIDES);
  lynxes.cycle[i] = (lynxes.cycle[i] + way / stride) % 1;
}

function showLynx(model, i, part, seconds, speed, time) {
  const { lynxes, settings } = model;
  const x = between(lynxes.lastX[i], lynxes.x[i], part);
  const y = between(lynxes.lastY[i], lynxes.y[i], part);
  const distance = seenDistance(x - HALF, 0, y - HALF);
  if (distance < 0 || lynxes.isShown[i] === 0) {
    lynxes.isShown[i] = 1;
    lynxes.shownX[i] = x;
    lynxes.shownY[i] = y;
    lynxes.shownDirectionX[i] = lynxes.directionX[i];
    lynxes.shownDirectionY[i] = lynxes.directionY[i];
  }
  if (distance < 0) {
    return;
  }
  const isYoung = lynxes.age[i] < settings.lynxAdultAge;
  moveLynx(lynxes, i, x, y, seconds, speed, isYoung ? YOUNG_LYNX_LEG : LYNX_LEG);
  const crowd = chooseCrowd(isYoung ? youngLynxCrowds : lynxCrowds, distance);
  if (crowd !== null) {
    drawLynx(model, i, crowd, isYoung, seconds, time);
  }
}

function drawLynx(model, i, crowd, isYoung, seconds, time) {
  const { lynxes, settings } = model;
  const id = lynxes.id[i];
  const copy = crowd.count;
  crowd.count += 1;
  lynxes.lowered[i] = approach(lynxes.lowered[i], lynxes.action[i] === EATS ? 1 : 0, seconds, 0.3);
  const lowered = lynxes.lowered[i];            // while eating

  // Galloping, it flies after the push of the hind legs, and its body stretches
  const cycle = lynxes.cycle[i] * 2 * Math.PI;
  const moving = Math.min(1, lynxes.pace[i] / 1.2);
  const gallop = lynxes.gallop[i] * moving;
  const flight = Math.cos(cycle - 2.6);
  const bounce = gallop * 0.1 * (1 + flight) + 0.015 * moving * Math.cos(2 * cycle);
  const height = bounce * (isYoung ? 0.5 : 1);
  const tilt = -0.12 * gallop * Math.sin(cycle - 0.3) + 0.17 * lowered;
  const length = 1 + 0.05 * gallop * flight;
  const tallness = 1 - 0.2 * lowered + 0.008 * Math.sin(time * 3 + id);
  let width = 1 + 0.06 * lowered;
  if (lynxes.pregnant[i] > 0) {
    width += 0.08 + 0.2 * (1 - lynxes.pregnant[i] / settings.lynxPregnancy);
  }

  const x = lynxes.shownX[i] - HALF;
  const z = lynxes.shownY[i] - HALF;
  const sin = lynxes.shownDirectionX[i];
  const cos = lynxes.shownDirectionY[i];
  putCopy(crowd, copy, x, floorHeight(x, z) + height, z, sin, cos, tilt, width, tallness, length);
  const motion = crowd.motion.array;
  motion[copy * 4] = lynxes.cycle[i];
  motion[copy * 4 + 1] = between(WALK_ANGLE, GALLOP_ANGLE, gallop) * moving;
  motion[copy * 4 + 2] = gallop;
  motion[copy * 4 + 3] = lowered * (1.05 + 0.09 * Math.sin(time * 13))
    + gallop * (0.1 - 0.8 * tilt);

  // After a meal it looks contented
  const isFull = lynxes.sinceMeal[i] < settings.lynxFullTime && lowered < 0.5;
  let closedEyes = isFull ? 0.45 : 0;
  if (isBlinking(id, time)) {
    closedEyes = 1;
  }
  setMood(crowd, copy, closedEyes, 0, shadeOf(id));
  const size = isYoung ? YOUNG_LYNX_SIZE * 0.85 : 1;
  addShadow(x, z, sin, cos, 1.1 * size, 2.3 * size);
}


// ----- Starved animals and skeletons -----

const MEAL_TIME = 1.1;        // after this time only the skeleton of an eaten hare is left
const SINK_TIME = 2;          // so long they need to disappear in the ground

/** Puts a copy on its side. roll: 0 is upright, 1 lies. */
function layCopy(crowd, i, x, y, z, sin, cos, roll) {
  const rollSin = Math.sin((roll * Math.PI) / 2);
  const rollCos = Math.cos((roll * Math.PI) / 2);
  const matrix = crowd.instanceMatrix.array;
  matrix.set([
    cos * rollCos, rollSin, -sin * rollCos, 0,
    -cos * rollSin, rollCos, sin * rollSin, 0,
    sin, 0, cos, 0,
    x, y, z, 1,
  ], i * 16);
}

function showCarcass(carcass, settings, now) {
  const age = now - carcass.time;
  const timeLeft = settings.carcassTime - age;
  const x = carcass.x - HALF;
  const z = carcass.y - HALF;
  const distance = seenDistance(x, 0, z);
  if (distance < 0 || timeLeft <= 0) {
    return;
  }
  const isHare = carcass.species === 'hare';
  const wasEaten = carcass.cause === 'eaten';
  const isBones = wasEaten && age > MEAL_TIME;
  let kind = skeletonCrowds;
  if (!isBones && isHare) {
    kind = carcass.isYoung ? youngHareCrowds : hareCrowds;
  } else if (!isBones) {
    kind = carcass.isYoung ? youngLynxCrowds : lynxCrowds;
  }
  const crowd = chooseCrowd(kind, distance);
  if (crowd === null) {
    return;
  }
  const copy = crowd.count;
  crowd.count += 1;

  const sunk = 0.7 * smoothStep(SINK_TIME, 0, timeLeft);
  const ground = floorHeight(x, z) - sunk;
  if (isBones) {
    const size = carcass.isYoung ? YOUNG_HARE_SIZE : 1;
    putCopy(crowd, copy, x, ground, z, carcass.directionX, carcass.directionY, 0, size, size, size);
    setMood(crowd, copy, 0, 0, 0);
  } else {
    const roll = wasEaten ? 1 : smoothStep(0, 0.6, age);
    const thickness = (isHare ? 0.2 : 0.24) * (carcass.isYoung ? 0.75 : 1);
    layCopy(crowd, copy, x, ground + roll * thickness, z, carcass.directionX, carcass.directionY,
      roll);
    const motion = crowd.motion.array;            // the legs lie relaxed
    motion[copy * 4] = isHare ? 0.5 : 0.1;
    motion[copy * 4 + 1] = isHare ? -0.35 : 0.25;
    motion[copy * 4 + 2] = isHare ? 0.1 : 0;
    motion[copy * 4 + 3] = isHare ? -0.5 : 0.15;
    let grey = smoothStep(0, 2, age);             // starved, shot or died of old age
    if (carcass.cause === 'struck') {
      grey = 2;                                   // black with soot
    } else if (wasEaten) {
      grey = 0;
    }
    setMood(crowd, copy, 1, grey, shadeOf(carcass.id));
  }
}


// ----- All animals -----

/** Draws all animals. seconds: since the last picture, 0 if the time stands still. speed: so many
    times faster runs the time of the model. part: how much of the next step has passed. */
function showAnimals(model, camera, seconds, speed, part, time) {
  lookThrough(camera);
  shadows.count = 0;
  for (const crowd of animalCrowds) {
    crowd.count = 0;
  }
  for (let i = 0; i < model.hares.count; i += 1) {
    showHare(model, i, part, seconds, speed, time);
  }
  for (let i = 0; i < model.lynxes.count; i += 1) {
    showLynx(model, i, part, seconds, speed, time);
  }
  const now = model.time + (part - 1) * STEP_TIME;
  for (const carcass of model.carcasses) {
    showCarcass(carcass, model.settings, now);
  }

  sendToGraphicsCard(shadows.instanceMatrix, shadows.count);
  for (const crowd of animalCrowds) {
    sendToGraphicsCard(crowd.instanceMatrix, crowd.count);
    sendToGraphicsCard(crowd.motion, crowd.count);
    sendToGraphicsCard(crowd.mood, crowd.count);
  }
}
