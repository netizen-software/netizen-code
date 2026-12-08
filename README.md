# Netizen Code

Netizen Code is a simple code editor for Linux built with TypeScript and Electron.

## Features

- Explore files in the current working directory.
- Edit C, C++, Java, JavaScript, Lua, Bash, Python, Rust, HTML, and CSS.
- Use Visual Studio Code-style keybindings.
- Use IntelliSense and local lint diagnostics.
- Inspect Git status and diffs from the workspace.
- Start GDB sessions and inspect breakpoints, call stacks, and variables.

## Requirements

- **Arch Linux:** `base-devel`, `git`, `nodejs`, `npm`, `fuse2`, `gdb`.
- **Ubuntu:** `build-essential`, `git`, `nodejs`, `npm`, `libfuse2`, `gdb`.
- **Fedora:** `gcc-c++`, `make`, `git`, `nodejs`, `npm`, `fuse`, `fuse-libs`, `gdb`.

## Building

```sh
npm install && npm run build
```

## Running

```sh
./build/Netizen-Code-0.1.0.AppImage
```
