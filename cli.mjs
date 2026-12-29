import {readFileSync, statSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {analyze,parse} from './engine.mjs'
import {sunfish} from './examples.mjs'

function read(file) {
  const s=statSync(file)
  if (!s.isFile() || s.size>262144) throw Error('Expected a regular file up to 256 KiB')
  return readFileSync(file,'utf8')
}

try {
  const args=process.argv.slice(2)
  if (args.length===2 && args[0]==='--verify') {
    const saved=JSON.parse(read(args[1]))
    if(!isDeepStrictEqual(saved,analyze(saved.rows))) throw Error('Report differs from replay')
    console.log('Report matches recomputation.')
  } else if (!args.length || (args.length===1 && !args[0].startsWith('--'))) {
    const rows=args.length?parse(read(args[0])):sunfish
    console.log(JSON.stringify(analyze(rows),null,2))
  } else throw Error('Usage: node cli.mjs [catches.csv | --verify report.json]')
} catch (err) {
  console.error(err.message)
  process.exitCode=1
}
