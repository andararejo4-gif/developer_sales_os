const fs = require('fs');
const path = require('path');
const css = fs.readdirSync('dist/assets').find(name => /^index-.*\.css$/.test(name));
const source = fs.readFileSync(path.join('dist/assets', css), 'utf8');
const page = `<!doctype html><style>${source}</style><div class="se-role-theme"><section id="section" class="bg-white"></section><div id="card" class="rounded-2xl bg-white border border-warmborder"></div></div><pre id="result"></pre><script>
function shadows(){return ['section','card'].map(id=>getComputedStyle(document.getElementById(id)).boxShadow)}
const light=shadows();document.documentElement.classList.add('dark');const dark=shadows();
document.getElementById('result').textContent=JSON.stringify({light,dark,pass:light.every(x=>x.includes('0.94'))&&dark.every(x=>x.includes('0.06')&&!x.includes('0.94'))});
</script>`;
fs.writeFileSync(path.join(require('os').tmpdir(),'devos-dark-card-check.html'),page);
