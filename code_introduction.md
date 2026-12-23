# How the code works

An introduction for upper secondary students: how does a program let hares and lynxes live in a
valley, and how do the ups and downs of the curves arise? It helps if you have written a small
program before, in any language. You do not have to read everything. After sections 1 to 3 you
know the plan of the program, after section 4 its heart. In section 9 you can change the valley
yourself.

The biology is explained on the [background page](about/en.html) and in the
[tutorial](tutorial/en.html). Chapter 1 of the tutorial lists all rules of the model with their
values.

## 1. Where is the code?

In several files, all written in JavaScript. Open them in a text editor:

| File | What it does |
|---|---|
| `model.js` | the model: grass, hares and lynxes, without any picture. The heart of the program |
| `valley.js` | the loop that keeps everything running, camera, curves, settings, device test |
| `landscape.js` | sky, light, meadow and mountains |
| `plants.js` | forest, bushes, grass and flowers |
| `shapes.js` | tools to build bodies from simple shapes and from soft parts that melt together |
| `animals.js` | the bodies of hare, lynx, their young and the skeleton, and how their parts move |
| `faces.js` | faces and eyes, painted like a picture and projected onto the heads |
| `movement.js` | turns the places of the model into hops and steps, draws all animals |
| `storm.js` | the thunderstorm: darkness, rain and lightning. Beams of light of the god mode |
| `navigation.js` | the buttons and keys that move the view |
| `hunting.js` | the hunting mode: which animal a tap hits |
| `translations.js` | the texts in German, Spanish, French and Chinese |
| `three.js` | the library Three.js for 3D graphics. Written by other people, do not change it |
| `index.html` | the page: buttons, settings, footer. At its end it loads the scripts one after another |
| `tools/` | small programs for Node.js, which test and measure the model without a browser |

`model.js` knows nothing about the picture: it only calculates with numbers. That is why the
tools can use it without a browser, and why the picture can never change what happens in the
valley.

Lines like `// ----- Hares; ... -----` divide the files into sections. To find a function,
search for its name. In `model.js` most functions belong to the class `Model` and are written
without the word `function`: search for `decideHare(` and you find `decideHare(i) {`.

## 2. The plan: a loop

A film consists of many pictures per second, and so does the simulation. The browser calls the
function `drawFrame` in `valley.js` for every picture, usually 60 times per second. From there,
everything else is called:

```
drawFrame                       for every picture (frame), in valley.js
└── showNextPicture
    ├── runSteps                as many steps of the model as the time needs
    │   └── model.step          one step of 0.1 s, see below
    ├── showGrass, showNumbers, drawChart        only for every 12th picture
    ├── moveCamera              buttons and keys, navigation.js
    └── drawValley
        ├── showAnimals         hops and steps of all animals, movement.js, see section 7
        ├── showStorm           storm.js
        └── renderer.render     Three.js draws the picture

model.step                      one step of the model, in model.js
├── removeOldCarcasses          dead animals lie there for 15 s
├── growGrass                   eaten grass grows again
├── hareBoxes.fill              sorts the hares into boxes, see section 3
├── lynxBoxes.fill              and the lynxes
├── drawInnerMaps               where is green grass, where are hares? see section 5
├── moveHares                   every hare: older, hungrier, birth, death, decideHare
├── moveLynxes                  every lynx: the same, decideLynx
├── letImmigrantsIn             now and then an animal comes over the pass
├── letHuntersShoot             only if the sliders of the hunting mode are not at 0
└── removeDead                  the dead leave the lists
```

One step of the model is `STEP_TIME` long, 0.1 s, but one picture lasts only 16.7 ms. So the
program does not calculate a step for every picture. It adds up the time in `partOfStep`, and as
soon as a whole step has come together, it calculates one. At the speed 1× that is one step for
every sixth picture, at 10× about 1.7 steps for each picture. Between two steps the animals are
drawn between their old and their new place, so that they move smoothly.

## 3. From the valley to numbers

A program cannot calculate with a picture of a valley. It needs numbers. Lengths are counted in
hare lengths, times in seconds. The meadow is a square of 300 × 300 hare lengths.

All hares together are a `Population`, and so are all lynxes. Every animal has a number, its
index, counted from 0. For every property there is a list with one entry per animal, and the
index says where in the list:

```js
model.hares.count            // so many hares are alive
model.hares.x[5]             // place of hare 5: 0 to 300 hare lengths from the left edge
model.hares.satiation[5]     // 1 if it eats as often as it likes, see section 4
model.hares.pregnant[5]      // seconds until the birth, 0 if it is not pregnant
model.lynxes.prey[2]         // the number of the hare that lynx 2 hunts, or NOBODY (-1)
```

When animals die, `removeDead()` lets the others move up, so an animal can get a new number.
That is why every animal also has an `id`, which never changes.

The grass grows on plots of 6 × 6 hare lengths, 50 × 50 = 2,500 plots. `model.grass` has one
number for every plot, from 0 (eaten) to 1 (grown). A bite takes away 0.2, so a plot can be
eaten five times. The plot in row `row` and column `column` has the number
`row * 50 + column`; `plotAt(x, y)` calculates it from a place.

How does a lynx find the nearest hare quickly? If each of 2,000 animals compared itself with
all others, that would be 4 million distances in every step. So `Boxes` sorts the animals into
boxes of 10 × 10 hare lengths, and an animal only looks into the boxes near it.

## 4. The heart: one step of a hare and of a lynx

### What a hare does

First `moveHares` lets the time pass for every hare: it gets older and hungrier, perhaps gives
birth, and perhaps it dies. Then `decideHare` decides what it does. The most important thing
comes first:

```js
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
```

So a hare

1. flees if it has noticed a lynx, into a bush or simply away (`flee`), unless it has not eaten
   for 15 s: then hunger is stronger than fear,
2. stands still while it eats,
3. hops away from its mother if it has just been born,
4. looks for grass if it is time for a meal (`lookForGrass`),
5. runs to its mate (`runToMate`),
6. and otherwise strolls around (`stroll`).

Before all that, `takeCover` notes whether the hare is hidden: it is, if it is in a bush and the
bush still has room for it (`haresPerBush`, normally 5 hares). And a hare that the god mode has
just made does nothing until it has come out of the ground (`isRising`).

### What a lynx does

`decideLynx` is shorter:

```js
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
```

`hunt` looks for the hare that feels nearest and runs to it. When it is closer than
`MEETING_DISTANCE`, 0.9 hare lengths, the lynx has caught it. If there is no hare in sight, the
lynx trots to where many hares are: that is what `this.hareMap` is for, see section 5.

No line says "run in a curve". In every step, an animal turns by 40 degrees at most
(`SHARP_TURN`) and then runs for 0.1 s. A lynx is three times as fast as a hare, but a hare near
a bush can reach it first, and in a bush no lynx finds it.

### A goal belongs to the nearest one

Two lynxes do not hunt the same hare, and two hares do not run to the same plot of grass. The
nearer one gets the goal, the other one has to take the next best. For the grass,
`lookForGrass` notes on the plot who wants it and how far away this hare is:

```js
    this.takenBy[goal] = hares.id[i];
    this.takenAt[goal] = this.steps;
    this.takenFrom[goal] = this.distanceToPlot(i, goal);
```

`isFreeFor` then lets another hare have the plot only if it is nearer. For the prey of the
lynxes the same is done with `hunter`, `huntedAt` and `hunterDistance`, for the pairs with
`Pairs`. Without this rule, several lynxes would often run after the same hare. Measured in 20
runs with the prey rule switched off, there were 668 hares and 147 lynxes on average instead of
704 and 166.

### Satiation and young

The satiation says how well an animal has eaten lately. In every step it sinks a little, in
`passTime`:

```js
    animals.satiation[i] -= (animals.satiation[i] * STEP_TIME) / digestTime;
```

and with every meal it rises, in `eat`:

```js
    hares.satiation[i] += settings.hareMealEvery / settings.hareDigestTime;
```

A hare that eats every 3 s, as often as it likes, has a satiation that goes up and down between
0.83 and 1.19, and its mean is exactly 1. If it only finds grass every 6 s, the mean is 0.5.

At the birth, the satiation of the mother decides how many young she has:

```js
  litterOf(animals, mother, largest, enough) {
    const share = (animals.satiation[mother] - enough) / (1 - enough);
    return largest * Math.max(0, Math.min(1, share));
  }
```

`largest` is 8 for hares and `enough` is 0.5. With a satiation of 1 she has 8 young, with 0.8
she has (0.8 − 0.5) / 0.5 · 8 = 4.8, and `giveBirth` makes 4 or 5 of them, 5 with a chance of
80 %. With 0.5 or less there are no young at all. So the hares only multiply quickly where there
is enough grass, and the lynxes only where there are enough hares.

## 5. The inner map

All animals of a species know where it is worth going, even if they cannot see it: they have an
inner map of the whole meadow, an `InnerMap`. Every plot has an attraction. For the hares, a
plot with 5 bites of grass has +1, with 4 bites +0.5, with 2 or 3 bites 0, with 1 bite −0.5 and
bare ground −1 (`attractionOfGrass`). For the lynxes, every hare on the plot counts +1, and every
lynx takes away as much as there are hares per lynx: a crowd of hares where many lynxes already
are attracts little, so the lynxes spread out.

In every step, `spread` lets every plot pass a part of what it has on to its four neighbors:

```js
        felt[plot] = attraction[plot] + PASSED_ON * 0.25 * (left + right + above + below);
```

`PASSED_ON` is 0.98, so a good place is felt far away, but the farther away, the weaker. If only
one plot in the middle of the meadow has the attraction 1, it is felt like this after a while:

| Plots away | 0 | 1 | 2 | 5 | 10 | 20 |
|---|---|---|---|---|---|---|
| Felt attraction | 1.92 | 0.94 | 0.54 | 0.15 | 0.03 | 0.001 |

`findPull` looks at the four neighbors of the plot on which an animal stands: in which
direction does the felt attraction grow? An animal without a goal turns a little in this
direction. In this way the hungry lynxes find the hares, even beyond their sight.

## 6. Chance and interventions

### The same chance every time

Which animal is female, where a hare hops when it strolls, who gets struck by lightning: this is
decided by chance. But the numbers only look random. `random()` in `model.js` calculates them
from four numbers, and these come from a starting number, the seed. The same seed always gives
the same run, on every computer. The button "Another random run" only takes the next seed.

This has a strange consequence: if a change of the program calls `random()` once more, every
following number is a different one, and the whole run changes. That is why the hunters only
draw a random number if their slider is not at 0. Otherwise the hunting mode would have changed
every run, also the runs without any hunter.

### Thunderstorm, traps, hunters and the god mode

`startStorm` has to choose exactly half of all animals. It goes through them one after another
and chooses each one with the chance missing / left:

```js
        if (this.random() * (animals.count - i) < missing) {
```

With 4 animals of which 2 have to be chosen, the first one is chosen with a chance of 2/4. If it
was, the second one only has 1/3, otherwise 2/3. At the end exactly 2 are chosen, and each of the
4 had the same chance.

With trapping, every animal gets into a trap in every step with the chance
`trapping * STEP_TIME`. A tap in the hunting mode goes to `hunting.js`: `findTarget` looks for the
animal that is nearest to the finger on the screen, and `model.shoot()` lets it die.

The god mode in the settings uses the same trick as the thunderstorm: `strikeAnimals` chooses
exactly as many animals as the field says, and lightning strikes them without rain. `raiseAnimals`
puts new animals anywhere on the meadow, as at the start, and they come out of the ground. Like the
hunters, both only draw random numbers when somebody uses them. The beam of light that falls on each
new animal is only a picture: `storm.js` draws it, and the model knows nothing about it.

## 7. From the model to the picture

The model knows only places on a flat square. `movement.js` turns them into a picture:

- **Places:** the model has its corner at 0, the picture its middle. A hare at the place (x, y)
  of the model stands at (x − 150, height, y − 150) in the picture. In Three.js, y points up.
- **Many copies of one body:** all hares near the camera are copies of the same body, and Three.js
  draws them in one go. Such a group of copies is called a crowd here, in Three.js an
  `InstancedMesh`. `putCopy` gives every copy its place, direction and size: 16 numbers.
- **Three levels of detail:** up to 18 hare lengths from the camera an animal is made of many
  small triangles, up to 52 of fewer ones, and farther away of a few balls (`chooseCrowd`).
- **Hops:** in the model a hare runs evenly. In the picture it sits for a moment and then leaps
  to the place where the model will be when it lands (`moveHare`).
- **Steps:** a lynx follows its place in the model on a smooth path. The length of its strides
  is calculated from the length of its legs, so that its paws do not slide over the ground
  (`moveLynx`).
- **Room:** in the model animals are points, and several can be at the same place: hares that
  hide in one bush, a litter beside its mother, two lynxes that meet. In the picture a hare only
  comes down where no other one rests, otherwise it takes a free place nearby (`takeOff`). Two
  lynxes that would run through each other step aside (`makeRoom`).
- **Bodies:** `shapes.js` melts balls and limbs together like clay and covers them with
  triangles. The faces are painted with the drawing functions of the browser (`faces.js`).
  Legs, heads and ears are moved by a small program for the graphics card, in the language GLSL
  (`JOINTS`, `HARE_MOVES` and `LYNX_MOVES` in `animals.js`).

None of this changes the model. The tools in `tools/` calculate exactly the same valley,
only without the picture.

## 8. JavaScript in this program

| Example | Meaning |
|---|---|
| `const a = 5;` | a name for a value; with `let` the value can change later |
| `function add(a, b) { return a + b; }` | a function; `return` gives the result back |
| `(a) => a * 2` | short way to write a function |
| `class Model { ... }` | a plan for objects; `new Model(changes, seed)` makes one |
| `this.hares` | inside a class: the property `hares` of this object |
| `{ x: 3, y: 4 }` | an object, values with names: `place.x` is 3 |
| `const { x, y } = place;` | takes `x` and `y` out of the object `place` |
| `{ ...DEFAULTS, ...changes }` | a new object with everything from both, `changes` wins |
| `new Float64Array(8000)` | a list of 8,000 numbers, all 0 at first |
| `for (const list of this.lists) { ... }` | does something with every element of a list |
| `list.filter(...)`, `list.map(...)` | a new list: only the matching elements, or the results |
| `a ? b : c` | `b` if `a` is true, otherwise `c` |
| `a ?? b` | `a`, or `b` if `a` is `null` or `undefined` |
| `===`, `!==`, `&&`, `\|\|`, `!` | equal, not equal, and, or, not |
| `sum += 3;` | short for `sum = sum + 3;` |
| `7 % 3` | the remainder of a division, here 1 |
| `` `vec3(${r}, ${g}, ${b})` `` | a text with values in it; the programs for the graphics card are written like this |

## 9. Try it yourself

Work with a copy of the whole folder. Search for the text in `model.js`, change it, save the file
and reload `index.html` in the browser. Think first: what will happen? After Start you always see
the same run, the one with seed 1. The means are those of the runs with the seeds 1 to 20, from
minute 5 to 25, as in the tutorial. Without a change they are 704 hares and 166 lynxes.

| Search for | Change to | What to do | What happens |
|---|---|---|---|
| `lynxNotice: 2,` | `lynxNotice: 0,` | Start, show the curves | The hares no longer notice the lynxes and never flee. After 1:46 minutes no hare is left, and by minute 4 almost all lynxes have starved. From then on only immigrants come over the pass. In all 20 runs both species die out. |
| `lynxMaxAge: 180,` | `lynxMaxAge: 1000,` | Start, show the curves | Lynxes hardly die of old age any more. They eat so many hares that both species stay rare: from minute 5 on there are never more than 213 hares, and at the end no hare is left and 4 lynxes. Means: 138 hares and 42 lynxes. |
| `lynxEnough: 0.5,` | `lynxEnough: 0,` | Start, show the curves | Hungry lynxes have young as well. After 2 minutes there are 531 lynxes. They eat almost all hares, and then most of them starve: at minute 25 only 6 hares and 10 lynxes are left. Means: 70 hares and 64 lynxes. |
| `const GOOD_GRASS = 3;` | `const GOOD_GRASS = 1;` | Start, show the curves | The hares are no longer choosy and eat every plot until it is bare, and bare ground grows back slowly. Now 30 hares per minute starve instead of hardly any, but the means change only a little: 720 hares and 186 lynxes. |
| `const BARE_SLOWNESS = 1.5;` | `const BARE_SLOWNESS = 6;` | Start, show the curves | Bare ground needs four times as long to get green again. Means: 663 hares and 122 lynxes, and 23 hares per minute starve instead of hardly any. |
| `const MEETING_DISTANCE = 0.9;` | `const MEETING_DISTANCE = 2;` | Start, show the curves | A lynx catches a hare already 2 hare lengths away, and mates meet from farther away. Fewer hares, 481 on average, and fewer lynxes as well: 129. |

A bigger project: in this valley, hares never die of old age. Let them die after 120 s, as the
lynxes do after `lynxMaxAge`. Add a line to `DEFAULTS`, below `hareStarveTime`:

```js
  hareMaxAge: 120,            // it dies of old age
```

and in `moveHares`, after these three lines

```js
      } else if (hares.sinceMeal[i] > settings.hareStarveTime) {
        this.deaths.haresStarved += 1;
        this.die(hares, i, 'starved');
```

two more:

```js
      } else if (hares.age[i] > settings.hareMaxAge) {
        this.die(hares, i, 'old');
```

The hares no longer reach the high peaks: on average at most 1,008 at one time instead of 1,845.
In the run with seed 1, only 9 hares and 8 lynxes are left after 5 minutes. In 16 of 20 runs
the hares die out at least once, the lynxes in all 20. With `hareMaxAge: 60` both species die out
in every run. Why do the lynxes suffer most, although only old hares die?

If nothing works any more, press F12 in the browser: the console shows the line with the error.
Often a comma or a bracket is missing.

Whoever has Node.js can run `npm test` in the folder. It checks in 10 seconds if five runs still
give the same numbers of animals as before. After each of the changes above, checks fail. That
is correct: the valley is a different one now. `npm run stability -- 20` shows how often both
species survive 40 minutes. It uses other seeds, so its numbers differ a little from those above.

## 10. Words in the code

| In the code | Meaning | In German |
|---|---|---|
| hare, lynx | snowshoe hare, Canada lynx | Schneeschuhhase, Kanadischer Luchs |
| prey | the animal that is hunted | Beute |
| satiation | how well an animal has eaten lately | Sättigung |
| litter | young born together | Wurf |
| pregnant, pregnancy | | trächtig, Tragzeit |
| carcass | dead animal that still lies there | Kadaver |
| plot | square piece of the meadow | Parzelle |
| attraction | how much a place pulls an animal | Anziehung |
| stroll, trot, gallop | walk without a goal, run, run fast | umherstreifen, traben, galoppieren |
| leap | jump of a hare | Sprung |
| immigrants | animals that come over the pass | Einwanderer |
| trapping | catching animals with traps | Fallenjagd |
| seed | starting number of the random numbers | Startwert |
| crowd | many copies of one body (`InstancedMesh`) | Schar |
| joint | the place around which a part turns | Gelenk |
| reading | one point of the curves | Messwert |
| time course, phase diagram | the two kinds of curves | Zeitverlauf, Phasendiagramm |

## 11. Where the ideas come from

- V. Volterra (1926): Fluctuations in the Abundance of a Species considered Mathematically.
  Nature 118, 558–560. [doi:10.1038/118558a0](https://doi.org/10.1038/118558a0). The equations
  that this program does not use, but whose curves it shows.
- [NetLogo "Wolf Sheep Predation"](https://ccl.northwestern.edu/netlogo/models/WolfSheepPredation):
  a similar model in which every animal is simulated on its own.
- What is known about hares and lynxes, the sources of all values, and what the simulation leaves
  out or simplifies are on the [background page](about/en.html).
