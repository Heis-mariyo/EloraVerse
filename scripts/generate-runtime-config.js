'use strict';

const fs = require('node:fs');
const path = require('node:path');

const configPath = path.join(__dirname, '..', 'public', 'runtime-config.json');
const config = {
  googleBooksApiKey: process.env.GOOGLE_BOOKS_API_KEY || ''
};

fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
