#!/usr/bin/env node
/*
 * How often do both species survive for 100 years?
 *
 *     npm run stability -- 20 size=50 haresAtStart=1000 lynxesAtStart=50
 *
 * First the number of runs, then settings from DEFAULTS in model.js. The runs are spread over
 * all cores of the computer. Needs Node.js 18.14 or newer; nothing to install.
 */
'use strict';

const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { Model } = require('../model.js');
const { readSettings } = require('./read_settings.js');

const DAYS = 100 * 365;
const SETTLING_DAYS = 10 * 365;         // the first years are restless and do not count
const FIRST_SEED = 100;

/** Mean, smallest and largest of many numbers, without storing them. */
class Summary {
  constructor() {
    this.count = 0;
    this.sum = 0;
    this.smallest = Infinity;
    this.largest = -Infinity;
  }

  add(number) {
    this.count += 1;
    this.sum += number;
    this.smallest = Math.min(this.smallest, number);
    this.largest = Math.max(this.largest, number);
  }

  result() {
    return { mean: this.sum / this.count, smallest: this.smallest, largest: this.largest };
  }
}

/** One run. It ends early when a species has died out and nobody can come over the pass. */
function simulate(seed, changes) {
  const model = new Model(changes, seed);
  const hares = new Summary();
  const lynxes = new Summary();
  while (model.day < DAYS) {
    model.step();
    const oneIsGone = model.hares.count === 0 || model.lynxes.count === 0;
    if (oneIsGone && model.settings.immigrants === 0) {
      return { survived: false, years: model.day / 365 };
    }
    if (model.day > SETTLING_DAYS) {
      hares.add(model.hares.count);
      lynxes.add(model.lynxes.count);
    }
  }
  return { survived: true, hares: hares.result(), lynxes: lynxes.result() };
}

/** Starts one worker per core. Each gets a new seed as soon as it has finished a run. */
function simulateAll(runs, changes) {
  return new Promise((resolve, reject) => {
    const results = [];
    let started = 0;
    const giveNext = (worker) => {
      if (started < runs) {
        worker.postMessage(FIRST_SEED + started);
        started += 1;
      } else {
        worker.terminate();
      }
    };
    for (let i = 0; i < Math.min(runs, os.availableParallelism()); i += 1) {
      const worker = new Worker(__filename, { workerData: changes });
      worker.on('error', reject);
      worker.on('message', (result) => {
        results.push(result);
        giveNext(worker);
        if (results.length === runs) {
          resolve(results);
        }
      });
      giveNext(worker);
    }
  });
}

/** The mean over all runs, rounded. */
function average(results, numberOf) {
  const sum = results.reduce((total, result) => total + numberOf(result), 0);
  return Math.round(sum / results.length);
}

function printSpecies(name, results, species) {
  const mean = average(results, (result) => result[species].mean);
  const smallest = average(results, (result) => result[species].smallest);
  const largest = average(results, (result) => result[species].largest);
  console.log(`${name}: mean ${mean}, minimum ${smallest}, maximum ${largest}`);
}

async function main() {
  const [runsText = '20', ...words] = process.argv.slice(2);
  const runs = Number(runsText);
  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error('First comes the number of runs: npm run stability -- 20 size=50');
  }
  const results = await simulateAll(runs, readSettings(words));
  const survived = results.filter((result) => result.survived);
  const extinct = results.filter((result) => !result.survived);

  console.log(`${survived.length} of ${runs} runs without extinction`);
  if (extinct.length > 0) {
    const years = average(extinct, (result) => result.years);
    console.log(`The others: extinct after ${years} years on average`);
  }
  if (survived.length > 0) {
    printSpecies('Hares', survived, 'hares');
    printSpecies('Lynxes', survived, 'lynxes');
    console.log('(without the first 10 years, only runs without extinction)');
  }
}

if (isMainThread) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
} else {
  parentPort.on('message', (seed) => parentPort.postMessage(simulate(seed, workerData)));
}
