{ pkgs }:
pkgs.stdenvNoCC.mkDerivation {
  pname = "tree-studio";
  inherit (pkgs.libjxl) src version;
  nativeBuildInputs = with pkgs; [ emscripten cmake ninja nodejs ];
  dontUseCmakeConfigure = true;
  dontUseNinjaBuild = true;
  dontUseNinjaInstall = true;
  engine = ./engine.cc;
  postPatch = ''
    mkdir third_party/lcms/.git
    bash ${./hooks.sh}
    # jxl_from_tree uses no PNG codec. Avoid an online Emscripten port.
    sed -i '/USE_LIBPNG=1/d' tools/CMakeLists.txt
    echo 'target_link_options(jxl_from_tree PRIVATE -sMODULARIZE=1 -sEXPORT_NAME=TreeEngine -sEXPORTED_RUNTIME_METHODS=FS,callMain -sINVOKE_RUN=0 -sSTACK_SIZE=4194304 -sMAXIMUM_MEMORY=536870912 -sSINGLE_FILE=1 -sENVIRONMENT=worker,node)' >> tools/CMakeLists.txt
  '';
  configurePhase = ''
    export HOME=$TMPDIR EM_CACHE=$TMPDIR/cache
    cp -r ${pkgs.emscripten}/share/emscripten/cache "$EM_CACHE"
    chmod -R u+w "$EM_CACHE"
    emcmake cmake -S . -B web -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_TRY_COMPILE_TARGET_TYPE=STATIC_LIBRARY \
      -DCMAKE_CXX_FLAGS_RELEASE="-O2 -DNDEBUG" -DCMAKE_C_FLAGS_RELEASE="-O2 -DNDEBUG" \
      -DCMAKE_POLICY_VERSION_MINIMUM=3.5 -DBUILD_TESTING=OFF -DBUILD_SHARED_LIBS=OFF \
      -DJPEGXL_ENABLE_DEVTOOLS=ON -DJPEGXL_ENABLE_WASM_THREADS=OFF \
      -DJPEGXL_ENABLE_BENCHMARK=OFF -DJPEGXL_ENABLE_SJPEG=OFF \
      -DJPEGXL_ENABLE_SKCMS=OFF -DJPEGXL_BUNDLE_LIBPNG=OFF \
      -DJPEGXL_ENABLE_EXAMPLES=OFF -DJPEGXL_ENABLE_JNI=OFF
  '';
  buildPhase = ''
    ninja -C web -j "$NIX_BUILD_CORES" jxl_from_tree
  '';
  installPhase = ''
    mkdir "$out"
    cp web/tools/jxl_from_tree.js "$out/engine.js"
    for file in LICENSE AUTHORS third_party/{highway,brotli,lcms}/LICENSE ${pkgs.emscripten}/share/emscripten/LICENSE; do
      echo "==== $(basename "$(dirname "$file")") ===="
      cat "$file"
      echo
    done > "$out/licenses.txt"
  '';
}
