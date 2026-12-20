/*
 * Hare and lynx: the model. Every animal decides on its own where it runs: to the next grass, to a
 * mate, to its prey or away from a lynx. The numbers of animals are not calculated, they result
 * from what happens on the meadow.
 *
 * There is no drawing in this file, so it also runs without a browser, see tools/.
 * The same seed always gives the same run, on every computer. For that, the order of the calls of
 * random() has to stay the same, and only + - * / and square roots are used: browsers round sines
 * and cosines differently.
 */
'use strict';

// All settings. Lengths are in hare lengths, times in seconds.
const DEFAULTS = {
  size: 300,                  // edge length of the meadow
  haresAtStart: 300,
  lynxesAtStart: 14,
  bushShare: 0.25,            // share of the plots of 5 x 5 with a bush, where hares can hide
  grassTime: 120,             // eaten grass needs about this time to grow again

  // Hare
  hareSpeed: 2,               // lengths per second
  hareMateSight: 20,          // it sees mates as far as it runs in this time
  harePregnancy: 8,
  hareLitter: 4,
  harePause: 7,               // after a birth, before it looks for a male again
  hareAdultAge: 20,
  hareSpacing: 8,             // it wants to be so far away from other hares
  hareMealEvery: 3,           // after this time it wants to eat grass again
  hareEatTime: 0.8,
  hareStarveTime: 30,         // it dies after this time without grass

  // Lynx
  lynxSpeed: 6,               // three times as fast as a hare
  lynxSight: 30,              // it sees hares and mates as far as it runs in this time
  lynxNotice: 2,              // a hare notices a lynx that needs less than this time to it
  lynxFullTime: 3,            // after a meal it does not care about hares for this time
  lynxMateTime: 6,            // after a meal it looks for a mate for this time
  lynxStarveTime: 30,
  lynxPregnancy: 14,
  lynxLitter: 2,
  lynxPause: 15,
  lynxAdultAge: 30,
  lynxMaxAge: 150,            // it dies of old age. Otherwise there would soon be far too many
  lynxSpacing: 40,            // it wants to be so far away from other lynxes

  trapping: 0,                // chance per second to get into a trap, for both species
  immigrants: 1,              // animals per minute and species that come over the pass. Without
                              // them the last lynxes are sometimes all males or all females
  carcassTime: 15,            // starved animals and skeletons stay for this time
};

const STEP_TIME = 0.1;        // the model calculates ten steps per second
const GRASS_PLOT = 3;         // the grass grows in plots of 3 x 3
const BUSH_PLOT = 5;
const BUSH_RADIUS = 2;        // in a bush, so close to its middle, no lynx finds a hare
const BUSH_REACH = 10;        // young and pregnant hares flee to a bush that is not farther away,
const BUSH_REACH_ADULT = 4;   // all others only if it is right beside them
const MEETING_DISTANCE = 0.9; // so close, two animals have reached each other
const BOX_SIZE = 10;          // the animals are sorted into boxes to find neighbors quickly
const GRASS_SIGHT = 40;       // so far away, a hare sees grass
const LOOK_EVERY = 5;         // animals look around for grass and neighbors every 5 steps
const STORM_DELAY = 1;        // a thunderstorm begins with darkness, then lightning strikes
const STORM_TIME = 4;
const NOBODY = -1;

// What an animal is doing, for the drawing
const WALKS = 0;
const EATS = 1;
const FLEES = 2;
const HIDES = 3;
const HUNTS = 4;


/** All animals of one species. Every property is a list with one entry per animal. */
class Population {
  constructor(limit) {
    this.limit = limit;       // there is room for so many animals
    this.count = 0;           // so many are alive
    this.lists = [];
    this.x = this.addList();          // place on the meadow
    this.y = this.addList();
    this.lastX = this.addList();      // place one step before, only for the drawing
    this.lastY = this.addList();
    this.directionX = this.addList();      // where it looks, together always 1 long
    this.directionY = this.addList();
    this.age = this.addList();
    this.sinceMeal = this.addList();  // time since the last meal
    this.nextMeal = this.addList();   // hare: time until it wants to eat again
    this.busy = this.addList();       // it stands still for this time, because it eats
    this.pregnant = this.addList();   // time until the birth, 0 = not pregnant
    this.pause = this.addList();      // time until it can become pregnant again
    this.leaving = this.addList();    // a newborn hops away for this time
    this.enemy = this.addList(Int32Array);        // hare: the nearest lynx it notices, or NOBODY
    this.enemyDistance = this.addList();
    this.grassGoal = this.addList(Int32Array);    // hare: runs to this plot of grass, or NOBODY
    this.lightning = this.addList();  // time until lightning strikes it, 0 = never
    this.isFemale = this.addList(Uint8Array);
    this.isHidden = this.addList(Uint8Array);
    this.action = this.addList(Uint8Array);
    this.id = this.addList(Int32Array);
    this.isDead = new Uint8Array(limit);
  }

  /** One more number for every animal. The drawing uses this to remember things of its own. */
  addList(Type = Float64Array) {
    const list = new Type(this.limit);
    this.lists.push(list);
    return list;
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


/** Sorts the animals of one species by their place, to find the nearest one quickly. */
class Boxes {
  constructor(animals, size) {
    this.animals = animals;
    this.perSide = Math.ceil(size / BOX_SIZE);
    this.first = new Int32Array(this.perSide * this.perSide);     // the first animal in a box
    this.next = new Int32Array(animals.limit);                    // the one after it
  }

  fill() {
    const { animals, perSide, first, next } = this;
    first.fill(NOBODY);
    for (let i = 0; i < animals.count; i += 1) {
      const column = Math.floor(animals.x[i] / BOX_SIZE);
      const box = Math.floor(animals.y[i] / BOX_SIZE) * perSide + column;
      next[i] = first[box];
      first[box] = i;
    }
  }

  /** Calls visit(i, distance) for every animal within the radius. The distance is a square. */
  visitAll(x, y, radius, visit) {
    const { animals, perSide, first, next } = this;
    const firstColumn = Math.max(0, Math.floor((x - radius) / BOX_SIZE));
    const lastColumn = Math.min(perSide - 1, Math.floor((x + radius) / BOX_SIZE));
    const firstRow = Math.max(0, Math.floor((y - radius) / BOX_SIZE));
    const lastRow = Math.min(perSide - 1, Math.floor((y + radius) / BOX_SIZE));
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        let i = first[row * perSide + column];
        while (i !== NOBODY) {
          const distanceX = animals.x[i] - x;
          const distanceY = animals.y[i] - y;
          const distance = distanceX * distanceX + distanceY * distanceY;
          if (distance < radius * radius) {
            visit(i, distance);
          }
          i = next[i];
        }
      }
    }
  }

  /** The nearest living animal within the radius for which isWanted(i) is true, or NOBODY. It
      looks into the box of the place first, then into the ring of boxes around it, and so on. */
  findNearest(x, y, radius, isWanted) {
    const { animals, perSide, first, next } = this;
    const column = Math.floor(x / BOX_SIZE);
    const row = Math.floor(y / BOX_SIZE);
    const lastRing = Math.min(perSide, Math.ceil(radius / BOX_SIZE));
    let nearest = NOBODY;
    let smallest = radius * radius;         // distances are compared as squares
    for (let ring = 0; ring <= lastRing; ring += 1) {
      const gap = (ring - 1) * BOX_SIZE;    // everything in this ring is farther away than this
      if (nearest !== NOBODY && ring > 0 && smallest <= gap * gap) {
        break;
      }
      const firstRow = Math.max(0, row - ring);
      const lastRow = Math.min(perSide - 1, row + ring);
      for (let r = firstRow; r <= lastRow; r += 1) {
        const isFullRow = r === row - ring || r === row + ring;
        const step = isFullRow || ring === 0 ? 1 : 2 * ring;      // otherwise only both ends
        for (let c = column - ring; c <= column + ring; c += step) {
          if (c < 0 || c >= perSide) {
            continue;
          }
          let i = first[r * perSide + c];
          while (i !== NOBODY) {
            const distanceX = animals.x[i] - x;
            const distanceY = animals.y[i] - y;
            const distance = distanceX * distanceX + distanceY * distanceY;
            if (distance < smallest && !animals.isDead[i] && isWanted(i)) {
              smallest = distance;
              nearest = i;
            }
            i = next[i];
          }
        }
      }
    }
    return nearest;
  }
}


/** Finds pairs among the animals of one species. Every female wants the nearest male. If two want
    the same one, the nearer one gets him, and the other one has to look for the next best. So
    they do not all run to the same place. */
class Pairs {
  constructor(animals, boxes) {
    this.animals = animals;
    this.boxes = boxes;
    this.partner = new Int32Array(animals.limit);         // the other one, or NOBODY
  }

  /** sight: they see so far. isSeeking(i): does this female look for a male? isMale(i): can this
      animal be chosen? */
  find(sight, isSeeking, isMale) {
    const { animals, boxes, partner } = this;
    const waiting = [];
    partner.fill(NOBODY, 0, animals.count);
    for (let i = 0; i < animals.count; i += 1) {
      if (isSeeking(i)) {
        waiting.push(i);
      }
    }
    while (waiting.length > 0) {
      const female = waiting.pop();
      const male = boxes.findNearest(animals.x[female], animals.y[female], sight, (other) => {
        return isMale(other)
          && (partner[other] === NOBODY || this.isNearer(female, partner[other], other));
      });
      if (male === NOBODY) {
        continue;
      }
      const loser = partner[male];
      partner[female] = male;
      partner[male] = female;
      if (loser !== NOBODY) {
        partner[loser] = NOBODY;
        waiting.push(loser);
      }
    }
  }

  /** Is animal i nearer to the goal than its rival? */
  isNearer(i, rival, goal) {
    const { x, y } = this.animals;
    const own = (x[i] - x[goal]) * (x[i] - x[goal]) + (y[i] - y[goal]) * (y[i] - y[goal]);
    const other = (x[rival] - x[goal]) * (x[rival] - x[goal])
      + (y[rival] - y[goal]) * (y[rival] - y[goal]);
    return own < other;
  }
}


class Model {
  /** changes: settings that differ from DEFAULTS. limit: room for so many animals per species. */
  constructor(changes = {}, seed = 1, limit = 8000) {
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
    const { size, haresAtStart, lynxesAtStart } = this.settings;
    this.startRandom(seed);
    this.steps = 0;
    this.time = 0;            // seconds since the start
    this.nextId = 1;
    this.carcasses = [];      // dead animals and skeletons that still lie there
    this.deaths = { eaten: 0, haresStarved: 0, lynxesStarved: 0, lynxesOld: 0, struck: 0 };
    this.stormEnd = 0;        // until then lightning strikes, see startStorm()
    this.hareBoxes = new Boxes(this.hares, size);
    this.lynxBoxes = new Boxes(this.lynxes, size);
    this.harePairs = new Pairs(this.hares, this.hareBoxes);
    this.lynxPairs = new Pairs(this.lynxes, this.lynxBoxes);
    this.growMeadow();
    this.hares.count = 0;
    this.lynxes.count = 0;
    this.addManyAnimals(this.hares, Math.floor(haresAtStart), 60);
    this.addManyAnimals(this.lynxes, Math.floor(lynxesAtStart), 60);
  }

  /** Grass everywhere, from 0 (eaten) to 1 (grown), and bushes on some plots. */
  growMeadow() {
    const { size, bushShare } = this.settings;
    this.grassPerSide = Math.floor(size / GRASS_PLOT);
    this.grass = new Float64Array(this.grassPerSide * this.grassPerSide);
    this.grassSpeed = new Float64Array(this.grass.length);        // 1 is the usual speed
    // Which hare runs to a plot (its id), in which step, and how far away it was then
    this.takenBy = new Int32Array(this.grass.length);
    this.takenAt = new Int32Array(this.grass.length);
    this.takenFrom = new Float64Array(this.grass.length);
    for (let plot = 0; plot < this.grass.length; plot += 1) {
      this.grass[plot] = this.random() < 0.9 ? 1 : this.random();       // nearly all is grown
      this.grassSpeed[plot] = 1;
    }

    this.bushesPerSide = Math.floor(size / BUSH_PLOT);
    const plots = this.bushesPerSide * this.bushesPerSide;
    this.hasBush = new Uint8Array(plots);
    this.bushX = new Float64Array(plots);           // middle of the bush
    this.bushY = new Float64Array(plots);
    for (let plot = 0; plot < plots; plot += 1) {
      this.hasBush[plot] = this.random() < bushShare ? 1 : 0;
      const column = plot % this.bushesPerSide;
      const row = Math.floor(plot / this.bushesPerSide);
      this.bushX[plot] = (column + 0.4 + 0.2 * this.random()) * BUSH_PLOT;
      this.bushY[plot] = (row + 0.4 + 0.2 * this.random()) * BUSH_PLOT;
    }
  }

  /** Puts so many animals anywhere on the meadow, each with any age below maxAge. */
  addManyAnimals(animals, number, maxAge) {
    const { size } = this.settings;
    for (let i = 0; i < number; i += 1) {
      const x = this.random() * size;
      const y = this.random() * size;
      this.addAnimal(animals, x, y, this.random() * maxAge);
    }
  }

  addAnimal(animals, x, y, age) {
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
    animals.age[i] = age;
    animals.isFemale[i] = this.random() < 0.5 ? 1 : 0;
    animals.nextMeal[i] = this.random() * this.settings.hareMealEvery;
    animals.leaving[i] = age === 0 ? 1.5 : 0;
    animals.grassGoal[i] = NOBODY;
    animals.id[i] = this.nextId;
    this.nextId += 1;
    this.look(animals, i, this.random() - 0.5, this.random() - 0.5);
  }


  // ----- One step -----

  step() {
    this.steps += 1;
    this.time = this.steps * STEP_TIME;
    this.removeOldCarcasses();
    this.growGrass();
    this.hareBoxes.fill();
    this.lynxBoxes.fill();
    this.moveHares();
    this.moveLynxes();
    this.letImmigrantsIn();
    this.hares.removeDead();
    this.lynxes.removeDead();
  }

  /** The oldest carcasses are at the beginning of the list, so it is enough to look there. */
  removeOldCarcasses() {
    const { carcasses, time } = this;
    const { carcassTime } = this.settings;
    let old = 0;
    while (old < carcasses.length && time - carcasses[old].time > carcassTime) {
      old += 1;
    }
    carcasses.splice(0, old);
  }

  growGrass() {
    const { grass, grassSpeed } = this;
    const growth = STEP_TIME / this.settings.grassTime;
    for (let plot = 0; plot < grass.length; plot += 1) {
      if (grass[plot] < 1) {
        grass[plot] = Math.min(1, grass[plot] + growth * grassSpeed[plot]);
      }
    }
  }

  /** Now and then a grown-up animal comes over the pass at the edge of the meadow. */
  letImmigrantsIn() {
    const { size, immigrants } = this.settings;
    if (immigrants === 0) {
      return;
    }
    const chance = (immigrants / 60) * STEP_TIME;
    if (this.random() < chance) {
      this.addAnimal(this.hares, this.random() * size, 0, 40);
    }
    if (this.random() < chance) {
      this.addAnimal(this.lynxes, this.random() * size, 0, 40);
    }
  }


  // ----- Hares; i is the number of the animal in its population -----

  moveHares() {
    const { hares, settings } = this;
    const count = hares.count;              // without the young that are born in this step
    const sight = settings.hareMateSight * settings.hareSpeed;
    const isNotHungry = (i) => hares.nextMeal[i] > 0;     // hungry hares do not look for mates
    this.findPairs(this.harePairs, settings.hareAdultAge, sight, isNotHungry);
    this.noticeLynxes();
    for (let i = 0; i < count; i += 1) {
      this.passTime(hares, i);
      hares.nextMeal[i] -= STEP_TIME;
      if (this.isBirth(hares, i)) {
        this.giveBirth(hares, i, settings.hareLitter, settings.harePause);
      }
      if (this.isStruck(hares, i)) {
        this.die(hares, i, 'struck');
      } else if (hares.sinceMeal[i] > settings.hareStarveTime) {
        this.deaths.haresStarved += 1;
        this.die(hares, i, 'starved');
      } else if (this.random() < settings.trapping * STEP_TIME) {
        hares.isDead[i] = 1;
      } else {
        this.decideHare(i);
      }
    }
  }

  /** A hare notices a lynx that needs only a short time to reach it. */
  noticeLynxes() {
    const { hares, lynxes, settings } = this;
    const radius = settings.lynxNotice * settings.lynxSpeed;
    hares.enemy.fill(NOBODY, 0, hares.count);
    for (let lynx = 0; lynx < lynxes.count; lynx += 1) {
      this.hareBoxes.visitAll(lynxes.x[lynx], lynxes.y[lynx], radius, (i, distance) => {
        if (hares.enemy[i] === NOBODY || distance < hares.enemyDistance[i]) {
          hares.enemy[i] = lynx;
          hares.enemyDistance[i] = distance;
        }
      });
    }
  }

  /** What a hare does, the most important thing first. */
  decideHare(i) {
    const { hares, settings } = this;
    const { hareSpeed } = settings;
    hares.isHidden[i] = this.bushAt(hares.x[i], hares.y[i]) !== NOBODY ? 1 : 0;

    const isStarving = hares.sinceMeal[i] > 0.5 * settings.hareStarveTime;
    if (hares.enemy[i] !== NOBODY && !isStarving) {         // great hunger is stronger than fear
      this.flee(i, hares.enemy[i]);
      return;
    }
    hares.action[i] = WALKS;
    if (hares.busy[i] > 0) {
      hares.busy[i] -= STEP_TIME;
      hares.action[i] = EATS;
    } else if (hares.leaving[i] > 0) {
      hares.leaving[i] -= STEP_TIME;
      this.run(hares, i, hares.directionX[i], hares.directionY[i], hareSpeed);
    } else if (hares.nextMeal[i] <= 0) {
      this.lookForGrass(i);
    } else if (!this.runToMate(this.harePairs, i, hareSpeed, settings.harePregnancy)) {
      this.keepDistance(hares, i, this.hareBoxes, settings.hareSpacing, hareSpeed);
    }
  }

  /** Runs to the middle of the nearest bush and stays there. Mainly young and pregnant hares do
      that. Returns false if no bush is close enough. */
  hideInBush(i) {
    const { hares, settings } = this;
    const isWeak = hares.age[i] < settings.hareAdultAge || hares.pregnant[i] > 0;
    const reach = isWeak ? BUSH_REACH : BUSH_REACH_ADULT;
    const bush = this.nearestBush(hares.x[i], hares.y[i], reach);
    if (bush === NOBODY) {
      return false;
    }
    const x = this.bushX[bush] - hares.x[i];
    const y = this.bushY[bush] - hares.y[i];
    if (x * x + y * y > 1) {                // there is room for several hares around the middle
      this.run(hares, i, x, y, this.settings.hareSpeed);
    }
    return true;
  }

  /** Into a bush, where it waits until the lynx has gone, or simply away. */
  flee(i, enemy) {
    const { hares, lynxes } = this;
    hares.busy[i] = 0;
    if (this.hideInBush(i)) {
      hares.action[i] = hares.isHidden[i] ? HIDES : FLEES;
    } else {
      hares.action[i] = FLEES;
      this.run(hares, i, hares.x[i] - lynxes.x[enemy], hares.y[i] - lynxes.y[enemy],
        this.settings.hareSpeed);
    }
  }

  /** Eats the grass where it stands, or runs to the nearest free plot of grass. */
  lookForGrass(i) {
    const { hares, grass, grassPerSide, settings } = this;
    const plot = this.plotAt(hares.x[i], hares.y[i]);
    if (grass[plot] === 1) {
      this.eatGrass(i, plot);
      return;
    }

    // It loses its goal if somebody has eaten the grass or if a nearer hare wants it
    let goal = hares.grassGoal[i];
    if (this.isLookingAround(hares, i)) {
      goal = this.nearestGrass(i);
    } else if (goal !== NOBODY && !this.isFreeFor(i, goal)) {
      goal = NOBODY;
    }
    hares.grassGoal[i] = goal;
    if (goal === NOBODY) {
      this.keepDistance(hares, i, this.hareBoxes, settings.hareSpacing, settings.hareSpeed);
      return;
    }
    this.takenBy[goal] = hares.id[i];
    this.takenAt[goal] = this.steps;
    this.takenFrom[goal] = this.distanceToPlot(i, goal);
    this.runTo(hares, i, ((goal % grassPerSide) + 0.5) * GRASS_PLOT,
      (Math.floor(goal / grassPerSide) + 0.5) * GRASS_PLOT, settings.hareSpeed);
  }

  eatGrass(i, plot) {
    const { hares, settings } = this;
    this.grass[plot] = 0;
    // It grows again in 0.1 to 1.9 times the usual time. If all grass came back at the same
    // moment, all hares would starve before that.
    this.grassSpeed[plot] = 1 / (0.1 + 1.8 * this.random());
    hares.grassGoal[i] = NOBODY;
    hares.sinceMeal[i] = 0;
    hares.nextMeal[i] = settings.hareMealEvery;
    hares.busy[i] = settings.hareEatTime;
    hares.action[i] = EATS;
  }


  // ----- Lynxes -----

  moveLynxes() {
    const { lynxes, settings } = this;
    const count = lynxes.count;
    const sight = settings.lynxSight * settings.lynxSpeed;
    this.findPairs(this.lynxPairs, settings.lynxAdultAge, sight,
      (i) => lynxes.sinceMeal[i] < settings.lynxMateTime);
    for (let i = 0; i < count; i += 1) {
      this.passTime(lynxes, i);
      if (this.isBirth(lynxes, i)) {
        this.giveBirth(lynxes, i, settings.lynxLitter, settings.lynxPause);
      }
      if (this.isStruck(lynxes, i)) {
        this.die(lynxes, i, 'struck');
      } else if (lynxes.sinceMeal[i] > settings.lynxStarveTime) {
        this.deaths.lynxesStarved += 1;
        this.die(lynxes, i, 'starved');
      } else if (lynxes.age[i] > settings.lynxMaxAge) {
        this.deaths.lynxesOld += 1;
        this.die(lynxes, i, 'old');
      } else if (this.random() < settings.trapping * STEP_TIME) {
        lynxes.isDead[i] = 1;
      } else {
        this.decideLynx(i);
      }
    }
  }

  /** After a meal it runs to a mate or strolls. Then it hunts again. */
  decideLynx(i) {
    const { lynxes, settings } = this;
    const { lynxSpeed, lynxPregnancy, lynxMateTime } = settings;
    lynxes.action[i] = WALKS;
    if (lynxes.busy[i] > 0) {
      lynxes.busy[i] -= STEP_TIME;
      lynxes.action[i] = EATS;
    } else if (lynxes.sinceMeal[i] < lynxMateTime
      && this.runToMate(this.lynxPairs, i, lynxSpeed, lynxPregnancy)) {
      // It is on its way to a mate
    } else if (!this.hunt(i)) {
      this.keepDistance(lynxes, i, this.lynxBoxes, settings.lynxSpacing, settings.hareSpeed);
    }
  }

  /** Runs to the nearest hare, but only if no other lynx is nearer to it. So they do not hunt the
      same hares, and every lynx has an area of its own. It does not see hares in bushes. Returns
      false if it is full or has no hare for itself. */
  hunt(i) {
    const { hares, lynxes, settings } = this;
    if (lynxes.sinceMeal[i] < settings.lynxFullTime) {
      return false;
    }
    const prey = this.hareBoxes.findNearest(lynxes.x[i], lynxes.y[i],
      settings.lynxSight * settings.lynxSpeed,
      (hare) => !hares.isHidden[hare] && this.isNearestLynx(i, hare));
    if (prey === NOBODY) {
      return false;
    }
    lynxes.action[i] = HUNTS;
    if (this.runToAnimal(lynxes, i, hares, prey, settings.lynxSpeed)) {
      this.deaths.eaten += 1;
      this.die(hares, prey, 'eaten');
      lynxes.sinceMeal[i] = 0;
      lynxes.busy[i] = 0.5 * settings.lynxFullTime;
      lynxes.action[i] = EATS;
    }
    return true;
  }

  isNearestLynx(i, hare) {
    const { hares, lynxes } = this;
    const x = hares.x[hare] - lynxes.x[i];
    const y = hares.y[hare] - lynxes.y[i];
    const distance = Math.sqrt(x * x + y * y);
    return this.lynxBoxes.findNearest(hares.x[hare], hares.y[hare], distance,
      (other) => other !== i) === NOBODY;
  }


  // ----- What both species do -----

  passTime(animals, i) {
    animals.lastX[i] = animals.x[i];
    animals.lastY[i] = animals.y[i];
    animals.age[i] += STEP_TIME;
    animals.sinceMeal[i] += STEP_TIME;
    if (animals.pause[i] > 0) {
      animals.pause[i] -= STEP_TIME;
    }
  }

  /** Can this animal become pregnant? */
  isReady(animals, i, adultAge) {
    return animals.isFemale[i] === 1 && animals.age[i] >= adultAge
      && animals.pregnant[i] <= 0 && animals.pause[i] <= 0;
  }

  /** Every female that can become pregnant gets a male of her own. Both run towards each other.
      isWilling(i): does this animal want a mate at the moment? */
  findPairs(pairs, adultAge, sight, isWilling) {
    const { animals } = pairs;
    pairs.find(sight, (i) => this.isReady(animals, i, adultAge) && isWilling(i),
      (other) => !animals.isFemale[other] && animals.age[other] >= adultAge && isWilling(other));
  }

  /** Returns false if there is nobody for this animal. */
  runToMate(pairs, i, speed, pregnancy) {
    const { animals, partner } = pairs;
    const mate = partner[i];
    const female = animals.isFemale[i] === 1 ? i : mate;
    if (mate === NOBODY || animals.isDead[mate] || animals.pregnant[female] > 0) {
      return false;
    }
    if (this.runToAnimal(animals, i, animals, mate, speed)) {
      animals.pregnant[female] = pregnancy;
    }
    return true;
  }

  /** Not all animals look around in the same step, that would take too long. */
  isLookingAround(animals, i) {
    return (this.steps + animals.id[i]) % LOOK_EVERY === 0;
  }

  /** Both species are loners: if another one is too close, it turns away from it. */
  keepDistance(animals, i, boxes, spacing, speed) {
    if (this.isLookingAround(animals, i)) {
      const x = animals.x[i];
      const y = animals.y[i];
      const other = boxes.findNearest(x, y, spacing, (neighbor) => neighbor !== i);
      if (other !== NOBODY) {
        this.look(animals, i, x - animals.x[other], y - animals.y[other]);
      }
    }
    this.wander(animals, i, speed);
  }

  isBirth(animals, i) {
    if (animals.pregnant[i] <= 0) {
      return false;
    }
    animals.pregnant[i] -= STEP_TIME;
    return animals.pregnant[i] <= 0;
  }

  /** litter: young on average. With 2.5 there are 2 or 3 of them. */
  giveBirth(animals, mother, litter, pause) {
    const number = Math.floor(litter + this.random());
    for (let young = 0; young < number; young += 1) {
      this.addAnimal(animals, animals.x[mother], animals.y[mother], 0);
    }
    animals.pause[mother] = pause;
  }

  /** cause: 'starved', 'old', 'struck' by lightning or 'eaten', which leaves only the bones. */
  die(animals, i, cause) {
    const isHare = animals === this.hares;
    const adultAge = isHare ? this.settings.hareAdultAge : this.settings.lynxAdultAge;
    animals.isDead[i] = 1;
    this.carcasses.push({
      species: isHare ? 'hare' : 'lynx',
      cause,
      isYoung: animals.age[i] < adultAge,
      id: animals.id[i],
      x: animals.x[i],
      y: animals.y[i],
      directionX: animals.directionX[i],
      directionY: animals.directionY[i],
      time: this.time,
    });
  }

  /** Looks in the direction x, y, which can have any length. */
  look(animals, i, x, y) {
    const length = Math.sqrt(x * x + y * y);
    if (length > 1e-9) {
      animals.directionX[i] = x / length;
      animals.directionY[i] = y / length;
    } else if (animals.directionX[i] === 0 && animals.directionY[i] === 0) {
      animals.directionX[i] = 1;
    }
  }

  /** One step in the direction x, y. At the edge of the meadow it turns around. */
  run(animals, i, x, y, speed) {
    this.look(animals, i, x, y);
    const last = this.settings.size - 0.01;
    animals.x[i] += animals.directionX[i] * speed * STEP_TIME;
    animals.y[i] += animals.directionY[i] * speed * STEP_TIME;
    if (animals.x[i] < 0 || animals.x[i] > last) {
      animals.x[i] = Math.max(0, Math.min(last, animals.x[i]));
      animals.directionX[i] *= -1;
    }
    if (animals.y[i] < 0 || animals.y[i] > last) {
      animals.y[i] = Math.max(0, Math.min(last, animals.y[i]));
      animals.directionY[i] *= -1;
    }
    if (animals === this.lynxes) {
      this.goAroundBush(i);
    }
  }

  /** Bushes are too dense for a lynx. Instead of running into one, it runs along the edge. */
  goAroundBush(i) {
    const { lynxes } = this;
    const bush = this.bushAt(lynxes.x[i], lynxes.y[i]);
    if (bush === NOBODY) {
      return;
    }
    const stepX = lynxes.x[i] - lynxes.lastX[i];
    const stepY = lynxes.y[i] - lynxes.lastY[i];
    const step = Math.sqrt(stepX * stepX + stepY * stepY);

    // Along the edge means: across the way from the middle of the bush. There are two sides.
    let alongX = this.bushY[bush] - lynxes.lastY[i];
    let alongY = lynxes.lastX[i] - this.bushX[bush];
    if (alongX * stepX + alongY * stepY < 0) {
      alongX = -alongX;
      alongY = -alongY;
    }
    this.look(lynxes, i, alongX, alongY);
    const awayX = lynxes.lastX[i] + lynxes.directionX[i] * step - this.bushX[bush];
    const awayY = lynxes.lastY[i] + lynxes.directionY[i] * step - this.bushY[bush];
    const distance = Math.sqrt(awayX * awayX + awayY * awayY) || 1;
    const stretch = Math.max(1, (BUSH_RADIUS + 0.01) / distance);           // not inside
    const last = this.settings.size - 0.01;
    lynxes.x[i] = Math.max(0, Math.min(last, this.bushX[bush] + awayX * stretch));
    lynxes.y[i] = Math.max(0, Math.min(last, this.bushY[bush] + awayY * stretch));
  }

  /** One step towards a place, but not beyond it. */
  runTo(animals, i, goalX, goalY, speed) {
    const x = goalX - animals.x[i];
    const y = goalY - animals.y[i];
    const distance = Math.sqrt(x * x + y * y);
    this.run(animals, i, x, y, Math.min(speed, distance / STEP_TIME));
  }

  /** One step towards another animal. Returns true when they have met. */
  runToAnimal(animals, i, others, other, speed) {
    const x = others.x[other] - animals.x[i];
    const y = others.y[other] - animals.y[i];
    if (x * x + y * y < MEETING_DISTANCE * MEETING_DISTANCE) {
      this.look(animals, i, x, y);
      return true;
    }
    this.run(animals, i, x, y, speed);
    return false;
  }

  /** Walks on and changes the direction a little by chance. */
  wander(animals, i, speed) {
    const turn = (this.random() - 0.5) * 0.5;
    const x = animals.directionX[i] - turn * animals.directionY[i];
    const y = animals.directionY[i] + turn * animals.directionX[i];
    this.run(animals, i, x, y, speed);
  }


  // ----- Intervention: a thunderstorm -----

  /** Lightning kills exactly half of all hares and half of all lynxes, chosen by chance. Nothing
      happens if there is already a thunderstorm. Returns true if it has begun. */
  startStorm() {
    if (this.time < this.stormEnd) {
      return false;
    }
    this.stormEnd = this.time + STORM_DELAY + STORM_TIME;
    for (const animals of [this.hares, this.lynxes]) {
      let missing = Math.round(animals.count / 2);          // so many still have to be chosen
      for (let i = 0; i < animals.count; i += 1) {
        animals.lightning[i] = 0;
        if (this.random() * (animals.count - i) < missing) {
          animals.lightning[i] = STORM_DELAY + this.random() * STORM_TIME;
          missing -= 1;
        }
      }
    }
    return true;
  }

  isStruck(animals, i) {
    if (animals.lightning[i] === 0) {
      return false;
    }
    animals.lightning[i] -= STEP_TIME;
    if (animals.lightning[i] > 0) {
      return false;
    }
    this.deaths.struck += 1;
    return true;
  }


  // ----- Places on the meadow -----

  /** The plot of the bush at this place, or NOBODY. Every bush lies completely in its plot. */
  bushAt(x, y) {
    const { bushesPerSide, hasBush, bushX, bushY } = this;
    const column = Math.min(bushesPerSide - 1, Math.floor(x / BUSH_PLOT));
    const row = Math.min(bushesPerSide - 1, Math.floor(y / BUSH_PLOT));
    const plot = row * bushesPerSide + column;
    if (!hasBush[plot]) {
      return NOBODY;
    }
    const distanceX = bushX[plot] - x;
    const distanceY = bushY[plot] - y;
    const distance = distanceX * distanceX + distanceY * distanceY;
    return distance < BUSH_RADIUS * BUSH_RADIUS ? plot : NOBODY;
  }

  /** The plot with the nearest bush that is not farther away than this, or NOBODY. */
  nearestBush(x, y, maxDistance) {
    const { bushesPerSide, hasBush, bushX, bushY } = this;
    const reach = Math.ceil(maxDistance / BUSH_PLOT);
    const column = Math.floor(x / BUSH_PLOT);
    const row = Math.floor(y / BUSH_PLOT);
    const lastRow = Math.min(bushesPerSide - 1, row + reach);
    const lastColumn = Math.min(bushesPerSide - 1, column + reach);
    let nearest = NOBODY;
    let smallest = maxDistance * maxDistance;
    for (let r = Math.max(0, row - reach); r <= lastRow; r += 1) {
      for (let c = Math.max(0, column - reach); c <= lastColumn; c += 1) {
        const plot = r * bushesPerSide + c;
        if (!hasBush[plot]) {
          continue;
        }
        const distanceX = bushX[plot] - x;
        const distanceY = bushY[plot] - y;
        const distance = distanceX * distanceX + distanceY * distanceY;
        if (distance < smallest) {
          smallest = distance;
          nearest = plot;
        }
      }
    }
    return nearest;
  }

  /** The number of the plot of grass at this place. */
  plotAt(x, y) {
    const { grassPerSide } = this;
    const column = Math.min(grassPerSide - 1, Math.floor(x / GRASS_PLOT));
    const row = Math.min(grassPerSide - 1, Math.floor(y / GRASS_PLOT));
    return row * grassPerSide + column;
  }

  distanceToPlot(i, plot) {
    const { hares, grassPerSide } = this;
    const x = ((plot % grassPerSide) + 0.5) * GRASS_PLOT - hares.x[i];
    const y = (Math.floor(plot / grassPerSide) + 0.5) * GRASS_PLOT - hares.y[i];
    return Math.sqrt(x * x + y * y);
  }

  /** Is the grass grown, and is no nearer hare on its way to it? */
  isFreeFor(i, plot) {
    if (this.grass[plot] < 1) {
      return false;
    }
    return this.steps - this.takenAt[plot] > 1 || this.takenBy[plot] === this.hares.id[i]
      || this.distanceToPlot(i, plot) < this.takenFrom[plot];
  }

  /** The nearest free plot of grass that the hare sees, or NOBODY. It looks in rings around it. */
  nearestGrass(i) {
    const { hares, grass, grassPerSide } = this;
    const plot = this.plotAt(hares.x[i], hares.y[i]);
    const column = plot % grassPerSide;
    const row = Math.floor(plot / grassPerSide);
    let nearest = NOBODY;
    let smallest = Infinity;
    for (let ring = 1; ring <= GRASS_SIGHT / GRASS_PLOT && nearest === NOBODY; ring += 1) {
      const firstRow = Math.max(0, row - ring);
      const lastRow = Math.min(grassPerSide - 1, row + ring);
      for (let r = firstRow; r <= lastRow; r += 1) {
        const isFullRow = r === row - ring || r === row + ring;
        const step = isFullRow ? 1 : 2 * ring;                    // otherwise only both ends
        for (let c = column - ring; c <= column + ring; c += step) {
          const candidate = r * grassPerSide + c;
          if (c < 0 || c >= grassPerSide || grass[candidate] < 1 || !this.isFreeFor(i, candidate)) {
            continue;
          }
          const distance = this.distanceToPlot(i, candidate);
          if (distance < smallest) {
            smallest = distance;
            nearest = candidate;
          }
        }
      }
    }
    return nearest;
  }
}


// For the tools, which run with Node.js and not in a browser
if (typeof module !== 'undefined') {
  module.exports = { Model, DEFAULTS, STEP_TIME };
}
