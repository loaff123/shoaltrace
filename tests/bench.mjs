import assert from 'node:assert/strict'
import {cpus} from 'node:os'
import {analyze,distribution,interval} from '../engine.mjs'
import {sunfish} from '../examples.mjs'

// Recompute the whole distribution of distinct fish at each candidate
// N. Each visit selects an unordered subset of surviving individuals.
function plain(rows) {
  const k=rows.reduce((s,[c,r])=>s+c-r,0)
  let operations=0
  function test(n,right) {
    let a=[1n], d=0
    const cache=new Map()
    function choose(m,k) {
      let v=cache.get(m)
      if(!v) { v=[1n]; cache.set(m,v) }
      for(let j=v.length;j<=k;j++)
        v.push(v[j-1]*BigInt(m-j+1)/BigInt(j))
      return v[k]
    }
    for(const [c,,loss] of rows) {
      const b=Array(Math.min(n+1,a.length+c)).fill(0n)
      for(let u=d;u<a.length;u++) if(a[u])
        for(let j=Math.max(0,c-u+d);j<=Math.min(c,n-u);j++) {
          b[u+j]+=a[u]*choose(u-d,c-j)*choose(n-u,j)
          operations++
        }
      a=b
      d+=loss
    }
    const sum=v=>v.reduce((x,y)=>x+y,0n)
    const tail=right?a.slice(k):a.slice(0,k+1)
    return (40n*sum(tail)>sum(a))===right
  }
  function find(right) {
    let l=k,h=2*k
    if(test(k,right)) return k
    while(!test(h,right)) {l=h; h*=2}
    while(h>l+1) {
      const m=Math.floor((l+h)/2)
      if(test(m,right)) h=m
      else l=m
    }
    return h
  }
  return {lower:find(true),upper:find(false)-1,operations}
}
function fast(rows) {
  const k=rows.reduce((s,[c,r])=>s+c-r,0)
  return interval(distribution(rows),k)
}
console.log(process.version,process.platform,process.arch,cpus()[0].model)
const times={plain:[],fast:[],pooled:[],stress:[]}
function pooled(rows) {
  let m=0,x=0,y=0
  for(const [c,r,d] of rows) {x+=m*c;y+=r;m+=c-r-d}
  return x/y
}
function measure(name,fn) {
  const start=performance.now()
  const v=fn()
  times[name].push(performance.now()-start)
  return v
}
const stress=Array.from({length:60},(_,i)=>[10,i?3:0,i%5===0?1:0])
for(let i=0;i<=5;i++) {
  for(const f of i%2?[fast,plain]:[plain,fast]) {
    const v=measure(f.name,()=>f(sunfish))
    assert.deepEqual([v.lower,v.upper],[319,670])
    if(!i) console.log(f.name,v)
  }
  assert.equal(measure('pooled',()=>pooled(sunfish)),447.5)
  const s=measure('stress',()=>analyze(stress))
  assert.ok(s.lower>=s.distinct && s.upper>=s.lower)
  if(!i) console.log('600 captures',s.lower,s.upper,s.p)
}
for(const [name,v] of Object.entries(times)) {
  v.shift()
  console.log(name,'ms',v.map(x=>x.toFixed(4)).join(' '),'median',v.slice().sort((a,b)=>a-b)[2])
}
console.log('peak RSS KiB',process.resourceUsage().maxRSS)
assert.ok(Math.max(...times.stress)<3000 && process.resourceUsage().maxRSS<524288)
