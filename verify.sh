# Run inside a fresh Nix build directory. Compare complete decoded RGB files,
# including the PPM header, against the visually approved plates.
set -uo pipefail
fail() { echo "$*" >&2; exit 1; }
count=0
index="$prints/index.html"
[[ -s $index && -s $prints/style.css && -s $prints/provenance.json ]] || fail "Incomplete gallery"
grep -Fq 'href="https://github.com/pmarreck/jpegxl_procedural_art"' "$index" || fail "Missing source repository link"
declare -A seen
while read -r name width height bytes digest; do
  [[ $name =~ ^[a-z][a-z0-9-]*$ && ! -v seen[$name] ]] || fail "Invalid or duplicate plate $name"
  seen[$name]=1
  base="$prints/$name"
  [[ -s $base.jxl ]] || fail "Missing $name.jxl"
  # Chromium failed native decoding on our probes with five or more hidden channels.
  info=$(jxlinfo "$base.jxl") || fail "Cannot inspect $name"
  [[ ! $info =~ (\+Optional){5} ]] || fail "$name exceeds four hidden channels"
  [[ $(wc -c < "$base.jxl") == "$bytes" ]] || fail "$name changed size"
  cmp "$base.tree" "$sources/$name.tree" || fail "$name source differs"
  jxl_from_tree "$base.tree" "$name.jxl" || fail "$name compilation failed"
  cmp "$base.jxl" "$name.jxl" || fail "$name is not reproducible"
  djxl --quiet --num_threads=0 "$base.jxl" "$name.ppm" || fail "$name decode failed"
  printf '%s  %s.ppm\n' "$digest" "$name" | sha256sum -c - || fail "$name pixels changed"
  [[ $(sed -n '2p;2q' "$name.ppm") == "$width $height" ]] || fail "$name dimensions differ"
  djxl --quiet --num_threads=0 "$base.jxl" "$name.png" || fail "$name preview failed"
  cmp "$base.png" "$name.png" || fail "$name preview differs"
  article=$(sed -n "/<article id=\"$name\">/,/<\\/article>/p" "$index")
  source_tag="<source type=\"image/jxl\" srcset=\"$name.jxl\">"
  [[ $(grep -Fc "$source_tag<img src=\"$name.png\"" "$index") == 2 ]] ||
    fail "Missing JXL or fallback for $name in thumbnail or plate"
  grep -Fq "$source_tag" <<< "$article" || fail "Missing JXL source in $name plate"
  grep -Fq "href=\"#$name\"" "$index" || fail "$name missing from index"
  for label in "href=\"$name.jxl\"" "href=\"$name.tree\"" "src=\"$name.png\"" \
      "$width × $height px" ">$bytes bytes<" "· $(wc -c < "$name.png") bytes"; do
    grep -Fq "$label" <<< "$article" || fail "Missing $name gallery label or link $label"
  done
  # Confirm that the entire displayed hex dump represents the downloadable file.
  hex=$(sed -n '/Entire JXL in hex/,/<\/pre>/{ /</!p; }' <<< "$article" | tr -d '[:space:]')
  [[ $hex == "$(od -An -tx1 -v "$base.jxl" | tr -d '[:space:]')" ]] || fail "$name hex differs"
  ((count+=1))
done < "$spec"
matches=("$sources"/*.tree)
[[ $count -gt 0 && $count == "${#matches[@]}" ]] || fail "Check plate inventory"

node "$studioTest" || fail "WASM studio checks failed"
