import type { Rng } from "./types";

const ANIMALS: [string, string][] = [
  ["Otter", "🦦"], ["Fox", "🦊"], ["Panda", "🐼"], ["Koala", "🐨"], ["Tiger", "🐯"],
  ["Frog", "🐸"], ["Penguin", "🐧"], ["Owl", "🦉"], ["Sloth", "🦥"], ["Llama", "🦙"],
  ["Hedgehog", "🦔"], ["Octopus", "🐙"], ["Flamingo", "🦩"], ["Raccoon", "🦝"], ["Whale", "🐳"],
  ["Unicorn", "🦄"], ["Parrot", "🦜"], ["Giraffe", "🦒"], ["Crab", "🦀"], ["Bat", "🦇"],
];
const ADJECTIVES = [
  "Sneaky", "Wobbly", "Fancy", "Sleepy", "Jazzy", "Grumpy", "Sparkly", "Dizzy", "Mighty",
  "Cheeky", "Fuzzy", "Zesty", "Bouncy", "Sassy", "Clumsy", "Funky",
];

export function randomIdentity(takenNames: string[], rng: Rng): { name: string; emoji: string } {
  const free = ANIMALS.filter(([animal]) => !takenNames.some((n) => n.endsWith(animal)));
  const pool = free.length > 0 ? free : ANIMALS;
  const [animal, emoji] = pool[Math.floor(rng() * pool.length)] ?? ["Otter", "🦦"];
  const adjective = ADJECTIVES[Math.floor(rng() * ADJECTIVES.length)] ?? "Sneaky";
  return { name: `${adjective} ${animal}`, emoji };
}
