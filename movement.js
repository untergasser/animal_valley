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

/** Three crowds for one kind of animal: near the camera, behind that, and far away. most: room for
    so many far away. */
function addAnimalCrowds(build, joints, size, moves, facePicture, most = 8000) {
  const add = (detail, limit) => {
    const shape = build(detail);
    const crowd = addCrowd(shape, createFur(joints, size, moves, facePicture), limit);
    crowd.motion = new THREE.InstancedBufferAttribute(new Float32Array(limit * 4), 4);
    crowd.mood = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
    shape.setAttribute('motion', crowd.motion);
    shape.setAttribute('mood', crowd.mood);
    return crowd;
  };
  return [add(NEAR, 250), add(FAR, 1200), add(TINY, most)];
}

const faces = paintFaces();
const noFace = new THREE.DataTexture(new Uint8Array(4), 1, 1);          // one transparent pixel
noFace.needsUpdate = true;
// So many hares only appear in the device test, see valley.js
const hareCrowds = addAnimalCrowds(
  buildHare, HARE_JOINTS, 1, HARE_MOVES, faces.hare, 32000);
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

/** Copies of a soft spot that lie on the meadow and follow its hills. Their height counts from the
    ground. materialSettings: color and so on for the material. */
function addSpots(materialSettings, limit) {
  const material = new THREE.MeshBasicMaterial({
    map: softSpotPicture, transparent: true, depthWrite: false, ...materialSettings,
  });
  material.onBeforeCompile = (program) => {
    program.uniforms.noisePicture = { value: noisePicture };
    program.uniforms.grassPicture = { value: grassPicture };
    program.vertexShader = program.vertexShader
      .replace('void main() {', MEADOW + 'void main() {')
      .replace('#include <project_vertex>', `
        vec4 onGround = instanceMatrix * vec4(transformed, 1.0);
        onGround.y += floorHeight(onGround.xz) + 0.05;
        vec4 mvPosition = viewMatrix * onGround;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  material.customProgramCacheKey = () => 'spot on the meadow';
  return addCrowd(new THREE.PlaneGeometry(1, 1, 2, 2).rotateX(-Math.PI / 2), material, limit);
}
const shadows = addSpots({ color: '#26331a', opacity: 0.6 }, 40000);

/** A shadow below an animal. sin and cos: its direction, see putCopy(). */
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

/** Notes where the camera is and where it looks, before the animals are drawn. */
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

/** Every new model needs this before its animals can be shown.
    isShown: 1 if the animal has a place in the picture. shownDirection: where it looks there.
    Hares: a leap goes from (fromX, fromY) to (toX, toY); leap is its part from 0 to 1, 0 while
    the hare sits; sittingTime: since it has landed. lowered: its head, while it eats. afraid: its
    ears are turned back. Lynxes: (shownX, shownY) is where it is seen; cycle: the place in the
    cycle of its steps from 0 to 1; pace: its speed; gallop: from 0 (walking) to 1; aside: so far
    it has stepped aside for another lynx, wantedAside: so far it should, see makeRoom(). All of
    them change smoothly, so that nothing jumps. */
function prepareAnimals(model) {
  rememberMore(model.hares, [
    'isShown', 'fromX', 'fromY', 'toX', 'toY', 'leap', 'sittingTime', 'shownDirectionX',
    'shownDirectionY', 'lowered', 'afraid',
  ]);
  rememberMore(model.lynxes, [
    'isShown', 'shownX', 'shownY', 'shownDirectionX', 'shownDirectionY', 'cycle', 'pace',
    'gallop', 'lowered', 'asideX', 'asideY', 'wantedAsideX', 'wantedAsideY',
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

/** An animal of the god mode comes out of the ground, see raiseAnimals() in model.js: how much of
    it is still below, from 1 at first to 0. */
const partInGround = (animals, i) => smoothStep(0, 1, animals.rising[i] / RISE_TIME);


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

// In the model, hares are points: several of them hide at the same place in a bush, and a litter
// is born where its mother sits. In the picture, a hare only comes down where no other one rests.
// Otherwise it takes a free place nearby. The model does not notice.
const HARE_ROOM = 0.3;        // so much room a grown-up hare needs around its middle
const NEXT_PLACE = 0.65;      // so far away is the nearest place beside another hare
const STAYS_WITHIN = 1.5;     // so close to its wanted place, a hare can stay where it sits
const ROOM_CELL = 2;          // the meadow is divided into cells of this size, to find neighbors
const ROOM_CELLS = Math.ceil(SIZE / ROOM_CELL);         // so many in a row
const hareCells = [];         // for every cell the hares that rest in it
for (let cell = 0; cell < ROOM_CELLS * ROOM_CELLS; cell += 1) {
  hareCells.push([]);
}

/** The places that a hare tries around its wanted place: first 6 at the distance NEXT_PLACE, then
    12 at twice the distance. along: how far beyond the wanted place, across: how far to the right
    of its way. Places beside its way come before those on it, and right comes before left: so two
    hares that leap towards each other pass on different sides. */
function listPlacesAround() {
  const places = [];
  const add = (ring, degrees) => {      // the angle counts from the side the hare comes from
    const angle = (degrees * Math.PI) / 180;
    places.push({
      along: -ring * NEXT_PLACE * Math.cos(angle),
      across: ring * NEXT_PLACE * Math.sin(angle),
    });
  };
  for (const degrees of [60, -60, 120, -120, 0, 180]) {
    add(1, degrees);
  }
  for (const degrees of [60, -60, 30, -30, 90, -90, 120, -120, 150, -150, 0, 180]) {
    add(2, degrees);
  }
  return places;
}
const PLACES_AROUND = listPlacesAround();

/** Where a hare rests: where it sits, or where it will come down. */
const restX = (hares, i) => (hares.leap[i] > 0 ? hares.toX[i] : hares.fromX[i]);
const restY = (hares, i) => (hares.leap[i] > 0 ? hares.toY[i] : hares.fromY[i]);

/** The cell in which the place (x, y) lies. */
function cellAt(x, y) {
  const column = Math.max(0, Math.min(ROOM_CELLS - 1, Math.floor(x / ROOM_CELL)));
  const row = Math.max(0, Math.min(ROOM_CELLS - 1, Math.floor(y / ROOM_CELL)));
  return hareCells[row * ROOM_CELLS + column];
}

/** Sorts all hares into the cells, before they move in this picture. */
function noteRestingHares(hares) {
  for (const cell of hareCells) {
    cell.length = 0;
  }
  for (let i = 0; i < hares.count; i += 1) {
    if (hares.isShown[i] === 1) {
      cellAt(restX(hares, i), restY(hares, i)).push(i);
    }
  }
}

/** Is there room for hare i at (x, y)? Not if another hare rests closer than both of them need. */
function hasRoom(model, i, x, y) {
  const { hares } = model;
  const adultAge = model.settings.hareAdultAge;
  const room = HARE_ROOM * (hares.age[i] < adultAge ? YOUNG_HARE_SIZE : 1);
  const reach = room + HARE_ROOM;       // farther away, no other hare is in its way
  const firstColumn = Math.max(0, Math.floor((x - reach) / ROOM_CELL));
  const lastColumn = Math.min(ROOM_CELLS - 1, Math.floor((x + reach) / ROOM_CELL));
  const firstRow = Math.max(0, Math.floor((y - reach) / ROOM_CELL));
  const lastRow = Math.min(ROOM_CELLS - 1, Math.floor((y + reach) / ROOM_CELL));
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      for (const other of hareCells[row * ROOM_CELLS + column]) {
        const otherRoom = HARE_ROOM * (hares.age[other] < adultAge ? YOUNG_HARE_SIZE : 1);
        const distance = Math.hypot(restX(hares, other) - x, restY(hares, other) - y);
        if (other !== i && distance < room + otherRoom) {
          return false;
        }
      }
    }
  }
  return true;
}

/** The nearest free place for hare i around (x, y), where it wants to be, or null. It comes from
    (fromX, fromY). Around a place in a bush, only places in this bush count: there it hides. */
function freePlaceAround(model, i, x, y, fromX, fromY) {
  const { hares } = model;
  let aheadX = x - fromX;
  let aheadY = y - fromY;
  const way = Math.hypot(aheadX, aheadY);
  if (way < 0.01) {                     // it is already there: then ahead is where it looks
    aheadX = hares.directionX[i];
    aheadY = hares.directionY[i];
  } else {
    aheadX /= way;
    aheadY /= way;
  }
  const bush = model.bushAt(x, y);
  for (const { along, across } of PLACES_AROUND) {
    const placeX = x + along * aheadX + across * aheadY;
    const placeY = y + along * aheadY - across * aheadX;
    const isOnMeadow = placeX >= 0 && placeX <= SIZE && placeY >= 0 && placeY <= SIZE;
    if (isOnMeadow && model.bushAt(placeX, placeY) === bush && hasRoom(model, i, placeX, placeY)) {
      return { x: placeX, y: placeY };
    }
  }
  return null;
}

/** Puts a newborn hare on its place without a leap: at (x, y), or beside those that sit there. */
function setDown(model, i, x, y) {
  const { hares } = model;
  let place = { x, y };
  if (!hasRoom(model, i, x, y)) {
    place = freePlaceAround(model, i, x, y, x, y) ?? place;
  }
  hares.isShown[i] = 1;
  hares.fromX[i] = place.x;
  hares.fromY[i] = place.y;
  hares.leap[i] = 0;
  hares.shownDirectionX[i] = hares.directionX[i];
  hares.shownDirectionY[i] = hares.directionY[i];
  cellAt(place.x, place.y).push(i);
}

/** Hare i takes off to (x, y). If another hare rests there, it leaps to the nearest free place.
    A hare that stands in the model has found its place already: it stays where it sits, as long
    as it has room there and is near enough. */
function takeOff(model, i, x, y) {
  const { hares } = model;
  const fromX = hares.fromX[i];
  const fromY = hares.fromY[i];
  let place = { x, y };
  if (!hasRoom(model, i, x, y)) {
    const isStanding = hares.x[i] === hares.lastX[i] && hares.y[i] === hares.lastY[i];
    const isNear = Math.hypot(x - fromX, y - fromY) < STAYS_WITHIN;
    if (isStanding && isNear && hasRoom(model, i, fromX, fromY)) {
      return;
    }
    place = freePlaceAround(model, i, x, y, fromX, fromY);
    if (place === null && isNear) {     // no room anywhere, for example in a full bush
      return;
    }
    place = place ?? { x, y };
  }
  if (Math.hypot(place.x - fromX, place.y - fromY) <= SHORTEST_LEAP) {
    return;
  }
  const oldCell = cellAt(fromX, fromY);           // from now on it rests where it will come down
  const placeInCell = oldCell.indexOf(i);
  if (placeInCell >= 0) {
    oldCell.splice(placeInCell, 1);
  }
  hares.toX[i] = place.x;
  hares.toY[i] = place.y;
  hares.leap[i] = 0.001;
  cellAt(place.x, place.y).push(i);
}

/** Lets a hare sit, take off, fly or land. x, y: where the model has it, speed: how many times
    faster its time runs. */
function moveHare(model, i, x, y, seconds, speed, isYoung) {
  const { hares } = model;
  const leapTime = (isYoung ? 0.22 : 0.28) / (1 + 0.04 * (speed - 1));
  if (hares.leap[i] > 0) {
    hares.leap[i] += seconds / leapTime;
    if (hares.leap[i] >= 1) {                     // it lands
      hares.fromX[i] = hares.toX[i];
      hares.fromY[i] = hares.toY[i];
      hares.leap[i] = 0;
      hares.sittingTime[i] = 0;
    }
    return;
  }

  // It sits. The next leap goes to the place that the model reaches when it lands.
  hares.sittingTime[i] += seconds;
  const ahead = (leapTime * speed) / STEP_TIME;
  const toX = Math.max(0, Math.min(SIZE, x + (hares.x[i] - hares.lastX[i]) * ahead));
  const toY = Math.max(0, Math.min(SIZE, y + (hares.y[i] - hares.lastY[i]) * ahead));
  const wayX = toX - hares.fromX[i];
  const wayY = toY - hares.fromY[i];
  const way = Math.hypot(wayX, wayY);
  if (way > SHORTEST_LEAP) {
    turnTowards(hares, i, wayX, wayY, seconds, 0.12);
    if (hares.sittingTime[i] > SIT_TIME / (1 + 0.15 * (speed - 1))) {
      takeOff(model, i, toX, toY);
    }
  }
}

/** The pose during a leap, or the way from landing to rest. */
function poseHare(hares, i) {
  if (hares.leap[i] > 0) {
    poseInLeap(hares.leap[i]);
    return;
  }
  const rest = smoothStep(0, 0.14, hares.sittingTime[i]);
  const landing = LEAP.at(-1).pose;
  for (let k = 0; k < pose.length; k += 1) {
    const atRest = k === 5 ? 1 : 0;               // all angles 0, normal length
    pose[k] = between(landing[k], atRest, rest);
  }
}

/** Moves hare i and shows it, if the camera sees it. part: how much of the next step of the model
    has passed, so that it moves smoothly between two steps. */
function showHare(model, i, part, seconds, speed, time) {
  const { hares, settings } = model;
  const x = between(hares.lastX[i], hares.x[i], part);
  const y = between(hares.lastY[i], hares.y[i], part);
  const isYoung = hares.age[i] < settings.hareAdultAge;
  if (hares.isShown[i] === 0) {
    setDown(model, i, x, y);
  }
  moveHare(model, i, x, y, seconds, speed, isYoung);    // also unseen, it needs its room
  const distance = seenDistance(x - HALF, 0, y - HALF);
  if (distance < 0) {
    return;
  }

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

/** Puts copy number crowd.count of the body at its place, with pose, mood and shadow. */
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
  const inGround = partInGround(hares, i);
  const sunk = inGround * (isYoung ? 0.75 : 1.15);
  putCopy(crowd, copy, x, floorHeight(x, z) + height - sunk, z, sin, cos,
    pose[4] + 0.1 * lowered, width, tallness, pose[5]);
  const motion = crowd.motion.array;
  motion[copy * 4] = pose[0];
  motion[copy * 4 + 1] = pose[1];
  motion[copy * 4 + 2] = pose[2] + 1.12 * lowered + chewing;
  motion[copy * 4 + 3] = pose[3] - 0.75 * afraid - 0.25 * lowered + twitch;
  setMood(crowd, copy, isBlinking(id, time) ? 1 : 0, 0, shadeOf(id));

  const size = (isYoung ? YOUNG_HARE_SIZE : 1) * (1 - 0.35 * height) * (1 - inGround);
  addShadow(x, z, sin, cos, 0.85 * size * width, 1.35 * size);
}

/** closedEyes: from 0 to 1. grey: 1 for starved animals, 2 for black ones with soot. shade: from
    -1 (darker) to 1 (lighter). See JOINTS in animals.js. */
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

// In the model, animals are points, and two lynxes can run through each other: a pair after its
// meeting, or a mother and her newborn. In the picture they step aside. The model does not notice.
const HALF_SPINE = 0.7;       // a lynx seen from above: a line of twice this length,
const HALF_WIDTH = 0.45;      // and the body reaches so far around it, with some air
const FADING = 1.5;           // so far before and behind another lynx it steps aside, at least,
const FADING_TIME = 0.5;      // or as far as both together run in this time
const FARTHEST_MEETING = 9;   // lynxes farther apart do not have to make room
const ASIDE_TIME = 0.12;      // seconds in front of the screen for a step aside
const MOST_ASIDE = 1.6;       // farther away from its place in the model, no lynx is shown
const NEWBORN_AGE = 1.5;      // so long a newborn makes room alone, its mother walks on

/** How far the body of lynx i reaches in the direction (x, y), which is 1 long: the most if it
    looks there, the least if it stands across. */
function reachOfBody(lynxes, i, x, y, adultAge) {
  const size = lynxes.age[i] < adultAge ? YOUNG_LYNX_SIZE : 1;
  const ahead = Math.abs(lynxes.directionX[i] * x + lynxes.directionY[i] * y);
  return size * (HALF_SPINE * ahead + HALF_WIDTH);
}

/** Lynx i is at (awayX, awayY), seen from lynx j. If their bodies would touch, each one steps
    aside by half of what is missing. Only a newborn does it alone. */
function makeRoomForTwo(lynxes, i, j, awayX, awayY, adultAge) {
  // The direction in which lynx i passes lynx j, 1 long, and how fast: lengths per second
  let passX = (lynxes.x[i] - lynxes.lastX[i] - lynxes.x[j] + lynxes.lastX[j]) / STEP_TIME;
  let passY = (lynxes.y[i] - lynxes.lastY[i] - lynxes.y[j] + lynxes.lastY[j]) / STEP_TIME;
  let speed = Math.hypot(passX, passY);
  if (speed < 0.5) {
    // They stand or walk together and do not pass: then they move straight apart. At the same
    // place, lynx i moves to its side.
    const distance = Math.hypot(awayX, awayY);
    passX = awayY;
    passY = -awayX;
    if (distance < 0.01) {
      passX = lynxes.directionX[i];
      passY = lynxes.directionY[i];
    }
    speed = 0;
  }
  const length = Math.hypot(passX, passY) || 1;
  passX /= length;
  passY /= length;

  // along: how far lynx i is ahead in this direction. beside: how far to the left of it
  const along = awayX * passX + awayY * passY;
  const beside = awayY * passX - awayX * passY;
  const touching = reachOfBody(lynxes, i, passX, passY, adultAge)
    + reachOfBody(lynxes, j, passX, passY, adultAge);
  const fading = Math.max(FADING, speed * FADING_TIME);
  const closeness = 1 - smoothStep(touching, touching + fading, Math.abs(along));
  const needed = closeness * (reachOfBody(lynxes, i, -passY, passX, adultAge)
    + reachOfBody(lynxes, j, -passY, passX, adultAge));
  if (Math.abs(beside) >= needed) {
    return;
  }

  // They keep the side on which one already sees them, otherwise they would cross in the picture.
  // Lynxes that run straight towards each other are on no side yet: then lynx i goes left.
  let side = 1;
  if (beside < -0.05) {
    side = -1;
  }
  if (lynxes.isShown[i] === 1 && lynxes.isShown[j] === 1) {
    const shownBeside = (lynxes.shownY[i] - lynxes.shownY[j]) * passX
      - (lynxes.shownX[i] - lynxes.shownX[j]) * passY;
    if (Math.abs(shownBeside) > 0.1) {
      side = Math.sign(shownBeside);
    }
  }
  const shift = side * needed - beside;
  let shareOfI = 0.5;
  if (lynxes.age[i] < NEWBORN_AGE && lynxes.age[j] >= NEWBORN_AGE) {
    shareOfI = 1;
  } else if (lynxes.age[j] < NEWBORN_AGE && lynxes.age[i] >= NEWBORN_AGE) {
    shareOfI = 0;
  }
  lynxes.wantedAsideX[i] -= shareOfI * shift * passY;
  lynxes.wantedAsideY[i] += shareOfI * shift * passX;
  lynxes.wantedAsideX[j] += (1 - shareOfI) * shift * passY;
  lynxes.wantedAsideY[j] -= (1 - shareOfI) * shift * passX;
}

/** Notes for every lynx how far it should step aside, so that no two of them run through each
    other. part: how much of the next step of the model has passed. */
function makeRoom(model, part) {
  const { lynxes } = model;
  const adultAge = model.settings.lynxAdultAge;
  lynxes.wantedAsideX.fill(0, 0, lynxes.count);
  lynxes.wantedAsideY.fill(0, 0, lynxes.count);
  for (let i = 0; i < lynxes.count; i += 1) {
    const x = between(lynxes.lastX[i], lynxes.x[i], part);
    const y = between(lynxes.lastY[i], lynxes.y[i], part);
    for (let j = i + 1; j < lynxes.count; j += 1) {
      const awayX = x - between(lynxes.lastX[j], lynxes.x[j], part);
      const awayY = y - between(lynxes.lastY[j], lynxes.y[j], part);
      if (Math.abs(awayX) < FARTHEST_MEETING && Math.abs(awayY) < FARTHEST_MEETING) {
        makeRoomForTwo(lynxes, i, j, awayX, awayY, adultAge);
      }
    }
  }
  for (let i = 0; i < lynxes.count; i += 1) {     // several neighbors can add up to too much
    const aside = Math.hypot(lynxes.wantedAsideX[i], lynxes.wantedAsideY[i]);
    if (aside > MOST_ASIDE) {
      lynxes.wantedAsideX[i] *= MOST_ASIDE / aside;
      lynxes.wantedAsideY[i] *= MOST_ASIDE / aside;
    }
  }
}

/** Follows the place in the model on a smooth path, and counts the steps on the way. x, y: where
    the model has it. */
function moveLynx(lynxes, i, x, y, seconds, speed, leg) {
  const LAG = 0.14;
  const perSecond = speed / STEP_TIME;
  lynxes.asideX[i] = approach(lynxes.asideX[i], lynxes.wantedAsideX[i], seconds, ASIDE_TIME);
  lynxes.asideY[i] = approach(lynxes.asideY[i], lynxes.wantedAsideY[i], seconds, ASIDE_TIME);
  const aheadX = x + lynxes.asideX[i] + (lynxes.x[i] - lynxes.lastX[i]) * perSecond * LAG;
  const aheadY = y + lynxes.asideY[i] + (lynxes.y[i] - lynxes.lastY[i]) * perSecond * LAG;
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
  // It looks where it runs. If it stands in the model and only steps aside, it does not turn.
  const isOnItsWay = lynxes.x[i] !== lynxes.lastX[i] || lynxes.y[i] !== lynxes.lastY[i];
  if (pace > 0.4 && isOnItsWay) {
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

/** Shows lynx i, if the camera sees it. See showHare(). */
function showLynx(model, i, part, seconds, speed, time) {
  const { lynxes, settings } = model;
  const x = between(lynxes.lastX[i], lynxes.x[i], part);
  const y = between(lynxes.lastY[i], lynxes.y[i], part);
  const distance = seenDistance(x - HALF, 0, y - HALF);
  if (distance < 0 || lynxes.isShown[i] === 0) {
    lynxes.isShown[i] = 1;
    lynxes.asideX[i] = lynxes.wantedAsideX[i];
    lynxes.asideY[i] = lynxes.wantedAsideY[i];
    lynxes.shownX[i] = x + lynxes.asideX[i];
    lynxes.shownY[i] = y + lynxes.asideY[i];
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

/** Puts copy number crowd.count of the body at its place, with steps, mood and shadow. */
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
  const inGround = partInGround(lynxes, i);
  const sunk = inGround * (isYoung ? 1.25 : 2.2);
  putCopy(crowd, copy, x, floorHeight(x, z) + height - sunk, z, sin, cos, tilt, width, tallness,
    length);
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
  const size = (isYoung ? YOUNG_LYNX_SIZE * 0.85 : 1) * (1 - inGround);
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

/** A dead animal lies on its side and turns grey, an eaten hare becomes a skeleton. At the end,
    both sink into the ground. now: the time of the model in this picture. */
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
  let crowdsOfKind = skeletonCrowds;
  if (!isBones && isHare) {
    crowdsOfKind = carcass.isYoung ? youngHareCrowds : hareCrowds;
  } else if (!isBones) {
    crowdsOfKind = carcass.isYoung ? youngLynxCrowds : lynxCrowds;
  }
  const crowd = chooseCrowd(crowdsOfKind, distance);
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
  noteRestingHares(model.hares);
  for (let i = 0; i < model.hares.count; i += 1) {
    showHare(model, i, part, seconds, speed, time);
  }
  makeRoom(model, part);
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
