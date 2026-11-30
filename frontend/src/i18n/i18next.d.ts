import 'i18next'
import type lt from './lt.json'

// Keys are checked against the Lithuanian file, so a typo or a missing key fails the build.
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof lt }
  }
}
