// Execute the distributed worker, including its embedded WASM, in Node.
// Each native PPM has already passed the visual reference digest check.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const load = name => fs.readFileSync(path.join(process.env.prints,name))
const js = name => load(name).toString('utf8')
const self = {}
const studio = new Function('self','require','__dirname',
  js('prints.js') + '\n' + js('daily.js') + '\n' + js('engine.js') +
  '\nstudioWorker(); return { prints, daybreak }')(self,require,__dirname)
async function run(source, direct=false, expectError=false) {
  let response
  self.postMessage = result => { response=result }
  await self.onmessage({ data:{source,direct} })
  assert.ok(response)
  if (expectError) {
    assert.ok(response.error && !response.bytes && !response.map)
    return
  }
  assert.equal(response.error,undefined)
  const { map, bytes } = response
  for (const {lo,hi,from,to} of map.entries) {
    assert.ok(lo >= 0 && lo < hi && hi <= source.length)
    assert.ok(from >= 16 && from <= to && to <= bytes.length*8)
  }
  if (direct) assert.ok(map.prefix)
  return response
}
function ppm({width,height,rgba}) {
  const rgb = Buffer.alloc(3*width*height)
  for (let i=0,j=0; i<rgba.length; i++) {
    if (i%4 !== 3) rgb[j++] = rgba[i]
    else assert.equal(rgba[i],255)
  }
  return Buffer.concat([Buffer.from('P6\n'+width+' '+height+'\n255\n'),rgb])
}
function verifyNative(result, base) {
  fs.writeFileSync(base+'.jxl',result.bytes)
  execFileSync('djxl',['--quiet','--num_threads=0',base+'.jxl',base+'.ppm'])
  assert.ok(ppm(result).equals(fs.readFileSync(base+'.ppm')),base+' pixels')
}

async function test() {
  const ids = fs.readdirSync(process.env.prints).filter(n=>n.endsWith('.tree')).map(n=>n.slice(0,-5))
  assert.deepEqual(Object.keys(studio.prints).sort(),ids.sort())
  for (const file of ['studio.js','inspect.js','daily.js','prints.js','proof.js']) {
    assert.ok(js('studio.html').includes('src="'+file+'"'))
    new Function(js(file))
  }
  let loom
  for (const id of ids) {
    const src = js(id+'.tree')
    assert.ok(js('index.html').includes('href="studio.html#'+id+'"'))
    assert.equal(studio.prints[id].text,src)
    const normal = await run(src)
    assert.ok(load(id+'.jxl').equals(normal.bytes),id+' original bytes')
    assert.ok(ppm(normal).equals(fs.readFileSync(id+'.ppm')),id+' preview')
    const direct = await run(src,true)
    verifyNative(direct,id+'-direct')
    assert.ok(ppm(direct).equals(ppm(normal)),id+' modes differ')
    if (id === 'loom') loom = normal
    console.log(id,'WASM matches native, both encodings')
  }

  // Two equal-length offsets use different codes. Swap them in the source.
  // Only their mapped bits should exchange places in the resulting stream.
  const text = studio.prints.loom.text
  const a = text.indexOf('+ 3'), b = text.indexOf('- 2')
  const offsets = [a,b].map(pos => loom.map.entries.find(e=>e.lo===pos))
  assert.deepEqual(offsets.map(e=>[e.from,e.to]),[[189,194],[203,208]])
  const swapped = await run(text.slice(0,a)+'- 2'+text.slice(a+3,b)+'+ 3'+text.slice(b+3))
  const bits = data => Array.from(data,n=>n.toString(2).padStart(8,'0').split('').reverse().join('')).join('')
  const s = bits(loom.bytes)
  assert.equal(bits(swapped.bytes),s.slice(0,189)+s.slice(203,208)+s.slice(194,203)+s.slice(189,194)+s.slice(208))
  const twill = await run(text.replace('- Select','- Weighted'))
  assert.equal(twill.bytes.length,45)
  assert.equal(require('node:crypto').createHash('sha256').update(ppm(twill)).digest('hex'),
    'b739d6fc02fc644359eb8bd044e6746e28f66e4ba8735e54274bee6aa68748f9')
  for (const bad of ['/*','if y > a','- W 2 junk','- unknown 0','Height 20000 - W 1',
    'if x > 0 if x > 0 - W 1 - N 1 - W 1','Bitdepth 40 - W 1','HiddenChannel 5 - N 0'])
    await run(bad,false,true)
  const edition = studio.daybreak('2026-12-14')
  const result = await run(edition)
  assert.equal(edition,studio.daybreak('2026-12-14'))
  assert.equal(require('node:crypto').createHash('sha256').update(result.bytes).digest('hex'),
    '6144bbf1c8b11e6e160edc2d71564470f4988ef3e97828428a5a74b30f2ed7ad')
  verifyNative(result,'daily')
  const next = await run(studio.daybreak('2026-12-15'))
  assert.ok(!ppm(result).equals(ppm(next)))
  console.log('Source map bit swap, edit, invalid input and daily editions verified')
}
test().catch(error=>{ console.error(error); process.exitCode=1 })
