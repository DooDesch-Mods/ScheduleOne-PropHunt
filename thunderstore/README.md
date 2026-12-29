# PropHunt - Hide as a Prop, or Hunt Them Down

> 🛟 **Need help or found a bug?** Get support at [support.doodesch.de/prophunt](https://support.doodesch.de/prophunt).

> ⚠️ **A required mod is missing on Thunderstore?** Thunderstore sometimes takes one of my library mods off its listing, and then r2modman and Gale can't install it. Get it from Nexus Mods or GitHub instead and put the DLL into the `Mods` folder of your profile. Stuck? Ask in the [Discord](https://mods.doodesch.de).
>
> - **SideHustle:** [Nexus Mods](https://www.nexusmods.com/schedule1/mods/2232) · [GitHub](https://github.com/DooDesch-Mods/ScheduleOne-SideHustle/releases/latest)
> - **WhatsDab:** [Nexus Mods](https://www.nexusmods.com/schedule1/mods/2361) · [GitHub](https://github.com/DooDesch-Mods/ScheduleOne-WhatsDab/releases/latest)
> - **Sideload:** [Nexus Mods](https://www.nexusmods.com/schedule1/mods/2360) · [GitHub](https://github.com/DooDesch-Mods/ScheduleOne-Sideload/releases/latest)

> 🕕 **Updates on Thunderstore:** To avoid flooding Thunderstore with small releases, I upload there at most once a day, so it can be a bit behind. If you want the newest version right away, get it from [Nexus Mods](https://www.nexusmods.com/schedule1/mods/2283) or [GitHub](https://github.com/DooDesch-Mods/ScheduleOne-PropHunt/releases/latest).

> A multiplayer prop-hunt gamemode for Schedule I - as far as I know the first prop hunt for
> this game. Hiders look at any world prop and become an exact copy of it (a crate, a bin, a
> traffic cone) and blend into the map; hunters get a weapon and track them down before the
> timer runs out. Hosted and launched from the [Side Hustle](https://thunderstore.io/c/schedule-i/p/DooDesch/SideHustle/)
> menu and run from your in-game phone. Built on [S1API](https://github.com/ifBars/S1API).

> 🌐 **Looking for a round?** Open PropHunt lobbies are listed live at
> **[SideHustle.doodesch.de](https://sidehustle.doodesch.de)** - how many players are in, and what the session runs.
> You still join from the Side Hustle menu in-game.

![Version](https://img.shields.io/badge/version-1.5.1-blue)
![Game](https://img.shields.io/badge/game-Schedule%20I-purple)
![MelonLoader](https://img.shields.io/badge/MelonLoader-0.7.3+-green)
![S1API](https://img.shields.io/badge/S1API-required-orange)
[![Discord](https://mods.doodesch.de/img/badge.svg)](https://mods.doodesch.de) [![Polyfill](https://polyfill.doomods.com/badge/prophunt.svg)](https://polyfill.doomods.com/mod/prophunt)

[![MLVScan PropHunt.dll](https://mlvscan.com/attestations/att_7Etl_5AYm8KNmujdXVhhmuZs/badge.svg)](https://mlvscan.com/attestations/att_7Etl_5AYm8KNmujdXVhhmuZs)

![The PropHunt phone app next to a hider among the trash cans](https://raw.githubusercontent.com/DooDesch-Mods/ScheduleOne-PropHunt/main/docs/img/header.jpg)

## Features

- **Become almost anything.** Look at a prop and press `E` to turn into it (an exact copy),
  or `2` for a random one. Rotate and lock your facing. The becomable props are curated.
- **A real hider toolkit.** Slow-walk, drop decoys that look like your prop, throw a
  concussion to stun nearby hunters, and taunt to give yourself away on purpose or on a timer.
- **Hunters shoot to catch.** Each hunter gets a weapon; bigger props take more hits.
  Friendly fire knocks a wild hunter's teammate out for a few seconds.
- **Full round flow.** A hiding phase (hunters blinded), the hunt, then a scoreboard -
  continuous rounds with role swaps or a single round, with a visible play-area border.
- **The host runs it from their phone.** Round length, roles, prop HP, abilities, the
  hunter's weapon, play area, taunts and more, with presets. Clients follow the live state;
  only the host changes the rules or kicks players.
- **The round at a glance.** The app reads like a departure board: phase, time left and who
  is still hiding on one screen. The rules screen marks every value you changed from the preset.
- **Made for a full lobby.** Public lobbies let non-friends join straight from the lobby
  browser - as far as I can tell nobody else has gotten public lobbies working for Schedule I
  yet. Side Hustle raises the lobby cap for you, so you can fill a big lobby; hiders play in
  third person with a spectator cam once caught.

## Presets

Pick one on the host form and start - no config files, and you can still tweak any setting after.

- **Classic Hunt** - the standard round; caught hiders are out and spectate. Best for 4-10.
- **Infection** - caught hiders turn into hunters, so it snowballs the longer it runs. Great for 6-16.
- **Panic Room** - tiny zone, short rounds, "just one more". Best for 2-5.
- **Ranked Rules** - competitive, low randomness, no friendly fire. Best for 4-8.
- Plus **Side Hustle Party**, **Deep Cover** and **Last Prop Standing** for bigger or slower lobbies.

## Screenshots

![A hider disguised as a prop](https://raw.githubusercontent.com/DooDesch-Mods/ScheduleOne-PropHunt/main/docs/img/hiding.jpg)

![The PropHunt app during the hunt](https://raw.githubusercontent.com/DooDesch-Mods/ScheduleOne-PropHunt/main/docs/img/app-board.jpg)

## Requirements

- [MelonLoader](https://github.com/LavaGang/MelonLoader) `0.7.3+` - the mod loader.
- [S1API](https://github.com/ifBars/S1API) (ifBars-S1API_Forked) - the Schedule I modding API.
- [Side Hustle](https://thunderstore.io/c/schedule-i/p/DooDesch/SideHustle/) - the gamemode hub PropHunt launches from; also raises the lobby cap for you.
- [SteamNetworkLib](https://thunderstore.io/c/schedule-i/p/ifBars/SteamNetworkLib_Il2Cpp/) - multiplayer state sync.
- [WhatsDab](https://thunderstore.io/c/schedule-i/p/DooDesch/WhatsDab/) - the in-round chat.
- [Sideload](https://thunderstore.io/c/schedule-i/p/DooDesch/Sideload/) - runs the PropHunt phone app.

A mod manager installs all of these automatically.

## How to play

1. On the main menu, open **Side Hustle** and pick **PropHunt**.
2. **Host:** set the player count and settings (or a preset) and start hosting; friends
   join via Steam or the lobby browser.
3. Start the match and each round from the in-game **PropHunt phone app**.

It's built for a group, so grab a few friends or open a public lobby. Everyone in the lobby
needs the same mods and the same PropHunt build - easiest if you all install from the same
mod-manager profile. Looking for people to play with? Hop in the [Discord](https://mods.doodesch.de).

## Community

[![DooDesch Mods on Discord](https://mods.doodesch.de/img/card.svg)](https://mods.doodesch.de)

Join the DooDesch Mods Discord: update pings, polls on what comes next, and playtests of new mods.

Thanks to the beta testers: DonyThePony, fadestyle, xAkitoh, godofn00bs.

Provided as-is under the MIT License. Built on [S1API](https://github.com/ifBars/S1API) by ifBars.

This mod is written with help from generative AI tools (Anthropic Claude, OpenAI Codex).

If you have fun with it, a like on the [Thunderstore page](https://thunderstore.io/c/schedule-i/p/DooDesch/PropHunt/) really helps other people find it (thumbs up next to Download, you need to be logged in) - ty either way, and lemme know if anything breaks or you've got ideas
