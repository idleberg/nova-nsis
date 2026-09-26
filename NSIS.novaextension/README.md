# NSIS for Nova

> [NSIS](https://nsis.sourceforge.io) (Nullsoft Scriptable Install System) support for [Panic's Nova](https://nova.app) editor.

## Features

- Tree-sitter-based syntax highlighting
- Code folding for functions, sections, macros, and preprocessor blocks
- Symbol navigation
- Comment toggling
- Bracket and quote auto-pairing
- Build task assistant

The bundled [nsis-lsp](https://github.com/idleberg/nsis-lsp) language server adds:

- Completions for instructions, preprocessor directives and variables
- Documentation on hover
- Signature help
- Jump to definition for defines, macros and functions
- Code actions
- Diagnostics from `makensis`
- Code formatting, on save

## Requirements

Nova 14 or later.

The [nsis-lsp](https://github.com/idleberg/nsis-lsp) language server ships with the extension. To use a different build, set its path in the extension settings.

## Installation

Install from the [Nova Extension Library](https://extensions.panic.com/), or clone this repository, run `pnpm install && pnpm run build` and double-click `NSIS.novaextension`.

## License

This work is licensed under the [MIT License](LICENSE).
