# Netizen Code

Netizen Code is a simple code editor for Linux built with TypeScript and Electron.

<img width="662" alt="Screenshot From 2026-12-08 04-08-56" src="https://github.com/user-attachments/assets/4cf11424-c772-4c2f-9b35-3b5a6115933e" />

## Features

- Explore files in the current working directory.
- Edit C, C++, Java, JavaScript, Lua, Bash, Python, Rust, HTML, and CSS.
- Use Visual Studio Code-style keybindings.
- Use IntelliSense and local lint diagnostics.
- Choose from One Dark, Nord, Catppuccin, Tokyo Night, Gruvbox, Solarized, or Everforest editor themes.

## Requirements

- **Arch Linux:** `base-devel`, `git`, `nodejs`, `npm`, `fuse2`.
- **Ubuntu:** `build-essential`, `git`, `nodejs`, `npm`, `libfuse2`.
- **Fedora:** `gcc-c++`, `make`, `git`, `nodejs`, `npm`, `fuse`, `fuse-libs`.

## Building

```sh
npm install && npm run build
```

## Running

```sh
./build/Netizen-Code-0.1.0.AppImage
```
