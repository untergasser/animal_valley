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
  haresAtStart: 320,
  lynxesAtStart: 40,
  bushShare: 0.065,           // share of the plots of 5 x 5 with a bush, where hares can hide
  haresPerBush: 5,            // at most so many hares hide in one bush at the same time
  grassTime: 60,              // grass needs this time to grow again completely
  leafTime: 15,               // the leaves of a bush, which hidden hares eat

  // Hare
  hareSpeed: 2,               // lengths per second
  hareStrollSpeed: 1,         // without a goal it hops along slowly
  hareMateSight: 20,          // it sees mates as far as it runs in this time
  harePregnancy: 8,
  hareLitter: 8,              // at most. The more she has eaten, the more young she has
  harePause: 7,               // after a birth, before it looks for a male again
  hareAdultAge: 14,
  hareSpacing: 8,             // it wants to be so far away from other hares
  hareMealEvery: 3,           // after this time it wants to eat grass again
  hareEatTime: 0.8,
  hareDigestTime: 8,          // in this time, its satiation sinks to about one third
  hareHungry: 0.15,           // with less satiation it eats any grass, otherwise it is choosy
  hareEnough: 0.5,            // only with more satiation it looks for a mate
  hareStarveTime: 30,         // it dies after this time without grass
  hareBraveAfter: 15,         // after this time without grass, hunger is stronger than fear

  // Lynx
  lynxSpeed: 6,               // three times as fast as a hare
  lynxTrotSpeed: 3,           // if it is hungry and sees no prey
  lynxStrollSpeed: 2,
  lynxSight: 30,              // it sees hares and mates as far as it runs in this time
  lynxNotice: 2,              // a hare notices a lynx that needs less than this time to it
  lynxFullTime: 3,            // after a meal it does not care about hares for this time
  lynxMealEvery: 5,           // it would like to eat a hare so often
  lynxDigestTime: 12,
  lynxEnough: 0.5,            // only after several hares in a row it looks for a mate
  lynxStarveTime: 80,         // it survives for a long time, but hungry lynxes have no young
  lynxPregnancy: 6,
  lynxLitter: 2,              // at most. The more she has eaten, the more young she has
  lynxPause: 4,
  lynxAdultAge: 14,           // they have to multiply as fast as the hares to limit them
  lynxMaxAge: 180,            // it dies of old age. Otherwise there would soon be far too many
  lynxSpacing: 40,            // it wants to be so far away from other lynxes

  trapping: 0,                // chance per second to get into a trap, for both species
  hareHunting: 0,             // hunters shoot so many hares per minute
  lynxHunting: 0,
  immigrants: 1,              // animals per minute and species that come over the pass. Without
                              // them the last lynxes are sometimes all males or all females
  carcassTime: 15,            // starved animals and skeletons stay for this time
};

const STEP_TIME = 0.1;        // the model calculates ten steps per second
const GRASS_PLOT = 6;         // the grass grows in plots of 6 x 6
const BITE = 0.2;             // a hare can eat five times from a plot, then it is bare
const GOOD_GRASS = 3;         // bites. If a hare is not hungry, it only eats where it is so green
const BARE_SLOWNESS = 1.5;    // bare ground needs so many times longer to get green again
const BUSH_PLOT = 5;
const BUSH_RADIUS = 2;        // in a bush, so close to its middle, no lynx finds a hare
const BUSH_REACH = 10;        // young and pregnant hares flee to a bush that is not farther away,
const BUSH_REACH_ADULT = 4;   // all others only if it is right beside them
const MEETING_DISTANCE = 0.9; // so close, two animals have reached each other
const BOX_SIZE = 10;          // the animals are sorted into boxes to find neighbors quickly
const GRASS_SIGHT = 40;       // so far away, a hare sees grass
const PASSED_ON = 0.98;       // so much of its attraction a plot passes on, see InnerMap
const MAP_PULL = 0.5;         // so strongly the inner map pulls, compared to walking straight on
const SIDE_EFFORT = 1.5;      // so much farther away a goal feels that is not ahead
const LOOK_EVERY = 5;         // animals look around for grass and neighbors every 5 steps
const EDGE = 12;              // so close to the edge of the meadow, animals turn back

// Animals run in curves: in one step they turn by this angle at most, written as cosine and sine
const SHARP_TURN = { cos: 0.766, sin: 0.643 };        // 40 degrees, to a goal or away from a lynx
const SLIGHT_TURN = { cos: 0.9848, sin: 0.1736 };     // 10 degrees, when they stroll
const STORM_DELAY = 1;        // a thunderstorm begins with darkness, then lightning strikes
const STORM_TIME = 4;
const STRIKE_TIME = 2;        // in the god mode, lightning strikes within this time
const RISE_TIME = 1.5;        // in the god mode, a new animal comes out of the ground in this time
const NOBODY = -1;            // no animal and no plot. -1, because the numbers begin with 0

// What an animal is doing, for the drawing
const WALKS = 0;
const EATS = 1;
const FLEES = 2;
const HIDES = 3;
const HUNTS = 4;


/** How far away a goal feels: ahead as far as it is, beside the animal 2.5 times and behind it 4
    times as far. So its field of view is an ellipse, and the animal stands in one of its focal
    points. The goal to which it runs lies ahead and remains the best one, so it does not change
    its mind all the time. */
function feltDistance(animals, i, x, y) {
  const wayX = x - animals.x[i];
  const wayY = y - animals.y[i];
  const distance = Math.sqrt(wayX * wayX + wayY * wayY);
  const ahead = wayX * animals.directionX[i] + wayY * animals.directionY[i];
  return distance + SIDE_EFFORT * (distance - ahead);
}


/** All animals of one species. Every property is a list with one entry per animal. */
class Population {
  constructor(limit) {
    this.limit = limit;       // there is room for so many animals
    this.count = 0;           // so many are alive
    this.lists = [];          // all lists below, so that they can be copied together
    this.x = this.addList();          // place on the meadow
    this.y = this.addList();
    this.lastX = this.addList();      // place one step before, only for the drawing
    this.lastY = this.addList();
    this.directionX = this.addList();      // where it looks, together always 1 long
    this.directionY = this.addList();
    this.courseX = this.addList();    // where it wants to go when it strolls
    this.courseY = this.addList();
    this.age = this.addList();
    this.sinceMeal = this.addList();  // time since the last meal
    this.satiation = this.addList();  // 1 if it eats as often as it likes, less if it finds less
    this.nextMeal = this.addList();   // hare: time until it wants to eat again
    this.busy = this.addList();       // it stands still for this time, because it eats
    this.pregnant = this.addList();   // time until the birth, 0 = not pregnant
    this.pause = this.addList();      // time until it can become pregnant again
    this.leaving = this.addList();    // a newborn hops away for this time
    this.rising = this.addList();     // time until it is out of the ground, see raiseAnimals()
    this.enemy = this.addList(Int32Array);        // hare: the nearest lynx it notices, or NOBODY
    this.enemyDistance = this.addList();
    this.grassGoal = this.addList(Int32Array);    // hare: runs to this plot of grass, or NOBODY
    this.prey = this.addList(Int32Array);         // lynx: hunts this hare, or NOBODY
    this.hunter = this.addList(Int32Array);       // hare: the lynx that hunts it (its id),
    this.huntedAt = this.addList(Int32Array);     // in which step that was,
    this.hunterDistance = this.addList();         // and how far away the lynx was, as a square
    this.lightning = this.addList();  // time until lightning strikes it, 0 = never
    this.isFemale = this.addList(Uint8Array);
    this.isHidden = this.addList(Uint8Array);
    this.action = this.addList(Uint8Array);
    this.id = this.addList(Int32Array);
    this.isDead = new Uint8Array(limit);
    this.movedTo = new Int32Array(limit);         // see removeDead()
  }

  /** One more number for every animal. The drawing uses this to remember things of its own. */
  addList(Type = Float64Array) {
    const list = new Type(this.limit);
    this.lists.push(list);
    return list;
  }

  /** Removes the dead animals. The others move up and keep their order. movedTo[i] is the new
      number of animal i, or NOBODY if it is dead. */
  removeDead() {
    let kept = 0;
    for (let i = 0; i < this.count; i += 1) {
      this.movedTo[i] = this.isDead[i] ? NOBODY : kept;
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

  /** Puts every animal into the box where it stands. The animals of a box form a chain: first[box]
      is one of them, next[i] the one after animal i, and NOBODY ends the chain. */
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

  /** Calls visit(i, distance) for every animal within the radius. The distance is given as its
      square, distance * distance: that saves a square root, and the order stays the same. */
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

  /** The nearest animal to this place, or NOBODY if none is within the radius. It looks into the
      box of the place first, then into the ring of boxes around it, and so on. */
  findNearest(x, y, radius) {
    const { animals, perSide, first, next } = this;
    const column = Math.floor(x / BOX_SIZE);
    const row = Math.floor(y / BOX_SIZE);
    const lastRing = Math.min(perSide, Math.ceil(radius / BOX_SIZE));
    let nearest = NOBODY;
    let smallest = radius * radius;               // distances are compared as squares
    for (let ring = 0; ring <= lastRing; ring += 1) {
      const gap = (ring - 1) * BOX_SIZE;          // everything in this ring is farther away
      if (ring > 0 && smallest <= gap * gap) {
        break;
      }
      const firstRow = Math.max(0, row - ring);
      const lastRow = Math.min(perSide - 1, row + ring);
      for (let r = firstRow; r <= lastRow; r += 1) {
        const isFullRow = r === row - ring || r === row + ring;
        const step = isFullRow || ring === 0 ? 1 : 2 * ring;      // otherwise only both ends
        for (let c = column - ring; c <= column + ring; c += step) {
          let i = c < 0 || c >= perSide ? NOBODY : first[r * perSide + c];
          while (i !== NOBODY) {
            const distanceX = animals.x[i] - x;
            const distanceY = animals.y[i] - y;
            const distance = distanceX * distanceX + distanceY * distanceY;
            if (distance < smallest) {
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

  /** The best goal for animal i of the population seekers: the living animal for which isWanted()
      is true and that feels nearest. sight: farther away, nothing is seen. Returns NOBODY if there
      is none. It searches in rings as well. */
  findBest(seekers, i, sight, isWanted) {
    const { animals, perSide, first, next } = this;
    const column = Math.floor(seekers.x[i] / BOX_SIZE);
    const row = Math.floor(seekers.y[i] / BOX_SIZE);
    const lastRing = Math.min(perSide, Math.ceil(sight / BOX_SIZE));
    let best = NOBODY;
    let smallest = sight;
    for (let ring = 0; ring <= lastRing; ring += 1) {
      if (smallest <= (ring - 1) * BOX_SIZE) {    // everything in this ring is farther away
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
          let other = first[r * perSide + c];
          while (other !== NOBODY) {
            const distance = feltDistance(seekers, i, animals.x[other], animals.y[other]);
            if (distance < smallest && !animals.isDead[other] && isWanted(other)) {
              smallest = distance;
              best = other;
            }
            other = next[other];
          }
        }
      }
    }
    return best;
  }
}


/** What all animals of one species know about the whole meadow, even where they see nothing: how
    much every plot of grass attracts them. Every plot passes most of this on to its neighbors. So
    a good place is felt from far away as well, but the farther away, the more weakly. */
class InnerMap {
  constructor(perSide) {
    this.perSide = perSide;
    this.attraction = new Float64Array(perSide * perSide);    // of the plot alone, < 0: it repels
    this.felt = new Float64Array(perSide * perSide);          // together with all other plots
    this.lastFelt = new Float64Array(perSide * perSide);
    this.pullX = 0;
    this.pullY = 0;
  }

  /** Every plot gets a part of what its four neighbors had in the last step. */
  spread() {
    const { perSide, attraction } = this;
    const last = this.felt;
    const felt = this.lastFelt;
    for (let row = 0; row < perSide; row += 1) {
      for (let column = 0; column < perSide; column += 1) {
        const plot = row * perSide + column;
        const left = last[column > 0 ? plot - 1 : plot];      // at the edge, the plot itself
        const right = last[column < perSide - 1 ? plot + 1 : plot];
        const above = last[row > 0 ? plot - perSide : plot];
        const below = last[row < perSide - 1 ? plot + perSide : plot];
        felt[plot] = attraction[plot] + PASSED_ON * 0.25 * (left + right + above + below);
      }
    }
    this.felt = felt;
    this.lastFelt = last;
  }

  /** In which direction it gets better. The result is in pullX and pullY, together about 1 long,
      or shorter if everything is the same around the plot. */
  findPull(plot) {
    const { perSide, felt } = this;
    const column = plot % perSide;
    const row = Math.floor(plot / perSide);
    const left = felt[column > 0 ? plot - 1 : plot];
    const right = felt[column < perSide - 1 ? plot + 1 : plot];
    const above = felt[row > 0 ? plot - perSide : plot];
    const below = felt[row < perSide - 1 ? plot + perSide : plot];
    const x = right - left;
    const y = below - above;
    const length = Math.sqrt(x * x + y * y) + 0.001;
    this.pullX = x / length;
    this.pullY = y / length;
  }
}


/** How much grass attracts a hare that is not hungry. Plots with 4 or 5 bites attract it, with 2
    or 3 bites it does not care, and bare ground repels it. */
function attractionOfGrass(grass) {
  const bites = grass / BITE;
  if (bites > 3) {
    return (bites - 3) / 2;
  }
  if (bites < 2) {
    return (bites - 2) / 2;
  }
  return 0;
}


/** Finds pairs among the animals of one species. Every female wants the male that feels nearest.
    If two want the same one, the nearer one gets him, and the other one has to look for the next
    best. So they do not all run to the same place. */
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
      const male = boxes.findBest(animals, female, sight, (other) => {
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

  /** Is animal i nearer to the goal than its rival? Both distances are compared as squares. */
  isNearer(i, rival, goal) {
    const { x, y } = this.animals;
    const ownSquare = (x[i] - x[goal]) * (x[i] - x[goal]) + (y[i] - y[goal]) * (y[i] - y[goal]);
    const rivalSquare = (x[rival] - x[goal]) * (x[rival] - x[goal])
      + (y[rival] - y[goal]) * (y[rival] - y[goal]);
    return ownSquare < rivalSquare;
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

  /** Everything as at the beginning: random numbers, meadow and animals. */
  start(seed) {
    const { size, haresAtStart, lynxesAtStart } = this.settings;
    this.startRandom(seed);
    this.steps = 0;
    this.time = 0;            // seconds since the start
    this.nextId = 1;
    this.carcasses = [];      // dead animals and skeletons that still lie there
    this.deaths = {
      eaten: 0, haresStarved: 0, lynxesStarved: 0, lynxesOld: 0, struck: 0, haresShot: 0,
      lynxesShot: 0,
    };
    this.stormEnd = 0;        // until then lightning strikes, see startStorm()
    this.hareBoxes = new Boxes(this.hares, size);
    this.lynxBoxes = new Boxes(this.lynxes, size);
    this.harePairs = new Pairs(this.hares, this.hareBoxes);
    this.lynxPairs = new Pairs(this.lynxes, this.lynxBoxes);
    this.growMeadow();
    this.grassMap = new InnerMap(this.grassPerSide);      // for the hares: where the grass is green
    this.hareMap = new InnerMap(this.grassPerSide);       // for the lynxes: where the hares are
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
    this.bareSpeed = new Float64Array(this.grass.length);         // see growGrass()
    // Which hare runs to a plot (its id), in which step, and how far away it was then
    this.takenBy = new Int32Array(this.grass.length);
    this.takenAt = new Int32Array(this.grass.length);
    this.takenFrom = new Float64Array(this.grass.length);
    for (let plot = 0; plot < this.grass.length; plot += 1) {
      this.grass[plot] = 0.6 + 0.4 * this.random();
      this.bareSpeed[plot] = 1 / BARE_SLOWNESS;
    }

    this.bushesPerSide = Math.floor(size / BUSH_PLOT);
    const plots = this.bushesPerSide * this.bushesPerSide;
    this.hasBush = new Uint8Array(plots);
    this.leaves = new Float64Array(plots).fill(1);  // of each bush, like the grass from 0 to 1
    this.hiddenHares = new Int32Array(plots);       // so many hares hide in each bush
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

  /** A new animal at this place, female or male by chance. A newborn (age 0) first hops away from
      its mother. If there is no room left, nothing happens. */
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
    animals.prey[i] = NOBODY;
    animals.huntedAt[i] = -2;               // long ago, so nobody hunts it, see isFreePrey()
    animals.satiation[i] = age === 0 ? 0.5 : 0.8;
    animals.id[i] = this.nextId;
    this.nextId += 1;
    this.look(animals, i, this.random() - 0.5, this.random() - 0.5);
    this.keepCourse(animals, i);
  }


  // ----- One step -----

  /** Lets STEP_TIME pass, a tenth of a second: the grass grows, every animal decides and moves,
      immigrants and hunters come, and at the end the dead are removed. */
  step() {
    this.steps += 1;
    this.time = this.steps * STEP_TIME;
    this.removeOldCarcasses();
    this.growGrass();
    this.hareBoxes.fill();
    this.lynxBoxes.fill();
    this.drawInnerMaps();
    this.moveHares();
    this.moveLynxes();
    this.letImmigrantsIn();
    this.letHuntersShoot(this.hares, this.settings.hareHunting);
    this.letHuntersShoot(this.lynxes, this.settings.lynxHunting);
    this.removeDead();
  }

  /** Removes the dead animals of both species from their lists. */
  removeDead() {
    this.hares.removeDead();
    this.keepPrey();
    this.lynxes.removeDead();
  }

  /** The hares have got new numbers, but every lynx still hunts the same one. */
  keepPrey() {
    const { prey } = this.lynxes;
    for (let i = 0; i < this.lynxes.count; i += 1) {
      if (prey[i] !== NOBODY) {
        prey[i] = this.hares.movedTo[prey[i]];
      }
    }
  }

  /** The oldest carcasses are at the beginning of the list, so it is enough to look there. */
  removeOldCarcasses() {
    const { carcasses, time } = this;
    const { carcassTime } = this.settings;
    let tooOld = 0;           // so many at the beginning of the list
    while (tooOld < carcasses.length && time - carcasses[tooOld].time > carcassTime) {
      tooOld += 1;
    }
    carcasses.splice(0, tooOld);
  }

  /** Grass always grows again as long as something is left. Where hares eat too often, it dies
      off, and bare ground recovers much more slowly. */
  growGrass() {
    const { grass, bareSpeed, leaves, settings } = this;
    const growth = STEP_TIME / settings.grassTime;
    for (let plot = 0; plot < grass.length; plot += 1) {
      const speed = grass[plot] < BITE ? bareSpeed[plot] : 1;
      grass[plot] = Math.min(1, grass[plot] + growth * speed);
    }
    for (let bush = 0; bush < leaves.length; bush += 1) {
      leaves[bush] = Math.min(1, leaves[bush] + STEP_TIME / settings.leafTime);
    }
  }

  /** Green grass attracts hares, and hares attract lynxes. But lynxes are loners: the more of them
      are already there, the less they are attracted. */
  drawInnerMaps() {
    const { grass, grassMap, hares, hareMap, lynxes } = this;
    for (let plot = 0; plot < grass.length; plot += 1) {
      grassMap.attraction[plot] = attractionOfGrass(grass[plot]);
    }
    hareMap.attraction.fill(0);
    for (let i = 0; i < hares.count; i += 1) {
      hareMap.attraction[this.plotAt(hares.x[i], hares.y[i])] += 1;
    }
    const haresPerLynx = hares.count / Math.max(1, lynxes.count);
    for (let i = 0; i < lynxes.count; i += 1) {
      hareMap.attraction[this.plotAt(lynxes.x[i], lynxes.y[i])] -= haresPerLynx;
    }
    grassMap.spread();
    hareMap.spread();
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

  /** Every hare grows older and hungrier, perhaps gives birth or dies, and then decides what to
      do. */
  moveHares() {
    const { hares, settings } = this;
    const count = hares.count;              // without the young that are born in this step
    const sight = settings.hareMateSight * settings.hareSpeed;
    this.findPairs(this.harePairs, settings.hareAdultAge, sight,          // not if it is hungry
      (i) => hares.nextMeal[i] > 0 && hares.satiation[i] >= settings.hareEnough);
    this.noticeLynxes();
    this.countHiddenHares();
    for (let i = 0; i < count; i += 1) {
      this.passTime(hares, i, settings.hareDigestTime);
      hares.nextMeal[i] -= STEP_TIME;
      if (this.isBirth(hares, i)) {
        const litter = this.litterOf(hares, i, settings.hareLitter, settings.hareEnough);
        this.giveBirth(hares, i, litter, settings.harePause);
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
    this.takeCover(i);
    if (this.isRising(hares, i)) {
      return;
    }

    const isStarving = hares.sinceMeal[i] > settings.hareBraveAfter;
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
      this.stroll(hares, i, this.hareBoxes, settings.hareSpacing, settings.hareStrollSpeed,
        this.grassMap);
    }
  }

  /** Counts for every bush the hares that hide in it. If the bush has become too full, because
      haresPerBush was made smaller, the last ones lose their cover. */
  countHiddenHares() {
    const { hares, hiddenHares, settings } = this;
    hiddenHares.fill(0);
    for (let i = 0; i < hares.count; i += 1) {
      const bush = hares.isHidden[i] ? this.bushAt(hares.x[i], hares.y[i]) : NOBODY;
      if (bush !== NOBODY && hiddenHares[bush] < settings.haresPerBush) {
        hiddenHares[bush] += 1;
      } else if (bush !== NOBODY) {
        hares.isHidden[i] = 0;
      }
    }
  }

  /** A hare in a bush is hidden. A hare that comes into a bush is hidden if there is room left
      for it, see haresPerBush. */
  takeCover(i) {
    const { hares, hiddenHares, settings } = this;
    const bush = this.bushAt(hares.x[i], hares.y[i]);
    if (bush === NOBODY) {
      hares.isHidden[i] = 0;
    } else if (!hares.isHidden[i] && hiddenHares[bush] < settings.haresPerBush) {
      hares.isHidden[i] = 1;
      hiddenHares[bush] += 1;
    }
  }

  /** Can hare i hide in this bush? Yes if it hides there already, or if there is room left. */
  hasRoomFor(i, bush) {
    const { hares, hiddenHares, settings } = this;
    if (hiddenHares[bush] < settings.haresPerBush) {
      return true;
    }
    return hares.isHidden[i] === 1 && this.bushAt(hares.x[i], hares.y[i]) === bush;
  }

  /** Runs to the middle of the nearest bush and stays there. Mainly young and pregnant hares do
      that. Returns false if no bush with room is close enough, or if the lynx would be there
      first. */
  hideInBush(i, enemy) {
    const { hares, lynxes, settings } = this;
    const isWeak = hares.age[i] < settings.hareAdultAge || hares.pregnant[i] > 0;
    const reach = isWeak ? BUSH_REACH : BUSH_REACH_ADULT;
    const bush = this.nearestBush(i, reach);
    if (bush === NOBODY) {
      return false;
    }
    const wayX = this.bushX[bush] - hares.x[i];
    const wayY = this.bushY[bush] - hares.y[i];
    const distance = Math.sqrt(wayX * wayX + wayY * wayY);
    const lynxWayX = this.bushX[bush] - lynxes.x[enemy];
    const lynxWayY = this.bushY[bush] - lynxes.y[enemy];
    const lynxDistance = Math.sqrt(lynxWayX * lynxWayX + lynxWayY * lynxWayY);
    const isFirst = distance / settings.hareSpeed < lynxDistance / settings.lynxSpeed;
    if (!hares.isHidden[i] && !isFirst) {
      return false;
    }
    if (distance > 1) {                     // there is room for several hares around the middle
      this.run(hares, i, wayX, wayY, settings.hareSpeed);
    }
    return true;
  }

  /** Into a bush or simply away. In the bush it waits until the lynx has gone and eats its leaves.
      If there are none left, hunger drives it out after a while. */
  flee(i, enemy) {
    const { hares, lynxes } = this;
    hares.busy[i] = 0;
    if (this.hideInBush(i, enemy)) {
      hares.action[i] = hares.isHidden[i] ? HIDES : FLEES;
      const bush = this.bushAt(hares.x[i], hares.y[i]);
      if (bush !== NOBODY && hares.nextMeal[i] <= 0 && this.leaves[bush] >= BITE) {
        this.leaves[bush] -= BITE;
        this.eat(i);
      }
    } else {
      hares.action[i] = FLEES;
      this.run(hares, i, hares.x[i] - lynxes.x[enemy], hares.y[i] - lynxes.y[enemy],
        this.settings.hareSpeed);
    }
  }

  /** Eats the grass where it stands, or runs to the best free plot of grass. A hungry hare takes
      any grass. The others are choosy, so they leave a place before it is bare. */
  lookForGrass(i) {
    const { hares, grass, grassPerSide, settings } = this;
    const isHungry = hares.satiation[i] < settings.hareHungry;
    const leastGrass = isHungry ? BITE : GOOD_GRASS * BITE;
    const plot = this.plotAt(hares.x[i], hares.y[i]);
    if (grass[plot] >= leastGrass) {
      grass[plot] -= BITE;
      if (grass[plot] < BITE) {             // too little is left, the grass dies off
        grass[plot] = 0;
        this.bareSpeed[plot] = 1 / (BARE_SLOWNESS * (0.3 + 1.4 * this.random()));
      }
      this.eat(i);
      return;
    }

    // It loses its goal if somebody has eaten the grass or if a nearer hare wants it
    let goal = hares.grassGoal[i];
    if (this.isLookingAround(hares, i)) {
      goal = this.findGrass(i, leastGrass);
    } else if (goal !== NOBODY && (grass[goal] < leastGrass || !this.isFreeFor(i, goal))) {
      goal = NOBODY;
    }
    hares.grassGoal[i] = goal;
    if (goal === NOBODY) {
      this.stroll(hares, i, this.hareBoxes, settings.hareSpacing, settings.hareSpeed,
        this.grassMap);
      return;
    }
    // The plot belongs to this hare, until a nearer one wants it, see isFreeFor()
    this.takenBy[goal] = hares.id[i];
    this.takenAt[goal] = this.steps;
    this.takenFrom[goal] = this.distanceToPlot(i, goal);
    this.runTo(hares, i, ((goal % grassPerSide) + 0.5) * GRASS_PLOT,
      (Math.floor(goal / grassPerSide) + 0.5) * GRASS_PLOT, settings.hareSpeed);
  }

  /** A meal: the hare stands still for a moment, its satiation rises, and it does not want to eat
      again for a while. */
  eat(i) {
    const { hares, settings } = this;
    hares.grassGoal[i] = NOBODY;
    hares.sinceMeal[i] = 0;
    hares.satiation[i] += settings.hareMealEvery / settings.hareDigestTime;
    hares.nextMeal[i] = settings.hareMealEvery;
    hares.busy[i] = settings.hareEatTime;
    hares.action[i] = EATS;
  }


  // ----- Lynxes -----

  /** Like moveHares(): every lynx grows older and hungrier, perhaps gives birth or dies, and then
      decides what to do. */
  moveLynxes() {
    const { lynxes, settings } = this;
    const count = lynxes.count;
    const sight = settings.lynxSight * settings.lynxSpeed;
    this.findPairs(this.lynxPairs, settings.lynxAdultAge, sight,
      (i) => lynxes.satiation[i] >= settings.lynxEnough);
    for (let i = 0; i < count; i += 1) {
      this.passTime(lynxes, i, settings.lynxDigestTime);
      if (this.isBirth(lynxes, i)) {
        const litter = this.litterOf(lynxes, i, settings.lynxLitter, settings.lynxEnough);
        this.giveBirth(lynxes, i, litter, settings.lynxPause);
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

  /** If it has eaten enough lately, it runs to a mate. Otherwise it hunts. If there is no hare for
      it, it trots to where many hares are. */
  decideLynx(i) {
    const { lynxes, settings } = this;
    const isFull = lynxes.sinceMeal[i] < settings.lynxFullTime;
    lynxes.action[i] = WALKS;
    if (this.isRising(lynxes, i)) {
      return;
    }
    if (lynxes.busy[i] > 0) {
      lynxes.busy[i] -= STEP_TIME;
      lynxes.action[i] = EATS;
    } else if (this.runToMate(this.lynxPairs, i, settings.lynxSpeed, settings.lynxPregnancy)) {
      // It is on its way to a mate
    } else if (isFull) {
      this.stroll(lynxes, i, this.lynxBoxes, settings.lynxSpacing, settings.lynxStrollSpeed, null);
    } else if (!this.hunt(i)) {
      this.stroll(lynxes, i, this.lynxBoxes, settings.lynxSpacing, settings.lynxTrotSpeed,
        this.hareMap);
    }
  }

  /** Runs to its prey. Returns false if there is none. Like the hares with the grass, it loses its
      prey if a nearer lynx wants it. */
  hunt(i) {
    const { hares, lynxes, settings } = this;
    let prey = lynxes.prey[i];
    if (this.isLookingAround(lynxes, i) || (prey !== NOBODY && !this.isFreePrey(i, prey))) {
      prey = this.hareBoxes.findBest(lynxes, i, settings.lynxSight * settings.lynxSpeed,
        (hare) => this.isFreePrey(i, hare));
      lynxes.prey[i] = prey;
    }
    if (prey === NOBODY) {
      return false;
    }
    hares.hunter[prey] = lynxes.id[i];
    hares.huntedAt[prey] = this.steps;
    hares.hunterDistance[prey] = this.squareToHare(i, prey);
    lynxes.action[i] = HUNTS;
    if (this.runToAnimal(lynxes, i, hares, prey, settings.lynxSpeed)) {
      this.deaths.eaten += 1;
      this.die(hares, prey, 'eaten');
      lynxes.prey[i] = NOBODY;
      lynxes.sinceMeal[i] = 0;
      lynxes.satiation[i] += settings.lynxMealEvery / settings.lynxDigestTime;
      lynxes.busy[i] = 0.5 * settings.lynxFullTime;
      lynxes.action[i] = EATS;
    }
    return true;
  }

  /** It does not see hares in bushes, and it leaves two kinds of hares to other lynxes: those that
      already flee from another one, and those that a nearer one hunts. So lynxes do not hunt
      together. */
  isFreePrey(i, hare) {
    const { hares, lynxes } = this;
    const enemy = hares.enemy[hare];
    if (hares.isDead[hare] || hares.isHidden[hare] || (enemy !== NOBODY && enemy !== i)) {
      return false;
    }
    return this.steps - hares.huntedAt[hare] > 1 || hares.hunter[hare] === lynxes.id[i]
      || this.squareToHare(i, hare) < hares.hunterDistance[hare];
  }

  /** The distance from lynx i to the hare, as a square. */
  squareToHare(i, hare) {
    const { hares, lynxes } = this;
    const wayX = hares.x[hare] - lynxes.x[i];
    const wayY = hares.y[hare] - lynxes.y[i];
    return wayX * wayX + wayY * wayY;
  }


  // ----- What both species do -----

  /** digestTime: the longer, the more slowly its satiation sinks. */
  passTime(animals, i, digestTime) {
    animals.lastX[i] = animals.x[i];
    animals.lastY[i] = animals.y[i];
    animals.age[i] += STEP_TIME;
    animals.sinceMeal[i] += STEP_TIME;
    animals.satiation[i] -= (animals.satiation[i] * STEP_TIME) / digestTime;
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

  /** Without a goal, an animal follows its course in wide curves. map: the InnerMap that pulls it
      to better places, or null. */
  stroll(animals, i, boxes, spacing, speed, map) {
    if (this.isLookingAround(animals, i)) {
      this.chooseCourse(animals, i, boxes, spacing, map);
    }
    this.run(animals, i, animals.courseX[i], animals.courseY[i], speed, SLIGHT_TURN);
  }

  /** Straight on with a small change by chance, but away from others of its species that are too
      close, because both species are loners, and away from the edge of the meadow. */
  chooseCourse(animals, i, boxes, spacing, map) {
    const { size } = this.settings;
    const x = animals.x[i];
    const y = animals.y[i];
    const change = 0.6 * (this.random() - 0.5);
    let courseX = animals.directionX[i] - change * animals.directionY[i];
    let courseY = animals.directionY[i] + change * animals.directionX[i];
    boxes.visitAll(x, y, spacing, (other, squaredDistance) => {
      if (other !== i) {
        const distance = Math.sqrt(squaredDistance) || 1;
        const push = 1.5 * (1 - distance / spacing);        // the closer, the stronger
        courseX += (push * (x - animals.x[other])) / distance;
        courseY += (push * (y - animals.y[other])) / distance;
      }
    });
    // Near the edge a push inwards, which grows from 0 at the distance EDGE to 2 at the edge
    courseX += 2 * (Math.max(0, 1 - x / EDGE) - Math.max(0, 1 - (size - x) / EDGE));
    courseY += 2 * (Math.max(0, 1 - y / EDGE) - Math.max(0, 1 - (size - y) / EDGE));
    if (map !== null) {
      map.findPull(this.plotAt(x, y));
      courseX += MAP_PULL * map.pullX;
      courseY += MAP_PULL * map.pullY;
    }
    animals.courseX[i] = courseX;
    animals.courseY[i] = courseY;
  }

  /** When it strolls again, it goes on in the direction in which it looks now. */
  keepCourse(animals, i) {
    animals.courseX[i] = animals.directionX[i];
    animals.courseY[i] = animals.directionY[i];
  }

  /** Counts down the pregnancy. True in the step of the birth. */
  isBirth(animals, i) {
    if (animals.pregnant[i] <= 0) {
      return false;
    }
    animals.pregnant[i] -= STEP_TIME;
    return animals.pregnant[i] <= 0;
  }

  /** Food decides about the number of young: the largest litter if the mother has eaten as much as
      she likes, and no young if her satiation has sunk to enough. */
  litterOf(animals, mother, largest, enough) {
    const share = (animals.satiation[mother] - enough) / (1 - enough);
    return largest * Math.max(0, Math.min(1, share));
  }

  /** litter: young on average. With 2.5 there are 2 or 3 of them. */
  giveBirth(animals, mother, litter, pause) {
    const number = Math.floor(litter + this.random());
    for (let young = 0; young < number; young += 1) {
      this.addAnimal(animals, animals.x[mother], animals.y[mother], 0);
    }
    animals.pause[mother] = pause;
  }

  /** cause: 'starved', 'old', 'shot', 'struck' by lightning or 'eaten', which leaves only the
      bones. */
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

  /** Turns towards the direction x, y, which can have any length, but not farther than
      largestTurn in one step: SHARP_TURN or SLIGHT_TURN. */
  turn(animals, i, x, y, largestTurn) {
    const length = Math.sqrt(x * x + y * y);
    if (length < 1e-9) {
      return;
    }
    const oldX = animals.directionX[i];
    const oldY = animals.directionY[i];
    const cos = (oldX * x + oldY * y) / length;             // of the angle between both
    if (cos >= largestTurn.cos) {
      this.look(animals, i, x, y);
      return;
    }
    // Turned by the largest angle, to the left or to the right
    let sin = largestTurn.sin;
    if (oldX * y - oldY * x < 0) {
      sin = -largestTurn.sin;
    }
    this.look(animals, i, oldX * largestTurn.cos - oldY * sin, oldX * sin + oldY * largestTurn.cos);
  }

  /** One step in a curve towards the direction x, y. At the edge of the meadow it turns around. */
  run(animals, i, x, y, speed, largestTurn = SHARP_TURN) {
    this.turn(animals, i, x, y, largestTurn);
    if (largestTurn === SHARP_TURN) {
      this.keepCourse(animals, i);
    }
    const farthest = this.settings.size - 0.01;             // the largest place on the meadow
    animals.x[i] += animals.directionX[i] * speed * STEP_TIME;
    animals.y[i] += animals.directionY[i] * speed * STEP_TIME;
    if (animals.x[i] < 0 || animals.x[i] > farthest) {
      animals.x[i] = Math.max(0, Math.min(farthest, animals.x[i]));
      animals.directionX[i] *= -1;
    }
    if (animals.y[i] < 0 || animals.y[i] > farthest) {
      animals.y[i] = Math.max(0, Math.min(farthest, animals.y[i]));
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
    const farthest = this.settings.size - 0.01;
    lynxes.x[i] = Math.max(0, Math.min(farthest, this.bushX[bush] + awayX * stretch));
    lynxes.y[i] = Math.max(0, Math.min(farthest, this.bushY[bush] + awayY * stretch));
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

  /** Counts down the time until the lightning. True in the step in which it strikes. */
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


  // ----- Intervention: the god mode -----

  /** Lightning strikes so many animals of one species, chosen by chance, without a thunderstorm.
      Returns how many it strikes: there may be fewer animals left. */
  strikeAnimals(animals, number) {
    let free = 0;                           // so many animals wait for no lightning yet
    for (let i = 0; i < animals.count; i += 1) {
      if (animals.lightning[i] === 0) {
        free += 1;
      }
    }
    const struck = Math.min(number, free);
    let missing = struck;                   // so many still have to be chosen
    for (let i = 0; i < animals.count && missing > 0; i += 1) {
      if (animals.lightning[i] !== 0) {
        continue;
      }
      if (this.random() * free < missing) {
        animals.lightning[i] = STEP_TIME + this.random() * STRIKE_TIME;
        missing -= 1;
      }
      free -= 1;
    }
    return struck;
  }

  /** So many animals of one species come out of the ground anywhere on the meadow, of any age as
      at the start. Then they live like all others. Returns how many: there may be no room for
      more. */
  raiseAnimals(animals, number) {
    const first = animals.count;
    const risen = Math.min(number, animals.limit - first);
    this.addManyAnimals(animals, risen, 60);
    animals.rising.fill(RISE_TIME, first, animals.count);
    return risen;
  }

  /** Counts down the time that an animal needs to come out of the ground. Until then it does
      nothing. */
  isRising(animals, i) {
    if (animals.rising[i] <= 0) {
      return false;
    }
    animals.rising[i] -= STEP_TIME;
    return true;
  }


  // ----- Intervention: hunters -----

  /** Hunters shoot so many animals per minute on average, chosen by chance. Like the lynxes, they
      do not find hares in bushes. */
  letHuntersShoot(animals, perMinute) {
    if (perMinute === 0 || animals.count === 0) {
      return;                               // without a random number, so the run stays the same
    }
    if (this.random() >= (perMinute / 60) * STEP_TIME) {
      return;
    }
    // It begins with any animal and takes the first one that can be seen
    const first = Math.floor(this.random() * animals.count);
    for (let k = 0; k < animals.count; k += 1) {
      const i = (first + k) % animals.count;          // after the last one comes animal 0
      if (!animals.isDead[i] && !animals.isHidden[i]) {
        this.shoot(animals, i);
        return;
      }
    }
  }

  /** The animal lies there like a starved one. Between two steps, removeDead() has to follow. */
  shoot(animals, i) {
    const counter = animals === this.hares ? 'haresShot' : 'lynxesShot';
    this.deaths[counter] += 1;
    this.die(animals, i, 'shot');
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

  /** The plot with the nearest bush that has room for hare i and is not farther away than this,
      or NOBODY. */
  nearestBush(i, maxDistance) {
    const { bushesPerSide, hasBush, bushX, bushY } = this;
    const x = this.hares.x[i];
    const y = this.hares.y[i];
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
        if (!hasBush[plot] || !this.hasRoomFor(i, plot)) {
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

  /** The distance from hare i to the middle of the plot. */
  distanceToPlot(i, plot) {
    const { hares, grassPerSide } = this;
    const wayX = ((plot % grassPerSide) + 0.5) * GRASS_PLOT - hares.x[i];
    const wayY = (Math.floor(plot / grassPerSide) + 0.5) * GRASS_PLOT - hares.y[i];
    return Math.sqrt(wayX * wayX + wayY * wayY);
  }

  /** Is there something to eat, and is no nearer hare on its way to it? */
  isFreeFor(i, plot) {
    if (this.grass[plot] < BITE) {
      return false;
    }
    return this.steps - this.takenAt[plot] > 1 || this.takenBy[plot] === this.hares.id[i]
      || this.distanceToPlot(i, plot) < this.takenFrom[plot];
  }

  /** The free plot that feels nearest and has at least leastGrass, or NOBODY. It looks in rings
      around the hare. */
  findGrass(i, leastGrass) {
    const { hares, grass, grassPerSide } = this;
    const plot = this.plotAt(hares.x[i], hares.y[i]);
    const column = plot % grassPerSide;
    const row = Math.floor(plot / grassPerSide);
    let best = NOBODY;
    let smallest = GRASS_SIGHT;
    for (let ring = 1; (ring - 0.5) * GRASS_PLOT < smallest; ring += 1) {
      const firstRow = Math.max(0, row - ring);
      const lastRow = Math.min(grassPerSide - 1, row + ring);
      for (let r = firstRow; r <= lastRow; r += 1) {
        const isFullRow = r === row - ring || r === row + ring;
        const step = isFullRow ? 1 : 2 * ring;                    // otherwise only both ends
        for (let c = column - ring; c <= column + ring; c += step) {
          const candidate = r * grassPerSide + c;
          if (c < 0 || c >= grassPerSide || grass[candidate] < leastGrass) {
            continue;
          }
          const distance = feltDistance(hares, i, (c + 0.5) * GRASS_PLOT, (r + 0.5) * GRASS_PLOT);
          if (distance < smallest && this.isFreeFor(i, candidate)) {
            smallest = distance;
            best = candidate;
          }
        }
      }
    }
    return best;
  }
}


// For the tools, which run with Node.js and not in a browser
if (typeof module !== 'undefined') {
  module.exports = { Model, DEFAULTS, STEP_TIME };
}
