import InicioJugador from "./InicioJugador";
import InicioClub from "./InicioClub";

export default function Inicio() {
  return (
    <div className="space-y-4">
      <InicioJugador />
      <InicioClub />
    </div>
  );
}
