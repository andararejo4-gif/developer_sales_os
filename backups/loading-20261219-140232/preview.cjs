const fs=require('fs'),path=require('path'),os=require('os');
const dir=path.join(os.tmpdir(),'devos-loader-20261219');
fs.mkdirSync(dir,{recursive:true});
const html=fs.readFileSync('dist/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]+>/g,tag=>tag.includes('rel="stylesheet"')?'<style>'+fs.readFileSync('dist'+tag.match(/href="([^"]+)"/)[1],'utf8')+'</style>':'').replace('hidden data-boot','').replace('</head>','<style>#workspace-loader *{animation:none!important}</style></head>');
fs.writeFileSync(path.join(dir,'mobile.html'),html.replace('class="notranslate"','class="notranslate dark"'));
fs.writeFileSync(path.join(dir,'desktop.html'),html);
console.log(dir);
