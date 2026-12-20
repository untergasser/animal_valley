#!/usr/bin/env node
/*
 * Measures the period of the cycles, the delay between hares and lynxes, and causes of death.
 *
 *     npm run period -- 6 trapping=0.001
 *
 * First the number of runs of 100 years, then settings from DEFAULTS in model.js.
 */
'use strict';

const { Model } = require('../model.js');
const { readSettings } = require('./read_settings.js');

const YEARS = 100;
const READING_EVERY = 30;     // days
const FIRST_SEED = 100;
const SMOOTHING = 12;         // readings before and after each one
const FIRST_READING = 60;     // the first 5 years are restless and do not count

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
    if (readings[i] > average * 1.1) {
      if (highest === null || readings[i] > readings[highest]) {
        highest = i;
      }
    } else if (highest !== null && readings[i] < average * 0.95) {
      peaks.push(highest);
      highest = null;
    }
  }
  return peaks;
}

const inYears = (readings) => (readings * READING_EVERY) / 365;

function describe(years) {
  if (years.length === 0) {
    return 'no clear peaks';
  }
  const sorted = [...years].sort((a, b) => a - b);
  const at = (share) => sorted[Math.floor(sorted.length * share)].toFixed(1);
  return `median ${at(0.5)} years, 10 to 90 %: ${at(0.1)} to ${at(0.9)} (n=${years.length})`;
}

function main() {
  const [runsText = '6', ...words] = process.argv.slice(2);
  const runs = Number(runsText);
  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error('First comes the number of runs: npm run period -- 6 trapping=0.001');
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
    while (model.day < YEARS * 365) {
      model.step();
      mostAnimals = Math.max(mostAnimals, model.hares.count + model.lynxes.count);
      if (model.day % READING_EVERY === 0) {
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
      periods.push(inYears(harePeaks[i] - harePeaks[i - 1]));
    }
    for (const harePeak of harePeaks) {
      const nextLynxPeak = lynxPeaks.find((lynxPeak) => lynxPeak > harePeak);
      if (nextLynxPeak !== undefined) {
        delays.push(inYears(nextLynxPeak - harePeak));
      }
    }
  }

  const perYear = (number) => Math.round(number / YEARS / runs);
  console.log('Period of the hares:        ', describe(periods));
  console.log('Lynx peak after hare peak:  ', describe(delays));
  console.log('Most animals at one time:   ', mostAnimals);
  console.log(`Deaths per year:             eaten ${perYear(deaths.eaten)}, `
    + `hares starved ${perYear(deaths.haresStarved)}, `
    + `lynxes starved ${perYear(deaths.lynxesStarved)}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
