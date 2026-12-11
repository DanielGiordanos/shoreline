/* Pravix Command Center · the settings it can change (cc1, Dec 8 2026).
   One entry per setting. An app reads a setting by its id with its own built-in value as the fallback
   (pvxConfig.get(id, builtIn) in assets/pvx-config.js), so a setting that was never published changes nothing.

     id     the setting's address in the live settings: lower-case words joined by dots ("hospital.name")
     area   the heading it sits under in Settings
     label  its name, as the owner reads it
     help   one or two sentences: what it changes and where
     type   'text' (one line; `max` characters). More types arrive with the settings that need them.

   The foundation ships one setting that no app shows, so staging, preview, publishing and undo can be tried end to
   end before the first real settings (hospital, navigation, brand) are added here. */
window.ccSettings = [
  {
    id: 'system.test_note',
    area: 'Foundation',
    label: 'Test note',
    help: 'A note that no app shows. Use it to try staging, preview, publishing and undo.',
    type: 'text',
    max: 120
  }
];
