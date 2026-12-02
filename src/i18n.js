// -----------------------------------------------------------------------------
// Every text shown to the user, in English and French. `{name}` placeholders
// are filled by `t`. No text carries a key, a secret or the spoken text.
// -----------------------------------------------------------------------------

export const ALL_TEXTS = {
  // Status (Configuration screen).
  not_configured: {
    en: 'Enter the API key of your VoiceRSS account.',
    fr: 'Saisissez la clé d’API de votre compte VoiceRSS.',
  },
  key_invalid: {
    en: 'The API key is not valid (16 to 64 letters and digits, no space).',
    fr: 'La clé d’API n’est pas valide (16 à 64 lettres et chiffres, sans espace).',
  },
  voice_invalid: { en: 'Unknown voice.', fr: 'Voix inconnue.' },
  language_invalid: { en: 'Unknown default language.', fr: 'Langue par défaut inconnue.' },
  rate_invalid: {
    en: 'The speaking rate must be a whole number from -10 to 10.',
    fr: 'Le débit de parole doit être un nombre entier de -10 à 10.',
  },
  limit_invalid: {
    en: 'The daily limit must be a whole number between 1 and 1,000,000 requests.',
    fr: 'La limite quotidienne doit être un nombre entier de 1 à 1 000 000 requêtes.',
  },
  config_unread: {
    en: 'The configuration could not be read from Gladys yet; trying again.',
    fr: 'La configuration n’a pas encore pu être lue depuis Gladys ; nouvel essai en cours.',
  },
  ready: {
    en: 'Ready. The key is checked by VoiceRSS at the first announcement or with the Test button.',
    fr: 'Prêt. La clé est vérifiée par VoiceRSS à la première annonce ou avec le bouton Tester.',
  },
  not_persisted: {
    en: 'Ready, but the daily counter is not saved (/data unread, read-only or slow): the limit is only guaranteed until the next restart.',
    fr: 'Prêt, mais le compteur quotidien n’est pas enregistré (/data non lu, en lecture seule ou lent) : le plafond n’est garanti que jusqu’au prochain redémarrage.',
  },
  working: {
    en: 'VoiceRSS answered (voices {voice}).',
    fr: 'VoiceRSS a répondu (voix {voice}).',
  },
  refused: {
    en: 'VoiceRSS refused this API key (unknown key or inactive account). Nothing is sent with it until the key changes or the Test button succeeds.',
    fr: 'VoiceRSS a refusé cette clé d’API (clé inconnue ou compte inactif). Plus rien n’est envoyé avec elle tant que la clé ne change pas, ou que le bouton Tester ne réussit pas.',
  },
  denied: {
    en: 'VoiceRSS denied the request ({detail}). The key itself is not taken as refused.',
    fr: 'VoiceRSS a refusé la requête ({detail}). La clé elle-même n’est pas tenue pour refusée.',
  },
  quota: {
    en: 'VoiceRSS says the daily requests of the plan are used up, or the subscription expired: no request before {time} (UTC).',
    fr: 'VoiceRSS indique que les requêtes quotidiennes de l’offre sont épuisées, ou que l’abonnement a expiré : aucune requête avant {time} (UTC).',
  },
  paused: {
    en: 'VoiceRSS asked to slow down or failed: no request before {time} (UTC).',
    fr: 'VoiceRSS a demandé de ralentir ou a échoué : aucune requête avant {time} (UTC).',
  },
  invalid: {
    en: 'VoiceRSS refused the request ({detail}).',
    fr: 'VoiceRSS a refusé la requête ({detail}).',
  },
  timeout: {
    en: 'VoiceRSS did not answer in time.',
    fr: 'VoiceRSS n’a pas répondu à temps.',
  },
  network: {
    en: 'VoiceRSS could not be reached, or the connection was cut (network).',
    fr: 'VoiceRSS est injoignable, ou la connexion a été coupée (réseau).',
  },
  bad_answer: {
    en: 'VoiceRSS sent an answer that is not an MP3 clip.',
    fr: 'VoiceRSS a envoyé une réponse qui n’est pas un clip MP3.',
  },
  too_large: {
    en: 'The clip is larger than the 5 MB Gladys accepts.',
    fr: 'Le clip dépasse les 5 Mo acceptés par Gladys.',
  },
  limit_reached: {
    en: 'The daily limit of {limit} requests is reached ({used} sent today, UTC): nothing more is sent before tomorrow (UTC) or a higher limit.',
    fr: 'La limite quotidienne de {limit} requêtes est atteinte ({used} envoyées aujourd’hui, UTC) : plus rien n’est envoyé avant demain (UTC) ou une limite plus haute.',
  },
  busy: {
    en: 'Too many announcements at once: this one was not sent.',
    fr: 'Trop d’annonces à la fois : celle-ci n’a pas été envoyée.',
  },
  empty_text: {
    en: 'Nothing to say: the text is empty.',
    fr: 'Rien à dire : le texte est vide.',
  },
  stopped: {
    en: 'The integration is stopping.',
    fr: 'L’intégration s’arrête.',
  },
  // The Test button.
  test_ok: {
    en: 'VoiceRSS answered: voice {voice}, {size} KB of MP3 in {ms} ms. Nothing is played here: try a “Play a notification” scene action.',
    fr: 'VoiceRSS a répondu : voix {voice}, {size} Ko de MP3 en {ms} ms. Rien n’est joué ici : essayez l’action de scène « Jouer une notification ».',
  },
  test_sentence: {
    en: 'Hello, this is VoiceRSS speaking for Gladys.',
    fr: 'Bonjour, ici VoiceRSS qui parle pour Gladys.',
  },
  test_sentence_de: {
    en: 'Hallo, hier spricht VoiceRSS für Gladys.',
    fr: 'Hallo, hier spricht VoiceRSS für Gladys.',
  },
};

/** The text of `key` in `lang` ('fr' or English), placeholders filled. */
export function t(key, lang = 'en', vars = {}) {
  const entry = ALL_TEXTS[key] ?? ALL_TEXTS.network;
  const text = lang === 'fr' ? entry.fr : entry.en;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

/** Both languages, for setConnectionStatus and the action results. */
export function both(key, vars = {}) {
  return { en: t(key, 'en', vars), fr: t(key, 'fr', vars) };
}
