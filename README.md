# The Weight of Light

**[Open the gallery on GitHub Pages](https://pmarreck.github.io/jpegxl_procedural_art/)**

Nine procedural JPEG XL prints. Together they take **3,586 bytes** and
decode to **5,299,200 pixels**. A text file supplies each image's prediction
rules. The only input to the viewer is a standard JPEG XL file.

[![Folded Range, twenty firs beneath a vermilion sun](https://pmarreck.github.io/jpegxl_procedural_art/range.png)](https://pmarreck.github.io/jpegxl_procedural_art/#range)

## Edit a print

Open [Tree studio](https://pmarreck.github.io/jpegxl_procedural_art/studio.html#loom)
and change `- Select + 1` to `- Weighted + 1`. The weave changes in place.
Select part of the tree to highlight the bytes it uses. Select hex or click
a bit to trace it back to the source. The studio exports the tree, JXL,
[source map](docs/studio.md#read-a-source-map) and an 8 × 10 layout proof
with the entire file printed underneath the image in hex.

[Daybreak](https://pmarreck.github.io/jpegxl_procedural_art/studio.html#daybreak-1)
generates a mountain landscape from the current UTC date. The date picker
lets you explore other days. The URL records the generator version and date.
Save your tree before leaving the page to keep any edits.

The studio runs the pinned C++ compiler and decoder in a Web Worker via
Emscripten. It supports single-frame 8-bit RGB trees up to 1024 × 1024
with up to four hidden channels, orientation and RCT. The WASM loads only
when you open the studio. All processing stays in your browser.

## View offline

From a Git checkout with Nix and flakes enabled, run `./build` (or `nix build`).
Open `result/index.html` in a browser. The gallery works
offline. It asks the browser to decode each JXL directly. The format switch
lets you compare native decoding with the PNG fallback. Each print links to
a full-size PNG, the standalone JXL, and the
editable tree. Expand the two panels below a print to see the source and every
byte in the JXL. The PNGs come straight from `djxl`.

| Print and source | Pixels | JXL bytes | PNG bytes |
| --- | ---: | ---: | ---: |
| [Totality](plates/totality.tree) | 800 × 800 | 444 | 122,968 |
| [Last One Home](plates/home.tree) | 768 × 768 | 863 | 58,164 |
| [O Tannenbaum](plates/carol.tree) | 768 × 768 | 591 | 65,738 |
| [Boreal](plates/borealis.tree) | 960 × 608 | 668 | 136,078 |
| [Folded Range](plates/range.tree) | 960 × 576 | 658 | 134,065 |
| [Spindrift](plates/spindrift.tree) | 896 × 640 | 67 | 463,846 |
| [Loom](plates/loom.tree) | 768 × 768 | 45 | 71,873 |
| [Counterweight](plates/counterweight.tree) | 768 × 768 | 164 | 11,140 |
| [Peridot](plates/peridot.tree) | 768 × 768 | 86 | 494,183 |

## What fits in 45 bytes?

[Loom](plates/loom.tree) starts with one rising red ramp. Each new row uses
a neighboring value and adds one. Two reset rules interrupt the ramp. The
other channels watch red and turn in opposite directions. Their crossings
make the dark diamonds. Change one predictor to weave a different fabric
at the same byte count in the [studio exercise](docs/studio.md).

The [JXL Art Gallery](https://jpegxl.info/art/) introduced this medium.
These are original compositions. The build compiles libjxl's
[`jxl_from_tree`](https://github.com/libjxl/libjxl/blob/v0.13.0/tools/jxl_from_tree.cc)
from the source pinned by Nixpkgs because its regular binary package omits
that developer tool. It encodes a fixed modular decision tree with zero
residuals. All the drawing rules travel in the file. No raster input,
browser script, network connection or custom renderer is involved in viewing.

## Verification

Run `./test`. It uses Nix to prepare the outputs and force a fresh verification
run. Each distributed tree must reproduce its JXL byte for byte. The decoder
must reproduce the PNG and match the dimensions and SHA-256 of the complete
approved RGB PPM in [expected.txt](expected.txt). The checks also cover the
gallery inventory, labels, links and hex dumps. Inspect a new decode before
updating its reference record. Stage new inputs so the Git-backed flake sees them.

Node runs the packaged worker during verification. Both encoding modes must
reproduce the approved pixels, and Original must reproduce each gallery JXL
byte for byte. A pair of edits checks the map against the actual changed bits.

The build was exercised on Linux amd64. The flake also evaluates for Linux
arm64 and macOS arm64. The gallery's provenance file records the source
revision for a clean build on the primary branch.

## Publishing

GitHub Pages serves the `/docs` directory of the `gh-pages` branch. Each
publication is a snapshot of a tested `yolo` build. The live
[provenance file](https://pmarreck.github.io/jpegxl_procedural_art/provenance.json)
identifies the source commit. Pushing changes to `yolo` alone leaves the
published gallery in place.
