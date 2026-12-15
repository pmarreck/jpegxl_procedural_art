# Studio exercise · change the weave

A proposed `jxl-art` skill would teach three operations with the pinned
compiler and a stock decoder. First make an interesting field with a predictor.
Then use it to steer other channels. Finally, read back the actual file and
compare the image and byte cost. This exercise is a small acceptance test for
a fresh session. It needs only this checkout, Nix and ordinary shell tools.

## Read a source map

In [Loom](https://pmarreck.github.io/jpegxl_procedural_art/studio.html#loom),
select the predictor `Select` near the end of the tree. It occupies file
bits 318 through 322, straddling bytes 39 and 40. Click bit 318 to go back
to the predictor. Offsets start at zero and bits run low to high within
each byte. In exported JSON, `lo` and `hi` index UTF-16 source units and
`from` and `to` index file bits. Both end offsets are exclusive.

The worker records how many bits libjxl consumes for each field while
decoding the compiled bytes. It walks the source tree breadth first,
checks the property, predictor and signed values against the decoder
trace, then joins the two. Several entries can name the same source
range. For example, a leaf implies two multiplier fields. Comments
have no corresponding bits.

In Original mode a field can consume zero new bits. ANS carries state
across symbols. A read can refill that state for later symbols. Blue
indicates a shared range, including the initial state or codebook when
a field takes no new bits. The exported map records such reads with
equal start and end offsets. The map describes reads during this decode.
Changing a single offset can also change the tables or later bit positions.
Prefix codes forces Huffman coding and disables LZ77 for clearer boundaries.

## Make Twill

Run from the repository root. Keep experiments under the ignored `.local`
directory so they stay separate from the curated plates.

```sh
./build
compiler=$(nix build .#compiler -o result-compiler --print-out-paths)
decoder=$(nix build .#decoder -o result-decoder --print-out-paths)
mkdir -p .local
study=$(mktemp -d .local/twill.XXXXXXXX)
sed 's/- Select + 1/- Weighted + 1/' plates/loom.tree > "$study/twill.tree"
"$compiler/bin/jxl_from_tree" "$study/twill.tree" "$study/twill.jxl"
"$decoder/bin/djxl" --quiet --num_threads=0 "$study/twill.jxl" "$study/twill.png"
"$decoder/bin/djxl" --quiet --num_threads=0 "$study/twill.jxl" "$study/twill.ppm"
wc -c "$study/twill.jxl"
sha256sum "$study/twill.ppm"
```

Compare the new PNG with `result/loom.png`. The single band of diamonds
breaks into densely spaced diagonal ridges. Both files are 45 bytes at
768 × 768. The measured SHA-256 of Twill's PPM with the pinned decoder is
`b739d6fc02fc644359eb8bd044e6746e28f66e4ba8735e54274bee6aa68748f9`.
A byte count alone would miss the change.

## Read the rules

- An `if property > threshold` consumes two subtrees, true first. A leaf such
  as `- NW - 2` takes the sample diagonally above and to the left and subtracts
  two. Indentation is for readers. The [parser](https://github.com/libjxl/libjxl/blob/v0.13.0/tools/jxl_from_tree.cc)
  and [predictor arithmetic](https://github.com/libjxl/libjxl/blob/v0.13.0/lib/jxl/modular/encoding/context_predict.h)
  give the exact vocabulary and boundary behavior.
- In Loom, `Prev` in green and `PPrev` in blue both read red. In Peridot,
  `HiddenChannel 1` puts a counter first. Each successive channel must look
  one step farther back to read that same counter.
- To draw a circle, approximate squared distance by summing stepped slopes.
  In Totality the first row walks west to east, adding a slope that changes
  every 32 columns. Subsequent rows add a vertical slope to the north sample.
  Thresholds cut rings out of the field. At the horizon, `- N 0` holds it
  still while a second channel keeps moving.
- In Folded Range, find the pair of tests around `x > 200`. Change the seed
  from `-44` to `-110` to lower that treetop by 66 rows. The neighboring trees
  keep their own schedules. This is a useful test of channel independence.

## Reuse a channel

Chromium decoded our test files with up to four hidden channels. With five
or more it failed, even though `djxl` still decoded the files. The gallery
checks this limit on the compiled prints with `jxlinfo`.

Look at channel 2 in [Last One Home](../plates/home.tree). Once the smoke
reaches the chimney, row 232 starts a new calculation for the roofs. Below
the houses, row 623 starts a third one for the footprints. Red doubles as
a palette index, so green and blue can find their colors without another
hidden channel.

## Curate the output

Change one rule at a time. Compare full decodes at the same scale, including
the edges. Check the final JXL with `wc -c` and open the PNG before choosing.
One early distance field compiled successfully but failed to decode. Its tree
tested `x > 0` again inside the true branch of the same test. Remove unreachable
splits and decode again. Another edit removed redundant color tests and saved
ten bytes from Totality with identical decoded pixels.

A reusable skill should include these experiments and a decode check. Keep
palette and composition choices open. The next qualification step is for an
independent session to reproduce Twill and then design a new print from a
different seed.
