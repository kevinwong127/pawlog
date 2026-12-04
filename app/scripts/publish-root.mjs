import fs from 'node:fs'
import path from 'node:path'

const dist = path.resolve('dist')
const root = path.resolve('..')

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(src, dest)
}

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html missing — vite build did not run')
  process.exit(1)
}

copyFile(path.join(dist, 'index.html'), path.join(root, 'index.html'))

for (const name of ['manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png']) {
  const src = path.join(dist, name)
  if (fs.existsSync(src)) copyFile(src, path.join(root, name))
}

const assets = path.join(dist, 'assets')
if (fs.existsSync(assets)) {
  for (const file of fs.readdirSync(assets)) {
    copyFile(path.join(assets, file), path.join(root, 'assets', file))
  }
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
if (!html.includes('assets/')) {
  console.error('published index.html has no built assets')
  process.exit(1)
}

console.log('Published GitHub Pages files to repo root (old hashed bundles left in place).')
