/*
 * The faces and eyes of the animals, painted with the drawing functions of the browser.
 *
 * Each picture has two halves. The left one is the face as one sees it from the front: it is
 * projected onto the head like a slide. The right one is an eye. Where nothing is painted, the
 * fur remains visible.
 */
'use strict';

const FACE_PIXELS = 512;

/** paintFace and paintEye get a pen. (0, 0) is the middle, x and y go from -1 to 1, y upwards. */
function paintFacePicture(paintFace, paintEye) {
  const canvas = document.createElement('canvas');
  const half = FACE_PIXELS / 2;
  canvas.width = 2 * FACE_PIXELS;
  canvas.height = FACE_PIXELS;
  const pen = canvas.getContext('2d');
  for (const [paint, middle] of [[paintFace, half], [paintEye, 3 * half]]) {
    pen.save();
    pen.beginPath();
    pen.rect(middle - half, 0, FACE_PIXELS, FACE_PIXELS);
    pen.clip();                         // nothing gets into the other half
    pen.translate(middle, half);
    pen.scale(half, -half);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    paint(pen);
    pen.restore();
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.premultiplyAlpha = true;      // otherwise the paint would get dark edges
  picture.anisotropy = 4;               // sharp also when one sees the face from the side
  return picture;
}


// ----- Brushes -----

/** A color with an opacity from 0 to 1. */
const seeThrough = (color, opacity) => {
  return color + Math.round(255 * opacity).toString(16).padStart(2, '0');
};

/** A round spot without a sharp edge. */
function softSpot(pen, x, y, width, height, color, opacity) {
  const gradient = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, seeThrough(color, opacity));
  gradient.addColorStop(0.55, seeThrough(color, 0.75 * opacity));
  gradient.addColorStop(1, seeThrough(color, 0));
  pen.save();
  pen.translate(x, y);
  pen.scale(width, height);
  pen.fillStyle = gradient;
  pen.fillRect(-1, -1, 2, 2);
  pen.restore();
}

function spot(pen, x, y, width, height, color) {
  pen.beginPath();
  pen.ellipse(x, y, width, height, 0, 0, 2 * Math.PI);
  pen.fillStyle = color;
  pen.fill();
}

/** A soft curve from the first to the last point. The points between pull it to their side. */
function curve(pen, color, width, points) {
  pen.beginPath();
  pen.moveTo(...points[0]);
  for (let i = 1; i < points.length - 2; i += 1) {
    const middleX = (points[i][0] + points[i + 1][0]) / 2;
    const middleY = (points[i][1] + points[i + 1][1]) / 2;
    pen.quadraticCurveTo(...points[i], middleX, middleY);
  }
  pen.quadraticCurveTo(...points.at(-2), ...points.at(-1));
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
}

/** A stripe of fur: thick in the middle and pointed at both ends. */
function stripe(pen, color, width, [x1, y1], [bendX, bendY], [x2, y2]) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const sideX = (-(y2 - y1) / length) * width;
  const sideY = ((x2 - x1) / length) * width;
  pen.beginPath();
  pen.moveTo(x1, y1);
  pen.quadraticCurveTo(bendX + sideX, bendY + sideY, x2, y2);
  pen.quadraticCurveTo(bendX - sideX, bendY - sideY, x1, y1);
  pen.fillStyle = color;
  pen.fill();
}

/** Paints something on the right and the same on the left. */
function onBothSides(pen, paint) {
  for (const side of [1, -1]) {
    pen.save();
    pen.scale(side, 1);
    paint();
    pen.restore();
  }
}


// ----- Parts of a face -----

/** A nose like a rounded triangle, the line below it and a smiling mouth. */
function paintNoseAndMouth(pen, y, size, noseColor, lineColor) {
  const lip = y - 1.15 * size;
  curve(pen, lineColor, 0.14 * size, [[0, y - 0.4 * size], [0, y - 0.8 * size], [0, lip]]);
  onBothSides(pen, () => {
    curve(pen, lineColor, 0.15 * size,
      [[0, lip], [0.25 * size, lip - 0.5 * size], [0.75 * size, lip - 0.4 * size],
        [0.95 * size, lip + 0.02 * size]]);
  });

  pen.beginPath();
  pen.moveTo(0, y + 0.42 * size);
  pen.bezierCurveTo(0.55 * size, y + 0.55 * size, 0.95 * size, y + 0.3 * size, 0.62 * size, y);
  pen.quadraticCurveTo(0.3 * size, y - 0.42 * size, 0, y - 0.52 * size);
  pen.quadraticCurveTo(-0.3 * size, y - 0.42 * size, -0.62 * size, y);
  pen.bezierCurveTo(-0.95 * size, y + 0.3 * size, -0.55 * size, y + 0.55 * size,
    0, y + 0.42 * size);
  pen.fillStyle = noseColor;
  pen.fill();
  pen.strokeStyle = seeThrough(lineColor, 0.55);
  pen.lineWidth = 0.1 * size;
  pen.stroke();
  onBothSides(pen, () => {              // nostrils
    curve(pen, seeThrough(lineColor, 0.8), 0.12 * size, [
      [0.2 * size, y - 0.12 * size], [0.36 * size, y - 0.1 * size], [0.4 * size, y + 0.06 * size],
    ]);
  });
  softSpot(pen, -0.12 * size, y + 0.25 * size, 0.28 * size, 0.14 * size, '#ffffff', 0.75);
}

/** Small dots from which the whiskers grow. */
function paintWhiskerDots(pen, x, y, size, color) {
  onBothSides(pen, () => {
    for (const [column, row] of [[0, 0], [1, 0.25], [2, 0.3], [0.4, -1], [1.4, -0.8]]) {
      spot(pen, x + column * size, y + row * size, 0.16 * size, 0.16 * size, color);
    }
  });
}

/** A large shining eye. colors: outline, edge and middle of the iris, light at the bottom. */
function paintEye(pen, [outline, edge, middle, light], pupilWidth, pupilHeight) {
  pen.fillStyle = outline;
  pen.fillRect(-1, -1, 2, 2);
  const iris = pen.createRadialGradient(0, -0.12, 0.2, 0, 0, 0.91);
  iris.addColorStop(0, middle);
  iris.addColorStop(0.62, middle);
  iris.addColorStop(1, edge);
  spot(pen, 0, 0, 0.9, 0.9, iris);
  softSpot(pen, 0, -0.5, 0.62, 0.42, light, 0.9);

  // Fine rays in the iris
  for (let ray = 0; ray < 36; ray += 1) {
    const angle = (ray / 36) * 2 * Math.PI;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const end = 0.66 + 0.12 * ((ray * 7) % 3) / 2;
    curve(pen, seeThrough(ray % 2 === 0 ? edge : light, 0.35), 0.022,
      [[0.4 * cos, 0.4 * sin], [0.5 * cos, 0.5 * sin], [end * cos, end * sin]]);
  }
  spot(pen, 0, 0.02, pupilWidth, pupilHeight, '#120c09');

  // The upper lid throws a shadow. Two points of light make the eye shine.
  softSpot(pen, 0, 0.95, 1.1, 0.55, '#120c09', 0.75);
  spot(pen, -0.3, 0.36, 0.2, 0.23, '#ffffff');
  spot(pen, 0.31, -0.3, 0.1, 0.11, seeThrough('#ffffff', 0.9));
}


// ----- Faces -----

/** eyeX, eyeY, eyeSize: place and size of the right eye in the picture. */
function paintHareFace(pen, { eyeX, eyeY, eyeSize, noseY, noseSize, blush }) {
  onBothSides(pen, () => {
    softSpot(pen, eyeX, eyeY, 1.75 * eyeSize, 1.8 * eyeSize, '#f8ecd4', 0.95);      // ring
    softSpot(pen, eyeX * 0.72, eyeY + 2 * eyeSize, 0.16, 0.09, '#f8ecd4', 0.55);    // eyebrow
    softSpot(pen, eyeX + 0.1, noseY - 0.02, 0.24, 0.17, '#ee7f78', blush);          // red cheek
    softSpot(pen, 0.2, noseY - 0.17, 0.32, 0.25, '#fff6e6', 0.85);                  // muzzle
    // The upper lid is pointed at both ends and has a small lash outside
    stripe(pen, '#3a2417', 0.075, [eyeX - 0.75 * eyeSize, eyeY + 0.95 * eyeSize],
      [eyeX + 0.35 * eyeSize, eyeY + 1.75 * eyeSize],
      [eyeX + 1.2 * eyeSize, eyeY + 0.35 * eyeSize]);
    stripe(pen, '#3a2417', 0.03, [eyeX + 0.95 * eyeSize, eyeY + 0.75 * eyeSize],
      [eyeX + 1.25 * eyeSize, eyeY + 0.8 * eyeSize], [eyeX + 1.5 * eyeSize, eyeY + 0.95 * eyeSize]);
  });
  softSpot(pen, 0, 0.62, 0.2, 0.4, '#7c5a3a', 0.35);                    // darker forehead
  paintNoseAndMouth(pen, noseY, noseSize, '#ea9189', '#70402f');
  for (const side of [-1, 1]) {                                         // two small teeth
    pen.fillStyle = '#fffdf6';
    pen.strokeStyle = seeThrough('#70402f', 0.5);
    pen.lineWidth = 0.012;
    pen.beginPath();
    pen.rect(side * 0.2 * noseSize - 0.17 * noseSize, noseY - 2.1 * noseSize,
      0.34 * noseSize, 0.55 * noseSize);
    pen.fill();
    pen.stroke();
  }
  paintWhiskerDots(pen, 1.4 * noseSize, noseY - 0.9 * noseSize, 0.055, seeThrough('#70402f', 0.6));
}

function paintLynxFace(pen, { eyeX, eyeY, eyeSize, noseY, noseSize, blush, stripes }) {
  const dark = seeThrough('#3f2f23', stripes);
  onBothSides(pen, () => {
    softSpot(pen, eyeX, eyeY, 1.75 * eyeSize, 1.7 * eyeSize, '#fffaf0', 1);         // light ring
    softSpot(pen, eyeX * 0.7, eyeY - 1.3 * eyeSize, 0.3, 0.3, '#fffaf0', 0.8);
    softSpot(pen, 0.17, noseY - 0.2, 0.34, 0.27, '#fffdf8', 1);                     // muzzle
    softSpot(pen, eyeX + 0.14, noseY - 0.02, 0.22, 0.15, '#ee8f85', blush);         // red cheek

    // Stripes on the forehead and on the cheeks
    stripe(pen, dark, 0.07, [0.1, eyeY + 1.2 * eyeSize], [0.07, 0.62], [0.13, 0.98]);
    stripe(pen, dark, 0.06, [0.27, eyeY + 1.5 * eyeSize], [0.27, 0.68], [0.36, 0.95]);
    stripe(pen, dark, 0.05, [0.45, eyeY + 1.45 * eyeSize], [0.5, 0.62], [0.6, 0.82]);
    stripe(pen, dark, 0.06, [eyeX + 1.25 * eyeSize, eyeY - 0.1], [0.8, eyeY - 0.16], [0.97, -0.2]);
    stripe(pen, dark, 0.06, [eyeX + 0.9 * eyeSize, eyeY - 0.34], [0.72, -0.38], [0.88, -0.62]);

    // A dark line from the eye down to the nose, and a lash outside
    stripe(pen, '#2b1d14', 0.045, [eyeX - 0.9 * eyeSize, eyeY - 0.35 * eyeSize],
      [eyeX - 1.25 * eyeSize, eyeY - 1.0 * eyeSize], [eyeX - 1.15 * eyeSize, noseY + 0.02]);
    stripe(pen, '#2b1d14', 0.04, [eyeX + 0.85 * eyeSize, eyeY + 0.7 * eyeSize],
      [eyeX + 1.25 * eyeSize, eyeY + 0.95 * eyeSize],
      [eyeX + 1.6 * eyeSize, eyeY + 1.2 * eyeSize]);
  });
  softSpot(pen, 0, noseY + 0.16, 0.12, 0.26, '#a98d70', 0.6);           // bridge of the nose
  paintNoseAndMouth(pen, noseY, noseSize, '#dd857c', '#4a2d22');
  paintWhiskerDots(pen, 1.25 * noseSize, noseY - 1.1 * noseSize, 0.06, '#4a2d22');
}

const HARE_EYE = ['#1c110b', '#2e1a10', '#5d3a22', '#b97a45'];
const LYNX_EYE = ['#21160e', '#8a5410', '#efb52f', '#ffe58a'];
const YOUNG_LYNX_EYE = ['#1d1a1a', '#235a78', '#62add0', '#c4ecfa'];

/** The pictures for all animals. eyeX and so on fit to the places of the eyes in animals.js. */
function paintFaces() {
  return {
    hare: paintFacePicture(
      (pen) => paintHareFace(pen, HARE_FACE),
      (pen) => paintEye(pen, HARE_EYE, 0.5, 0.52)),
    youngHare: paintFacePicture(
      (pen) => paintHareFace(pen, YOUNG_HARE_FACE),
      (pen) => paintEye(pen, HARE_EYE, 0.52, 0.54)),
    lynx: paintFacePicture(
      (pen) => paintLynxFace(pen, LYNX_FACE),
      (pen) => paintEye(pen, LYNX_EYE, 0.4, 0.48)),
    youngLynx: paintFacePicture(
      (pen) => paintLynxFace(pen, YOUNG_LYNX_FACE),
      (pen) => paintEye(pen, YOUNG_LYNX_EYE, 0.46, 0.5)),
  };
}

// So much of the picture the parts take: places from the middle, sizes as radius
const HARE_FACE = {
  eyeX: 0.5, eyeY: 0.2, eyeSize: 0.25, noseY: -0.11, noseSize: 0.13, blush: 0.55,
};
const YOUNG_HARE_FACE = {
  eyeX: 0.5, eyeY: 0.03, eyeSize: 0.27, noseY: -0.27, noseSize: 0.11, blush: 0.75,
};
const LYNX_FACE = {
  eyeX: 0.4, eyeY: 0.14, eyeSize: 0.25, noseY: -0.2, noseSize: 0.14, blush: 0.3, stripes: 0.85,
};
const YOUNG_LYNX_FACE = {
  eyeX: 0.42, eyeY: 0.08, eyeSize: 0.26, noseY: -0.22, noseSize: 0.1, blush: 0.6, stripes: 0.55,
};
