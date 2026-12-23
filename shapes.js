/*
 * Tools to build the bodies of animals and plants, from simple shapes and from soft parts that melt
 * together like clay.
 *
 * A body is a list of points and a list of triangles between them. Every point has a place, a
 * normal (the direction that points straight away from the surface, for the light), a color, and
 * for animals the joint around which it turns.
 */
'use strict';

/** Random numbers for the look of the landscape. They are always the same ones, and they are not
    those of the model. */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** The value at this part of the way from one number to another: part 0 gives from, 1 gives to. */
const between = (from, to, part) => from + (to - from) * part;

/** 0 below low, 1 above high, and a soft way between them. */
function smoothStep(low, high, value) {
  const part = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return part * part * (3 - 2 * part);
}


// ----- Soft parts: distance() says how far away a place is, inside the part it is below 0 -----

/** A ball with three different radii. It can be turned around the x axis and lean to the side. */
function ball(colorName, [x0, y0, z0], [width, height, length], turn = 0, lean = 0) {
  const sin = Math.sin(turn);
  const cos = Math.cos(turn);
  const leanSin = Math.sin(lean);
  const leanCos = Math.cos(lean);
  const reach = Math.max(width, height, length);
  return {
    color: new THREE.Color(colorName),
    low: [x0 - reach, y0 - reach, z0 - reach],
    high: [x0 + reach, y0 + reach, z0 + reach],
    distance(x, y, z) {
      const up = leanCos * (y - y0) + leanSin * (x - x0);
      const sideways = (leanCos * (x - x0) - leanSin * (y - y0)) / width;
      const upwards = (cos * up + sin * (z - z0)) / height;
      const ahead = (cos * (z - z0) - sin * up) / length;
      const share = Math.hypot(sideways, upwards, ahead);       // 1 on the surface
      const slope = Math.hypot(sideways / width, upwards / height, ahead / length);
      if (slope === 0) {
        return -Math.min(width, height, length);
      }
      return (share * (share - 1)) / slope;
    },
  };
}

/** A limb from one place to another, with a radius at each end. depth below 1 makes it flat. */
function limb(colorName, from, fromRadius, to, toRadius, depth = 1) {
  const way = to.map((value, axis) => value - from[axis]);
  const wayLength = Math.hypot(...way);
  const reach = Math.max(fromRadius, toRadius);
  return {
    color: new THREE.Color(colorName),
    low: from.map((value, axis) => Math.min(value, to[axis]) - reach),
    high: from.map((value, axis) => Math.max(value, to[axis]) + reach),
    distance(x, y, z) {
      const offset = [x - from[0], y - from[1], z - from[2]];
      const alongWay = offset[0] * way[0] + offset[1] * way[1] + offset[2] * way[2];
      const part = Math.max(0, Math.min(1, alongWay / (wayLength * wayLength)));
      const sideways = offset[0] - part * way[0];
      const upwards = offset[1] - part * way[1];
      const ahead = (offset[2] - part * way[2]) / depth;
      return Math.hypot(sideways, upwards, ahead) - between(fromRadius, toRadius, part);
    },
  };
}

/** The same part on the other side of the body. */
function mirrored(part) {
  return {
    color: part.color,
    low: [-part.high[0], part.low[1], part.low[2]],
    high: [-part.low[0], part.high[1], part.high[2]],
    distance: (x, y, z) => part.distance(-x, y, z),
  };
}

const pair = (part) => [part, mirrored(part)];


// ----- Bodies -----

// Places of the 8 corners of a cell, and its 12 edges as pairs of corners
const CORNERS = [
  [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
];
const EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
];
const COLOR_BLUR = 0.022;     // the colors of soft parts run into each other over this distance

class Body {
  constructor() {
    this.places = [];
    this.normals = [];
    this.colors = [];
    this.joints = [];
    this.picturePlaces = [];
    this.triangles = [];
    this.useJoint(0, [0, 0], () => 0);
  }

  /** All following points belong to this part of the body. It turns around its joint, which is at
      this height and depth. weightAt says how much a point follows, from 0 to 1. */
  useJoint(part, [height, depth], weightAt = () => 1) {
    this.joint = { part, height, depth, weightAt };
  }

  /** Every point can have a place in a picture, from 0 to 1. The others get -1. For plants this is
      the corner of the picture, which has no gaps. */
  addPoint(x, y, z, normalX, normalY, normalZ, color, [pictureX, pictureY] = [-1, -1]) {
    const { part, height, depth, weightAt } = this.joint;
    this.places.push(x, y, z);
    this.normals.push(normalX, normalY, normalZ);
    this.colors.push(color.r, color.g, color.b);
    this.joints.push(part, height, depth, weightAt(x, y, z));
    this.picturePlaces.push(pictureX, pictureY);
    return this.places.length / 3 - 1;            // the number of the new point
  }

  setPicturePlace(point, x, y) {
    this.picturePlaces[2 * point] = x;
    this.picturePlaces[2 * point + 1] = y;
  }

  /** Adds a shape of Three.js with this color, place, size and turn. Returns the number of its
      first point. */
  addShape(shape, colorName, place, scale, turn = [0, 0, 0]) {
    const part = shape.clone().applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...place),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...scale),
    ));
    const { position, normal } = part.attributes;
    const color = new THREE.Color(colorName);
    const first = this.places.length / 3;
    for (let i = 0; i < position.count; i += 1) {
      this.addPoint(position.getX(i), position.getY(i), position.getZ(i),
        normal.getX(i), normal.getY(i), normal.getZ(i), color);
    }
    const corners = part.index === null ? position.count : part.index.count;
    for (let corner = 0; corner < corners; corner += 1) {
      this.triangles.push(first + (part.index === null ? corner : part.index.getX(corner)));
    }
    return first;
  }

  /** Two triangles between four points that follow each other around the square. */
  addSquare(a, b, c, d) {
    this.triangles.push(a, b, c, a, c, d);
  }

  /** Melts soft parts together and covers them with a net of triangles.
      Space is divided into cells. Every cell through which the surface runs gets one knot, then
      the knots of neighboring cells are connected. This method is called "surface nets". */
  addSoftShape(parts, cellSize, softness) {
    const low = [0, 1, 2].map((axis) => Math.min(...parts.map((part) => part.low[axis])));
    const high = [0, 1, 2].map((axis) => Math.max(...parts.map((part) => part.high[axis])));

    // One more cell on every side, so that the surface does not touch the edge
    const cells = [];
    const cellLengths = [];
    for (let axis = 0; axis < 3; axis += 1) {
      const inside = Math.max(3, Math.ceil((high[axis] - low[axis]) / cellSize));
      cellLengths.push((high[axis] - low[axis]) / inside);
      cells.push(inside + 2);
      low[axis] -= cellLengths[axis];
    }

    const distances = this.measureDistances(parts, softness, low, cellLengths, cells);
    const knots = this.placeKnots(parts, softness, low, cellLengths, cells, distances);
    this.connectKnots(cells, distances, knots);
  }

  /** The distance to the surface at every corner of every cell. */
  measureDistances(parts, softness, low, cellLengths, cells) {
    const distances = new Float32Array((cells[0] + 1) * (cells[1] + 1) * (cells[2] + 1));
    let corner = 0;
    for (let k = 0; k <= cells[2]; k += 1) {
      for (let j = 0; j <= cells[1]; j += 1) {
        for (let i = 0; i <= cells[0]; i += 1) {
          distances[corner] = meltedDistance(parts, softness, low[0] + i * cellLengths[0],
            low[1] + j * cellLengths[1], low[2] + k * cellLengths[2]);
          corner += 1;
        }
      }
    }
    return distances;
  }

  /** Returns a list with the number of the knot in every cell, or -1. */
  placeKnots(parts, softness, low, cellLengths, cells, distances) {
    const row = cells[0] + 1;
    const layer = row * (cells[1] + 1);
    const knots = new Int32Array(distances.length).fill(-1);
    for (let k = 0; k < cells[2]; k += 1) {
      for (let j = 0; j < cells[1]; j += 1) {
        for (let i = 0; i < cells[0]; i += 1) {
          const cell = k * layer + j * row + i;
          const atCorners = CORNERS.map(([x, y, z]) => distances[cell + z * layer + y * row + x]);
          const middle = middleOfCrossings(atCorners);
          if (middle !== null) {
            const place = [i, j, k].map((number, axis) =>
              low[axis] + (number + middle[axis]) * cellLengths[axis]);
            knots[cell] = this.addKnot(parts, softness, place);
          }
        }
      }
    }
    return knots;
  }

  /** Pulls the knot exactly onto the surface and gives it a normal and a color. */
  addKnot(parts, softness, [x, y, z]) {
    let normal = null;
    for (let round = 0; round < 2; round += 1) {
      const distance = meltedDistance(parts, softness, x, y, z);
      const tiny = 0.002;
      const slope = [
        (meltedDistance(parts, softness, x + tiny, y, z) - distance) / tiny,
        (meltedDistance(parts, softness, x, y + tiny, z) - distance) / tiny,
        (meltedDistance(parts, softness, x, y, z + tiny) - distance) / tiny,
      ];
      const steepness = Math.hypot(...slope) || 1;
      normal = slope.map((value) => value / steepness);
      x -= (normal[0] * distance) / steepness;
      y -= (normal[1] * distance) / steepness;
      z -= (normal[2] * distance) / steepness;
    }
    return this.addPoint(x, y, z, ...normal, meltedColor(parts, x, y, z));
  }

  /** Where the surface runs between two corners, four cells meet. Their knots form a square. */
  connectKnots(cells, distances, knots) {
    const steps = [1, cells[0] + 1, (cells[0] + 1) * (cells[1] + 1)];
    for (let k = 1; k < cells[2]; k += 1) {
      for (let j = 1; j < cells[1]; j += 1) {
        for (let i = 1; i < cells[0]; i += 1) {
          const corner = k * steps[2] + j * steps[1] + i;
          const isInside = distances[corner] < 0;
          for (let axis = 0; axis < 3; axis += 1) {
            if (isInside === distances[corner + steps[axis]] < 0) {
              continue;
            }
            const side = steps[(axis + 1) % 3];
            const other = steps[(axis + 2) % 3];
            const a = knots[corner - side - other];
            const b = knots[corner - other];
            const c = knots[corner];
            const d = knots[corner - side];
            if (isInside) {                       // the outside has to be on the correct side
              this.addSquare(a, b, c, d);
            } else {
              this.addSquare(a, d, c, b);
            }
          }
        }
      }
    }
  }

  /** Projects the picture of the face from the front onto the head, like a slide. height: of its
      middle, size: from there to its edge. Every point gets its place in the picture and how
      strong the paint is there: nothing at the back, nothing on ears and legs. */
  placesInFace({ height, size }) {
    const inside = (value) => Math.max(-0.99, Math.min(0.99, value));
    const places = [];
    for (let point = 0; point < this.places.length / 3; point += 1) {
      const ownX = this.picturePlaces[2 * point];
      if (ownX >= 0) {                  // eyes have their own place in the picture
        places.push(ownX, this.picturePlaces[2 * point + 1], 1);
        continue;
      }
      const x = inside(this.places[3 * point] / size);
      const y = inside((this.places[3 * point + 1] - height) / size);
      const isHead = this.joints[4 * point] <= 1;         // neck and trunk follow it less or not
      const follows = isHead ? smoothStep(0.5, 1, this.joints[4 * point + 3]) : 0;
      const strength = follows * smoothStep(0.05, 0.4, this.normals[3 * point + 2]);
      places.push((x + 1) / 4, (y + 1) / 2, strength);        // the left half of the picture
    }
    return places;
  }

  /** The finished body for the graphics card. Animals need joints and a face, see placesInFace().
      For plants face is null. */
  finish(size = 1, face = null) {
    const shape = new THREE.BufferGeometry();
    const addNumbers = (name, numbers, perPoint) => {
      shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(numbers), perPoint));
    };
    addNumbers('position', this.places, 3);
    addNumbers('normal', this.normals, 3);
    addNumbers('color', this.colors, 3);
    if (face !== null) {
      const joints = this.joints.map((number, i) => {
        return i % 4 === 1 || i % 4 === 2 ? number * size : number;       // height and depth
      });
      addNumbers('joint', joints, 4);
      addNumbers('paint', this.placesInFace(face), 3);
    } else {
      addNumbers('uv', this.picturePlaces, 2);
    }
    shape.setIndex(this.triangles);
    shape.scale(size, size, size);
    return shape;
  }
}

/** The distance to the surface of all parts. Where two parts come close, the surface bulges. */
function meltedDistance(parts, softness, x, y, z) {
  let result = Infinity;
  for (const part of parts) {
    const distance = part.distance(x, y, z);
    const closeness = Math.max(0, 1 - Math.abs(distance - result) / softness);
    result = Math.min(distance, result) - (closeness * closeness * softness) / 4;
  }
  return result;
}

/** How far in front the surface is at this place, seen from the front. For eyes and noses. */
function frontOf(parts, softness, x, y) {
  let z = Math.max(...parts.map((part) => part.high[2])) + 0.1;
  for (let round = 0; round < 60; round += 1) {
    z -= 0.7 * meltedDistance(parts, softness, x, y, z);
  }
  return z;
}

/** The first place on the surface that one meets from start, going against this direction. */
function placeOnSurface(parts, softness, start, direction) {
  const place = start.clone();
  for (let round = 0; round < 60; round += 1) {
    const distance = meltedDistance(parts, softness, place.x, place.y, place.z);
    place.addScaledVector(direction, -0.7 * distance);
  }
  return place;
}

/** The direction that points straight away from the surface at this place. */
function awayFromSurface(parts, softness, { x, y, z }) {
  const STEP = 0.002;
  const distanceAt = (stepX, stepY, stepZ) => {
    return meltedDistance(parts, softness, x + stepX, y + stepY, z + stepZ);
  };
  return new THREE.Vector3(
    distanceAt(STEP, 0, 0) - distanceAt(-STEP, 0, 0),
    distanceAt(0, STEP, 0) - distanceAt(0, -STEP, 0),
    distanceAt(0, 0, STEP) - distanceAt(0, 0, -STEP),
  ).normalize();
}

/** Near the border between two parts, their colors are mixed. */
function meltedColor(parts, x, y, z) {
  const distances = parts.map((part) => part.distance(x, y, z));
  const smallest = Math.min(...distances);
  const color = new THREE.Color(0, 0, 0);
  let sum = 0;
  parts.forEach((part, i) => {
    const weight = Math.exp((smallest - distances[i]) / COLOR_BLUR);
    color.r += weight * part.color.r;
    color.g += weight * part.color.g;
    color.b += weight * part.color.b;
    sum += weight;
  });
  return color.multiplyScalar(1 / sum);
}

/** The middle of the points where the surface crosses the edges of a cell, or null. */
function middleOfCrossings(atCorners) {
  const sum = [0, 0, 0];
  let crossings = 0;
  for (const [a, b] of EDGES) {
    if (atCorners[a] < 0 === atCorners[b] < 0) {
      continue;
    }
    const part = atCorners[a] / (atCorners[a] - atCorners[b]);
    for (let axis = 0; axis < 3; axis += 1) {
      sum[axis] += between(CORNERS[a][axis], CORNERS[b][axis], part);
    }
    crossings += 1;
  }
  if (crossings === 0) {
    return null;
  }
  return sum.map((value) => value / crossings);
}
