/**
 * The app's names and permission texts are translated for iOS (app.json → locales). Expo also
 * writes them into Android's Arabic and English string files, and Android's release check
 * (lint) then fails the build with "ExtraTranslation": they have no default-language copy.
 * Those strings are only used by iOS, so this tells Android's check to ignore that one rule.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// snapspotter: lint ExtraTranslation';

module.exports = function withAndroidLintFix(config) {
  return withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes(MARK)) {
      c.modResults.contents = c.modResults.contents.replace(
        /\nandroid\s*\{/,
        (m) => `${m}\n    ${MARK}\n    lint {\n        disable += 'ExtraTranslation'\n    }`,
      );
    }
    return c;
  });
};
