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

/** A large shining eye. colors: outline, edge and middle of the iris, light at the bottom. Large
    pupils look friendly, small ones stare. */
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
    softSpot(pen, eyeX * 0.72, eyeY + 2 * eyeSize, 0.16, 0.09, '#f8ecd4', 0.52);    // eyebrow
    softSpot(pen, eyeX + 0.1, noseY - 0.02, 0.24, 0.17, '#ee7f78', blush);          // red cheek
    softSpot(pen, 0.2, noseY - 0.17, 0.32, 0.25, '#fff6e6', 0.85);                  // muzzle
    // The upper lid is pointed at both ends and has a small lash outside
    stripe(pen, '#3a2417', 0.065, [eyeX - 0.75 * eyeSize, eyeY + 0.95 * eyeSize],
      [eyeX + 0.35 * eyeSize, eyeY + 1.75 * eyeSize],
      [eyeX + 1.2 * eyeSize, eyeY + 0.35 * eyeSize]);
    stripe(pen, '#3a2417', 0.03, [eyeX + 0.95 * eyeSize, eyeY + 0.75 * eyeSize],
      [eyeX + 1.25 * eyeSize, eyeY + 0.8 * eyeSize], [eyeX + 1.5 * eyeSize, eyeY + 0.95 * eyeSize]);
  });
  softSpot(pen, 0, 0.62, 0.2, 0.4, '#7c5a3a', 0.2);                     // darker forehead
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

/** A friendly lynx face: light fur around the eyes and on the muzzle, dark spots on the forehead
    and two dark bars on each cheek. ring, spots, bars: how strong they are, from 0 to 1.
    lid: the width of the line above the eye. dark: the color of spots and bars. */
function paintLynxFace(pen, face) {
  const { eyeX, eyeY, eyeSize, noseY, noseSize } = face;
  const spotColor = seeThrough(face.dark, face.spots);
  const barColor = seeThrough(face.dark, face.bars);
  onBothSides(pen, () => {
    softSpot(pen, eyeX, eyeY, 1.8 * eyeSize, 1.7 * eyeSize, '#fff9ee', face.ring);  // light ring
    softSpot(pen, eyeX * 0.75, eyeY + 1.45 * eyeSize, 0.95 * eyeSize, 0.6 * eyeSize, '#fff9ee',
      0.6 * face.ring);                                                 // light fur above the eye
    softSpot(pen, 0.16, noseY - 0.16, 0.36, 0.3, '#fffdf8', 1);                     // muzzle
    softSpot(pen, eyeX + 0.2, noseY - 0.02, 0.22, 0.15, '#f0958c', face.blush);     // red cheek
    for (const [x, y, size] of [[0.1, 0.62, 0.035], [0.26, 0.68, 0.03], [0.12, 0.8, 0.03],
      [0.3, 0.84, 0.025], [0.42, 0.6, 0.025]]) {
      spot(pen, x, y, size, 1.4 * size, spotColor);                     // spots on the forehead
    }
    // The bars begin next to the eyes and end where the beard begins
    stripe(pen, barColor, 0.05, [eyeX + 1.9 * eyeSize, eyeY - 0.1], [0.8, eyeY - 0.16],
      [0.95, eyeY - 0.26]);
    stripe(pen, barColor, 0.05, [eyeX + 1.7 * eyeSize, eyeY - 0.34], [0.78, -0.36], [0.92, -0.5]);

    // The upper lid is pointed at both ends. Grown-up lynxes have a small lash outside.
    stripe(pen, '#3a2417', face.lid, [eyeX - 0.9 * eyeSize, eyeY + 0.75 * eyeSize],
      [eyeX + 0.1 * eyeSize, eyeY + 1.55 * eyeSize],
      [eyeX + 1.25 * eyeSize, eyeY + 0.45 * eyeSize]);
    if (face.hasLash) {
      stripe(pen, '#3a2417', 0.4 * face.lid, [eyeX + 0.95 * eyeSize, eyeY + 0.75 * eyeSize],
        [eyeX + 1.25 * eyeSize, eyeY + 0.85 * eyeSize],
        [eyeX + 1.5 * eyeSize, eyeY + 1.05 * eyeSize]);
    }
  });
  softSpot(pen, 0, noseY + 0.17, 0.11, 0.24, '#6c543d', 0.4);           // bridge of the nose
  paintNoseAndMouth(pen, noseY, noseSize, face.nose, face.line);
  paintWhiskerDots(pen, 1.35 * noseSize, noseY - 1.1 * noseSize, 0.045,
    seeThrough(face.line, 0.6));
}

const HARE_EYE = ['#1c110b', '#2e1a10', '#5d3a22', '#b97a45'];
const LYNX_EYE = ['#1c110b', '#3a2110', '#7a4c22', '#c99352'];          // brown
const YOUNG_LYNX_EYE = ['#231710', '#6b4416', '#b98232', '#f2cf86'];    // amber

/** The pictures for all animals. eyeX and so on fit to the places of the eyes in animals.js. */
function paintFaces() {
  return {
    hare: paintFacePicture(
      (pen) => paintHareFace(pen, HARE_FACE),
      (pen) => paintEye(pen, HARE_EYE, 0.5, 0.52)),
    youngHare: paintFacePicture(
      (pen) => paintHareFace(pen, YOUNG_HARE_FACE),
      (pen) => paintEye(pen, HARE_EYE, 0.5, 0.52)),
    lynx: paintFacePicture(
      (pen) => paintLynxFace(pen, LYNX_FACE),
      (pen) => paintEye(pen, LYNX_EYE, 0.55, 0.57)),
    youngLynx: paintFacePicture(
      (pen) => paintLynxFace(pen, YOUNG_LYNX_FACE),
      (pen) => paintEye(pen, YOUNG_LYNX_EYE, 0.56, 0.6)),
  };
}

// So much of the picture the parts take: places from the middle, sizes as radius
const HARE_FACE = {
  eyeX: 0.52, eyeY: 0.17, eyeSize: 0.25, noseY: -0.12, noseSize: 0.11, blush: 0.7,
};
const YOUNG_HARE_FACE = {
  eyeX: 0.5, eyeY: 0.03, eyeSize: 0.27, noseY: -0.24, noseSize: 0.1, blush: 0.85,
};
const LYNX_FACE = {
  eyeX: 0.396, eyeY: 0.087, eyeSize: 0.17, noseY: -0.196, noseSize: 0.098, blush: 0.4,
  ring: 0.85, spots: 0.6, bars: 0.7, lid: 0.055, hasLash: true, dark: '#39291f', nose: '#dc8a80',
  line: '#4a2e22',
};
const YOUNG_LYNX_FACE = {
  eyeX: 0.404, eyeY: 0.085, eyeSize: 0.202, noseY: -0.16, noseSize: 0.081, blush: 0.6,
  ring: 0.95, spots: 0.5, bars: 0.25, lid: 0.05, hasLash: false, dark: '#4a3525', nose: '#ea9189',
  line: '#70402f',
};
