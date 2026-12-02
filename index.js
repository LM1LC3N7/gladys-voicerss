// -----------------------------------------------------------------------------
// Entry point: SDK wiring only. VoiceRssApp (src/app.js) registers its
// handlers BEFORE connect(); /data holds the daily count, the pause and the
// refused key (src/store.js); VoiceRSS is reached through src/voicerss.js.
//
// Environment variables provided by the Gladys supervisor, read by the SDK:
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { VoiceRssApp } from './src/app.js';
import { createSpeech } from './src/voicerss.js';
import { FileStore } from './src/store.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const gladys = new GladysIntegration();
const app = new VoiceRssApp({
  gladys,
  logger,
  store: new FileStore(),
  createSpeech,
  userAgent: `gladys-voicerss/${version} (+https://github.com/LM1LC3N7/gladys-voicerss)`,
});

gladys.handleShutdown(() => app.stop());

logger.info('Starting the VoiceRSS integration...');
app.start().catch((err) => {
  logger.error(`Initial connection failed (${err?.name ?? 'Error'})`);
  process.exit(1);
});
