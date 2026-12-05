import { PRESETS, type Preset } from './presets';

interface PresetRailProps {
    active: string | null;
    onApply: (preset: Preset) => void;
}

function Card({ preset, active, onApply }: { preset: Preset; active: boolean; onApply: () => void }) {
    return (
        <button
            type="button"
            onClick={onApply}
            aria-pressed={active}
            style={{
                // A button centres its content vertically, so cards with shorter blurbs drop their titles.
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                textAlign: 'left',
                cursor: 'pointer',
                padding: '14px 16px',
                minHeight: 88,
                border: 'none',
                borderRight: '1px solid var(--rule)',
                borderBottom: '1px solid var(--rule)',
                background: active ? 'var(--surface)' : 'transparent',
                boxShadow: active ? 'inset 0 -3px 0 var(--accent)' : 'none',
                color: 'var(--text)',
                font: 'inherit',
                minWidth: 0,
                transition: 'background 120ms',
            }}
        >
            <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 600, marginBottom: 4 }}>
                {preset.title}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.4 }}>{preset.blurb}</div>
        </button>
    );
}

export function PresetRail({ active, onApply }: PresetRailProps) {
    return (
        <div
            style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                borderTop: '1px solid var(--rule)',
                borderLeft: '1px solid var(--rule)',
            }}
        >
            {PRESETS.map(preset => (
                <Card
                    key={preset.id}
                    preset={preset}
                    active={active === preset.id}
                    onApply={() => onApply(preset)}
                />
            ))}
        </div>
    );
}
