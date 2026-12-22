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

/** Adapts the picture to the size of the window and to the quality. */
function fitToWindow() {
  const { innerWidth, innerHeight } = window;
  renderer.setPixelRatio(QUALITIES[quality].pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < innerHeight ? 60 : 46;
  // The place at which the camera looks is a bit below the middle, so that one sees the mountains
  camera.setViewOffset(innerWidth, innerHeight, 0, -0.14 * innerHeight, innerWidth, innerHeight);
  thinOut(QUALITIES[quality].plants);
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
  watchQuality(seconds);
  if (deviceTest === null) {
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

// key: the name in DEFAULTS, see model.js. text: how the value is shown. noLimitAt: at this
// position, the right end of the slider, the model gets Infinity.
const SLIDER_GROUPS = [
  {
    heading: 'Hare',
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
    heading: 'Lynx',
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
    heading: 'Valley',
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
        key: 'trapping', label: 'Intervention: trapping',     // the model needs it per second
        min: 0, max: 0.02, step: 0.0005,
        text: (value) => perMinuteText(percentText(1 - (1 - value) ** 60)),
        hint: 'Affects hares and lynxes equally',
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
    heading: 'Hunting',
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
    heading: 'After a restart',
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
      model.settings[key] = changes[key];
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
  return caption;
}

/** All groups of sliders from SLIDER_GROUPS, each with its heading. */
function createSliders() {
  for (const { heading, sliders, needsRestart, isHunting } of SLIDER_GROUPS) {
    byId('sliders').append(createText('h2', heading));
    const group = document.createElement('div');
    for (const slider of sliders) {
      group.append(createSlider(slider, needsRestart));
    }
    if (isHunting) {
      group.id = 'hunting_sliders';
      const hint = createText('small', 'Tap an animal to shoot it');
      byId('sliders').append(createHuntingSwitch(), hint);
    }
    byId('sliders').append(group);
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
      model.settings[key] = DEFAULTS[key];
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

/** Writes below the fields what the god mode has done last, for example "Hares +50". */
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


// ----- Toolbar -----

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

/** The button says what it does: show the curves or hide them. */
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

const TEST_NUMBERS = [250, 500, 1000, 2000, 4000];        // numbers of animals, one after another
const WARM_UP = 700;          // ms before it measures
const TEST_TIME = 2700;       // ms for each number, with the warm-up
const SMOOTH = 50;            // frames per second
const USABLE = 28;            // frames per second
const TOO_SLOW = 20;          // frames per second. Then it does not try more animals
let deviceTest = null;        // the running test, or null
let testResults = [];         // of the last test: { animals, framesPerSecond, computingTime }

byId('start_test').addEventListener('click', () => {
  stopStorm();
  deviceTest = {
    results: [],
    model,                    // comes back after the test, like the view
    partOfStep,
    cameraPlace: camera.position.clone(),
    target: orbit.target.clone(),
  };
  orbit.reset();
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
  prepareAnimals(model);
  showMeadow();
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

/** Brings back the valley and the view from before the test. */
function endTest() {
  testResults = deviceTest.results;
  model = deviceTest.model;
  partOfStep = deviceTest.partOfStep;
  camera.position.copy(deviceTest.cameraPlace);
  orbit.target.copy(deviceTest.target);
  deviceTest = null;
  byId('start_test').disabled = false;
  showMeadow();
  showTest();
}

/** The largest number of animals with at least so many frames per second, or 0. */
function mostAnimals(leastFramesPerSecond) {
  const enough = testResults.filter((result) => result.framesPerSecond >= leastFramesPerSecond);
  return enough.length > 0 ? enough.at(-1).animals : 0;
}

/** The result of the test in one sentence. */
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

/** Writes all texts of this script again, for example in another language. */
function showAllTexts() {
  showNumbers();
  showMessage();
  showSpeed();
  showCurvesButton();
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
  deviceTest = null;
  testResults = [];
  byId('start_test').disabled = false;
  byId('god_hares').value = 50;
  byId('god_lynxes').value = 50;
  godDeed = null;
  orbit.reset();
  chooseChart('time');
  openCurves(false);
  openSettings(false);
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
