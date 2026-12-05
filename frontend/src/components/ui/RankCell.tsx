import type { ReactNode } from 'react';
import { percentile, shade } from '../../lib/colour';

interface RankCellProps {
    value: number | null;
    /** The whole league's values for this stat, not just the rows on screen. */
    population: readonly number[];
    lowerIsBetter?: boolean;
    children: ReactNode;
}

export function RankCell({ value, population, lowerIsBetter = false, children }: RankCellProps) {
    const background = value === null ? 'transparent' : shade(percentile(value, population, { lowerIsBetter }));
    return <td style={{ padding: '9px 10px', textAlign: 'right', background }}>{children}</td>;
}
