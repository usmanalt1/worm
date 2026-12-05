import type { CSSProperties, ReactNode } from 'react';

interface PanelProps {
    title?: string;
    titleMeta?: ReactNode;
    /** Accent rule along the top, marking the section's lead panel. */
    accent?: boolean;
    children: ReactNode;
    style?: CSSProperties;
}

export function Panel({ title, titleMeta, accent, children, style }: PanelProps) {
    return (
        <div
            style={{
                borderTop: accent ? '2px solid var(--accent)' : '1px solid var(--rule-strong)',
                paddingTop: 12,
                color: 'var(--text)',
                boxSizing: 'border-box',
                ...style,
            }}
        >
            {(title || titleMeta) && (
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: 12,
                        marginBottom: 12,
                    }}
                >
                    {title && <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>}
                    {titleMeta && <span className="label">{titleMeta}</span>}
                </div>
            )}
            {children}
        </div>
    );
}
