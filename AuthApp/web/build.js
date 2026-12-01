// Rebuilds web/bundle.js (only needed if you change the app code). Needs: npm i esbuild react react-dom
const path = require('path');
require('esbuild').build({
  entryPoints: [path.join(__dirname, 'entry.js')],
  outfile: path.join(__dirname, 'bundle.js'),
  bundle: true,
  minify: true,
  nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
  jsx: 'transform',
  loader: { '.js': 'jsx' },
  alias: {
    'react-native': path.join(__dirname, 'react-native-shim.js'),
    '@react-navigation/native': path.join(__dirname, 'react-navigation-shim.js'),
    '@react-navigation/native-stack': path.join(__dirname, 'react-navigation-shim.js'),
  },
  resolveExtensions: ['.web.js', '.js'],
  define: { 'process.env.NODE_ENV': '"production"' },
}).catch(() => process.exit(1));
