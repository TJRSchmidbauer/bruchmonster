// Baut das SCORM-1.2-Paket für die Lernplattform: dist/scorm/ und docs/lernplattform/bruchmonster-lernbericht-scorm.zip.
// Aufruf: node scripts/build-scorm.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist/scorm');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const bundle = await build({ entryPoints: [join(root, 'src/scorm/main.js')], bundle: true, format: 'iife', write: false, charset: 'utf8' });
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync(join(root, 'src/styles.css'), 'utf8').replace(/<\/style/gi, '<\\/style');
const extra = `
body { margin: 0; padding: 16px; }
#app { max-width: 42rem; margin: 0 auto; display: grid; gap: 12px; }
#app textarea { width: 100%; box-sizing: border-box; padding: 10px; font: inherit; border: 3px solid var(--ink); border-radius: 12px; }
#app h2, #app h3 { margin: 12px 0 4px; }
#app ul { margin: 4px 0; padding-left: 1.2em; }
#app label { font-weight: 700; }
#app .ok { background: #D9F5E6; padding: 10px 14px; border-radius: 12px; font-weight: 700; }
#app .warn { background: #FFE3E3; padding: 10px 14px; border-radius: 12px; font-weight: 700; }
`;
const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bruchmonster: Lernbericht</title>
<style>${css}${extra}</style>
</head>
<body>
<div id="app"></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync(join(out, 'index.html'), html);

writeFileSync(join(out, 'imsmanifest.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="bruchmonster-lernbericht" version="1.0"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="org1">
    <organization identifier="org1">
      <title>Bruchmonster: Lernbericht</title>
      <item identifier="item1" identifierref="res1">
        <title>Lernbericht abgeben</title>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="res1" type="webcontent" adlcp:scormtype="sco" href="index.html">
      <file href="index.html"/>
    </resource>
  </resources>
</manifest>
`);

// Zip mit festen Zeitstempeln, damit das Paket bei gleichem Inhalt gleich bleibt.
const zip = join(root, 'docs/lernplattform/bruchmonster-lernbericht-scorm.zip');
mkdirSync(dirname(zip), { recursive: true });
rmSync(zip, { force: true });
execFileSync('python3', ['-c', `
import zipfile, sys
z = zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED)
for name in ['imsmanifest.xml', 'index.html']:
    info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_DEFLATED
    info.external_attr = 0o644 << 16
    z.writestr(info, open(sys.argv[2] + '/' + name, 'rb').read())
z.close()
`, zip, out]);
console.log('geschrieben:', zip);
