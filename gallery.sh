# Generate a self-contained directory of unmodified decodes, sources and prints.
# The plate order here also sets the reading order of the contact sheet.
set -uo pipefail
fail() { echo "$*" >&2; exit 1; }
declare -A titles captions descriptions sizes widths heights
order=()
bytes=0
pixels=0
plate() {
  local id=$1 w h size
  [[ -s $id.jxl && -s $id.png && -s $id.tree ]] || fail "Missing plate $id"
  [[ ! -v titles[$id] ]] || fail "Duplicate plate $id"
  # PNG's IHDR stores width and height as big-endian integers at offset 16.
  read -r w h < <(od -An -j16 -N8 --endian=big -tu4 "$id.png") || fail "Invalid PNG $id"
  size=$(wc -c < "$id.jxl") || fail "Missing JXL $id"
  order+=("$id")
  titles[$id]=$2
  descriptions[$id]=$3
  captions[$id]=$4
  widths[$id]=$w
  heights[$id]=$h
  sizes[$id]=$size
  ((bytes+=size, pixels+=w*h))
}

plate totality 'Totality' \
  'A dark disk edged in white fire casts a broken reflection across a midnight sea.' \
  'The sea begins at row 451. There the decoder stops measuring the curve of the eclipse and carries its width straight down the water. The same rule that breaks the reflection into ripples scatters stars across the sky.'
plate home 'Last One Home' \
  'Footprints lead through snow to the lit windows of a red house. Smoke curls into a plum sky.' \
  'At row 232 the decoder trades the curl of smoke for three rooflines. At row 623 it uses the same channel again to trace the path. A counter alternates left and right footprints.'
plate carol 'O Tannenbaum' \
  'A Christmas tree with a sharp gold star, red and yellow lights and two gifts in the snow.' \
  'Watch what happens to a snowflake when it lands on a branch. The decoder reads the same diamond as a point of light. A second distance field stretches the star into four long rays.'
plate borealis 'Boreal' \
  'Green and violet northern lights above a full moon and tiers of snow-covered blue firs.' \
  'The two curtains of light follow the same changes of slope. Down in the forest, a counter starts over each time it meets a branch. Its first five rows hold the snow.'
plate range 'Folded Range' \
  'Three ranks of teal and apricot firs overlap a vermilion sun.' \
  'Twenty negative numbers mark the treetops. Each counts up to −1, then becomes a trunk. As the trunk grows, it lends its height to the branches. Each diagonal step spends a little of that height.'
plate spindrift 'Spindrift' \
  'Luminous blue ridges break into a lace of foam against black.' \
  'The top row starts with a short ramp and settles into a constant. The AvgAll predictor carries that disturbance down the image. Each time the sample above passes 233, the next prediction drops by 212.'
plate loom 'Loom' \
  'A row of translucent rainbow folds crosses a band of dark diamonds.' \
  'Red rises in steps of five along the top edge. Below it, the Select predictor chooses between two neighbors. Whenever red passes 150, green and blue exchange diagonals.'
plate counterweight 'Counterweight' \
  'Heavy black bars frame an ivory square above a red base, balanced by blue and yellow strips.' \
  'A study after Piet Mondrian. A broad red block anchors the bottom edge. A sliver of blue at the upper right answers the tall blue panel on the left. One hidden channel divides the surface into five inks.'
plate peridot 'Peridot' \
  'Lime facets and pink seams cut diagonally through a dark field.' \
  'Three color ramps enter from the top and both sides. A hidden counter tells each one when to turn. A reversible color transform gives the facets their acid green.'

files=(*.tree)
[[ ${#files[@]} == "${#order[@]}" ]] || fail "Every print needs a caption"
printf -v total '%d,%03d' "$((bytes/1000))" "$((bytes%1000))"
printf -v area '%d,%03d,%03d' "$((pixels/1000000))" "$((pixels/1000%1000))" "$((pixels%1000))"

cat <<HTML
<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Weight of Light · JPEG XL</title>
<meta name="description" content="${#order[@]} original JPEG XL prints in $total bytes. See the pictures, edit their prediction trees and inspect every byte.">
<meta property="og:title" content="The Weight of Light">
<meta property="og:image" content="https://pmarreck.github.io/jpegxl_procedural_art/range.png">
<meta property="og:image:alt" content="${descriptions[range]}">
<link rel="stylesheet" href="style.css">
<body id="top">
<header>
<div class="small line"><span>Procedural prints</span>
<div id="formats" role="group" aria-label="Image format" hidden>
<button id="jxl" type="button">JPEG XL</button><button id="png" type="button">PNG</button>
</div></div>
<div id="notice" role="status"></div>
<h1>The Weight <i>of Light</i></h1>
<p><strong>$total bytes</strong> across ${#order[@]} files. A standard decoder draws all $area pixels.</p>
<p class="studio"><a href="studio.html#loom">Open tree studio ↗</a> &nbsp; <a href="studio.html#daybreak-1">Today’s Daybreak ↗</a></p>
</header>
<nav aria-label="Jump to a print">
HTML
i=0
for id in "${order[@]}"; do
  ((++i))
  cat <<HTML
<a href="#$id" style="--ratio: ${widths[$id]} / ${heights[$id]}">
<picture><source type="image/jxl" srcset="$id.jxl"><img src="$id.png" alt=""></picture>
<span><b>0$i</b> ${titles[$id]} <em>${sizes[$id]} B</em></span></a>
HTML
done
echo '</nav><main>'
i=0
for id in "${order[@]}"; do
  ((++i))
  w=${widths[$id]}
  h=${heights[$id]}
  n=${sizes[$id]}
  preview=$(wc -c < "$id.png")
  cat <<HTML
<article id="$id">
<a class="image" href="$id.jxl"><picture><source type="image/jxl" srcset="$id.jxl"><img src="$id.png" width="$w" height="$h" alt="${descriptions[$id]}"></picture></a>
<div class="caption">
<div class="small line"><span>Plate 0$i</span><a href="#top">Index ↑</a></div>
<h2>${titles[$id]}</h2>
<div class="spec"><strong>$n bytes</strong> &nbsp; $w × $h px</div>
<p>${captions[$id]}</p>
<div class="links"><a href="studio.html#$id">Edit tree ↗</a><a download href="$id.jxl">Save JXL ↓</a><a download href="$id.tree">Source ↓</a></div>
<a class="preview" href="$id.png">PNG preview · $preview bytes</a>
</div>
<div class="notes">
<details><summary>Prediction tree</summary><pre>
HTML
  sed 's/\&/\&amp;/g;s/</\&lt;/g;s/>/\&gt;/g' "$id.tree" || fail "Cannot read $id"
  echo '</pre></details><details><summary>Entire JXL in hex</summary><pre>'
  od -An -v -tx1 "$id.jxl" || fail "Cannot read $id"
  echo '</pre></details></div></article>'
done
cat <<HTML
</main>
<footer>
<h2>How it works</h2>
<p>Each file carries a decision tree. For every sample, the decoder follows its branches, predicts a value from nearby samples, then adds an offset. The residuals are all zero. A hidden channel lets the decoder keep intermediate values, such as a distance, without displaying them.</p>
<p>The gallery lets your browser decode the original JPEG XL files. Use the switch at the top to compare them with PNGs decoded by djxl. The download links always give you the original JPEG XL and its source.</p>
<div class="small line"><a href="provenance.json">$revision</a><a href="https://github.com/pmarreck/jpegxl_procedural_art">GitHub</a><a href="#top">Index ↑</a></div>
</footer>
<script>
const formats = document.getElementById('formats')
const notice = document.getElementById('notice')
const pictures = [...document.querySelectorAll('picture')]
function selectFormat(jxl, message = '') {
  for (const picture of pictures) {
    const source = picture.querySelector('source')
    const image = picture.querySelector('img')
    source.media = jxl ? 'all' : 'not all'
    const link = picture.closest('a.image')
    if (link) link.href = jxl ? source.srcset : image.src
  }
  document.getElementById('jxl').setAttribute('aria-pressed', jxl)
  document.getElementById('png').setAttribute('aria-pressed', !jxl)
  notice.textContent = message
}
function fallback() {
  selectFormat(false, 'This browser could not display every JPEG XL. Showing PNGs.')
}
for (const img of document.images) {
  img.addEventListener('error', () => {
    if (img.currentSrc.endsWith('.jxl')) fallback()
  })
}
window.addEventListener('load', () => {
  const images = [...document.images]
  if (images.every(img => img.naturalWidth && img.currentSrc.endsWith('.jxl'))) selectFormat(true)
  else fallback()
  formats.hidden = false
})
formats.addEventListener('click', event => {
  if (event.target.id === 'png') selectFormat(false)
  if (event.target.id === 'jxl') {
    // An explicit request tries the files even if MIME support was not advertised.
    for (const source of document.querySelectorAll('source')) source.removeAttribute('type')
    selectFormat(true)
  }
})
</script>
</body></html>
HTML
