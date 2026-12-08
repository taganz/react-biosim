// A short name for a species, made from its id, so people can tell species apart and talk about
// them without reading the 16-digit id. The same id always gives the same name. Two species can
// share a name (there are 4096), so the id stays next to it where a species is shown in detail.

const ADJECTIVES = [
  "Amber", "Ashen", "Azure", "Bold", "Brisk", "Bronze", "Calm", "Coral",
  "Crimson", "Dappled", "Dusky", "Eager", "Fleet", "Frosty", "Gentle", "Gilded",
  "Golden", "Hardy", "Hazel", "Indigo", "Ivory", "Jade", "Keen", "Lively",
  "Lunar", "Mellow", "Misty", "Nimble", "Ochre", "Pale", "Plucky", "Quiet",
  "Rapid", "Rosy", "Rusty", "Sable", "Scarlet", "Shy", "Silver", "Sleek",
  "Slender", "Smoky", "Solar", "Speckled", "Spry", "Steady", "Stout", "Sunny",
  "Swift", "Tawny", "Teal", "Tidy", "Twilight", "Velvet", "Verdant", "Vivid",
  "Wandering", "Wary", "Wild", "Windy", "Wispy", "Woolly", "Zesty", "Zippy",
];

const NOUNS = [
  "Acorn", "Alder", "Badger", "Beetle", "Birch", "Bramble", "Clover", "Comet",
  "Crab", "Cricket", "Daisy", "Drifter", "Ember", "Fern", "Finch", "Firefly",
  "Glider", "Gnat", "Hare", "Heron", "Hopper", "Ivy", "Kestrel", "Lichen",
  "Lily", "Lynx", "Maple", "Marten", "Mayfly", "Mink", "Mole", "Moss",
  "Moth", "Newt", "Otter", "Owl", "Pebble", "Pike", "Pine", "Plover",
  "Poppy", "Quail", "Reed", "Robin", "Rover", "Rush", "Sedge", "Shrew",
  "Skipper", "Snail", "Sorrel", "Sparrow", "Spore", "Sprout", "Stoat", "Starling",
  "Thistle", "Thrush", "Toad", "Vole", "Wasp", "Willow", "Wren", "Yarrow",
];

// FNV-1a, so ids that differ in one digit get unrelated names
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

/** "Swift Heron": the short name of the species with this id */
export function speciesName(id: string): string {
  const value = hash(id);
  return `${ADJECTIVES[value % ADJECTIVES.length]} ${NOUNS[(value >>> 6) % NOUNS.length]}`;
}
