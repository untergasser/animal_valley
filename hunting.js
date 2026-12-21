/*
 * The hunting mode, an intervention: whoever taps an animal shoots it. It has to be switched on in
 * the settings first. Hunters that shoot so many animals per minute are in model.js.
 *
 * Shot animals look like starved ones. There is no weapon and no blood.
 */
'use strict';

const TAP_LENGTH = 8;         // pixels. If the finger moves farther, it turns the view
const SMALLEST_TARGET = { mouse: 16, other: 26 };           // pixels around an animal far away
const SHOT_TIME = 400;        // ms for which one sees the ring around a shot

// The bodies: so high is their middle, and so far away from it a shot still hits
const TARGETS = {
  hare: { middle: 0.4, radius: 0.7 },
  lynx: { middle: 0.8, radius: 1.2 },
};

const hunting = {
  isOn: false,
  fingers: new Map(),         // those on the valley at the moment: where they were put down
  isGesture: false,           // two fingers move or zoom the view and do not shoot
};

/** Where an animal is seen at the moment. A hare may be in the middle of a leap. */
function seenPlace(species, animals, i) {
  if (species === 'lynx') {
    return { x: animals.shownX[i], y: animals.shownY[i] };
  }
  const { fromX, fromY, toX, toY, leap } = animals;
  return {
    x: between(fromX[i], toX[i], leap[i]),
    y: between(fromY[i], toY[i], leap[i]),
  };
}

/** The animal that is hit by a shot at this place of the window, or null. smallest: so many pixels
    around its middle always count, because fingers are thick and far animals are tiny. */
function findTarget(model, camera, clientX, clientY, smallest) {
  const pixelsPerLength = window.innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
  let best = null;
  let smallestMiss = 1;                 // 0 is the middle of the body, 1 its edge
  for (const [species, animals] of [['hare', model.hares], ['lynx', model.lynxes]]) {
    const { middle, radius } = TARGETS[species];
    for (let i = 0; i < animals.count; i += 1) {
      const place = seenPlace(species, animals, i);
      const x = place.x - HALF;
      const z = place.y - HALF;
      const distance = seenDistance(x, 0, z);
      if (distance < 0 || animals.isHidden[i]) {            // in a bush, nobody finds it
        continue;
      }
      const point = new THREE.Vector3(x, floorHeight(x, z) + middle, z).project(camera);
      const awayX = ((point.x + 1) / 2) * window.innerWidth - clientX;
      const awayY = ((1 - point.y) / 2) * window.innerHeight - clientY;
      const reach = Math.max(smallest, (radius * pixelsPerLength) / distance);
      const miss = Math.hypot(awayX, awayY) / reach;
      if (miss < smallestMiss && point.z < 1) {             // z > 1: behind the camera
        smallestMiss = miss;
        best = { animals, i, place };
      }
    }
  }
  return best;
}

/** Shows a ring where the shot went, a colored one if it has hit. */
function markShot(clientX, clientY, hasHit) {
  const ring = document.createElement('i');
  ring.className = hasHit ? 'shot hit' : 'shot';
  ring.style.left = clientX + 'px';
  ring.style.top = clientY + 'px';
  document.body.append(ring);
  setTimeout(() => ring.remove(), SHOT_TIME);
}

/** A shot where the finger or the mouse has tapped. Hits the nearest animal, if any. */
function shootAt(model, camera, event) {
  const smallest = SMALLEST_TARGET[event.pointerType] ?? SMALLEST_TARGET.other;
  const target = findTarget(model, camera, event.clientX, event.clientY, smallest);
  markShot(event.clientX, event.clientY, target !== null);
  if (target !== null) {
    const { animals, i, place } = target;
    model.shoot(animals, i);
    Object.assign(model.carcasses.at(-1), place);           // it falls where one has seen it
    model.removeDead();
  }
}

/** getAim() returns what is hunted, { model, camera }, or null if nobody can shoot now. */
function listenToShots(valley, getAim) {
  const { fingers } = hunting;
  valley.addEventListener('pointerdown', (event) => {
    if (event.button === 0) {
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      hunting.isGesture = hunting.isGesture || fingers.size > 1;
    }
  });
  valley.addEventListener('pointerup', (event) => {
    const start = fingers.get(event.pointerId);
    fingers.delete(event.pointerId);
    const isTap = start !== undefined && !hunting.isGesture
      && Math.hypot(event.clientX - start.x, event.clientY - start.y) < TAP_LENGTH;
    hunting.isGesture = hunting.isGesture && fingers.size > 0;
    const aim = getAim();
    if (isTap && hunting.isOn && aim !== null) {
      shootAt(aim.model, aim.camera, event);
    }
  });
  valley.addEventListener('pointercancel', (event) => {
    fingers.delete(event.pointerId);
    hunting.isGesture = hunting.isGesture && fingers.size > 0;
  });
}
