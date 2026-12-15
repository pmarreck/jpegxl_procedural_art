// Entry point for one in-memory compile. Decode the resulting file with the
// public API so the map and the preview describe exactly the bytes we offer.
#include <jxl/decode.h>
#include <jxl/decode_cxx.h>

#include <algorithm>
#include <fstream>
#include <iterator>
#include <vector>

namespace studio {
bool direct;
bool reading_rct;
static std::vector<uint8_t> input;
static std::ofstream trace;
static size_t base;

void Start(const uint8_t* data, size_t size, size_t pos) {
  // The decoder can stage the group separately. Locate the entire group,
  // refusing ambiguous matches instead of guessing a file offset.
  auto it = std::search(input.begin(), input.end(), data, data + size);
  if (size == 0 || it == input.end() ||
      std::search(it + 1, input.end(), data, data + size) != input.end()) {
    trace.setstate(std::ios::failbit);
    return;
  }
  base = 8 * (it - input.begin());
  trace << base + pos << ' ';
}

void Codes(size_t pos, bool prefix) {
  trace << base + pos << ' ' << prefix << '\n';
}

void Read(size_t context, size_t value, size_t end, size_t left, size_t origin) {
  trace << context << ' ' << value << ' ' << base + end << ' ' << left
        << ' ' << origin << '\n';
}

bool Preview() {
  std::ifstream file("print.jxl", std::ios::binary);
  input.assign(std::istreambuf_iterator<char>(file), {});
  trace.clear();
  trace.open("trace");
  auto dec = JxlDecoderMake(nullptr);
  auto* d = dec.get();
  if (!d || JxlDecoderSubscribeEvents(d, JXL_DEC_BASIC_INFO | JXL_DEC_FULL_IMAGE)
                != JXL_DEC_SUCCESS ||
      JxlDecoderSetInput(d, input.data(), input.size()) != JXL_DEC_SUCCESS)
    return false;
  JxlDecoderCloseInput(d);
  JxlPixelFormat fmt{4, JXL_TYPE_UINT8, JXL_NATIVE_ENDIAN, 0};
  JxlBasicInfo info{};
  std::vector<uint8_t> rgba;
  bool full = false;
  for (;;) {
    switch (JxlDecoderProcessInput(d)) {
      case JXL_DEC_BASIC_INFO:
        if (JxlDecoderGetBasicInfo(d, &info) != JXL_DEC_SUCCESS) return false;
        break;
      case JXL_DEC_NEED_IMAGE_OUT_BUFFER:
        rgba.resize(4 * info.xsize * info.ysize);
        if (JxlDecoderSetImageOutBuffer(d, &fmt, rgba.data(), rgba.size())
                != JXL_DEC_SUCCESS) return false;
        break;
      case JXL_DEC_FULL_IMAGE:
        full = true;
        break;
      case JXL_DEC_SUCCESS:
        if (!full || !trace.good()) return false;
        trace.close();
        std::ofstream("size") << info.xsize << ' ' << info.ysize;
        return std::ofstream("rgba", std::ios::binary)
            .write(reinterpret_cast<const char*>(rgba.data()), rgba.size()).good();
      default:
        return false;
    }
  }
}
}  // namespace studio

int main(int argc, char** argv) {
  studio::direct = argc > 1 && argv[1][0] == '1';
  if (!jpegxl::tools::JxlFromTree("input.tree", "print.jxl", nullptr)) return 1;
  return studio::Preview() ? 0 : 2;
}

// All studio images fit in one modular group, sharing the tree reader base.
namespace studio {
void Rct(size_t start, size_t end, size_t value) {
  trace << 6 << ' ' << value << ' ' << base + end << ' ' << base + start
        << " 0\n";
}
}  // namespace studio
