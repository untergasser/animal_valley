#!/usr/bin/env node
/*
 * Computing time per day for a fixed number of animals, without drawing:
 *
 *     npm run speed
 */
'use strict';

const { Model } = require('../model.js');

const NUMBERS = [1000, 1000, 2000, 4000, 8000, 16000];        // the first one is the warm-up
const WARM_UP_DAYS = 100;
const DAYS = 200;

for (const number of NUMBERS) {
  const hares = number * 0.95;
  const lynxes = number * 0.05;
  const model = new Model({ haresAtStart: hares, lynxesAtStart: lynxes });
  let time = 0;
  for (let day = 0; day < WARM_UP_DAYS + DAYS; day += 1) {
    // New animals for those that have died
    model.addManyAnimals(model.hares, hares - model.hares.count, 900);
    model.addManyAnimals(model.lynxes, lynxes - model.lynxes.count, 1500);
    const start = performance.now();
    model.step();
    if (day >= WARM_UP_DAYS) {
      time += performance.now() - start;
    }
  }
  console.log(String(number).padStart(6), 'animals', (time / DAYS).toFixed(2), 'ms per day');
}
