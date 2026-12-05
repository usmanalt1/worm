import { useEffect, useRef, useState } from 'react';
import classes from './WormLogo.module.css';

// Tail under "The", arch over the W, curl round the m; drawn behind the lettering.
const WORM = 'M78 172 C150 196 230 192 262 150 C290 108 300 40 372 40 C444 40 446 150 500 172 '
    + 'C560 196 650 172 652 120 C654 74 616 58 588 76';

const BASELINE = 152;
const FONT_SIZE = 104;
// Newsreader's x-height is about 0.47em, so the ball matches the height of the other lowercase letters.
const X_HEIGHT = FONT_SIZE * 0.47;
// "The Worm": T h e ␠ W o
const O_INDEX = 5;

interface Ball { cx: number; cy: number; r: number }

function Basketball({ cx, cy, r }: Ball) {
    const side = (dir: number) =>
        `M${cx + dir * r * 0.62} ${cy - r * 0.78} Q${cx + dir * r * 0.2} ${cy} ${cx + dir * r * 0.62} ${cy + r * 0.78}`;
    return (
        <g>
            <circle cx={cx} cy={cy} r={r + 4} className={classes.halo} />
            <circle cx={cx} cy={cy} r={r} className={classes.ball} />
            <path d={`M${cx - r} ${cy} H${cx + r} M${cx} ${cy - r} V${cy + r} ${side(-1)} ${side(1)}`} className={classes.seams} />
        </g>
    );
}

export function WormLogo({ className }: { className?: string }) {
    const textRef = useRef<SVGTextElement>(null);
    const [ball, setBall] = useState<Ball | null>(null);

    // Placed from the real "o" once the font has loaded; until then the plain o shows.
    useEffect(() => {
        let cancelled = false;
        document.fonts.ready.then(() => {
            const text = textRef.current;
            if (cancelled || !text) return;
            const box = text.getExtentOfChar(O_INDEX);
            setBall({ cx: box.x + box.width / 2, cy: BASELINE - X_HEIGHT / 2, r: X_HEIGHT / 2 + 2 });
        });
        return () => { cancelled = true; };
    }, []);

    return (
        <svg viewBox="55 25 615 175" role="img" aria-label="The Worm" className={`${classes.logo} ${className ?? ''}`}>
            <path d={WORM} className={classes.body} />
            <text ref={textRef} x="360" y={BASELINE} textAnchor="middle" className={classes.word}>
                The W<tspan className={ball ? classes.hidden : undefined}>o</tspan>rm
            </text>
            {ball && <Basketball {...ball} />}
            <circle cx="588" cy="76" r="19" className={classes.head} />
            <circle cx="581" cy="70" r="4.6" className={classes.eye} />
        </svg>
    );
}
