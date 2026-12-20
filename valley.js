/*
 * The page: landscape, animals, time, curves, settings and device test.
 *
 * The calculation is in model.js, the bodies of the animals are in animals.js, the languages in
 * translations.js. THREE is Three.js, a library for 3D graphics, see three.js.
 *
 * In the valley, x goes to the right, z towards the camera and y up. The model has its corner
 * at 0, the drawing has its center there: that is why HALF is subtracted so often.
 */
'use strict';

const byId = (id) => document.getElementById(id);

/** Shows a button as pressed or not. */
function setPressed(button, isPressed) {
  button.setAttribute('aria-pressed', isPressed ? 'true' : 'false');
}

const SIZE = DEFAULTS.size;   // the landscape is made for a valley of this size
const HALF = SIZE / 2;

let model = null;             // the valley that is shown, see model.js
let changes = {};             // settings that differ from DEFAULTS
let seed = 1;                 // another seed gives another run
let speed = 10;               // days per second
let isRunning = false;        // does the time run?
let isHalted = false;         // for tests: isHalted = true in the console stops the pictures


// ----- Scene: camera and light -----

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: byId('view'),
    antialias: true,
    powerPreference: 'high-performance',
  });
} catch (error) {
  byId('date').dataset.text = 'This device does not support WebGL. The 3D view needs it.';
  translatePage();
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const SKY_COLOR = new THREE.Color('#b9d3dc');
const scene = new THREE.Scene();
scene.background = SKY_COLOR;
scene.fog = new THREE.Fog(SKY_COLOR, 90, 260);

const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
camera.position.set(6, 21, 60);

// Turning and zooming with mouse or fingers
const orbit = new THREE.OrbitControls(camera, byId('view'));
orbit.target.set(0, 5, 0);
orbit.maxPolarAngle = 1.45;   // not below the ground
orbit.minDistance = 5;
orbit.maxDistance = 95;
orbit.enableDamping = true;
orbit.saveState();            // the reset comes back to this view

scene.add(new THREE.HemisphereLight('#e8f3f7', '#6b6a45', 1.9));
const sun = new THREE.DirectionalLight('#fff0d2', 2.6);
sun.position.set(-50, 45, 25);
scene.add(sun);

const edgyMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const smoothMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });


// ----- Landscape -----

/** Irregular waves, for mountains and their colors. */
function waves(x, z) {
  return Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17)
    + 0.5 * Math.sin(x * 0.47 + z * 0.39)
    + 0.25 * Math.sin(x * 0.9 - z * 1.1);
}

/** Height of the valley floor, which is slightly wavy. */
function floorHeight(x, z) {
  return 0.35 * Math.sin(x * 0.13) * Math.cos(z * 0.11) + 0.22 * Math.sin(x * 0.31 + z * 0.23);
}

/** Height of the whole landscape: the floor and around it the mountains. */
function landscapeHeight(x, z) {
  const outsideX = Math.max(0, Math.abs(x) - HALF);
  const outsideZ = Math.max(0, Math.abs(z) - HALF);
  const distance = Math.max(0, Math.hypot(outsideX, outsideZ) - 0.5);       // from the valley

  // From 0 at the valley to 1 in the mountains, without an edge at either end
  const part = Math.min(1, distance / 48);
  const rise = part * part * (3 - 2 * part);

  let lowering = 1;
  if (z < 0) {
    lowering -= 0.62 * Math.exp(-(((x - 14) / 11) ** 2));                   // pass in the north
  } else {
    lowering -= 0.45 * Math.min(1, z / HALF);                  // lower in front of the camera
  }
  const mountains = 30 + 9 * waves(x * 0.8, z * 0.8)
    + 5 * Math.abs(waves(x * 2.3 + 5, z * 2.1));
  const rocks = 0.9 * Math.min(1, distance / 8) * Math.abs(waves(x * 2, z * 2));
  return floorHeight(x, z) + rise * mountains * lowering + rocks;
}

function slopeColor(height) {
  if (height > 25) {
    return '#f6fafb';         // snow
  }
  if (height > 17) {
    return '#8d8f92';         // rock
  }
  if (height > 12) {
    return '#78796f';
  }
  if (height > 6) {
    return '#5c6f4c';
  }
  return '#748447';           // meadow
}

function buildMountains() {
  const shape = new THREE.PlaneGeometry(250, 250, 124, 124).rotateX(-Math.PI / 2).toNonIndexed();
  const corners = shape.attributes.position;
  for (let i = 0; i < corners.count; i += 1) {
    const x = corners.getX(i);
    const z = corners.getZ(i);
    const isInValley = Math.abs(x) < HALF && Math.abs(z) < HALF;
    corners.setY(i, isInValley ? -2 : landscapeHeight(x, z));       // -2: hidden by the floor
  }

  // Every triangle has one color, which depends on its height
  const colors = new Float32Array(corners.count * 3);
  for (let i = 0; i < corners.count; i += 3) {
    const height = (corners.getY(i) + corners.getY(i + 1) + corners.getY(i + 2)) / 3;
    const variation = 2.5 * waves(corners.getX(i), corners.getZ(i));
    const color = new THREE.Color(slopeColor(height + variation));
    for (let corner = i; corner < i + 3; corner += 1) {
      colors.set([color.r, color.g, color.b], corner * 3);
    }
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  scene.add(new THREE.Mesh(shape, edgyMaterial));
}

// The floor is covered by a picture with one pixel per square: red, green, blue, opacity
const floorPixels = new Uint8Array(SIZE * SIZE * 4);
const floorPicture = new THREE.DataTexture(floorPixels, SIZE, SIZE, THREE.RGBAFormat);
floorPicture.magFilter = THREE.LinearFilter;
floorPicture.minFilter = THREE.LinearFilter;
floorPicture.colorSpace = THREE.SRGBColorSpace;

function buildFloor() {
  const shape = new THREE.PlaneGeometry(SIZE + 1.5, SIZE + 1.5, 60, 60).rotateX(-Math.PI / 2);
  const corners = shape.attributes.position;
  const placesInPicture = shape.attributes.uv;
  for (let i = 0; i < corners.count; i += 1) {
    const x = corners.getX(i);
    const z = corners.getZ(i);
    corners.setY(i, floorHeight(x, z));
    placesInPicture.setXY(i, (x + HALF) / SIZE, (z + HALF) / SIZE);
  }
  shape.computeVertexNormals();
  scene.add(new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ map: floorPicture })));
}

/** Green where many plants stand, yellowish brown where the hares have eaten them. */
function colorFloor() {
  for (let square = 0; square < SIZE * SIZE; square += 1) {
    const plants = model.plants[square];
    const pixel = square * 4;
    floorPixels[pixel] = 190 - 92 * plants;
    floorPixels[pixel + 1] = 160 - 14 * plants;
    floorPixels[pixel + 2] = 92 - 34 * plants;
    floorPixels[pixel + 3] = 255;
  }
  floorPicture.needsUpdate = true;
}


// ----- Crowds: many copies of one body, drawn in one go -----

/** limit: room for so many copies. count says how many of them are drawn. */
function addCrowd(body, material, limit) {
  const crowd = new THREE.InstancedMesh(body, material, limit);
  crowd.count = 0;
  crowd.frustumCulled = false;
  crowd.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(crowd);
  return crowd;
}

const roomIn = (crowd) => crowd.instanceMatrix.count;

/** Puts copy number i at (x, y, z). The other numbers say where its side, its top and its front
    point to, and how long they are. The graphics card needs them as a matrix of 16 numbers. */
function setMatrix(crowd, i, sideX, sideY, sideZ, topX, topY, topZ, frontX, frontY, frontZ,
  x, y, z) {
  const matrix = crowd.instanceMatrix.array;
  const start = i * 16;
  matrix[start] = sideX;
  matrix[start + 1] = sideY;
  matrix[start + 2] = sideZ;
  matrix[start + 3] = 0;
  matrix[start + 4] = topX;
  matrix[start + 5] = topY;
  matrix[start + 6] = topZ;
  matrix[start + 7] = 0;
  matrix[start + 8] = frontX;
  matrix[start + 9] = frontY;
  matrix[start + 10] = frontZ;
  matrix[start + 11] = 0;
  matrix[start + 12] = x;
  matrix[start + 13] = y;
  matrix[start + 14] = z;
  matrix[start + 15] = 1;
}

/** Puts a copy upright. sin and cos belong to the direction in which it looks. */
function putUpright(crowd, i, x, y, z, sin, cos, width, height, length) {
  setMatrix(crowd, i, cos * width, 0, -sin * width, 0, height, 0, sin * length, 0, cos * length,
    x, y, z);
}

/** Lays a copy on its side. */
function layDown(crowd, i, x, y, z, sin, cos, size) {
  setMatrix(crowd, i, 0, size, 0, -cos * size, 0, sin * size, sin * size, 0, cos * size, x, y, z);
}


// ----- Trees and bushes -----

/** Spruces on the slopes and a few in the valley. They always stand at the same places. */
function plantTrees() {
  const TREES = 820;
  const trees = addCrowd(buildSpruce(), edgyMaterial, TREES);
  let state = 1;
  const chance = () => {      // the next random number between 0 and 1, not those of the model
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };

  while (trees.count < TREES) {
    const x = (chance() - 0.5) * 130;
    const z = (chance() - 0.5) * 130;
    const y = landscapeHeight(x, z);
    const isInValley = Math.abs(x) < HALF + 0.5 && Math.abs(z) < HALF + 0.5;
    const blocksView = z > HALF + 5 && Math.abs(x) < 22;
    let isGoodPlace = y <= 15 && !blocksView;
    if (isInValley) {
      isGoodPlace = chance() <= 0.05;
    }
    if (isGoodPlace) {
      const size = 0.9 + chance() * 0.9;
      const direction = chance() * 6.3;
      const height = size * (1 + chance() * 0.4);
      putUpright(trees, trees.count, x, y - 0.1, z, Math.sin(direction), Math.cos(direction),
        size, height, size);
      trees.count += 1;
    }
  }
}

const bushes = addCrowd(buildBush(), edgyMaterial, SIZE * SIZE);

/** Puts the bushes on the squares where the model has them. */
function plantBushes() {
  let planted = 0;
  for (let square = 0; square < SIZE * SIZE; square += 1) {
    if (!model.hasBush[square]) {
      continue;
    }
    const x = (square % SIZE) - HALF + 0.5;
    const z = Math.floor(square / SIZE) - HALF + 0.5;
    const size = 0.8 + ((square * 7919) % 100) / 220;
    const direction = square * 2.4;
    putUpright(bushes, planted, x, floorHeight(x, z), z, Math.sin(direction), Math.cos(direction),
      size, size, size);
    planted += 1;
  }
  bushes.count = planted;
  bushes.instanceMatrix.needsUpdate = true;
}


// ----- Animals -----

const deadMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#8b8580' });

/** Everything that is needed to draw one species. The limits: so many can be drawn. */
function addSpecies(size, adultBody, youngBody, limit, deadLimit) {
  return {
    size,
    adults: addCrowd(adultBody, smoothMaterial, limit),
    young: addCrowd(youngBody, smoothMaterial, limit),
    deadAdults: addCrowd(adultBody, deadMaterial, deadLimit),
    deadYoung: addCrowd(youngBody, deadMaterial, deadLimit),
  };
}
const hareCrowds = addSpecies(0.8, buildHare(), buildYoungHare(), 20000, 6000);
const lynxCrowds = addSpecies(1, buildLynx(), buildYoungLynx(), 2500, 800);

const shadows = addCrowd(
  new THREE.CircleGeometry(0.34, 8).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: '#1c2a17', transparent: true, opacity: 0.28, depthWrite: false,
  }),
  22500,
);

/** A value on the way from last to now; part goes from 0 to 1. */
const between = (last, now, part) => last + (now - last) * part;

/** Draws the living animals of one species, part of a day after their last step. */
function drawLiving(animals, crowds, adultAge, part, hopHeight) {
  const { size, adults, young } = crowds;
  const roomForAdults = roomIn(adults);
  const roomForYoung = roomIn(young);
  const roomForShadows = roomIn(shadows);
  const time = model.day + part;
  let adultCount = 0;
  let youngCount = 0;
  let shadowCount = shadows.count;      // the other species may already have some
  for (let i = 0; i < animals.count; i += 1) {
    const x = between(animals.lastX[i], animals.x[i], part) - HALF;
    const z = between(animals.lastY[i], animals.y[i], part) - HALF;
    const y = floorHeight(x, z);

    // It looks where it goes. Newborns have not gone anywhere yet, they look anywhere.
    let sin = between(animals.lastStepX[i], animals.stepX[i], part);
    let cos = between(animals.lastStepY[i], animals.stepY[i], part);
    const length = Math.hypot(sin, cos);
    if (length > 1e-6) {
      sin /= length;
      cos /= length;
    } else {
      sin = Math.sin(animals.id[i]);
      cos = Math.cos(animals.id[i]);
    }

    let hop = 0;
    if (hopHeight > 0 && !animals.isHidden[i]) {
      hop = Math.abs(Math.sin(time * 9 + animals.id[i])) * hopHeight;
    }
    const isYoung = animals.age[i] < adultAge;
    if (isYoung && youngCount < roomForYoung) {
      putUpright(young, youngCount, x, y + hop * 0.7, z, sin, cos, size, size, size);
      youngCount += 1;
    } else if (!isYoung && adultCount < roomForAdults) {
      const isPregnant = animals.pregnant[i] > 0;              // pregnant females are rounder
      const width = isPregnant ? size * 1.4 : size;
      const height = isPregnant ? size * 1.06 : size;
      putUpright(adults, adultCount, x, y + hop, z, sin, cos, width, height, size);
      adultCount += 1;
    }

    if (shadowCount < roomForShadows) {
      const shadow = size * (isYoung ? 0.7 : 1) * (hopHeight > 0 ? 1 : 1.6);
      putUpright(shadows, shadowCount, x, y + 0.04, z, sin, cos, shadow, 1, shadow * 1.4);
      shadowCount += 1;
    }
  }
  adults.count = adultCount;
  young.count = youngCount;
  shadows.count = shadowCount;
  adults.instanceMatrix.needsUpdate = true;
  young.instanceMatrix.needsUpdate = true;
}

/** Draws the starved animals. They lie on their side and shrink before they disappear. */
function drawCarcasses() {
  const crowds = [
    hareCrowds.deadAdults, hareCrowds.deadYoung, lynxCrowds.deadAdults, lynxCrowds.deadYoung,
  ];
  for (const crowd of crowds) {
    crowd.count = 0;
    crowd.instanceMatrix.needsUpdate = true;
  }
  for (const carcass of model.carcasses) {
    const species = carcass.species === 'hare' ? hareCrowds : lynxCrowds;
    const crowd = carcass.isYoung ? species.deadYoung : species.deadAdults;
    if (crowd.count >= roomIn(crowd)) {
      continue;
    }
    const timeLeft = 1 - (model.day - carcass.day) / (model.settings.carcassDays + 1);
    const size = species.size * Math.min(1, 0.35 + timeLeft * 3);
    const length = Math.hypot(carcass.stepX, carcass.stepY) || 1;
    const x = carcass.x - HALF;
    const z = carcass.y - HALF;
    layDown(crowd, crowd.count, x, floorHeight(x, z) + 0.16 * size, z,
      carcass.stepX / length, carcass.stepY / length, size);
    crowd.count += 1;
  }
}

function drawAnimals(part) {
  const { hareAdultAge, lynxAdultAge } = model.settings;
  const hopHeight = speed <= 10 ? 0.22 : 0;        // when time runs faster, hops only flicker
  shadows.count = 0;
  drawLiving(model.hares, hareCrowds, hareAdultAge, part, hopHeight);
  drawLiving(model.lynxes, lynxCrowds, lynxAdultAge, part, 0);
  shadows.instanceMatrix.needsUpdate = true;
  drawCarcasses();
}


// ----- Time -----

const READING_EVERY = 10;     // days between two points of the curves
let readings = [];            // the points: { day, hares, lynxes }
let partOfDay = 0;            // so much of the next day has passed, from 0 to 1
let extinction = null;        // the first species that has died out: { isLynx, years }
let lastFrame = 0;            // time of the last picture in ms
let frameNumber = 0;

function addReading() {
  readings.push({
    day: model.day, hares: model.hares.count, lynxes: model.lynxes.count,
  });
}

/** Starts again with the chosen settings. The same seed gives the same run. */
function restart() {
  model = new Model(changes, seed);
  readings = [];
  addReading();
  partOfDay = 0;
  extinction = null;
  byId('message').hidden = true;
  plantBushes();
  colorFloor();
  showNumbers();
  drawChart();
}

/** Calculates so many days, but fewer if that takes too long for a smooth picture. */
function runDays(days) {
  const latestEnd = performance.now() + 14;
  for (let i = 0; i < days; i += 1) {
    model.step();
    if (model.day % READING_EVERY === 0) {
      addReading();
    }
    noticeExtinction();
    if (performance.now() > latestEnd) {
      break;
    }
  }
}

function noticeExtinction() {
  const oneIsGone = model.hares.count === 0 || model.lynxes.count === 0;
  if (extinction !== null || !oneIsGone || model.settings.immigrants > 0) {
    return;
  }
  extinction = { isLynx: model.lynxes.count === 0, years: Math.round(model.day / 365) };
  byId('message').hidden = false;
  showMessage();
}

function showMessage() {
  if (extinction === null) {
    return;
  }
  let text = countText(extinction.years,
    'The hares died out after {number} year.', 'The hares died out after {number} years.');
  if (extinction.isLynx) {
    text = countText(extinction.years,
      'The lynxes died out after {number} year.', 'The lynxes died out after {number} years.');
  }
  byId('message_text').textContent = text;
}

/** For example "512 young, 87 pregnant". */
function detailsText(animals, adultAge) {
  let young = 0;
  let pregnant = 0;
  for (let i = 0; i < animals.count; i += 1) {
    if (animals.age[i] < adultAge) {
      young += 1;
    }
    if (animals.pregnant[i] > 0) {
      pregnant += 1;
    }
  }
  return translate('{young} young, {pregnant} pregnant', {
    young: numberText(young),
    pregnant: numberText(pregnant),
  });
}

/** Shows date and numbers of animals at the top left. */
function showNumbers() {
  const { hares, lynxes, settings } = model;
  byId('date').textContent = translate('Year {year}, day {day}', {
    year: Math.floor(model.day / 365) + 1,
    day: (model.day % 365) + 1,
  });
  byId('hare_count').textContent = numberText(hares.count);
  byId('hare_details').textContent = detailsText(hares, settings.hareAdultAge);
  byId('lynx_count').textContent = numberText(lynxes.count);
  byId('lynx_details').textContent = detailsText(lynxes, settings.lynxAdultAge);
}

/** Lets so many seconds pass and draws the valley. */
function showNextPicture(seconds) {
  if (isRunning) {
    partOfDay += seconds * speed;
    const days = Math.floor(partOfDay);
    partOfDay -= days;
    runDays(days);
  }
  drawAnimals(partOfDay);

  frameNumber += 1;
  if (frameNumber % 12 === 0) {         // that is often enough for the rest
    colorFloor();
    showNumbers();
    if (isRunning) {
      drawChart();
    }
  }
  orbit.update();
  renderer.render(scene, camera);
}

/** The browser calls this function for every picture, usually 60 times per second. */
function drawFrame(now) {
  requestAnimationFrame(drawFrame);
  const seconds = Math.min(0.1, (now - lastFrame) / 1000);     // less after a long break
  lastFrame = now;
  if (isHalted) {
    return;
  }
  if (deviceTest === null) {
    showNextPicture(seconds);
  } else {
    showTestPicture(now);
  }
}

function fitToWindow() {
  const { innerWidth, innerHeight } = window;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < innerHeight ? 60 : 46;
  camera.updateProjectionMatrix();
  drawChart();
}


// ----- Curves -----

const YEARS_SHOWN = 40;       // the time course shows the last 40 years, but at least 10
const AXIS_WIDTH = 46;        // room for the numbers on the left
let chartKind = 'time';       // 'time': time course, 'phase': phase diagram
let pointerX = null;          // where the finger or the mouse reads the curve

/** The next larger round number, for the end of an axis. */
function roundUp(number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(number, 1)));
  const steps = [1, 1.6, 2, 3, 4, 5, 6, 8, 10];
  return steps.map((step) => step * power).find((end) => end >= number);
}

function chartColors() {
  const style = getComputedStyle(document.body);
  const colors = {};
  for (const name of ['hare', 'lynx', 'text', 'muted', 'line', 'surface', 'accent']) {
    colors[name] = style.getPropertyValue('--' + name).trim();
  }
  return colors;
}

function drawLine(pen, points) {
  pen.beginPath();
  for (const [x, y] of points) {
    pen.lineTo(x, y);
  }
  pen.stroke();
}

function drawDot(pen, x, y, radius) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, 2 * Math.PI);
  pen.fill();
}

/** Draws the chosen chart, if the curves are shown. */
function drawChart() {
  if (byId('curves').hidden || readings.length === 0) {
    return;
  }
  const canvas = byId('chart');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const density = Math.min(window.devicePixelRatio, 2);
  canvas.width = Math.round(width * density);                  // this also clears the picture
  canvas.height = Math.round(height * density);

  const pen = canvas.getContext('2d');
  pen.scale(density, density);
  pen.font = '13px "Avenir Next", Avenir, "Segoe UI", Ubuntu, sans-serif';
  pen.lineJoin = 'round';
  if (chartKind === 'time') {
    drawTimeCourse(pen, width, height, chartColors());
  } else {
    drawPhaseDiagram(pen, width, height, chartColors());
  }
}

/** Hares and lynxes in two fields, one above the other: no chart with two different y axes. */
function drawTimeCourse(pen, width, height, colors) {
  const lastDay = Math.max(readings.at(-1).day, 3650);
  const firstDay = Math.max(0, lastDay - YEARS_SHOWN * 365);
  const shown = readings.filter((reading) => reading.day >= firstDay);
  const daysPerPixel = (lastDay - firstDay) / (width - AXIS_WIDTH - 8);
  const xOf = (day) => AXIS_WIDTH + (day - firstDay) / daysPerPixel;

  let marked = null;          // the reading at the finger or the mouse
  if (pointerX !== null) {
    const day = firstDay + (pointerX - AXIS_WIDTH) * daysPerPixel;
    const number = Math.round((day - shown[0].day) / READING_EVERY);
    marked = shown[Math.max(0, Math.min(shown.length - 1, number))];
  }

  const fieldHeight = (height - 24) / 2;
  const axis = { pen, colors, shown, marked, xOf, right: width - 8 };
  drawSpeciesCurve(axis, 'hares', 'Hares', colors.hare, 20, fieldHeight - 4);
  drawSpeciesCurve(axis, 'lynxes', 'Lynxes', colors.lynx, fieldHeight + 20, 2 * fieldHeight - 4);
  drawYears(pen, colors, firstDay, lastDay, xOf, height - 4);
  showReading(marked);
}

/** One of the two fields, from top to bottom, with axis, name and curve. */
function drawSpeciesCurve(axis, species, name, color, top, bottom) {
  const { pen, colors, shown, marked, xOf, right } = axis;
  const highest = Math.max(...shown.map((reading) => reading[species]));
  const end = roundUp(Math.max(4, highest));
  const yOf = (number) => bottom - (number / end) * (bottom - top);

  // Lines with numbers
  pen.lineWidth = 1;
  pen.strokeStyle = colors.line;
  pen.fillStyle = colors.muted;
  pen.textAlign = 'right';
  pen.textBaseline = 'middle';
  for (const number of [0, end / 2, end]) {
    pen.fillText(numberText(number), AXIS_WIDTH - 6, yOf(number));
    drawLine(pen, [[AXIS_WIDTH, yOf(number)], [right, yOf(number)]]);
  }

  // Name
  pen.textAlign = 'left';
  pen.fillStyle = color;
  drawDot(pen, AXIS_WIDTH + 5, top - 11, 4);
  pen.fillStyle = colors.text;
  pen.fillText(translate(name), AXIS_WIDTH + 14, top - 10);

  // Curve: not more points than the picture can show
  const step = Math.max(1, Math.floor(shown.length / (right + 8)));
  const points = shown.filter((reading, i) => i % step === 0 || i === shown.length - 1);
  pen.lineWidth = 2;
  pen.strokeStyle = color;
  drawLine(pen, points.map((reading) => [xOf(reading.day), yOf(reading[species])]));

  if (marked !== null) {
    const x = xOf(marked.day);
    pen.lineWidth = 1;
    pen.strokeStyle = colors.muted;
    drawLine(pen, [[x, top], [x, bottom]]);
    pen.lineWidth = 2;
    pen.strokeStyle = colors.surface;
    pen.fillStyle = color;
    drawDot(pen, x, yOf(marked[species]), 5);
    pen.stroke();
  }
}

/** The years below the time course. */
function drawYears(pen, colors, firstDay, lastDay, xOf, y) {
  const years = (lastDay - firstDay) / 365;
  const step = Math.ceil(years / 40) * 5;
  pen.fillStyle = colors.muted;
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  for (let year = Math.ceil(firstDay / 365 / step) * step; year * 365 <= lastDay; year += step) {
    const text = year === 0 ? translate('Year 0') : year;
    pen.fillText(text, Math.max(xOf(year * 365), AXIS_WIDTH + 12), y);
  }
}

/** Hares to the right, lynxes upwards: a cycle becomes a loop. */
function drawPhaseDiagram(pen, width, height, colors) {
  const shown = readings.slice(-YEARS_SHOWN * 365 / READING_EVERY);
  const mostHares = roundUp(Math.max(4, ...shown.map((reading) => reading.hares)));
  const mostLynxes = roundUp(Math.max(4, ...shown.map((reading) => reading.lynxes)));
  const right = width - 16;
  const bottom = height - 40;
  const xOf = (hares) => AXIS_WIDTH + (hares / mostHares) * (right - AXIS_WIDTH);
  const yOf = (lynxes) => bottom - (lynxes / mostLynxes) * (height - 64);

  // Lines with numbers
  pen.lineWidth = 1;
  pen.strokeStyle = colors.line;
  pen.fillStyle = colors.muted;
  pen.textBaseline = 'middle';
  for (const part of [0, 0.5, 1]) {
    const x = xOf(mostHares * part);
    const y = yOf(mostLynxes * part);
    drawLine(pen, [[AXIS_WIDTH, y], [right, y]]);
    pen.textAlign = 'right';
    pen.fillText(numberText(mostLynxes * part), AXIS_WIDTH - 6, y);
    pen.textAlign = part === 1 ? 'right' : 'center';
    pen.fillText(numberText(mostHares * part), x, height - 28);
  }
  pen.fillStyle = colors.text;
  pen.textAlign = 'left';
  pen.fillText(translate('Lynxes'), 4, 10);
  pen.textAlign = 'right';
  pen.fillText(translate('Hares'), right, height - 9);

  // The last 9 years strong, everything before pale
  const points = shown.map((reading) => [xOf(reading.hares), yOf(reading.lynxes)]);
  const firstStrong = Math.max(0, points.length - 330);
  pen.lineWidth = 2;
  pen.strokeStyle = colors.accent;
  pen.globalAlpha = 0.28;
  drawLine(pen, points.slice(0, firstStrong + 1));
  pen.globalAlpha = 1;
  drawLine(pen, points.slice(firstStrong));

  const [x, y] = points.at(-1);
  pen.fillStyle = colors.accent;
  pen.strokeStyle = colors.surface;
  drawDot(pen, x, y, 6);
  pen.stroke();
  byId('reading').textContent =
    translate('The dot is today, the strong line shows the last 9 years.');
}

/** Shows the numbers of a reading above the time course, or how to get them. */
function showReading(marked) {
  let text = translate('Tap the curve to read it.');
  if (marked !== null) {
    text = translate('Year {year}: {hares} hares, {lynxes} lynxes', {
      year: numberText(marked.day / 365, 1),
      hares: numberText(marked.hares),
      lynxes: numberText(marked.lynxes),
    });
  }
  byId('reading').textContent = text;
}

function readAtPointer(event) {
  pointerX = event.clientX - byId('chart').getBoundingClientRect().left;
  drawChart();
}
byId('chart').addEventListener('pointerdown', readAtPointer);
byId('chart').addEventListener('pointermove', readAtPointer);
byId('chart').addEventListener('pointerleave', () => {
  pointerX = null;
  drawChart();
});

function chooseChart(kind) {
  chartKind = kind;
  pointerX = null;
  setPressed(byId('time_course'), kind === 'time');
  setPressed(byId('phase_diagram'), kind === 'phase');
  drawChart();
}
byId('time_course').addEventListener('click', () => chooseChart('time'));
byId('phase_diagram').addEventListener('click', () => chooseChart('phase'));

/** The readings as a table for Excel. With a decimal comma it expects semicolons between the
    columns, with a decimal point commas. */
function readingsTable() {
  const usesComma = numberText(0.5, 1).includes(',');
  const separator = usesComma ? ';' : ',';
  const rows = [[translate('Year'), translate('Hares'), translate('Lynxes')]];
  for (const { day, hares, lynxes } of readings) {
    let year = (day / 365).toFixed(2);
    if (usesComma) {
      year = year.replace('.', ',');
    }
    rows.push([year, hares, lynxes]);
  }
  return rows.map((row) => row.join(separator)).join('\n');
}

function showCopyButton() {
  byId('copy').textContent = translate('Copy the readings');
}
byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(readingsTable());
    byId('copy').textContent = translate('Copied');
  } catch (error) {           // browsers forbid it on pages without https
    byId('copy').textContent = translate('Copying is not allowed');
  }
  setTimeout(showCopyButton, 1800);
});


// ----- Settings -----

const yearlyText = (number) => translate('{number} per year', { number });
const squaresText = (value) => countText(value, '{number} square', '{number} squares', 1);

// key: the name in DEFAULTS, see model.js. text: how the value is shown.
const SLIDER_GROUPS = [
  {
    heading: 'Hare',
    sliders: [
      {
        key: 'hareLitter', label: 'Young per litter',
        min: 1, max: 6, step: 0.5, text: (value) => numberText(value, 1),
      },
      {
        key: 'hareMateRadius', label: 'Search radius for a mate',
        min: 0.5, max: 8, step: 0.5, text: squaresText,
      },
    ],
  },
  {
    heading: 'Lynx',
    sliders: [
      {
        key: 'lynxLitter', label: 'Young per litter when well fed',
        min: 1, max: 6, step: 0.1, text: (value) => numberText(value, 1),
      },
      {
        key: 'huntSuccess', label: 'Hunting success per day',
        min: 0.01, max: 0.2, step: 0.005, text: (value) => percentText(value, 1),
      },
      {
        key: 'lynxMateRadius', label: 'Search radius for a mate',
        min: 2, max: 40, step: 1, text: squaresText,
      },
      {
        key: 'otherPrey', label: 'Emergency food when hungry',
        min: 0, max: 0.9, step: 0.05, text: (value) => percentText(value),
        hint: 'Share of its need, for example squirrels',
      },
    ],
  },
  {
    heading: 'Valley',
    sliders: [
      {
        key: 'trapping', label: 'Intervention: trapping',     // the model needs it per day
        min: 0, max: 0.003, step: 0.0001,
        text: (value) => yearlyText(percentText(1 - (1 - value) ** 365)),
        hint: 'Affects hares and lynxes equally',
      },
      {
        key: 'immigrants', label: 'Immigrants over the pass',
        min: 0, max: 20, step: 1, text: (value) => yearlyText(numberText(value)),
        hint: 'For each species',
      },
      {
        key: 'carcassDays', label: 'Starved animals stay for',
        min: 0, max: 365, step: 5,
        text: (value) => countText(value, '{number} day', '{number} days'),
      },
    ],
  },
  {
    heading: 'After a restart',
    needsRestart: true,
    sliders: [
      {
        key: 'haresAtStart', label: 'Hares at the start',
        min: 100, max: 4000, step: 50, text: (value) => numberText(value),
      },
      {
        key: 'lynxesAtStart', label: 'Lynxes at the start',
        min: 2, max: 400, step: 2, text: (value) => numberText(value),
      },
      {
        key: 'bushShare', label: 'Squares with a bush (hiding place)',
        min: 0, max: 0.7, step: 0.05, text: (value) => percentText(value),
      },
    ],
  },
];

/** A new element with an English text that translatePage() translates. */
function createText(tag, english) {
  const element = document.createElement(tag);
  element.dataset.text = english;
  element.textContent = translate(english);
  return element;
}

/** Builds one slider: name and value above it, perhaps a hint below it. */
function createSlider({ key, label, min, max, step, text, hint }, needsRestart) {
  const row = document.createElement('div');
  row.className = 'slider';

  const name = document.createElement('label');
  name.htmlFor = 'slider_' + key;
  const value = document.createElement('output');
  value.id = 'value_' + key;
  name.append(createText('span', label), value);

  const input = document.createElement('input');
  input.type = 'range';
  input.id = 'slider_' + key;
  input.min = min;
  input.max = max;
  input.step = step;
  input.addEventListener('input', () => {
    changes[key] = Number(input.value);
    value.textContent = text(changes[key]);
    if (!needsRestart) {
      model.settings[key] = changes[key];
    }
  });

  row.append(name, input);
  if (hint) {
    row.append(createText('small', hint));
  }
  return row;
}

function createSliders() {
  for (const { heading, sliders, needsRestart } of SLIDER_GROUPS) {
    byId('sliders').append(createText('h2', heading));
    for (const slider of sliders) {
      byId('sliders').append(createSlider(slider, needsRestart));
    }
  }
}

/** Puts all sliders to the chosen settings. */
function showSettings() {
  for (const { sliders } of SLIDER_GROUPS) {
    for (const { key, text } of sliders) {
      const value = changes[key] ?? DEFAULTS[key];
      byId('slider_' + key).value = value;
      byId('value_' + key).textContent = text(value);
    }
  }
}

byId('restart').addEventListener('click', restart);
byId('message_restart').addEventListener('click', restart);
byId('other_run').addEventListener('click', () => {
  seed += 1;
  restart();
});
byId('defaults').addEventListener('click', () => {
  changes = {};
  showSettings();
  restart();
});


// ----- Toolbar -----

const SPEEDS = [1, 10, 60, 240];        // days per second

function createSpeedButtons() {
  for (const days of SPEEDS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => {
      speed = days;
      showSpeed();
    });
    byId('speeds').append(button);
  }
}

/** Marks the chosen speed. Only the first button has a unit, for the others there is no room. */
function showSpeed() {
  SPEEDS.forEach((days, i) => {
    const button = byId('speeds').children[i];
    button.textContent = i === 0 ? translate('{number} day/s', { number: days }) : days;
    button.setAttribute('aria-label',
      countText(days, '{number} day per second', '{number} days per second'));
    setPressed(button, days === speed);
  });
}

/** Lets the time run or stand still. The pressed button shows which of the two. */
function setRunning(shouldRun) {
  isRunning = shouldRun;
  setPressed(byId('play'), isRunning);
  setPressed(byId('pause'), !isRunning);
}
byId('play').addEventListener('click', () => setRunning(true));
byId('pause').addEventListener('click', () => setRunning(!isRunning));  // a second click goes on

/** In a narrow window there is only room for the curves or the settings. */
const isNarrow = () => window.innerWidth < 1000;

function openSettings(isOpen) {
  byId('settings').hidden = !isOpen;
  setPressed(byId('toggle_settings'), isOpen);
}

function openCurves(isOpen) {
  byId('curves').hidden = !isOpen;
  setPressed(byId('toggle_curves'), isOpen);
  showCurvesButton();
  drawChart();
}

function showCurvesButton() {
  byId('toggle_curves').textContent =
    translate(byId('curves').hidden ? 'Show curves' : 'Hide curves');
}

byId('toggle_curves').addEventListener('click', () => {
  const isOpen = byId('curves').hidden;
  if (isOpen && isNarrow()) {
    openSettings(false);
  }
  openCurves(isOpen);
});
byId('toggle_settings').addEventListener('click', () => {
  const isOpen = byId('settings').hidden;
  if (isOpen && isNarrow()) {
    openCurves(false);
  }
  openSettings(isOpen);
});

window.addEventListener('resize', () => {
  fitToWindow();
  if (isNarrow() && !byId('curves').hidden) {
    openSettings(false);
  }
});

// Curves and settings end above the toolbar, which may have several rows
new ResizeObserver(() => {
  const height = byId('bottom').offsetHeight + 12;
  document.body.style.setProperty('--bottom-height', height + 'px');
  drawChart();
}).observe(byId('bottom'));


// ----- Device test: the same valley, but with a fixed number of animals -----

const TEST_NUMBERS = [1000, 2000, 4000, 8000, 16000];
const WARM_UP = 700;          // ms before it measures
const TEST_TIME = 2700;       // ms for each number, with the warm-up
const SMOOTH = 50;            // frames per second
const USABLE = 28;
const TOO_SLOW = 20;          // then it does not try more animals
let deviceTest = null;        // the running test
let testResults = [];         // of the last test: { animals, framesPerSecond, computingTime }

byId('start_test').addEventListener('click', () => {
  deviceTest = {
    results: [],
    model,                    // comes back after the test
    partOfDay,
  };
  byId('start_test').disabled = true;
  byId('message').hidden = true;
  startTestNumber(performance.now());
});

/** Goes on with the next number of animals. */
function startTestNumber(now) {
  const animals = TEST_NUMBERS[deviceTest.results.length];
  Object.assign(deviceTest, { animals, start: now, last: now, frameTimes: [], computingTime: 0 });
  model = new Model({
    ...changes, haresAtStart: animals * 0.95, lynxesAtStart: animals * 0.05,
  }, 1);
  plantBushes();
  showTest();
}

/** Puts new animals in place of those that have died. */
function refillAnimals(animals, number, maxAge) {
  const missing = Math.ceil(number - animals.count);
  model.addManyAnimals(animals, missing, maxAge);
}

/** Like showNextPicture(), but it measures the time. */
function showTestPicture(now) {
  const { animals, start, last, frameTimes } = deviceTest;
  const isMeasuring = now - start > WARM_UP;
  if (isMeasuring) {
    frameTimes.push(now - last);
  }
  deviceTest.last = now;

  const before = performance.now();
  model.step();
  refillAnimals(model.hares, animals * 0.95, 900);
  refillAnimals(model.lynxes, animals * 0.05, 1500);
  drawAnimals(1);
  if (isMeasuring) {
    deviceTest.computingTime += performance.now() - before;
  }
  orbit.update();
  renderer.render(scene, camera);

  if (now - start > TEST_TIME && frameTimes.length > 3) {
    finishTestNumber(now);
  }
}

function finishTestNumber(now) {
  const { animals, frameTimes, computingTime, results } = deviceTest;
  const totalTime = frameTimes.reduce((sum, time) => sum + time, 0);
  const framesPerSecond = (1000 * frameTimes.length) / totalTime;
  results.push({
    animals, framesPerSecond, computingTime: computingTime / frameTimes.length,
  });
  if (framesPerSecond < TOO_SLOW || results.length === TEST_NUMBERS.length) {
    endTest();
  } else {
    startTestNumber(now);
  }
}

function endTest() {
  testResults = deviceTest.results;
  model = deviceTest.model;
  partOfDay = deviceTest.partOfDay;
  deviceTest = null;
  byId('start_test').disabled = false;
  plantBushes();
  colorFloor();
  showTest();
}

/** The largest number of animals with at least so many frames per second, or 0. */
function mostAnimals(leastFrames) {
  const enough = testResults.filter((result) => result.framesPerSecond >= leastFrames);
  return enough.length > 0 ? enough.at(-1).animals : 0;
}

function testSummary() {
  const smooth = mostAnimals(SMOOTH);
  const usable = mostAnimals(USABLE);
  const numbers = { smooth: numberText(smooth), usable: numberText(usable) };
  if (smooth > 0 && usable > smooth) {
    return translate('Smooth up to {smooth} animals, usable up to {usable}.', numbers);
  }
  if (smooth > 0) {
    return translate('Smooth up to {smooth} animals.', numbers);
  }
  if (usable > 0) {
    return translate('Usable up to {usable} animals.', numbers);
  }
  return translate('Even {number} animals are not smooth on this device.', {
    number: numberText(TEST_NUMBERS[0]),
  });
}

/** Shows how far the test is, or its results. */
function showTest() {
  let text = '';
  if (deviceTest !== null) {
    text = translate('Testing {number} animals …', { number: numberText(deviceTest.animals) });
  } else if (testResults.length > 0) {
    text = testSummary();
  }
  byId('test_text').textContent = text;

  const table = byId('test_results');
  table.textContent = '';
  table.hidden = testResults.length === 0;
  if (table.hidden) {
    return;
  }
  addTableRow(table, 'th', [
    translate('Animals'), translate('Frames/s'), translate('Computing time per frame'),
  ]);
  for (const { animals, framesPerSecond, computingTime } of testResults) {
    addTableRow(table, 'td', [
      numberText(animals), numberText(framesPerSecond), numberText(computingTime, 1) + ' ms',
    ]);
  }
}

function addTableRow(table, cellTag, texts) {
  const row = table.insertRow();
  for (const text of texts) {
    const cell = document.createElement(cellTag);
    cell.textContent = text;
    row.append(cell);
  }
}


// ----- Language: the texts that are not in the page but come from this script -----

function showAllTexts() {
  showNumbers();
  showMessage();
  showSpeed();
  showCurvesButton();
  showCopyButton();
  showSettings();
  showTest();
  drawChart();
}
byId('language').addEventListener('change', showAllTexts);


// ----- Start and reset -----

/** Everything as on loading, only the language stays. */
function resetAll() {
  changes = {};
  seed = 1;
  speed = 10;
  deviceTest = null;
  testResults = [];
  byId('start_test').disabled = false;
  orbit.reset();
  chooseChart('time');
  openCurves(false);
  openSettings(!isNarrow());
  // Whoever wants less motion presses start
  setRunning(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  restart();
  showAllTexts();
}

byId('reset').addEventListener('click', () => {
  byId('confirm').returnValue = 'cancel';         // the answer if the Escape key closes it
  byId('confirm').showModal();
});
byId('confirm').addEventListener('close', () => {
  if (byId('confirm').returnValue === 'reset') {
    resetAll();
  }
});

buildMountains();
buildFloor();
plantTrees();
createSliders();
createSpeedButtons();
resetAll();
fitToWindow();
requestAnimationFrame((now) => {
  lastFrame = now;
  drawFrame(now);
});
