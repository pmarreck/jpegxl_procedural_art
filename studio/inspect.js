const byId = id => document.getElementById(id)
const source = byId('source'), hex = byId('hex')
const digits = n => n.toString(16).padStart(2,'0')
const intersects = (a,b,c,d) => a < d && c < b && a < b && c < d
let current, inspectedByte = 0, lastSide = source

// Use the native text controls for editing, copying and keyboard selection.
// Identical preformatted layers underneath draw disjoint highlights.
function sync(el) {
  const layer = el.previousElementSibling
  layer.scrollTop = el.scrollTop
  layer.scrollLeft = el.scrollLeft
}
function paint(el, ranges, reveal) {
  const layer = el.previousElementSibling
  layer.replaceChildren()
  let pos = 0
  const text = el.value
  for (const [a,b,shared] of ranges.sort((x,y)=> x[0]-y[0])) {
    if (b <= pos || a >= b) continue
    const mark = document.createElement('mark')
    if (shared) mark.className = 'shared'
    if (a > pos) layer.append(text.slice(pos,a))
    mark.textContent = text.slice(Math.max(a,pos),b)
    layer.append(mark)
    pos = b
  }
  layer.append(text.slice(pos)+'\n')
  if (reveal) {
    const first = layer.querySelector('mark')
    if (first) {
      const y = first.offsetTop, x = first.offsetLeft
      if (y < el.scrollTop || y+24 > el.scrollTop + el.clientHeight)
        el.scrollTop = y - el.clientHeight/3
      if (x < el.scrollLeft || x+32 > el.scrollLeft + el.clientWidth)
        el.scrollLeft = x - el.clientWidth/3
    }
  }
  sync(el)
}

function explain(title, note) {
  byId('meaning').textContent = title
  byId('note').textContent = note
}
function clearMap() {
  current = null
  paint(source, [], false)
  hex.value = ''
  paint(hex, [], false)
  byId('bits').replaceChildren()
  byId('position').textContent = 'Byte'
  byId('binary').removeAttribute('href')
  byId('mapFile').removeAttribute('href')
  byId('proof').disabled = true
  byId('details').textContent = ''
}
function displayHex(result) {
  current = result
  const cols = hex.clientWidth >= 340 ? 12 : 8
  hex.value = Array.from(result.bytes,(n,i) => (i ? i%cols ? ' ' : '\n' : '') + digits(n)).join('')
  inspectedByte = 0
  lastSide = source
  inspect(source)
}

function inspect(side, bit, byte) {
  if (!current) return
  lastSide = side
  const { map, bytes } = current
  let a = side.selectionStart, b = side.selectionEnd
  if (a === b) b++
  const reverse = side === hex
  let start, stop, fields, ranges
  const sharedStart = map.prefix ? map.table : map.payload-32
  if (reverse) {
    start = bit ?? Math.min(bytes.length-1, Math.floor(a/3))*8
    stop = bit === undefined ? Math.min(bytes.length, Math.ceil(b/3))*8 : bit+1
    fields = map.entries.filter(e => intersects(e.from,e.to,start,stop))
    ranges = fields.map(e => [e.from,e.to,e.copy])
    inspectedByte = start >> 3
  } else {
    fields = map.entries.filter(e => intersects(e.lo,e.hi,a,b))
    ranges = fields.filter(e=>e.to > e.from).map(e => [e.from,e.to,e.copy])
    if (!ranges.length && fields.length) ranges.push([sharedStart,map.payload,true])
    if (ranges.length) inspectedByte = ranges[0][0] >> 3
  }
  if (byte !== undefined) inspectedByte = byte
  byId('previous').disabled = inspectedByte===0
  byId('next').disabled = inspectedByte===bytes.length-1
  const sharedOnly = fields.length && fields.every(e=>e.from === e.to)
  const sourceRanges = fields.map(e => [e.lo,e.hi,e.copy || sharedOnly])
  const hexRanges = ranges.map(([s,t,shared])=>[3*(s>>3),3*Math.ceil(t/8)-1,shared])
  if (reverse && bit !== undefined) hexRanges.push([3*inspectedByte,3*inspectedByte+2,false])
  paint(source,sourceRanges,reverse)
  paint(hex,hexRanges,!reverse)

  const value = bytes[inspectedByte]
  byId('position').textContent = '0x' + digits(inspectedByte).padStart(4,'0') + ' · ' + digits(value)
  const bits = byId('bits')
  bits.replaceChildren()
  for (let i=0; i<8; i++) {
    const n = inspectedByte*8+i
    const button = document.createElement('button')
    button.textContent = (value >> i) & 1
    button.title = 'Bit ' + n
    button.setAttribute('aria-label','Bit ' + n + ' is ' + button.textContent)
    const hit = ranges.find(([s,t]) => s <= n && n < t)
    if (hit && (bit === undefined || bit === n)) button.className = hit[2] ? 'shared' : 'hit'
    button.onclick = () => {
      inspect(hex,n)
      // Keep keyboard focus on the replacement button. Pending textarea
      // selection events must not overwrite this narrower bit selection.
      bits.children[i].focus({preventScroll:true})
    }
    bits.append(button)
  }
  if (!fields.length) {
    if (!reverse) return explain('Select a rule or byte','Comments and whitespace have no bits. Try a threshold, predictor or offset.')
    if (start < 16) return explain('JPEG XL signature','ff 0a identifies a raw codestream. The compiler supplies these bits.')
    if (intersects(start,stop,map.table,map.payload))
      return explain('Shared tree data','The coding tables' + (map.prefix ? '' : ' and initial ANS state') + ' serve the entire tree. No single rule owns them.')
    return explain(start < map.table ? 'Header or frame data' : 'Modular stream or padding','These bits have no separate source field.')
  }
  const names = [...new Set(fields.map(e => e.name))]
  const preview = source.value.slice(fields[0].lo, fields[0].hi).trim().slice(0,35)
  const title = fields.length === 1 ? names[0] + ' · ' + preview : fields.length + ' fields · ' + names.slice(0,4).join(', ')
  const spans = [...new Set(fields.filter(e=>e.to>e.from).map(e => e.from === e.to-1 ? e.from : e.from+'–'+(e.to-1)))]
  let note = 'File bits ' + spans.slice(0,4).join(', ') + (spans.length>4 ? ' …' : '') + '. '
  if (sharedOnly) note = map.prefix ? 'Constant symbol. No new bits consumed. Blue shows the shared codebook.' : 'No new bits consumed. The decoder used existing ANS state. Blue shows where that state starts.'
  else if (fields.some(e=>e.copy)) note += 'A back-reference shares bits across several fields.'
  else if (!map.prefix && fields.some(e=>e.context !== undefined)) note += 'ANS reads can refill shared state. Try Prefix codes for clearer boundaries.'
  else if (fields.some(e=>e.name==='Width')) note += 'The width may be encoded as an aspect ratio.'
  else note += 'Click a bit to see which field reads it.'
  explain(title, note)
}

byId('previous').onclick = () => inspect(lastSide,undefined,inspectedByte-1)
byId('next').onclick = () => inspect(lastSide,undefined,inspectedByte+1)

for (const el of [source,hex]) {
  el.addEventListener('scroll',()=>sync(el))
  for (const event of ['select','keyup','click','selectionchange']) {
    el.addEventListener(event,()=>{ if (document.activeElement===el) inspect(el) })
  }
}
