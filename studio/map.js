// Ranges are half-open. File bits are numbered low bit first in each byte.
// A read can consume no new bits. In that case show the shared table or
// initial ANS state separately, never borrow the next token's bit range.
function sourceMap(tree, bytes, trace) {
  const rows = trace.trim().split('\n').map(line => line.split(' ').map(Number))
  const [table, payload, prefix] = rows.shift()
  const entries = headerMap(bytes, tree.header)
  const fields = tree.fields
  check(table >= 16 && payload > table && rows.length >= fields.length)
  let cursor = payload, run = -1, lastCopy = -1
  for (let i = 0; i < fields.length; i++) {
    const [context, value, to, remaining, origin] = rows[i]
    const field = fields[i]
    check(field.context === context && field.value === value && to >= cursor)
    if (i > lastCopy && remaining) {
      run = cursor
      lastCopy = i + remaining
      check(lastCopy < fields.length)
    }
    const copy = i <= lastCopy
    const from = copy ? run : cursor
    if (copy && origin < i) check(fields[origin].value === field.value)
    entries.push({ ...field, from, to, copy, origin:copy ? origin : undefined })
    cursor = to
  }
  // Each hidden channel is moved to the front by a pair of permutations.
  const transforms = rows.slice(fields.length)
  const { RCT, HiddenChannel } = tree.header
  check(transforms.length === (RCT?.value ? 1 : 0) + 2*(HiddenChannel?.value || 0))
  transforms.forEach(([context, value, to, from], i) => {
    const color = RCT?.value && i === 0
    const spec = color ? RCT : HiddenChannel
    check(context === 6 && spec && from >= cursor)
    check(value === (color ? RCT.value : [14,28][(i - (RCT?.value ? 1 : 0))%2]))
    const selector = bytes[from>>3] >> (from%8) | (bytes[(from>>3)+1] << (8-from%8))
    check(to-from === [2,4,6,8][selector & 3])
    entries.push({ ...spec, from, to })
  })
  for (const entry of entries) check(entry.from <= entry.to && entry.to <= 8*bytes.length)
  return { entries, table, payload, end:cursor, prefix:Boolean(prefix), nodes:(2*fields.length-3)/7 }
}

async function compile(engine, source, direct) {
  const tree = parseTree(source)
  const fs = engine.FS
  fs.writeFile('input.tree', tree.text)
  if (engine.callMain([direct ? '1' : '0']) !== 0)
    throw Error('libjxl could not encode and decode this tree. Check its splits and dimensions.')
  const read = key => fs.readFile(key, { encoding:'utf8' })
  const bytes = fs.readFile('print.jxl')
  const map = sourceMap(tree, bytes, read('trace'))
  const [width, height] = read('size').split(' ').map(Number)
  const rgba = fs.readFile('rgba')
  check(width*height*4 === rgba.length)
  return { bytes, map, width, height, rgba }
}
