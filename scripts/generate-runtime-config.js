'use strict';

const fs = require('node:fs');
const path = require('node:path');

function readEnvLocalKey(envPath, keyName) {
  if (!fs.existsSync(envPath)) {
    return '';
  }

  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match || match[1] !== keyName) {
      continue;
    }

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }

    return value.trim();
  }

  return '';
}

const rootDir = path.join(__dirname, '..');
const envLocalPath = path.join(rootDir, '.env.local');
const configPath = path.join(rootDir, 'public', 'runtime-config.json');

const apiKey =
  (process.env.GOOGLE_BOOKS_API_KEY || '').trim() ||
  readEnvLocalKey(envLocalPath, 'GOOGLE_BOOKS_API_KEY');

const config = {
  googleBooksApiKey: apiKey
};

fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
