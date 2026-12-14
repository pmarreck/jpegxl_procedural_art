# Run inside a fresh Nix build directory. Compare complete decoded RGB files,
# including the PPM header, against the visually approved plates.
set -uo pipefail
fail() { echo "$*" >&2; exit 1; }
count=0
while read -r name width height bytes digest; do
  base="$prints/$name"
  [[ -s $base.jxl ]] || fail "Missing $name.jxl"
  [[ $(wc -c < "$base.jxl") == "$bytes" ]] || fail "$name changed size"
  cmp "$base.tree" "$sources/$name.tree" || fail "$name source differs"
  jxl_from_tree "$base.tree" "$name.jxl" || fail "$name compilation failed"
  cmp "$base.jxl" "$name.jxl" || fail "$name is not reproducible"
  djxl --quiet --num_threads=0 "$base.jxl" "$name.ppm" || fail "$name decode failed"
  printf '%s  %s.ppm\n' "$digest" "$name" | sha256sum -c - || fail "$name pixels changed"
  [[ $(sed -n '2p;2q' "$name.ppm") == "$width $height" ]] || fail "$name dimensions differ"
  djxl --quiet --num_threads=0 "$base.jxl" "$name.png" || fail "$name preview failed"
  cmp "$base.png" "$name.png" || fail "$name preview differs"
  ((count+=1))
done < "$spec"
matches=("$sources"/*.tree)
[[ $count -gt 0 && $count == "${#matches[@]}" ]] || fail "Check plate inventory"
