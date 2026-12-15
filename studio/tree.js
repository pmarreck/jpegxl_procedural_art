// Source offsets are UTF-16 indices, matching the browser's selection API.
// Build the same breadth-first field order as libjxl's TokenizeTree and
// check every decoded integer before publishing any associations.
const predictors = 'Set W N AvgW+N Select Gradient Weighted NE NW WW AvgW+NW AvgN+NW AvgN+NE AvgAll'.split(' ')
const properties = 'c g y x |N| |W| N W W-WW-NW+NWW W+N-NW W-NW NW-N N-NE N-NN W-WW WGH'.split(' ')
for (let i = 1; i <= 19; i++) {
  for (const suffix of ['Abs', '', 'AbsErr', 'Err']) properties.push('Prev' + i + suffix)
}
const limits = { Width:[1,1024], Height:[1,1024], Bitdepth:[8,8], Orientation:[1,8], HiddenChannel:[0,4], RCT:[0,41] }
const pack = n => n < 0 ? -2*n-1 : 2*n

function parseTree(source) {
  if (source.length > 65536) throw Error('Keep the tree under 64 KiB.')
  const tokens = []
  function fail(message, at = tokens[index]?.lo ?? source.length) {
    throw Error('Line ' + source.slice(0, at).split('\n').length + ' · ' + message)
  }
  let index = 0
  for (const m of source.matchAll(/\/\*[\s\S]*?(?:\*\/|$)|(?:(?!\/\*)\S)+/g)) {
    if (m[0].startsWith('/*')) {
      if (!m[0].endsWith('*/') || m[0].length < 4) fail('Close the comment with */', m.index)
    } else tokens.push({ text:m[0], lo:m.index, hi:m.index + m[0].length })
  }
  function pop(expected) {
    const t = tokens[index++]
    if (!t || (expected && expected !== t.text)) fail('Expected ' + (expected || 'another token'), t?.lo)
    return t
  }
  function number(t, [min,max] = [-1048575,1048575]) {
    if (!/^[+-]?\d+$/.test(t.text) || +t.text < min || +t.text > max)
      fail('Expected an integer from ' + min + ' to ' + max, t.lo)
    return +t.text
  }
  const header = Object.create(null)
  while (Object.hasOwn(limits, tokens[index]?.text)) {
    const { text:name, lo } = pop()
    if (header[name]) fail('Duplicate ' + name, lo)
    const t = pop()
    header[name] = { name, lo, hi:t.hi, value:number(t, limits[name]) }
  }
  const fields = []
  function node(depth, ranges) {
    if (depth > 180) fail('Tree exceeds 180 levels')
    const start = pop()
    const parts = []
    function field(name, context, value, first, last = first) {
      parts.push({ name, context, value, lo:first.lo, hi:last.hi })
    }
    if (start.text === 'if') {
      const p = pop()
      const id = properties.indexOf(p.text.replace(/^PPrev/, 'Prev2').replace(/^Prev(?!\d)/, 'Prev1'))
      if (id < 0) fail('Unknown property ' + p.text, p.lo)
      field('Property', 1, id+1, start, pop('>'))
      const t = pop(), split = number(t)
      field('Threshold', 0, pack(split), t)
      const [low,high] = ranges[id] || [-Infinity,Infinity]
      if (split < low || split >= high) fail('This test repeats or contradicts an earlier split', t.lo)
      const yes = node(depth+1, { ...ranges, [id]:[split+1,high] })
      const no = node(depth+1, { ...ranges, [id]:[low,split] })
      return { parts, yes, no }
    }
    if (start.text !== '-') fail('Expected if or - to start a rule', start.lo)
    field('Leaf', 1, 0, start)
    const p = pop(), id = predictors.indexOf(p.text)
    if (id < 0) fail('Unknown predictor ' + p.text, p.lo)
    field('Predictor', 2, id, p)
    const sign = pop()
    const t = ['+','-'].includes(sign.text) ? pop() : sign
    field('Offset', 3, pack(number(t) * (sign.text === '-' ? -1 : 1)), sign, t)
    field('Implicit multiplier', 4, 0, start)
    field('Implicit multiplier', 5, 0, start)
    return { parts }
  }
  const queue = [node(0, {})]
  if (tokens[index]) fail('Extra input after the final rule')
  for (const n of queue) {
    fields.push(...n.parts)
    if (n.yes) queue.push(n.yes, n.no)
  }
  if (queue.length > 2047) fail('Keep the tree under 2,048 nodes', 0)
  // Feed only the validated tokens to the upstream command-line parser.
  return { fields, header, text:tokens.map(t => t.text).join(' ') }
}

function check(ok) {
  if (!ok) throw Error('Source and decoder trace disagree. No map was published.')
}

// Decode the size and single-frame integer metadata subset used by the studio.
function headerMap(bytes, header) {
  const entries = []
  let bit = 16
  function read(n) {
    let x = 0
    for (let i = 0; i < n; i++, bit++) x += ((bytes[bit>>3] >> (bit%8)) & 1) * 2**i
    return x
  }
  function record(name, from, value) {
    if (!header[name]) return
    check(value === header[name].value)
    entries.push({ ...header[name], from, to:bit })
  }
  check(bytes[0] === 255 && bytes[1] === 10)
  const small = read(1)
  const size = () => small ? 8*(1+read(5)) : 1+read([9,13,18,30][read(2)])
  const height = size()
  record('Height', 16, height)
  const widthStart = bit
  const aspect = read(3)
  const [a,b] = [[0,1],[1,1],[12,10],[4,3],[3,2],[16,9],[5,4],[2,1]][aspect]
  record('Width', widthStart, aspect ? Math.floor(height*a/b) : size())
  if (read(1)) {
    record('Bitdepth', bit-1, 8)
    return entries
  }
  const ext = bit
  if (read(1)) {
    record('Orientation', ext, read(3)+1)
    check(read(3) === 0)
  } else record('Orientation', ext, 1)
  const depth = bit
  check(read(1) === 0)
  const bits = [8,10,12][read(2)] ?? read(6)+1
  record('Bitdepth', depth, bits)
  read(1)
  const extra = bit
  const channels = read(2)
  record('HiddenChannel', extra, channels < 2 ? channels : channels === 2 ? read(4)+2 : read(12)+1)
  return entries
}
