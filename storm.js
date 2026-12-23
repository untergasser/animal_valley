/*
 * The thunderstorm, an intervention: it gets dark, it rains, and lightning strikes animals. Which
 * ones is decided by the model, see startStorm() in model.js. The beams of light of the god mode
 * are here as well.
 *
 * The whole picture never flashes, because flickering light can cause seizures in some people.
 */
'use strict';

const DARK_FOR = 3.5;         // at least so many seconds, also when the time of the model runs fast
const BOLT_TIME = 0.4;        // so long one sees a flash of lightning
const MOST_BOLTS = 10;        // at the same time

const storm = {
  darkness: 0,                // from 0 to 1
  timeLeft: 0,                // so long it stays dark
  seenUntil: 0,               // the model time up to which strikes have been drawn
  bolts: [],                  // { x, z, timeLeft, sin, cos }
  beams: [],                  // { x, z, size, age, fallTime, lifeTime }
};
const stormRandom = createRandom(9);


// ----- Lightning -----

/** A line that is bright in the middle and gets dark to both sides: added to the picture, this
    looks like glowing. It consists of two crossing bands, so one can see it from everywhere. */
function addGlowingLine(body, points, width) {
  const bright = new THREE.Color('#ffffff');
  const dark = new THREE.Color('#000000');
  const violet = new THREE.Color('#5d55c8');
  for (const [acrossX, acrossZ] of [[1, 0], [0, 1]]) {
    let last = null;
    for (const [x, y, z] of points) {
      const row = [-1, -0.22, 0, 0.22, 1].map((part, i) => body.addPoint(
        x + acrossX * part * width, y, z + acrossZ * part * width, 0, 1, 0,
        [dark, violet, bright, violet, dark][i]));
      if (last !== null) {
        for (let i = 0; i < row.length - 1; i += 1) {
          body.addSquare(last[i], last[i + 1], row[i + 1], row[i]);
        }
      }
      last = row;
    }
  }
}

/** A flash from the ground up to the clouds, with two branches. */
function buildBolt() {
  const body = new Body();
  const trunk = [[0, 0, 0]];
  for (let piece = 1; piece <= 11; piece += 1) {
    const [x, , z] = trunk.at(-1);
    trunk.push([x + 5 * (stormRandom() - 0.5), piece * 7, z + 5 * (stormRandom() - 0.5)]);
  }
  addGlowingLine(body, trunk, 0.9);
  for (const start of [4, 7]) {
    const branch = [trunk[start]];
    for (let piece = 1; piece <= 4; piece += 1) {
      const [x, y, z] = branch.at(-1);
      branch.push([x + 5 * (stormRandom() - 0.2), y - 4, z + 4 * (stormRandom() - 0.5)]);
    }
    addGlowingLine(body, branch, 0.45);
  }
  return body.finish();
}

const GLOWING = { blending: THREE.AdditiveBlending, fog: false, toneMapped: false };
const glowingMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, ...GLOWING,
});
const bolts = addCrowd(buildBolt(), glowingMaterial, MOST_BOLTS);
const strikeLights = addSpots({ color: '#b9c4ff', ...GLOWING }, MOST_BOLTS);

/** Looks for animals that were struck since the last picture. */
function collectStrikes(model) {
  for (let i = model.carcasses.length - 1; i >= 0; i -= 1) {
    const { time, cause, x, y } = model.carcasses[i];
    if (time <= storm.seenUntil) {
      break;                                      // all others are older
    }
    const isSeen = seenDistance(x - HALF, 0, y - HALF) >= 0;
    if (cause === 'struck' && isSeen && storm.bolts.length < MOST_BOLTS) {
      const angle = stormRandom() * 2 * Math.PI;
      storm.bolts.push({
        x: x - HALF, z: y - HALF, timeLeft: BOLT_TIME, sin: Math.sin(angle), cos: Math.cos(angle),
      });
    }
  }
  storm.seenUntil = model.time;
}

/** Each flash gets weaker until it has gone. A bright spot on the ground belongs to it. */
function drawBolts(seconds) {
  const color = new THREE.Color();
  storm.bolts = storm.bolts.filter((bolt) => bolt.timeLeft > seconds);
  storm.bolts.forEach((bolt, i) => {
    bolt.timeLeft -= seconds;
    const { x, z, sin, cos } = bolt;
    color.setScalar(smoothStep(0, 0.6, bolt.timeLeft / BOLT_TIME));
    putCopy(bolts, i, x, floorHeight(x, z), z, sin, cos, 0, 1, 1, 1);
    putCopy(strikeLights, i, x, 0, z, 0, 1, 0, 9, 1, 9);
    bolts.setColorAt(i, color);
    strikeLights.setColorAt(i, color);
  });
  for (const crowd of [bolts, strikeLights]) {
    crowd.count = storm.bolts.length;
    crowd.instanceMatrix.needsUpdate = true;
    crowd.instanceColor.needsUpdate = true;
  }
}


// ----- God mode: a beam of light falls on every animal that comes out of the ground -----

const BEAM_FALLS = 0.5;       // after so many seconds it has reached the ground
const FASTEST_FALL = 0.15;    // also when the time of the model runs fast
const BEAM_STAYS = 0.7;       // so long one still sees it when the animal is out of the ground
const BEAM_FADES = 1;         // so long it gets weaker at the end
const BEAM_HEIGHT = 120;
const BEAM_WIDTH = 1.2;       // from its middle to its side
const MOST_BEAMS = 1000;      // at the same time
const FULL_BEAMS = 120;       // if there are more, they get thinner and weaker

/** Warm white. With twice the light, the screen adds twice as much to the picture. */
const beamColor = (light) => new THREE.Color().setRGB(
  light, 0.96 * light, 0.82 * light, THREE.SRGBColorSpace);

/** An upright band, bright in the middle. It gets dark to both sides and towards the sky. */
function buildBeam() {
  const body = new Body();
  let last = null;
  for (const [height, light] of [[0, 1], [0.1, 0.9], [0.4, 0.6], [1, 0]]) {
    const row = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((side) => body.addPoint(
      side * BEAM_WIDTH, height * BEAM_HEIGHT, 0, 0, 1, 0,
      beamColor(light * (1 - side * side) ** 2)));
    if (last !== null) {
      for (let i = 0; i < row.length - 1; i += 1) {
        body.addSquare(last[i], last[i + 1], row[i + 1], row[i]);
      }
    }
    last = row;
  }
  return body.finish();
}
const beams = addCrowd(buildBeam(), glowingMaterial, MOST_BEAMS);
const beamLights = addSpots(GLOWING, MOST_BEAMS);

// Copies with colors need another program on the graphics card. It is made at the start, otherwise
// the picture would stop for a moment at the first lightning and at the first beam
for (const crowd of [bolts, strikeLights, beams, beamLights]) {
  crowd.setColorAt(0, beamColor(0));
}

/** A beam for each of the last animals in the list, so many as number says. speed: so many times
    faster runs the time of the model. The animals are out sooner then, so the beams hurry. */
function sendBeams(animals, number, speed) {
  const sent = Math.min(number, MOST_BEAMS - storm.beams.length);
  const size = Math.min(1, Math.sqrt(FULL_BEAMS / (storm.beams.length + sent)));
  const fallTime = Math.max(FASTEST_FALL, BEAM_FALLS / speed);
  const lifeTime = RISE_TIME / speed + BEAM_STAYS;
  for (let i = animals.count - sent; i < animals.count; i += 1) {
    const x = animals.x[i] - HALF;
    const z = animals.y[i] - HALF;
    storm.beams.push({ x, z, size, age: 0, fallTime, lifeTime });
  }
}

/** The beams come down, stay for a moment and fade slowly. Every band turns to the camera. Even
    many beams must not make the whole picture flash, see FULL_BEAMS. */
function drawBeams(seconds) {
  storm.beams = storm.beams.filter((beam) => beam.age < beam.lifeTime);
  storm.beams.forEach((beam, i) => {
    beam.age += seconds;
    const { x, z, size, age, fallTime, lifeTime } = beam;
    const fallen = smoothStep(0, fallTime, age);
    const awayX = view.place.x - x;
    const awayZ = view.place.z - z;
    const distance = Math.hypot(awayX, awayZ) || 1;
    const light = size * fallen * smoothStep(0, BEAM_FADES, lifeTime - age)
      * smoothStep(1, 6, distance);               // right before the camera one does not see it
    putCopy(beams, i, x, floorHeight(x, z) - 0.2 + (1 - fallen) * BEAM_HEIGHT, z,
      awayX / distance, awayZ / distance, 0, size, 1, 1);
    beams.setColorAt(i, beamColor(0.45 * light));
    putCopy(beamLights, i, x, 0.3, z, 0, 1, 0, 5 * size, 1, 5 * size);      // above the grass
    beamLights.setColorAt(i, beamColor(0.25 * light * smoothStep(0.8, 1, fallen)));
  });
  for (const crowd of [beams, beamLights]) {
    crowd.count = storm.beams.length;
    if (crowd.count > 0) {
      sendToGraphicsCard(crowd.instanceMatrix, crowd.count);
      sendToGraphicsCard(crowd.instanceColor, crowd.count);
    }
  }
}


// ----- Rain: short lines in a box around the camera that fall and come in again at the top -----

function buildRain() {
  const DROPS = 1500;
  const places = new Float32Array(DROPS * 6);
  const ends = new Float32Array(DROPS * 2);       // 0 and 1: the two ends of a line
  for (let drop = 0; drop < DROPS; drop += 1) {
    const place = [stormRandom(), stormRandom(), stormRandom()];
    places.set([...place, ...place], drop * 6);
    ends[drop * 2 + 1] = 1;
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(places, 3));
  shape.setAttribute('end', new THREE.BufferAttribute(ends, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, gloom },
    vertexShader: `
      attribute float end;
      uniform float time;
      void main() {
        vec3 box = vec3(60.0, 34.0, 60.0);
        vec3 place = position * box - vec3(0.0, 42.0 * time, 0.0);
        place = cameraPosition + mod(place - cameraPosition, box) - 0.5 * box;
        place += end * vec3(0.12, 0.9, 0.05);
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: `
      uniform float gloom;
      void main() {
        gl_FragColor = vec4(0.78, 0.84, 0.9, 0.4 * gloom);
      }`,
  });
  const lines = new THREE.LineSegments(shape, material);
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);
  return lines;
}
const rain = buildRain();


// ----- The whole thunderstorm -----

/** Returns false if there already is one. */
function startStorm(model) {
  if (!model.startStorm()) {
    return false;
  }
  storm.timeLeft = DARK_FOR;
  storm.seenUntil = model.time;
  return true;
}

/** Sunshine at once, for a new start. */
function stopStorm() {
  Object.assign(storm, { darkness: 0, timeLeft: 0, seenUntil: 0, bolts: [], beams: [] });
}

/** seconds: since the last picture, 0 during a pause. */
function showStorm(model, seconds) {
  storm.timeLeft -= seconds;
  if (storm.timeLeft > 0 || model.time < model.stormEnd) {
    storm.darkness = approach(storm.darkness, 1, seconds, 1.2);
  } else {
    storm.darkness = Math.max(0, storm.darkness - 0.45 * seconds);
  }
  if (gloom.value !== storm.darkness) {
    darken(storm.darkness);
  }
  rain.visible = storm.darkness > 0.05;
  rain.material.uniforms.time.value += seconds;
  collectStrikes(model);
  drawBolts(seconds);
  drawBeams(seconds);
}
