// Daybreak, edition 1. A UTC date fixes the palette, sun and two shorelines.
// Keep the generator version in the URL so an edition can be revisited.
function daybreak(date) {
  let state = Number(date.replaceAll('-', ''))
  function pick(n) {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0
    return Math.floor(state/4294967296*n)
  }
  // Disperse consecutive dates before the first palette choice.
  for (let i=0; i<5; i++) pick(1)
  const palette = [
    '312057 b74b73 ff9761 ffd595 fff6cc e05b46 933559 552750 1b1938',
    '113a54 279292 83cfbe f0dfb2 fff6cb e67950 386c79 204261 121d38',
    '3a3159 9473ac e297a0 ffc685 fff2d6 b95449 704764 403652 1a142d',
    '132548 215981 499eab f5bd91 fff4da f47a63 224e72 172f51 091932',
    'bb422a ed7c46 f8bc6c ffe09d fff7e9 db4c31 39706d 164751 122b36'
  ][pick(5)].split(' ')
  const x = 260+pick(441), y = 223+pick(93), r = 100+pick(95)
  const unit = 10, steps = 20
  // The sum of these integer slopes is an approximate squared distance.
  function axis(key,center,neighbor) {
    const out = []
    for (let i=steps; i> -steps; i--)
      out.push('  if '+key+' > '+(center+i*unit-5)+' - '+neighbor+' '+i)
    return out.join('\n')+'\n  - '+neighbor+' -20'
  }
  const start = (x+y-200)*steps
  const sun = 'if y > 0\n'+axis('y',y,'N')+'\nif x > 0\n'+axis('x',x,'W')+'\n- Set '+start
  // Piecewise linear mountain profiles. The first row sets the profile and
  // each row below it advances the same distance by one.
  function ridge(count, base, amplitude) {
    const slopes = []
    let height = 0
    for (let i=0; i<count; i++) {
      const slope = height > amplitude ? -1 : height < -amplitude ? 1 : pick(2)*2-1
      const length = Math.floor(960/count)
      slopes.unshift('  if x > '+(i*length)+' - W '+slope)
      height += length*slope
    }
    return 'if y > 0 - N 1\n'+slopes.join('\n')+'\n- Set '+(-base)
  }
  const far = ridge(19+pick(9),432,55)
  const near = ridge(11+pick(8),576,70)
  const radius = Math.round(r*r/20)
  const shift = 30+pick(56)
  const rules = [
    ['Prev1',shift,8], ['Prev1',0,7], ['Prev2',42,6], ['Prev2',0,5],
    ['Prev3',radius+90,[[ 'y',320,3 ],['y',204,2],['y',94,1],0]],
    ['Prev3',radius,3], 4
  ]
  function color(n,channel) {
    if (typeof n === 'number') return '- Set '+parseInt(palette[n].slice(channel*2,channel*2+2),16)
    return n.map(test=>{
      if (!Array.isArray(test)) return color(test,channel)
      const [key,v,yes] = test
      const prop = key === 'y' ? key : 'Prev'+(+key.slice(4)+channel)
      return 'if '+prop+' > '+v+' '+color(yes,channel)
    }).join('\n')
  }
  const channels = [2,1,0].map(i=>'if c > '+(i+2)+'\n  '+color(rules,i).replaceAll('\n','\n  '))
  return ['/* Daybreak · '+date+' */','Width 960 Height 768 Bitdepth 8 HiddenChannel 3',
    ...channels,'/* Near ridge */\nif c > 1\n'+near,'/* Far ridge */\nif c > 0\n'+far,
    '/* Sun */\n'+sun].join('\n\n')+'\n'
}
