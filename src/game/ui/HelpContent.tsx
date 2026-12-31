import type { ReactNode } from "react";
import { BOATS, CROPS, FRIEND_LEVELS, HOME_LEVELS, NPCS, RECIPE_LIST, STATION_NAMES, TIERS } from "@/shared/content";
import { ITEMS, itemName } from "@/shared/items";
import { ISLANDS, NODE_TYPES } from "@/shared/world";

const K = ({ children }: { children: ReactNode }) => <span className="kbd">{children}</span>;
const Tip = ({ children }: { children: ReactNode }) => <div className="tip">💡 {children}</div>;
const toolName = (t: (typeof NODE_TYPES)[string]) => t.tool === "hands" ? "Just your hands" : t.tool === "dive" ? "Diving Kit" : t.tool === "axe" ? (t.tier === 1 ? "Basic Axe" : "Stone Axe") : t.tier === 1 ? "Basic Pickaxe" : t.tier === 2 ? "Stone Pickaxe" : "Copper Pick";
const NODE_WHERE: Record<string, string> = {
  driftwood: "Beaches everywhere", beach_grass: "Just behind the beach", shell: "Along the water's edge", young_tree: "Hearthhome Forest Edge, Whisperwood", mature_tree: "Whisperwood", rock: "Hearthhome Rocky Ridge, Pebblebreak",
  boulder: "Pebblebreak, Ember Key", copper_vein: "Pebblebreak mine yard, Ember Key", berry_bush: "Hearthhome Forest Edge, Whisperwood", seaweed: "Shallow water", fern: "Whisperwood", glowcap: "Whisperwood, Moonlit Ruins",
  obsidian: "Ember Key", ember_crystal: "Ember Cave", moonbloom: "Moonlit Ruins", dive_spot: "Bubbles in the water at Coral Veil",
};
const recipeText = (id: string) => { const r = RECIPE_LIST.find((x) => x.id === id)!; return r.ing.map((i) => `${i.qty} ${i.item ? itemName(i.item) : `any ${i.tag}`}`).join(" + "); };

export interface HelpSection { id: string; title: string; icon: string; body: ReactNode }

/** The player guide. Written for children: short sentences, one idea at a time. Used in-game (H) and on /help. */
export const HELP: HelpSection[] = [
  {
    id: "start", title: "Start here", icon: "🌴",
    body: (
      <>
        <p>Welcome, Wayfinder! You have landed on a sunny island called <b>Hearthhome</b>. It is yours to look after. You will fix a boat, grow food, build things, sail to new islands and solve an old mystery.</p>
        <h4>Three things to remember</h4>
        <ul>
          <li><b>Follow the yellow beam of light.</b> It always shows where your quest wants you to go.</li>
          <li><b>Read the box on the left.</b> It tells you the one thing to do next.</li>
          <li><b>You can't lose.</b> Nothing hurts you, nothing breaks, and nothing runs out of time. Play as slowly as you like.</li>
        </ul>
        <h4>Your first steps</h4>
        <ol>
          <li>Walk to the broken boat on the beach and press <K>E</K> to look at it.</li>
          <li>Pick up 5 Wood from driftwood on the sand. Walk up to a piece and press <K>E</K>.</li>
          <li>Pick 9 Plant Fibre from the yellow beach grass.</li>
          <li>Go to Tovan's work table by the dock. Press <K>E</K>, choose <b>Boat</b>, and craft 3 Rope.</li>
          <li>Talk to Tovan and choose <b>Repair the skiff</b>. Then read the Sea Chart on the dock.</li>
        </ol>
        <Tip>Stuck for wood? Tovan's wood pile next to the dock never runs out.</Tip>
        <Tip>The game saves by itself after everything you do. You can close it whenever you want.</Tip>
      </>
    ),
  },
  {
    id: "controls", title: "Controls", icon: "🎮",
    body: (
      <>
        <table>
          <thead><tr><th>What you want to do</th><th>Keyboard and mouse</th><th>Phone or tablet</th></tr></thead>
          <tbody>
            <tr><td>Walk</td><td><K>W</K> <K>A</K> <K>S</K> <K>D</K> or arrow keys</td><td>Drag the round stick (bottom left)</td></tr>
            <tr><td>Run</td><td>Hold <K>Shift</K></td><td>Push the stick all the way</td></tr>
            <tr><td>Gather, talk, open, fish</td><td><K>E</K> or click</td><td>Big red button (bottom right)</td></tr>
            <tr><td>Look around</td><td>Hold a mouse button and drag</td><td>Drag anywhere on the picture</td></tr>
            <tr><td>Zoom</td><td>Mouse wheel</td><td>Pinch with two fingers</td></tr>
            <tr><td>Backpack</td><td><K>I</K></td><td>🎒 button</td></tr>
            <tr><td>Crafting</td><td><K>C</K></td><td>🛠️ button</td></tr>
            <tr><td>Build</td><td><K>B</K></td><td>🏗️ button</td></tr>
            <tr><td>Journal (your quests)</td><td><K>J</K></td><td>📖 button</td></tr>
            <tr><td>Map</td><td><K>M</K></td><td>🗺️ button or tap the little map</td></tr>
            <tr><td>Collection</td><td><K>K</K></td><td>🦋 button</td></tr>
            <tr><td>This help book</td><td><K>H</K></td><td>❓ button</td></tr>
            <tr><td>Quick slots</td><td><K>1</K> to <K>5</K></td><td>Tap a slot</td></tr>
            <tr><td>Close a menu, stop, pause</td><td><K>Esc</K></td><td>✕ or ☰</td></tr>
            <tr><td>Rotate while building</td><td><K>R</K></td><td>Rotate button</td></tr>
          </tbody>
        </table>
        <Tip>Don't like these keys? Open ☰ Menu, then Settings, then Change keys.</Tip>
        <Tip>When you stand near something you can use, a yellow ring appears under it and a label tells you what <K>E</K> will do.</Tip>
      </>
    ),
  },
  {
    id: "gather", title: "Gathering", icon: "🪵",
    body: (
      <>
        <p>Walk up to something, press <K>E</K>, and wait for the yellow bar to fill. If you walk away, you stop. Things grow back after a few minutes.</p>
        <table>
          <thead><tr><th>What</th><th>You need</th><th>You get</th><th>Where</th></tr></thead>
          <tbody>
            {Object.entries(NODE_TYPES).filter(([k]) => k !== "wood_pile").map(([k, t]) => (
              <tr key={k}><td>{t.name}</td><td>{toolName(t)}</td><td>{t.yields.map((y) => `${y.min === y.max ? y.min : `${y.min}–${y.max}`} ${itemName(y.item)}${y.chance ? " (sometimes)" : ""}`).join(", ")}</td><td>{NODE_WHERE[k]}</td></tr>
            ))}
          </tbody>
        </table>
        <h4>Tools</h4>
        <ul>
          <li><b>Basic Axe and Basic Pickaxe:</b> Mira gives you these when you finish the prologue.</li>
          <li><b>Stone Axe:</b> craft with {recipeText("R_AXE2")}. Cuts the old trees of Whisperwood.</li>
          <li><b>Stone Pickaxe:</b> craft with {recipeText("R_PICK2")}. Breaks boulders and obsidian.</li>
          <li><b>Copper Pick:</b> a present from Edda on Pebblebreak. Mines copper and crystals.</li>
          <li><b>Fishing Rod:</b> Tovan gives you one, or craft with {recipeText("R_ROD")}.</li>
        </ul>
        <Tip>Tools live on your tool belt. They never take up backpack space and they never break.</Tip>
        <Tip>If you can't gather something, the label tells you exactly which tool you need.</Tip>
      </>
    ),
  },
  {
    id: "backpack", title: "Backpack and storage", icon: "🎒",
    body: (
      <>
        <ul>
          <li>Your backpack has 24 slots. The same things stack together, up to 99 in a slot.</li>
          <li><b>Backpack full?</b> Don't worry. Extra things go to <b>Overflow</b>. Open the backpack, tap the Overflow tab, and move them back when you have room.</li>
          <li>Build a <b>Storage Crate</b> ({recipeText("R_CRATE")}) to get 12 storage slots at home. Walk up to any crate and press <K>E</K>.</li>
          <li><b>Quick slots:</b> pick food or seeds in your backpack, then choose a number. Press that number to eat or to choose which seed to plant.</li>
          <li>Quest items have a 🔒. They can never be lost, sold or thrown away.</li>
        </ul>
        <Tip>You get 6 more backpack slots when you become a Settler, and more each time you upgrade your home.</Tip>
      </>
    ),
  },
  {
    id: "craft", title: "Crafting", icon: "🛠️",
    body: (
      <>
        <p>Crafting turns things you gathered into useful things. Press <K>C</K>, or press <K>E</K> at a workbench.</p>
        <ol>
          <li>Pick a group at the top: Tools, Building, Farming, Boat, Food or Decoration.</li>
          <li>Green numbers mean you have enough. Pink numbers mean you need more.</li>
          <li>Choose how many, then press <b>Craft</b>.</li>
        </ol>
        <p>Most recipes need you to stand near a <b>station</b>. A workbench is the main one. You can use Tovan's table, the Village Workbench, or the <b>toolbox on any dock</b>.</p>
        <table>
          <thead><tr><th>Station</th><th>What it makes</th><th>How to build it</th></tr></thead>
          <tbody>
            <tr><td>{STATION_NAMES.workbench}</td><td>Rope, planks, tools, buildings, decorations</td><td>{recipeText("R_WORKBENCH")}</td></tr>
            <tr><td>{STATION_NAMES.sawmill}</td><td>4 planks from 3 Wood instead of 2</td><td>{recipeText("R_SAWMILL")}</td></tr>
            <tr><td>{STATION_NAMES.smelter}</td><td>Copper Ingots</td><td>{recipeText("R_SMELTER")} (story)</td></tr>
            <tr><td>{STATION_NAMES.loom}</td><td>Sailcloth</td><td>{recipeText("R_LOOM")} (story)</td></tr>
            <tr><td>{STATION_NAMES.kitchen}</td><td>Big meals</td><td>{recipeText("R_KITCHEN")}</td></tr>
          </tbody>
        </table>
        <h4>Handy first recipes</h4>
        <ul>
          <li>Rope = {recipeText("R_ROPE")}</li>
          <li>2 Planks = {recipeText("R_PLANK")}</li>
          <li>Storage Crate = {recipeText("R_CRATE")}</li>
          <li>Planter = {recipeText("R_PLANTER")}</li>
          <li>Berry Jam = {recipeText("R_JAM")} (no station needed)</li>
        </ul>
      </>
    ),
  },
  {
    id: "build", title: "Building your island", icon: "🏗️",
    body: (
      <>
        <p>You can build anywhere safe on Hearthhome. First craft the thing, then place it.</p>
        <ol>
          <li>Press <K>B</K> and choose what to place.</li>
          <li>A see-through copy appears. <b>Green</b> with a ✔ means it fits. <b>Red</b> with a ✖ means it doesn't, and the words tell you why.</li>
          <li>Press <K>R</K> to turn it. Press <K>E</K> or click to put it down.</li>
        </ol>
        <p>Changed your mind? In the Build menu choose <b>Move or pick up things</b>. Picking something up gives the whole item back.</p>
        <h4>Your island rating</h4>
        <p>The Build menu shows stars for your island. You earn stars for building <b>different kinds</b> of things, having useful stations, decorating, putting decorations <b>close together</b>, and making visitors welcome with a bench, notice board, paths and lamps. The menu always tells you one thing that would help.</p>
        <h4>Your home</h4>
        <ul>{HOME_LEVELS.slice(1).map((h) => <li key={h.name}><b>{h.name}:</b> {h.cost.map(([i, n]) => `${n} ${itemName(i)}`).join(", ")}</li>)}</ul>
        <Tip>Paths and flower beds can be walked on. Everything else is solid, so leave yourself room to get around!</Tip>
      </>
    ),
  },
  {
    id: "farm", title: "Farming", icon: "🌱",
    body: (
      <>
        <p>The Farm Terrace is south of the village green. It has six plots covered in weeds.</p>
        <ol>
          <li><b>Prepare:</b> press <K>E</K> on a weedy plot to clear it.</li>
          <li><b>Plant:</b> press <K>E</K> again to plant a seed.</li>
          <li><b>Water:</b> press <K>E</K> once more. Wet soil looks darker.</li>
          <li><b>Wait:</b> the label tells you how many minutes are left.</li>
          <li><b>Harvest:</b> when you see the bright vegetable, press <K>E</K>. You always get a seed back.</li>
        </ol>
        <table>
          <thead><tr><th>Crop</th><th>Time when watered</th><th>You harvest</th><th>Seeds from</th></tr></thead>
          <tbody>
            {Object.values(CROPS).map((c) => <tr key={c.id}><td>{ITEMS[c.item].icon} {c.name}</td><td>{c.growMs / 60000} minutes</td><td>{c.min}–{c.max} and 1 seed</td><td>{c.id === "sunroot" ? "Mira (story)" : c.id === "starcorn" ? "Mira's berry request, shop" : c.id === "pumpkin" ? "Pip's taste test, shop" : "Pip's shiny things, shop"}</td></tr>)}
          </tbody>
        </table>
        <ul>
          <li>Crops <b>keep growing when the game is closed</b>.</li>
          <li>Watering lasts 12 minutes. Dry crops still grow, just slower. Crops never die.</li>
          <li>Rain waters everything for free.</li>
          <li>A <b>Rain Barrel</b> waters every plot within 4 steps, forever.</li>
          <li>Craft <b>Planters</b> to make as many extra plots as you like.</li>
        </ul>
        <Tip>Ran out of seeds? Talk to Mira. She always has spares.</Tip>
      </>
    ),
  },
  {
    id: "sail", title: "Sailing", icon: "⛵",
    body: (
      <>
        <p>Every island has a dock with a <b>Sea Chart</b> ⚓. Walk up to it and press <K>E</K>.</p>
        <ol>
          <li>Pick an island on the chart. A 🔒 tells you what you still need.</li>
          <li>Choose <b>Sail (guided)</b> to sit back, or <b>Sail (I'll steer)</b> to steer with <K>A</K> and <K>D</K>.</li>
          <li>When you steer, sail into floating crates 📦, bottles 🍾 and fish 🐟 to scoop up presents.</li>
        </ol>
        <table>
          <thead><tr><th>Boat</th><th>What it can do</th><th>How you get it</th></tr></thead>
          <tbody>
            <tr><td>{BOATS[1].name}</td><td>{BOATS[1].desc}</td><td>Repair it in the prologue</td></tr>
            <tr><td>{BOATS[2].name}</td><td>{BOATS[2].desc}</td><td>Chapter 2: bring Tovan hardwood, rope and planks</td></tr>
            <tr><td>{BOATS[3].name}</td><td>{BOATS[3].desc}</td><td>Chapter 4: planks, copper ingots and sailcloth</td></tr>
            <tr><td>{BOATS[4].name}</td><td>{BOATS[4].desc}</td><td>Wake the tide-gate</td></tr>
          </tbody>
        </table>
        <Tip>Closed the game in the middle of the sea? No problem. You carry on sailing when you come back.</Tip>
      </>
    ),
  },
  {
    id: "fish", title: "Fishing", icon: "🎣",
    body: (
      <>
        <p>Look for white rings rippling on the water. You need a Fishing Rod.</p>
        <ol>
          <li>Stand near the ripples and press <K>E</K> to cast.</li>
          <li><b>Wait.</b> Don't press anything. A bite comes in 5 to 12 seconds.</li>
          <li>When you see <b>❗ A bite!</b> press <K>E</K> quickly.</li>
          <li>Now <b>hold</b> <K>E</K> to lift the 🐟 and <b>let go</b> to let it sink. Keep it inside the striped zone until the yellow bar is full.</li>
        </ol>
        <ul>
          <li>If the fish gets away, nothing is lost. Just cast again.</li>
          <li>A <b>clean catch</b> means the fish never left the striped zone.</li>
          <li>Different places have different fish. Some only bite <b>at night</b> 🌙.</li>
          <li>Your Collection remembers the biggest one of each kind.</li>
        </ul>
        <Tip>Tap <K>E</K> in little bursts to hold the fish steady.</Tip>
      </>
    ),
  },
  {
    id: "quests", title: "Quests and friends", icon: "📖",
    body: (
      <>
        <h4>Kinds of quest</h4>
        <ul>
          <li><b>⭐ Main story:</b> starts by itself and leads you through the whole adventure.</li>
          <li><b>💬 Resident requests:</b> an islander with 💬 over their head needs a small favour. Talk to them to say yes.</li>
          <li><b>Discovery, Collection and Challenge:</b> find a place, fill your Collection, or show your skill.</li>
        </ul>
        <p>Open the Journal with <K>J</K> to see every step and its reward. Press <b>Track this</b> to make the yellow beam follow a quest. You can cancel a resident request whenever you like. Story quests never go away.</p>
        <h4>Signs over an islander's head</h4>
        <ul><li><b>❗</b> You have what they need. Go and talk!</li><li><b>💬</b> They have a new request.</li><li><b>…</b> They are waiting for you to finish something.</li></ul>
        <h4>The islanders</h4>
        <table>
          <thead><tr><th>Who</th><th>Where</th><th>Loves these gifts</th></tr></thead>
          <tbody>{Object.values(NPCS).map((n) => <tr key={n.id}><td><b>{n.name}</b>, {n.role.toLowerCase()}</td><td>{{ mira: "Village green, Hearthhome", tovan: "The dock, Hearthhome", pip: "Farm Terrace, Hearthhome", neri: "Coral Veil", edda: "Pebblebreak and the Moonlit Ruins" }[n.id]}</td><td>{n.likes.map(itemName).join(", ")}</td></tr>)}</tbody>
        </table>
        <p>Talk to someone and choose <b>Give a gift</b>. Friendship grows through {FRIEND_LEVELS.map((f) => f.name).join(" → ")}. When you become a <b>Friend</b>, they give you a present and tell you their story.</p>
        <h4>Ranks</h4>
        <table><thead><tr><th>Rank</th><th>How to earn it</th><th>What you unlock</th></tr></thead><tbody>{TIERS.slice(1).map((t) => <tr key={t.name}><td>{t.name}</td><td>{t.proof}</td><td>{t.unlock}</td></tr>)}</tbody></table>
      </>
    ),
  },
  {
    id: "money", title: "Shells, food and energy", icon: "🐚",
    body: (
      <>
        <ul>
          <li><b>🐚 Shells</b> are everyday money. Earn them from quests and by selling things to Mira. Spend them on seeds and decorations.</li>
          <li><b>⭐ Star Shards</b> are rare. Earn them from big moments and discoveries. Spend them on hats in <b>Change your look</b>.</li>
          <li><b>🤝 Reputation</b> shows how much the islanders trust you. Helping them makes it grow.</li>
        </ul>
        <p><b>Nothing in Island Legends costs real money.</b> There is nothing to buy with a bank card, ever.</p>
        <h4>Energy</h4>
        <p>The striped bar under your name is energy. When it is <b>half full or more</b>, you are well-fed and gather faster. When it is low you can still do everything, just at normal speed. Energy comes back slowly by itself, and eating food fills it up.</p>
        <table><thead><tr><th>Food</th><th>Energy</th><th>Recipe</th></tr></thead><tbody>
          {["R_JAM", "R_GRILLED", "R_WRAP", "R_STEW", "R_PIE"].map((r) => { const rec = RECIPE_LIST.find((x) => x.id === r)!; return <tr key={r}><td>{ITEMS[rec.out].icon} {ITEMS[rec.out].name}</td><td>+{ITEMS[rec.out].energy}</td><td>{recipeText(r)}{rec.station !== "none" ? ` (${STATION_NAMES[rec.station]})` : " (anywhere)"}</td></tr>; })}
        </tbody></table>
      </>
    ),
  },
  {
    id: "islands", title: "The islands", icon: "🗺️",
    body: (
      <>
        <p>There are seven islands. Each has a dock, a landmark you can see from the sea, special things to gather and one hidden <b>Memory Stone</b>.</p>
        <table>
          <thead><tr><th>Island</th><th>What it is like</th><th>Special finds</th></tr></thead>
          <tbody>
            <tr><td>🏠 {ISLANDS.hearthhome.name}</td><td>{ISLANDS.hearthhome.tagline}</td><td>Wood, fibre, stone, berries, your farm</td></tr>
            <tr><td>🏖️ {ISLANDS.sandbar.name}</td><td>{ISLANDS.sandbar.tagline}</td><td>Seaweed, shells, a bottle</td></tr>
            <tr><td>🌳 {ISLANDS.whisperwood.name}</td><td>{ISLANDS.whisperwood.tagline}</td><td>Hardwood, Silverfern, Glowcaps</td></tr>
            <tr><td>⛰️ {ISLANDS.pebblebreak.name}</td><td>{ISLANDS.pebblebreak.tagline}</td><td>Lots of stone, Copper Ore</td></tr>
            <tr><td>🪸 {ISLANDS.coralveil.name}</td><td>{ISLANDS.coralveil.tagline}</td><td>Coral, Pearls, reef fish</td></tr>
            <tr><td>🌋 {ISLANDS.emberkey.name}</td><td>{ISLANDS.emberkey.tagline}</td><td>Obsidian, Ember Crystals</td></tr>
            <tr><td>🌙 {ISLANDS.moonlit.name}</td><td>{ISLANDS.moonlit.tagline}</td><td>Moonbloom, the tide-gate</td></tr>
          </tbody>
        </table>
        <h4>Tricky places</h4>
        <ul>
          <li><b>Steam Walk (Ember Key):</b> each vent gives a small puff, then a big WHOOSH. Walk past just after the whoosh. If you get steamed you hop back to the start. It doesn't hurt.</li>
          <li><b>Moonbeam Colonnade (Moonlit Ruins):</b> glowing beams slide slowly from side to side. Wait until one is far away, then slip past.</li>
          <li><b>Court of Symbols (Moonlit Ruins):</b> read the Carved Wall, then touch the four stones in the same order. A wrong stone just starts you again.</li>
        </ul>
        <details><summary>I want a hint: how do I unlock each island?</summary>
          <ul>
            <li><b>Gullwing Sandbar:</b> repair the boat.</li>
            <li><b>Whisperwood:</b> finish the prologue by showing Mira the map scrap.</li>
            <li><b>Pebblebreak:</b> get the Reinforced Sloop and craft a Stone Pickaxe.</li>
            <li><b>Coral Veil:</b> craft a Diving Kit (you will need a Smelter and copper from Pebblebreak).</li>
            <li><b>Ember Key:</b> get the Explorer Cutter (you will need a Loom for Sailcloth).</li>
            <li><b>Moonlit Ruins:</b> carry all three rune fragments.</li>
          </ul>
        </details>
        <details><summary>I want a bigger hint: where are the Memory Stones?</summary>
          <ul>
            <li>Hearthhome: far in the south-east corner, past the lighthouse.</li>
            <li>Gullwing Sandbar: on the east side, near the rock arch.</li>
            <li>Whisperwood: in the south-east of the forest.</li>
            <li>Pebblebreak: up on the western cliffs.</li>
            <li>Coral Veil: on the little sandbar to the east. Wade through the shallows.</li>
            <li>Ember Key: beside the Warm Pools on the east side.</li>
            <li>Moonlit Ruins: outside the walls on the west side, near the Star Pool.</li>
          </ul>
        </details>
      </>
    ),
  },
  {
    id: "collect", title: "Your Collection", icon: "🦋",
    body: (
      <>
        <p>Press <K>K</K> to open your Collection book. It fills in by itself as you find things.</p>
        <ul>
          <li><b>Fish:</b> catch each kind. Try every fishing spot, by day and by night.</li>
          <li><b>Plants and Minerals:</b> gather each thing once.</li>
          <li><b>Creatures:</b> creep up close to an animal and press <K>E</K> to look. Some run away, so be gentle! Fireflies only come out at night.</li>
          <li><b>Landmarks:</b> walk right up to towers, giant trees and strange places.</li>
          <li><b>Relics:</b> story treasures and Memory Stones.</li>
          <li><b>Islander Stories:</b> become friends with each islander.</li>
        </ul>
        <p>You win Shells and Star Shards at 5, 12, 20, 30, 42 and 55 discoveries, and a big prize for finding everything.</p>
        <h4>Festivals</h4>
        <ul>
          <li><b>🎏 Driftwood Festival</b> (every Saturday and Sunday): driftwood gives 1 extra Wood and you can craft the Festival Garland.</li>
          <li><b>🐉 Rare Fish Season</b> (every third week): the Tideglass Eel might bite at any fishing spot.</li>
        </ul>
        <p>The Notice Board on the village green tells you what is on today.</p>
      </>
    ),
  },
  {
    id: "stuck", title: "Help, I'm stuck!", icon: "🧩",
    body: (
      <>
        <details open><summary>I don't know what to do next.</summary><p>Look at the box on the left side of the screen and follow the yellow beam. Or press <K>J</K> to read every step of your quest.</p></details>
        <details><summary>The game says I need a tool.</summary><p>Axe and pickaxe: finish the prologue. Stone tools: craft them at a workbench. Copper Pick: talk to Edda on Pebblebreak. Watering can: talk to Mira. Fishing Rod: help Tovan mend the dock, or craft one.</p></details>
        <details><summary>I can't craft something.</summary><p>Check the pink numbers: they show what is missing. Then check you are standing near the right station. The top of the Crafting screen lists the stations in reach.</p></details>
        <details><summary>My backpack is full.</summary><p>Nothing is lost. Extras wait in the Overflow tab of your backpack. Build Storage Crates, sell spare things to Mira, or craft with them.</p></details>
        <details><summary>I can't place my building.</summary><p>The red words tell you why. Try flatter ground, further from water, trees and paths. Press <K>R</K> to turn it.</p></details>
        <details><summary>I can't sail to an island.</summary><p>Tap the island on the Sea Chart. The 🔒 line tells you exactly what you need.</p></details>
        <details><summary>There is nothing left to gather.</summary><p>Everything grows back in a few minutes. Driftwood is quickest. Tovan's wood pile never runs out.</p></details>
        <details><summary>I'm lost in the Moonlit Ruins.</summary><p>Step on the glowing Homeward Circle in the Gate Sanctum to hop back to the dock, or just walk back the way you came. Doors you opened stay open.</p></details>
        <details><summary>It says “Reconnecting”.</summary><p>Your internet took a nap. Keep the game open and it will try again by itself. Everything you already did is saved.</p></details>
        <details><summary>The game feels slow.</summary><p>Open ☰ Menu, then Settings, and choose Low graphics quality. You can also turn on Reduced motion.</p></details>
      </>
    ),
  },
  {
    id: "grownups", title: "For grown-ups", icon: "🧑‍🤝‍🧑",
    body: (
      <>
        <ul>
          <li><b>No chat and no strangers.</b> This version is a solo adventure. There is no text chat, no friend lists and no way for other players to contact your child.</li>
          <li><b>No purchases.</b> There are no real-money purchases, adverts, loot boxes or countdown timers. All currencies are earned by playing.</li>
          <li><b>Minimal data.</b> The game stores a sign-in ID, the display name your child types (2–16 characters) and their game progress. It never shows an email address in the game.</li>
          <li><b>No fail states.</b> Nothing can be permanently lost. Hazards send the player back a few steps with no penalty.</li>
          <li><b>Short sessions welcome.</b> A satisfying goal takes 5 to 20 minutes. Crops grow while the game is closed, with no penalty for staying away.</li>
          <li><b>Accessibility.</b> Remappable keys, adjustable interface size, camera speed and inversion, reduced motion, separate volume sliders, and no information conveyed by colour alone.</li>
        </ul>
        <p>The full story takes roughly three to five hours across several sittings.</p>
      </>
    ),
  },
];
