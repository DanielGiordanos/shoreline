/* Pravix Command Center · the settings it can change (cc1, Dec 8 2026; cc2 added hospital, top bar and announcement;
   cc3 added what each role can open).
   One entry per setting. An app reads a setting by its id with its own built-in value as the fallback
   (pvxConfig.get(id, builtIn) in assets/pvx-config.js), so a setting that was never published changes nothing.

     id       the setting's address in the live settings: lower-case words joined by dots ("hospital.name")
     area     the heading it sits under in Settings
     label    its name, as the owner reads it
     help     one or two sentences: what it changes and where
     type     'text'    one line; `max` characters
              'image'   a logo. The Command Center redraws it as a PNG no taller than 232 px; `surface` ('dark' or
                        'light') is the bar it is shown on. Staged as {data, w, h}; published as {asset, w, h}, the
                        picture itself stored once under the SHA-256 of its content.
              'navbar'  the top bar: {order: [ids], more: [ids]}. `apps` lists every app link the bar can hold.
              'banner'  the announcement: {text, tone: 'info' | 'warning' | 'critical', until?: ISO time}
              'roles'   what each role can open: {role: {care, admit, program}} with a yes or no for each. It has no
                        row in Settings (`hidden`): the Roles tab edits it, and writes the same three answers onto each
                        person's staff record, which is what the database rules read. `template` is where the Roles tab
                        starts; unset means roles aren't turned on and every staff account opens what it always did.
     builtin  what the apps do when the setting isn't published. Shown beside "Built-in"; never written anywhere.

   WHO CAN READ A SETTING is decided by the first word of its id, and enforced by the database rules:
     hospital.…  and  nav.…   are also copied to a public document (pvx_public/{hospital}) that needs no sign-in,
                              because the sign-in screen, client check-in, the family tracker and Yakuri show them.
                              Put nothing under these two words that a stranger may not see.
     everything else          is read by signed-in staff of the hospital only.
   assets/pvx-apply.js is the file that puts these settings on a page. */
window.ccSettings = [
  {
    id: 'hospital.name', area: 'Hospital', label: 'Short name',
    help: 'What the hospital is called for short. It is the text behind the logo in every top bar, read aloud by screen readers.',
    type: 'text', max: 60, builtin: 'VCA Shoreline'
  },
  {
    id: 'hospital.full_name', area: 'Hospital', label: 'Full name',
    help: 'The first line of the footer in every app, and on the family tracker.',
    type: 'text', max: 120, builtin: 'VCA Shoreline Veterinary Referral & Emergency Center'
  },
  {
    id: 'hospital.address', area: 'Hospital', label: 'Address',
    help: 'The second line of the footer, before “Managed by”.',
    type: 'text', max: 160, builtin: '895 Bridgeport Avenue, Shelton, CT 06484'
  },
  {
    id: 'hospital.logo_dark', area: 'Hospital', label: 'Logo for dark bars',
    help: 'Shown in the top bar in the dark appearance, on client check-in and on the family tracker. Use a logo with light lettering and a clear background. PNG, SVG, JPEG or WebP.',
    type: 'image', surface: 'dark', builtinSrc: '/assets/img/logo-dark.png'
  },
  {
    id: 'hospital.logo_light', area: 'Hospital', label: 'Logo for light bars',
    help: 'Shown in the top bar in the light appearance. Use a logo with dark lettering and a clear background. If you publish only one logo, it is used on both.',
    type: 'image', surface: 'light', builtinSrc: '/assets/img/logo-light.png'
  },
  {
    id: 'nav.bar', area: 'Top bar', label: 'App order and More menu',
    help: 'The order of the app links in every app’s top bar, and which ones are kept in More. Drag a row by its handle, or use the arrows. The app someone is in always stays in the bar, and links that don’t fit a narrow screen move into More by themselves.',
    type: 'navbar',
    apps: [
      { id: 'navDirectory', label: 'Directory' }, { id: 'navAssets', label: 'Assets' }, { id: 'navCurriculum', label: 'Curriculum' },
      { id: 'navSchedule', label: 'Schedule' }, { id: 'navFlow', label: 'Flow' }, { id: 'navUltrasound', label: 'Ultrasound' },
      { id: 'navTreatment', label: 'Treatment' }, { id: 'navRounds', label: 'Rounds' }, { id: 'navOR', label: 'OR' },
      { id: 'navAnesia', label: 'Anesia' }, { id: 'navYakuri', label: 'Yakuri' },
      { id: 'navGrid', label: 'Grid', note: 'only for accounts that may open it' }, { id: 'navForms', label: 'Forms', note: 'only for accounts that may open it' }
    ],
    builtin: {
      order: ['navDirectory', 'navAssets', 'navCurriculum', 'navSchedule', 'navFlow', 'navUltrasound', 'navTreatment', 'navRounds', 'navOR', 'navAnesia', 'navYakuri', 'navGrid', 'navForms'],
      more: ['navGrid', 'navDirectory', 'navAssets', 'navUltrasound', 'navAnesia']
    }
  },
  {
    id: 'announce.banner', area: 'Announcement', label: 'Announcement',
    help: 'One line under the top bar of the staff apps, for signed-in staff only. Yakuri, Kura, Grid and Forms don’t show it yet. It never shows on check-in, the tracker or a sign-in screen.',
    type: 'banner', max: 200
  },
  {
    id: 'access.roles', area: 'Roles', label: 'What each role can open', hidden: true,
    help: 'Edited in Roles. Turning it on writes each person’s answers onto their staff record; the database refuses what a record doesn’t allow.',
    type: 'roles',
    roles: [
      { id: 'admin', label: 'Admin' }, { id: 'management', label: 'Management' }, { id: 'doctor', label: 'Doctor' },
      { id: 'intern', label: 'Intern' }, { id: 'liaison', label: 'Liaison' }, { id: 'technician', label: 'Technician' },
      { id: 'staff', label: 'Staff' }
    ],
    caps: [
      { id: 'care', label: 'Patient care apps', short: 'patient care', help: 'Flow, Rounds, Ultrasound, OR, Treatment, Anesia and Forms. They share the same patients, so they open or close together.' },
      { id: 'admit', label: 'Admit patients', short: 'admitting', help: 'Move a patient to Admitted, or add one as a direct admit. Needs the patient care apps.' },
      { id: 'program', label: 'Graduate program', short: 'the program', help: 'Curriculum, Assets, Calendar, Interns and Mentors. Intern reviews stay open to everyone who reviews.' }
    ],
    template: {
      admin: { care: true, admit: true, program: true }, management: { care: true, admit: true, program: true },
      doctor: { care: true, admit: true, program: true }, intern: { care: true, admit: true, program: true },
      liaison: { care: true, admit: true, program: true }, technician: { care: true, admit: false, program: true },
      staff: { care: true, admit: false, program: true }
    }
  },
  {
    id: 'system.test_note', area: 'Foundation', label: 'Test note',
    help: 'A note that no app shows. Use it to try staging, preview, publishing and undo.',
    type: 'text', max: 120
  }
];
