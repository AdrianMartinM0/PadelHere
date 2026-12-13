import { render } from '@testing-library/react';
import { describe, it, vi } from 'vitest';
import App from '../App';
import { AuthContext, type AuthContextType } from '../context/AuthContext';
import { BrowserRouter } from 'react-router-dom';

vi.mock('../supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  },
}));

describe('App', () => {
  it('renders without crashing', () => {
    const mockAuth: AuthContextType = {
      isLoggedIn: false,
      token: null,
      email: null,
      userType: null,
      userData: null,
      clubData: null,
      reservaIds: [],
      setReservaIds: vi.fn(),
      setUserData: vi.fn(),
      setClubData: vi.fn(),
      setIsLoggedIn: vi.fn(),
      login: vi.fn(),
      logout: vi.fn().mockResolvedValue(undefined),
      refreshUserData: async () => {},
      updateUserLevel: async () => {},
      loading: false,
    };

    render(
      <BrowserRouter>
        <AuthContext.Provider value={mockAuth}>
          <App />
        </AuthContext.Provider>
      </BrowserRouter>
    );
  });
});
