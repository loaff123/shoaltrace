import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {analyze} from '../engine.mjs'
import {sunfish,late} from '../examples.mjs'

const root=resolve(process.env.STATIC_ROOT||'.')
const files={'index.html':'text/html','style.css':'text/css','app.mjs':'text/javascript',
  'engine.mjs':'text/javascript','examples.mjs':'text/javascript','LICENSE':'text/plain'}
const dir=resolve(process.env.CAPTURE||'dist/shots')
mkdirSync(dir,{recursive:true})
const disk=f=>readFileSync(resolve(root,f))
let server,url=process.argv[2]
if(!url) {
  server=createServer((req,res)=>{
    const file=req.url.slice('/shoaltrace/'.length)||'index.html'
    if(!req.url.startsWith('/shoaltrace/') || !Object.hasOwn(files,file))
      return res.writeHead(404).end()
    res.writeHead(200,{'content-type':files[file]+';charset=utf-8'})
    res.end(disk(file))
  })
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  url='http://127.0.0.1:'+server.address().port+'/shoaltrace/'
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
console.log('Chromium',browser.version(),process.argv[2]||'local /shoaltrace/')
try {
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:width===1280?960:850},
    isMobile:width<500,hasTouch:width<500,acceptDownloads:true})
  const errors=[],seen=new Set(),checks=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['warning','error'].includes(m.type())) errors.push(m.text())})
  page.on('requestfailed',r=>{if(!r.url().endsWith('/LICENSE')) errors.push(r.url())})
  page.on('response',r=>{
    if(!r.url().startsWith(url)||!r.ok()) errors.push([r.url(),r.status()])
    const f=r.url().slice(url.length)||'index.html'
    seen.add(f)
    if(f!=='LICENSE') checks.push(r.body().then(b=>b.equals(disk(f))).catch(()=>false))
  })
  const el=s=>page.locator('#'+s)
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  async function save(label,rows){
    const next=page.waitForEvent('download')
    await el('download').click()
    const d=await next
    const path=dir+'/'+width+'-'+label+'.json'
    await d.saveAs(path)
    assert.deepEqual(JSON.parse(readFileSync(path)),analyze(rows))
  }
  async function scan(){
    const v=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]))
    assert.deepEqual(v,[])
    await fit()
  }
  await page.goto(url)
  assert.equal(await el('lower').textContent(),'319')
  assert.ok((await Promise.all(checks)).every(Boolean))
  await page.reload()
  assert.equal(await el('upper').textContent(),'670')
  assert.equal(await el('p').textContent(),'0.231')
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core')})
  await scan()
  await page.screenshot({path:dir+'/'+width+'-demo.png',fullPage:true})
  assert.equal(await el('visit').inputValue(),'8')
  await el('visit').press('ArrowRight')
  assert.equal(await el('visit').inputValue(),'9')
  await page.locator('summary').press('Enter')
  assert.equal(await page.locator('tbody tr').count(),14)
  assert.equal(await page.locator('tbody tr.active th').textContent(),'9')
  await save('demo',sunfish)
  await el('lang').click()
  await scan()
  await page.screenshot({path:dir+'/'+width+'-zh.png',fullPage:true})
  await el('demo').selectOption('early')
  assert.equal(await el('upper').textContent(),'107')
  await el('demo').selectOption('late')
  assert.equal(await el('lower').textContent(),'55')
  await save('late',late)
  await el('demo').selectOption('empty')
  assert.equal(await el('upper').textContent(),'∞')
  await el('data').fill('2 0 2\n3 1 0')
  assert.ok(await el('download').isDisabled())
  await el('run').press('Enter')
  assert.ok(await el('error').isVisible())
  assert.match(await el('error').textContent(),/[\u4e00-\u9fff]/)
  await el('reset').click()
  assert.equal(await el('upper').textContent(),'∞')
  await el('data').fill('300 0 0\n300 1 0')
  await el('run').click()
  await fit()
  await save('custom',[[300,0,0],[300,1,0]])
  if(width===320){
    await el("data").fill(Array.from({length:60},(_,i)=>"10,"+(i>0 && i<15?10:0)+",0").join("\n"))
    await el("run").click()
    assert.match(await el("p").textContent(),/e-381$/)
    await fit()
  }
  const license=page.waitForEvent('download')
  await page.locator('a[download]').click()
  assert.deepEqual(readFileSync(await (await license).path()),disk('LICENSE'))
  assert.deepEqual(errors,[])
  assert.ok((await Promise.all(checks)).every(Boolean))
  for(const f of Object.keys(files)) if(f!=='LICENSE') assert.ok(seen.has(f))
  console.log(width,'reload, both languages, 2 axe scans, keyboard, presets, recovery, long interval, licence, 3 exports, matching resources, clean console')
  await page.close()
 }
} finally {
 await browser.close()
 server?.close()
}
