import { useState } from 'react';
import { Burger, Drawer, UnstyledButton } from '@mantine/core';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { clearSession } from '../../lib/api';
import { ColorSchemeToggle } from '../ui/ColorSchemeToggle';
import { WormLogo } from '../ui/WormLogo';
import classes from './Masthead.module.css';

const PAGES = [
    { label: 'Home', link: '/' },
    { label: 'Predictions', link: '/predictions' },
    { label: 'Teams', link: '/teams' },
    { label: 'Players', link: '/players' },
    { label: 'Analytics', link: '/analytics' },
    { label: 'Ask Worm', link: '/nbai' },
    { label: 'Data', link: '/view' },
];

function todayLine(): string {
    return new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function Masthead() {
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);

    function handleLogout() {
        clearSession();
        setMenuOpen(false);
        navigate('/auth', { replace: true });
    }

    // Re-clicking the page you're on keeps its filters in the URL instead of resetting them.
    const linkTarget = (link: string) =>
        link === location.pathname ? { pathname: link, search: location.search } : link;

    const links = PAGES.map((page) => (
        <NavLink
            key={page.link}
            to={linkTarget(page.link)}
            end={page.link === '/'}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) => (isActive ? `${classes.link} ${classes.active}` : classes.link)}
        >
            {page.label}
        </NavLink>
    ));

    return (
        <header className={classes.masthead}>
            <div className={classes.inner}>
                <Link to="/" className={classes.wordmark}><WormLogo /></Link>
                <span className={classes.date}>{todayLine()}</span>
                <span className={classes.spacer} />

                <nav aria-label="Main" className={classes.nav}>{links}</nav>
                <div className={classes.actions}>
                    <ColorSchemeToggle />
                    <UnstyledButton className={classes.logout} onClick={handleLogout}>Log out</UnstyledButton>
                </div>

                <Burger
                    className={classes.burger}
                    opened={menuOpen}
                    onClick={() => setMenuOpen((open) => !open)}
                    size="sm"
                    aria-label="Open navigation"
                />
            </div>

            <Drawer
                opened={menuOpen}
                onClose={() => setMenuOpen(false)}
                position="top"
                size="auto"
                title="The Worm"
                classNames={{ title: classes.drawerTitle }}
            >
                <nav aria-label="Main" className={classes.drawerNav}>{links}</nav>
                <div className={classes.drawerActions}>
                    <ColorSchemeToggle />
                    <UnstyledButton className={classes.logout} onClick={handleLogout}>Log out</UnstyledButton>
                </div>
            </Drawer>
        </header>
    );
}
