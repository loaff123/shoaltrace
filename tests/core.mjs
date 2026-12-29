import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {analyze,parse,interval,distribution,tails} from '../engine.mjs'
import {sunfish,early,late,empty} from '../examples.mjs'
const demo=analyze(sunfish)
const {total,repeats,distinct,removals,numerator,schnabel,lower,upper}=demo
assert.deepEqual([total,repeats,distinct,removals,numerator,schnabel,lower,upper],[162,24,138,3,10740,447.5,319,670])
assert.deepEqual(demo.series.map(x=>x.marked),[0,10,37,54,61,62,67,71,85,89,102,112,115,119])
assert.ok(Math.abs(demo.p-.23096625004401677)<1e-14)
assert.deepEqual(sunfish,parse(sunfish.map(r=>r.join(' , ')).join('\r\n')))
assert.deepEqual(early,parse(early.map(r=>r.join('\t')).join('\n')))
const a=analyze(early),b=analyze(late)
assert.deepEqual([a.lower,a.upper],[b.lower,b.upper])
assert.ok(a.p>.99 && b.p<.00001)
assert.equal(analyze(empty).upper,null)
assert.equal(analyze(empty).schnabel,null)
assert.equal(analyze(empty).lower,118)
assert.equal(analyze([[2,0,2],[0,0,0],[3,0,0]]).lower,5)
assert.equal(analyze([[1,0,0],[1,1,0]]).upper,39) // at N=40 lower tail is exactly 1/40
assert.equal(analyze([[1,0,0],[1,1,1]]).p,1)
const bad=[null,[],[[]],[[0,0,0],[0,0,0]],[[2,1,0],[3,1,0]],[[2,0,1],[2,2,0]],
  [[2,0,0],[1,2,0]],[[1,0,0],[1,1,2]],[[600,0,0],[1,0,0]],Array(61).fill([1,0,0]),
  ...[-1,-0,NaN,Infinity,0.1,null,'3',undefined].map(x=>[[2,0,0],[1,x,0]])]
for(const rows of bad) assert.throws(()=>analyze(rows),e=>!!e.zh)
for(const line of ['1,,0','1,2,0,0',' 2 ,0,','1e0 0 0','3;0;0','5 1.0 0','1, 0 0',' '.repeat(17000)])
  assert.throws(()=>parse('3 0 0\n'+line))
const dir=mkdtempSync('dist/replay-')
function verify(r) {
  writeFileSync(dir+'/report.json',JSON.stringify(r))
  return spawnSync(process.execPath,['cli.mjs','--verify',dir+'/report.json']).status
}
assert.equal(verify(demo),0)
const attacks=[r=>r.rows[0][0]++,r=>r.rows[10][2]--,r=>r.series[4].weight+='9',
  r=>r.series.pop(),r=>r.paths+='0',r=>r.tail='0',r=>r.p=0,r=>r.lower--,
  r=>r.upper=null,r=>r.peak++,r=>r.schnabel=448,r=>r.repeats++,r=>r.rows[0][1]++]
for(const attack of attacks) {
  const r=structuredClone(demo)
  attack(r)
  assert.equal(verify(r),1)
}
console.log('Indiana, paired contrast, tie, no returns and zero effort checked.',bad.length+8,'bad inputs and',attacks.length,'corruptions rejected.')

// Exact coverage under a deliberate violation. Half of 100 individuals
// are inaccessible throughout. Effort, the estimator and target stay fixed.
const design=Array.from({length:6},()=>[10,0,0])
const w=distribution(design)
const ci=w.map((x,k)=>x && interval(w,k))
for(const accessible of [100,50]) {
  let covered=0n, denom=0n
  for(let k=10;k<=Math.min(60,accessible);k++) {
    const {all,below,above}=tails(w,k,accessible)
    denom=all
    if(ci[k].lower<=100 && (ci[k].upper??Infinity)>=100) covered+=below+above-all
  }
  const rate=Number(covered)/Number(denom)
  console.log('N=100, accessible',accessible,'coverage',rate)
  assert.ok(accessible===100?rate>=.95:rate<.25)
}

const extreme=analyze(Array.from({length:60},(_,j)=>[10,j>0 && j<15?10:0,0]))
assert.equal(extreme.p,null)
assert.ok(BigInt(extreme.tail)>0n && BigInt(extreme.paths)>BigInt(extreme.tail)*10n**324n)
assert.match(extreme.pScientific,/^[1-9]\.\d+e-38\d$/)
assert.equal(verify(extreme),0)
assert.ok(demo.variable && !analyze([[2,0,0],[2,1,0]]).variable)
assert.equal(analyze([[3,0,0],[3,3,0],[3,3,0]]).variable,false)
assert.throws(()=>parse('1,2'+' '.repeat(16000)+'3,4'))
console.log('Positive extreme tail retained',extreme.pScientific)

// Catches permuted in a different order give the same terminal law
// without losses. Empty visits must not change a maximum or either tail.
for(const rows of [early,late,empty,sunfish]){
  const x=analyze(rows)
  const padded=analyze(rows.flatMap(r=>[[0,0,0],r]))
  for(const key of ['lower','upper','paths','tail','pScientific','schnabel'])
    assert.equal(x[key],padded[key])
  const noLoss=rows.map(([c])=>[c,0,0])
  assert.deepEqual(distribution(noLoss),distribution(noLoss.reverse()))
}
