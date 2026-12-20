// Deterministic sample data for the examples: the same rows on every build.

export interface Delegate {
  id: string;
  name: string;
  church: string | null;
  age: number;
  registeredAt: string; // ISO timestamp, as it would arrive from a database
  email: string;
  paid: boolean;
  amount: number; // registration fee in pesos
}

const FIRST = ['Ana', 'Ben', 'Carla', 'David', 'Elena', 'Felix', 'Grace', 'Hana', 'Isaac', 'Joy', 'Karl', 'Lea', 'Mark', 'Nina', 'Oscar', 'Paula', 'Ruth', 'Sam', 'Tess', 'Uriel'];
const LAST = ['Reyes', 'Santos', 'Cruz', 'Bautista', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Ramos', 'Villanueva', 'Castro', 'Aquino', 'Navarro', 'Domingo'];
export const CHURCHES = ['Grace Bible Church', 'Hope Community Church', 'New Life Fellowship', 'Calvary Baptist', 'Living Word Church', 'Cornerstone Chapel', 'Faith Baptist Church', 'Victory Christian Center'];

export function makeDelegates(count: number, seed = 1): Delegate[] {
  let state = seed;
  const next = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)];
  const start = Date.UTC(2026, 8, 1);
  return Array.from({ length: count }, (_, i) => {
    const first = pick(FIRST);
    const last = pick(LAST);
    return {
      id: `d${i + 1}`,
      name: `${first} ${last}`,
      church: next() < 0.05 ? null : pick(CHURCHES),
      age: 13 + Math.floor(next() * 23),
      registeredAt: new Date(start + Math.floor(next() * 90 * 86_400_000)).toISOString(),
      email: `${first}.${last}${i + 1}@example.com`.toLowerCase(),
      paid: next() < 0.7,
      amount: [350, 500, 750, 1200][Math.floor(next() * 4)],
    };
  });
}
