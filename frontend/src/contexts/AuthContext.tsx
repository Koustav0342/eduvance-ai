import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, clearTokens, getAccessToken, setTokens, WS_BASE } from '../lib/api';

export interface UserProfile {
  user_id: number;
  email: string;
  full_name: string;
  is_demo: boolean;
  country: string;
  education_level: string;
  institution_type: string;
  university: string;
  programme: string;
  regulation: string;
  department: string;
  term_system: string;
  academic_year: string;
  semester: number;
  marking_scheme: string;
  academic_language: string;
  attendance_threshold: number;
  daily_study_hours: number;
  sleep_target_hours: number;
  preferred_study_time: string;
  learning_speed: string;
  target_cgpa: number;
  bio: string;
  onboarding_completed: boolean;
}

export interface LiveEvent {
  type: string;
  data: Record<string, any>;
  timestamp: string;
}

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  liveEvents: LiveEvent[];
  wsConnected: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (email: string, fullName: string, password: string) => Promise<UserProfile>;
  demoLogin: () => Promise<UserProfile>;
  logout: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([]);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const token = getAccessToken();
    if (!token) {
      setProfile(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await apiFetch<UserProfile>('/api/auth/me');
      setProfile(me);
      setLoading(false);
      return me;
    } catch {
      clearTokens();
      setProfile(null);
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  // Real WebSocket subscription for live agent, PYQ, and notification events
  useEffect(() => {
    const token = getAccessToken();
    if (!profile || !token) {
      setWsConnected(false);
      return;
    }
    let ws: WebSocket | null = null;
    let pingTimer: number | undefined;
    try {
      ws = new WebSocket(`${WS_BASE}/ws/events?token=${encodeURIComponent(token)}`);
      ws.onopen = () => {
        setWsConnected(true);
        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) ws.send('ping');
        }, 25000);
      };
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data);
          if (parsed?.type && parsed.type !== 'pong') {
            setLiveEvents((prev) => [parsed, ...prev].slice(0, 30));
          }
        } catch {
          // ignore non-json frames
        }
      };
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
    } catch {
      setWsConnected(false);
    }
    return () => {
      if (pingTimer) window.clearInterval(pingTimer);
      ws?.close();
    };
  }, [profile]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setTokens(res.access_token, res.refresh_token);
    const me = await refreshProfile();
    if (!me) throw new Error('Unable to load user profile');
    return me;
  };

  const register = async (email: string, fullName: string, password: string) => {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, full_name: fullName, password }),
    });
    setTokens(res.access_token, res.refresh_token);
    const me = await refreshProfile();
    if (!me) throw new Error('Unable to load user profile');
    return me;
  };

  const demoLogin = async () => {
    const res = await apiFetch('/api/auth/demo-login', { method: 'POST' });
    setTokens(res.access_token, res.refresh_token);
    const me = await refreshProfile();
    if (!me) throw new Error('Unable to load demo profile');
    return me;
  };

  const logout = () => {
    clearTokens();
    setProfile(null);
    setLiveEvents([]);
  };

  return (
    <AuthContext.Provider value={{ profile, loading, liveEvents, wsConnected, login, register, demoLogin, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
