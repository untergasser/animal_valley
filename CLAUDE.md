# Hare and lynx: predator and prey in a 3D valley, for teaching

Simulation for biology lessons (Gymnasium, Hesse). A valley in Canada with snowshoe hares and
Canada lynxes makes Lotka-Volterra visible. Every animal is simulated on its own, the curves are
measured from that. Runs in the browser; the only library is Three.js, which is in the repository.
Sister projects with the same rules: https://github.com/untergasser/neuron,
https://github.com/untergasser/titration and https://github.com/untergasser/eudiometer
Repository: https://github.com/untergasser/animal_valley (GPL-3.0), online with GitHub Pages at
https://untergasser.github.io/animal_valley/

Status (2026-12-23): version 1.0.0. Tested in Firefox 161, in Chrome 159 and in WebKit (WebKitGTK
2.52), not yet on a real iPad.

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
- `storm.js`: the thunderstorm: darkness, rain and lightning. Beams of light of the god mode
- `navigation.js`: six buttons at the bottom right and keys that move the view
- `hunting.js`: the hunting mode: which animal a tap hits. The hunters of the two sliders are in
  `model.js`
- `valley.js`: camera, time, curves, settings, god mode, device test
- `translations.js`: German, Spanish, French and Chinese, number formats, choice of the language
- `three.js`: Three.js 0.187.0 with OrbitControls as one ordinary script. Never edit it, it is
  written by `tools/build_three.js`. `three.LICENSE.txt` (MIT) has to stay next to it
- `about/de.html`, `en`, `es`, `fr`, `zh`: background page (biology, the equations, how the
  simulation calculates, simplifications, sources), linked as "Background" in the footer
- `tutorial/de.html`, `en`, `es`, `fr`, `zh`: learning unit for topic Q3.1 of the Hessian
  curriculum. Chapter 1 (`#programmed`) describes all rules with their values, then come 10
  experiments and 8 tasks (solutions fold out), figures as SVG in the page; linked as "Tutorial" in
  the footer, opens in a new tab
- `legal/impressum.html`, `legal/privacy.html`: legal notice and privacy policy, in German
- `code_introduction.md`: explains the code for upper secondary students, with changes to try
  out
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
7. **Draw with `InstancedMesh`.** At the moment 18 to 27 draw calls and 0.4 to 0.71 million
   triangles with up to 2,100 animals. On a laptop (Intel Iris Xe) with the resolution of an iPad,
   the grass takes half of the time for a picture and all animals together 4 %.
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
12. **Background page and tutorial must match the simulation.** Chapter 1 of the tutorial has to
    name every rule and value of `model.js`, also the constants outside of `DEFAULTS`. The results
    were measured with seed 1, so that every class sees the same numbers, and as the mean of 20 runs
    (seeds 1 to 20, minutes 5 to 25). When the model, its settings or the buttons change, repeat the
    experiments and update all five files in `about/` and `tutorial/` together. Numbers, figures and
    ids (`experiment-5`, `task-3`) are the same in every language. Names of buttons and sliders are
    quoted as in `TRANSLATIONS`. Every fact needs a source.
13. **The code is also for upper secondary students to read:** meaningful names, short comments in
    simple English, no dense one-liners, 2 spaces per level, at most 100 characters per line.
    `code_introduction.md` must match it: when names or values change, update it and measure its
    numbers and "Try it yourself" again (seeds 1 to 20, minutes 5 to 25, as in the tutorial).

## As decided by the user

- Three.js, settings can be changed, for students. Has to run on iPads.
- For upper and middle secondary level (Oberstufe and Mittelstufe).
- Valley surrounded by mountains, with plenty of meadows and a few trees. It is in Canada.
- Hares and lynxes have to meet, are then pregnant for a while and have x young.
- New mechanics, 1 day = about 1 second. Hares: see mates as far as they run in 20 s and approach
  each other; pregnant for 8 s, then out of the search for 7 s; want grass every 3 s, starve after
  30 s. Lynxes: three times as fast, see hares as far as they run in 30 s, go to the nearest, are
  full for 3 s, starve after 30 s. Hares notice them 2 s before and flee. Starved animals stay as
  animals, eaten ones as skeletons, both for 15 s. Added with the user's consent: bushes as refuge,
  lynxes have young as well, immigrants, time in minutes instead of years.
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
- The tutorial begins with an exact description of everything that is programmed: how the grass
  grows, how hares and lynxes multiply, and so on. After that the valley develops freely, without
  further interventions or limits.
- Interventions can be shown: a thunderstorm kills half of both species (Volterra's third law). The
  whole picture must never flash, because flickering light can cause seizures.
- Animals never glide: hares sit and leap, lynxes put their paws down without sliding.
- Animals do not run through each other and do not sit in each other. Only the drawing prevents
  it, the model stays as it is: lynxes step aside (`makeRoom` in `movement.js`), a hare only
  comes down where no other one rests (`takeOff`), in a bush on a free place of this bush.
- Navigation with buttons: forward, back, turn, zoom in and out. Dragging works as before.
- God mode in the settings: one field for hares and one for lynxes. Minus lets lightning strike
  so many animals, without rain. Plus lets so many rise out of the ground at random places, then
  they live like all others. A beam of light falls from the sky on each of them. It fades in and
  out softly, and many beams are thinner and weaker, so that the whole picture never flashes.
- A slider limits how many hares can hide in one bush, from 0 to no limit. The default is 5.
- A slider that is changed shows its default value in brackets.
- The key B hides all windows above the valley, pressed again it shows them.
- The toolbar has symbols only: a curve for the curves, a gear for the settings. The settings have
  one column with tabs and an X at the top right. Above the tabs are title and version, the first
  tab has language, speed and an explanation of all buttons and keys. The settings grow with the
  window (`--settings-font`), so that they are never cramped and mostly nothing has to be scrolled.
- The version stands in `index.html`, `package.json` and `package-lock.json`.
- Hunting mode: off at the start, it has to be switched on in the settings first. Then a tap on an
  animal shoots it, and two sliders send out hunters, one for hares and one for lynxes. Shot
  animals look like starved ones, without a weapon and without blood.
- The curves are measured and only shown on demand. The settings are hidden at the start.
- Starved animals stay for a while.
- Exactly two ages: young with the proportions of children (large head, large eyes) and adults.
- Hares look like soft toys: a round body, a large head with full cheeks, short wide ears, large
  eyes with lashes, which lie on the fur like slightly bulging lenses. They are light brown with a
  cream belly; white ones were tried and rejected. Skeletons stay white. Lynxes are cute,
  not creepy, and close to soft toys as well: dark brown fur with darker spots, light belly and
  cheeks, a large round head, black tufts, thick legs with large paws. The grown-up one has a
  short beard and brown eyes with lashes, the young one amber eyes.
- Start, pause and reset as buttons with symbols, like in the sister projects: the time runs from
  the beginning, a second click on pause goes on. Reset asks in a dialog and then sets everything
  back to the start, only the language stays. "Restart" in the settings keeps the settings.
- The device test measures the graphics with a picture that is the same on every device. Then it
  looks for the largest number of animals that is smooth. An accuracy of 20 % is enough.

Everything else (bushes, pass, trapping, phase diagram, the rest of the look) is a suggestion by
Claude and may be changed.

## The model

Described completely in chapter 1 of the tutorial, the values are in `DEFAULTS` and in the constants
at the top of `model.js`. What is easily overlooked:

- The satiation is 1 if an animal eats as often as it likes. On average it is the wanted time
  between meals divided by the real one. With less than 0.5 there are no young.
- Two animals never share a goal, the nearer one gets it. Without this rule the lynxes next to a
  crowd of hares starve.
- The inner map of the lynxes counts hares per lynx, otherwise they hunt in packs.
- Hares never die of old age. Without lynxes, only hunger limits them.
- Hunters only draw random numbers if their slider is not 0. So runs without hunting stay the same.
  The same holds for the god mode: `strikeAnimals()` and `raiseAnimals()` draw them when used.
- `haresPerBush` is `Infinity` without a limit. Its slider stands for that at its right end (21).
- `shoot()` between two steps needs `removeDead()` at once, otherwise a dead animal takes part in
  the next step.

## Measured results

All with the default limit of 5 hares per bush, measured on 2026-12-22. Runs of 40 minutes, means
without the first 5. "Closed" is without immigrants, the smaller valleys have the same number of
animals per area at the start (`size=250 haresAtStart=222 lynxesAtStart=28` and so on).

| Case | Survived | Hares (mean) | Lynxes (mean) |
|---|---|---|---|
| Defaults | 39 of 40 | 700 | 159 |
| Closed (`immigrants=0`) | 19 of 20 | 757 | 167 |
| Closed, `size=250` | 13 of 20 | 503 | 109 |
| Closed, `size=200` | 12 of 20 | 348 | 72 |
| Closed, `size=150` | 7 of 20 | 201 | 43 |
| Closed, `size=100` | 0 of 20 | | |
| Closed, `haresPerBush=Infinity` (no limit) | 19 of 20 | 893 | 174 |
| Closed, `haresPerBush=10` | 19 of 20 | 887 | 176 |
| Closed, `haresPerBush=2` | 18 of 20 | 780 | 227 |
| Closed, `haresPerBush=0` | 0 of 20 | | |

Runs of 25 minutes with seeds 1 to 20, means of minutes 5 to 25, as in the tutorial. Immigrants keep
bringing back the species that has died out, so "survived" only counts in a closed valley.

| Case | Hares (mean) | Lynxes (mean) |
|---|---|---|
| Defaults | 704 | 166 |
| Trapping 26 % per minute (`trapping=0.005`) | 839 | 67 |
| Trapping 70 % per minute (`trapping=0.02`) | 1,097 | 1 |
| `hareLitter=4` / `12` | 540 / 896 | 59 / 239 |
| `lynxLitter=1` / `4` | 1,107 / 341 | 85 / 91 |
| Closed, `bushShare=0` / `0.03` / `0.15` | both survive in 0 / 5 / 20 of 20 | |
| `lynxHunting=10` / `20` / `30` | 918 / 1,238 / 1,436 | 171 / 97 / 24 |
| `hareHunting=60` / `100` / `200` | 550 / 374 / dies out | 111 / 62 / dies out |

With `hareHunting=60` the hares die out in 6 of 20 runs, with `100` in 12.

- Period of the hares: median 310 s, mostly 276 to 486. The lynx peak follows 84 s later. Hare
  peaks: median 1,543, all between 800 and 2,200. At most about 2,300 animals at one time.
- Per minute, 567 hares and 70 lynxes are born, 561 hares are eaten, hardly any hare starves, 41
  lynxes starve and 27 die of old age. A litter has 2.4 hares or 0.7 lynxes on average.
- Without lynxes, the hares double every 20 s, eat the meadow bare and then settle at about 1,450.
- After a thunderstorm the hares are back first in 86 % of 128 cases (seeds 1 to 8, minutes 5 to
  20). If it comes while they increase: after 38 s, the lynxes after 78 s (medians).
- Single runs differ a lot. Check a claim with 20 runs before it goes into the tutorial: in the run
  with seed 1, for example, the start of experiment 4 changes the mean of the hares by 38 %, in
  20 runs by 2 %.

## Known weaknesses

- This is **not pure Lotka-Volterra:** limited plants, space, chance, hiding places, saturation and
  delay come in addition. Use it in class to discuss models, do not hide it.
- The values were **found by trying,** so that both species survive and the lynxes limit the hares.
  The ups and downs prove nothing about nature.
- Far too many lynxes, about one for every four hares. They stand for all predators together.
- The meadow is tiny, about 140 m wide, and times do not fit together: the ups and downs take five
  minutes instead of ten years, pregnancies 8 s and 6 s instead of 37 and 63 days.
- After every peak there are many hungry lynxes for about a minute, because the remaining hares
  hide. Settings without starving lynxes were only found where the grass limits the hares.
- No seasons. Young animals live alone from birth, even young lynxes hunt at once.

## Still open

1. Device test on a school iPad (settings, at the very bottom). If it is too slow: less grass,
   drawing its near tufts first (10 % faster on a laptop) or a smaller `setPixelRatio`. A smaller
   valley is no way out, species die out there more easily.
2. Ideal Lotka-Volterra curve on top of the measured one. Estimate its parameters from the
   readings, the sliders are not Lotka-Volterra rates.
3. Have native speakers check the translations.

To clarify with the user:

- The tutorial is written for the Oberstufe (Q3.1, with marks for the advanced course). What does
  it need for the Mittelstufe: marks of its own, easier tasks, the curriculum of Sek I as source?

## Checks after every change

```bash
npm test
npx html-validate@9 --preset standard index.html about/*.html tutorial/*.html legal/*.html
LC_ALL=C awk 'length($0) > 100 || /\t/ {print FILENAME": "FNR}' index.html base.css \
  model.js shapes.js landscape.js plants.js faces.js animals.js movement.js storm.js \
  navigation.js hunting.js valley.js tools/*.js
```

Then test in the browser, **by double-click and via the web server**: start, pause, reset (also
Escape), speeds, curves and phase diagram, reading a curve, copying, sliders, restart, device test,
the buttons and keys for the view, turning and zooming by dragging, the hunting mode, the god mode, all five
languages with the links in the footer, a wide, a tall and a narrow window. No errors may appear in
the console. All names of `valley.js` can be used there: `isHalted = true` stops the pictures,
`showNextPicture(0)` draws one.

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
