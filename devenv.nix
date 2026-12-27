{
  pkgs,
  lib,
  config,
  ...
}:

let
  targets = builtins.fromJSON (builtins.readFile ./ci/targets.json);
  hasCrate = builtins.pathExists ./Cargo.toml;
in
{
  packages = [
    pkgs.git
    pkgs.coreutils
    pkgs.jre_headless
    pkgs.nodejs_22
  ];

  # The v1.8.0 release asset was replaced in place. Pin the TLA+ project's
  # checked-in JAR instead. Keep specs/README.md and site/build.mjs in sync.
  env.TLA_JAR = "${pkgs.fetchurl {
    url = "https://raw.githubusercontent.com/tlaplus/vscode-tlaplus/96ad1f0b73619c56909928f4e1c2d7437060b8b3/tools/tla2tools.jar";
    hash = "sha256-yVPGY5SAQfaxmJNZUiM6rMCb74F4TJKayybq4Hvtxyw=";
  }}";

  languages.rust = {
    enable = true;
    channel = "nightly";
    components = [
      "rustc"
      "cargo"
      "clippy"
      "rustfmt"
      "rust-analyzer"
      "rust-src"
      "miri"
    ];
    version = "latest";
    cranelift.enable = true;
    lsp.enable = true;
    inherit targets;
  };

  # CI needs only one cross target per runner, plus the native toolchain.
  profiles =
    lib.genAttrs targets (target: {
      module.languages.rust = {
        targets = lib.mkForce [ target ];
        components = lib.mkForce [
          "cargo"
          "rustc"
          "rust-src"
          "miri"
        ];
        cranelift.enable = false;
        lsp.enable = false;
      };
    })
    // {
      site.module.languages.rust.enable = false;
      # Hosted Graphify needs only the MCP client, not a Rust toolchain.
      graphify.module = {
        languages.rust.enable = false;
        scripts.priory-graph.exec = ''
          cd "$DEVENV_ROOT"
          exec omp --only-mcp=graphify "$@"
        '';
      };
      benchmarks.module = {
        packages = [ pkgs.cargo-codspeed ];
        languages.rust = {
          targets = lib.mkForce [ ];
          components = lib.mkForce [
            "cargo"
            "rustc"
          ];
          cranelift.enable = false;
          lsp.enable = false;
        };
      };
    };

  tasks = {
    "priory:check".exec = ''
      java -version
      test -r "$TLA_JAR"
      node --version
      cargo fmt --manifest-path ci/Cargo.toml --check
      ${lib.optionalString hasCrate "cargo check"}
    '';
    "priory:test" = {
      exec = ''bash ci/target.sh "$(rustc --print host-tuple)"'';
      after = [ "priory:check" ];
    };
  };

  git-hooks.hooks = {
    shellcheck.enable = true;
    # Both upstream hooks run Cargo; use standalone rustfmt before S0 closes.
    rustfmt.enable = hasCrate;
    clippy.enable = hasCrate;
    fixture-format = {
      enable = config.languages.rust.enable && builtins.elem "rustfmt" config.languages.rust.components;
      name = "Format CI fixtures and benchmarks";
      entry = "${config.languages.rust.toolchainPackage}/bin/rustfmt --edition 2024 --check";
      files = "^ci/.*\\.rs$";
    };
  };

}
