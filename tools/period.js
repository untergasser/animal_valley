#!/usr/bin/env node
/*
 * Measures the period of the cycles, the delay between hares and lynxes, and causes of death.
 *
 *     npm run period -- 6 trapping=0.003
 *
 * First the number of runs of 40 minutes, then settings from DEFAULTS in model.js.
 */
'use strict';

const { Model, STEP_TIME } = require('../model.js');
const { readSettings } = require('./read_settings.js');

const DURATION = 40 * 60;     // seconds of the model
const STEPS_PER_READING = 20;
const READING_TIME = STEPS_PER_READING * STEP_TIME;
const FIRST_SEED = 100;
const SMOOTHING = 6;          // readings before and after each one
const FIRST_READING = 60;     // the first 2 minutes are restless and do not count

const mean = (numbers) => numbers.reduce((sum, number) => sum + number, 0) / numbers.length;

/** Every reading becomes the mean of its neighborhood, so that small peaks disappear. */
function smooth(readings) {
  return readings.map((reading, i) => {
    return mean(readings.slice(Math.max(0, i - SMOOTHING), i + SMOOTHING + 1));
  });
}

/** The peaks: the highest reading of each time above the mean. */
function findPeaks(readings) {
  const average = mean(readings);
  const peaks = [];
  let highest = null;         // of the current time above the mean
  for (let i = FIRST_READING; i < readings.length; i += 1) {
    if (readings[i] > average * 1.15) {
      if (highest === null || readings[i] > readings[highest]) {
        highest = i;
      }
    } else if (highest !== null && readings[i] < average * 0.75) {
      peaks.push(highest);
      highest = null;
    }
  }
  return peaks;
}

/** Median and spread of some durations, which are counted in readings. */
function describe(durations) {
  if (durations.length === 0) {
    return 'no clear peaks';
  }
  const sorted = [...durations].sort((a, b) => a - b);
  // The duration in seconds below which this share of all durations lies
  const at = (share) => Math.round(sorted[Math.floor(sorted.length * share)] * READING_TIME);
  return `median ${at(0.5)} s, 10 to 90 %: ${at(0.1)} to ${at(0.9)} s (n=${durations.length})`;
}

function main() {
  const [runsText = '6', ...words] = process.argv.slice(2);
  const runs = Number(runsText);
  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error('First comes the number of runs: npm run period -- 6 trapping=0.003');
  }
  const changes = readSettings(words);
  const periods = [];
  const delays = [];
  const deaths = { eaten: 0, haresStarved: 0, lynxesStarved: 0 };
  let mostAnimals = 0;

  for (let run = 0; run < runs; run += 1) {
    const model = new Model(changes, FIRST_SEED + run);
    const hares = [];
    const lynxes = [];
    while (model.time < DURATION) {
      model.step();
      mostAnimals = Math.max(mostAnimals, model.hares.count + model.lynxes.count);
      if (model.steps % STEPS_PER_READING === 0) {
        hares.push(model.hares.count);
        lynxes.push(model.lynxes.count);
      }
    }
    for (const cause of Object.keys(deaths)) {
      deaths[cause] += model.deaths[cause];
    }

    const harePeaks = findPeaks(smooth(hares));
    const lynxPeaks = findPeaks(smooth(lynxes));
    for (let i = 1; i < harePeaks.length; i += 1) {
      periods.push(harePeaks[i] - harePeaks[i - 1]);
    }
    for (const harePeak of harePeaks) {
      const nextLynxPeak = lynxPeaks.find((lynxPeak) => lynxPeak > harePeak);
      if (nextLynxPeak !== undefined) {
        delays.push(nextLynxPeak - harePeak);
      }
    }
  }

  const perMinute = (number) => Math.round((number * 60) / DURATION / runs);
  console.log('Period of the hares:        ', describe(periods));
  console.log('Lynx peak after hare peak:  ', describe(delays));
  console.log('Most animals at one time:   ', mostAnimals);
  console.log(`Deaths per minute:           eaten ${perMinute(deaths.eaten)}, `
    + `hares starved ${perMinute(deaths.haresStarved)}, `
    + `lynxes starved ${perMinute(deaths.lynxesStarved)}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
