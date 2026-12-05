import type { ReactNode } from 'react';
import type { ModelStats } from '../../utils/modelStats';
import { CalibrationChart } from '../ui/CalibrationChart';
import { FormStrip } from '../ui/FormStrip';
import { SectionHeader } from '../ui/SectionHeader';

function Finding({ title, note, children }: { title: string; note: string; children: ReactNode }) {
    return (
        <article style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: 21, margin: '0 0 4px' }}>{title}</h3>
            <p style={{ fontSize: 14, color: 'var(--text-2)', marginBottom: 14 }}>{note}</p>
            {children}
        </article>
    );
}

function Readout({ label, value, note }: { label: string; value: string; note?: string }) {
    return (
        <div>
            <div className="label">{label}</div>
            <div className="num" style={{ fontFamily: 'var(--serif)', fontSize: 28, fontWeight: 600, lineHeight: 1.1 }}>{value}</div>
            {note && <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{note}</div>}
        </div>
    );
}

const pct = (rate: number | null) => (rate === null ? '—' : `${Math.round(rate * 100)}%`);

export function HomeFindings({ stats }: { stats: ModelStats }) {
    const homeBias = (stats.homePickRate - stats.homeWinRate) * 100;

    return (
        <section style={{ marginBottom: 'var(--section-gap)' }}>
            <SectionHeader title="Under the hood" subtitle="Recent form, whether the probabilities can be trusted, and home-court lean." />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 36 }}>
                <Finding title="Form guide" note={`The last ${stats.form.length} calls, oldest to newest. Tall bars are correct, short ones missed.`}>
                    <FormStrip form={stats.form} />
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginTop: 18 }}>
                        {[10, 20, 40].map((window) => (
                            <Readout key={window} label={`Last ${window}`} value={pct(stats.rollingAccuracy(window))} />
                        ))}
                    </div>
                </Finding>

                <Finding title="Calibration" note="Bars near their tick mean a stated probability can be taken at face value.">
                    <CalibrationChart buckets={stats.buckets} />
                </Finding>

                <Finding title="Home court" note="How often the model backs the home side, against how often the home side wins.">
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
                        <Readout label="Picked home" value={pct(stats.homePickRate)} />
                        <Readout label="Home won" value={pct(stats.homeWinRate)} />
                    </div>
                    <p style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 16 }}>
                        {Math.abs(homeBias) < 2
                            ? 'Roughly in line with how often hosts actually win.'
                            : homeBias > 0
                                ? `Backs the host ${Math.round(homeBias)} points more often than hosts win.`
                                : `Backs the host ${Math.round(-homeBias)} points less often than hosts win.`}
                    </p>
                </Finding>
            </div>
        </section>
    );
}
