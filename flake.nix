{
  description = "Tiny procedural JPEG XL prints";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/c555305170f8bdcc9d420912c04cdf3d6d61d08c";

  outputs = { self, nixpkgs }:
    let
      systems = nixpkgs.lib.genAttrs [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
      provenance = {
        commit = self.rev or null;
        dirty = self ? dirtyRev;
        count = self.revCount or null;
        revision = if self ? rev && self ? revCount
          then "r${toString self.revCount}-${builtins.substring 0 6 self.rev}"
          else if self ? dirtyRev then "Working copy" else "Unknown revision";
      };
    in {
      packages = systems (system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          # The public libjxl package omits this internal tool.
          compiler = pkgs.stdenv.mkDerivation {
            pname = "jxl-from-tree";
            inherit (pkgs.libjxl) version src;
            strictDeps = true;
            nativeBuildInputs = with pkgs; [ cmake ninja pkg-config ];
            buildInputs = with pkgs; [ brotli libhwy lcms2 libjpeg libpng zlib ];
            cmakeFlags = [
              "-DJPEGXL_ENABLE_DEVTOOLS=ON"
              "-DBUILD_SHARED_LIBS=OFF"
              "-DBUILD_TESTING=OFF"
              "-DJPEGXL_ENABLE_BENCHMARK=OFF"
              "-DJPEGXL_ENABLE_SJPEG=OFF"
              "-DJPEGXL_ENABLE_SKCMS=OFF"
              "-DJPEGXL_FORCE_SYSTEM_LCMS2=ON"
              "-DJPEGXL_FORCE_SYSTEM_BROTLI=ON"
              "-DJPEGXL_FORCE_SYSTEM_HWY=ON"
            ];
            env.NIX_CFLAGS_COMPILE = "-O1";
            ninjaFlags = [ "jxl_from_tree" ];
            installPhase = ''
              install -Dm755 tools/jxl_from_tree "$out/bin/jxl_from_tree"
            '';
          };
          tools = [ compiler pkgs.libjxl.bin ];
          engine = import ./wasm { inherit pkgs; };
          prints = pkgs.runCommand "jxl-prints" {
            nativeBuildInputs = tools;
            sources = ./plates;
          } ''
            mkdir "$out"
            cd "$out"
            for source in "$sources"/*.tree; do
              id=$(basename "$source" .tree)
              cp "$source" "$id.tree"
              jxl_from_tree "$id.tree" "$id.jxl"
              djxl --quiet --num_threads=0 "$id.jxl" "$id.png"
            done
          '';
          gallery = pkgs.runCommand "the-weight-of-light" {
            inherit (provenance) revision;
            inherit engine;
            studio = ./studio;
            nativeBuildInputs = [ pkgs.nodejs ];
          } ''
            mkdir "$out"
            cd "$out"
            cp ${prints}/* .
            cp ${./style.css} style.css
            echo '${builtins.toJSON provenance}' > provenance.json
            bash ${./gallery.sh} > index.html
            bash "$studio/build.sh"
          '';
          verify = pkgs.runCommand "check-prints" {
            studioTest = ./check-studio.cjs;
            nativeBuildInputs = tools ++ [ pkgs.nodejs ];
            sources = ./plates;
            spec = ./expected.txt;
            prints = gallery;
          } ''
            bash ${./verify.sh}
            touch "$out"
          '';
        in { studio = engine; inherit compiler verify; decoder = pkgs.libjxl.bin; default = gallery; });
      checks = systems (system: { inherit (self.packages.${system}) verify; });
    };
}
