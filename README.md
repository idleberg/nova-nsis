# nova-nsis

> [!TIP]
> See the [internal README](/NSIS.novaextension/README.md) for installation and usage instructions.

## Development

### Prerequisites

- [Node.js](https://nodejs.org) v24+
- [pnpm](https://pnpm.io)

If you use [mise](https://mise.jdx.dev), the included `mise.toml` handles both.

### Building

```sh
pnpm install
pnpm run build
```

This builds three artifacts:

- `Scripts/main.cjs` — the extension scripts
- `Server/nsis-lsp` — the [nsis-lsp](https://github.com/idleberg/nsis-lsp) language server, a universal binary built from the npm release pinned as `nsisLspVersion` in `package.json`
- `Syntaxes/libtree-sitter-nsis.dylib` — the tree-sitter parser, which requires a C compiler (Xcode Command Line Tools). The grammar source is pulled from npm automatically; to use a local checkout instead, set `TREE_SITTER_NSIS=/path/to/tree-sitter-nsis`.

## License

This work is licensed under the [MIT License](LICENSE).
