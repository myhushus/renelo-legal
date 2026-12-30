// Local-only regression checks. Requires Playwright and an installed Chromium browser.
const {chromium}=require('playwright');
const fs=require('node:fs');
const http=require('node:http');
const pathModule=require('node:path');
const publicRoot=pathModule.resolve(__dirname,'../public');
const out=process.env.LEGAL_QA_DIR;
const liveBase=process.env.LEGAL_BASE_URL?.replace(/\/$/, '');
if(out)fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
 let file=pathModule.resolve(publicRoot,'.'+pathname);
 if(!file.startsWith(publicRoot+pathModule.sep)&&file!==publicRoot){res.writeHead(403);res.end();return;}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=pathModule.join(file,'index.html');
 if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8');
 fs.createReadStream(file).pipe(res);
});
function documentPath(kind, language) {
 const version = kind === 'terms' ? 'v1.1' : 'v1.0';
 return `/${kind}/${language}/${version}/`;
}
function startServer(){return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(`http://127.0.0.1:${server.address().port}`)));}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(pathModule.join(dir,e.name)):[pathModule.join(dir,e.name)]);}
(async()=>{
const browser=await chromium.launch({headless:true, ...(process.env.CHROME_EXECUTABLE ? {executablePath:process.env.CHROME_EXECUTABLE} : {})});
const addedLanguages=['bn','mr','te','ta','tr','vi','ms'];
const languages=['en','ko','es','fr','pt-BR','id','de','ja','hi',...addedLanguages];
const errors=[],results=[]; const base=liveBase||await startServer();
try {
for(const [locale,lang] of [['hi','hi'],['hi-IN','hi'],['hi-US','hi'],['en-IN','en'],['en-US','en'],['ko-KR','ko'],['es-ES','es'],['fr-FR','fr'],['pt-BR','pt-BR'],['pt-PT','en'],['id-ID','id'],['de-DE','de'],['ja-JP','ja'],...addedLanguages.map(lang=>[lang,lang]),['bn-BD','bn'],['bn-IN','bn'],['mr-IN','mr'],['te-IN','te'],['ta-IN','ta'],['ta-LK','ta'],['tr-TR','tr'],['tr-CY','tr'],['vi-VN','vi'],['vi-US','vi'],['ms-MY','ms'],['ms-BN','ms'],['it-IT','en']]) {
 const c=await browser.newContext({locale}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 for(const k of ['terms','privacy']){await p.goto(`${base}/${k}/`);await p.waitForURL(base+documentPath(k,lang));results.push({locale,k,path:new URL(p.url()).pathname});}
 await c.close();
}
const c=await browser.newContext({locale:'hi-IN'}),p=await c.newPage();
for(const lang of languages)for(const kind of ['terms','privacy','licenses']) {
 const path=kind==='licenses'?'/licenses/'+(lang==='en'?'':'#'+lang):documentPath(kind,lang);
 await p.goto(base+path);
 for(const [width,height] of [[320,320],[320,480],[540,720],[800,360],[1280,900]])for(const scale of [1,2,3.2]) {
  await p.setViewportSize({width,height});
  await p.evaluate(size=>{document.documentElement.style.fontSize=size+'%';},scale*100);
  if(kind==='licenses'&&lang!=='en')await p.locator('#'+lang).scrollIntoViewIfNeeded();
  const dims=await p.evaluate(()=>({vw:innerWidth,sw:document.documentElement.scrollWidth,lang:document.documentElement.lang}));
  if(dims.sw>dims.vw)errors.push({kind,width,height,scale,...dims,appLocale:lang});
  results.push({kind,width,height,scale,...dims,appLocale:lang});
  if(out&&['tr','ko','ta','vi','ms'].includes(lang)&&width===320&&height===480&&scale===2)await p.screenshot({path:`${out}/${kind}-${lang}-large.png`});
 }
}
await p.emulateMedia({colorScheme:'dark'});await p.goto(base+'/privacy/hi/v1.0/');if(out)await p.screenshot({path:out+'/privacy-hi-dark.png'});
const nojs=await browser.newContext({javaScriptEnabled:false}),np=await nojs.newPage();
for(const k of ['privacy','terms']) for(const lang of languages) {
 await np.goto(base+'/'+k+'/');
 if(await np.locator('li a').count()!==languages.length)errors.push('no-JS language count '+k);
 await np.locator('a[lang="'+lang+'"]').click();
 if(np.url()!==base+documentPath(k,lang))errors.push('manual link '+k+'/'+lang);
}
// Contextual links from the home page and license sections work with scripts disabled.
for (const lang of ['tr','vi','ms']) {
 await np.goto(base+'/');
 const links=np.locator(`li[lang="${lang}"]`);
 if(await links.locator('a').count()!==3)errors.push({lang,error:'missing home links'});
 const terms=documentPath('terms',lang), privacy=documentPath('privacy',lang), licenses='/licenses/#'+lang;
 await links.locator(`a[href="${terms}"]`).click();
 await np.locator(`nav a[href="${privacy}"]`).click();
 await np.locator(`nav a[href="${licenses}"]`).click();
 if(np.url()!==base+licenses||await np.locator(`section#${lang}[lang="${lang}"]`).count()!==1) {
  errors.push({lang,error:'wrong contextual license link'});
 }
 await np.locator(`#${lang} a[href="${terms}"]`).click();
 if(np.url()!==base+terms)errors.push({lang,error:'wrong license backlink'});
 results.push({lang,terms,privacy,licenses,javaScriptEnabled:false});
}
await nojs.close();

// Explicit app destinations must not redirect according to browser language.
for(const browserLocale of ['en-IN','hi-IN','fr-FR','tr-TR','vi-VN','ms-MY']) {
 const context=await browser.newContext({locale:browserLocale}), page=await context.newPage();
 for(const appLocale of languages) for(const kind of ['terms','privacy','licenses']) {
  const path=kind==='licenses'?'/licenses/'+(appLocale==='en'?'':'#'+appLocale):documentPath(kind,appLocale);
  const response=await page.goto(base+path);
  if(response.status()!==200||page.url()!==base+path)errors.push({browserLocale,appLocale,path,error:'wrong route'});
  if(kind!=='licenses'&&await page.locator('html').getAttribute('lang')!==appLocale)errors.push({path,error:'wrong content language'});
  if(kind==='licenses'&&appLocale!=='en'&&await page.locator(`[id="${appLocale}"]`).count()!==1)errors.push({path,error:'missing language anchor'});
  if((kind==='terms'||(kind==='privacy'&&['hi',...addedLanguages].includes(appLocale)))&&await page.locator('h2').count()!==11)errors.push({path,error:'missing document sections'});
  results.push({browserLocale,appLocale,path});
 }
 await context.close();
}
// Check the new section, localized archive link and original document in each language.
for (const lang of languages) {
 const current=documentPath('terms',lang), previous=`/terms/${lang}/v1.0/`;
 await p.goto(base+current);
 const heading=p.locator('h2#governing-law');
 if(await heading.count()!==1 || !(await p.locator('h2#governing-law + p').innerText()).trim()) errors.push({current,error:'missing governing-law clause'});
 if(!(await p.locator('.meta').first().innerText()).includes('1.1')) errors.push({current,error:'wrong Terms version'});
 await p.locator('footer a[href="'+previous+'"]').click();
 if(p.url()!==base+previous || await p.locator('h2').count()!==10 || await p.locator('#governing-law').count()!==0) errors.push({previous,error:'invalid archived Terms'});
 await p.locator('main > p > a[href="'+current+'"]').click();
 if(p.url()!==base+current) errors.push({previous,error:'invalid current Terms link'});
 results.push({current,previous});
}
// Every existing local document/stylesheet link and fragment must resolve.
let internalLinks=0;
const liveDestinations=new Set();
for(const file of walk(publicRoot).filter(f=>f.endsWith('.html'))) {
 const path='/'+pathModule.relative(publicRoot,file).split(pathModule.sep).join('/');
 await p.goto(base+path);
 const hrefs=await p.locator('[href]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
 const document = path.match(/^\/(terms|privacy)\/([^/]+)\/(v[\d.]+)\/index\.html$/);
 if(document) {
  const [, kind, language, version] = document;
  for(const alternate of ['vi','ms']) {
   if(language!==alternate&&!hrefs.includes(`/${kind}/${alternate}/${version}/`)) {
    errors.push({path,alternate,error:'missing language selection'});
   }
  }
 }
 for(const href of hrefs) {
  const url=new URL(href,base+path); if(url.origin!==base)continue;
  liveDestinations.add(url.pathname+url.search);
  let target=pathModule.join(publicRoot,decodeURIComponent(url.pathname));
  if(fs.existsSync(target)&&fs.statSync(target).isDirectory())target=pathModule.join(target,'index.html');
  if(!fs.existsSync(target))errors.push({file,href,error:'missing local destination'});
  else if(url.hash) {
   const anchor=decodeURIComponent(url.hash.slice(1));
   if(!fs.readFileSync(target,'utf8').includes(`id="${anchor}"`))errors.push({file,href,error:'missing anchor'});
  }
  internalLinks++;
 }
}
if(liveBase) {
 for(const path of new Set([...liveDestinations,'/terms','/privacy','/licenses'])) {
  const response=await p.request.get(base+path);
  if(response.status()!==200||new URL(response.url()).origin!==base)errors.push({path,error:'public URL failure',status:response.status()});
 }
}
if(out)fs.writeFileSync(out+'/browser-results.json',JSON.stringify({results,internalLinks,errors},null,2));
console.log(JSON.stringify({checks:results.length,internalLinks,errors}));if(errors.length)process.exitCode=1;
} finally {await browser.close(); if(server.listening)await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
