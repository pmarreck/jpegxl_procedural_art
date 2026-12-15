const plate = byId('plate'), mode = byId('mode'), date = byId('date')
const workerURL = URL.createObjectURL(new Blob(['('+studioWorker.toString()+')()'], { type:'text/javascript' }))
const statusEl = byId('status')
let active, timeout, debounce, original, id, day
const drafts = new Map()
const dailyId = 'daybreak-1'
const today = new Date().toISOString().slice(0,10)
for (const [key,print] of Object.entries(prints)) plate.add(new Option(print.title,key))
plate.add(new Option('Daybreak · daily',dailyId))

function download(link, name, content, type) {
  if (link.dataset.url) URL.revokeObjectURL(link.dataset.url)
  link.href = link.dataset.url = URL.createObjectURL(new Blob([content], {type}))
  link.download = name
}

function status(message, error=false) {
  statusEl.textContent = message
  statusEl.classList.toggle('error',error)
}

function cancel() {
  clearTimeout(debounce)
  clearTimeout(timeout)
  active?.terminate()
  active = null
}
function changed(wait=450) {
  cancel()
  clearMap()
  byId('paper').style.opacity = .45
  byId('size').textContent = 'Pending'
  status('Editing · compiles automatically')
  explain('Waiting for a new map','The last preview is dimmed while the tree changes.')
  download(byId('treeFile'),id+'.tree',source.value,'text/plain')
  debounce = setTimeout(build, wait)
}
function build() {
  cancel()
  status('Compiling and decoding locally…')
  const worker = active = new Worker(workerURL)
  function fail(message) {
    if (worker !== active) return
    cancel()
    status(message,true)
    byId('size').textContent = 'No new preview'
    explain('Check the tree','Fix the source or use Reset to restore this print.')
  }
  timeout = setTimeout(()=>fail('The worker exceeded 20 seconds. Try a smaller tree.'),20000)
  worker.onerror = e=>fail(e.message || 'Cannot start the compiler.')
  worker.onmessage = ({data}) => {
    if (active !== worker) return
    if (data.error) return fail(data.error)
    cancel()
    const { width, height, rgba, bytes, map } = data
    const canvas = document.querySelector('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),width,height),0,0)
    byId('paper').style.opacity = 1
    byId('size').textContent = width+' × '+height
    byId('details').textContent = bytes.length+' bytes · '+map.nodes+' nodes · '+(map.prefix?'Huffman':'ANS')
    download(byId('binary'),id+'.jxl',bytes,'image/jxl')
    const record = { source:source.value, hex:Array.from(bytes,digits).join(''),
      offsets:'Half-open ranges. lo/hi count UTF-16 units. from/to count bits, low bit first.', ...map }
    download(byId('mapFile'),id+'.map.json',JSON.stringify(record,null,2),'application/json')
    byId('proof').disabled = bytes.length > proofLimit
    byId('proofNote').textContent = bytes.length > proofLimit ? 'Proofs fit up to 1,024 bytes.' :
      'PNG · 2400 × 3000 · Includes every JXL byte in hex'
    displayHex(data)
    status('Compiled · '+bytes.length+' bytes. Select text or hex to trace the bits.')
  }
  worker.postMessage({ source:source.value, direct:mode.value==='1' })
}

function choose(key, value=today) {
  if (id) drafts.set(id,source.value)
  const daily = key === dailyId
  plate.value = key
  date.hidden = !daily
  date.value = value
  day = date.value || today
  date.value = day
  id = daily ? dailyId+'-'+day : key
  original = daily ? daybreak(day) : prints[key].text
  source.value = drafts.get(id) ?? original
  byId('back').href = 'index.html'+(daily ? '' : '#'+key)
  source.scrollTop = source.scrollLeft = 0
  const rule = key==='loom' ? source.value.lastIndexOf('Select') : source.value.indexOf('if ')
  const pos = Math.max(0,rule)
  source.setSelectionRange(pos,pos+(key==='loom' ? 6 : 2))
  changed(0)
}
function follow() {
  const [name,value] = location.hash.slice(1).split('/')
  choose(Object.hasOwn(prints,name) || name===dailyId ? name : 'loom',value || today)
  if (name===dailyId && value !== day) history.replaceState(null,'','#'+dailyId+'/'+day)
}
function navigate() {
  location.hash = plate.value + (plate.value === dailyId ? '/'+(date.value || today) : '')
}
plate.onchange = navigate
date.onchange = navigate
byId('proof').onclick = () => {
  const daily = plate.value === dailyId
  const title = daily ? 'Daybreak' : prints[plate.value].title
  const label = daily ? day : current.width+' × '+current.height+' PX'
  const sheet = makeProof(document.querySelector('canvas'),current.bytes,title,
    source.value === original ? label : 'STUDY   /   '+label)
  const link = document.createElement('a')
  link.download = id+'-proof.png'
  link.href = sheet.toDataURL()
  link.click()
}
window.addEventListener('hashchange',follow)
byId('run').onclick = ()=>changed(0)
byId('reset').onclick = ()=>{
  if (source.value !== original && !confirm('Discard edits to this tree?')) return
  source.value = original
  source.scrollTop = 0
  changed(0)
}
mode.onchange = ()=>changed(0)
source.oninput = ()=>changed()
source.onkeydown = e=>{
  if ((e.ctrlKey || e.metaKey) && e.key==='Enter') {
    e.preventDefault()
    changed(0)
  }
}
follow()
