// State u counts every identity ever encountered, including losses.
function fail(message, zh) {
  throw Object.assign(new Error(message), {zh})
}

export function parse(text) {
  if (typeof text !== 'string' || text.length > 16384)
    fail('Use at most 16,384 characters.', '最多输入 16,384 个字符。')
  const rows = text.trim().split(/\r?\n/).map((line, i) => {
    const fields = line.includes(',') ? line.split(',').map(f=>f.trim()) : line.trim().split(/\s+/)
    if (fields.length !== 3 || fields.some(f => !/^\d+$/.test(f)))
      fail('Row '+(i+1)+' needs three nonnegative integers.', '第 '+(i+1)+' 行需要三个非负整数。')
    return fields.map(Number)
  })
  validate(rows)
  return rows
}

function validate(rows) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 60)
    fail('Enter 2 to 60 visits.', '请输入 2 到 60 次调查。')
  let total=0, repeats=0, removals=0, numerator=0, visits=0
  const series=[]
  for (const row of rows) {
    const i=series.length+1
    if (!Array.isArray(row) || row.length !== 3 ||
        !Array.from(row).every(x=>Number.isSafeInteger(x) && x>=0 && !Object.is(x,-0)))
      fail('Check integers at visit '+i+'.', '请检查第 '+i+' 次调查的整数。')
    const [c,r,d]=row
    const marked=total-repeats-removals
    if (r>c || r>marked || d>c)
      fail('Visit '+i+' has '+marked+' marked at large. Repeats cannot exceed this or the catch. Losses cannot exceed the catch.',
           '第 '+i+' 次调查前有 '+marked+' 条已标记。重捕数不能超过该值或捕获数，移除数不能超过捕获数。')
    total+=c
    if (total>600) fail('Limit is 600 captures in total.', '总捕获数上限为 600。')
    visits+=+(c>0)
    numerator+=c*marked
    repeats+=r
    removals+=d
    series.push({marked,observed:repeats})
  }
  if (visits<2) fail('Two positive catches are required.', '至少需要两次非零捕获。')
  return {total,repeats,removals,distinct:total-repeats,numerator,series}
}

const abs=x=>x<0n?-x:x
const zeros=n=>Array(n+1).fill(0n)

// Ordered draws. At draw j, losses and earlier draws in this visit
// make b labels unavailable. All remaining old labels can be used once.
// Suppressing the N-u factor for new labels leaves N-independent counts.
function forward(rows, cap, permit) {
  const a=zeros(cap), snapshots=[]
  a[0]=1n
  let losses=0, draws=0
  for (const [c,,d] of rows) {
    for (let j=0;j<c;j++) {
      const b=losses+j
      for (let u=Math.min(++draws,cap);u>b;u--)
        a[u]=a[u-1]+BigInt(u-b)*a[u]
      if (b<=cap) a[b]=0n
    }
    if (permit) {
      for (let u=0;u<=cap;u++)
        if (a[u] && !permit(snapshots.length,draws-u)) a[u]=0n
      snapshots.push(null)
    } else snapshots.push(a.slice())
    losses+=d
  }
  return {counts:a,snapshots}
}

// Given final u, count all suffixes backwards and join to each prefix.
function bridge(rows,stats,snapshots,paths) {
  const {total,distinct:k,removals,series}=stats
  const a=zeros(k)
  a[k]=1n
  let draws=total, losses=removals, max=-1n, peak=0, variable=false
  for (let i=rows.length-1;i>=0;i--) {
    let weight=0n
    for(let u=0;u<=Math.min(draws,k);u++) {
      const mass=snapshots[i][u]*a[u]
      if(mass && mass!==paths) variable=true
      weight+=mass*BigInt(draws-u)
    }
    const day=series[i]
    day.weight=String(weight)
    day.expected=Number(scientific(weight,paths))
    const gap=abs(BigInt(day.observed)*paths-weight)
    if(gap>=max) {peak=i; max=gap}
    const [c,,d]=rows[i]
    losses-=d
    for(let j=c-1;j>=0;j--) {
      const b=losses+j
      draws--
      for(let u=b;u<=Math.min(draws,k);u++) {
        a[u]=BigInt(u-b)*a[u]+(a[u+1]??0n)
      }
    }
  }
  const within=(i,r)=>abs(BigInt(r)*paths-BigInt(series[i].weight))<max
  const tail=paths-(max ? forward(rows,k,within).counts[k] : 0n)
  const pScientific=scientific(tail,paths)
  return {peak,variable,paths:String(paths),tail:String(tail),
    pScientific,p:Number(pScientific)||null}
}

// Keep an exponent even if a positive result is below binary64 range.
// Ratios here lie between 0 and 600. Round to 16 significant digits.
function scientific(x,y) {
  if(!x) return '0'
  let exponent=String(x).length-String(y).length
  let scaled=x*10n**BigInt(15-exponent)
  if(scaled<y*10n**15n) {
    scaled*=10n
    exponent--
  }
  let digits=String((scaled+y/2n)/y)
  if(digits.length===17) {
    exponent++
    digits=digits.slice(0,16)
  }
  return digits[0]+'.'+digits.slice(1)+'e'+exponent
}

// Both inclusive tails at k. The common sample-space denominator
// cancels. No conversion to floating point in confidence decisions.
export function tails(counts,k,n) {
  let f=1n, below=0n, above=0n, all=0n
  for(let u=0;u<counts.length && u<=n;u++) {
    if(u) f*=BigInt(n-u+1)
    const w=f*counts[u]
    all+=w
    if(u<=k) below+=w
    if(u>=k) above+=w
  }
  return {below,above,all}
}

function firstTrue(start,predicate) {
  if(predicate(start)) return start
  let lo=start, hi=start*2
  while(!predicate(hi)) {
    lo=hi
    hi*=2
    if(!Number.isSafeInteger(hi)) throw new RangeError('Population overflow')
  }
  while(hi-lo>1) {
    const mid=lo+Math.floor((hi-lo)/2)
    if(predicate(mid)) hi=mid
    else lo=mid
  }
  return hi
}

export function interval(counts,k) {
  const lower=firstTrue(k,n=>{
    const {above,all}=tails(counts,k,n)
    return 40n*above>all
  })
  const upper=k===counts.length-1?null:firstTrue(k,n=>{
    const {below,all}=tails(counts,k,n)
    return 40n*below<=all
  })-1
  return {lower,upper}
}

export function distribution(rows) {
  return forward(rows,validate(rows).total).counts
}

export function analyze(rows) {
  const stats=validate(rows)
  const {total,distinct:k,numerator,repeats}=stats
  const {counts,snapshots}=forward(rows,total)
  return {rows:rows.map(r=>r.slice()),...stats,...interval(counts,k),
    schnabel:repeats?numerator/repeats:null,
    ...bridge(rows,stats,snapshots,counts[k])}
}
