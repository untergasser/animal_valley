/*
 * The landscape: sky, light, meadow and mountains. What grows there is in plants.js.
 *
 * x goes to the right, z towards the camera and y up. The model has its corner at 0, the drawing
 * has its center there: that is why HALF is subtracted so often. 1 is the length of a hare.
 *
 * Texts like MEADOW are programs for the graphics card, in the language GLSL. Three.js has
 * finished programs for light and shadow, here they get additions.
 */
'use strict';

const SIZE = DEFAULTS.size;             // the landscape is made for a meadow of this size
const HALF = SIZE / 2;
const HORIZON = '#cfe0e6';              // color of the sky far away, also of the haze
const STORM_HORIZON = '#56626b';        // the same during a thunderstorm
const SUN = [-62, 70, 48];              // the light comes from there
const windTime = { value: 0 };          // in seconds, moves clouds, leaves and grass
const gloom = { value: 0 };             // from 0 (sunshine) to 1 (thunderstorm), see darken()

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HORIZON, 120, 1050);


// ----- Irregular shapes and colors: noise -----

/** Returns a function for soft irregular hills between 0 and 1. They repeat after a period. */
function createNoise(seed) {
  const POINTS = 64;
  const numbers = Float32Array.from({ length: POINTS * POINTS }, createRandom(seed));
  return (x, z, period = POINTS) => {
    const column = Math.floor(x);
    const row = Math.floor(z);
    const numberAt = (c, r) => {
      const wrappedColumn = (((c % period) + period) % period) % POINTS;
      const wrappedRow = (((r % period) + period) % period) % POINTS;
      return numbers[wrappedRow * POINTS + wrappedColumn];
    };
    const partX = smoothStep(0, 1, x - column);
    const partZ = smoothStep(0, 1, z - row);
    const front = between(numberAt(column, row), numberAt(column + 1, row), partX);
    const back = between(numberAt(column, row + 1), numberAt(column + 1, row + 1), partX);
    return between(front, back, partZ);
  };
}
// Two noises that do not resemble each other, for different things
const noiseA = createNoise(7);
const noiseB = createNoise(8);

/** Large hills with smaller ones on top, and even smaller ones on these. */
function roughNoise(noise, x, z, layers, period) {
  let sum = 0;
  let highest = 0;
  for (let layer = 0; layer < layers; layer += 1) {
    const finer = 2 ** layer;
    sum += noise(x * finer, z * finer, period * finer) / finer;
    highest += 1 / finer;
  }
  return sum / highest;
}

/** A picture full of noise that the graphics card uses for colors: large spots in red and green,
    a fine grain in blue. It can be put side by side without a visible edge. */
function drawNoise() {
  const PIXELS = 256;
  const pixels = new Uint8Array(PIXELS * PIXELS * 4);
  const strong = (value) => 255 * Math.max(0, Math.min(1, 0.5 + (value - 0.5) * 1.7));
  for (let row = 0; row < PIXELS; row += 1) {
    for (let column = 0; column < PIXELS; column += 1) {
      const x = column / PIXELS;
      const z = row / PIXELS;
      pixels.set([
        strong(roughNoise(noiseA, x * 8, z * 8, 4, 8)),
        strong(roughNoise(noiseB, x * 8, z * 8, 4, 8)),
        strong(roughNoise(noiseA, x * 64, z * 64, 2, 64)),
        255,
      ], (row * PIXELS + column) * 4);
    }
  }
  const picture = new THREE.DataTexture(pixels, PIXELS, PIXELS, THREE.RGBAFormat);
  picture.wrapS = THREE.RepeatWrapping;
  picture.wrapT = THREE.RepeatWrapping;
  picture.magFilter = THREE.LinearFilter;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}
const noisePicture = drawNoise();

// Where one sees grass on the meadow: one pixel per plot of the model, 255 is fully grown
const grassPerSide = Math.floor(SIZE / GRASS_PLOT);
const grassPixels = new Uint8Array(grassPerSide * grassPerSide);
const grassPicture = new THREE.DataTexture(grassPixels, grassPerSide, grassPerSide,
  THREE.RedFormat);
grassPicture.magFilter = THREE.LinearFilter;
grassPicture.minFilter = THREE.LinearFilter;

/** Takes over the grass of the model. It gets thinner with every bite. Where it is brown, there is
    nothing left to eat. */
function showGrass(model) {
  for (let plot = 0; plot < grassPixels.length; plot += 1) {
    grassPixels[plot] = 255 * model.grass[plot];
  }
  grassPicture.needsUpdate = true;
}


// ----- Heights and colors -----

/** Height of the meadow, which has gentle hills. The same calculation is in MEADOW. */
function floorHeight(x, z) {
  return 1.5 * Math.sin(x * 0.029 + 0.6) * Math.cos(z * 0.025)
    + 0.7 * Math.sin(x * 0.061 + z * 0.047)
    + 0.16 * Math.sin(x * 0.21 + 1.1) * Math.sin(z * 0.18);
}

/** A color for GLSL. */
function glslColor(name) {
  const { r, g, b } = new THREE.Color(name);
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
}

const MEADOW = `
  uniform sampler2D noisePicture;
  uniform sampler2D grassPicture;

  float floorHeight(vec2 spot) {
    return 1.5 * sin(spot.x * 0.029 + 0.6) * cos(spot.y * 0.025)
      + 0.7 * sin(spot.x * 0.061 + spot.y * 0.047)
      + 0.16 * sin(spot.x * 0.21 + 1.1) * sin(spot.y * 0.18);
  }

  // How dense the grass is, from 0 (bare) to 1. The noise hides the edges of the plots, and the
  // less grass is left, the more bare spots there are between the tufts.
  float grassAt(vec2 spot) {
    vec2 shift = texture2D(noisePicture, spot * 0.03).rg - 0.5;
    float left = texture2D(grassPicture, (spot + 5.0 * shift) / ${SIZE}.0 + 0.5).r;
    float spots = texture2D(noisePicture, spot * 0.045 + 0.37).g;
    return smoothstep(0.0, 0.3, left - 0.55 * spots + 0.08) * smoothstep(0.08, 0.2, left);
  }

  vec3 meadowColor(vec2 spot) {
    float broad = texture2D(noisePicture, spot * 0.0041).r;
    float patches = texture2D(noisePicture, spot * 0.019).g;
    vec3 color = mix(${glslColor('#7d9652')}, ${glslColor('#a5b66b')}, broad);
    return mix(color, ${glslColor('#bdb873')}, 0.4 * smoothstep(0.35, 0.95, patches));
  }
`;

/** Steep mountains: noise that is folded at its middle height gets sharp ridges. */
function ridges(x, z) {
  let height = 0;
  let share = 0.6;
  let finer = 1 / 175;
  for (let layer = 0; layer < 4; layer += 1) {
    const fold = 1 - Math.abs(2 * noiseB(x * finer + 9.3, z * finer + 4.1) - 1);
    height += share * fold * fold;
    share *= 0.42;
    finer *= 2.1;
  }
  return height;
}

const distanceFromMeadow = (x, z) => {
  return Math.hypot(Math.max(0, Math.abs(x) - HALF), Math.max(0, Math.abs(z) - HALF));
};

/** Height of the whole landscape: the meadow and around it the mountains. */
function landscapeHeight(x, z) {
  const distance = distanceFromMeadow(x, z);
  if (distance === 0) {
    return floorHeight(x, z);
  }
  // The valley is wider at the side of the camera. In the north there is a pass.
  const wider = 150 * smoothStep(-120, 170, z);
  const rise = smoothStep(0, 340, distance - wider);
  const pass = z < 0 ? 0.75 * Math.exp(-(((x - 60) / 60) ** 2)) : 0;
  const foothills = 9 * smoothStep(0, 70, distance) * noiseA(x * 0.035 + 20, z * 0.035 + 20);
  return floorHeight(x, z) + foothills + rise * (1 - pass) * (30 + 215 * ridges(x, z));
}


// ----- Ground -----

// Blades of grass only stand around the place at which the camera looks, on a patch of this size
const PATCH = 86;
const patchCenter = { value: new THREE.Vector2() };

/** Stretches a point of the net from -1 to 1 over the whole landscape: the points lie close
    together on the meadow, which gets many small triangles, and far apart behind it. */
function gridToLandscape(part) {
  const inner = 170 * (Math.abs(part) / 0.55);
  const outer = Math.max(0, Math.abs(part) - 0.55) / 0.45;
  return Math.sign(part) * (inner + 480 * outer * outer);
}

/** The ground of the whole landscape: a net of triangles that follows landscapeHeight(). Its
    colors come from the program for the graphics card: grass, earth, forest, rock and snow. */
function buildGround() {
  const PARTS = 184;
  const shape = new THREE.PlaneGeometry(2, 2, PARTS, PARTS).rotateX(-Math.PI / 2);
  const points = shape.attributes.position;
  for (let i = 0; i < points.count; i += 1) {
    const x = gridToLandscape(points.getX(i));
    const z = gridToLandscape(points.getZ(i));
    points.setXYZ(i, x, landscapeHeight(x, z), z);
  }
  shape.computeVertexNormals();

  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (program) => {
    program.uniforms.noisePicture = { value: noisePicture };
    program.uniforms.grassPicture = { value: grassPicture };
    program.uniforms.patchCenter = patchCenter;
    program.vertexShader = program.vertexShader
      .replace('void main() {', 'varying vec3 place; varying float flatness; void main() {')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        place = position;
        flatness = normal.y;`);
    program.fragmentShader = program.fragmentShader
      .replace('void main() {', `
        varying vec3 place;
        varying float flatness;
        uniform vec2 patchCenter;
        ${MEADOW}
        ${SLOPES}
        void main() {`)
      .replace('#include <color_fragment>', `
        // The two pictures are turned, otherwise one would see that they repeat
        vec4 middle = texture2D(noisePicture, place.xz * 0.023);
        vec4 fine = texture2D(noisePicture, mat2(0.8, 0.6, -0.6, 0.8) * place.xz * 0.14);
        fine = mix(fine, vec4(0.5), smoothstep(40.0, 260.0, vViewPosition.z) * 0.85);
        float distance = length(max(abs(place.xz) - ${HALF}.0, 0.0));

        // Where the grass was eaten, one sees brown earth
        vec3 eaten = mix(${glslColor('#7d6a52')}, ${glslColor('#a08b6e')}, fine.r);
        eaten *= 0.8 + 0.4 * fine.b;
        vec3 grass = meadowColor(place.xz) * (0.75 + 0.5 * fine.b);
        // Below the blades around the camera it is darker, behind them the ground stands for them
        float toPatchEdge = length(place.xz - patchCenter) / ${PATCH / 2}.0;
        grass *= mix(0.88, 1.12, smoothstep(0.7, 1.0, toPatchEdge));
        float part = smoothstep(0.25, 0.7, grassAt(place.xz) + 0.3 * (fine.g - 0.5));
        vec3 color = mix(eaten, grass, part);
        diffuseColor.rgb = mix(color, slopeColor(middle, fine), smoothstep(0.0, 45.0, distance));`)
      .replace('#include <normal_fragment_maps>', `
        // Small bumps, which are strong on steep rock
        vec2 bumps = (middle.rg - 0.5) * 0.8 + (fine.rg - 0.5) * 0.7;
        bumps *= 0.16 + 1.5 * smoothstep(0.95, 0.6, flatness);
        normal = normalize(normal + (viewMatrix * vec4(bumps.x, 0.0, bumps.y, 0.0)).xyz);`);
  };
  const ground = new THREE.Mesh(shape, material);
  ground.receiveShadow = true;
  scene.add(ground);
}

// Forest floor, rock and snow, depending on height and steepness
const SLOPES = `
  vec3 slopeColor(vec4 middle, vec4 fine) {
    float height = place.y + 34.0 * (middle.r - 0.5) + 12.0 * (fine.g - 0.5);
    vec3 forest = mix(${glslColor('#6a7f4a')}, ${glslColor('#95a362')}, middle.g);
    forest *= 0.75 + 0.4 * fine.b;
    vec3 alpine = mix(${glslColor('#8f9868')}, ${glslColor('#a29f80')}, fine.r);
    vec3 rock = mix(${glslColor('#6d6c6c')}, ${glslColor('#a09c95')}, middle.g);
    rock *= 0.7 + 0.6 * fine.r;
    vec3 snow = ${glslColor('#f4f8fb')};
    vec3 color = mix(forest, alpine, smoothstep(55.0, 85.0, height));
    float steep = smoothstep(0.86, 0.7, flatness + 0.14 * (fine.r - 0.5));
    color = mix(color, rock, max(steep, smoothstep(85.0, 120.0, height)));
    float snowline = smoothstep(112.0, 136.0, height + 40.0 * (flatness - 0.75));
    return mix(color, snow, snowline * smoothstep(0.5, 0.66, flatness));
  }
`;


// ----- Sky and light -----

/** A large ball around everything, painted from inside: blue above, haze at the horizon, clouds. */
function buildSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      noisePicture: { value: noisePicture },
      time: windTime,
      gloom,
      sun: { value: new THREE.Vector3(...SUN).normalize() },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D noisePicture;
      uniform float time;
      uniform float gloom;
      uniform vec3 sun;
      varying vec3 direction;
      void main() {
        vec3 view = normalize(direction);
        float up = max(0.0, view.y);
        vec3 color = mix(${glslColor(HORIZON)}, ${glslColor('#4d8fc9')}, pow(up, 0.55));
        color += ${glslColor('#fff0cf')} * 0.35 * pow(max(0.0, dot(view, sun)), 24.0);
        color = mix(color, ${glslColor(STORM_HORIZON)} * (1.0 - 0.45 * up), gloom);

        // Clouds: noise on a flat ceiling, which drifts slowly
        vec2 spot = view.xz / (up + 0.16) * 0.11 + time * vec2(0.0011, 0.0004);
        float large = texture2D(noisePicture, spot).r;
        float small = texture2D(noisePicture, spot * 3.7 + 0.3).g;
        float cloud = smoothstep(0.42, 0.74, large * 0.75 + small * 0.3 + 0.12 * gloom);
        vec3 white = mix(${glslColor('#dfe7ec')}, ${glslColor('#ffffff')}, small);
        vec3 dark = mix(${glslColor('#2b333b')}, ${glslColor('#7b8790')}, small);
        vec3 cloudColor = mix(white, dark, gloom);
        gl_FragColor = vec4(mix(color, cloudColor, cloud * smoothstep(0.02, 0.2, up) * 0.9), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
}

const SKYLIGHT = 1.8;                   // strength of the two lights
const SUNLIGHT = 3;
const skylight = new THREE.HemisphereLight('#e3eef5', '#9a9c72', SKYLIGHT);
const sunlight = new THREE.DirectionalLight('#fff0d6', SUNLIGHT);

/** Darkens sky, light and haze for a thunderstorm. part: from 0 to 1. */
function darken(part) {
  gloom.value = part;
  skylight.intensity = between(SKYLIGHT, 1.1, part);
  sunlight.intensity = between(SUNLIGHT, 0.5, part);
  scene.fog.color.lerpColors(new THREE.Color(HORIZON), new THREE.Color(STORM_HORIZON), part);
}

/** Sunlight with shadows, and a weak light from sky and ground. The shadows of bushes and trees
    stand still, so it is enough to calculate them once, see plantMeadow(). */
function buildLight() {
  scene.add(skylight);
  sunlight.position.set(...SUN).multiplyScalar(2);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunlight.shadow.camera, {
    left: -200, right: 200, top: 170, bottom: -170, near: 10, far: 480,
  });
  sunlight.shadow.bias = -0.0006;
  sunlight.shadow.normalBias = 0.25;
  scene.add(sunlight);
}


// ----- Crowds: many copies of one body, drawn in one go -----

/** limit: room for so many copies. count says how many of them are drawn. */
function addCrowd(shape, material, limit) {
  const crowd = new THREE.InstancedMesh(shape, material, limit);
  crowd.count = 0;
  crowd.frustumCulled = false;
  scene.add(crowd);
  return crowd;
}

const roomIn = (crowd) => crowd.instanceMatrix.count;

/** Puts copy number i at (x, y, z). sin and cos belong to the direction in which it looks, tilt is
    the angle by which its front goes down. The graphics card needs a matrix of 16 numbers: where
    its side, its top and its front point to and how long they are, and its place. */
function putCopy(crowd, i, x, y, z, sin, cos, tilt, width, height, length) {
  const tiltSin = Math.sin(tilt);
  const tiltCos = Math.cos(tilt);
  const matrix = crowd.instanceMatrix.array;
  const start = i * 16;
  matrix[start] = cos * width;
  matrix[start + 1] = 0;
  matrix[start + 2] = -sin * width;
  matrix[start + 3] = 0;
  matrix[start + 4] = sin * tiltSin * height;
  matrix[start + 5] = tiltCos * height;
  matrix[start + 6] = cos * tiltSin * height;
  matrix[start + 7] = 0;
  matrix[start + 8] = sin * tiltCos * length;
  matrix[start + 9] = -tiltSin * length;
  matrix[start + 10] = cos * tiltCos * length;
  matrix[start + 11] = 0;
  matrix[start + 12] = x;
  matrix[start + 13] = y;
  matrix[start + 14] = z;
  matrix[start + 15] = 1;
}

/** Everything except plants and animals, once at the start. */
function buildLandscape() {
  buildSky();
  buildLight();
  buildGround();
}
