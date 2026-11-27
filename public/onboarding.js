const platforms = [
  [
    'iPhone and iPad',
    'Safari',
    [
      'Open Parc Picks in Safari and tap Share. On some layouts, open the page menu first.',
      'Choose Add to Home Screen. If Open as Web App appears, turn it on.',
      'Tap Add.',
    ],
  ],
  [
    'Android',
    'Chrome',
    [
      'Open Parc Picks in Chrome and tap the three-dot menu.',
      'Choose Add to Home screen, then Install if it’s offered.',
    ],
  ],
  [
    'Windows',
    'Microsoft Edge',
    [
      'Open Parc Picks in Edge and look for the install icon in the address bar.',
      'You can also open the Edge menu and look for Apps, then choose Install this site as an app.',
    ],
  ],
  [
    'Mac',
    'Safari',
    [
      'Open Parc Picks in Safari on macOS Sonoma or later.',
      'Choose Share, then Add to Dock. Click Add.',
    ],
  ],
  [
    'Chromebook, Linux and other computers',
    'Chrome',
    [
      'Open Parc Picks in Chrome and look for the install icon in the address bar.',
      'You can also open the Chrome menu and choose Cast, save, and share, then Install page as app.',
    ],
  ],
];

export function nameField(value = '') {
  const safe = value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  return (
    '<label class="block">What should we call you?' +
    '<input name="name" autocomplete="given-name" autocapitalize="words" maxlength="40" value="' +
    safe +
    '"></label>'
  );
}

export function installGuide({ firstRun, button }) {
  const platformsHtml = platforms
    .map(
      ([name, browser, steps]) =>
        '<details name="install-device"><summary>' +
        name +
        ' <span>' +
        browser +
        '</span></summary><ol>' +
        steps.map((step) => '<li>' + step + '</li>').join('') +
        '</ol></details>',
    )
    .join('');
  return (
    '<h1>Install Parc Picks</h1><p>Choose your device for installation steps, or continue in your browser.</p>' +
    '<div class="install-devices">' +
    platformsHtml +
    '</div>' +
    (firstRun ? button('Continue to Parc Picks', 'finish-onboarding', true) : '')
  );
}
