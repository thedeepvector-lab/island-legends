import { beforeAll, describe, expect, it } from "vitest";
import { Bot, freshDb } from "./helpers";
import { MAIN_QUESTS, QUEST_LIST, tierOf } from "@/shared/content";
import { SYMBOL_ORDER } from "@/shared/world";
import { loadPlayer } from "@/server/repo";
import { db } from "@/server/db";

/**
 * Plays the whole main story through the real server (rules + database) the way a child would,
 * proving the tutorial chain cannot soft-lock and every chapter can be finished.
 */
describe("full story playthrough", () => {
  const bot = new Bot("story");
  beforeAll(async () => { freshDb(); await bot.load(); });

  it("prologue: repair the boat, plant, build and take the first voyage", async () => {
    await bot.do("profile.create", { name: "Kai", avatar: { skin: 2, hair: 3, shirt: 1, hat: "straw" } });
    expect(bot.s.quests.HH_PROLOGUE_001.st).toBe("active");
    await bot.do("interact", { id: "wreck" }, bot.special("wreck"));
    expect(bot.done("HH_PROLOGUE_001")).toBe(true);
    // The chart is useless until the boat floats.
    expect((await bot.raw("interact", { id: "chart" }, bot.special("chart"))).ok).toBe(false);
    await bot.gather("MAT_WOOD", 5, ["driftwood"]);
    await bot.gather("MAT_FIBRE", 9, ["beach_grass"]);
    await bot.craft("R_ROPE", 3, bot.special("worksurface"));
    await bot.do("quest.give", { id: "HH_PROLOGUE_002" }, bot.npc("tovan"));
    expect(bot.s.player.flags.boatRepaired).toBe(1);
    expect(bot.have("MAT_ROPE")).toBe(0);
    await bot.do("interact", { id: "chart" }, bot.special("chart"));
    expect(bot.done("HH_PROLOGUE_002")).toBe(true);
    expect(bot.s.player.shells).toBe(50);
    expect(bot.s.player.boatTier).toBe(1);

    await bot.do("npc.talk", { npc: "mira" }, bot.npc("mira"));
    expect(bot.have("SEED_SUNROOT")).toBe(3);
    const plot = bot.s.structures.find((x) => x.type === "PLOT_WILD")!;
    const at = { x: plot.x, z: plot.z };
    await bot.do("farm.prepare", { id: plot.id }, at);
    await bot.do("farm.plant", { id: plot.id, seed: "SEED_SUNROOT" }, at);
    await bot.do("farm.water", { id: plot.id }, at);
    expect(bot.done("HH_PROLOGUE_004")).toBe(true);

    await bot.gather("MAT_FIBRE", 6, ["beach_grass"]);
    await bot.gather("MAT_WOOD", 8, ["driftwood", "wood_pile"]);
    await bot.craft("R_ROPE", 2, bot.special("worksurface"));
    await bot.craft("R_CRATE", 1, bot.special("workbench"));
    await bot.place("BLD_CRATE_01", 136, 153);
    expect(bot.done("HH_PROLOGUE_005")).toBe(true);

    // Whisperwood is charted but locked until the first voyage is finished.
    expect((await bot.raw("travel.depart", { to: "whisperwood" }, bot.special("chart"))).ok).toBe(false);
    await bot.sail("sandbar");
    await bot.do("interact", { id: "dig" }, bot.special("dig"));
    await bot.sail("hearthhome");
    await bot.do("quest.give", { id: "HH_PROLOGUE_006" }, bot.npc("mira"));
    expect(bot.done("HH_PROLOGUE_006")).toBe(true);
    expect(bot.s.player.tools).toEqual(expect.arrayContaining(["TOOL_AXE_01", "TOOL_PICK_01", "TOOL_CAN_01"]));
    expect(tierOf(bot.s)).toBe(1);
  });

  it("chapter 1: restore the dock and help the neighbours", async () => {
    await bot.gather("MAT_WOOD", 18, ["driftwood", "young_tree"]);
    await bot.craft("R_PLANK", 6, bot.special("worksurface"));
    await bot.do("quest.give", { id: "CH1_DOCK" }, bot.npc("tovan"));
    expect(bot.s.player.flags.dockRestored).toBe(1);
    expect(bot.s.player.tools).toContain("TOOL_ROD_01");

    await bot.do("quest.accept", { id: "REQ_MIRA_BERRIES" }, bot.npc("mira"));
    await bot.gather("MAT_BERRY", 6, ["berry_bush"]);
    await bot.do("quest.give", { id: "REQ_MIRA_BERRIES" }, bot.npc("mira"));
    await bot.do("quest.accept", { id: "REQ_TOVAN_STONE" }, bot.npc("tovan"));
    await bot.gather("MAT_STONE", 8, ["rock"]);
    await bot.do("quest.give", { id: "REQ_TOVAN_STONE" }, bot.npc("tovan"));
    await bot.do("quest.give", { id: "CH1_NEIGHBOURS" }, bot.npc("mira"));
    expect(bot.s.player.flags.shopOpen).toBe(1);
    expect(tierOf(bot.s)).toBe(2);
    // Shop works now.
    await bot.do("shop.buy", { item: "SEED_STARCORN", qty: 2 }, bot.npc("mira"));
  });

  it("chapter 2: Whisperwood and the first rune fragment", async () => {
    await bot.gather("MAT_STONE", 12, ["rock"]);
    await bot.gather("MAT_WOOD", 12, ["driftwood", "young_tree"]);
    await bot.sail("whisperwood");
    await bot.do("discover", { id: "LM_GIANT" }, { x: 100, z: 100 });
    expect(bot.done("CH2_ARRIVE")).toBe(true);
    expect((await bot.raw("interact", { id: "trunk" }, bot.special("trunk"))).ok).toBe(false); // needs the stone axe
    await bot.craft("R_AXE2", 1, bot.special("toolbox"));
    await bot.do("interact", { id: "trunk" }, bot.special("trunk"));
    await bot.do("interact", { id: "hollow" }, bot.special("hollow"));
    expect(bot.done("CH2_FRAGMENT")).toBe(true);
    await bot.gather("MAT_HARDWOOD", 10, ["mature_tree"]);
    await bot.gather("MAT_FIBRE", 12, ["beach_grass"]);
    await bot.gather("MAT_WOOD", 16, ["young_tree", "driftwood"]);
    await bot.craft("R_ROPE", 4, bot.special("toolbox"));
    await bot.craft("R_PLANK", 3, bot.special("toolbox"));
    await bot.sail("hearthhome");
    await bot.do("quest.give", { id: "CH2_SAIL" }, bot.npc("tovan"));
    expect(bot.s.player.boatTier).toBe(2);
  });

  it("chapter 3: Pebblebreak, the diving kit and the reef", async () => {
    expect((await bot.raw("travel.depart", { to: "pebblebreak" }, bot.special("chart"))).ok).toBe(false); // needs stone pickaxe
    await bot.gather("MAT_FIBRE", 3, ["beach_grass"]);
    await bot.craft("R_ROPE", 1, bot.special("worksurface"));
    await bot.gather("MAT_STONE", 6, ["rock"]);
    await bot.gather("MAT_WOOD", 4, ["driftwood", "young_tree"]);
    await bot.craft("R_PICK2", 1, bot.special("worksurface"));
    await bot.sail("pebblebreak");
    await bot.do("npc.talk", { npc: "edda" }, bot.npc("edda"));
    expect(bot.done("CH3_PEBBLE")).toBe(true);
    await bot.gather("MAT_COPPER", 20, ["copper_vein"]);
    await bot.gather("MAT_STONE", 14, ["rock", "boulder"]);
    await bot.gather("MAT_SEAWEED", 3, ["seaweed"]);
    await bot.sail("hearthhome");
    await bot.gather("MAT_WOOD", 24, ["driftwood", "young_tree"]);
    await bot.craft("R_PLANK", 2, bot.special("workbench"));
    await bot.craft("R_SMELTER", 1, bot.special("workbench"));
    const sm = await bot.place("BLD_SMELTER", 150, 140);
    const smelter = bot.s.structures.find((x) => x.type === "BLD_SMELTER")!;
    expect(sm.ok).toBe(true);
    await bot.craft("R_INGOT", 10, { x: smelter.x, z: smelter.z });
    await bot.gather("MAT_FIBRE", 6, ["beach_grass"]);
    await bot.craft("R_ROPE", 2, bot.special("workbench"));
    await bot.craft("R_DIVE", 1, bot.special("workbench"));
    expect(bot.done("CH3_KIT")).toBe(true);
    await bot.sail("coralveil");
    await bot.do("npc.talk", { npc: "neri" }, bot.npc("neri"));
    await bot.do("interact", { id: "arch" }, bot.special("arch"));
    expect(bot.done("CH3_REEF")).toBe(true);
    // Diving works with the kit.
    await bot.gather("MAT_CORAL", 1, ["dive_spot"]);
  });

  it("chapter 4: the cutter, Ember Key and the tide-gate", async () => {
    await bot.sail("hearthhome");
    await bot.sail("whisperwood");
    await bot.gather("MAT_HARDWOOD", 2, ["mature_tree"]);
    await bot.gather("MAT_FIBRE", 14, ["beach_grass"]);
    await bot.sail("hearthhome");
    await bot.gather("MAT_FIBRE", 28, ["beach_grass"]);
    await bot.gather("MAT_WOOD", 40, ["driftwood", "young_tree"]);
    await bot.craft("R_ROPE", 4, bot.special("workbench"));
    await bot.craft("R_PLANK", 12, bot.special("workbench"));
    await bot.craft("R_LOOM", 1, bot.special("workbench"));
    await bot.place("BLD_LOOM", 150, 146);
    const loom = bot.s.structures.find((x) => x.type === "BLD_LOOM")!;
    await bot.craft("R_CLOTH", 4, { x: loom.x, z: loom.z });
    await bot.do("quest.give", { id: "CH4_CUTTER" }, bot.npc("tovan"));
    expect(bot.s.player.boatTier).toBe(3);
    expect((await bot.raw("travel.depart", { to: "moonlit" }, bot.special("chart"))).ok).toBe(false); // needs 3 fragments
    await bot.sail("emberkey");
    await bot.do("interact", { id: "altar" }, bot.special("altar"));
    expect(bot.done("CH4_EMBER")).toBe(true);
    await bot.sail("moonlit");
    // A wrong stone resets the sequence without punishment.
    await bot.do("interact", { id: `ped_${SYMBOL_ORDER[1]}` }, bot.special(`ped_${SYMBOL_ORDER[1]}`));
    expect(bot.s.player.puzzle.symbols ?? []).toEqual([]);
    expect((await bot.raw("interact", { id: "gate" }, bot.special("gate"))).ok).toBe(false);
    for (const sym of SYMBOL_ORDER) await bot.do("interact", { id: `ped_${sym}` }, bot.special(`ped_${sym}`));
    expect(bot.s.player.flags.symbolsSolved).toBe(1);
    await bot.do("interact", { id: "chest" }, bot.special("chest"));
    await bot.do("interact", { id: "gate" }, bot.special("gate"));
    expect(bot.done("CH4_GATE")).toBe(true);
    expect(bot.s.player.boatTier).toBe(4);
    expect(bot.have("QST_RUNE_1")).toBe(0);
  });

  it("chapter 5: the memory stones and the ending", async () => {
    await bot.do("interact", { id: "stone_moon" }, bot.special("stone_moon"));
    for (const [isl, stone] of [["emberkey", "stone_ember"], ["coralveil", "stone_coral"], ["whisperwood", "stone_whisper"], ["hearthhome", "stone_hearth"], ["sandbar", "stone_sandbar"], ["pebblebreak", "stone_pebble"]] as const) {
      await bot.sail(isl);
      await bot.do("interact", { id: stone }, bot.special(stone));
    }
    await bot.do("quest.give", { id: "CH5_HORIZON" }, bot.npc("edda"));
    for (const q of MAIN_QUESTS) expect(bot.done(q), q).toBe(true);
    expect(bot.s.player.flags.ending).toBe(1);
    expect(bot.s.player.hats).toContain("crown");
    expect(bot.events.filter((e) => e.t === "ending")).toHaveLength(1);
  });

  it("every quest reward was granted exactly once and the ledger matches the balances", async () => {
    const completed = bot.events.filter((e) => e.t === "quest.completed").map((e) => (e as { id: string }).id);
    expect(new Set(completed).size).toBe(completed.length);
    const rows = (await db().execute({ sql: "SELECT currency, SUM(delta) AS total FROM ledger WHERE player_id = ? GROUP BY currency", args: ["story"] })).rows;
    const sum = Object.fromEntries(rows.map((r) => [String(r.currency), Number(r.total)]));
    expect(sum.shells).toBe(bot.s.player.shells);
    expect(sum.shards).toBe(bot.s.player.shards);
    expect(sum.reputation).toBe(bot.s.player.reputation);
    await expect(db().execute("DELETE FROM ledger")).rejects.toThrow(/immutable/);
  });

  it("the save survives a reload exactly", async () => {
    const { state } = await loadPlayer("story", { now: bot.now });
    expect(state.inv).toEqual(bot.s.inv);
    expect(state.quests).toEqual(bot.s.quests);
    expect(state.structures).toEqual(bot.s.structures);
    expect(state.disc).toEqual(bot.s.disc);
    expect(state.player.shells).toBe(bot.s.player.shells);
    expect(state.player.name).toBe("Kai");
    expect(QUEST_LIST.length).toBeGreaterThan(20);
  });
});
