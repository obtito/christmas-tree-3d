// Run with Node after changing any of the WebGL photos or frame textures.
const fs = require('node:fs');
const path = require('node:path');
const files = ['dance', 'keepsakes', 'lake'].map(name => 'winter-art/' + name + '.webp');
for (const style of ['steel','walnut']) {
    for (const map of ['color','normal','roughness']) files.push('frame-materials/' + style + '-' + map + '.webp');
}
const textures = Object.fromEntries(files.map(file => [
    file, 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '..', file)).toString('base64')
]));
fs.writeFileSync(path.join(__dirname, 'local-textures.js'), [
    '// Generated with node winter-art/build-local-textures.cjs for file:// only.',
    '(() => {',
    '    const textures = ' + JSON.stringify(textures, null, 4) + ';',
    '    THREE.DefaultLoadingManager.setURLModifier(url => textures[url] || url);',
    '})();', ''
].join('\n'));
