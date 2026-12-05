const fs = require('fs');
const path = require('path');
const JavaScriptObfuscator = require('javascript-obfuscator');

const ROOT_DIR = __dirname;
const DIST_DIR = path.join(ROOT_DIR, 'dist');

// コピーから除外するディレクトリ・ファイル
const IGNORED_PATHS = [
  'node_modules',
  '.git',
  'dist',
  'package.json',
  'package-lock.json',
  'build.js',
  '.gitignore',
  'generate_all_bgm.py',
  'generate_bgm.py'
];

// ディレクトリを再帰的にコピー
function copyDirSync(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    if (IGNORED_PATHS.includes(entry.name)) {
      continue;
    }

    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 簡易開発者ツール抑止コード（右クリック・F12等のブロック）
const DEVTOOLS_GUARD = `
// Anti-DevTools / Source Protection Guard
(function(){
  try {
    document.addEventListener('contextmenu', function(e){ e.preventDefault(); }, false);
    document.addEventListener('keydown', function(e){
      // F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C, Ctrl+U
      if (
        e.keyCode === 123 ||
        (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 67)) ||
        (e.ctrlKey && e.keyCode === 85)
      ) {
        e.preventDefault();
        return false;
      }
    }, false);
  } catch(err){}
})();
`;

async function build() {
  console.log('🚀 Starting build & obfuscation process...');

  // 1. dist ディレクトリの初期化
  if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // 2. ファイルを dist にコピー
  console.log('📦 Copying assets and files to dist/...');
  copyDirSync(ROOT_DIR, DIST_DIR);

  // 3. HTML ファイルへの保護スクリプト注入（右クリック・F12等のブロック）
  const htmlFiles = [
    path.join(DIST_DIR, 'index.html'),
    path.join(DIST_DIR, 'game', 'index.html'),
    path.join(DIST_DIR, 'game', 'tutorial.html')
  ];

  const htmlGuardTag = `<script>${DEVTOOLS_GUARD}<\/script>`;

  for (const htmlFile of htmlFiles) {
    if (fs.existsSync(htmlFile)) {
      let content = fs.readFileSync(htmlFile, 'utf8');
      if (content.includes('<head>')) {
        content = content.replace('<head>', `<head>\n  ${htmlGuardTag}`);
      } else {
        content = htmlGuardTag + '\n' + content;
      }
      fs.writeFileSync(htmlFile, content, 'utf8');
      console.log(`🛡️  Injected security guard into: ${path.relative(ROOT_DIR, htmlFile)}`);
    }
  }

  // 4. JavaScript ファイルの難読化
  const targetJsFiles = [
    path.join(DIST_DIR, 'game', 'script.js')
  ];

  for (const jsFile of targetJsFiles) {
    if (fs.existsSync(jsFile)) {
      console.log(`🔒 Obfuscating: ${path.relative(ROOT_DIR, jsFile)}`);
      const originalCode = fs.readFileSync(jsFile, 'utf8');

      const obfuscationResult = JavaScriptObfuscator.obfuscate(DEVTOOLS_GUARD + '\n' + originalCode, {
        compact: true,
        controlFlowFlattening: true,
        controlFlowFlatteningThreshold: 0.75,
        numbersToExpressions: true,
        simplify: true,
        stringArray: true,
        stringArrayEncoding: ['base64'],
        stringArrayThreshold: 0.75,
        splitStrings: true,
        splitStringsChunkLength: 10,
        identifierNamesGenerator: 'hexadecimal',
        renameGlobals: false // グローバル関数との互換性を維持
      });

      fs.writeFileSync(jsFile, obfuscationResult.getObfuscatedCode(), 'utf8');
      console.log(`✅ Obfuscated ${path.relative(ROOT_DIR, jsFile)} successfully.`);
    }
  }

  console.log('✨ Build complete! Output folder: dist/');
}

build().catch(err => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
