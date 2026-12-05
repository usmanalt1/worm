import { useRef, useState } from 'react';
import { useReducedMotion } from '@mantine/hooks';
import classes from './AuthBackdrop.module.css';
import videoSrc from './trimmed_stock.mp4';

export function AuthBackdrop() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [paused, setPaused] = useState(false);
    const [failed, setFailed] = useState(false);
    const reduceMotion = useReducedMotion();

    if (reduceMotion || failed) return null;

    function toggle() {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) void video.play();
        else video.pause();
    }

    return (
        <>
            <video
                ref={videoRef}
                className={classes.video}
                src={videoSrc}
                autoPlay
                muted
                loop
                playsInline
                aria-hidden
                onError={() => setFailed(true)}
                onPlay={() => setPaused(false)}
                onPause={() => setPaused(true)}
            />
            <div aria-hidden className={classes.tint} />
            <button
                type="button"
                className={classes.toggle}
                onClick={toggle}
                aria-label={paused ? 'Play background video' : 'Pause background video'}
            >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    {paused ? <path d="M7 4l13 8-13 8z" /> : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}
                </svg>
            </button>
        </>
    );
}
