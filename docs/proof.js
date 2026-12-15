// A layout proof, retaining hard pixel edges at enlargement. The print
// includes the entire JPEG XL as hex. Offer it only when every byte fits.
const proofLimit = 1024
function makeProof(image, bytes, title, subtitle) {
  const sheet = document.createElement('canvas')
  sheet.width = 2400
  sheet.height = 3000
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = '#faf7ef'
  ctx.fillRect(0,0,2400,3000)
  ctx.fillStyle = '#1a1920'
  const label = (text,y,right=false)=>{
    ctx.font = '36px monospace'
    ctx.textAlign = right ? 'right' : 'left'
    ctx.fillText(text,right ? 2232 : 168,y,1000)
  }
  label('THE WEIGHT OF LIGHT',167)
  label(subtitle,167,true)
  ctx.fillRect(168,214,2064,3)

  const rows = Math.ceil(bytes.length/44)
  const columns = Math.ceil(bytes.length/rows)
  const space = 2300-rows*36
  const scale = Math.min(2064/image.width,space/image.height)
  const w = Math.round(image.width*scale), h = Math.round(image.height*scale)
  const top = Math.round(310+(space-h)/2)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image,Math.round(1200-w/2),top,w,h)

  const y = 2760-rows*36
  ctx.font = 'italic 110px Georgia, serif'
  ctx.textAlign = 'left'
  ctx.fillText(title,168,y,1300)
  label('JPEG XL   /   '+bytes.length+' BYTES',y,true)
  ctx.fillRect(168,y+48,2064,3)
  ctx.fillStyle = '#413f44'
  ctx.font = '25px monospace'
  ctx.textAlign = 'left'
  for (let i=0; i<rows; i++) {
    const row = Array.from(bytes.slice(i*columns,(i+1)*columns),digits).join(' ')
    ctx.fillText(row,168,y+110+36*i,2064)
  }
  return sheet
}
