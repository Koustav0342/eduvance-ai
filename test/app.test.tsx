import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from '../pages/LandingPage';
import { AuthPage } from '../pages/AuthPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { AuthProvider } from '../contexts/AuthContext';
import { SoundProvider, useSound } from '../contexts/SoundContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ToastProvider } from '../contexts/ToastContext';
import { AMBIENT_TRACKS } from '../lib/relaxingAudio';

const Providers: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider>
    <SoundProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{children}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </SoundProvider>
  </ThemeProvider>
);

describe('EDUVANCE AI Frontend', () => {
  it('renders the global SaaS hero headline, product preview, and theme toggle on LandingPage', () => {
    render(
      <Providers>
        <LandingPage />
      </Providers>,
    );
    expect(screen.getAllByText(/Your Entire Academic World\./i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/One Intelligent System\./i)).toBeInTheDocument();
    expect(screen.getAllByText(/Explore EDUVANCE/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Discover the Platform/i)).toBeInTheDocument();
    expect(screen.getAllByText(/PYQ Intelligence/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Switch to light theme/i })).toBeInTheDocument();
  });

  it('renders Sign In, Create Account, and Sample Workspace controls on AuthPage', () => {
    render(
      <Providers>
        <AuthPage />
      </Providers>,
    );
    expect(screen.getAllByRole('button', { name: /Sign In/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Create Account/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Sample Engineering Workspace/i })).toBeInTheDocument();
  });

  it('renders universal academic onboarding without hardcoded institution values', () => {
    render(
      <Providers>
        <OnboardingPage />
      </Providers>,
    );
    expect(screen.getByText(/Configure Your Learning Environment/i)).toBeInTheDocument();
    const institutionInput = screen.getByPlaceholderText(/Any university, school, exam board, or Independent/i) as HTMLInputElement;
    expect(institutionInput.value).toBe('');
  });

  it('provides dark 3D Core toggle and relaxing music tracks disabled by default without autoplay', () => {
    render(
      <Providers>
        <LandingPage />
      </Providers>,
    );
    const coreBtn = screen.getByRole('button', { name: /3D Core/i });
    fireEvent.click(coreBtn);
    expect(screen.getByText(/Interactive 3D Intelligence Core/i)).toBeInTheDocument();

    const Probe: React.FC = () => {
      const { ambientPlaying, ambientTrack } = useSound();
      return <span data-testid="audio-state">{ambientPlaying ? 'playing' : 'paused'}:{ambientTrack}</span>;
    };
    render(
      <Providers>
        <Probe />
      </Providers>,
    );
    expect(screen.getByTestId('audio-state').textContent).toBe('paused:lofi_pads');
    expect(AMBIENT_TRACKS.some((t) => t.id === 'lofi_pads')).toBe(true);
    expect(AMBIENT_TRACKS.some((t) => t.id === 'ocean_swell')).toBe(true);
  });
});
