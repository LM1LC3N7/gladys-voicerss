# Third-party notices

## Gladys integration SDK

`@gladysassistant/integration-sdk` (Apache-2.0) is installed from npm and
shipped in the Docker image under `node_modules/` with its own license file.

## VoiceRSS

"VoiceRSS" / "Voice RSS" is the name of the text-to-speech service this
integration talks to, used only to name it. No VoiceRSS code is used (none
is published for this API): the integration calls the public VoiceRSS API
(`https://www.voicerss.org/api/`) with Node's built-in `fetch`. The language
and voice lists of `src/constants.js` follow that public documentation.
VoiceRSS and its logo are trademarks of their respective owner. This integration is unofficial and is not affiliated with, endorsed or sponsored by VoiceRSS.

No code was taken from the older Gladys 3 module `GSmurf/gladys-voicerss`
(2017): this integration was written from the Gladys template.
