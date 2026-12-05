import type { ReactNode } from 'react';

interface StatCardProps {
    label: string;
    value: string;
    /** Sits under the value: context, a denominator, a comparison. */
    note?: ReactNode;
    /** Tints the value. Use sparingly — one hero number per row at most. */
    tone?: 'default' | 'brand' | 'win' | 'lose';
    hero?: boolean;
}

const TONE_COLOR: Record<NonNullable<StatCardProps['tone']>, string> = {
    default: 'var(--text)',
    brand: 'var(--accent)',
    win: 'var(--good)',
    lose: 'var(--bad)',
};

export function StatCard({ label, value, note, tone = 'default', hero = false }: StatCardProps) {
    return (
        <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 10, minWidth: 0 }}>
            <div className="label">{label}</div>
            <div
                className="num"
                style={{
                    fontFamily: 'var(--serif)',
                    fontSize: hero ? 48 : 34,
                    fontWeight: 600,
                    lineHeight: 1.05,
                    marginTop: 4,
                    color: TONE_COLOR[tone],
                }}
            >
                {value}
            </div>
            {note && (
                <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 4, lineHeight: 1.35 }}>
                    {note}
                </div>
            )}
        </div>
    );
}
