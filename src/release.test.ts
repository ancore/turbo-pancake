// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Guards the things that must agree for a release: the package name in all its places, and the version.
// A mistake here only shows up on a phone ("app not installed", a crash at start, or a refused update).
const read = (path: string) => readFileSync(path, 'utf8')
const match = (text: string, pattern: RegExp, what: string) => {
  const m = pattern.exec(text)
  if (!m) throw new Error(`cannot find ${what}`)
  return m[1]
}

const gradle = read('android/app/build.gradle')
const appId = match(read('capacitor.config.ts'), /appId:\s*'([^']+)'/, 'appId in capacitor.config.ts')

describe('the package name', () => {
  it('is a valid Android application ID', () => {
    expect(appId).toMatch(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/)
  })

  it('is the same in the Gradle file, in the namespace and in the strings', () => {
    expect(match(gradle, /applicationId\s+"([^"]+)"/, 'applicationId')).toBe(appId)
    expect(match(gradle, /namespace\s*=\s*"([^"]+)"/, 'namespace')).toBe(appId)
    const strings = read('android/app/src/main/res/values/strings.xml')
    expect(match(strings, /name="package_name">([^<]+)</, 'package_name')).toBe(appId)
    expect(match(strings, /name="custom_url_scheme">([^<]+)</, 'custom_url_scheme')).toBe(appId)
  })

  it('has its MainActivity in the matching folder and package', () => {
    const file = `android/app/src/main/java/${appId.replaceAll('.', '/')}/MainActivity.java`
    expect(existsSync(file), `${file} is missing`).toBe(true)
    expect(match(read(file), /^package\s+([\w.]+);/m, 'package line')).toBe(appId)
  })
})

describe('the version', () => {
  const version = JSON.parse(read('package.json')).version as string

  it('is three numbers', () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('is the same in package.json and as the versionName of the app', () => {
    expect(match(gradle, /versionName\s+"([^"]+)"/, 'versionName')).toBe(version)
  })

  it('has a whole-number versionCode of at least 1', () => {
    expect(Number(match(gradle, /versionCode\s+(\d+)/, 'versionCode'))).toBeGreaterThanOrEqual(1)
  })
})

describe('release hygiene', () => {
  it('keeps keys and passwords out of git', () => {
    const ignore = read('.gitignore')
    expect(ignore).toContain('*.jks')
    expect(ignore).toContain('*.p12')
    expect(ignore).toContain('.keys/')
    expect(ignore).toContain('android/keystore.properties')
  })

  it('has no leftover template test code that refers to another package', () => {
    expect(existsSync('android/app/src/test')).toBe(false)
    expect(existsSync('android/app/src/androidTest')).toBe(false)
  })
})

describe('free software only', () => {
  // People who avoid Google need an app without Google Play Services, ML Kit or Firebase.
  const google = /mlkit|ml-kit|play-services|firebase|com\.google\.android\.gms|com\.google\.gms|google-services/

  it('has no Google libraries in the app or its configuration', () => {
    const files = [
      'package.json',
      'android/build.gradle',
      'android/app/build.gradle',
      'android/variables.gradle',
      'android/app/capacitor.build.gradle',
      'android/capacitor.settings.gradle',
      'android/app/src/main/AndroidManifest.xml',
    ]
    for (const file of files) expect(read(file).toLowerCase(), file).not.toMatch(google)
  })

  it('has no Google libraries in any plugin that is built into the app', () => {
    const settings = read('android/capacitor.settings.gradle')
    const folders = [...settings.matchAll(/new File\('\.\.\/([^']+)'\)/g)].map((m) => m[1])
    expect(folders.length).toBeGreaterThan(0)
    for (const folder of folders) {
      const gradleFile = `${folder}/build.gradle`
      if (existsSync(gradleFile)) expect(read(gradleFile).toLowerCase(), gradleFile).not.toMatch(google)
    }
  })
})

describe('share target', () => {
  it('accepts shared text in the manifest and registers the plugin that hands it to the app', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml')
    expect(manifest).toContain('android.intent.action.SEND')
    expect(manifest).toContain('android:mimeType="text/plain"')
    expect(read('android/app/src/main/java/ch/cordsen/turbopancake/MainActivity.java')).toContain(
      'registerPlugin(ShareTargetPlugin.class)',
    )
    expect(read('android/app/src/main/java/ch/cordsen/turbopancake/ShareTargetPlugin.java')).toContain(
      '@CapacitorPlugin(name = "ShareTarget")',
    )
  })
})

describe('no network', () => {
  it('does not ask for the internet permission, in the app or in any built-in plugin', () => {
    expect(read('android/app/src/main/AndroidManifest.xml')).not.toContain('permission.INTERNET')
    const settings = read('android/capacitor.settings.gradle')
    const folders = [...settings.matchAll(/new File\('\.\.\/([^']+)'\)/g)].map((m) => m[1])
    for (const folder of folders) {
      const manifest = `${folder}/src/main/AndroidManifest.xml`
      if (existsSync(manifest)) expect(read(manifest), manifest).not.toContain('permission.INTERNET')
    }
  })
})

describe('about page', () => {
  it('links to the app website over https', () => {
    expect(read('src/lib/about.ts')).toContain("export const WEBSITE = 'https://turbopancake.cordsen.ch'")
  })
})

describe('license', () => {
  it('is GPL-3.0-or-later in package.json, with the license text in LICENSE', () => {
    expect(JSON.parse(read('package.json')).license).toBe('GPL-3.0-or-later')
    expect(read('LICENSE')).toContain('GNU GENERAL PUBLIC LICENSE')
    expect(read('LICENSE')).toContain('Version 3, 29 June 2007')
    expect(read('README.md')).toContain('GNU General Public License, version 3 or later')
  })
})

describe('license headers', () => {
  // Every source file of the app carries a short header, so its license is clear even when it is copied alone.
  const folders = ['src', 'scripts', 'android/app/src/main/java']
  const own = /\.(ts|svelte|css|mjs|sh|java)$/
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : own.test(e.name) ? [`${dir}/${e.name}`] : [],
    )

  it('is in every source file', () => {
    const files = folders.flatMap(walk)
    expect(files.length).toBeGreaterThan(50)
    for (const file of files) expect(read(file).slice(0, 300), file).toContain('SPDX-License-Identifier: GPL-3.0-or-later')
  })
})

describe('release workflow', () => {
  const workflow = read('.github/workflows/release.yml')

  it('takes the signing key only from repository secrets', () => {
    for (const name of ['KEYSTORE_BASE64', 'KEYSTORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD']) {
      expect(workflow).toContain(`secrets.${name}`)
    }
    // no password or key written into the file itself
    expect(workflow).not.toMatch(/(storePassword|keyPassword)=[^$\s"]/)
  })

  it('deletes the signing key again, also when the build fails', () => {
    expect(workflow).toMatch(/if: always\(\)\s+run: rm -f/)
  })
})

