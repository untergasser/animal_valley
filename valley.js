/*
 * The page: camera, time, curves, settings, god mode and device test.
 *
 * The calculation is in model.js, the landscape in landscape.js and plants.js, the bodies of the
 * animals are in animals.js and faces.js and their movement in movement.js, the thunderstorm in
 * storm.js, the languages in translations.js, the buttons that move the view in navigation.js and
 * the hunting mode in hunting.js. THREE is Three.js, a library for 3D graphics, see three.js.
 *
 * This script is loaded last, so it can use the names of all others. At its end it builds the
 * valley and starts the loop: drawFrame() for every picture.
 */
'use strict';

const byId = (id) => document.getElementById(id);

/** Shows a button as pressed or not. */
function setPressed(button, isPressed) {
  button.setAttribute('aria-pressed', isPressed ? 'true' : 'false');
}

let model = null;             // the valley that is shown, see model.js
let changes = {};             // settings that differ from DEFAULTS
let seed = 1;                 // another seed gives another run
let speed = 1;                // 2 = the time of the model runs twice as fast as the clock
let isRunning = false;        // does the time run?
let isHalted = false;         // for tests: isHalted = true in the console stops the pictures


// ----- Camera -----

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: byId('view'),
    antialias: true,
    powerPreference: 'high-performance',
  });
} catch (error) {
  byId('clock').dataset.text = 'This device does not support WebGL. The 3D view needs it.';
  translatePage();
  throw error;
}
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;  // only bushes and trees have such shadows, see restart()
// While the page is in the background, a tablet may take away its graphics memory. Afterwards
// Three.js sends everything again, but these shadows have to be calculated once more
byId('view').addEventListener('webglcontextrestored', () => {
  renderer.shadowMap.needsUpdate = true;
});

// It starts at a place where one soon sees lynxes hunting, at least in the run with seed 1
const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 2000);
camera.position.set(-60, 11, 127);

// Turning, moving and zooming with mouse or fingers
const orbit = new THREE.OrbitControls(camera, byId('view'));
orbit.target.set(-60, 1, 90);
orbit.maxPolarAngle = 1.53;   // not below the ground
orbit.minDistance = 6;
orbit.maxDistance = 260;
orbit.screenSpacePanning = false;       // moving goes along the ground
orbit.enableDamping = true;
orbit.saveState();            // the reset comes back to this view

/** Keeps the place at which the camera looks on the meadow, and the camera above the ground. */
function holdCamera() {
  const { target } = orbit;
  const x = Math.max(-HALF, Math.min(HALF, target.x));
  const z = Math.max(-HALF, Math.min(HALF, target.z));
  camera.position.x += x - target.x;
  camera.position.z += z - target.z;
  target.x = x;
  target.z = z;
  const lowest = landscapeHeight(camera.position.x, camera.position.z) + 1.2;
  camera.position.y = Math.max(lowest, camera.position.y);

  // Grass grows around a place between the camera and its target
  const distance = camera.position.distanceTo(target);
  moveGroundCover(between(x, camera.position.x, 0.35), between(z, camera.position.z, 0.35),
    distance);
}

// If the pictures come too slowly, they get coarser, step by step
const QUALITIES = [
  { pixelRatio: Math.min(window.devicePixelRatio, 2), plants: 1 },
  { pixelRatio: Math.min(window.devicePixelRatio, 1.5), plants: 0.75 },
  { pixelRatio: Math.min(window.devicePixelRatio, 1), plants: 0.5 },
];
const SLOW_PICTURE = 0.04;    // seconds
let quality = 0;              // the number of the row in QUALITIES
let slowPictures = 0;         // goes up with every slow picture and down with every fast one

/** pixelRatio and plants: see QUALITIES. */
function setPictureSize(width, height, { pixelRatio, plants }) {
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.fov = width < height ? 60 : 46;
  // The place at which the camera looks is a bit below the middle, so that one sees the mountains
  camera.setViewOffset(width, height, 0, -0.14 * height, width, height);
  thinOut(plants);
}

/** Adapts the picture to the size of the window and to the quality. */
function fitToWindow() {
  if (deviceTest !== null && deviceTest.isFirstPart) {
    return;                   // this part of the test needs a picture of its own size
  }
  setPictureSize(window.innerWidth, window.innerHeight, QUALITIES[quality]);
  drawChart();
}

/** Makes the pictures coarser when most of them have taken too long. A few slow ones do not count:
    a fast picture makes up for two slow ones. */
function watchQuality(seconds) {
  if (seconds > SLOW_PICTURE) {
    slowPictures += 1;
  } else {
    slowPictures = Math.max(0, slowPictures - 2);
  }
  if (slowPictures > 45 && quality < QUALITIES.length - 1) {
    quality += 1;
    slowPictures = 0;
    fitToWindow();
  }
}


// ----- Time -----

const STEPS_PER_READING = 10; // every second there is a new point of the curves
let readings = [];            // the points: { time, hares, lynxes }
let stormTimes = [];          // when thunderstorms have begun, in seconds
let partOfStep = 0;           // so much of the next step has passed, from 0 to 1
let extinction = null;        // the first species that has died out: { isLynx, time }
let animalTime = 0;           // for small movements like breathing, stands still during a pause
let lastFrame = 0;            // time of the last picture in ms
let frameNumber = 0;

/** Notes the numbers of hares and lynxes at this moment, for the curves. */
function addReading() {
  readings.push({
    time: Math.round(model.time), hares: model.hares.count, lynxes: model.lynxes.count,
  });
}

/** Starts again with the chosen settings. The same seed gives the same run. */
function restart() {
  leaveTest();
  model = new Model(changes, seed);
  prepareAnimals(model);
  stopStorm();
  readings = [];
  stormTimes = [];
  addReading();
  partOfStep = 0;
  extinction = null;
  byId('message').hidden = true;
  showMeadow();
  showNumbers();
  drawChart();
}

/** Plants bushes and grass where the model has them. */
function showMeadow() {
  plantMeadow(model);
  showGrass(model);
  renderer.shadowMap.needsUpdate = true;
}

/** Calculates so many steps, but fewer if that takes too long for a smooth picture. */
function runSteps(steps) {
  const latestEnd = performance.now() + 14;               // ms, a picture lasts 16.7 ms
  for (let i = 0; i < steps; i += 1) {
    model.step();
    if (model.steps % STEPS_PER_READING === 0) {
      addReading();
    }
    noticeExtinction();
    if (performance.now() > latestEnd) {
      break;
    }
  }
}

/** A species that was not there at the start cannot die out. */
function noticeExtinction() {
  const areHaresGone = model.hares.count === 0 && readings[0].hares > 0;
  const areLynxesGone = model.lynxes.count === 0 && readings[0].lynxes > 0;
  const oneIsGone = areHaresGone || areLynxesGone;
  if (extinction !== null || !oneIsGone || model.settings.immigrants > 0) {
    return;
  }
  extinction = { isLynx: areLynxesGone, time: model.time };
  byId('message').hidden = false;
  showMessage();
}

/** Seconds as minutes and seconds, for example 3:25. */
function clockText(seconds) {
  const rounded = Math.round(seconds * 10) / 10;            // without tiny errors like 59.99999
  const minutes = Math.floor(rounded / 60);
  return minutes + ':' + String(Math.floor(rounded % 60)).padStart(2, '0');
}

/** The message that a species has died out, in the chosen language. */
function showMessage() {
  if (extinction === null) {
    return;
  }
  const time = clockText(extinction.time);
  byId('message_text').textContent = extinction.isLynx
    ? translate('The lynxes died out after {time} minutes.', { time })
    : translate('The hares died out after {time} minutes.', { time });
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

/** Shows time and numbers of animals at the top left. */
function showNumbers() {
  const { hares, lynxes, settings, deaths } = model;
  byId('clock').textContent = translate('{time} minutes', { time: clockText(model.time) });
  byId('hare_count').textContent = numberText(hares.count);
  byId('hare_details').textContent = detailsText(hares, settings.hareAdultAge);
  byId('lynx_count').textContent = numberText(lynxes.count);
  byId('lynx_details').textContent = detailsText(lynxes, settings.lynxAdultAge);
  byId('shot_count').textContent = translate('Shot: hares {hares}, lynxes {lynxes}', {
    hares: numberText(deaths.haresShot),
    lynxes: numberText(deaths.lynxesShot),
  });
}

/** Lets so many seconds pass and draws the valley. */
function showNextPicture(seconds) {
  let animalSeconds = 0;
  if (isRunning) {
    animalSeconds = seconds;
    partOfStep += (seconds * speed) / STEP_TIME;
    const steps = Math.floor(partOfStep);
    partOfStep -= steps;
    runSteps(steps);
  }
  frameNumber += 1;
  if (frameNumber % 12 === 0) {         // that is often enough for the rest
    showGrass(model);
    showNumbers();
    if (isRunning) {
      drawChart();
    }
  }
  moveCamera(camera, orbit, seconds);
  drawValley(seconds, animalSeconds, speed);
}

/** seconds: for wind and camera, animalSeconds: for the animals, 0 during a pause. */
function drawValley(seconds, animalSeconds, shownSpeed) {
  windTime.value += seconds;
  animalTime += animalSeconds;
  orbit.update();
  holdCamera();
  showAnimals(model, camera, animalSeconds, shownSpeed, partOfStep, animalTime);
  showStorm(model, animalSeconds);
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
    watchQuality(seconds);
    showNextPicture(seconds);
  } else {
    showTestPicture(now);
  }
}


// ----- Curves -----

const TIME_SHOWN = 1200;      // seconds: the curves show the last 20 minutes, a reading per second
const AXIS_WIDTH = 46;        // room for the numbers on the left, in pixels
let chartKind = 'time';       // 'time': time course, 'phase': phase diagram
let pointerX = null;          // where the finger or the mouse reads the curve

/** The next larger round number, for the end of an axis. */
function roundUp(number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(number, 1)));
  const steps = [1, 1.6, 2, 3, 4, 5, 6, 8, 10];
  return steps.map((step) => step * power).find((end) => end >= number);
}

/** The colors of the page, see base.css: so the chart also fits the dark look. */
function chartColors() {
  const style = getComputedStyle(document.body);
  const colors = {};
  for (const name of ['hare', 'lynx', 'text', 'muted', 'line', 'surface', 'accent', 'storm']) {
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
  const end = Math.max(readings.at(-1).time, 300);          // at least 5 minutes wide
  const start = Math.max(0, end - TIME_SHOWN);
  const shown = readings.filter((reading) => reading.time >= start);
  const secondsPerPixel = (end - start) / (width - AXIS_WIDTH - 8);
  const xOf = (time) => AXIS_WIDTH + (time - start) / secondsPerPixel;

  let marked = null;          // the reading at the finger or the mouse
  if (pointerX !== null) {
    const time = start + (pointerX - AXIS_WIDTH) * secondsPerPixel;
    const index = Math.round(time - shown[0].time);         // one reading per second
    marked = shown[Math.max(0, Math.min(shown.length - 1, index))];
  }

  const fieldHeight = (height - 24) / 2;
  const axis = { pen, colors, shown, marked, xOf, right: width - 8 };
  drawSpeciesCurve(axis, 'hares', 'Hares', colors.hare, 20, fieldHeight - 4);
  drawSpeciesCurve(axis, 'lynxes', 'Lynxes', colors.lynx, fieldHeight + 20, 2 * fieldHeight - 4);
  drawMinutes(pen, colors, start, end, xOf, height - 4);
  for (const time of stormTimes.filter((storm) => storm >= start)) {
    drawStormMark(pen, colors, xOf(time), 2 * fieldHeight - 4);
  }
  showReading(marked);
}

/** A dashed line with a flash at the top: here a thunderstorm has begun. */
function drawStormMark(pen, colors, x, bottom) {
  pen.save();
  pen.strokeStyle = colors.storm;
  pen.fillStyle = colors.storm;
  pen.lineWidth = 1.5;
  pen.setLineDash([4, 3]);
  drawLine(pen, [[x, 18], [x, bottom]]);
  pen.beginPath();
  for (const [toRight, down] of [[2, 0], [-5, 9], [0, 9], [-2, 16], [5, 6], [1, 6]]) {
    pen.lineTo(x + toRight, down);
  }
  pen.fill();
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  pen.fillText(translate('Thunderstorm'), x + 9, 9);
  pen.restore();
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
  drawLine(pen, points.map((reading) => [xOf(reading.time), yOf(reading[species])]));

  if (marked !== null) {
    const x = xOf(marked.time);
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

/** The minutes below the time course. */
function drawMinutes(pen, colors, start, end, xOf, y) {
  const minutes = (end - start) / 60;
  let step = 5;
  if (minutes <= 12) {
    step = minutes <= 6 ? 1 : 2;
  }
  pen.fillStyle = colors.muted;
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  const first = Math.ceil(start / 60 / step) * step;
  for (let minute = first; minute * 60 <= end; minute += step) {
    const text = minute === first ? translate('{number} min', { number: minute }) : minute;
    pen.fillText(text, Math.max(xOf(minute * 60), AXIS_WIDTH + 14), y);
  }
}

/** Hares to the right, lynxes upwards: a cycle becomes a loop. */
function drawPhaseDiagram(pen, width, height, colors) {
  const shown = readings.slice(-TIME_SHOWN);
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

  // The last 6 minutes strong, everything before pale
  const points = shown.map((reading) => [xOf(reading.hares), yOf(reading.lynxes)]);
  const firstStrong = Math.max(0, points.length - 360);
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
    translate('The dot is now, the strong line shows the last 6 minutes.');
}

/** Shows the numbers of a reading above the time course, or how to get them. */
function showReading(marked) {
  let text = translate('Tap the curve to read it.');
  if (marked !== null) {
    text = translate('{time} minutes: {hares} hares, {lynxes} lynxes', {
      time: clockText(marked.time),
      hares: numberText(marked.hares),
      lynxes: numberText(marked.lynxes),
    });
  }
  byId('reading').textContent = text;
}

/** Remembers where the finger or the mouse is on the chart, and draws it again. */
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

/** kind: 'time' or 'phase'. */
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
  const rows = [[translate('Time in s'), translate('Hares'), translate('Lynxes')]];
  for (const { time, hares, lynxes } of readings) {
    rows.push([time, hares, lynxes]);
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

const secondsText = (value) => translate('{number} s', { number: numberText(value) });
const perMinuteText = (number) => translate('{number} per minute', { number });
const plainText = (value) => numberText(value);

/** A number, or "no limit" for Infinity. */
function limitText(value) {
  if (value === Infinity) {
    return translate('no limit');
  }
  return numberText(value);
}

// place: where they stand in the settings, see index.html. key: the name in DEFAULTS, see model.js.
// text: how the value is shown. noLimitAt: at this position, the right end of the slider, the model
// gets Infinity.
const SLIDER_GROUPS = [
  {
    heading: 'Hare', place: 'tab_animals',
    sliders: [
      {
        key: 'hareLitter', label: 'Young per litter, at most',
        min: 1, max: 12, step: 1, text: plainText,
        hint: 'The better she has eaten, the more',
      },
      {
        key: 'hareMateSight', label: 'Sees a mate up to',
        min: 1, max: 40, step: 1, text: secondsText,
        hint: 'As far as it runs in this time',
      },
      {
        key: 'hareStarveTime', label: 'Starves without grass after',
        min: 10, max: 60, step: 1, text: secondsText,
      },
    ],
  },
  {
    heading: 'Lynx', place: 'tab_animals',
    sliders: [
      {
        key: 'lynxLitter', label: 'Young per litter, at most',
        min: 1, max: 8, step: 1, text: plainText,
        hint: 'The better she has eaten, the more',
      },
      {
        key: 'lynxSight', label: 'Sees hares up to',
        min: 1, max: 60, step: 1, text: secondsText,
        hint: 'As far as it runs in this time',
      },
      {
        key: 'lynxStarveTime', label: 'Starves without hares after',
        min: 10, max: 120, step: 1, text: secondsText,
      },
    ],
  },
  {
    place: 'tab_valley',
    sliders: [
      {
        key: 'grassTime', label: 'Eaten grass grows again in',
        min: 20, max: 400, step: 10, text: secondsText,
      },
      {
        key: 'haresPerBush', label: 'Hiding places in one bush',
        min: 0, max: 21, step: 1, noLimitAt: 21, text: limitText,
        hint: 'So many hares can hide in it at the same time',
      },
      {
        key: 'immigrants', label: 'Immigrants over the pass',
        min: 0, max: 10, step: 1, text: (value) => perMinuteText(numberText(value)),
        hint: 'For each species',
      },
      {
        key: 'carcassTime', label: 'Dead animals and skeletons stay for',
        min: 3, max: 60, step: 1, text: secondsText,
      },
    ],
  },
  {
    place: 'intervention_sliders',
    sliders: [
      {
        key: 'trapping', label: 'Intervention: trapping',     // the model needs it per second
        min: 0, max: 0.02, step: 0.0005,
        text: (value) => perMinuteText(percentText(1 - (1 - value) ** 60)),
        hint: 'Affects hares and lynxes equally',
      },
    ],
  },
  {
    heading: 'Hunting', place: 'intervention_sliders',
    isHunting: true,
    sliders: [
      {
        key: 'hareHunting', label: 'Hunters shoot hares',
        min: 0, max: 300, step: 20, text: (value) => perMinuteText(numberText(value)),
      },
      {
        key: 'lynxHunting', label: 'Hunters shoot lynxes',
        min: 0, max: 60, step: 5, text: (value) => perMinuteText(numberText(value)),
      },
    ],
  },
  {
    heading: 'After a restart', place: 'tab_valley',
    needsRestart: true,
    sliders: [
      {
        key: 'haresAtStart', label: 'Hares at the start',
        min: 50, max: 2000, step: 10, text: plainText,
      },
      {
        key: 'lynxesAtStart', label: 'Lynxes at the start',
        min: 0, max: 100, step: 2, text: plainText,
      },
      {
        key: 'bushShare', label: 'Bushes to hide in',         // the model needs a share of plots
        min: 0, max: 0.25, step: 0.005,
        text: (value) => numberText(Math.round(value * (SIZE / BUSH_PLOT) ** 2)),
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

/** What the model gets for a slider at this position. */
function valueAt(slider, position) {
  if (position === slider.noLimitAt) {
    return Infinity;
  }
  return position;
}

/** Where a slider stands for this value of the model. */
function positionOf(slider, value) {
  if (value === Infinity) {
    return slider.noLimitAt;
  }
  return value;
}

/** Writes the value of a setting next to its slider. If it is not the default value, that one
    follows in brackets. */
function showValue({ key, text }, value) {
  const output = byId('value_' + key);
  const shown = document.createElement('span');
  shown.textContent = text(value);
  output.replaceChildren(shown);
  if (value !== DEFAULTS[key]) {
    const usual = document.createElement('span');
    usual.className = 'usual';
    usual.textContent = translate('({value})', { value: text(DEFAULTS[key]) });
    output.append(' ', usual);
  }
}

/** The settings of the valley, also while the device test shows its own animals. */
function settingsOfValley() {
  return deviceTest === null ? model.settings : deviceTest.model.settings;
}

/** Builds one slider: name and value above it, perhaps a hint below it. Without needsRestart, the
    model takes over a new value at once. */
function createSlider(slider, needsRestart) {
  const { key, label, min, max, step, hint } = slider;
  const row = document.createElement('div');
  row.className = 'slider';

  const caption = document.createElement('label');
  caption.htmlFor = 'slider_' + key;
  const output = document.createElement('output');
  output.id = 'value_' + key;
  caption.append(createText('span', label), output);

  const input = document.createElement('input');
  input.type = 'range';
  input.id = 'slider_' + key;
  input.min = min;
  input.max = max;
  input.step = step;
  input.addEventListener('input', () => {
    changes[key] = valueAt(slider, Number(input.value));
    showValue(slider, changes[key]);
    if (!needsRestart) {
      settingsOfValley()[key] = changes[key];
    }
  });

  row.append(caption, input);
  if (hint) {
    row.append(createText('small', hint));
  }
  return row;
}

/** The switch for the hunting mode. Only when it is on, the sliders below it appear. */
function createHuntingSwitch() {
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.id = 'hunting_mode';
  checkbox.addEventListener('change', () => setHunting(checkbox.checked));
  const caption = document.createElement('label');
  caption.className = 'switch';
  caption.append(checkbox, createText('span', 'Hunting mode'));
  caption.append(createText('small', 'Tap an animal to shoot it'));
  return caption;
}

/** All groups of sliders from SLIDER_GROUPS, most of them with a heading. */
function createSliders() {
  for (const { heading, place, sliders, needsRestart, isHunting } of SLIDER_GROUPS) {
    if (heading) {
      byId(place).append(createText('h3', heading));
    }
    const group = document.createElement('div');
    for (const slider of sliders) {
      group.append(createSlider(slider, needsRestart));
    }
    if (isHunting) {
      group.id = 'hunting_sliders';
      byId(place).append(createHuntingSwitch());
    }
    byId(place).append(group);
  }
}

/** Switched off, as at the start, tapping an animal does nothing and there are no hunters. */
function setHunting(isOn) {
  hunting.isOn = isOn;
  byId('hunting_mode').checked = isOn;
  byId('hunting_sliders').hidden = !isOn;
  byId('shot_count').hidden = !isOn;
  byId('view').style.cursor = isOn ? 'crosshair' : 'auto';     // OrbitControls uses 'auto'
  if (!isOn) {
    for (const key of ['hareHunting', 'lynxHunting']) {
      delete changes[key];
      settingsOfValley()[key] = DEFAULTS[key];
    }
    showSettings();
  }
}

/** Puts all sliders to the chosen settings. */
function showSettings() {
  for (const { sliders } of SLIDER_GROUPS) {
    for (const slider of sliders) {
      const value = changes[slider.key] ?? DEFAULTS[slider.key];
      byId('slider_' + slider.key).value = positionOf(slider, value);
      showValue(slider, value);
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
  setHunting(false);
  restart();
});


// ----- God mode: lightning without a thunderstorm, and animals that rise out of the ground -----

/** The whole number that is written in a field, with its sign, or 0 if there is none. */
function numberIn(field) {
  const text = field.value.trim().replace('\u2212', '-');   // the long minus sign of some keyboards
  if (!/^[+-]?\d+$/.test(text)) {
    return 0;
  }
  return Number(text);
}

let godDeed = null;           // what the god mode has done last: { species, number }, or null

/** Writes next to the heading what the god mode has done last, for example "Hares +50". */
function showGodDeed() {
  let text = '';
  if (godDeed !== null) {
    const sign = godDeed.number < 0 ? '\u2212' : '+';      // a minus as wide as the plus
    text = translate(godDeed.species) + ' ' + sign + numberText(Math.abs(godDeed.number));
  }
  byId('god_text').textContent = text;
}

/** number above 0: so many animals come out of the ground. Below 0: lightning strikes so many.
    species: 'Hares' or 'Lynxes'. The model decides which animals and where, see model.js. */
function playGod(species, number) {
  if (deviceTest !== null) {
    return;
  }
  const animals = species === 'Hares' ? model.hares : model.lynxes;
  godDeed = null;
  if (number > 0) {
    godDeed = { species, number: model.raiseAnimals(animals, number) };
    sendBeams(animals, godDeed.number, speed);
  } else if (number < 0) {
    godDeed = { species, number: -model.strikeAnimals(animals, -number) };
  }
  showGodDeed();
  if (godDeed !== null) {
    setRunning(true);
    showNumbers();
  }
}

/** The buttons take the number without its sign. The Enter key takes it as it is written. */
function listenToGod(species, field, strikeButton, raiseButton) {
  strikeButton.addEventListener('click', () => playGod(species, -Math.abs(numberIn(field))));
  raiseButton.addEventListener('click', () => playGod(species, Math.abs(numberIn(field))));
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      playGod(species, numberIn(field));
    }
  });
}
listenToGod('Hares', byId('god_hares'), byId('strike_hares'), byId('raise_hares'));
listenToGod('Lynxes', byId('god_lynxes'), byId('strike_lynxes'), byId('raise_lynxes'));


// ----- Toolbar and speed -----

const SPEEDS = [1, 2, 5, 10];            // so many times faster than the clock

/** One button for each speed in SPEEDS. */
function createSpeedButtons() {
  for (const factor of SPEEDS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = factor + '×';
    button.addEventListener('click', () => {
      speed = factor;
      showSpeed();
    });
    byId('speeds').append(button);
  }
}

/** Marks the chosen speed. */
function showSpeed() {
  SPEEDS.forEach((factor, i) => {
    const button = byId('speeds').children[i];
    button.setAttribute('aria-label', translate('{number} times as fast', { number: factor }));
    setPressed(button, factor === speed);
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

byId('storm').addEventListener('click', () => {
  if (deviceTest === null && startStorm(model)) {
    stormTimes.push(model.time);
    setRunning(true);
    drawChart();
  }
});

function openSettings(isOpen) {
  byId('settings').hidden = !isOpen;
  setPressed(byId('toggle_settings'), isOpen);
  drawChart();                          // the curves may get more or less room
}

function openCurves(isOpen) {
  byId('curves').hidden = !isOpen;
  setPressed(byId('toggle_curves'), isOpen);
  drawChart();
}

/** Only a wide window has room for both. Otherwise base.css hides the curves until the settings
    are closed. */
function areCurvesCovered() {
  return getComputedStyle(byId('curves')).visibility === 'hidden';
}

byId('toggle_curves').addEventListener('click', () => {
  if (areCurvesCovered()) {
    openSettings(false);
    openCurves(true);
  } else {
    openCurves(byId('curves').hidden);
  }
});
byId('toggle_settings').addEventListener('click', () => openSettings(byId('settings').hidden));
byId('close_settings').addEventListener('click', () => openSettings(false));

/** Shows one tab of the settings. The buttons at the bottom belong to the sliders, so they are only
    there if the tab has some. */
function openTab(id) {
  for (const button of byId('tabs').children) {
    const isChosen = button.dataset.tab === id;
    setPressed(button, isChosen);
    byId(button.dataset.tab).hidden = !isChosen;
  }
  byId('settings_foot').hidden = byId(id).querySelector('.slider') === null;
  byId('settings_body').scrollTop = 0;
}

for (const button of byId('tabs').children) {
  button.addEventListener('click', () => openTab(button.dataset.tab));
}

/** Hides all windows, so that only the valley is left, or shows them again. See base.css. */
function toggleWindows() {
  const areHidden = document.body.classList.toggle('only_valley');
  if (areHidden) {
    document.activeElement.blur();      // otherwise the Enter key still presses a hidden button
  }
}

// The key B. Held down it counts only once, otherwise the windows would flicker
document.addEventListener('keydown', (event) => {
  const isB = event.key.toLowerCase() === 'b' && !event.ctrlKey && !event.metaKey && !event.altKey;
  const isWriting = event.target.closest('input[type="text"]') !== null;
  if (isB && !event.repeat && !isWriting && !byId('confirm').open) {
    toggleWindows();
  }
});

window.addEventListener('resize', fitToWindow);

// Curves and settings end above the toolbar, which may have several rows
new ResizeObserver(() => {
  const height = byId('bottom').offsetHeight + 12;
  document.body.style.setProperty('--bottom-height', height + 'px');
  drawChart();
}).observe(byId('bottom'));


// ----- Device test: how fast are the graphics, and how many animals are smooth? -----

// First part: it draws the same picture again and again, on every device in this size. So the
// results of different devices can be compared
const PICTURE_WIDTH = 1920;   // pixels
const PICTURE_HEIGHT = 1080;
const BLOCK_TIME = 100;       // ms, at least. For a single picture, some clocks are too coarse
const COMPARED_BLOCKS = 5;    // it ends when so many blocks are as fast as those before them
const STEADY = 0.05;          // by this share they may differ
const MOST_BLOCKS = 60;       // then it ends in any case

// Second part: more and more animals in the window as it is, until the pictures jerk
const FIRST_NUMBER = 1000;    // animals
const SMALLEST_NUMBER = 250;
const LARGEST_NUMBER = 32000; // movement.js has room for so many
const ACCURACY = 0.2;         // the limit is known when so many more animals are too many
const WARM_UP = 700;          // ms before it measures
const TEST_TIME = 2700;       // ms for each number, with the warm-up
const SMOOTH = 48;            // frames per second. Some screens only show 50
const USABLE = 28;            // frames per second

let deviceTest = null;        // the running test, or null
let testResults = null;       // of the last test, or null

byId('start_test').addEventListener('click', () => {
  stopStorm();
  deviceTest = {
    isFirstPart: true,
    pictures: 1,              // first part: it draws blocks of so many pictures
    blocks: [],               // and notes how many ms a picture has taken in each of them
    framesPerSecond: 0,       // the result of the first part
    numbers: [],              // second part: { animals, framesPerSecond, computingTime, tries }
    model,                    // comes back after the test, like the view
    partOfStep,
    cameraPlace: camera.position.clone(),
    target: orbit.target.clone(),
  };
  orbit.reset();
  orbit.enabled = false;
  byId('start_test').disabled = true;
  byId('message').hidden = true;
  showTestModel(new Model({}, 1));
  setPictureSize(PICTURE_WIDTH, PICTURE_HEIGHT, { pixelRatio: 1, plants: 1 });
  drawValley(0, 0, 1);
});

function showTestModel(testModel) {
  model = testModel;
  prepareAnimals(model);
  showMeadow();
  showTest();
}

/** Like showNextPicture(), but it measures the time. */
function showTestPicture(now) {
  if (deviceTest.isFirstPart) {
    measureGraphics(now);
  } else {
    measureAnimals(now);
  }
}

/** Draws so many pictures as fast as possible, without waiting for the screen. A graphics card may
    leave out a picture that nobody sees. So one pixel of each is copied to a buffer. At the end,
    the browser reads a pixel itself. For this it has to wait until all pictures are finished. */
function drawPictures(number) {
  const context = renderer.getContext();
  const { PIXEL_PACK_BUFFER, RGBA, UNSIGNED_BYTE } = context;
  const buffer = context.createBuffer();
  context.bindBuffer(PIXEL_PACK_BUFFER, buffer);
  context.bufferData(PIXEL_PACK_BUFFER, 4, context.STREAM_READ);
  for (let i = 0; i < number; i += 1) {
    renderer.render(scene, camera);
    context.readPixels(0, 0, 1, 1, RGBA, UNSIGNED_BYTE, 0);
  }
  context.bindBuffer(PIXEL_PACK_BUFFER, null);
  context.deleteBuffer(buffer);
  context.readPixels(0, 0, 1, 1, RGBA, UNSIGNED_BYTE, new Uint8Array(4));
}

/** The one in the middle when the numbers are sorted. A single hitch does not change it. */
function middleOf(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** True if the last blocks of pictures were as fast as those before them. */
function isSteady(blocks) {
  if (blocks.length < 2 * COMPARED_BLOCKS) {
    return false;
  }
  const last = middleOf(blocks.slice(-COMPARED_BLOCKS));
  const before = middleOf(blocks.slice(-2 * COMPARED_BLOCKS, -COMPARED_BLOCKS));
  return Math.abs(last - before) < STEADY * last;
}

/** First part: measures one block of pictures. */
function measureGraphics(now) {
  const { pictures, blocks } = deviceTest;
  const start = performance.now();
  drawPictures(pictures);
  const time = performance.now() - start;
  if (time < BLOCK_TIME) {
    deviceTest.pictures *= 2;
    return;
  }
  blocks.push(time / pictures);

  if (isSteady(blocks) || blocks.length >= MOST_BLOCKS) {
    deviceTest.framesPerSecond = 1000 / middleOf(blocks.slice(-COMPARED_BLOCKS));
    deviceTest.isFirstPart = false;
    fitToWindow();
    startTestNumber(FIRST_NUMBER, now);
  }
}

/** Second part: the valley with this number of animals. Nobody is born, so it stays the same. */
function startTestNumber(animals, now) {
  Object.assign(deviceTest, { animals, start: now, last: now, frameTimes: [], computingTime: 0 });
  showTestModel(new Model({
    haresAtStart: animals * 0.95,
    lynxesAtStart: animals * 0.05,
    hareLitter: 0,
    lynxLitter: 0,
    immigrants: 0,
  }, 1, animals));
}

/** Puts new animals in place of those that have died. */
function refillAnimals(animals, number, maxAge) {
  const missing = Math.ceil(number - animals.count);
  model.addManyAnimals(animals, missing, maxAge);
}

function measureAnimals(now) {
  const { animals, start, last, frameTimes } = deviceTest;
  const isMeasuring = now - start > WARM_UP;
  if (isMeasuring) {
    frameTimes.push(now - last);
  }
  deviceTest.last = now;

  const before = performance.now();
  model.step();
  refillAnimals(model.hares, animals * 0.95, 60);
  refillAnimals(model.lynxes, animals * 0.05, 60);
  const seconds = Math.max(0.001, (now - last) / 1000);
  drawValley(seconds, seconds, STEP_TIME / seconds);        // one step of the model per picture
  if (isMeasuring) {
    deviceTest.computingTime += performance.now() - before;
  }

  if (now - start > TEST_TIME && frameTimes.length > 3) {
    finishTestNumber(now);
  }
}

/** Notes the result for this number of animals, then goes on with the next one or ends. */
function finishTestNumber(now) {
  const { animals, frameTimes, computingTime, numbers } = deviceTest;
  const totalTime = frameTimes.reduce((sum, time) => sum + time, 0);
  noteResult(numbers, {
    animals,
    framesPerSecond: (1000 * frameTimes.length) / totalTime,
    computingTime: computingTime / frameTimes.length,
  });

  let next = nextTestNumber(numbers, SMOOTH);
  if (next === null && findLimit(numbers, SMOOTH).enough === 0) {
    next = nextTestNumber(numbers, USABLE);       // nothing is smooth on this device
  }
  if (next !== null) {
    startTestNumber(next, now);
    return;
  }
  testResults = { framesPerSecond: deviceTest.framesPerSecond, numbers };
  leaveTest();
}

/** Adds a result to the list. If there were two tries with a number, the better one counts. */
function noteResult(numbers, result) {
  const earlier = numbers.find(({ animals }) => animals === result.animals);
  if (earlier === undefined) {
    numbers.push({ ...result, tries: 1 });
    return;
  }
  earlier.tries += 1;
  if (result.framesPerSecond > earlier.framesPerSecond) {
    Object.assign(earlier, result);
  }
}

/** The limit is between two numbers of animals: with "enough", the device still shows so many
    frames per second, with "tooMany" it does not. If fewer animals were too slow before, that does
    not count: then something else has slowed down the device. */
function findLimit(numbers, leastFramesPerSecond) {
  let enough = 0;
  for (const { animals, framesPerSecond } of numbers) {
    if (framesPerSecond >= leastFramesPerSecond) {
      enough = Math.max(enough, animals);
    }
  }
  let tooMany = Infinity;
  for (const { animals } of numbers) {
    if (animals > enough) {
      tooMany = Math.min(tooMany, animals);
    }
  }
  return { enough, tooMany };
}

/** The next number of animals to try, or null if the limit is known. At first, the number is
    doubled or halved. Then it tries one in between, until both are close together. At the end,
    the larger one gets a second try, in case that something else has slowed down the device. */
function nextTestNumber(numbers, leastFramesPerSecond) {
  const { enough, tooMany } = findLimit(numbers, leastFramesPerSecond);
  if (tooMany === Infinity) {
    return enough < LARGEST_NUMBER ? 2 * enough : null;
  }
  if (enough === 0 && tooMany > SMALLEST_NUMBER) {
    return tooMany / 2;
  }
  if (enough > 0 && tooMany > (1 + ACCURACY) * enough) {
    return 10 * Math.round(Math.sqrt(enough * tooMany) / 10);
  }
  const { tries } = numbers.find(({ animals }) => animals === tooMany);
  return tries === 1 ? tooMany : null;
}

/** Ends the test, also in the middle. Brings back the valley and the view from before. */
function leaveTest() {
  if (deviceTest === null) {
    return;
  }
  model = deviceTest.model;
  partOfStep = deviceTest.partOfStep;
  camera.position.copy(deviceTest.cameraPlace);
  orbit.target.copy(deviceTest.target);
  orbit.enabled = true;
  deviceTest = null;
  byId('start_test').disabled = false;
  fitToWindow();
  showMeadow();
  showTest();
}

/** Only the first two digits, the test is not more exact: 4760 becomes 4800. */
function roundedText(number) {
  const step = 10 ** (Math.floor(Math.log10(number)) - 1);
  return numberText(Math.round(number / step) * step, 1);
}

/** The result of the first part in one sentence. */
function graphicsSummary() {
  return translate('Graphics: about {number} frames/s at {width} × {height} pixels.', {
    number: roundedText(testResults.framesPerSecond),
    width: PICTURE_WIDTH,
    height: PICTURE_HEIGHT,
  });
}

/** The result of the second part in one sentence. */
function animalsSummary() {
  const smooth = findLimit(testResults.numbers, SMOOTH).enough;
  const usable = findLimit(testResults.numbers, USABLE).enough;
  if (smooth >= LARGEST_NUMBER) {
    return translate('Even {number} animals are smooth on this device.', {
      number: numberText(LARGEST_NUMBER),
    });
  }
  if (smooth > 0) {
    return translate('Smooth up to about {smooth} animals.', { smooth: roundedText(smooth) });
  }
  if (usable > 0) {
    return translate('Usable up to about {usable} animals.', { usable: roundedText(usable) });
  }
  return translate('Even {number} animals are not smooth on this device.', {
    number: numberText(SMALLEST_NUMBER),
  });
}

/** Shows how far the test is, or its results. */
function showTest() {
  let text = '';
  if (deviceTest !== null && deviceTest.isFirstPart) {
    text = translate('Measuring the graphics …');
  } else if (deviceTest !== null) {
    text = translate('Testing {number} animals …', { number: numberText(deviceTest.animals) });
  } else if (testResults !== null) {
    text = graphicsSummary() + '\n' + animalsSummary();
  }
  byId('test_text').textContent = text;

  const table = byId('test_results');
  table.textContent = '';
  table.hidden = testResults === null;
  if (table.hidden) {
    return;
  }
  addTableRow(table, 'th', [
    translate('Animals'), translate('Frames/s'), translate('Computing time per frame'),
  ]);
  const sorted = [...testResults.numbers].sort((a, b) => a.animals - b.animals);
  for (const { animals, framesPerSecond, computingTime } of sorted) {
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

/** Writes all texts of this script again, for example in another language. */
function showAllTexts() {
  showNumbers();
  showMessage();
  showSpeed();
  showCopyButton();
  showSettings();
  showGodDeed();
  showTest();
  drawChart();
}
byId('language').addEventListener('change', showAllTexts);


// ----- Start and reset -----

/** Everything as on loading, only the language stays. */
function resetAll() {
  changes = {};
  seed = 1;
  speed = 1;
  leaveTest();
  testResults = null;
  byId('god_hares').value = 50;
  byId('god_lynxes').value = 50;
  godDeed = null;
  orbit.reset();
  chooseChart('time');
  openCurves(false);
  openSettings(false);
  openTab('tab_general');
  // Whoever wants less motion presses start
  setRunning(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  restart();
  setHunting(false);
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

// Build everything once, then the browser calls drawFrame() for every picture
buildLandscape();
buildPlants();
createSliders();
createSpeedButtons();
listenToPad(byId('pad'));
listenToKeys();
listenToShots(byId('view'), () => (deviceTest === null ? { model, camera } : null));
fitToWindow();
resetAll();
requestAnimationFrame((now) => {
  lastFrame = now;
  drawFrame(now);
});
