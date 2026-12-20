/*
 * Reads settings like size=50 from the command line, for stability.js and period.js.
 */
'use strict';

const { DEFAULTS } = require('../model.js');

/** ['size=50', 'trapping=0.001'] becomes { size: 50, trapping: 0.001 }. */
function readSettings(words) {
  const settings = {};
  for (const word of words) {
    const [name, value] = word.split('=');
    if (!(name in DEFAULTS)) {
      throw new Error(`Unknown setting ${name}. There are: ${Object.keys(DEFAULTS).join(', ')}`);
    }
    if (value === undefined || value === '' || Number.isNaN(Number(value))) {
      throw new Error(`No number: ${word}`);
    }
    settings[name] = Number(value);
  }
  return settings;
}

module.exports = { readSettings };
