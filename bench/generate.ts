/** Seeded test data: 100,000 rows × 20 columns shaped like real admin data. */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Ana', 'Ben', 'Carlo', 'Dana', 'Eli', 'Faith', 'Grace', 'Hope', 'Isaac', 'Joy', 'Kai', 'Lea', 'Mark', 'Nina', 'Oscar', 'Pia', 'Ruth', 'Sam', 'Tess', 'Uri'];
const LAST = ['Reyes', 'Santos', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Ramos', 'Aquino', 'Castro', 'Dizon', 'Lim', 'Tan', 'Villanueva'];
const CITIES = ['Quezon City', 'Manila', 'Cebu', 'Davao', 'Baguio', 'Iloilo', 'Bacolod', 'Cagayan de Oro', 'Zamboanga', 'Tacloban'];

export interface BenchRow {
  id: string;
  name: string;
  church: string | null;
  age: number;
  gender: string;
  joined: string;
  amount: string;
  active: boolean;
  city: string;
  email: string;
  phone: string;
  role: string;
  shirt: string;
  room: number;
  score: number;
  notes: string;
  region: string;
  batch: string;
  paidAt: string | null;
  code: string;
}

export function generateRows(count = 100_000, seed = 42): BenchRow[] {
  const rand = mulberry32(seed);
  const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const rows: BenchRow[] = new Array(count);
  const start = Date.UTC(2020, 0, 1);
  const span = Date.UTC(2026, 11, 31) - start;
  for (let i = 0; i < count; i++) {
    const first = pick(FIRST);
    const last = pick(LAST);
    rows[i] = {
      id: `r${i}`,
      name: `${first} ${last} ${i % 97}`,
      // About 2,000 distinct churches, plus some blanks.
      church: rand() < 0.03 ? null : `Church ${Math.floor(rand() * 2000)} ${pick(CITIES)}`,
      age: 12 + Math.floor(rand() * 60),
      gender: rand() < 0.5 ? 'Female' : 'Male',
      joined: new Date(start + Math.floor(rand() * span)).toISOString(),
      amount: (rand() * 5000).toFixed(2),
      active: rand() < 0.7,
      city: pick(CITIES),
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@example.org`,
      phone: `09${String(Math.floor(rand() * 1e9)).padStart(9, '0')}`,
      role: pick(['Delegate', 'Speaker', 'Staff', 'Volunteer']),
      shirt: pick(['XS', 'S', 'M', 'L', 'XL', 'XXL']),
      room: 100 + Math.floor(rand() * 400),
      score: Math.round(rand() * 1000) / 10,
      notes: rand() < 0.4 ? '' : `Note ${Math.floor(rand() * 10000)} about item ${i % 13}`,
      region: `Region ${1 + Math.floor(rand() * 17)}`,
      batch: `Batch ${1 + Math.floor(rand() * 40)}`,
      paidAt: rand() < 0.2 ? null : new Date(start + Math.floor(rand() * span)).toISOString(),
      code: `YC-${String(i).padStart(6, '0')}`,
    };
  }
  return rows;
}

export const BENCH_COLUMNS = [
  { accessorKey: 'name' },
  { accessorKey: 'church', meta: { filter: 'checklist' } },
  { accessorKey: 'age' },
  { accessorKey: 'gender', meta: { filter: 'checklist' } },
  { accessorKey: 'joined', meta: { type: 'date' } },
  { accessorKey: 'amount', meta: { type: 'number' } },
  { accessorKey: 'active' },
  { accessorKey: 'city' },
  { accessorKey: 'email' },
  { accessorKey: 'phone' },
  { accessorKey: 'role' },
  { accessorKey: 'shirt' },
  { accessorKey: 'room' },
  { accessorKey: 'score' },
  { accessorKey: 'notes' },
  { accessorKey: 'region' },
  { accessorKey: 'batch' },
  { accessorKey: 'paidAt', meta: { type: 'date' } },
  { accessorKey: 'code' },
  { accessorKey: 'id' },
] as const;
