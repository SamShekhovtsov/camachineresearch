const { copyFileSync, cpSync } = require('node:fs');

for (const file of ['index.html', 'styles.css']) {
  copyFileSync(file, 'dist/' + file);
}
cpSync('public', 'dist', { recursive: true });
cpSync('states', 'dist/states', { recursive: true });
