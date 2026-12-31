export type ItemType = "Material" | "Tool" | "Building" | "Decoration" | "Seed" | "Crop" | "Fish" | "Food" | "Quest";
export type Rarity = "Common" | "Uncommon" | "Rare" | "Legendary";

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  rarity: Rarity;
  stack: number;
  icon: string;
  desc: string;
  sell?: number;
  energy?: number;
  crop?: string;
  tool?: { kind: "axe" | "pick" | "rod" | "can" | "dive"; tier: number };
  tags?: string[];
}

const I = (id: string, name: string, type: ItemType, rarity: Rarity, stack: number, icon: string, desc: string, extra: Partial<ItemDef> = {}): ItemDef =>
  ({ id, name, type, rarity, stack, icon, desc, ...extra });

const list: ItemDef[] = [
  // ── Materials (Appendix B ids kept exactly) ──
  I("MAT_WOOD", "Wood", "Material", "Common", 99, "🪵", "From driftwood and trees. The start of almost everything.", { sell: 2 }),
  I("MAT_FIBRE", "Plant Fibre", "Material", "Common", 99, "🌾", "Tough beach grass. Twist three into a rope.", { sell: 1 }),
  I("MAT_STONE", "Stone", "Material", "Common", 99, "🪨", "Chipped from rock deposits with a pickaxe.", { sell: 2 }),
  I("MAT_COPPER", "Copper Ore", "Material", "Uncommon", 99, "🟠", "Orange ore from the Pebblebreak mine. Smelt it into ingots.", { sell: 6 }),
  I("MAT_SEAWEED", "Seaweed", "Material", "Common", 99, "🌿", "Washed in by the tide. Salty and surprisingly useful.", { sell: 2 }),
  I("MAT_HARDWOOD", "Hardwood", "Material", "Uncommon", 99, "🌳", "Dense timber from the old trees of Whisperwood.", { sell: 5 }),
  I("MAT_BERRY", "Sweetberries", "Material", "Common", 99, "🫐", "Juicy berries. Eat them or cook them into jam.", { sell: 2, energy: 4, tags: ["plant"] }),
  I("MAT_FERN", "Silverfern", "Material", "Common", 99, "🌱", "A shimmering fern that only grows in Whisperwood.", { sell: 4, tags: ["plant"] }),
  I("MAT_GLOWCAP", "Glowcap", "Material", "Uncommon", 99, "🍄", "A mushroom that glows softly in the dark.", { sell: 7, tags: ["plant"] }),
  I("MAT_SHELL", "Seashell", "Material", "Common", 99, "🐚", "A pretty shell. Islanders love to trade for these.", { sell: 4 }),
  I("MAT_PEARL", "Pearl", "Material", "Rare", 99, "⚪", "A smooth pearl found while diving at the reef.", { sell: 40 }),
  I("MAT_CORAL", "Coral Piece", "Material", "Uncommon", 99, "🪸", "A fallen piece of coral. Never broken off a living reef!", { sell: 8 }),
  I("MAT_EMBER", "Ember Crystal", "Material", "Rare", 99, "🔶", "A warm crystal from the caves of Ember Key.", { sell: 30 }),
  I("MAT_OBSIDIAN", "Obsidian", "Material", "Uncommon", 99, "⬛", "Shiny black volcanic glass.", { sell: 9 }),
  I("MAT_MOONBLOOM", "Moonbloom", "Material", "Rare", 99, "🌸", "A flower that opens under the moon at the Moonlit Ruins.", { sell: 18, tags: ["plant"] }),
  I("MAT_ROPE", "Rope", "Material", "Common", 99, "🪢", "Three plant fibres twisted together.", { sell: 4 }),
  I("MAT_PLANK", "Plank", "Material", "Common", 99, "🟫", "A smooth board cut from wood.", { sell: 3 }),
  I("MAT_INGOT", "Copper Ingot", "Material", "Uncommon", 99, "🧱", "Shiny copper, ready for fittings and tools.", { sell: 16 }),
  I("MAT_CLOTH", "Sailcloth", "Material", "Uncommon", 99, "🧵", "Strong cloth woven on a loom.", { sell: 8 }),

  // ── Tools (kept in your tool belt, never take backpack space) ──
  I("TOOL_AXE_01", "Basic Axe", "Tool", "Common", 1, "🪓", "Chops young trees.", { tool: { kind: "axe", tier: 1 } }),
  I("TOOL_AXE_02", "Stone Axe", "Tool", "Common", 1, "🪓", "A sturdy axe that can chop the mature trees of Whisperwood.", { tool: { kind: "axe", tier: 2 } }),
  I("TOOL_PICK_01", "Basic Pickaxe", "Tool", "Common", 1, "⛏️", "Breaks rock deposits into stone.", { tool: { kind: "pick", tier: 1 } }),
  I("TOOL_PICK_02", "Stone Pickaxe", "Tool", "Common", 1, "⛏️", "A reinforced pick for big boulders and obsidian.", { tool: { kind: "pick", tier: 2 } }),
  I("TOOL_PICK_03", "Copper Pick", "Tool", "Uncommon", 1, "⛏️", "Edda's old copper pick. Cuts copper veins and crystals.", { tool: { kind: "pick", tier: 3 } }),
  I("TOOL_ROD_01", "Fishing Rod", "Tool", "Common", 1, "🎣", "Cast it wherever you see ripples in the water.", { tool: { kind: "rod", tier: 1 } }),
  I("TOOL_CAN_01", "Watering Can", "Tool", "Common", 1, "🚿", "Mira's watering can. It never runs dry.", { tool: { kind: "can", tier: 1 } }),
  I("TOOL_DIVE_01", "Diving Kit", "Tool", "Uncommon", 1, "🤿", "Goggles and a breathing reed for shallow dives.", { tool: { kind: "dive", tier: 1 } }),

  // ── Seeds & crops ──
  I("SEED_SUNROOT", "Sunroot Seeds", "Seed", "Common", 99, "🌰", "Fast and friendly. Ready about 8 minutes after watering.", { crop: "sunroot", sell: 1 }),
  I("SEED_STARCORN", "Starcorn Seeds", "Seed", "Common", 99, "🌽", "Golden corn with star-shaped kernels.", { crop: "starcorn", sell: 2 }),
  I("SEED_PUMPKIN", "Puffpumpkin Seeds", "Seed", "Uncommon", 99, "🎃", "Grows into a big round pumpkin.", { crop: "pumpkin", sell: 3 }),
  I("SEED_MOONMELON", "Moonmelon Seeds", "Seed", "Rare", 99, "🍈", "A pale melon that grows slowly and sells well.", { crop: "moonmelon", sell: 5 }),
  I("CROP_SUNROOT", "Sunroot", "Crop", "Common", 99, "🥕", "A sweet orange root.", { sell: 8, energy: 8, tags: ["plant", "crop"] }),
  I("CROP_STARCORN", "Starcorn", "Crop", "Common", 99, "🌽", "Crunchy and golden.", { sell: 12, energy: 10, tags: ["plant", "crop"] }),
  I("CROP_PUMPKIN", "Puffpumpkin", "Crop", "Uncommon", 99, "🎃", "Almost too big to carry.", { sell: 20, energy: 12, tags: ["plant", "crop"] }),
  I("CROP_MOONMELON", "Moonmelon", "Crop", "Rare", 99, "🍈", "Cool, sweet and a little bit sparkly.", { sell: 34, energy: 15, tags: ["plant", "crop"] }),

  // ── Fish ──
  I("FISH_DAB", "Sandy Dab", "Fish", "Common", 99, "🐟", "A flat little fish that hides in the sand.", { sell: 6, tags: ["fish"] }),
  I("FISH_SPRAT", "Harbour Sprat", "Fish", "Common", 99, "🐟", "Tiny, silver and always in a hurry.", { sell: 5, tags: ["fish"] }),
  I("FISH_PERCH", "Lantern Perch", "Fish", "Uncommon", 99, "🐠", "Its tail glows at night. Only bites after dark.", { sell: 16, tags: ["fish"] }),
  I("FISH_TROUT", "Mossback Trout", "Fish", "Common", 99, "🐟", "Green as the forest stream it lives in.", { sell: 8, tags: ["fish"] }),
  I("FISH_FERNFIN", "Fernfin", "Fish", "Uncommon", 99, "🐠", "Its fins look just like fern leaves.", { sell: 18, tags: ["fish"] }),
  I("FISH_COD", "Cliff Cod", "Fish", "Common", 99, "🐟", "A grumpy-looking fish from rocky shores.", { sell: 9, tags: ["fish"] }),
  I("FISH_BREAM", "Copper Bream", "Fish", "Uncommon", 99, "🐠", "Its scales shine like new pennies.", { sell: 20, tags: ["fish"] }),
  I("FISH_DARTER", "Coral Darter", "Fish", "Common", 99, "🐠", "Zips between the corals of the reef.", { sell: 10, tags: ["fish"] }),
  I("FISH_WRASSE", "Ribbon Wrasse", "Fish", "Uncommon", 99, "🐠", "Striped like a party ribbon.", { sell: 22, tags: ["fish"] }),
  I("FISH_RAY", "Pearl Ray", "Fish", "Rare", 99, "🐡", "A gentle ray with pearly spots.", { sell: 48, tags: ["fish"] }),
  I("FISH_EMBER", "Emberscale", "Fish", "Uncommon", 99, "🐠", "Lives in warm volcanic pools.", { sell: 26, tags: ["fish"] }),
  I("FISH_MOONFIN", "Moonfin", "Fish", "Rare", 99, "🐡", "A silver fish seen only at night near the ruins.", { sell: 55, tags: ["fish"] }),
  I("FISH_EEL", "Tideglass Eel", "Fish", "Legendary", 99, "🐉", "A see-through eel that appears during Rare Fish Season.", { sell: 120, tags: ["fish"] }),

  // ── Food ──
  I("FOOD_JAM", "Berry Jam", "Food", "Common", 20, "🍯", "Sweet jam. Restores 25 energy.", { energy: 25, sell: 12 }),
  I("FOOD_GRILLED", "Grilled Fish", "Food", "Common", 20, "🍢", "Simple and tasty. Restores 30 energy.", { energy: 30, sell: 14 }),
  I("FOOD_STEW", "Sunroot Stew", "Food", "Uncommon", 20, "🍲", "A warm bowl of stew. Restores 50 energy.", { energy: 50, sell: 28 }),
  I("FOOD_PIE", "Pumpkin Pie", "Food", "Uncommon", 20, "🥧", "Fills you right up. Restores 70 energy.", { energy: 70, sell: 44 }),
  I("FOOD_WRAP", "Seaweed Wrap", "Food", "Common", 20, "🌯", "A sailor's snack. Restores 35 energy.", { energy: 35, sell: 16 }),

  // ── Building kits ──
  I("BLD_CRATE_01", "Storage Crate", "Building", "Common", 10, "📦", "Adds 12 storage slots to your home storage."),
  I("BLD_WORKBENCH", "Workbench", "Building", "Common", 10, "🛠️", "A crafting station you can place anywhere at home."),
  I("BLD_PLANTER", "Planter", "Building", "Common", 20, "🪴", "A ready-to-plant box of soil."),
  I("BLD_SPRINKLER", "Rain Barrel", "Building", "Uncommon", 10, "💧", "Waters every plot within 4 metres for you."),
  I("BLD_SCARECROW", "Scarecrow", "Building", "Common", 10, "🧑‍🌾", "A friendly straw guard for your farm."),
  I("BLD_SAWMILL", "Sawmill", "Building", "Uncommon", 5, "🪚", "Cuts planks much more cleverly."),
  I("BLD_SMELTER", "Smelter", "Building", "Uncommon", 5, "🔥", "Melts copper ore into ingots."),
  I("BLD_LOOM", "Loom", "Building", "Uncommon", 5, "🧶", "Weaves plant fibre into sailcloth."),
  I("BLD_KITCHEN", "Kitchen", "Building", "Uncommon", 5, "🍳", "Cook meals that restore lots of energy."),
  I("BLD_BENCH", "Guest Bench", "Building", "Common", 10, "🪑", "A comfy seat for visitors."),
  I("BLD_STALL", "Market Stall", "Building", "Uncommon", 5, "⛺", "A cheerful stall for showing off your goods."),
  I("BLD_BOARD", "Notice Board", "Building", "Common", 5, "📋", "A board for island news."),
  I("DEC_PATH", "Stone Path", "Decoration", "Common", 99, "⬜", "A tidy path tile. You can walk on it."),
  I("DEC_LANTERN_01", "Beach Lantern", "Decoration", "Common", 10, "🏮", "Glows warmly at night."),
  I("DEC_FENCE", "Driftwood Fence", "Decoration", "Common", 99, "🚧", "A low fence made of driftwood."),
  I("DEC_FLOWERS", "Flower Bed", "Decoration", "Common", 20, "🌼", "A splash of colour."),
  I("DEC_STATUE", "Wayfinder Statue", "Decoration", "Rare", 5, "🗿", "An obsidian statue with a pearl eye."),
  I("DEC_GLOWLAMP", "Glowcap Lamp", "Decoration", "Uncommon", 10, "💡", "A jar of glowing mushrooms."),
  I("DEC_CORAL", "Coral Garden", "Decoration", "Uncommon", 10, "🪸", "A little reef for dry land."),
  I("DEC_EMBERLAMP", "Ember Lamp", "Decoration", "Rare", 10, "🕯️", "A crystal lamp that is always warm."),
  I("DEC_MOONGARDEN", "Moon Garden", "Decoration", "Rare", 10, "🌙", "Moonblooms in a ring of white stones."),
  I("DEC_GARLAND", "Festival Garland", "Decoration", "Uncommon", 10, "🎏", "Driftwood Festival bunting. Craftable on weekends."),

  // ── Quest items (protected: cannot be sold, stored or thrown away) ──
  I("QST_MAPSCRAP", "Map Scrap", "Quest", "Rare", 1, "🗺️", "A torn corner of an old chart showing a forest island."),
  I("QST_RUNE_1", "Forest Rune Fragment", "Quest", "Legendary", 1, "💠", "A glowing blue stone from the Giant Tree."),
  I("QST_RUNE_2", "Reef Rune Fragment", "Quest", "Legendary", 1, "💠", "A glowing blue stone from the Sunken Arch."),
  I("QST_RUNE_3", "Ember Rune Fragment", "Quest", "Legendary", 1, "💠", "A glowing blue stone from the Ember Cave."),
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(list.map((i) => [i.id, i]));
export const ITEM_LIST = list;
export const itemName = (id: string) => ITEMS[id]?.name ?? id;
export const isProtected = (id: string) => ITEMS[id]?.type === "Quest";
export const RARITY_ORDER: Rarity[] = ["Common", "Uncommon", "Rare", "Legendary"];
export const TYPE_ORDER: ItemType[] = ["Quest", "Food", "Seed", "Crop", "Fish", "Material", "Building", "Decoration", "Tool"];
