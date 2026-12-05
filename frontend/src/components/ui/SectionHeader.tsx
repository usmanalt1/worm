import type { ReactNode } from 'react';

interface SectionHeaderProps {
    title: string;
    subtitle?: string;
    /** Right-aligned meta: filters, counts, legends. */
    meta?: ReactNode;
}

export function SectionHeader({ title, subtitle, meta }: SectionHeaderProps) {
    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px 20px',
                paddingTop: 10,
                marginBottom: 18,
                borderTop: '3px solid var(--rule-strong)',
            }}
        >
            <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0 }}>{title}</h2>
                {subtitle && (
                    <p style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 4 }}>{subtitle}</p>
                )}
            </div>
            {meta && <div style={{ flexShrink: 0 }}>{meta}</div>}
        </div>
    );
}
