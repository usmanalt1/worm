import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, PasswordInput, Stack, TextInput } from '@mantine/core';
import { loginUser, registerUser } from '../../lib/api';
import classes from './AuthPage.module.css';
import { AuthBackdrop } from './AuthBackdrop';
import { WormLogo } from '../ui/WormLogo';

type AuthMode = 'login' | 'register';

export function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (mode === 'register') {
        await registerUser(username, email, password);
        setMode('login');
        setPassword('');
        setMessage('Account created. Sign in to continue.');
      } else {
        const tokens = await loginUser(username, password);
        sessionStorage.setItem('access_token', tokens.access);
        navigate('/');
      }
    } catch {
      setError(
        mode === 'register'
          ? 'We could not create that account. Check the details and try again.'
          : 'The username or password is incorrect.',
      );
    } finally {
      setLoading(false);
    }
  }

  const isRegistering = mode === 'register';

  function switchMode(next: AuthMode) {
    setMode(next);
    setError('');
    setMessage('');
  }

  return (
    <div className={classes.page}>
      <AuthBackdrop />
      <header className={classes.mastheadBar}>
        <div className={classes.masthead}>
          <span className={classes.wordmark}><WormLogo /></span>
          <span className={classes.tagline}>NBA predictions and analytics</span>
        </div>
      </header>

      <main className={classes.body}>
        <section className={classes.intro}>
          <h1>A win probability for every game, and a record of every call</h1>
          <p className={classes.standfirst}>
            The model publishes its picks before tip-off and grades itself afterwards,
            misses included.
          </p>
          <ul className={classes.features}>
            <li><strong>Tonight's games</strong> with each side's chance of winning.</li>
            <li><strong>Every past call</strong>, right or wrong, and how confident it was.</li>
            <li><strong>Analytics</strong> you can build, tweak and share as a link.</li>
          </ul>
        </section>

        <section className={classes.panel} aria-label={isRegistering ? 'Create account' : 'Sign in'}>
          <div className={classes.tabs}>
            <button type="button" aria-pressed={!isRegistering} className={!isRegistering ? classes.tabActive : classes.tab} onClick={() => switchMode('login')}>
              Sign in
            </button>
            <button type="button" aria-pressed={isRegistering} className={isRegistering ? classes.tabActive : classes.tab} onClick={() => switchMode('register')}>
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <Stack gap="md">
              <TextInput
                label="Username"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.currentTarget.value)}
                required
              />

              {isRegistering && (
                <TextInput
                  label="Email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                  required
                />
              )}

              <PasswordInput
                label="Password"
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.currentTarget.value)}
                required
              />

              {error && <p role="alert" className={classes.error}>{error}</p>}
              {message && <p role="status" className={classes.message}>{message}</p>}

              <Button type="submit" loading={loading} size="md" mt={4}>
                {isRegistering ? 'Create account' : 'Sign in'}
              </Button>
            </Stack>
          </form>
        </section>
      </main>
    </div>
  );
}
