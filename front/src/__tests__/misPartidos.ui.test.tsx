import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import MisPartidos from '../components/principales/MisPartidos';
import { AuthContext } from '../context/AuthContext';
import { partidosService, PartidoRecord } from '../supabase/partidos.service';

vi.mock('../supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
  },
}));

vi.mock('../supabase/partidos.service', () => ({
  partidosService: {
    getMisPartidos: vi.fn(),
    joinSlot: vi.fn(),
    leaveSlot: vi.fn(),
    proponerResultado: vi.fn(),
    confirmarResultado: vi.fn(),
    rechazarResultado: vi.fn(),
  },
}));

const mockUser = {
  id: 'user-1',
  name: 'Jugador Uno',
  email: 'uno@test.com',
  role: 'user' as const,
};

const renderWithAuth = () =>
  render(
    <MemoryRouter>
      <AuthContext.Provider
        value={{
          userData: mockUser,
          loading: false,
          isAuthenticated: true,
          login: vi.fn(),
          logout: vi.fn(),
          refreshUser: vi.fn(),
        } as unknown as React.ContextType<typeof AuthContext>}
      >
        <MisPartidos />
      </AuthContext.Provider>
    </MemoryRouter>
  );

describe('MisPartidos UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza partidos pendientes y permite cambiar a pestaña de partidos pasados', async () => {
    const mockPartidos: PartidoRecord[] = [
      {
        id: 'p-futuro',
        localizacion: 'Club Futuro',
        fecha: '2099-12-31',
        hora: '18:00',
        created_by: 'user-1',
        pareja1_jugador1: 'user-1',
        p1_j1: { id: 'user-1', name: 'Jugador Uno', level: 3.5 },
      },
      {
        id: 'p-pasado',
        localizacion: 'Club Pasado',
        fecha: '2020-01-10',
        hora: '10:00',
        created_by: 'user-1',
        pareja1_jugador1: 'user-1',
        pareja1_jugador2: 'user-2',
        pareja2_jugador1: 'user-3',
        pareja2_jugador2: 'user-4',
        p1_j1: { id: 'user-1', name: 'Jugador Uno', level: 3.5 },
        p1_j2: { id: 'user-2', name: 'Jugador Dos', level: 3.5 },
        p2_j1: { id: 'user-3', name: 'Jugador Tres', level: 3.5 },
        p2_j2: { id: 'user-4', name: 'Jugador Cuatro', level: 3.5 },
      },
    ];

    vi.mocked(partidosService.getMisPartidos).mockResolvedValue(mockPartidos);

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByText('Club Futuro')).toBeTruthy();
    });
    expect(screen.queryByText('Club Pasado')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Partidos Pasados/i }));

    await waitFor(() => {
      expect(screen.getByText('Club Pasado')).toBeTruthy();
    });
  });

  it('llama a partidosService.leaveSlot al pulsar salir de un hueco en un partido pendiente', async () => {
    const mockPartidos: PartidoRecord[] = [
      {
        id: 'p-futuro',
        localizacion: 'Club Futuro',
        fecha: '2099-12-31',
        hora: '18:00',
        created_by: 'user-2',
        pareja1_jugador1: 'user-1',
        p1_j1: { id: 'user-1', name: 'Jugador Uno', level: 3.5 },
      },
    ];

    vi.mocked(partidosService.getMisPartidos).mockResolvedValue(mockPartidos);
    vi.mocked(partidosService.leaveSlot).mockResolvedValue({} as PartidoRecord);

    renderWithAuth();

    const leaveBtn = await screen.findByTitle('Salir del partido');
    fireEvent.click(leaveBtn);

    await waitFor(() => {
      expect(partidosService.leaveSlot).toHaveBeenCalledWith('p-futuro', 'pareja1_jugador1');
    });
  });

  it('invoca partidosService.proponerResultado y partidosService.confirmarResultado en partidos pasados', async () => {
    const partidoSinResultado: PartidoRecord = {
      id: 'p-pasado-1',
      localizacion: 'Club Proponer',
      fecha: '2020-01-10',
      hora: '10:00',
      created_by: 'user-1',
      pareja1_jugador1: 'user-1',
      pareja1_jugador2: 'user-2',
      pareja2_jugador1: 'user-3',
      pareja2_jugador2: 'user-4',
      p1_j1: { id: 'user-1', name: 'Jugador Uno' },
      p1_j2: { id: 'user-2', name: 'Jugador Dos' },
      p2_j1: { id: 'user-3', name: 'Jugador Tres' },
      p2_j2: { id: 'user-4', name: 'Jugador Cuatro' },
    };

    const partidoPendienteConfirmar: PartidoRecord = {
      id: 'p-pasado-2',
      localizacion: 'Club Confirmar',
      fecha: '2020-01-11',
      hora: '11:00',
      created_by: 'user-3',
      pareja1_jugador1: 'user-1',
      pareja1_jugador2: 'user-2',
      pareja2_jugador1: 'user-3',
      pareja2_jugador2: 'user-4',
      resultado_texto: '6-4 6-3',
      resultado_estado: 'pendiente_confirmacion',
      resultado_propuesto_por: 'user-3',
      p1_j1: { id: 'user-1', name: 'Jugador Uno' },
      p1_j2: { id: 'user-2', name: 'Jugador Dos' },
      p2_j1: { id: 'user-3', name: 'Jugador Tres' },
      p2_j2: { id: 'user-4', name: 'Jugador Cuatro' },
    };

    vi.mocked(partidosService.getMisPartidos).mockResolvedValue([
      partidoSinResultado,
      partidoPendienteConfirmar,
    ]);
    vi.mocked(partidosService.proponerResultado).mockResolvedValue(partidoSinResultado);
    vi.mocked(partidosService.confirmarResultado).mockResolvedValue(partidoPendienteConfirmar);

    renderWithAuth();

    fireEvent.click(await screen.findByRole('button', { name: /Partidos Pasados/i }));

    // Proponer resultado
    const proponerBtn = await screen.findByRole('button', { name: /Proponer resultado/i });
    fireEvent.click(proponerBtn);

    const inputs = screen.getAllByRole('spinbutton');
    fireEvent.change(inputs[0], { target: { value: '6' } });
    fireEvent.change(inputs[1], { target: { value: '4' } });
    fireEvent.change(inputs[2], { target: { value: '6' } });
    fireEvent.change(inputs[3], { target: { value: '3' } });

    fireEvent.click(screen.getByRole('button', { name: /^Proponer$/i }));

    await waitFor(() => {
      expect(partidosService.proponerResultado).toHaveBeenCalledWith('p-pasado-1', '6-4 6-3');
    });

    // Confirmar resultado
    const confirmarBtn = await screen.findByRole('button', { name: /^Confirmar$/i });
    fireEvent.click(confirmarBtn);

    const confirmarButtons = await screen.findAllByRole('button', { name: /^Confirmar$/i });
    fireEvent.click(confirmarButtons[confirmarButtons.length - 1]);

    await waitFor(() => {
      expect(partidosService.confirmarResultado).toHaveBeenCalledWith('p-pasado-2');
    });
  });

  it('soporta formato TIME de Postgres (HH:MM:SS) en partidos futuros y pasados', async () => {
    const mockPartidos: PartidoRecord[] = [
      {
        id: 'p-futuro-hms',
        localizacion: 'Club Futuro HMS',
        fecha: '2099-12-31',
        hora: '18:00:00',
        created_by: 'user-1',
        pareja1_jugador1: 'user-1',
        p1_j1: { id: 'user-1', name: 'Jugador Uno', level: 3.5 },
      },
      {
        id: 'p-pasado-hms',
        localizacion: 'Club Pasado HMS',
        fecha: '2020-01-10',
        hora: '18:00:00',
        created_by: 'user-1',
        pareja1_jugador1: 'user-1',
        p1_j1: { id: 'user-1', name: 'Jugador Uno', level: 3.5 },
      },
    ];

    vi.mocked(partidosService.getMisPartidos).mockResolvedValue(mockPartidos);

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByText('Club Futuro HMS')).toBeTruthy();
    });
    expect(screen.queryByText('Club Pasado HMS')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Partidos Pasados/i }));

    await waitFor(() => {
      expect(screen.getByText('Club Pasado HMS')).toBeTruthy();
    });
  });

  it('muestra partidos pasados incompletos con badge Incompleto y sin botón Proponer resultado', async () => {
    const partidoPasadoIncompleto: PartidoRecord = {
      id: 'p-pasado-incompleto',
      localizacion: 'Club Incompleto',
      fecha: '2020-01-10',
      hora: '18:00:00',
      created_by: 'user-1',
      pareja1_jugador1: 'user-1',
      p1_j1: { id: 'user-1', name: 'Jugador Uno', level: 3.5 },
    };

    vi.mocked(partidosService.getMisPartidos).mockResolvedValue([partidoPasadoIncompleto]);

    renderWithAuth();

    fireEvent.click(await screen.findByRole('button', { name: /Partidos Pasados/i }));

    await waitFor(() => {
      expect(screen.getByText('Club Incompleto')).toBeTruthy();
    });
    expect(screen.getByText('Incompleto')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Proponer resultado/i })).toBeNull();
  });

  it('muestra un mensaje de error visible si falla getMisPartidos', async () => {
    vi.mocked(partidosService.getMisPartidos).mockRejectedValue(new Error('Error de conexión con Supabase'));

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Error de conexión con Supabase');
    });
  });
});
