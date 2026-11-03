export const useReservasSocket = (_onMessage?: (data: any) => void) => {
  return {
    socket: null,
    connected: false,
    sendMessage: (_msg?: any) => {}
  };
};
