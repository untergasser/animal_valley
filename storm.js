/*
 * The thunderstorm, an intervention: it gets dark, it rains, and lightning strikes animals. Which
 * ones is decided by the model, see startStorm() in model.js.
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
const bolts = addCrowd(buildBolt(), new THREE.MeshBasicMaterial({
  vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, ...GLOWING,
}), MOST_BOLTS);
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
    if (crowd.instanceColor !== null) {
      crowd.instanceColor.needsUpdate = true;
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
  Object.assign(storm, { darkness: 0, timeLeft: 0, seenUntil: 0, bolts: [] });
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
}
