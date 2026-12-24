import fs from 'node:fs';
import path from 'node:path';
import type { ConfigContext } from 'expo/config';
import appConfigFactory from '../../app.config';

const MOBILE_ROOT = path.resolve(__dirname, '../..');
const SOURCE_DIRS = [
  path.join(MOBILE_ROOT, 'app'),
  path.join(MOBILE_ROOT, 'src'),
];

function collectSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') {
        continue;
      }
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('CRELUNE Mobile — Stage 6.7 Static Security, Secret Leakage & Dual-Platform Config Audit', () => {
  const sourceFiles = SOURCE_DIRS.flatMap(collectSourceFiles);

  it('scans all mobile runtime source files and finds zero forbidden imports or server secrets', () => {
    expect(sourceFiles.length).toBeGreaterThan(15);

    const forbiddenImportPatterns = [
      /@crelune\/database/,
      /@prisma\/client/,
      /@aws-sdk\//,
      /react-native-webview/,
      /validateEnv\s*\(/,
    ];

    const forbiddenSecretPatterns = [
      /\bSESSION_SECRET\b/,
      /\bDATABASE_URL\b/,
      /\bDATABASE_URL_UNPOOLED\b/,
      /\bCRON_SECRET\b/,
      /\bAWS_SECRET_ACCESS_KEY\b/,
      /\bEXPO_ACCESS_TOKEN\b/,
      /cln_mob_rt_[a-f0-9]{16,}/,
      /cln_mob_at\.[A-Za-z0-9_-]{8,}\./,
    ];

    const forbiddenTokenLogging =
      /console\.(log|info|debug|warn|error)\([^)]*(accessToken|refreshToken|password|Authorization|Bearer)/i;
    const forbiddenQueryToken = /[?&](token|accessToken|refreshToken|auth)=/i;

    for (const file of sourceFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(MOBILE_ROOT, file);

      for (const pattern of forbiddenImportPatterns) {
        expect({ file: rel, match: pattern.test(content) }).toEqual({
          file: rel,
          match: false,
        });
      }

      for (const pattern of forbiddenSecretPatterns) {
        expect({ file: rel, match: pattern.test(content) }).toEqual({
          file: rel,
          match: false,
        });
      }

      expect({ file: rel, logsSecret: forbiddenTokenLogging.test(content) }).toEqual({
        file: rel,
        logsSecret: false,
      });

      expect({ file: rel, tokenInUrl: forbiddenQueryToken.test(content) }).toEqual({
        file: rel,
        tokenInUrl: false,
      });

      // Accessibility: never disable system font scaling
      expect({ file: rel, disablesFontScaling: /allowFontScaling\s*=\s*\{\s*false\s*\}/.test(content) }).toEqual({
        file: rel,
        disablesFontScaling: false,
      });

      // Private images must never use persistent disk cache
      expect({ file: rel, usesDiskCache: /cachePolicy\s*=\s*["']disk["']/.test(content) }).toEqual({
        file: rel,
        usesDiskCache: false,
      });
    }
  });

  it('verifies Android and iOS build configuration across development, preview, and production variants', () => {
    const origVariant = process.env.APP_VARIANT;
    const context = { config: {} } as ConfigContext;

    try {
      process.env.APP_VARIANT = 'development';
      const devCfg = appConfigFactory(context);
      expect(devCfg.android?.package).toBe('com.crelune.app.dev');
      expect(devCfg.ios?.bundleIdentifier).toBe('com.crelune.app.dev');
      expect(devCfg.scheme).toBe('crelune-dev');

      process.env.APP_VARIANT = 'preview';
      const previewCfg = appConfigFactory(context);
      expect(previewCfg.android?.package).toBe('com.crelune.app.preview');
      expect(previewCfg.ios?.bundleIdentifier).toBe('com.crelune.app.preview');
      expect(previewCfg.scheme).toBe('crelune-preview');

      process.env.APP_VARIANT = 'production';
      const prodCfg = appConfigFactory(context);
      expect(prodCfg.android?.package).toBe('com.crelune.app');
      expect(prodCfg.ios?.bundleIdentifier).toBe('com.crelune.app');
      expect(prodCfg.scheme).toBe('crelune');

      // Dual-platform iOS & Android security guardrails
      expect(prodCfg.ios?.supportsTablet).toBe(false);
      expect(prodCfg.ios?.infoPlist?.ITSAppUsesNonExemptEncryption).toBe(false);
      expect(typeof prodCfg.ios?.infoPlist?.NSCameraUsageDescription).toBe('string');
      expect(typeof prodCfg.ios?.infoPlist?.NSPhotoLibraryUsageDescription).toBe('string');
      expect(prodCfg.android?.blockedPermissions).toContain(
        'android.permission.READ_EXTERNAL_STORAGE'
      );
      expect(prodCfg.android?.blockedPermissions).toContain(
        'android.permission.WRITE_EXTERNAL_STORAGE'
      );
    } finally {
      if (origVariant === undefined) {
        delete process.env.APP_VARIANT;
      } else {
        process.env.APP_VARIANT = origVariant;
      }
    }
  });

  it('verifies Metro blockList prevents bundling server-only DB, Prisma, Web, and Agent workspaces', () => {
    const metroPath = path.join(MOBILE_ROOT, 'metro.config.js');
    const content = fs.readFileSync(metroPath, 'utf8');
    expect(content).toContain('database');
    expect(content).toContain('@prisma');
    expect(content).toContain('web');
    expect(content).toContain('agent');
  });
});
