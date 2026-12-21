/*
 * Everything that grows: forest, bushes and trees on the meadow, grass and flowers.
 *
 * Leaves, needles and blades of grass are small pictures with gaps. They are painted here as well,
 * so that the page does not need any picture files.
 */
'use strict';

// ----- Pictures of leaves, needles and grass. They have gaps through which one can look -----

/** paint(x, y) returns brightness and opacity of a pixel, all numbers from 0 to 1. */
function paintPicture(paint) {
  const PIXELS = 128;
  const pixels = new Uint8Array(PIXELS * PIXELS * 4);
  for (let row = 0; row < PIXELS; row += 1) {
    for (let column = 0; column < PIXELS; column += 1) {
      const [brightness, opacity] = paint((column + 0.5) / PIXELS, (row + 0.5) / PIXELS);
      const value = 255 * brightness;
      const alpha = 255 * Math.max(0, Math.min(1, opacity));
      pixels.set([value, value, value, alpha], (row * PIXELS + column) * 4);
    }
  }
  return finishPicture(pixels, PIXELS);
}

/** Turns the pixels into a picture for the graphics card, with smaller copies for far away. */
function finishPicture(pixels, pixelsPerSide) {
  pixels.set([255, 255, 255, 255]);               // the corner without gaps, see addPoint()
  const picture = new THREE.DataTexture(pixels, pixelsPerSide, pixelsPerSide, THREE.RGBAFormat);
  picture.magFilter = THREE.LinearFilter;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}

/** A twig with many leaves. One half of every leaf is darker, as if it was folded. */
function paintLeaves() {
  const random = createRandom(21);
  const leaves = [];
  for (let i = 0; i < 26; i += 1) {
    const angle = random() * 2 * Math.PI;
    const distance = 0.3 * Math.sqrt(random());
    const turn = angle + 1.6 * (random() - 0.5);
    leaves.push({
      x: 0.5 + distance * Math.cos(angle),
      y: 0.5 + distance * Math.sin(angle),
      cos: Math.cos(turn),
      sin: Math.sin(turn),
      length: 0.17 + 0.05 * random(),
      brightness: 0.62 + 0.38 * (i / 26),         // the last ones lie on top
    });
  }
  return paintPicture((x, y) => {
    let result = [0.7, 0];
    for (const leaf of leaves) {
      const along = ((x - leaf.x) * leaf.cos + (y - leaf.y) * leaf.sin) / leaf.length;
      const across = ((y - leaf.y) * leaf.cos - (x - leaf.x) * leaf.sin) / leaf.length;
      if (along > 0 && along < 1) {
        const width = 0.33 * Math.sin(Math.PI * along ** 0.75);
        const opacity = 0.5 + (width - Math.abs(across)) * leaf.length * 90;
        if (opacity > 0.5) {
          result = [leaf.brightness * (across > 0 ? 1 : 0.84), opacity];
        }
      }
    }
    return result;
  });
}

/** A picture that consists of many thin lines: twigs and needles. */
class NeedlePicture {
  constructor() {
    this.size = 256;
    this.pixels = new Uint8Array(this.size * this.size * 4).fill(150);
    for (let i = 3; i < this.pixels.length; i += 4) {
      this.pixels[i] = 0;                         // transparent
    }
  }

  /** A line that gets thinner towards its end. All numbers from 0 to 1. */
  addLine(x1, y1, x2, y2, width, brightness) {
    const { size, pixels } = this;
    const wayX = x2 - x1;
    const wayY = y2 - y1;
    const length = wayX * wayX + wayY * wayY;
    const pixelAt = (value) => Math.max(0, Math.min(size - 1, Math.floor(value * size)));
    const firstColumn = pixelAt(Math.min(x1, x2) - width);
    const lastColumn = pixelAt(Math.max(x1, x2) + width);
    const firstRow = pixelAt(Math.min(y1, y2) - width);
    const lastRow = pixelAt(Math.max(y1, y2) + width);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const x = (column + 0.5) / size - x1;
        const y = (row + 0.5) / size - y1;
        const part = Math.max(0, Math.min(1, (x * wayX + y * wayY) / length));
        const distance = Math.hypot(x - part * wayX, y - part * wayY);
        const cover = 0.5 + (0.5 * width * (1 - 0.6 * part) - distance) * size;
        const pixel = (row * size + column) * 4;
        if (cover > 0.3 && 255 * Math.min(1, cover) >= pixels[pixel + 3]) {
          const value = 255 * brightness;
          pixels.set([value, value, value, 255 * Math.min(1, cover)], pixel);
        }
      }
    }
  }

  /** A twig with short needles on both sides that point forwards. */
  addTwig(random, x1, y1, x2, y2, needleLength) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    const alongX = (x2 - x1) / length;
    const alongY = (y2 - y1) / length;
    this.addLine(x1, y1, x2, y2, 0.011, 0.3);
    for (let way = 0; way < length; way += 0.0085) {
      const part = way / length;
      const x = x1 + alongX * way;
      const y = y1 + alongY * way;
      for (const side of [1, -1]) {
        const reach = needleLength * (0.75 + 0.5 * random()) * (1 - 0.45 * part);
        const spread = 0.62 + 0.3 * random();
        this.addLine(x, y,
          x + (alongX * 0.75 - side * alongY * spread) * reach,
          y + (alongY * 0.75 + side * alongX * spread) * reach,
          0.0085, 0.32 + 0.33 * part + 0.35 * random());
      }
    }
  }

  finish() {
    return finishPicture(this.pixels, this.size);
  }
}

/** A spruce branch that grows to the right: side twigs on both sides, short ones at the tip. */
function paintNeedles() {
  const random = createRandom(41);
  const picture = new NeedlePicture();
  for (let twig = 0; twig < 24; twig += 1) {
    const x = 0.05 + 0.82 * (twig / 23);
    const side = twig % 2 === 0 ? 1 : -1;
    const length = (0.4 * (1 - x) ** 0.6 + 0.07) * (0.8 + 0.35 * random());
    const angle = 0.95 - 0.35 * x + 0.15 * random();
    picture.addTwig(random, x, 0.5, Math.min(0.98, x + Math.cos(angle) * length),
      0.5 + side * Math.sin(angle) * length, 0.052);
  }
  picture.addTwig(random, 0, 0.5, 0.95, 0.5, 0.055);
  return picture.finish();
}

/** Hanging twigs side by side, for trees far away. The picture fits to itself on both sides. */
function paintSkirt() {
  const random = createRandom(43);
  const picture = new NeedlePicture();
  for (let line = 0; line < 160; line += 1) {     // dense and dark at the top
    const x = (line + 0.5) / 160;
    picture.addLine(x, 1, x, 0.42 + 0.1 * random(), 0.012, 0.42 + 0.1 * random());
  }
  for (let twig = 0; twig < 15; twig += 1) {
    const x = (twig + 0.5 * random()) / 15;
    const bottom = 0.03 + 0.3 * random();
    const lean = 0.05 * (random() - 0.5);
    for (const shift of [-1, 0, 1]) {   // what drops out on the left comes in on the right
      picture.addTwig(createRandom(twig + 50), x + shift, 0.95, x + shift + lean, bottom, 0.055);
    }
  }
  const skirt = picture.finish();
  skirt.wrapS = THREE.RepeatWrapping;
  return skirt;
}

/** Many blades of grass, dark at the bottom. */
function paintGrass() {
  const random = createRandom(31);
  const blades = [];
  for (let i = 0; i < 24; i += 1) {
    blades.push({
      x: 0.12 + 0.76 * random(),
      lean: 0.3 * (random() - 0.5),
      height: 0.45 + 0.5 * random(),
      width: 0.013 + 0.01 * random(),
      brightness: 0.7 + 0.3 * random(),
    });
  }
  return paintPicture((x, y) => {
    let result = [0.75, 0];
    for (const { x: foot, lean, height, width, brightness } of blades) {
      const part = y / height;
      if (part < 1) {
        const distance = Math.abs(x - foot - lean * part * part);
        const opacity = 0.5 + (width * (1 - part * part) - distance) * 90;
        if (opacity > 0.5) {
          result = [brightness * (0.6 + 0.4 * part), opacity];
        }
      }
    }
    return result;
  });
}


// ----- Plants -----

/** Leaves have their light side outside, also when one looks at their back. */
const BOTH_SIDES = `
  #include <normal_fragment_begin>
  normal = normalize(vNormal);`;

// Far away, the graphics card uses a smaller picture, in which thin leaves become transparent.
// This makes them opaque again.
const KEEP_LEAVES = `
  #include <map_fragment>
  #ifdef USE_MAP
    vec2 pixels = vec2(textureSize(map, 0));
    vec2 pixelX = dFdx(vMapUv) * pixels;
    vec2 pixelY = dFdy(vMapUv) * pixels;
    float smaller = 0.5 * log2(max(1.0, max(dot(pixelX, pixelX), dot(pixelY, pixelY))));
    diffuseColor.a *= 1.0 + 0.3 * smaller;
  #endif`;

/** Material without additions. Where the picture has a gap, nothing is drawn. */
function createLeafMaterial(picture) {
  return new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    map: picture,
    alphaTest: picture === null ? 0 : 0.5,
  });
}

/** Material for leaves and needles. sway: how far the wind moves them. */
function createPlantMaterial(sway, picture = null) {
  const material = createLeafMaterial(picture);
  material.onBeforeCompile = (program) => {
    program.uniforms.windTime = windTime;
    program.vertexShader = program.vertexShader
      .replace('void main() {', 'uniform float windTime; void main() {')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec2 spot = instanceMatrix[3].xz;
        float push = sin(windTime * 1.3 + spot.x * 0.21 + spot.y * 0.13 + position.y * 2.0)
          + 0.5 * sin(windTime * 3.1 + spot.x + position.x * 3.0);
        transformed.xz += push * position.y * ${sway.toFixed(4)};`);
    program.fragmentShader = program.fragmentShader
      .replace('#include <map_fragment>', KEEP_LEAVES)
      .replace('#include <normal_fragment_begin>', BOTH_SIDES);
  };
  material.customProgramCacheKey = () => 'plant ' + sway;
  return material;
}

const TRUNK = new THREE.CylinderGeometry(0.4, 1, 1, 6, 1, true);

/** A spruce of height 1 for the forest far away: skirts of hanging twigs, one above the other. */
function buildFarSpruce() {
  const SKIRTS = 5;
  const SIDES = 6;
  const random = createRandom(5);
  const body = new Body();
  const tips = new THREE.Color('#93b072');
  const inner = new THREE.Color('#4f6b45');
  body.addShape(new THREE.CylinderGeometry(0.4, 1, 1, 3, 1, true), '#5b4534', [0, 0.11, 0],
    [0.02, 0.26, 0.02]);
  for (let skirt = 0; skirt < SKIRTS; skirt += 1) {
    const part = skirt / SKIRTS;
    const bottom = 0.05 + 0.83 * part ** 0.9;
    const radius = 0.2 * (1 - part) ** 0.85 + 0.015;
    const top = Math.min(1, bottom + 0.33);
    const shift = random();
    for (let side = 0; side < SIDES; side += 1) {
      // Every side is a triangle of its own, so that the picture runs around the tree
      const corner = (number) => {
        const angle = ((number % SIDES) / SIDES + 0.5 * (skirt % 2)) * 2 * Math.PI;
        const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
        return body.addPoint(cos * radius, bottom, sin * radius, cos * 0.8, 0.6, sin * 0.8, tips,
          [shift + number * 0.5, 0]);
      };
      const middle = ((side + 0.5) / SIDES + 0.5 * (skirt % 2)) * 2 * Math.PI;
      const apex = body.addPoint(0, top, 0, Math.cos(middle) * 0.5, 0.8, Math.sin(middle) * 0.5,
        inner, [shift + (side + 0.5) * 0.5, 1]);
      body.triangles.push(apex, corner(side + 1), corner(side));
    }
  }
  return body.finish();
}

/** A spruce of height 1 for the meadow: every branch is a picture that hangs down in a bow. */
function buildSpruce() {
  const LEVELS = 15;
  const random = createRandom(6);
  const body = new Body();
  const dark = new THREE.Color('#47643d');
  const light = new THREE.Color('#a3bf7c');
  const outwards = new THREE.Vector3();
  const sideways = new THREE.Vector3();
  body.addShape(TRUNK, '#66574a', [0, 0.46, 0], [0.016, 0.95, 0.016]);
  // A dark core, so that one cannot look through the tree
  body.addShape(new THREE.ConeGeometry(1, 1, 8, 1, true), '#3d5634', [0, 0.48, 0],
    [0.085, 0.78, 0.085]);

  for (let level = 0; level < LEVELS; level += 1) {
    const part = level / (LEVELS - 1);            // 0 at the bottom, 1 at the top
    const length = 0.2 * (1 - part) ** 0.8 + 0.035;
    const branches = 9 - Math.floor(part * 3.5);
    for (let branch = 0; branch < branches; branch += 1) {
      const angle = ((branch + 0.7 * random() + 0.5 * (level % 2)) / branches) * 2 * Math.PI;
      const tilt = (branch % 2 === 0 ? 1 : -1) * (0.35 + 0.45 * random());
      const reach = length * (0.85 + 0.3 * random());
      const width = 0.7 * reach;
      const rise = between(-0.12, 0.75, part ** 2) + 0.1 * random();
      const y0 = 0.1 + 0.83 * part + 0.025 * random();
      const shade = random();
      outwards.set(Math.cos(angle), 0, Math.sin(angle));
      sideways.set(-outwards.z, 0, outwards.x);

      // Three pairs of points from the trunk to the tip
      const rows = [0, 0.55, 1].map((along) => {
        const bow = (rise * along - 0.45 * (1 - part) * along * along) * reach;
        const color = dark.clone().lerp(light, along * (0.45 + 0.55 * shade));
        return [-1, 1].map((edge) => body.addPoint(
          outwards.x * along * reach + sideways.x * edge * width * Math.cos(tilt),
          y0 + bow + edge * width * Math.sin(tilt),
          outwards.z * along * reach + sideways.z * edge * width * Math.cos(tilt),
          outwards.x * 0.65, 0.75, outwards.z * 0.65, color, [along, 0.5 + edge / 2]));
      });
      for (const row of [0, 1]) {
        body.addSquare(rows[row][0], rows[row + 1][0], rows[row + 1][1], rows[row][1]);
      }
    }
  }
  return body.finish();
}

/** Twigs on some balls [x, y, z, radius]. Those below are darker. */
function addTwigs(body, balls, number, size, darkColor, lightColor) {
  const random = createRandom(number);
  const dark = new THREE.Color(darkColor);
  const light = new THREE.Color(lightColor);
  const highest = Math.max(...balls.map(([, y, , radius]) => y + radius));
  const outwards = new THREE.Vector3();
  const along = new THREE.Vector3();
  const across = new THREE.Vector3();
  for (let twig = 0; twig < number; twig += 1) {
    const [x0, y0, z0, radius] = balls[twig % balls.length];
    outwards.set(random() - 0.5, random() - 0.4, random() - 0.5).normalize();
    const x = x0 + outwards.x * radius;
    const y = Math.max(size * 0.5, y0 + outwards.y * radius);
    const z = z0 + outwards.z * radius;

    // The picture stands across the direction outwards, but not exactly
    along.set(random() - 0.5, random() - 0.5, random() - 0.5).cross(outwards).normalize();
    across.copy(along).cross(outwards);
    along.addScaledVector(outwards, 0.9 * (random() - 0.5)).normalize();
    const brightness = (0.2 + 0.8 * (y / highest)) * (0.7 + 0.3 * random());
    const color = dark.clone().lerp(light, brightness);
    // alongSide and acrossSide are -1 or 1: the four corners of the picture
    const corner = (alongSide, acrossSide) => body.addPoint(
      x + (along.x * alongSide + across.x * acrossSide) * size,
      y + (along.y * alongSide + across.y * acrossSide) * size,
      z + (along.z * alongSide + across.z * acrossSide) * size,
      outwards.x, outwards.y + 0.4, outwards.z, color,
      [0.5 + alongSide / 2, 0.5 + acrossSide / 2]);
    body.addSquare(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
  }
}

/** A bush with the radius in which the model hides hares. Near the camera it has many small twigs,
    farther away a few large ones. */
function buildBush(isNear) {
  const body = new Body();
  const core = new THREE.SphereGeometry(1, isNear ? 8 : 6, isNear ? 6 : 4);
  const coreSize = isNear ? 0.85 : 1.35;
  body.addShape(core, '#4a6131', [0, 0.35, 0], [coreSize, 0.75 * coreSize, coreSize]);
  addTwigs(body, [
    [0, 0.85, 0, 1.1], [0.95, 0.5, 0.35, 0.8], [-0.8, 0.6, 0.7, 0.8], [-0.7, 0.45, -0.8, 0.85],
    [0.5, 0.5, -0.95, 0.8], [0.35, 0.45, 1.05, 0.7], [0, 0.2, 0, 1.45], [0, 0.4, 0, 1.3],
  ], isNear ? 104 : 22, isNear ? 0.58 : 1.05, '#567036', '#b3c677');
  return body.finish();
}

/** A trembling aspen of height 1 with a light trunk. */
function buildAspen() {
  const body = new Body();
  body.addShape(TRUNK, '#dcd6c6', [0, 0.35, 0], [0.018, 0.72, 0.018]);
  addTwigs(body, [
    [0, 0.72, 0, 0.16], [0.1, 0.58, 0.04, 0.13], [-0.09, 0.55, 0.07, 0.13],
    [-0.03, 0.6, -0.11, 0.13], [0.02, 0.86, 0.01, 0.1], [0.08, 0.76, -0.06, 0.12],
  ], 96, 0.075, '#748c45', '#cdd684');
  return body.finish();
}

/** A stone: a ball with dents and bumps from the noise, flat at the bottom. */
function buildRock() {
  const shape = new THREE.IcosahedronGeometry(1, 2);
  const points = shape.attributes.position;
  for (let i = 0; i < points.count; i += 1) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const size = 0.75 + 0.5 * noiseA(x * 1.4 + 5 + y, z * 1.4 + 5 - y);
    points.setXYZ(i, x * size, Math.max(-0.3, y * size * 0.75), z * size);
  }
  shape.computeVertexNormals();
  return shape;
}

const leafPicture = paintLeaves();
const needlePicture = paintNeedles();
const skirtPicture = paintSkirt();
const grassBladesPicture = paintGrass();  // not grassPicture, the model's grass in landscape.js
const crowds = {};            // all plants and stones on the meadow

const FOREST_TREES = 3000;
const farSpruces = addCrowd(buildFarSpruce(), createPlantMaterial(0.004, skirtPicture),
  FOREST_TREES);

/** Forest on the slopes. It always stands at the same places. */
function plantForest() {
  const random = createRandom(1);
  const nearSpruces = addCrowd(buildSpruce(), createPlantMaterial(0.005, needlePicture), 150);
  const aspens = addCrowd(buildAspen(), createPlantMaterial(0.006, leafPicture), 160);
  const color = new THREE.Color();
  while (farSpruces.count < FOREST_TREES) {
    const x = (random() - 0.5) * 1000;
    const z = (random() - 0.5) * 900;
    const distance = distanceFromMeadow(x, z);
    const y = landscapeHeight(x, z);
    const isThicket = roughNoise(noiseB, x * 0.02, z * 0.02, 2, 64) > 0.4 + 0.3 * random();
    if (distance < 9 || y > 70 + 25 * random() || !isThicket) {
      continue;
    }
    const direction = random() * 6.3;
    const height = 13 + 17 * random();
    const isAspen = distance < 60 && aspens.count < roomIn(aspens) && random() < 0.3;
    const isNear = distance < 30 && nearSpruces.count < roomIn(nearSpruces);
    let crowd = isNear ? nearSpruces : farSpruces;
    if (isAspen) {
      crowd = aspens;
    }
    const width = isAspen ? height * 0.95 : height * (0.8 + 0.4 * random());
    putCopy(crowd, crowd.count, x, y - 0.4, z, Math.sin(direction), Math.cos(direction), 0,
      width, isAspen ? height * 0.8 : height, width);
    crowd.setColorAt(crowd.count, color.setScalar(0.75 + 0.45 * random()));
    crowd.count += 1;
  }
}

/** The crowds for the plants on the meadow. Where they stand comes from the model, see
    plantMeadow(). */
function buildMeadowPlants() {
  const leaves = createPlantMaterial(0.012, leafPicture);
  crowds.nearBushes = addCrowd(buildBush(true), leaves, 1600);
  crowds.farBushes = addCrowd(buildBush(false), leaves, 1600);
  crowds.spruces = addCrowd(buildSpruce(), createPlantMaterial(0.005, needlePicture), 300);
  crowds.aspens = addCrowd(buildAspen(), createPlantMaterial(0.006, leafPicture), 300);
  crowds.rocks = addCrowd(buildRock(), new THREE.MeshLambertMaterial({ color: '#98968f' }), 600);
  for (const crowd of Object.values(crowds)) {
    crowd.castShadow = true;
    crowd.receiveShadow = crowd === crowds.rocks;
  }
}

/** Adds one more copy to a crowd of plants or stones. shade: 1 is the usual brightness. */
function plant(crowd, { x, z, direction, width, height, shade }) {
  if (crowd.count < roomIn(crowd)) {
    putCopy(crowd, crowd.count, x, floorHeight(x, z) - 0.05, z, Math.sin(direction),
      Math.cos(direction), 0, width, height, width);
    crowd.setColorAt(crowd.count, new THREE.Color().setScalar(shade));
    crowd.count += 1;
  }
}

/** Tells the graphics card that there are new places and colors. */
function finishPlanting(crowd) {
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor !== null) {
    crowd.instanceColor.needsUpdate = true;
  }
}

let bushes = [];              // places and sizes of all bushes
let sortedFor = { x: 0, z: 0 };         // the place of the camera when they were last sorted

/** Draws bushes near this place with many twigs, all others with a few. */
function sortBushes(x, z) {
  crowds.nearBushes.count = 0;
  crowds.farBushes.count = 0;
  for (const bush of bushes) {
    const isNear = Math.hypot(bush.x - x, bush.z - z) < 38;
    plant(isNear ? crowds.nearBushes : crowds.farBushes, bush);
  }
  finishPlanting(crowds.nearBushes);
  finishPlanting(crowds.farBushes);
  sortedFor = { x, z };
}

/** Puts the bushes where the model has them. Some have a stone, and from some a tree grows. */
function plantMeadow(model) {
  const random = createRandom(3);
  bushes = [];
  for (const crowd of Object.values(crowds)) {
    crowd.count = 0;
  }
  for (let plot = 0; plot < model.hasBush.length; plot += 1) {
    if (!model.hasBush[plot]) {
      continue;
    }
    const x = model.bushX[plot] - HALF;
    const z = model.bushY[plot] - HALF;
    const direction = random() * 6.3;
    const shade = 0.75 + 0.4 * random();
    bushes.push({
      x, z, direction, shade, width: 0.95 + 0.2 * random(), height: 0.85 + 0.5 * random(),
    });
    const chance = random();
    if (chance < 0.07) {
      const height = 9 + 9 * random();
      plant(crowds.spruces, { x, z, direction, width: height * 0.95, height, shade: shade + 0.1 });
    } else if (chance < 0.12) {
      const height = 9 + 6 * random();
      plant(crowds.aspens, { x, z, direction, width: height, height, shade: shade + 0.1 });
    } else if (chance < 0.3) {
      const size = 0.4 + 0.7 * random();
      plant(crowds.rocks, { x: x + 1.9, z: z + 1.1, direction, width: size, height: size, shade });
    }
  }
  for (const crowd of Object.values(crowds)) {
    finishPlanting(crowd);
  }
  sortBushes(sortedFor.x, sortedFor.z);
}


// ----- Grass and flowers -----

const GROUND_COVER = `
  attribute vec4 spotInPatch;           // place in the patch, height, direction
  attribute vec3 tint;
  uniform vec2 patchCenter;
  uniform float windTime;
  ${MEADOW}
`;

/** Plants many copies of a shape on the patch. When the camera moves on, what drops out at one end
    comes in at the other end. Grass has a picture and the color of the ground below it. */
function addGroundCover(shape, number, tints, picture = null) {
  const random = createRandom(number);
  const isGrass = picture !== null;
  const copies = new THREE.InstancedBufferGeometry();
  copies.index = shape.index;
  for (const name of ['position', 'normal', 'color', 'uv']) {
    copies.setAttribute(name, shape.attributes[name]);
  }
  const spots = new Float32Array(number * 4);
  const tintNumbers = new Float32Array(number * 3);
  for (let i = 0; i < number; i += 1) {
    spots.set([random() * PATCH, random() * PATCH, 0.65 + 0.6 * random(), random() * 6.3], i * 4);
    const color = new THREE.Color(tints[Math.floor(random() * tints.length)]);
    color.multiplyScalar(0.85 + 0.3 * random()).toArray(tintNumbers, i * 3);
  }
  copies.setAttribute('spotInPatch', new THREE.InstancedBufferAttribute(spots, 4));
  copies.setAttribute('tint', new THREE.InstancedBufferAttribute(tintNumbers, 3));
  copies.instanceCount = number;

  const material = createLeafMaterial(picture);
  material.onBeforeCompile = (program) => {
    Object.assign(program.uniforms, {
      patchCenter, windTime,
      noisePicture: { value: noisePicture }, grassPicture: { value: grassPicture },
    });
    program.vertexShader = program.vertexShader
      .replace('void main() {', GROUND_COVER + 'void main() {')
      .replace('#include <color_vertex>', `
        // The copy of the patch that is closest to the center
        vec2 spot = spotInPatch.xy
          + ${PATCH}.0 * floor((patchCenter - spotInPatch.xy) / ${PATCH}.0 + 0.5);
        #include <color_vertex>
        vColor.rgb *= tint;
        ${isGrass ? 'vColor.rgb *= meadowColor(spot);' : ''}`)
      .replace('#include <begin_vertex>', `
        vec2 edge = abs(spot - patchCenter) / ${PATCH / 2}.0;
        float size = 1.0 - smoothstep(0.7, 1.0, length(edge));
        size *= step(max(abs(spot.x), abs(spot.y)), ${HALF + 3}.0);
        size *= smoothstep(0.3, 0.8, grassAt(spot));
        float height = size * spotInPatch.z;
        float s = sin(spotInPatch.w);
        float c = cos(spotInPatch.w);
        float gust = texture2D(noisePicture, spot * 0.012 - windTime * 0.03).r - 0.35;
        float sway = gust * 0.5 + 0.08 * sin(windTime * 2.6 + spot.x * 1.7 + spot.y);
        sway *= position.y * position.y * height;           // the tips move most
        vec3 transformed = vec3(
          spot.x + size * (c * position.x - s * position.z) + sway,
          floorHeight(spot) + position.y * height - 0.02,
          spot.y + size * (s * position.x + c * position.z) + 0.4 * sway
        );`);
    program.fragmentShader = program.fragmentShader
      .replace('#include <map_fragment>', KEEP_LEAVES)
      .replace('#include <normal_fragment_begin>', BOTH_SIDES);
  };
  material.customProgramCacheKey = () => 'ground cover ' + isGrass;

  const cover = new THREE.Mesh(copies, material);
  cover.frustumCulled = false;
  cover.receiveShadow = true;
  scene.add(cover);
  return cover;
}

/** Three pictures with blades of grass that cross each other. */
function buildTuft() {
  const body = new Body();
  const color = new THREE.Color(1.3, 1.3, 1.3);
  for (let picture = 0; picture < 3; picture += 1) {
    const angle = (picture / 3) * Math.PI + 0.3;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const corner = (x, y) => {
      const sideways = (x - 0.5) * 1.25;
      return body.addPoint(cos * sideways, y * 0.45, sin * sideways, 0, 1, 0, color, [x, y]);
    };
    body.addSquare(corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1));
  }
  return body.finish();
}

/** Stem and petals. The petals are white here and get their color from tint. */
function buildFlower() {
  const body = new Body();
  const green = new THREE.Color('#5c7a35');
  const white = new THREE.Color('#ffffff');
  const yellow = new THREE.Color('#ffd75e');
  const up = [0, 1, 0];
  body.triangles.push(body.addPoint(0.018, 0, 0, ...up, green),
    body.addPoint(-0.018, 0, 0, ...up, green), body.addPoint(0, 0.5, 0, ...up, green));
  const PETALS = 6;
  for (let petal = 0; petal < PETALS; petal += 1) {
    const angle = (petal / PETALS) * 2 * Math.PI;
    const corner = (turn, distance, y, color) => body.addPoint(
      Math.cos(angle + turn) * distance, y, Math.sin(angle + turn) * distance, ...up, color);
    body.triangles.push(corner(0, 0, 0.5, yellow), corner(-0.45, 0.11, 0.54, white),
      corner(0.45, 0.11, 0.54, white));
  }
  return body.finish();
}

const GRASS_TUFTS = 12500;
let grass = null;
let flowers = null;

/** For slow devices: draws only this share of the blades of grass and of the trees far away. */
function thinOut(share) {
  grass.geometry.instanceCount = Math.round(GRASS_TUFTS * share);
  farSpruces.count = Math.round(FOREST_TREES * share);
}

/** Shows grass and flowers around this place, if the camera is not too far away to see them. */
function moveGroundCover(x, z, cameraDistance) {
  patchCenter.value.set(x, z);
  grass.visible = cameraDistance < 150;
  flowers.visible = cameraDistance < 90;
  if (Math.hypot(x - sortedFor.x, z - sortedFor.z) > 8) {
    sortBushes(x, z);
  }
}

/** Everything that grows, once at the start. */
function buildPlants() {
  plantForest();
  buildMeadowPlants();
  grass = addGroundCover(buildTuft(), GRASS_TUFTS, ['#ffffff', '#f2ffe6', '#fffbee'],
    grassBladesPicture);
  flowers = addGroundCover(buildFlower(), 700,
    ['#ffffff', '#ffffff', '#ffe066', '#d58be0', '#f08fb0', '#9fb2f5']);
}
