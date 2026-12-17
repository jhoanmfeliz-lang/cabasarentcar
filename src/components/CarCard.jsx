"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  MapPin,
  MessageCircle,
  Users,
  Fuel,
  Settings,
  CheckCircle2,
  Maximize2,
  X,
} from "lucide-react";
import { crearSolicitudAlquiler } from "../services/vehiculos";

export const STORAGE_RESERVAS_PENDIENTES_KEY =
  "cabassa_reservas_pendientes_confirmacion";

const WHATSAPP_NUMERO =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "18092533210";

const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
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

function sumarDiasISO(fechaISO, dias) {
  if (!fechaISO) return "";
  const [y, m, d] = fechaISO.split("-").map(Number);
  const fecha = new Date(Date.UTC(y, m - 1, d + dias));
  return fecha.toISOString().slice(0, 10);
}

function obtenerDiasOcupadosSet(reservas = []) {
  const ocupados = new Set();
  if (!Array.isArray(reservas)) return ocupados;

  reservas.forEach((r) => {
    if (!r?.desde || !r?.hasta) return;
    const finConBuffer = r.habilDesde
      ? sumarDiasISO(r.habilDesde, -1)
      : sumarDiasISO(r.hasta, 2);

    let actual = r.desde;
    let guard = 0;
    while (actual && actual <= finConBuffer && guard < 366) {
      ocupados.add(actual);
      actual = sumarDiasISO(actual, 1);
      guard += 1;
    }
  });

  return ocupados;
}

function construirCeldasMes(year, monthIndex) {
  const primerDia = new Date(Date.UTC(year, monthIndex, 1));
  const totalDias = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const offsetLunes = (primerDia.getUTCDay() + 6) % 7;
  const celdas = [];

  for (let i = 0; i < offsetLunes; i += 1) {
    celdas.push(null);
  }

  const mm = String(monthIndex + 1).padStart(2, "0");
  for (let d = 1; d <= totalDias; d += 1) {
    const dd = String(d).padStart(2, "0");
    celdas.push({
      iso: `${year}-${mm}-${dd}`,
      numero: d,
    });
  }

  return celdas;
}

export default function CarCard({
  vehiculo,
  lugarEntregaInicial = "",
  fechaDesdeInicial = "",
  fechaHastaInicial = "",
  abrirAgendaPorDefecto = false,
}) {
  const fotos = useMemo(() => {
    if (Array.isArray(vehiculo?.imagenes) && vehiculo.imagenes.length > 0) {
      return vehiculo.imagenes.filter(Boolean);
    }
    return vehiculo?.imagenUrl ? [vehiculo.imagenUrl] : [];
  }, [vehiculo]);

  const [fotoIndex, setFotoIndex] = useState(0);
  const [visorAbierto, setVisorAbierto] = useState(false);
  const [agendaAbierta, setAgendaAbierta] = useState(abrirAgendaPorDefecto);
  const [enviandoSolicitud, setEnviandoSolicitud] = useState(false);
  const [solicitudEnviada, setSolicitudEnviada] = useState(false);

  const hoy = useMemo(() => new Date(), []);
  const [mesVista, setMesVista] = useState({
    year: hoy.getFullYear(),
    monthIndex: hoy.getMonth(),
  });

  const [desde, setDesde] = useState(fechaDesdeInicial);
  const [hasta, setHasta] = useState(fechaHastaInicial);
  const [notaEntrega, setNotaEntrega] = useState(lugarEntregaInicial);

  useEffect(() => {
    if (fechaDesdeInicial) setDesde(fechaDesdeInicial);
  }, [fechaDesdeInicial]);

  useEffect(() => {
    if (fechaHastaInicial) setHasta(fechaHastaInicial);
  }, [fechaHastaInicial]);

  useEffect(() => {
    if (lugarEntregaInicial) setNotaEntrega(lugarEntregaInicial);
  }, [lugarEntregaInicial]);

  useEffect(() => {
    if (abrirAgendaPorDefecto) setAgendaAbierta(true);
  }, [abrirAgendaPorDefecto]);

  useEffect(() => {
    if (!visorAbierto) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setVisorAbierto(false);
      } else if (e.key === "ArrowRight" && fotos.length > 1) {
        setFotoIndex((prev) => (prev + 1) % fotos.length);
      } else if (e.key === "ArrowLeft" && fotos.length > 1) {
        setFotoIndex((prev) => (prev - 1 + fotos.length) % fotos.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visorAbierto, fotos.length]);

  const diasOcupados = useMemo(
    () => obtenerDiasOcupadosSet(vehiculo?.reservas),
    [vehiculo?.reservas]
  );

  const celdasMes = useMemo(
    () => construirCeldasMes(mesVista.year, mesVista.monthIndex),
    [mesVista.year, mesVista.monthIndex]
  );

  const precioDiario = Number(vehiculo?.precioDiario) || 0;

  const diasCalculados = useMemo(() => {
    if (!desde || !hasta || hasta < desde) return 0;
    const [y1, m1, d1] = desde.split("-").map(Number);
    const [y2, m2, d2] = hasta.split("-").map(Number);
    const t1 = Date.UTC(y1, m1 - 1, d1);
    const t2 = Date.UTC(y2, m2 - 1, d2);
    return Math.floor((t2 - t1) / (1000 * 60 * 60 * 24)) + 1;
  }, [desde, hasta]);

  const montoTotal = diasCalculados * precioDiario;

  const cambiarMes = (delta) => {
    setMesVista((prev) => {
      const nuevaFecha = new Date(
        Date.UTC(prev.year, prev.monthIndex + delta, 1)
      );
      return {
        year: nuevaFecha.getUTCFullYear(),
        monthIndex: nuevaFecha.getUTCMonth(),
      };
    });
  };

  const urlWhatsApp = useMemo(() => {
    const nombreVehiculo = `${vehiculo?.marca || ""} ${vehiculo?.modelo || ""} ${
      vehiculo?.año || ""
    }`.trim();
    const lineas = [
      `Hola, quiero consultar disponibilidad para ${nombreVehiculo} ($${precioDiario}/dia).`,
      desde ? `Desde: ${desde}` : "",
      hasta ? `Hasta (entrega): ${hasta}` : "",
      diasCalculados > 0
        ? `Dias estimados: ${diasCalculados} | Total estimado: $${montoTotal} USD`
        : "",
      notaEntrega.trim() ? `Lugar de entrega: ${notaEntrega.trim()}` : "",
    ].filter(Boolean);

    const numeroLimpio = String(WHATSAPP_NUMERO).replace(/\D/g, "");
    const textoEncoded = encodeURIComponent(lineas.join("\n"));
    return `https://wa.me/${numeroLimpio}?text=${textoEncoded}`;
  }, [
    vehiculo,
    precioDiario,
    desde,
    hasta,
    diasCalculados,
    montoTotal,
    notaEntrega,
  ]);

  const registrarSolicitud = async () => {
    if (!desde || !hasta || hasta < desde) return;

    const nuevaSolicitud = {
      vehiculoId: vehiculo?.id || null,
      marca: vehiculo?.marca || "",
      modelo: vehiculo?.modelo || "",
      año: vehiculo?.año || "",
      precioDiario,
      desde,
      hasta,
      habilDesde: sumarDiasISO(hasta, 2),
      dias: diasCalculados,
      monto: montoTotal,
      lugarEntrega: notaEntrega.trim(),
      estado: "Pendiente",
      creadoEn: new Date().toISOString(),
    };

    try {
      const creada = await crearSolicitudAlquiler(nuevaSolicitud);
      const prevPendientes = JSON.parse(
        localStorage.getItem(STORAGE_RESERVAS_PENDIENTES_KEY) || "[]"
      );
      const lista = Array.isArray(prevPendientes) ? prevPendientes : [];
      lista.push({ ...nuevaSolicitud, id: creada?.id || `${Date.now()}` });
      localStorage.setItem(
        STORAGE_RESERVAS_PENDIENTES_KEY,
        JSON.stringify(lista)
      );
    } catch (err) {
      console.error("Error al guardar solicitud en Firebase:", err);
    }
  };

  const handleSolicitarWhatsApp = async (e) => {
    e.preventDefault();
    if (!desde || !hasta || hasta < desde || enviandoSolicitud) return;

    setEnviandoSolicitud(true);
    await registrarSolicitud();
    setSolicitudEnviada(true);
    setEnviandoSolicitud(false);

    const nuevaVentana = window.open(
      urlWhatsApp,
      "_blank",
      "noopener,noreferrer"
    );
    if (!nuevaVentana) {
      window.location.href = urlWhatsApp;
    }
  };

  const tieneFoto = fotos.length > 0;
  const fotoActual = tieneFoto ? fotos[fotoIndex % fotos.length] : "";
  const tituloVehiculo = `${vehiculo?.marca || ""} ${vehiculo?.modelo || ""}`.trim();

  return (
    <>
      <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-neutral-800/90 bg-[#0d0d0d] text-white shadow-xl">
        <div>
          <div className="group relative h-64 w-full overflow-hidden bg-[#090909]">
            {vehiculo?.categoría && (
              <span className="absolute top-3 left-3 z-10 rounded-full bg-orange-500 px-3 py-1 text-[11px] font-black tracking-wider text-black uppercase">
                {vehiculo.categoría}
              </span>
            )}

            {tieneFoto ? (
              <button
                type="button"
                onClick={() => setVisorAbierto(true)}
                className="block h-full w-full cursor-zoom-in focus:outline-none"
                title="Ver foto en pantalla grande"
                aria-label={`Ver foto de ${tituloVehiculo} en pantalla grande`}
              >
                <img
                  src={fotoActual}
                  alt={tituloVehiculo}
                  className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.03]"
                />
              </button>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-neutral-500">
                Sin imagen disponible
              </div>
            )}

            {tieneFoto && (
              <button
                type="button"
                onClick={() => setVisorAbierto(true)}
                className="absolute right-3 bottom-3 z-10 flex items-center gap-1 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:border-orange-500 hover:text-orange-400"
                title="Ampliar foto"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Ampliar</span>
              </button>
            )}

            {fotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFotoIndex(
                      (prev) => (prev - 1 + fotos.length) % fotos.length
                    );
                  }}
                  className="absolute top-1/2 left-2.5 z-10 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white transition hover:border-orange-500 hover:text-orange-400"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFotoIndex((prev) => (prev + 1) % fotos.length);
                  }}
                  className="absolute top-1/2 right-2.5 z-10 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white transition hover:border-orange-500 hover:text-orange-400"
                  aria-label="Foto siguiente"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black tracking-wide uppercase">
                  {vehiculo?.marca} {vehiculo?.modelo}
                </h3>
                <p className="text-sm font-medium text-neutral-400">
                  {vehiculo?.año || ""}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xl font-black text-orange-500">
                  ${precioDiario}
                </span>
                <span className="text-xs font-bold text-neutral-400">/día</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-neutral-800/80 bg-[#131313] p-2.5 text-[11px] font-semibold text-neutral-300">
              <div className="flex items-center justify-center gap-1.5 truncate">
                <Settings className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                <span className="truncate">
                  {vehiculo?.transmisión || "Automática"}
                </span>
              </div>
              <div className="flex items-center justify-center gap-1.5 truncate">
                <Fuel className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                <span className="truncate">
                  {vehiculo?.combustible || "Gasolina"}
                </span>
              </div>
              <div className="flex items-center justify-center gap-1.5 truncate">
                <Users className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                <span className="truncate">{vehiculo?.pasajeros || 5} pas.</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAgendaAbierta((prev) => !prev)}
              className="mt-4 flex w-full items-center justify-between rounded-2xl border border-orange-500/40 bg-orange-500/10 px-4 py-3 text-xs font-black tracking-wider text-orange-400 uppercase transition hover:bg-orange-500 hover:text-black"
            >
              <span className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>{agendaAbierta ? "Ocultar agenda" : "Agendar"}</span>
              </span>
              {agendaAbierta ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {agendaAbierta && (
              <form
                onSubmit={handleSolicitarWhatsApp}
                className="mt-3 space-y-4 rounded-2xl border border-neutral-800 bg-[#121212] p-4"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-orange-400 uppercase">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>
                        {MESES_ES[mesVista.monthIndex]} {mesVista.year}
                      </span>
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => cambiarMes(-1)}
                        className="rounded-lg border border-neutral-700 bg-[#191919] p-1 text-neutral-300 hover:border-orange-500 hover:text-white"
                        aria-label="Mes anterior"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cambiarMes(1)}
                        className="rounded-lg border border-neutral-700 bg-[#191919] p-1 text-neutral-300 hover:border-orange-500 hover:text-white"
                        aria-label="Mes siguiente"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-neutral-400">
                    {DIAS_SEMANA.map((dia) => (
                      <div key={dia} className="py-1">
                        {dia}
                      </div>
                    ))}
                  </div>

                  <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
                    {celdasMes.map((celda, idx) => {
                      if (!celda) {
                        return <div key={`empty-${idx}`} className="h-7" />;
                      }
                      const ocupado = diasOcupados.has(celda.iso);
                      return (
                        <div
                          key={celda.iso}
                          title={
                            ocupado
                              ? `${celda.iso} — No disponible`
                              : `${celda.iso} — Disponible`
                          }
                          className={`flex h-7 items-center justify-center rounded-lg text-[11px] font-bold ${
                            ocupado
                              ? "bg-red-500/15 text-red-400 line-through decoration-red-400 decoration-2 opacity-80"
                              : "text-neutral-200"
                          }`}
                        >
                          {celda.numero}
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-2.5 text-[11px] font-medium text-emerald-400">
                    Tachado = ocupado + buffer de disponibilidad
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-extrabold tracking-wider text-neutral-400 uppercase">
                      DESDE
                    </label>
                    <input
                      type="date"
                      required
                      value={desde}
                      onChange={(e) => setDesde(e.target.value)}
                      className="w-full rounded-xl border border-neutral-700 bg-[#181818] px-3 py-2 text-xs text-white outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-extrabold tracking-wider text-neutral-400 uppercase">
                      HASTA (ENTREGA)
                    </label>
                    <input
                      type="date"
                      required
                      value={hasta}
                      onChange={(e) => setHasta(e.target.value)}
                      className="w-full rounded-xl border border-neutral-700 bg-[#181818] px-3 py-2 text-xs text-white outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-neutral-400 uppercase">
                    <MapPin className="h-3 w-3 text-orange-500" />
                    <span>LUGAR O NOTA DE ENTREGA</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Aeropuerto, Plaza o Local"
                    value={notaEntrega}
                    onChange={(e) => setNotaEntrega(e.target.value)}
                    className="w-full rounded-xl border border-neutral-700 bg-[#181818] px-3 py-2 text-xs text-white outline-none focus:border-orange-500"
                  />
                </div>

                {diasCalculados > 0 && (
                  <div className="flex items-center justify-between rounded-xl border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs">
                    <span className="font-semibold text-neutral-200">
                      {diasCalculados} día{diasCalculados === 1 ? "" : "s"}
                    </span>
                    <span className="font-black text-orange-400">
                      Total: ${montoTotal} USD
                    </span>
                  </div>
                )}

                {solicitudEnviada && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Solicitud enviada al panel y abierta en WhatsApp.</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={enviandoSolicitud}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 py-3 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400 disabled:opacity-60"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {enviandoSolicitud
                      ? "ENVIANDO..."
                      : "SOLICITAR POR WHATSAPP (+1 809-253-3210)"}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      </article>

      {/* VISOR EN PANTALLA GRANDE (IGUAL QUE EN /ADMIN) */}
      {visorAbierto && tieneFoto && (
        <div
          onClick={() => setVisorAbierto(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 sm:p-6 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-neutral-800 bg-[#0a0a0a] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="truncate text-xs font-black tracking-wider text-orange-400 uppercase sm:text-sm">
                  {tituloVehiculo || "Vista previa de foto"}
                </p>
                {vehiculo?.año && (
                  <p className="truncate text-[11px] text-neutral-400">
                    {vehiculo.año} · ${precioDiario}/día
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {fotos.length > 1 && (
                  <span className="rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1 text-xs font-bold text-neutral-300">
                    {(fotoIndex % fotos.length) + 1} / {fotos.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setVisorAbierto(false)}
                  className="rounded-xl border border-neutral-800 bg-[#141414] p-2 text-neutral-300 transition hover:border-orange-500 hover:text-orange-400"
                  aria-label="Cerrar visor"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-[320px] flex-1 items-center justify-center bg-[#050505] p-3 sm:p-6">
              <img
                src={fotoActual}
                alt={tituloVehiculo || "Foto del vehículo"}
                className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain"
              />

              {fotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setFotoIndex(
                        (prev) => (prev - 1 + fotos.length) % fotos.length
                      )
                    }
                    className="absolute top-1/2 left-3 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white transition hover:border-orange-500 hover:text-orange-400"
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFotoIndex((prev) => (prev + 1) % fotos.length)
                    }
                    className="absolute top-1/2 right-3 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white transition hover:border-orange-500 hover:text-orange-400"
                    aria-label="Foto siguiente"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}