import { useState, type FormEvent } from 'react';
import { Button, Textarea } from '@mantine/core';
import { Markdown } from '../ui/Markdown';
import { SectionHeader } from '../ui/SectionHeader';
import { apiFetch } from '../../lib/api';
import { useConversation } from '../../hooks/useConversation';
import type { ConversationExchange } from '../../types/conversation';

// Older entries stored a monotonic clock, which would render as 1970; those get no time.
const EPOCH_FLOOR_SECONDS = 1e9;

const SUGGESTIONS = [
    'Who leads the league in scoring this season?',
    'Which teams have the best defence this season?',
    "How has Houston's offence changed since last season?",
];

function askedAt(raw: string): string | null {
    const seconds = Number(raw);
    if (!Number.isFinite(seconds) || seconds < EPOCH_FLOOR_SECONDS) return null;

    const at = new Date(seconds * 1000);
    return `${at.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${
        at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

const anchorFor = (index: number) => `answer-${index}`;
const muted = { fontSize: 14, color: 'var(--text-3)' } as const;

function Earlier({ exchange, index }: { exchange: ConversationExchange; index: number }) {
    const time = askedAt(exchange.time_requested);
    return (
        <article id={anchorFor(index)} style={{ borderTop: '1px solid var(--rule)', padding: '18px 0', scrollMarginTop: 16 }}>
            {/* pre-wrap, not markdown: this is whatever the user typed. */}
            <h3 style={{ fontSize: 21, margin: 0, whiteSpace: 'pre-wrap' }}>{exchange.question}</h3>
            {time && <p className="num" style={{ fontSize: 12, color: 'var(--text-3)', margin: '4px 0 10px' }}>{time}</p>}
            <Markdown source={exchange.answer} />
        </article>
    );
}

export function NbaAi() {
    const [question, setQuestion] = useState('');
    const [asking, setAsking] = useState(false);
    const [askError, setAskError] = useState<string | null>(null);
    const { exchanges, loading, error, reload } = useConversation();

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setAsking(true);
        setAskError(null);
        try {
            const response = await apiFetch('/api/nba/llm/ask', {
                method: 'POST',
                body: JSON.stringify({ question }),
            });
            const data = await response.json();
            if (!data.success) throw new Error(data.error ?? 'Worm could not answer that.');
            setQuestion('');
            reload();
        } catch (err) {
            setAskError(err instanceof Error ? err.message : 'Worm could not answer that.');
        } finally {
            setAsking(false);
        }
    };

    const [latest, ...earlier] = exchanges;
    const latestTime = latest ? askedAt(latest.time_requested) : null;

    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 48 }}>
            <aside style={{ flex: '1 1 260px', minWidth: 0 }}>
                <h2 className="label" style={{ fontFamily: 'var(--sans)', marginBottom: 8 }}>Asked so far</h2>
                {exchanges.length === 0 ? (
                    <p style={muted}>{loading ? 'Reading the transcript…' : 'Nothing asked yet.'}</p>
                ) : (
                    <ol style={{ listStyle: 'none', margin: 0, padding: 0, fontSize: 14 }}>
                        {exchanges.map((exchange, index) => (
                            <li key={`${exchange.time_requested}-${exchange.question}`} style={{ borderTop: '1px solid var(--rule)', padding: '9px 0' }}>
                                <a
                                    href={`#${anchorFor(index)}`}
                                    style={{ color: index === 0 ? 'var(--text)' : 'var(--text-2)', fontWeight: index === 0 ? 600 : 400 }}
                                >
                                    {exchange.question}
                                </a>
                            </li>
                        ))}
                    </ol>
                )}

                <h2 className="label" style={{ fontFamily: 'var(--sans)', margin: '28px 0 8px' }}>Try asking</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {SUGGESTIONS.map((suggestion) => (
                        <button
                            key={suggestion}
                            type="button"
                            onClick={() => setQuestion(suggestion)}
                            style={{
                                font: 'inherit', fontSize: 14, textAlign: 'left', color: 'var(--text)',
                                background: 'var(--surface)', border: 'none', borderRadius: 4,
                                padding: '10px 12px', minHeight: 44, cursor: 'pointer',
                            }}
                        >
                            {suggestion}
                        </button>
                    ))}
                </div>
            </aside>

            <div style={{ flex: '999 1 600px', minWidth: 0, maxWidth: 820 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', marginBottom: 8 }}>Ask Worm</p>

                {latest ? (
                    <article id={anchorFor(0)} style={{ scrollMarginTop: 16 }}>
                        <h1 style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 40px)', whiteSpace: 'pre-wrap' }}>{latest.question}</h1>
                        {latestTime && <p className="num" style={{ fontSize: 13, color: 'var(--text-3)', margin: '6px 0 0' }}>Answered {latestTime}</p>}
                        <div style={{ marginTop: 20 }}>
                            <Markdown source={latest.answer} fontSize={16} />
                        </div>
                    </article>
                ) : (
                    <>
                        <h1 style={{ margin: 0 }}>Ask about any player, team or season</h1>
                        <p style={{ fontFamily: 'var(--serif)', fontSize: 19, color: 'var(--text-2)', marginTop: 12 }}>
                            Worm answers from the same box scores the rest of the site uses, not from memory, and shows the numbers it used.
                        </p>
                    </>
                )}
                {!loading && error && <p role="alert" style={{ fontSize: 14, color: 'var(--bad)', marginTop: 12 }}>{error}</p>}

                <form
                    onSubmit={handleSubmit}
                    style={{ marginTop: 32, border: '1px solid var(--rule-strong)', borderRadius: 6, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
                >
                    <Textarea
                        aria-label="Your question"
                        placeholder={latest ? 'Ask a follow-up or something new…' : 'Who had the best season of LeBron’s career?'}
                        value={question}
                        onChange={(event) => setQuestion(event.currentTarget.value)}
                        minRows={2}
                        autosize
                        variant="unstyled"
                        styles={{ input: { fontSize: 16 } }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <span style={{ fontSize: 13, color: 'var(--text-3)' }}>Answers can take a few seconds.</span>
                        <Button type="submit" loading={asking} disabled={!question.trim()}>Ask</Button>
                    </div>
                </form>
                {askError && <p role="alert" style={{ fontSize: 14, color: 'var(--bad)', marginTop: 10 }}>{askError}</p>}

                {earlier.length > 0 && (
                    <section style={{ marginTop: 'var(--section-gap)' }}>
                        <SectionHeader title="Earlier questions" subtitle="Newest first." />
                        {earlier.map((exchange, index) => (
                            <Earlier key={`${exchange.time_requested}-${exchange.question}`} exchange={exchange} index={index + 1} />
                        ))}
                    </section>
                )}
            </div>
        </div>
    );
}
