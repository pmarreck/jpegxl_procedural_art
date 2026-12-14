{
  description = "Tiny procedural JPEG XL prints";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/c555305170f8bdcc9d420912c04cdf3d6d61d08c";

  outputs = { self, nixpkgs }:
    let
      systems = nixpkgs.lib.genAttrs [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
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
          verify = pkgs.runCommand "check-prints" {
            nativeBuildInputs = tools;
            sources = ./plates;
            spec = ./expected.txt;
            inherit prints;
          } ''
            bash ${./verify.sh}
            touch "$out"
          '';
        in { inherit compiler verify; default = prints; });
      checks = systems (system: { inherit (self.packages.${system}) verify; });
    };
}
