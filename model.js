/*
 * Hare and lynx: the model. Every animal is calculated on its own, one step is one day.
 *
 * There is no drawing in this file, so it also runs without a browser, see tools/.
 * The same seed always gives the same run. That only works while the order of the calls of
 * random() stays the same: a single call more or less changes every run.
 */
'use strict';

// All settings. Energy goes from 0 (starved) to 1 (full). Lengths are in squares of the valley,
// rates and chances are per day.
const DEFAULTS = {
  size: 70,                   // edge length of the valley
  plantGrowth: 0.034,         // how fast the plants grow again
  bushShare: 0.4,             // share of the squares with a bush (hiding place)
  haresPerBush: 1,            // so many hares fit into one bush
  haresAtStart: 2000,
  lynxesAtStart: 100,

  // Hare
  hareMeal: 0.12,             // energy from a day of eating where the plants are fully grown
  hareNeed: 0.05,             // energy used per day
  hareDeathRate: 0.0018,      // deaths that are neither hunger nor lynx
  youngHareDeathRate: 0.0023, // in addition for young hares
  hareStep: 1,                // the larger, the farther it walks in a day
  hareMateRadius: 3,          // a male has to be as close as this
  hareLitter: 3,              // young per litter
  hareAdultAge: 205,          // days until a young hare is grown up
  harePregnancy: 37,          // days
  harePause: 50,              // days after a birth without a new pregnancy

  // Lynx
  lynxNeed: 0.0089,
  lynxDeathRate: 0.0006,
  lynxStep: 3,
  lynxMateRadius: 20,
  lynxLitter: 2.4,            // young per litter with full energy, a hungry mother has fewer
  lynxAdultAge: 300,
  lynxPregnancy: 63,
  lynxPause: 267,
  huntRadius: 1.1,            // a hare has to be as close as this
  huntSuccess: 0.045,         // chance to catch a hare that is close enough
  energyPerHare: 0.28,
  otherPrey: 0.75,            // share of its need from other prey, only when hungry

  trapping: 0,                // additional deaths of both species, caused by humans
  immigrants: 0,              // animals per year and species that come over the pass
  carcassDays: 60,            // days that a starved animal stays where it died
};

const HARE_MAX_AGE = 2000;    // days
const LYNX_MAX_AGE = 5000;
const HUNGRY = 0.5;           // below this energy a lynx also takes other prey
const ENERGY_FOR_YOUNG = 0.4; // a female needs at least this energy to become pregnant
const BOX_SIZE = 2;           // the hares are sorted into boxes of 2 x 2 squares
const NOBODY = -1;            // end of the list of hares in a box


/** All animals of one species. Every property is a list with one entry per animal. */
class Population {
  constructor(limit) {
    this.limit = limit;       // there is room for so many animals
    this.count = 0;           // so many are alive

    const numbers = () => new Float64Array(limit);
    const integers = () => new Int32Array(limit);
    const flags = () => new Uint8Array(limit);       // 0 = no, 1 = yes

    this.x = numbers();           // place in the valley
    this.y = numbers();
    this.stepX = numbers();       // the step of today
    this.stepY = numbers();
    this.energy = numbers();
    this.lastX = numbers();       // place and step of the day before, only for the drawing
    this.lastY = numbers();
    this.lastStepX = numbers();
    this.lastStepY = numbers();
    this.age = integers();        // in days
    this.pregnant = integers();   // days until the birth, 0 = not pregnant
    this.pause = integers();      // days until it can become pregnant again
    this.id = integers();         // every animal has its own number
    this.isFemale = flags();
    this.isHidden = flags();
    this.isDead = flags();

    this.lists = [
      this.x, this.y, this.stepX, this.stepY, this.energy,
      this.lastX, this.lastY, this.lastStepX, this.lastStepY,
      this.age, this.pregnant, this.pause, this.id, this.isFemale, this.isHidden,
    ];
  }

  /** Removes the dead animals. The others move up and keep their order. */
  removeDead() {
    let kept = 0;
    for (let i = 0; i < this.count; i += 1) {
      if (this.isDead[i]) {
        continue;
      }
      if (kept !== i) {
        for (const list of this.lists) {
          list[kept] = list[i];
        }
      }
      this.isDead[kept] = 0;
      kept += 1;
    }
    this.count = kept;
  }
}


class Model {
  /** changes: settings that differ from DEFAULTS. limit: room for so many animals per species. */
  constructor(changes = {}, seed = 1, limit = 30000) {
    this.settings = { ...DEFAULTS, ...changes };
    this.hares = new Population(limit);
    this.lynxes = new Population(limit);
    this.start(seed);
  }


  // ----- Random numbers -----

  /** Starts the random numbers. They only look random: the same seed gives the same ones. */
  startRandom(seed) {
    this.random0 = seed >>> 0;
    this.random1 = 0x9E3779B9;
    this.random2 = 0x243F6A88;
    this.random3 = 1;
    for (let i = 0; i < 20; i += 1) {
      this.random();
    }
  }

  /** The next random number, from 0 to just below 1. The method is called sfc32. */
  random() {
    const result = (this.random0 + this.random1 + this.random3) >>> 0;
    this.random3 = (this.random3 + 1) >>> 0;
    this.random0 = (this.random1 ^ (this.random1 >>> 9)) >>> 0;
    this.random1 = (this.random2 + (this.random2 << 3)) >>> 0;
    this.random2 = (((this.random2 << 21) | (this.random2 >>> 11)) + result) >>> 0;
    return result / 4294967296;
  }


  // ----- Start -----

  start(seed) {
    const { settings } = this;
    const { size } = settings;
    this.startRandom(seed);
    this.day = 0;
    this.nextId = 1;
    this.carcasses = [];      // starved animals that still lie in the valley
    this.deaths = { eaten: 0, haresStarved: 0, lynxesStarved: 0 };

    // The boxes: firstInBox gives the first hare in a box, nextInBox the one after it
    this.boxesPerSide = Math.ceil(size / BOX_SIZE);
    this.firstInBox = new Int32Array(this.boxesPerSide * this.boxesPerSide);
    this.nextInBox = new Int32Array(this.hares.limit);

    // The squares: plants from 0 to 1, bushes, and the hares that hide in them
    this.plants = new Float64Array(size * size);
    this.hasBush = new Uint8Array(size * size);
    this.hiddenHares = new Uint8Array(size * size);
    for (let square = 0; square < size * size; square += 1) {
      this.plants[square] = 0.6 + 0.4 * this.random();
      this.hasBush[square] = this.random() < settings.bushShare ? 1 : 0;
    }

    this.hares.count = 0;
    this.lynxes.count = 0;
    this.addManyAnimals(this.hares, Math.floor(settings.haresAtStart), 900);
    this.addManyAnimals(this.lynxes, Math.floor(settings.lynxesAtStart), 1500);
  }

  /** Puts so many animals anywhere in the valley, each with any age below maxAge. */
  addManyAnimals(animals, number, maxAge) {
    const { size } = this.settings;
    for (let i = 0; i < number; i += 1) {
      const x = this.random() * size;
      const y = this.random() * size;
      const age = Math.floor(this.random() * maxAge);
      this.addAnimal(animals, x, y, 0.7, age);
    }
  }

  addAnimal(animals, x, y, energy, age) {
    if (animals.count >= animals.limit) {
      return;
    }
    const i = animals.count;
    animals.count += 1;
    for (const list of animals.lists) {
      list[i] = 0;
    }
    animals.isDead[i] = 0;
    animals.x[i] = x;
    animals.y[i] = y;
    animals.lastX[i] = x;
    animals.lastY[i] = y;
    animals.energy[i] = energy;
    animals.age[i] = age;
    animals.isFemale[i] = this.random() < 0.5 ? 1 : 0;
    animals.id[i] = this.nextId;
    this.nextId += 1;
  }


  // ----- One day -----

  step() {
    this.day += 1;
    this.removeOldCarcasses();
    this.growPlants();
    this.moveHares();
    this.breedHares();
    this.moveLynxes();
    this.breedLynxes();
    this.letImmigrantsIn();
    this.hares.removeDead();
    this.lynxes.removeDead();
  }

  /** The oldest carcasses are at the beginning of the list, so it is enough to look there. */
  removeOldCarcasses() {
    const { carcasses, day } = this;
    const { carcassDays } = this.settings;
    let old = 0;
    while (old < carcasses.length && day - carcasses[old].day > carcassDays) {
      old += 1;
    }
    carcasses.splice(0, old);
  }

  /** The plants grow fastest when half of them are left (logistic growth). */
  growPlants() {
    const { plants } = this;
    const { plantGrowth } = this.settings;
    for (let square = 0; square < plants.length; square += 1) {
      const amount = plants[square];
      plants[square] = Math.max(0.05, amount + plantGrowth * amount * (1 - amount));
    }
  }

  /** The hares walk, hide and eat. Some of them die. */
  moveHares() {
    const { settings, hares, plants, hasBush, hiddenHares } = this;
    const { size } = settings;
    hiddenHares.fill(0);
    this.firstInBox.fill(NOBODY);

    for (let i = 0; i < hares.count; i += 1) {
      const rests = hares.isHidden[i] && hares.energy[i] > 0.5;
      this.walk(hares, i, rests ? settings.hareStep * 0.1 : settings.hareStep);
      this.growOlder(hares, i);

      const square = Math.floor(hares.y[i]) * size + Math.floor(hares.x[i]);
      if (hasBush[square] && hiddenHares[square] < settings.haresPerBush) {
        hiddenHares[square] += 1;
        hares.isHidden[i] = 1;
      } else {
        hares.isHidden[i] = 0;
      }

      const meal = settings.hareMeal * plants[square];
      plants[square] -= meal * 0.25;
      hares.energy[i] = Math.min(1, hares.energy[i] + meal - settings.hareNeed);

      const isYoung = hares.age[i] < settings.hareAdultAge;
      let deathRate = settings.hareDeathRate + settings.trapping;
      if (isYoung) {
        deathRate += settings.youngHareDeathRate;
      }
      if (hares.energy[i] <= 0) {
        hares.isDead[i] = 1;
        this.deaths.haresStarved += 1;
        this.leaveCarcass(hares, i, 'hare', isYoung);
      } else if (this.random() < deathRate || hares.age[i] > HARE_MAX_AGE) {
        hares.isDead[i] = 1;
      } else {
        this.putIntoBox(i);
      }
    }
  }

  /** Females become pregnant if they meet a male, and later they give birth. */
  breedHares() {
    const { settings, hares } = this;
    const count = hares.count;              // without the young that are born today
    for (let i = 0; i < count; i += 1) {
      if (hares.isDead[i] || !hares.isFemale[i]) {
        continue;
      }
      if (hares.pregnant[i] > 0) {
        hares.pregnant[i] -= 1;
        if (hares.pregnant[i] === 0) {
          const energyOfYoung = 0.6 * hares.energy[i] + 0.2;
          this.giveBirth(hares, i, settings.hareLitter, energyOfYoung, settings.harePause);
        }
      } else if (this.isReady(hares, i, settings.hareAdultAge) && this.meetsMaleHare(i)) {
        hares.pregnant[i] = settings.harePregnancy;
      }
    }
  }

  /** The lynxes walk, hunt and get hungry. Some of them die. */
  moveLynxes() {
    const { settings, hares, lynxes } = this;
    for (let i = 0; i < lynxes.count; i += 1) {
      this.walk(lynxes, i, settings.lynxStep);
      this.growOlder(lynxes, i);

      let energy = lynxes.energy[i] - settings.lynxNeed;
      if (energy < HUNGRY) {
        energy += settings.otherPrey * settings.lynxNeed;       // for example squirrels
      }
      if (energy < 1 - settings.energyPerHare) {                // it only hunts if it can eat
        const prey = this.nearestHare(lynxes.x[i], lynxes.y[i]);
        if (prey !== NOBODY && this.random() < settings.huntSuccess) {
          hares.isDead[prey] = 1;
          this.deaths.eaten += 1;
          lynxes.x[i] = hares.x[prey];
          lynxes.y[i] = hares.y[prey];
          energy += settings.energyPerHare;
        }
      }
      lynxes.energy[i] = energy;

      if (energy <= 0) {
        lynxes.isDead[i] = 1;
        this.deaths.lynxesStarved += 1;
        this.leaveCarcass(lynxes, i, 'lynx', lynxes.age[i] < settings.lynxAdultAge);
      } else if (this.random() < settings.lynxDeathRate + settings.trapping
          || lynxes.age[i] > LYNX_MAX_AGE) {
        lynxes.isDead[i] = 1;
      }
    }
  }

  /** As with the hares, but well-fed mothers have more young. This links predator and prey. */
  breedLynxes() {
    const { settings, lynxes } = this;
    const count = lynxes.count;
    for (let i = 0; i < count; i += 1) {
      if (lynxes.isDead[i] || !lynxes.isFemale[i]) {
        continue;
      }
      if (lynxes.pregnant[i] > 0) {
        lynxes.pregnant[i] -= 1;
        if (lynxes.pregnant[i] === 0) {
          const litter = settings.lynxLitter * lynxes.energy[i];
          this.giveBirth(lynxes, i, litter, 0.5, settings.lynxPause);
        }
      } else if (this.isReady(lynxes, i, settings.lynxAdultAge) && this.meetsMaleLynx(i, count)) {
        lynxes.pregnant[i] = settings.lynxPregnancy;
      }
    }
  }

  /** Now and then a grown-up animal comes over the pass at the edge of the valley. */
  letImmigrantsIn() {
    const { size, immigrants } = this.settings;
    if (immigrants === 0) {
      return;
    }
    if (this.random() < immigrants / 365) {
      this.addAnimal(this.hares, this.random() * size, 0, 0.8, 400);
    }
    if (this.random() < immigrants / 365) {
      this.addAnimal(this.lynxes, this.random() * size, 0, 0.8, 500);
    }
  }


  // ----- What single animals do; i is the number of the animal in its population -----

  /** One step: an animal keeps a part of its direction, the rest is chance. */
  walk(animals, i, stepLength) {
    const edge = this.settings.size - 1e-6;
    animals.lastX[i] = animals.x[i];
    animals.lastY[i] = animals.y[i];
    animals.lastStepX[i] = animals.stepX[i];
    animals.lastStepY[i] = animals.stepY[i];

    let stepX = 0.7 * animals.stepX[i] + stepLength * (this.random() - 0.5);
    let stepY = 0.7 * animals.stepY[i] + stepLength * (this.random() - 0.5);
    let x = animals.x[i] + stepX;
    let y = animals.y[i] + stepY;

    // At the edge of the valley it turns around
    if (x < 0) {
      x = -x;
      stepX = -stepX;
    }
    if (x > edge) {
      x = 2 * edge - x;
      stepX = -stepX;
    }
    if (y < 0) {
      y = -y;
      stepY = -stepY;
    }
    if (y > edge) {
      y = 2 * edge - y;
      stepY = -stepY;
    }
    animals.x[i] = x;
    animals.y[i] = y;
    animals.stepX[i] = stepX;
    animals.stepY[i] = stepY;
  }

  growOlder(animals, i) {
    animals.age[i] += 1;
    if (animals.pause[i] > 0) {
      animals.pause[i] -= 1;
    }
  }

  leaveCarcass(animals, i, species, isYoung) {
    this.carcasses.push({
      species,
      isYoung,
      x: animals.x[i],
      y: animals.y[i],
      stepX: animals.stepX[i],
      stepY: animals.stepY[i],
      day: this.day,
    });
  }

  /** Can this female become pregnant? */
  isReady(animals, i, adultAge) {
    return animals.pause[i] === 0 && animals.age[i] >= adultAge
      && animals.energy[i] >= ENERGY_FOR_YOUNG;
  }

  /** litter: young on average. With 2.4 there are 2 or 3 of them. */
  giveBirth(animals, mother, litter, energyOfYoung, pause) {
    const number = Math.floor(litter + this.random());
    for (let young = 0; young < number; young += 1) {
      this.addAnimal(animals, animals.x[mother], animals.y[mother], energyOfYoung, 0);
    }
    animals.energy[mother] *= 0.8;
    animals.pause[mother] = pause;
  }


  // ----- Looking for others -----
  // Distances are compared as squares, so no roots are needed.

  /** Puts a hare into the box of its place, in front of those that are already there. */
  putIntoBox(hare) {
    const column = Math.floor(this.hares.x[hare] / BOX_SIZE);
    const row = Math.floor(this.hares.y[hare] / BOX_SIZE);
    const box = row * this.boxesPerSide + column;
    this.nextInBox[hare] = this.firstInBox[box];
    this.firstInBox[box] = hare;
  }

  /** The boxes that can have hares within this radius. Without boxes, every animal would have to
      look at every hare in the valley. */
  boxesAround(x, y, radius) {
    const reach = Math.ceil(radius / BOX_SIZE);
    const column = Math.floor(x / BOX_SIZE);
    const row = Math.floor(y / BOX_SIZE);
    return {
      firstColumn: Math.max(0, column - reach),
      lastColumn: Math.min(this.boxesPerSide - 1, column + reach),
      firstRow: Math.max(0, row - reach),
      lastRow: Math.min(this.boxesPerSide - 1, row + reach),
    };
  }

  /** Is a grown-up male hare close enough to this female? It stops at the first one. */
  meetsMaleHare(female) {
    const { hares, boxesPerSide, firstInBox, nextInBox } = this;
    const { hareAdultAge, hareMateRadius } = this.settings;
    const x = hares.x[female];
    const y = hares.y[female];
    const { firstColumn, lastColumn, firstRow, lastRow } = this.boxesAround(x, y, hareMateRadius);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        let other = firstInBox[row * boxesPerSide + column];
        while (other !== NOBODY) {
          if (!hares.isFemale[other] && hares.age[other] >= hareAdultAge) {
            const distance = (hares.x[other] - x) ** 2 + (hares.y[other] - y) ** 2;
            if (distance <= hareMateRadius ** 2) {
              return true;
            }
          }
          other = nextInBox[other];
        }
      }
    }
    return false;
  }

  /** The same for a lynx. There are few of them, so it can look at all. */
  meetsMaleLynx(female, count) {
    const { lynxes } = this;
    const { lynxAdultAge, lynxMateRadius } = this.settings;
    const x = lynxes.x[female];
    const y = lynxes.y[female];
    for (let other = 0; other < count; other += 1) {
      if (lynxes.isFemale[other] || lynxes.isDead[other] || lynxes.age[other] < lynxAdultAge) {
        continue;
      }
      const distance = (lynxes.x[other] - x) ** 2 + (lynxes.y[other] - y) ** 2;
      if (distance <= lynxMateRadius ** 2) {
        return true;
      }
    }
    return false;
  }

  /** The nearest hare within the hunting radius that is not hidden, or NOBODY. */
  nearestHare(x, y) {
    const { hares, boxesPerSide, firstInBox, nextInBox } = this;
    const { huntRadius } = this.settings;
    const { firstColumn, lastColumn, firstRow, lastRow } = this.boxesAround(x, y, huntRadius);
    let nearest = NOBODY;
    let smallest = huntRadius ** 2;
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        let hare = firstInBox[row * boxesPerSide + column];
        while (hare !== NOBODY) {
          if (!hares.isDead[hare] && !hares.isHidden[hare]) {
            const distance = (hares.x[hare] - x) ** 2 + (hares.y[hare] - y) ** 2;
            if (distance < smallest) {
              smallest = distance;
              nearest = hare;
            }
          }
          hare = nextInBox[hare];
        }
      }
    }
    return nearest;
  }
}


// For the tools, which run with Node.js and not in a browser
if (typeof module !== 'undefined') {
  module.exports = { Model, DEFAULTS };
}
