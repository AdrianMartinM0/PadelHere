import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthContext } from '../context/AuthContext';
import { Torneos } from '../components/principales/Torneos';
import * as torneosService from '../supabase/torneos.service';
import type { TorneoDetalle, TorneoRecord } from '../supabase/torneos.service';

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

vi.mock('../supabase/torneos.service', () => ({
  listarTorneos: vi.fn(),
  obtenerTorneoPorId: vi.fn(),
  crearTorneo: vi.fn(),
  inscribirPareja: vi.fn(),
  generarCuadro: vi.fn(),
  registrarResultado: vi.fn(),
}));

const mockTorneos: TorneoRecord[] = [
  {
    id: 't-1',
    club_id: 'club-1',
    nombre: 'Open de Primavera',
    categoria: '2ª',
    formato: 'eliminacion_directa',
    fecha_inicio: '2026-05-01',
    fecha_fin: null,
    max_parejas: 8,
    estado: 'abierto',
    created_at: '2026-04-01T10:00:00Z',
  },
];

const mockDetalle: TorneoDetalle = {
  ...mockTorneos[0],
  parejas: [
    {
      id: 'p-1',
      torneo_id: 't-1',
      jugador1_id: 'u-1',
      jugador2_id: 'u-2',
      nombre_pareja: 'Los Invencibles',
      created_at: '2026-04-02T10:00:00Z',
    },
  ],
  partidos: [
    {
      id: 'm-1',
      torneo_id: 't-1',
      ronda: 1,
      orden: 1,
      pareja1_id: 'p-1',
      pareja2_id: null,
      ganador_id: 'p-1',
      marcador: 'BYE',
      estado: 'finalizado',
      created_at: '2026-04-03T10:00:00Z',
    },
  ],
};

function renderWithAuth(ui: React.ReactElement) {
  return render(
    <AuthContext.Provider
      value={{
        isLoggedIn: true,
        token: 'tok',
        email: 'player@test.com',
        userType: 'user',
        userData: { id: 'u-1', role: 'user' },
        clubData: null,
        reservaIds: [],
        loading: false,
        login: vi.fn(),
        logout: vi.fn(),
        setReservaIds: vi.fn(),
        setUserData: vi.fn(),
        setClubData: vi.fn(),
        setIsLoggedIn: vi.fn(),
        refreshUserData: vi.fn(),
        updateUserLevel: vi.fn(),
      }}
    >
      {ui}
    </AuthContext.Provider>
  );
}

describe('Torneos UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(torneosService.listarTorneos).mockResolvedValue(mockTorneos);
    vi.mocked(torneosService.obtenerTorneoPorId).mockResolvedValue(mockDetalle);
  });

  it('renderiza el listado de torneos y muestra el detalle al seleccionar uno', async () => {
    renderWithAuth(<Torneos />);

    expect(await screen.findByText('Open de Primavera')).toBeTruthy();

    fireEvent.click(screen.getByText('Open de Primavera'));

    await waitFor(() => {
      expect(torneosService.obtenerTorneoPorId).toHaveBeenCalledWith('t-1');
    });

    expect(await screen.findByText('Los Invencibles')).toBeTruthy();
    expect(screen.getByText('Ronda 1')).toBeTruthy();
  });
});
