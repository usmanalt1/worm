import type { ReactNode } from 'react';

interface PageHeroProps {
    /** Short label above the title, e.g. "Predictions · backtest". */
    eyebrow: string;
    title: string;
    blurb: string;
    /** For pages whose content wants the vertical room. */
    compact?: boolean;
    children?: ReactNode;
}

export function HeroStat({ label, value }: { label: string; value: string }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="label">{label}</span>
            <span style={{ fontSize: 14, color: 'var(--text)', textTransform: 'capitalize' }}>{value}</span>
        </div>
    );
}

export function PageHero({ eyebrow, title, blurb, compact, children }: PageHeroProps) {
    return (
        <section style={{ marginBottom: compact ? 24 : 40 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', marginBottom: 8 }}>{eyebrow}</p>
            <h1 style={{ margin: 0, maxWidth: 900, fontSize: compact ? 'clamp(28px, 3.4vw, 38px)' : undefined }}>
                {title}
            </h1>
            <p
                style={{
                    marginTop: 12,
                    maxWidth: 720,
                    fontFamily: 'var(--serif)',
                    fontSize: compact ? 17 : 19,
                    lineHeight: 1.45,
                    color: 'var(--text-2)',
                }}
            >
                {blurb}
            </p>
            {children && <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', marginTop: 18 }}>{children}</div>}
        </section>
    );
}
