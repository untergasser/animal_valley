#!/usr/bin/env node
/*
 * Tests the model without a browser:
 *
 *     npm test
 *
 * Five runs of 6 minutes must give the same numbers of animals as before. So a change that is
 * only meant to tidy up the code cannot change the simulation unnoticed: a single random number
 * more or less is enough for other results. After a change of the model on purpose, copy the
 * new numbers from the output into CASES. Exit code 0 if all runs are the same.
 * Needs Node.js 18 or newer; nothing to install.
 */
'use strict';

const { Model } = require('../model.js');

const TIMES = [30, 120, 240, 360];      // seconds of the model

// expected: hares and lynxes at these times
const CASES = [
  {
    name: 'Defaults',
    seed: 1,
    changes: {},
    expected: [[985, 64], [1464, 266], [400, 108], [679, 49]],
  },
  {
    name: 'Defaults',
    seed: 5,
    changes: {},
    expected: [[896, 69], [1107, 267], [330, 91], [1278, 55]],
  },
  {
    name: 'Trapping',
    seed: 2,
    changes: { trapping: 0.003 },
    expected: [[860, 62], [1481, 178], [336, 110], [497, 19]],
  },
  {
    name: 'Small valley with immigrants',
    seed: 3,
    changes: { size: 150, haresAtStart: 100, lynxesAtStart: 4, immigrants: 4 },
    expected: [[301, 6], [561, 37], [107, 64], [286, 30]],
  },
  {
    name: 'No bushes, no immigrants',
    seed: 4,
    changes: { bushShare: 0, immigrants: 0 },
    expected: [[840, 66], [177, 301], [0, 0], [0, 0]],
  },
];

/** The numbers of hares and lynxes at the times in TIMES. */
function count({ seed, changes }) {
  const model = new Model(changes, seed);
  const numbers = [];
  for (const time of TIMES) {
    while (model.time < time) {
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
