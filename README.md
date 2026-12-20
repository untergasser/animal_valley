Hare and Lynx
-------------

...a valley in Canada with snowshoe hares and lynxes, running with JavaScript and Three.js in your
browser - no need to install anything.

Try it out:
-----------

[The simulation at https://untergasser.github.io/animal_valley/](https://untergasser.github.io/animal_valley/)

Download Program and Source Code
--------------------------------

[Source code is available at https://github.com/untergasser/animal_valley](https://github.com/untergasser/animal_valley)

`git clone https://github.com/untergasser/animal_valley.git`

Open `index.html` with a double click, it also works offline.

What is programmed
------------------

Only how the grass grows and what a single animal does: when it eats, flees, hunts, looks for a
mate, has young and dies. How many animals there are and that their numbers go up and down is not
programmed, it results from these rules. All rules with their values are at the
[beginning of the tutorial](https://untergasser.github.io/animal_valley/tutorial/en.html#programmed),
in the source code they are in `DEFAULTS` in `model.js`.

Files
-----

- `index.html` - page with toolbar, settings and footer
- `model.js` - the model: grass, hares and lynxes, without any graphics
- `valley.js` - camera, time, curves, settings and device test
- `landscape.js` - sky, light, meadow and mountains
- `plants.js` - forest, bushes, grass and flowers
- `shapes.js` - tools to build bodies from simple shapes
- `animals.js` - the bodies of the animals
- `faces.js` - their faces and eyes
- `movement.js` - how the animals hop, run and rest
- `storm.js` - the thunderstorm
- `navigation.js` - buttons and keys that move the view
- `hunting.js` - the hunting mode, which has to be switched on in the settings
- `translations.js` - the texts in German, Spanish, French and Chinese
- `three.js` - the library Three.js for 3D graphics
- `base.css` - style of all pages
- `about/` - background page: biology, how the simulation calculates, simplifications and
  sources, in five languages
- `tutorial/` - learning unit for upper secondary students: all rules, 10 experiments and 8 tasks,
  in five languages
- `legal/` - legal notice (Impressum) and privacy policy, in German
- `tools/` - for developers (Node.js): web server, `test_model.js` tests the model,
  `stability.js`, `period.js` and `speed.js` measure it, `build_three.js` writes `three.js`
- `CLAUDE.md` - project notes for Claude Code

License
-------

GNU General Public License, version 3, see `LICENSE`. Three.js is under the MIT License, see
`three.LICENSE.txt`.
