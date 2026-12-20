#!/usr/bin/env node
/*
 * Computing time per step for a fixed number of animals, without drawing:
 *
 *     npm run speed
 */
'use strict';

const { Model } = require('../model.js');

const NUMBERS = [500, 500, 1000, 2000, 4000, 8000];           // the first one is the warm-up
const WARM_UP_STEPS = 100;
const STEPS = 300;

for (const number of NUMBERS) {
  const hares = number * 0.95;
  const lynxes = number * 0.05;
  const model = new Model({ haresAtStart: hares, lynxesAtStart: lynxes });
  let time = 0;
  for (let step = 0; step < WARM_UP_STEPS + STEPS; step += 1) {
    // New animals for those that have died
    model.addManyAnimals(model.hares, hares - model.hares.count, 60);
    model.addManyAnimals(model.lynxes, lynxes - model.lynxes.count, 60);
    const start = performance.now();
    model.step();
    if (step >= WARM_UP_STEPS) {
      time += performance.now() - start;
    }
  }
  console.log(String(number).padStart(6), 'animals', (time / STEPS).toFixed(2), 'ms per step');
}
