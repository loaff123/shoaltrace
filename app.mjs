import {parse, analyze} from './engine.mjs'
import * as examples from './examples.mjs'

const $ = id => document.getElementById(id)
const copy = {
  topic:['Field notes  /  Mark–recapture','野外记录  /  标记重捕'],
  choose:['Survey','调查案例'],
  sunfish:['Indiana sunfish','印第安纳州太阳鱼'],
  early:['Synthetic · Steady returns','模拟 · 稳定重捕'],
  late:['Synthetic · Late returns','模拟 · 后期重捕'],
  empty:['Synthetic · No returns','模拟 · 无重捕'],
  custom:['Your survey','自定义调查'],
  interval:['Initial population','初始种群数量'],
  sizeHelp:['Exact 95% confidence interval','精确 95% 置信区间'],
  seen:['Distinct individuals seen','已见个体数'],
  pooled:['Schnabel estimate','Schnabel 估计值'],
  heading:['Cumulative recaptures','累计重捕数'],
  observed:['Observed','实测'],
  expected:['Conditional mean','条件均值'],
  timing:['Timing test · p','时序检验 · p'],
  table:['Inspect the catch history','查看捕获明细'],
  caption:['Marks are counted just before each catch. The last two columns show cumulative recaptures. The highlighted row follows the slider.','标记数为每次捕获前仍在种群中的标记个体数。最后两列为累计重捕数。高亮行对应滑块所选轮次。'],
  occasion:['Visit','轮次'], caught:['Caught','捕获'], repeats:['Recaptured','重捕'], loss:['Removed','移除'], marked:['Marked','标记数'],
  edit:['Edit catch records','编辑捕获记录'],
  format:['One visit per line, in order. Enter caught, recaptured, removed from that catch. Use commas or spaces, without headers. 2–60 visits, up to 600 captures.','每行依次填写一轮的捕获数、重捕数、本轮捕获后移除数。用英文逗号或空格分隔，无表头。2–60 轮，最多 600 次捕获。'],
  run:['Analyse','分析'], reset:['Restore example','恢复示例'], save:['Export JSON','导出 JSON'],
  guide:['What do the returns tell us?','如何解读重捕记录？'],
  interpret:['The interval uses the number of distinct individuals seen. The curve asks a different question. Given that final count and the catch and removal schedule, how often would the largest gap from the mean, in either direction across all visits, be at least this large? A small p suggests checking the records and assumptions.','置信区间依据已见个体总数计算。曲线则考察另一件事。在相同个体总数、捕获量和移除计划下，各轮累计重捕数相对均值的最大绝对差达到或超过当前结果的概率是多少？若 p 很小，请复核记录和模型假设。'],
  model:['Assume fixed catch and removal counts, full mixing, equal catchability, reliable marks and no population changes beyond recorded removals from the catch. The pooled Schnabel comparison counts surviving marks but does not adjust its population target for losses.','假定各轮捕获和移除数量预先给定，个体充分混合、捕获机会均等，标记可靠，除捕获后记录的移除外种群不变。Schnabel 对照估计使用仍在种群中的标记数，但未针对损失校正估计目标。'],
  compare:['Compare the steady and late synthetic surveys. They share a final count and interval. Only the timing of the recaptures changes.','比较稳定重捕和后期重捕两个模拟案例。两者已见个体总数与区间相同，但重捕时序不同。'],
  warning:["If half the population can never be caught, the interval can miss most of the time. For six catches of ten from 50 accessible fish out of 100, calculated coverage of 100 drops to 1.40%. The timing test cannot detect a permanently hidden group.","若一半个体始终无法捕获，区间可能经常漏掉真实总数。例如 100 条中仅 50 条可捕，每轮捕 10 条，共 6 轮且无移除，计算得到区间覆盖 100 的概率仅为 1.40%。时序检验无法发现始终不可见的群体。"],
  credit:['Indiana observations from Gerking (1953), reported in','印第安纳州数据来自 Gerking（1953），见'],
  source:['Krebs, Table 2.2 (PDF)','Krebs 表 2.2（PDF）'], licence:['Download licence','下载许可']
}

let zh = false, report, problem, custom, dirty
const t = (en,cn) => zh ? cn : en
const tr = key => t(...copy[key])
const visit = i => t('Visit '+i,'第 '+i+' 轮')
const mean = x => x.toFixed(2)
function draw() {
  if (!report) return
  const {series, repeats} = report
  const w = $('chart').clientWidth
  const h = $('chart').clientHeight
  const i = +$('visit').value - 1
  const last = series.length - 1
  const x = j => 32 + (w - 50)*j/last
  const step = Math.max(1,Math.ceil(repeats / 4))
  const y = n => h-29 - (h-48)*n/(4*step)
  const line = key => series.map((r,j)=>x(j)+','+y(r[key])).join(' ')
  let svg = ''
  for(let k=0;k<=4;k++){
    const yy=y(step*k)
    svg += `<path d="M30 ${yy}H${w-10}" stroke="#dce3dc"/><text x="23" y="${yy+4}" text-anchor="end">${step*k}</text>`
  }
  const stride = Math.ceil(last / Math.max(2, Math.floor((w-50)/40)))
  series.forEach((r,j)=>{
    if (j===last || (j%stride===0 && last-j>=stride))
      svg += `<text x="${x(j)}" y="${h-8}" text-anchor="middle">${j+1}</text>`
  })
  const row = series[i]
  $('chart').innerHTML = `<g fill="#455e61" font-size="12">${svg}</g>
    <path d="M${x(i)} 10V${h-28}" stroke="#708e90"/>
    <polyline points="${line('observed')}" fill="none" stroke="#046861" stroke-width="3" stroke-linejoin="round"/>
    <polyline points="${line('expected')}" fill="none" stroke="#ac491c" stroke-width="2.5" stroke-dasharray="6 5"/>
    <circle cx="${x(i)}" cy="${y(row.observed)}" r="5" fill="#046861" stroke="white"/>
    <circle cx="${x(i)}" cy="${y(row.expected)}" r="3" fill="#ac491c" stroke="white"/>`
  $('chartText').textContent = visit(i+1)+'  ·  '+tr('observed')+' '+row.observed+'  /  '+tr('expected')+' '+mean(row.expected)
  Array.from($('records').rows).forEach((r,j)=>r.classList.toggle('active',j===i))
}

function render(){
  const key = custom ? 'custom' : $('demo').value
  document.documentElement.lang = zh?'zh-Hans':'en'
  document.title = 'ShoalTrace · '+tr('topic')
  $('lang').lang = zh?'en':'zh-Hans'
  $('lang').textContent = t('简体中文','English')
  document.querySelectorAll('[data-i]').forEach(e=>e.textContent=tr(e.dataset.i))
  $('title').textContent = tr(key)
  $('story').textContent = key==='sunfish' ? t('June 2–15 · Fourteen catches in an Indiana lake, including three accidental deaths.','6 月 2–15 日 · 印第安纳州一座湖泊的十四轮捕获记录，含三例意外死亡。') :
    t('Explore how repeated sightings shape the estimate of initial abundance.','探索重捕记录如何影响初始种群数量估计。')
  $('results').hidden = !report
  $('download').disabled = dirty || !report
  $('error').hidden = !problem
  $('error').textContent = problem ? t(problem.message,problem.zh || problem.message) : ''
  $('status').textContent = dirty ? t('Edits pending. Analyse to update the results.','有未应用的修改。请点击分析更新结果。') :
    report ? t('Calculated in this browser. Data stays on this device.','浏览器内计算，数据留在本机。') : ''
  if(!report) return
  const {total, repeats, removals, distinct, lower, upper, schnabel, series, p, peak} = report
  $('lower').textContent = lower
  $('upper').textContent = upper ?? '∞'
  $('lower').parentElement.classList.toggle('wide', String(lower).length+String(upper ?? '∞').length>8)
  $('seen').textContent = distinct
  $('pooled').textContent = schnabel === null ? '—' : schnabel.toFixed(1)
  $('summaryNote').textContent = t(`${total} captures · ${repeats} recaptures · ${removals} removed`, `捕获 ${total} · 重捕 ${repeats} · 移除 ${removals}`)
  $('days').textContent = t(series.length+' visits',series.length+' 轮')
  $('p').textContent = p===null ? report.pScientific.replace(/(\d\.\d\d)\d+(e.*)/,'$1$2') : p<0.001 ? p.toExponential(2) : p.toFixed(3)
  const gap = Math.abs(series[peak].observed-series[peak].expected)
  $('reading').textContent = repeats===0 ? t('No recaptures. There is no finite upper bound or pooled estimate, and no timing contrast.','无重捕，无法给出有限上界和汇总估计，也无法比较时序。') :
    !report.variable ?
    t('The schedule and final count fix the entire curve. Timing cannot be tested.', '捕获和移除计划与最终总数已决定整条曲线，无法区分重捕时序。') :
    t(`The largest gap is ${mean(gap)} at visit ${peak+1}. A smaller p means more unusual timing given the final total.`,`最大差值为 ${mean(gap)}，出现在第 ${peak+1} 轮。在已知总数的前提下，p 越小，时序越异常。`)
  $('records').innerHTML = series.map((r,j)=>`<tr><th scope="row">${j+1}</th>${[...report.rows[j],r.marked,r.observed,mean(r.expected)].map(v=>'<td>'+v+'</td>').join('')}</tr>`).join('')
  draw()
}
function solve(){
  document.body.style.minHeight = ''
  problem = report = null
  dirty = false
  try {
    report = analyze(parse($('data').value))
    custom = JSON.stringify(report.rows)!==JSON.stringify(examples[$('demo').value])
    $('visit').max = report.rows.length
    $('visit').value = report.peak + 1
  } catch(e){ problem=e }
  render()
}
function restore(){
  $('data').value = examples[$('demo').value].map(r=>r.join(', ')).join('\n')
  solve()
}
$('editor').onsubmit = e=>{
  e.preventDefault()
  solve()
  if(report){
    $('visit').focus({preventScroll:true})
    $('results').scrollIntoView()
  }else $('data').focus()
}
$('data').oninput = ()=>{
  if (dirty) return
  const before = $('data').getBoundingClientRect().top
  dirty=true
  problem=report=null
  render()
  // When the report collapses, keep the editor and selection under the cursor.
  const shift = $('data').getBoundingClientRect().top - before
  const target = Math.max(0,window.scrollY + shift)
  document.body.style.minHeight = (target + window.innerHeight)+'px'
  window.scrollTo(0,target)
}
$('reset').onclick = $('demo').onchange = restore
$('lang').onclick = ()=>{zh=!zh; render()}
$('visit').oninput = draw
$('chart').onclick = e=>{
  const box = $('chart').getBoundingClientRect()
  $('visit').value = 1+Math.round((e.clientX-box.left-32)/(box.width-50)*(report.rows.length-1))
  draw()
}
$('download').onclick = ()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}))
  a.download='shoaltrace.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
new ResizeObserver(draw).observe($('chart'))
restore()
