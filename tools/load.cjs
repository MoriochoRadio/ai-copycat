// Node에서 게임 코드를 그대로 불러옵니다.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['src/part.js', 'data/base.js', 'src/track.js', 'src/car.js', 'src/driver.js', 'src/brain.js', 'src/style.js', 'data/arena.js', 'src/duel.js', 'src/worker.js']) { const p = path.join(__dirname, '..', f); if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: f }); }
module.exports = globalThis.CC;
