export const englishGuideArticles = Object.freeze({
  "basic-controls": {
    title: "Basic controls",
    source: `Find out how to move, attack, and open the map. [Practice the basic controls](lesson:basic)

## Move and attack {#move}
| Input | Move | Dash | Aim | Attack | Switch weapon |
| --- | --- | --- | --- | --- | --- |
| Keyboard and mouse | \`WASD\` or arrow keys | Hold \`Shift\` | Mouse | Hold \`Space\`, \`J\`, or the left mouse button | \`F\`, \`1\` / \`2\`, \`Q\` / \`E\` |
| Gamepad | Left stick | Press the left stick | Right stick | Attack button shown on screen | Switch weapon button shown on screen |
| Touch | Stick in the lower left | Hold DASH | Automatic | Hold Attack | Tap the Sword or Gun button |

In Settings, open Controls and set Pointer mode to Move to point. Select the ground to move there or select an enemy to follow it. See [Weapons and progression](article:combat#combat) for attack and automation settings.

![](image:adventure-overview)

## Pause and open the map {#map}
To pause, press \`P\` or \`Esc\` on PC, tap the pause button (Ⅱ) on a touchscreen, or use your gamepad's menu button. Open the full map with \`M\`, the MAP button on a touchscreen, or your gamepad's view button. You can also click or tap the minimap.
[Read about exploration and maps](article:exploration#map)

## Navigate this guide {#guide-navigation}
On a gamepad, press up or down on the D-pad to pick an article. Move the right stick up or down to scroll. If the article contains buttons, press right or Confirm to focus one. Press up or down to choose an action and Confirm to activate it. Press left or Back to return to the contents. Press Back again from the contents to close the guide.
On PC, click the contents or article buttons and scroll with the mouse wheel. On narrow screens, switch between Contents and Read article, then swipe to scroll.`
  },
  "introduction": {
    title: "Getting started",
    source: `Yu Sokai Action is a top-down action game. Explore dungeons, fight with a sword or gun, and level up your hero. You can also build worlds and place enemies of your own.

## Your first adventure {#first-adventure}
- To try the controls first, open How to Play on the title screen, choose Hands-On Tutorial, then select Basic Controls Practice.
- To start an adventure, open Play, choose Challenge, then select Beginner’s Forest in World of Nature (World A).
- To explore without fighting, open Play, choose Free Play, and turn on Exploration Mode before starting.

Read [Basic controls](article:basic-controls#move) and [Weapons and progression](article:combat#combat) to get moving and fight your first enemies. Look up the other articles when you need them.

## Pick a mode {#modes}
| What you want to do | Mode |
| --- | --- |
| Tackle a dungeon with a fixed difficulty | [Challenge](article:challenge#select) |
| Choose your world, dungeon, and terrain generator | [Free Play](article:free-play#depart) |
| Visit different worlds as you advance through floors | [Mugen Jigen](article:mugen-jigen#visits) |
| Pick a world for its terrain or scenery | [MME](article:generated-worlds#select) |
| Combine a dimension and blocks to build a dungeon | [BlockDim](article:block-dim#dimensions) |
| Place terrain and enemies, then play the world you made | [My Worlds](article:workshop#edit) |

If Other Special Dungeons appears under Play, you can start one there. Each special dungeon keeps its own progress.`
  },
  "exploration": {
    title: "Exploration and maps",
    source: `Open the minimap or full map if you lose your way or want to find enemies or stairs.

## Read the map {#map}
The minimap in the upper right shows your position and the nearby terrain. To see more, pause and choose Open Full Map on the Map tab. Use Details on the full map to inspect the selected spot.
Use Settings to show or hide routes to enemies and stairs. These settings only change what the map displays.

## Use the stairs {#stairs}
Defeat the enemies or fulfill the objective for the floor to open the way ahead. Walk to the stairs to advance. On the last floor, meeting the clear condition completes the run. Check the objective shown on screen and the state of the stairs.
In Free Play and BlockDim, Exploration Mode starts the run without enemies. Turn it off before starting if you want to fight enemies and earn EXP.
[Back to basic controls](article:basic-controls#map)`
  },
  "combat": {
    title: "Weapons and progression",
    source: `Use the weapon that suits your distance from the enemy.

## Sword and gun {#combat}
| Weapon | How it works | When to use it |
| --- | --- | --- |
| Sword | Slashes in front of you and can hit several nearby enemies at once. | When enemies close in or bunch together. |
| Gun | Hits one enemy along your aim from farther away. Damage falls off with range. | When you want to hit an enemy down the corridor before it reaches you. |

Walls block attacks. When a boss signals an attack, get out of its range before moving back in.
Auto Attack strikes enemies within reach of your current weapon. Auto Battle moves you toward enemies and heads for the stairs after the fighting ends. You can toggle both on the Game tab in Settings.

## EXP orbs and HP recovery orbs {#growth}
Defeated enemies drop blue EXP orbs, which draw toward your hero after a short time. Earn enough EXP to level up and grow stronger. Walk near a green HP recovery orb to restore HP. If you're low on health, watch for nearby enemies as you approach it.

Open Hero in the pause menu to check your level, HP, EXP, equipment, and total enemies defeated. The power rating in Details & Power Format is calculated from your current level. At level 1001, your hero awakens and changes appearance. Levels earned in tutorials or while testing a world stay in those sessions.

## When the fight ends {#battle-end}
Defeat the last enemy in a battle to hear the battle-end sound. With standard music, the stage track resumes afterward. When the Music Player is active, your own music settings control track changes.`
  },
  "challenge": {
    title: "Challenge dungeons",
    source: `Open Play on the title screen and choose Challenge. There are 101 dungeons across 11 worlds.

## Pick a dungeon {#select}
Every dungeon is available from the start. For a first run, try Beginner’s Forest in World of Nature (World A). Labels such as World A are the world identifiers used in Yu Roguelike.
Check the recommended level and floor count in the details before you start. The dungeon sets the enemy strength. You bring the levels and equipment you earned in the main game, and you keep the EXP and growth you earn here.

## Standard and mixed dungeons {#layouts}
A standard dungeon generates terrain based on its type. A mixed dungeon draws a generator or world for each floor. If it draws a world with several floors, it uses one floor from that world. The selected Challenge world's attributes also influence how the floor looks.

## Resume a run {#resume}
Choose Resume on the world selection screen to continue from the saved floor. Challenge keeps its own run progress and records. Records carry forward from older saves with separate hero progression. Start a new run to revisit a dungeon that was in progress in one of those saves.
See [When the fight ends](article:combat#battle-end) for how the finish sound and standard music work.`
  },
  "free-play": {
    title: "Start a Free Play run",
    source: `To choose your own dungeon and terrain generator, select Play, then Free Play on the title screen.

## Start an adventure {#depart}
Select the world, dungeon, and generator. Check your choices, then choose New Run (from 1F). Worlds A through J have ten dungeons each. World X has one. To walk through the terrain without enemies, turn on Exploration Mode before starting.

## Advanced generation {#generation}
Open Advanced Generation to change which candidates can be drawn and how much weight each receives. You can also check the map size and seed. Add frequently used combinations to your bookmarks to find them again.
To reproduce terrain, keep a record of the generator, seed, map size, other generation settings, and enabled MODs.

## Continue a run {#resume}
If Continue is available, check the destination and floor before selecting it. A new run may affect a saved checkpoint. Review the changes in the confirmation dialog. Cancel and choose Continue if you want to keep playing from that save.`
  },
  "mugen-jigen": {
    title: "Travel through Mugen Jigen",
    source: `Select Play, then Mugen Jigen on the title screen. As you climb, the game draws new worlds for you to visit.

## Visit worlds {#visits}
Choose Begin Adventure to draw your first world. Each world has its own terrain and conditions for using the stairs. Some floors have battles while others are exploration only. Check the instructions shown on arrival.
If the draw selects a world with several floors, one of them becomes a floor in Mugen Jigen.

## Resume an adventure {#resume}
Resume a saved adventure from the Mugen Jigen menu. If your enabled MODs match the save, you'll return to the same visit. If the setup changes, you keep your hero progression and the floor you reached, and the game generates a new visit for that floor.
For example, if you change MODs in the middle of floor 120, you'll resume on a newly generated floor 120. See [MOD setup and saves](article:mods#saves) for how this differs across modes.`
  },
  "generated-worlds": {
    title: "Choose an MME world",
    source: `Choose Play, then MME on the title screen to explore different terrain and scenery. Combat, terrain, and objectives vary by world.

## Choose a world {#select}
- In Random Draw, choose a draw method, theme, or geography, then select Draw and Start.
- In Choose World, filter by category or search, then select Start Selected World. Check the performance rating and required MODs in the world details.
- Choose Use in Free Play to make the selected world available as your Free Play destination.

To leave heavier worlds out of random draws, turn off Include heavy and experimental worlds.

## Reproduce terrain {#seed}
A seed is a number used to generate terrain. To reproduce a world, use the same seed, generation settings, and MOD setup. Choose a world, then edit the seed field to start with that number.

## Resume MME {#resume}
Open Saved Runs and choose Resume Saved MME Run. The game checks the saved world and required MODs against the current setup. If a save does not resume, see [MOD setup and saves](article:mods#saves) before changing anything.`
  },
  "block-dim": {
    title: "Explore BlockDim",
    source: `Open Play on the title screen and select BlockDim. Combine a dimension with three blocks to shape the dungeon you explore. [Practice using BlockDim](lesson:block-dim)

## Choose a combination {#dimensions}
| Field | How it works |
| --- | --- |
| Dimension | Choose one of 26 dimensions. It sets the base level and other starting values. |
| 1st, 2nd, 3rd | The blocks combine generator types, width, depth, and level modifiers. |
| NESTED | This value is set separately. Check Combination Details after changing it. |

Select the four candidates in Setup, then open Combination Details to check the recommended level, depth, seed, and possible mixed generators. The Combination Draw tab can choose blocks for you.

## Start a run and save a combination {#launch}
Choose Start with This Combination to explore the setup on screen. To draw a combination close to your hero's current level, choose Draw for Current Level and Start.
Run History & Saves contains a list of past runs and your bookmarks. Save a combination to restore its selections later. If a candidate needs a missing MOD, install that MOD or choose a different candidate.`
  },
  "workshop": {
    title: "Build in My Worlds",
    source: `Open Other on the title screen and choose My Worlds. In God Mode, place terrain and enemies, then play the world you've made. [Practice building a world](lesson:workshop)

## Edit with Popit {#edit}
Press \`Tab\` on a keyboard, tap Popit on a touchscreen, or press the detail button shown on your gamepad controls. Pick a tool for what you want to make.

| What you want to do | Popit item |
| --- | --- |
| Add floors or walls | Floor Brush or Wall Brush in Tools |
| Place enemies or objects | Goodies |
| Add props such as arrows, stickers, or paint | Decorations |
| Move or edit a placed object | Popit Cursor |

The tip of the Popit Cursor appears as two rings. Drag an object with the mouse or on a touchscreen. On a gamepad, move the cursor over the object and press Confirm to grab it. Move it and press Confirm again to place it. The preview shows the selected tool or material. Keep the same material selected to place it multiple times.
Enemies cannot hurt you in God Mode. Toggle world time with the on-screen button, \`T\` on a keyboard, or up on the D-pad. A green outline means that object is paused for editing. On PC or touch, select Finish Editing to release paused objects. On a gamepad, close Popit all the way.

## Generate the world again {#regenerate}
Open Tools in Popit and choose Generate World. Read the confirmation before continuing. Generating the world rebuilds the terrain and resets placed objects. To keep your current work, pause and choose Save Project first.
Popit closes when you confirm. When generation finishes, you can move in God Mode again. If you cancel before generating, you can continue editing the existing world.

## Try it now or start from the beginning {#playtest}
| Mode | How to start | When you return |
| --- | --- | --- |
| Live Playtest | Choose Live Playtest, press \`G\` on PC, or press down on the D-pad. | Choose Return to God Mode or reach 0 HP to return. Changes that happened during the playtest carry over. |
| Full Play | Pause, open Overview, and choose Full Play. | Choose Return to Editing on the Overview tab to restore the project from before the playtest. |

You can set hero and enemy levels in the project. Automatic enemy levels are based on your hero's level when the playtest starts. Standard music changes when combat begins during a playtest. Placing enemies in God Mode leaves the exploration music playing.

## Keep your work {#projects}
Pause and select Save Project to keep your edits. Use Save As to keep another version. Open a saved project from the project list. If your world uses a fixed image, import the image and use the passability tools to mark where the hero can walk. Check the paths in a playtest.
To move a project to another device or browser, open it where you originally saved it. Pause, open “Hero”, then select “Project Info and Export” and choose “Export Project” to save a .yuworld.json file. On the destination, choose “Other” and then “My Worlds” from the title screen. Choose “Open a Project File” and select the file. After it opens, use “Save Project” from the pause menu to keep it in the project list. If the game lists required MODs, install the specified versions.

To use your world as a destination in the main adventure, choose “Export as an Adventure Mod” to create a .yuactionmod file and import it through “Mod Manager” on the title screen.`
  },
  "mods": {
    title: "Manage MODs",
    source: `MODs are packs that add terrain generation, visuals, sound, or other content. Finish your run before changing the setup, then open MOD Manager on the title screen.

## Install a pack and its dependencies {#dependencies}
Choose Validate & Import and select a .yuactionmod file. If the pack needs another pack, install and enable that one first. You can enable or disable individual packs from the list.

| Bulk action | Effect |
| --- | --- |
| Install or update all available MODs | Installs and enables the current versions from your distribution. |
| Update enabled MODs | Updates the distribution MODs you already have enabled. |
| Disable all add-on MODs (vanilla) | Disables add-on packs. The pack files stay on your device. |

The game normally starts with the last applied mod setup. To return to vanilla, choose Disable all add-on mods (vanilla) and review the confirmation. An action scheduled under Mods at next launch runs once on the next launch. If it would require discarding a save, the game starts with your current setup.

## Changes that affect saved runs {#saves}
The game asks before discarding a regular or BlockDim checkpoint if it uses a MOD being changed. Cancel the change if you want to resume from that checkpoint.
Individual mod actions are blocked for mods required by a standalone MME save. If you no longer need that run, open MME, go to Saved Runs, and check the save before discarding it. A bulk action can also ask to discard a save. Check which save will be affected before confirming. Mugen Jigen can generate a new visit while keeping the floor you reached and your hero progression. [Resuming Mugen Jigen](article:mugen-jigen#resume)`
  },
  "music": {
    title: "Use the Music Player",
    source: `Pause an adventure, select Music, and choose Open Music Player.

## Play your own tracks {#player}
Add audio files in Library or link a folder if your device allows it. On the Player tab, turn User Music on and select a track.
Choose sequential playback or shuffle. Set Advance Track to End of Track if you want the track to continue across floors. With End of Track and Floor Change, either event advances to the next track. With Floor Change Only, the selected track repeats on the current floor. To restore standard music, select Turn Off User Music and Restore Standard BGM on the Music tab of the pause menu.

Select a track in the Library tab and use “Move track up” or “Move track down” to change its position. Choose “Remove selected track” to take one track off the list. To remove a folder’s tracks from the list, use “Open folder list”, select the folder and choose “Unlink selected folder”. “Clear all links” unlinks every folder and removes all tracks from the list, including files you added individually. Read the confirmation and confirm again, or go back to cancel. The original audio files stay on your device.

## Adjust the sound {#effects}
In Sound, use Equalizer to rebalance frequency ranges, De-esser to soften sharp high sounds, or Volume Correction & Limiter to reduce level differences and sudden peaks. Choose Apply and Return to keep your edits.
In the Android app, you may need to select music files again after restarting. If a track is missing, see [Troubleshooting](article:troubleshooting#problems).

## Analyze track loudness {#analyze}
In the music player, go to “Sound” → “Loudness and Limiter” → “Open advanced settings” to measure tracks for loudness correction. “Analyze selected track” measures the selected track. “Stop playback and analyze remaining tracks” measures tracks that lack a result, and “Stop playback and analyze every track” measures every track again. Both batch options stop playback. To stop the analysis, choose “Cancel analysis”.

To discard saved analysis results, choose “Clear the analysis cache”. When “Select again to confirm” appears, select the same item again. Your track list, original audio files, and sound settings are kept.

“Reset normalization and leveler” restores the normalization and leveler settings to their defaults. Choose this item, then select it again when “Select again to confirm” appears. To save those settings, choose “Apply and go back”.`
  },
  "settings": {
    title: "Settings and save data",
    source: `Open Settings from the title screen or pause menu.

## Find a setting {#options}
| Tab | Main settings |
| --- | --- |
| Game | Auto Attack, Auto Battle, and what to do after a regular clear. |
| Controls | Pointer mode, aim assist, vibration, and right-stick Y inversion. |
| Display | Text and UI size, screen shake, and routes to enemies and stairs. |
| Audio | Master volume, BGM, sound effects, environment audio, and paused playback. |
| MODs and Visibility | Environment detail, particles, and options to reduce darkness, flashing, or glow. |
| Data | Export and import save data. |

## Move your save {#saves}
On the device or browser you’re moving from, go to “Settings” on the title screen, open “Data”, and choose “Export Save Data”. The JSON file contains your hero’s progress, adventure saves for each mode, and settings. On the destination device or browser, choose “Import Save Data” on the same screen and select the JSON file. Confirming replaces the hero, adventure saves, and settings at the destination. Export any progress you want to keep from the destination first, and check the confirmation before proceeding.

My Worlds projects, the music library, and MOD packs are outside the scope of this JSON file. Move projects as .yuworld.json files and install the required MOD versions at the destination. In “Library”, add the original audio files again or relink a folder if the destination supports it.

## Pause and continue {#continue}
To stop an adventure, pause and return to the title screen from System. Use Continue for a regular run or the mode's resume option for Challenge, MME, and other modes. To find a local browser save again, open the same address in the browser where you saved it.`
  },
  "troubleshooting": {
    title: "Troubleshooting",
    source: `Before changing settings or saves, check the message and destination shown on screen.

## Find a fix by symptom {#problems}
| What you see | What to check |
| --- | --- |
| Your save is missing | Use the same app or browser and address you saved from. Check the separate resume menus for MME and Challenge. |
| A world is unavailable | Check its required MODs in Choose World. Open MOD Manager from the title screen to enable those packs. |
| A MOD won't disable | Check whether a saved run needs it. To keep that run, keep the MOD setup and resume the run. |
| Music won't play | Select the file or folder again in Library and check that User Music is on. You may also be able to start this floor with standard BGM. |
| The screen is too dark or bright | Open Settings, choose MODs and Visibility, and reduce darkness, flashing, or glow. |
| Your gamepad won't move the hero | Check the connection and press a button in the game. If the game is paused, select Resume. |

If loading or resuming fails, make a note of the message, the destination, and the MODs you have enabled. Check which data will change before importing a save or discarding a run you might still want to resume.
[Settings and save data](article:settings#saves)`
  },
  "glossary": {
    title: "Glossary",
    source: `Look up terms used on screen or in the guide.

## Adventure terms {#play-terms}
| Term | Meaning |
| --- | --- |
| HP | The hero's or an enemy's health. At 0 HP, the hero cannot keep fighting in that play session. |
| EXP | Experience points. Earn enough to level up. |
| Lv | Level. A measure of hero progression or enemy strength. |
| Seed | A number used to generate a world. |
| Continue | Open a saved adventure from where you left off. |
| Exploration Mode | A setting that starts a run without enemies. |
| MOD | A pack that adds terrain, resources, or other content. |
| Vanilla | The game with add-on MODs disabled. |

## Building terms {#create-terms}
| Term | Meaning |
| --- | --- |
| God Mode | The editing state in My Worlds. Enemy attacks cannot hurt the hero. |
| Popit | The menu for choosing tools and materials. |
| Popit Cursor | A cursor for selecting, grabbing, and placing objects. |
| Live Playtest | Play the world you're editing as it is now. |
| Full Play | Play the world and restore its starting state when you go back to editing. |

[Try the world you made](article:workshop#playtest)`
  }
});
