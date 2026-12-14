"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Car,
  Users,
  Fuel,
  Settings2,
  Calendar,
  MessageCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ShieldCheck,
} from "lucide-react";

export const STORAGE_RESERVAS_PENDIENTES_KEY = "cabassa_reservas_pendientes";

// Reemplaza por el número oficial de WhatsApp de Cabassa Rent Car (código de país + número, sin + ni espacios)
const WHATSAPP_NUMBER = "18090000000";

const MESES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function sumarDiasISO(fechaISO, dias) {
  if (!fechaISO || typeof fechaISO !== "string") return "";
  const partes = fechaISO.split("-").map(Number);
  if (partes.length !== 3 || partes.some(Number.isNaN)) return "";
  const [y, m, d] = partes;
  const fecha = new Date(Date.UTC(y, m - 1, d + dias));
  return fecha.toISOString().slice(0, 10);
}

function formatoISO(year, monthIndex, day) {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

// Valida si un día YYYY-MM-DD está ocupado o dentro del día de margen posterior (1 día por el medio)
// Ejemplo: entrega el 19 -> hastaConMargen es 20 -> días 15..20 tachados, hábil el 21.
export function esDiaBloqueadoPorReserva(fechaISO, reservas = []) {
  if (!fechaISO || !Array.isArray(reservas)) return false;

  return reservas.some((r) => {
    if (!r?.desde || !r?.hasta) return false;
    const hastaConMargen = sumarDiasISO(r.hasta, 1);
    return fechaISO >= r.desde && fechaISO <= hastaConMargen;
  });
}

function rangoCruzaDiasBloqueados(desde, hasta, reservas = []) {
  if (!desde || !hasta || hasta < desde) return false;
  let cursor = desde;
  let pasos = 0;
  while (cursor <= hasta && pasos < 366) {
    if (esDiaBloqueadoPorReserva(cursor, reservas)) {
      return true;
    }
    cursor = sumarDiasISO(cursor, 1);
    pasos++;
  }
  return false;
}

function calcularDiasRenta(desde, hasta) {
  if (!desde || !hasta || hasta < desde) return 0;
  const [y1, m1, d1] = desde.split("-").map(Number);
  const [y2, m2, d2] = hasta.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / (1000 * 60 * 60 * 24)) + 1;
}

export default function CarCard({ vehiculo }) {
  const fotos = useMemo(() => {
    if (Array.isArray(vehiculo?.imagenes) && vehiculo.imagenes.length > 0) {
      return vehiculo.imagenes.filter(Boolean);
    }
    return vehiculo?.imagenUrl ? [vehiculo.imagenUrl] : [];
  }, [vehiculo]);

  const [fotoActiva, setFotoActiva] = useState(0);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [lugarEntrega, setLugarEntrega] = useState("");
  const [avisoError, setAvisoError] = useState("");
  const [enviadoPendiente, setEnviadoPendiente] = useState(false);

  const hoyISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [mesVista, setMesVista] = useState(() => {
    const ahora = new Date();
    return new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1));
  });

  useEffect(() => {
    setFotoActiva(0);
    setDesde("");
    setHasta("");
    setAvisoError("");
    setEnviadoPendiente(false);
  }, [vehiculo?.id]);

  const precioDiario = Number(vehiculo?.precioDiario) || 50;
  const reservas = Array.isArray(vehiculo?.reservas) ? vehiculo.reservas : [];
  const estado = vehiculo?.estado || "Disponible";

  const dias = useMemo(() => calcularDiasRenta(desde, hasta), [desde, hasta]);
  const montoTotal = useMemo(() => dias * precioDiario, [dias, precioDiario]);
  const diaHabilPosterior = useMemo(
    () => (hasta ? sumarDiasISO(hasta, 2) : ""),
    [hasta]
  );

  const manejarClickDia = (fechaISO) => {
    setAvisoError("");
    setEnviadoPendiente(false);

    if (esDiaBloqueadoPorReserva(fechaISO, reservas)) {
      return;
    }

    if (!desde || (desde && hasta)) {
      setDesde(fechaISO);
      setHasta("");
      return;
    }

    if (fechaISO < desde) {
      setDesde(fechaISO);
      setHasta("");
      return;
    }

    if (rangoCruzaDiasBloqueados(desde, fechaISO, reservas)) {
      setAvisoError(
        "El rango incluye días tachados (ocupados o día de margen). Selecciona un rango libre."
      );
      return;
    }

    setHasta(fechaISO);
  };

  const celdasCalendario = useMemo(() => {
    const year = mesVista.getUTCFullYear();
    const month = mesVista.getUTCMonth();
    const primerDia = new Date(Date.UTC(year, month, 1));
    const offsetLunes = (primerDia.getUTCDay() + 6) % 7;
    const diasEnMes = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

    const celdas = [];
    for (let i = 0; i < offsetLunes; i++) {
      celdas.push(null);
    }

    for (let dia = 1; dia <= diasEnMes; dia++) {
      const iso = formatoISO(year, month, dia);
      const tachado = esDiaBloqueadoPorReserva(iso, reservas);
      const pasado = iso < hoyISO;
      const esInicio = iso === desde;
      const esFin = iso === hasta;
      const dentroRango = Boolean(desde && hasta && iso >= desde && iso <= hasta);

      celdas.push({
        dia,
        iso,
        tachado,
        pasado,
        esInicio,
        esFin,
        dentroRango,
      });
    }

    return celdas;
  }, [mesVista, reservas, hoyISO, desde, hasta]);

  const cambiarMes = (delta) => {
    setMesVista(
      (prev) =>
        new Date(Date.UTC(prev.getUTCFullYear(), prev.getUTCMonth() + delta, 1))
    );
  };

  const handleReservar = (e) => {
    e.preventDefault();
    setAvisoError("");

    if (!desde || !hasta || hasta < desde) {
      setAvisoError("Selecciona fecha de inicio ('Desde') y entrega ('Hasta').");
      return;
    }

    if (rangoCruzaDiasBloqueados(desde, hasta, reservas)) {
      setAvisoError(
        "Hay días tachados dentro del rango elegido. Ajusta las fechas para continuar."
      );
      return;
    }

    const reservaPendiente = {
      id: `${vehiculo?.id || "veh"}-${Date.now()}`,
      vehiculoId: vehiculo?.id,
      marca: vehiculo?.marca || "",
      modelo: vehiculo?.modelo || "",
      desde,
      hasta,
      habilDesde: sumarDiasISO(hasta, 2),
      dias,
      monto: montoTotal,
      lugarFecha: lugarEntrega.trim() || "Por coordinar",
      creadaEn: new Date().toISOString(),
    };

    try {
      const prev = JSON.parse(
        localStorage.getItem(STORAGE_RESERVAS_PENDIENTES_KEY) || "[]"
      );
      const lista = Array.isArray(prev) ? prev : [];
      localStorage.setItem(
        STORAGE_RESERVAS_PENDIENTES_KEY,
        JSON.stringify([reservaPendiente, ...lista])
      );
      setEnviadoPendiente(true);
    } catch {
      // Ignorar errores de almacenamiento
    }

    const mensaje = [
      "Hola Cabassa Rent Car, quiero solicitar una reserva:",
      `• Vehículo: ${vehiculo?.marca || ""} ${vehiculo?.modelo || ""} (${
        vehiculo?.año || ""
      })`,
      `• Desde: ${desde}`,
      `• Hasta (entrega): ${hasta}`,
      `• Disponible nuevamente: ${sumarDiasISO(hasta, 2)} (1 día de margen por el medio)`,
      `• Total de días: ${dias}`,
      `• Monto estimado: $${montoTotal} USD`,
      lugarEntrega.trim() ? `• Lugar / Nota: ${lugarEntrega.trim()}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      mensaje
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-neutral-800 bg-[#0a0a0a] p-4 text-white shadow-xl">
      <div>
        {/* IMAGEN Y ETIQUETAS */}
        <div className="relative h-48 w-full overflow-hidden rounded-xl bg-[#111111]">
          {fotos[fotoActiva] ? (
            <img
              src={fotos[fotoActiva]}
              alt={`${vehiculo?.marca || "Vehículo"} ${vehiculo?.modelo || ""}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-neutral-600">
              <Car className="h-12 w-12" />
            </div>
          )}

          <span className="absolute top-2.5 left-2.5 rounded-lg bg-black/80 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-orange-400 uppercase">
            {vehiculo?.categoría || "Vehículo"}
          </span>

          <span
            className={`absolute top-2.5 right-2.5 rounded-lg border px-2.5 py-1 text-[10px] font-extrabold uppercase ${
              estado === "Disponible"
                ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-400"
                : "border-amber-500/40 bg-amber-500/20 text-amber-400"
            }`}
          >
            {estado}
          </span>

          {fotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setFotoActiva((prev) =>
                    prev === 0 ? fotos.length - 1 : prev - 1
                  )
                }
                aria-label="Foto anterior"
                className="absolute bottom-2.5 left-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-orange-500 hover:text-black"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setFotoActiva((prev) =>
                    prev === fotos.length - 1 ? 0 : prev + 1
                  )
                }
                aria-label="Siguiente foto"
                className="absolute bottom-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-orange-500 hover:text-black"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {/* NOMBRE, AÑO Y PRECIO */}
        <div className="mt-4 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-black tracking-wide uppercase">
              {vehiculo?.marca} {vehiculo?.modelo}
            </h3>
            <p className="text-xs text-neutral-400">{vehiculo?.año}</p>
          </div>
          <div className="text-right">
            <span className="text-xl font-black text-orange-500">
              ${precioDiario}
            </span>
            <span className="text-xs text-neutral-400">/día</span>
          </div>
        </div>

        {/* DETALLES TÉCNICOS */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-neutral-800/80 bg-[#111111] p-2.5 text-[11px] text-neutral-300">
          <div className="flex items-center gap-1.5">
            <Settings2 className="h-3.5 w-3.5 shrink-0 text-orange-400" />
            <span className="truncate">{vehiculo?.transmisión || "Automática"}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Fuel className="h-3.5 w-3.5 shrink-0 text-orange-400" />
            <span className="truncate">{vehiculo?.combustible || "Gasolina"}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0 text-orange-400" />
            <span>{vehiculo?.pasajeros || 5} pas.</span>
          </div>
        </div>

        {/* CALENDARIO DE DISPONIBILIDAD DEL VEHÍCULO */}
        <div className="mt-3.5 rounded-xl border border-neutral-800 bg-[#111111] p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-orange-400 uppercase">
              <Calendar className="h-3.5 w-3.5" />
              {MESES_ES[mesVista.getUTCMonth()]} {mesVista.getUTCFullYear()}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => cambiarMes(-1)}
                aria-label="Mes anterior"
                className="rounded-lg border border-neutral-700 bg-neutral-900 p-1 text-neutral-300 transition hover:border-orange-500 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => cambiarMes(1)}
                aria-label="Mes siguiente"
                className="rounded-lg border border-neutral-700 bg-neutral-900 p-1 text-neutral-300 transition hover:border-orange-500 hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-neutral-500">
            {DIAS_SEMANA.map((diaNombre) => (
              <span key={diaNombre}>{diaNombre}</span>
            ))}
          </div>

          <div className="mt-1.5 grid grid-cols-7 gap-1 text-center text-xs">
            {celdasCalendario.map((celda, index) => {
              if (!celda) {
                return <span key={`empty-${index}`} className="h-7" />;
              }

              const deshabilitado = celda.tachado;
              let clasesDia =
                "h-7 rounded-lg font-bold transition text-neutral-200 hover:bg-orange-500 hover:text-black";

              if (celda.tachado) {
                clasesDia =
                  "h-7 rounded-lg font-bold text-neutral-500 line-through decoration-red-500 decoration-2 bg-red-500/10 cursor-not-allowed opacity-60";
              } else if (celda.esInicio || celda.esFin) {
                clasesDia =
                  "h-7 rounded-lg font-black bg-orange-500 text-black";
              } else if (celda.dentroRango) {
                clasesDia =
                  "h-7 rounded-lg font-bold bg-orange-500/25 text-orange-300";
              }

              return (
                <button
                  key={celda.iso}
                  type="button"
                  disabled={deshabilitado}
                  onClick={() => manejarClickDia(celda.iso)}
                  title={
                    celda.tachado
                      ? `No disponible (${celda.iso}) - ocupado o día de margen`
                      : celda.iso
                  }
                  className={clasesDia}
                >
                  {celda.dia}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px] text-neutral-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-orange-400" />
              Tachado = ocupado + 1 día por el medio
            </span>
          </div>
        </div>
      </div>

      {/* FORMULARIO DE RESERVA */}
      <form onSubmit={handleReservar} className="mt-3.5 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] font-bold text-neutral-400 uppercase">
              Desde
            </label>
            <input
              type="date"
              value={desde}
              onChange={(e) => {
                setDesde(e.target.value);
                setAvisoError("");
                setEnviadoPendiente(false);
              }}
              className="w-full rounded-xl border border-neutral-800 bg-[#111111] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-bold text-neutral-400 uppercase">
              Hasta (entrega)
            </label>
            <input
              type="date"
              value={hasta}
              min={desde || undefined}
              onChange={(e) => {
                setHasta(e.target.value);
                setAvisoError("");
                setEnviadoPendiente(false);
              }}
              className="w-full rounded-xl border border-neutral-800 bg-[#111111] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-orange-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1 text-[10px] font-bold text-neutral-400 uppercase">
            <MapPin className="h-3 w-3 text-orange-400" />
            Lugar o nota de entrega
          </label>
          <input
            type="text"
            value={lugarEntrega}
            onChange={(e) => setLugarEntrega(e.target.value)}
            placeholder="Ej: Aeropuerto o sector"
            className="w-full rounded-xl border border-neutral-800 bg-[#111111] px-2.5 py-1.5 text-xs text-white outline-none focus:border-orange-500"
          />
        </div>

        {dias > 0 && (
          <div className="flex items-center justify-between rounded-xl border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs">
            <span className="text-neutral-300">
              {dias} día(s) · Hábil: {diaHabilPosterior}
            </span>
            <strong className="text-orange-400">${montoTotal} USD</strong>
          </div>
        )}

        {avisoError && (
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-300">
            {avisoError}
          </p>
        )}

        {enviadoPendiente && (
          <p className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>Reserva registrada en pendientes para /admin.</span>
          </p>
        )}

        <button
          type="submit"
          disabled={estado === "Mantenimiento"}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-2.5 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Solicitar por WhatsApp</span>
        </button>
      </form>
    </article>
  );
}