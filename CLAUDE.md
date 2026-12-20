# Hare and lynx: predator and prey in a 3D valley, for teaching

Simulation for biology lessons (Gymnasium, Hesse). A valley in Canada with snowshoe hares and
Canada lynxes makes Lotka-Volterra visible. Every animal is simulated on its own, the curves are
measured from that. Runs in the browser; the only library is Three.js, which is in the repository.
Sister projects with the same rules: https://github.com/untergasser/neuron,
https://github.com/untergasser/titration and https://github.com/untergasser/eudiometer
Repository: https://github.com/untergasser/animal_valley (GPL-3.0)

Status (2026-12-20): prototype. Tested in Firefox 161 and in WebKit (WebKitGTK 2.52), not yet in
Chrome and not on a real iPad.

**Trial of a new model in real time (since 2026-12-20).** Page, model and tools are already new. The
sections "The model", "Measured results" and "Known weaknesses" below, `README.md`, `about/` and
`tutorial/` still describe the old one (commit 2b35673). The user wants to try it first: adapt them
only when the user has agreed. Measured with the new one: 80 of 80 runs of 40 minutes without
extinction. The hares peak every 318 s (median), 95 % of the peaks are between 1,000 and 2,200, the
lynxes peak 88 s later. Per minute, 655 hares are eaten, hardly any starve, and 48 lynxes starve.
Without lynxes, the hares eat the meadow bare at about 2,500, then 1,500 to 1,900 remain. After
a thunderstorm the hares are back first in 77 % of 128 cases, after 114 s, the lynxes after 174 s;
if it comes while the hares increase, after 37 s and 111 s. Trapping of 38 % per minute: 1,030
instead of 779 hares, 23 instead of 167 lynxes.

## Files

- `index.html`: the page with its texts in English, loads the scripts
- `base.css`: look of all pages
- `model.js`: the model without any graphics. `DEFAULTS` has all settings with explanation
- `shapes.js`: tools to build bodies from simple shapes and from soft parts that melt together
- `landscape.js`: sky, light, meadow, mountains
- `plants.js`: forest, bushes, grass and flowers, with painted pictures of leaves and blades
- `faces.js`: faces and eyes, painted with a canvas and projected onto the heads
- `animals.js`: bodies of hare, lynx, their young and the skeleton, and how their parts move
- `movement.js`: turns the places of the model into hops and steps, draws all animals
- `storm.js`: the thunderstorm: darkness, rain and lightning
- `valley.js`: camera, time, curves, settings, device test
- `translations.js`: German, Spanish, French and Chinese, number formats, choice of the language
- `three.js`: Three.js 0.187.0 with OrbitControls as one ordinary script. Never edit it, it is
  written by `tools/build_three.js`. `three.LICENSE.txt` (MIT) has to stay next to it
- `about/de.html`, `en`, `es`, `fr`, `zh`: background page (biology, the equations, how the
  simulation calculates, simplifications, sources), linked as "Background" in the footer
- `tutorial/de.html`, `en`, `es`, `fr`, `zh`: learning unit with 9 experiments and 8 tasks
  (solutions fold out) for topic Q3.1 of the Hessian curriculum, figures as SVG in the page;
  linked as "Tutorial" in the footer, opens in a new tab
- `legal/impressum.html`, `legal/privacy.html`: legal notice and privacy policy, in German
- `tools/`: web server, test and measurements, see Commands

There is no build step, all pages are edited directly. The folder is complete as it is and can go to
GitHub Pages.

## Commands

To run the page, nothing has to be installed: open `index.html` with a double click. The rest needs
Node.js 18.14 or newer, but no packages:

```bash
npm start                  # web server at http://localhost:8000
npm run start:wlan         # also for an iPad in the same network, shows the address
npm test                   # tests the model without a browser, 10 s
npm run stability -- 20 immigrants=0     # survival during 40 minutes, about 7 waves, 40 s
npm run period -- 2 trapping=0.003       # period, delay of the peaks, causes of death, 40 s
npm run speed              # computing time for different numbers of animals, without drawing
```

Only for another version of Three.js: set it in `package.json`, then `npm install` and
`npm run build:three`.

- In a dev container, VS Code forwards port 8000 only to this computer. For the iPad the port has
  to be published, or the server runs outside the container.
- Over `http` in the network the browser blocks the clipboard, so "Copy the readings" does not
  work. It works on double-click, on `localhost` and over `https`.

## Fixed rules

1. **Three.js is the only dependency,** also for tools and tests: no bundler, no compiler, no other
   packages.
2. **The page has to work on double-click (`file://`).** Browsers load no modules there, so all
   scripts are ordinary ones and share their global names.
3. **Load nothing from other servers, no cookies, no localStorage.** That is what
   `legal/privacy.html` promises. Whoever changes this must adapt the text there.
4. **Model and graphics stay separate.** `model.js` knows neither Three.js nor the page.
5. **The order of the random numbers counts:** one more call of `random()` changes every run.
   `npm test` compares with stored numbers (`CASES`). Change them only together with the model, on
   purpose.
6. **After every change of the model run `npm run stability -- 20`.** The system tips over easily,
   small changes let species die out.
7. **Draw with `InstancedMesh`.** At the moment 20 to 25 draw calls and 0.41 to 0.62 million
   triangles with up to 2,100 animals. The number of triangles decides about the speed.
8. **iPadOS 16.4 is the oldest that has to work,** because Three.js 0.187 needs Safari 16.4
   (`static { }` blocks). Decided by the user: no changes to Three.js for older ones. No CSS
   `light-dark()`.
9. Curves: hares and lynxes in two fields one above the other, no chart with two y axes.
10. **English in the code:** markup, scripts, names, comments, file names and these notes. Only
    user-facing texts exist in five languages. Exception: legal notice and privacy policy stay
    German, the legally binding version.
11. **Five languages:** texts are English in `index.html` and `valley.js`; German, Spanish, French
    and Chinese are in `TRANSLATIONS` (key = English text). Every new text needs all four. In
    `index.html`, `data-text` marks texts and `data-label` marks `aria-label`s to translate.
12. **Background page and tutorial must match the simulation.** The results in the tutorial were
    measured with seed 1, so that every class sees the same numbers. When the model, its settings or
    the buttons change, repeat the experiments and update all five files in `about/` and `tutorial/`
    together. Numbers, figures and ids (`experiment-5`, `task-3`) are the same in every language.
    Names of buttons and sliders are quoted as in `TRANSLATIONS`. Every fact needs a source.
13. **The code is also for upper secondary students to read:** meaningful names, short comments in
    simple English, no dense one-liners, 2 spaces per level, at most 100 characters per line.

## As decided by the user

- Three.js, settings can be changed, for students. Has to run on iPads.
- Valley surrounded by mountains, with plenty of meadows and a few trees. It is in Canada.
- Hares and lynxes have to meet, are then pregnant for a while and have x young.
- New mechanics, 1 day = about 1 second. Hares: see mates as far as they run in 20 s and approach
  each other; pregnant for 8 s, then out of the search for 7 s; want grass every 3 s, starve after
  30 s. Lynxes: three times as fast, see hares as far as they run in 30 s, go to the nearest, are
  full for 3 s, starve after 30 s. Hares notice them 2 s before and flee. Starved animals stay as
  animals, eaten ones as skeletons, both for 15 s. Added with the user's consent: bushes as refuge,
  4 young instead of 8, lynxes have young as well, immigrants, time in minutes instead of years.
- Both species are loners and keep their distance. A goal (grass, prey, mate) belongs to the nearest
  one, the others take the next best.
- Mainly young and pregnant hares hide, and only in danger. Hunger drives them out. Hungry hares do
  not mate. Lynxes run around bushes, not through them.
- Green grass is edible, eaten ground is brown. The same place can be eaten about five times before
  it dies off. It grows back, but not if it is eaten too often.
- Normally the lynxes limit the hares at about 1,500. Only at about 2,000 hares the grass is mostly
  eaten and hares begin to starve. Few bushes.
- No zigzag and no circles: animals see farther ahead than to the sides (ellipse) and run in curves.
- All animals have an inner map of the whole meadow. Hungry lynxes without prey trot to where many
  hares are, but not too many lynxes. Hares hop slowly to grass with 4 or 5 bites, 3 is neutral,
  less than 2 repels them. If they are hungry, they eat the nearest grass, no matter how much it is.
- Lynxes should not starve next to hares, and few of them should starve at all: hungry animals have
  no young, only after several meals. Above that, the satiation decides about the size of the
  litter. In return, lynxes survive longer without food. The same holds for hares.
- Interventions can be shown: a thunderstorm kills half of both species (Volterra's third law). The
  whole picture must never flash, because flickering light can cause seizures.
- Animals never glide: hares sit and leap, lynxes put their paws down without sliding.
- The curves are measured and only shown on demand. The settings are hidden at the start.
- Starved animals stay for a while.
- Exactly two ages: young with the proportions of children (large head, large eyes) and adults.
- The hares keep the look they have. Lynxes are cute, not creepy: large pupils, eyes that lie flat
  on the head and are a little pointed like those of cats, slight ridges above them.
- Start, pause and reset as buttons with symbols, like in the sister projects: the time runs from
  the beginning, a second click on pause goes on. Reset asks in a dialog and then sets everything
  back to the start, only the language stays. "Restart" in the settings keeps the settings.

Everything else (bushes, emergency food, pass, trapping, phase diagram, device test, the rest of the
look) is a suggestion by Claude and may be changed.

## The model

1 step = 1 day, valley = 70 × 70 squares, energy of every animal between 0 and 1.

- **Plants:** grow again in every square (logistic growth). The color of the ground shows them.
- **Hare:** walks at random, eats, hides in bushes (room for one hare per bush), leaves the bush
  when hungry.
- **Lynx:** hunts the nearest unprotected hare within 1.1 squares. Hungry lynxes get 75 % of their
  need from other prey.
- **Reproduction:** a female needs a grown-up male within the search radius and enough energy.
  Pregnancy 37 days for hares, 63 for lynxes. Well-fed lynx mothers have more young, this links
  predator and prey.
- **Death:** starved, eaten, other causes, age. Only starved animals stay, for 60 days.

## Measured results

Survival of both species over 100 years. The means are only for runs without extinction and
without the first 10 years.

| Case | Survived | Hares (mean) | Lynxes (mean) |
|---|---|---|---|
| Defaults (`size=70`) | 20 of 20 | 1,950 | 250 |
| `size=50 haresAtStart=1000 lynxesAtStart=50` | 20 of 20 | 1,000 | 120 |
| `size=35 haresAtStart=490 lynxesAtStart=24` | 15 of 20 | 490 | 60 |
| `size=25 haresAtStart=250 lynxesAtStart=12` | 4 of 20 | 255 | 30 |
| Trapping 31 % per year (`trapping=0.001`) | 12 of 20 | 2,760 | 90 |
| Bushes 30 % instead of 40 % (`bushShare=0.3`) | 8 of 10 | 2,190 | 145 |
| Bushes 20 % or none | 0 of 10 | | |
| No emergency food (`otherPrey=0`) | 0 of 10 | | |
| Search radius of hares 1 instead of 3 squares (`hareMateRadius=1`) | 1 of 10 | 2,210 | 130 |
| Search radius of lynxes 1 instead of 20 (`lynxMateRadius=1`) | 10 of 10 | 2,060 | 230 |

- Period of the hares: median 9.0 years, mostly 7.7 to 10.1. The lynx peak follows 3.8 years
  (median) after the hare peak (6 runs).
- Trapping shows Volterra's third law (more prey, fewer predators). The cycles almost disappear,
  and in 8 of 20 runs the lynxes die out.
- The hares show the Allee effect: with a small search radius they find no mates and the system
  collapses.
- Computing time on a server with 2.1 GHz: 0.7 ms per day with 4,000 animals, 3.6 ms with 16,000.
- At most about 4,600 animals at one time, shortly after the start.

## Known weaknesses

- This is **not pure Lotka-Volterra:** limited plants, space, chance, hiding places, saturation and
  delay come in addition. Use it in class to discuss models, do not hide it.
- The period was **set to about 10 years on purpose** by searching for suitable settings. It proves
  nothing.
- Far too many lynxes, about one for every eight hares. They stand for all predators together.
- The lynx peak comes too late. In nature the delay is one to two years.
- No seasons. Young animals live alone from birth, even young lynxes hunt at once.
- Except for pregnancy, litter size and time between litters, the settings are chosen freely and
  not taken from measured data.
- Runs begin with 2 to 3 restless years, because all animals start at the same time.

## Still open

1. Device test on a school iPad (settings, at the very bottom). If it is too slow: `size` 50 is
   enough for stable runs. The landscape in `valley.js` is tied to it (`HALF`, `landscapeHeight()`,
   `plantTrees()`). Other ways: fewer triangles in `animals.js`, smaller `setPixelRatio`.
2. Ideal Lotka-Volterra curve on top of the measured one. Estimate its parameters from the
   readings, the sliders are not Lotka-Volterra rates.
3. Have native speakers check the translations.
4. `code_introduction.md` like in the sister projects: explains the code for students.

To clarify with the user:

- For whom: the tutorial is written for upper secondary level, with marks for the advanced course.
- Switch on GitHub Pages? README and privacy policy already assume it.

## Checks after every change

```bash
npm test
npx html-validate@9 --preset standard index.html about/*.html tutorial/*.html legal/*.html
LC_ALL=C awk 'length($0) > 100 || /\t/ {print FILENAME": "FNR}' index.html base.css \
  model.js shapes.js landscape.js plants.js faces.js animals.js movement.js storm.js valley.js \
  tools/*.js
```

Then test in the browser, **by double-click and via the web server**: start, pause, reset (also
Escape), speeds, curves and phase diagram, reading a curve, copying, sliders, restart, device test,
turning and zooming, all five languages with the links in the footer, a wide, a tall and a narrow
window. No errors may appear in the console. All names of `valley.js` can be used there:
`isHalted = true` stops the pictures, `showNextPicture(0)` draws one.

## Working together

- Answer briefly and precisely in German.
- If information is missing, ask instead of guessing. State uncertainty openly.
- Disagree when an assumption is wrong.
- Facts with source and link. The school context is always Hesse (Germany).

## Sources

- [Biology curriculum of Hesse](https://kultus.hessen.de/sites/kultus.hessen.de/files/2025-10/kerncurriculum_gymnasiale_oberstufe-biologie.pdf),
  p. 45: predator and prey in Q3.1 for basic and advanced courses, exponential and logistic growth
  only for advanced courses. We did not find the word "Lotka-Volterra" there.
- [Material for the curriculum](https://kultus.hessen.de/sites/kultus.hessen.de/files/2021-07/umsetzungsbeispiel_kcgo_bio_1.pdf)
  (older): Volterra's laws in connection with human intervention.
- [NetLogo "Wolf Sheep Predation"](https://ccl.northwestern.edu/netlogo/models/WolfSheepPredation):
  similar model, unstable without grass.
- [Stenseth et al. 1997](https://pmc.ncbi.nlm.nih.gov/articles/PMC24646): cycles of 9 to 11 years.
  The hare has many predators, the lynx depends mainly on the hare.
- [Stefan and Krebs 2001](https://www.zoology.ubc.ca/~krebs/papers/190.pdf): 2 to 4 litters per year
  for the snowshoe hare.
- [US Forest Service](https://www.fs.usda.gov/database/feis/animals/mammal/lyca/all.html): lynx,
  pregnancy 60 to 65 days, litter size depends on the density of hares.
- [Mowat et al. 2000](https://www.leg.mn.gov/docs/2015/other/150681/PFEISref_2/Mowat%20et%20al.%202000.pdf):
  lynxes follow the hares with a delay of about one year.
- [LfU Bavaria](https://www.lfu.bayern.de/natur/wildtiermanagement_grosse_beutegreifer/luchs/faq_luchs/index.htm):
  the European lynx mainly hunts roe deer and chamois, that is why the valley is in Canada.
