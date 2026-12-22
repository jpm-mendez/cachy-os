<a href="https://jpm-mendez.github.io/cachy-os/"><picture><source media="(prefers-reduced-motion: reduce)" srcset="assets/banner/cachy-os-banner-still.webp"><img src="assets/banner/cachy-os-banner-nod.webp" alt="CachyOS dotfiles" width="100%"></picture></a>

# CachyOS Dotfiles

A minimal monochrome Hyprland desktop built around **Caelestia Shell**, featuring a native `1920×1080` monochrome wallpaper, switchable accent colors, and keyboard-driven navigation.

**[Open the interactive showcase ↗](https://jpm-mendez.github.io/cachy-os/)** · [Install & rollback](docs/INSTALL.md) · [Shortcuts](docs/SHORTCUTS.md) · [Animated SVG banner](assets/banner/cachy-os-banner.svg)

## Full Walkthrough Demo

<p align="center">
  <img src="docs/media/demo.webp" alt="Full desktop walkthrough showing Dashboard, Media, Performance, Weather, Sidebar, Utilities, Launcher, Desktop Controls, Settings, and Session menu" width="100%">
</p>

Includes clean desktop → **Dashboard** → **Media** → **Performance** → **Weather** → **Sidebar** → **Utilities** → **Launcher** → **Desktop Controls** → **Nexus Settings** → **Session / Shutdown menu**.

## Screenshots

| Clean Desktop | Dashboard |
| :---: | :---: |
| ![Clean desktop](docs/media/desktop.png) | ![Dashboard overview](docs/media/dashboard.png) |
| **Media** | **Performance** |
| ![Media player](docs/media/media.png) | ![Performance monitor](docs/media/performance.png) |
| **Weather** | **Sidebar & Quick Toggles** |
| ![Weather forecast](docs/media/weather.png) | ![Sidebar and notifications](docs/media/sidebar.png) |
| **Application Launcher** | **Desktop Controls** |
| ![Application launcher](docs/media/launcher.png) | ![Desktop controls](docs/media/controls.png) |
| **Nexus Settings** | **Session / Shutdown Menu** |
| ![Nexus settings](docs/media/settings.png) | ![Session menu](docs/media/session.png) |

## Install & Rollback

```sh
git clone https://github.com/jpm-mendez/cachy-os.git
cd cachy-os
./install.sh doctor
./install.sh plan --profile laptop --with shell-patch
```

After reviewing the plan, follow [docs/INSTALL.md](docs/INSTALL.md) to apply, run `./install.sh verify`, and keep the transaction ID for rollback:

```sh
./install.sh rollback --transaction <TRANSACTION_ID>
```

## Included Assets

- **Wallpaper:** [`assets/wallpaper/girl_wallpaper_1920x1080.png`](assets/wallpaper/girl_wallpaper_1920x1080.png) (native `1920×1080` lossless PNG)
- **Banner:** [`assets/banner/cachy-os-banner.svg`](assets/banner/cachy-os-banner.svg) (calm 6s animated SVG), `cachy-os-banner-nod.webp`, and reduced-motion `cachy-os-banner-still.webp`

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Compatibility](docs/COMPATIBILITY.md) · [VS Code setup](docs/VSCODE.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Updates](docs/UPDATE.md) · [Showcase (`gh-pages`)](https://github.com/jpm-mendez/cachy-os/tree/gh-pages) · [License](LICENSE)
