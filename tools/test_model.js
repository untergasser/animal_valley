#!/usr/bin/env node
/*
 * Tests the model without a browser:
 *
 *     npm test
 *
 * Five runs of 30 years must give the same numbers of animals as before. So a change that is
 * only meant to tidy up the code cannot change the simulation unnoticed: a single random number
 * more or less is enough for other results. After a change of the model on purpose, copy the
 * new numbers from the output into CASES. Exit code 0 if all runs are the same.
 * Needs Node.js 18 or newer; nothing to install.
 */
'use strict';

const { Model } = require('../model.js');

const YEARS = [1, 5, 10, 20, 30];

// expected: hares and lynxes at the end of these years
const CASES = [
  {
    name: 'Defaults',
    seed: 1,
    changes: {},
    expected: [[2147, 150], [885, 466], [2704, 180], [2604, 247], [2267, 353]],
  },
  {
    name: 'Defaults',
    seed: 5,
    changes: {},
    expected: [[1861, 136], [1273, 501], [2947, 184], [2850, 183], [2028, 436]],
  },
  {
    name: 'Trapping',
    seed: 2,
    changes: { trapping: 0.001 },
    expected: [[2275, 96], [2797, 124], [2866, 93], [2746, 80], [2693, 102]],
  },
  {
    name: 'Small valley with immigrants',
    seed: 3,
    changes: { size: 35, haresAtStart: 490, lynxesAtStart: 24, immigrants: 4 },
    expected: [[606, 37], [162, 103], [573, 102], [103, 107], [237, 16]],
  },
  {
    name: 'No bushes',
    seed: 4,
    changes: { bushShare: 0 },
    expected: [[2386, 154], [3, 1], [0, 0], [0, 0], [0, 0]],
  },
];

/** The numbers of hares and lynxes at the end of the years in YEARS. */
function count({ seed, changes }) {
  const model = new Model(changes, seed);
  const numbers = [];
  for (const year of YEARS) {
    while (model.day < year * 365) {
      model.step();
    }
    numbers.push([model.hares.count, model.lynxes.count]);
  }
  return numbers;
}

let failed = 0;
for (const testCase of CASES) {
  const numbers = JSON.stringify(count(testCase));
  const isSame = numbers === JSON.stringify(testCase.expected);
  console.log(`${isSame ? 'ok    ' : 'FAILED'} ${testCase.name}, seed ${testCase.seed}`);
  if (!isSame) {
    failed += 1;
    console.log(`       expected ${JSON.stringify(testCase.expected)}`);
    console.log(`       now      ${numbers}`);
  }
}
process.exitCode = failed > 0 ? 1 : 0;
