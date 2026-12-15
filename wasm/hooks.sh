# Hooks in the pinned libjxl. Keep the native generator unchanged.
set -eu
sed -i '/^int main(/,$d' tools/jxl_from_tree.cc
cat "$engine" >> tools/jxl_from_tree.cc
sed -i '1i namespace studio { extern bool direct; }
  /EntropyEncodingData tree_code;/a\    if (studio::direct) { params.force_huffman = true; params.lz77_method = HistogramParams::LZ77Method::kNone; }
' lib/jxl/enc_modular.cc
sed -i '/bool UsesLZ77()/a\  size_t Remaining() const { return num_to_copy_; }\n  size_t Origin() const { return copy_pos_ ? copy_pos_ - 1 : 0; }
' lib/jxl/dec_ans.h
sed -i '
  /^namespace jxl {/i namespace studio { void Start(const uint8_t*, size_t, size_t); void Codes(size_t, bool); void Read(size_t, size_t, size_t, size_t, size_t); }
  /size_t to_decode = 1;/a\  auto read = [reader](size_t ctx, BitReader* bits, const std::vector<uint8_t>\& map) {\n    auto v = reader->ReadHybridUint(ctx, bits, map);\n    studio::Read(ctx, v, bits->TotalBitsConsumed(), reader->Remaining(), reader->Origin());\n    return v;\n  };
  s/reader->ReadHybridUint(/read(/g
  /ANSCode tree_code;/a\  studio::Start(br->FirstByte(), br->TotalBytes(), br->TotalBitsConsumed());
  /JXL_RETURN_IF_ERROR(DecodeTree(br, /i\  studio::Codes(br->TotalBitsConsumed(), tree_code.use_prefix_code);
' lib/jxl/modular/encoding/dec_ma.cc
test "$(grep -c 'read(k' lib/jxl/modular/encoding/dec_ma.cc)" = 6

# RCT is a group transform following the tree. Observe the field as read
# rather than assuming a fixed group header length.
sed -i '
  /^namespace jxl {/i namespace studio { extern bool reading_rct; }
  /if (visitor->Conditional(id == TransformId::kRCT)) {/a\    studio::reading_rct = visitor->IsReading();
  /if (rct_type >= 42)/i\    studio::reading_rct = false;
' lib/jxl/modular/transform/transform.cc
sed -i '
  /^namespace jxl {/i namespace studio { extern bool reading_rct; void Rct(size_t, size_t, size_t); }
  /\*value = U32Coder::Read(dist, reader_);/i\    const size_t start = reader_->TotalBitsConsumed();
  /\*value = U32Coder::Read(dist, reader_);/a\    if (studio::reading_rct) studio::Rct(start, reader_->TotalBitsConsumed(), *value);
' lib/jxl/fields.cc
