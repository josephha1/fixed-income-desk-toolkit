export type Tenor = { label: string; years: number };
export type Yields = Record<string, number | undefined>;
export type Move = { name: string; short_bp: number; long_bp: number; slope_bp: number };
export type Curve = { date: string; yields: Yields; slopes: Record<string, number | null> };
export type Week = Curve & { quarter_move: Move | null };
export type Comparison = { label: string; curve: Curve; move: Move | null };
