"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getVehiculos } from "../src/services/vehiculos";
import CarCard from "../src/components/CarCard";
import {
  Search,
  RotateCcw,
  Sun,
  Moon,
  Sparkles,
  Plane,
  CircleDollarSign,
  Crown,
  LayoutGrid,
  SlidersHorizontal,
  Calendar,
  AlertCircle,
  Store,
  MapPin,
  Menu,
  Plus,
  X,
} from "lucide-react";

const STORAGE_TEMA_KEY = "cabassa_modo_oscuro";

const AEROPUERTOS_RD = [
  "Todos los aeropuertos",
  "Aeropuerto Las Américas (SDQ) — Santo Domingo",
  "Aeropuerto Punta Cana (PUJ)",
  "Aeropuerto La Isabela / El Higüero (JBQ)",
  "Aeropuerto Cibao (STI) — Santiago",
  "Aeropuerto Gregorio Luperón (POP) — Puerto Plata",
  "Aeropuerto La Romana (LRM)",
  "Aeropuerto El Catey / Samaná (AZS)",
];

const PUNTOS_COMERCIALES_SUGERIDOS = [
  "Ágora Mall",
  "Blue Mall",
  "Sambil Santo Domingo",
  "Megacentro",
  "Coral Mall",
];

function esVehiculoDeLujo(vehiculo) {
  const cat = String(vehiculo?.categoría || "")
    .trim()
    .toLowerCase();
  const precio = Number(vehiculo?.precioDiario) || 50;
  return cat === "lujo" || cat === "luxury" || precio >= 80;
}

function estaOcupadoEnRango(reservas = [], fechaInicioStr, fechaFinStr) {
  if (
    !fechaInicioStr ||
    !fechaFinStr ||
    !Array.isArray(reservas) ||
    reservas.length === 0
  ) {
    return false;
  }

  const inicioCliente = new Date(fechaInicioStr).getTime();
  const finCliente = new Date(fechaFinStr).getTime();

  return reservas.some((reserva) => {
    if (!reserva.desde || !reserva.hasta) return false;
    const inicioReserva = new Date(reserva.desde).getTime();
    const finReserva = new Date(reserva.hasta).getTime();

    return inicioCliente <= finReserva && finCliente >= inicioReserva;
  });
}

export default function HomePage() {
  const [vehiculos, setVehiculos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [menuAbierto, setMenuAbierto] = useState(false);

  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [minFecha, setMinFecha] = useState("");
  const [errorFechas, setErrorFechas] = useState("");

  const [modalidadEntrega, setModalidadEntrega] = useState("");
  const [detalleLocal, setDetalleLocal] = useState("Oficina Principal Cabassa");
  const [aeropuertoSeleccionado, setAeropuertoSeleccionado] = useState(
    AEROPUERTOS_RD[0]
  );
  const [puntoComercial, setPuntoComercial] = useState("");

  const [filtroEspecial, setFiltroEspecial] = useState("Todos");
  const [tipoSeleccionado, setTipoSeleccionado] = useState("Todos");
  const [marcaSeleccionada, setMarcaSeleccionada] = useState("Todas");
  const [añoSeleccionado, setAñoSeleccionado] = useState("Todos");
  const [orden, setOrden] = useState("relevancia");
  const [modoOscuro, setModoOscuro] = useState(true);

  useEffect(() => {
    setMinFecha(new Date().toISOString().split("T")[0]);
  }, []);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_TEMA_KEY);
      if (guardado === "false") {
        setModoOscuro(false);
      } else if (guardado === "true") {
        setModoOscuro(true);
      }
    } catch {
      // Ignorar
    }
  }, []);

  const alternarTema = () => {
    setModoOscuro((prev) => {
      const siguiente = !prev;
      try {
        localStorage.setItem(STORAGE_TEMA_KEY, String(siguiente));
      } catch {
        // Ignorar
      }
      return siguiente;
    });
  };

  useEffect(() => {
    const cargarCatalogo = async () => {
      try {
        setLoading(true);
        const data = await getVehiculos();
        setVehiculos(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Error cargando el catálogo:", error);
      } finally {
        setLoading(false);
      }
    };

    cargarCatalogo();
  }, []);

  const diasCalculados = useMemo(() => {
    if (!fechaInicio || !fechaFin) return 0;
    const inicio = new Date(fechaInicio);
    const fin = new Date(fechaFin);
    const diffTime = fin.getTime() - inicio.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }, [fechaInicio, fechaFin]);

  useEffect(() => {
    if (fechaInicio && fechaFin) {
      if (diasCalculados < 3) {
        setErrorFechas("La reserva mínima es de 3 días.");
      } else {
        setErrorFechas("");
      }
    } else {
      setErrorFechas("");
    }
  }, [fechaInicio, fechaFin, diasCalculados]);

  const disponiblesBase = useMemo(
    () => vehiculos.filter((v) => v.estado === "Disponible"),
    [vehiculos]
  );

  const tiposDisponibles = useMemo(() => {
    const set = new Set(
      disponiblesBase.map((v) => v.categoría).filter(Boolean)
    );
    return ["Todos", ...Array.from(set)];
  }, [disponiblesBase]);

  const marcasDisponibles = useMemo(() => {
    const set = new Set(
      disponiblesBase.map((v) => v.marca?.trim()).filter(Boolean)
    );
    return ["Todas", ...Array.from(set).sort()];
  }, [disponiblesBase]);

  const añosDisponibles = useMemo(() => {
    const set = new Set(
      disponiblesBase.map((v) => String(v.año || "")).filter(Boolean)
    );
    return ["Todos", ...Array.from(set).sort((a, b) => Number(b) - Number(a))];
  }, [disponiblesBase]);

  const vehiculosFiltrados = useMemo(() => {
    const q = busqueda.toLowerCase().trim();

    const lista = disponiblesBase.filter((v) => {
      if (fechaInicio && fechaFin && diasCalculados >= 3) {
        if (estaOcupadoEnRango(v.reservas, fechaInicio, fechaFin)) {
          return false;
        }
      }

      const texto = `${v.marca || ""} ${v.modelo || ""} ${v.año || ""} ${
        v.categoría || ""
      }`.toLowerCase();
      const coincideBusqueda = !q || texto.includes(q);

      let coincideEspecial = true;
      if (filtroEspecial === "Lujo") {
        coincideEspecial = esVehiculoDeLujo(v);
      } else if (filtroEspecial === "Económicos") {
        coincideEspecial =
          !esVehiculoDeLujo(v) && (Number(v.precioDiario) || 50) < 80;
      }

      const coincideTipo =
        tipoSeleccionado === "Todos" || v.categoría === tipoSeleccionado;
      const coincideMarca =
        marcaSeleccionada === "Todas" ||
        (v.marca || "").trim() === marcaSeleccionada;
      const coincideAño =
        añoSeleccionado === "Todos" || String(v.año || "") === añoSeleccionado;

      return (
        coincideBusqueda &&
        coincideEspecial &&
        coincideTipo &&
        coincideMarca &&
        coincideAño
      );
    });

    if (orden === "precio-asc") {
      return [...lista].sort(
        (a, b) =>
          (Number(a.precioDiario) || 50) - (Number(b.precioDiario) || 50)
      );
    }
    if (orden === "precio-desc") {
      return [...lista].sort(
        (a, b) =>
          (Number(b.precioDiario) || 50) - (Number(a.precioDiario) || 50)
      );
    }
    return lista;
  }, [
    disponiblesBase,
    busqueda,
    fechaInicio,
    fechaFin,
    diasCalculados,
    filtroEspecial,
    tipoSeleccionado,
    marcaSeleccionada,
    añoSeleccionado,
    orden,
  ]);

  const limpiarFiltros = () => {
    setBusqueda("");
    setFechaInicio("");
    setFechaFin("");
    setErrorFechas("");
    setModalidadEntrega("");
    setDetalleLocal("Oficina Principal Cabassa");
    setAeropuertoSeleccionado(AEROPUERTOS_RD[0]);
    setPuntoComercial("");
    setFiltroEspecial("Todos");
    setTipoSeleccionado("Todos");
    setMarcaSeleccionada("Todas");
    setAñoSeleccionado("Todos");
    setOrden("relevancia");
  };

  const textoEntrega = useMemo(() => {
    if (modalidadEntrega === "Local") {
      return detalleLocal.trim()
        ? `Entrega en Local (${detalleLocal.trim()})`
        : "Entrega en Local";
    }
    if (modalidadEntrega === "Aeropuerto") {
      return aeropuertoSeleccionado &&
        aeropuertoSeleccionado !== AEROPUERTOS_RD[0]
        ? `Entrega en ${aeropuertoSeleccionado}`
        : "Entrega en Aeropuerto";
    }
    if (modalidadEntrega === "Punto comercial") {
      return puntoComercial.trim()
        ? `Punto comercial: ${puntoComercial.trim()}`
        : "Entrega en Punto comercial";
    }
    return "";
  }, [modalidadEntrega, detalleLocal, aeropuertoSeleccionado, puntoComercial]);

  const destinoCombinado = useMemo(() => {
    const partes = [];
    if (textoEntrega) {
      partes.push(textoEntrega);
    }
    if (fechaInicio && fechaFin && diasCalculados >= 3) {
      partes.push(`Del ${fechaInicio} al ${fechaFin} (${diasCalculados} días)`);
    }
    return partes.join(" · ");
  }, [textoEntrega, fechaInicio, fechaFin, diasCalculados]);

  return (
    <div className={modoOscuro ? "dark" : ""}>
      <main className="min-h-screen bg-neutral-100 text-neutral-900 transition-colors duration-200 selection:bg-orange-500 selection:text-black dark:bg-[#050505] dark:text-white">
        {/* HEADER CON MENÚ */}
        <header className="relative border-b border-neutral-200 bg-white/95 backdrop-blur dark:border-neutral-800/90 dark:bg-[#0a0a0a]/95">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo.png"
                alt="Cabassa Rent Car"
                className="h-12 w-12 rounded-xl border border-orange-500/30 bg-black object-contain p-1"
              />
              <div>
                <h1 className="text-lg font-black tracking-wider uppercase">
                  CABASSA <span className="text-orange-500">RENT CAR</span>
                </h1>
                <p className="text-[10px] font-semibold tracking-widest text-neutral-500 uppercase dark:text-neutral-400">
                  Muévete a tu manera
                </p>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuAbierto((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-neutral-100 px-3.5 py-2 text-xs font-extrabold tracking-wider uppercase transition hover:border-orange-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white dark:hover:border-orange-500"
              >
                {menuAbierto ? (
                  <X className="h-4 w-4 text-orange-500" />
                ) : (
                  <Menu className="h-4 w-4 text-orange-500" />
                )}
                <span>Menú</span>
              </button>

              {menuAbierto && (
                <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-neutral-200 bg-white p-2 shadow-2xl dark:border-neutral-800 dark:bg-[#111111]">
                  <Link
                    href="/admin"
                    onClick={() => setMenuAbierto(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-neutral-800 transition hover:bg-orange-500 hover:text-black dark:text-neutral-200 dark:hover:bg-orange-500 dark:hover:text-black"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Agregar un vehículo</span>
                  </Link>

                  <button
                    type="button"
                    onClick={alternarTema}
                    className="mt-1 flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold text-neutral-800 transition hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <span className="flex items-center gap-2.5">
                      {modoOscuro ? (
                        <Sun className="h-4 w-4 text-orange-400" />
                      ) : (
                        <Moon className="h-4 w-4 text-neutral-700" />
                      )}
                      <span>{modoOscuro ? "Modo Claro" : "Modo Oscuro"}</span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-6xl space-y-6 px-6 py-8">
          {/* BUSCADOR CON SELECTOR DE FECHAS DE ALQUILER */}
          <div className="mx-auto max-w-4xl">
            <div className="rounded-3xl border border-neutral-300 bg-white p-4 shadow-xl dark:border-neutral-800 dark:bg-[#111111]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-[#0a0a0a]">
                  <label className="flex items-center gap-1.5 text-[10px] font-extrabold text-neutral-400 uppercase">
                    <Calendar className="h-3.5 w-3.5 text-orange-500" />
                    Entrega (Inicio)
                  </label>
                  <input
                    type="date"
                    value={fechaInicio}
                    min={minFecha}
                    onChange={(e) => setFechaInicio(e.target.value)}
                    className="w-full bg-transparent text-xs font-bold outline-none dark:text-white"
                  />
                </div>

                <div className="flex flex-col gap-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-[#0a0a0a]">
                  <label className="flex items-center gap-1.5 text-[10px] font-extrabold text-neutral-400 uppercase">
                    <Calendar className="h-3.5 w-3.5 text-orange-500" />
                    Devolución (Fin)
                  </label>
                  <input
                    type="date"
                    value={fechaFin}
                    min={fechaInicio || minFecha}
                    onChange={(e) => setFechaFin(e.target.value)}
                    className="w-full bg-transparent text-xs font-bold outline-none dark:text-white"
                  />
                </div>

                <div className="flex flex-col gap-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-[#0a0a0a]">
                  <label className="flex items-center gap-1.5 text-[10px] font-extrabold text-neutral-400 uppercase">
                    <Search className="h-3.5 w-3.5 text-orange-500" />
                    Buscar Vehículo
                  </label>
                  <input
                    type="text"
                    placeholder="Toyota, SUV, 2024..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full bg-transparent text-xs font-medium outline-none dark:text-white"
                  />
                </div>
              </div>

              {/* OPCIONES DE ENTREGA: EN EL LOCAL, AEROPUERTO Y PUNTO COMERCIAL */}
              <div className="mt-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1.5 pr-1 text-[11px] font-extrabold tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                    <MapPin className="h-3.5 w-3.5 text-orange-500" />
                    Entrega:
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setModalidadEntrega((prev) =>
                        prev === "Local" ? "" : "Local"
                      )
                    }
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      modalidadEntrega === "Local"
                        ? "bg-orange-500 text-black"
                        : "border border-neutral-300 bg-neutral-50 text-neutral-700 hover:border-orange-500/50 dark:border-neutral-800 dark:bg-[#0a0a0a] dark:text-neutral-300"
                    }`}
                  >
                    <Store className="h-3.5 w-3.5" />
                    En el local
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setModalidadEntrega((prev) =>
                        prev === "Aeropuerto" ? "" : "Aeropuerto"
                      )
                    }
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      modalidadEntrega === "Aeropuerto"
                        ? "bg-orange-500 text-black"
                        : "border border-neutral-300 bg-neutral-50 text-neutral-700 hover:border-orange-500/50 dark:border-neutral-800 dark:bg-[#0a0a0a] dark:text-neutral-300"
                    }`}
                  >
                    <Plane className="h-3.5 w-3.5" />
                    Aeropuerto
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setModalidadEntrega((prev) =>
                        prev === "Punto comercial" ? "" : "Punto comercial"
                      )
                    }
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      modalidadEntrega === "Punto comercial"
                        ? "bg-orange-500 text-black"
                        : "border border-neutral-300 bg-neutral-50 text-neutral-700 hover:border-orange-500/50 dark:border-neutral-800 dark:bg-[#0a0a0a] dark:text-neutral-300"
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Punto comercial
                  </button>
                </div>

                {modalidadEntrega === "Local" && (
                  <div className="mt-3 rounded-2xl border border-orange-500/30 bg-neutral-50 p-3 dark:bg-[#0a0a0a]">
                    <label className="mb-1.5 block text-[11px] font-bold text-orange-500 uppercase">
                      Retiro en local:
                    </label>
                    <input
                      type="text"
                      value={detalleLocal}
                      onChange={(e) => setDetalleLocal(e.target.value)}
                      placeholder="Ej: Oficina principal Cabassa"
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-[#141414] dark:text-white"
                    />
                  </div>
                )}

                {modalidadEntrega === "Aeropuerto" && (
                  <div className="mt-3 rounded-2xl border border-orange-500/30 bg-neutral-50 p-3 dark:bg-[#0a0a0a]">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <label className="text-[11px] font-bold text-orange-500 uppercase">
                        Selecciona el aeropuerto:
                      </label>
                      <select
                        value={aeropuertoSeleccionado}
                        onChange={(e) =>
                          setAeropuertoSeleccionado(e.target.value)
                        }
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-orange-500 sm:w-auto sm:min-w-[300px] dark:border-neutral-700 dark:bg-[#141414] dark:text-white"
                      >
                        {AEROPUERTOS_RD.map((aero) => (
                          <option key={aero} value={aero}>
                            {aero}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {AEROPUERTOS_RD.slice(1).map((aero) => {
                        const activo = aeropuertoSeleccionado === aero;
                        return (
                          <button
                            key={aero}
                            type="button"
                            onClick={() => setAeropuertoSeleccionado(aero)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                              activo
                                ? "bg-orange-500 text-black"
                                : "border border-neutral-200 bg-white text-neutral-600 hover:border-orange-500/50 dark:border-neutral-800 dark:bg-[#141414] dark:text-neutral-300"
                            }`}
                          >
                            {aero}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {modalidadEntrega === "Punto comercial" && (
                  <div className="mt-3 rounded-2xl border border-orange-500/30 bg-neutral-50 p-3 dark:bg-[#0a0a0a]">
                    <label className="mb-1.5 block text-[11px] font-bold text-orange-500 uppercase">
                      Indica el punto comercial o plaza:
                    </label>
                    <input
                      type="text"
                      value={puntoComercial}
                      onChange={(e) => setPuntoComercial(e.target.value)}
                      placeholder="Ej: Ágora Mall, Blue Mall, Sambil..."
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-[#141414] dark:text-white"
                    />
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {PUNTOS_COMERCIALES_SUGERIDOS.map((punto) => {
                        const activo = puntoComercial === punto;
                        return (
                          <button
                            key={punto}
                            type="button"
                            onClick={() => setPuntoComercial(punto)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                              activo
                                ? "bg-orange-500 text-black"
                                : "border border-neutral-200 bg-white text-neutral-600 hover:border-orange-500/50 dark:border-neutral-800 dark:bg-[#141414] dark:text-neutral-300"
                            }`}
                          >
                            {punto}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {errorFechas ? (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 text-xs font-bold text-red-500">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorFechas}</span>
                </div>
              ) : diasCalculados >= 3 ? (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <span>
                    Alquiler de <strong>{diasCalculados} días</strong>{" "}
                    seleccionado. Mostrando flota disponible.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFechaInicio("");
                      setFechaFin("");
                    }}
                    className="text-[10px] uppercase underline hover:text-emerald-300"
                  >
                    Borrar fechas
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {/* BOTONES PÍLDORA RÁPIDOS */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFiltroEspecial("Todos")}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                filtroEspecial === "Todos"
                  ? "bg-black text-white dark:bg-white dark:text-black"
                  : "border border-neutral-300 bg-white text-neutral-600 hover:border-orange-500/40 dark:border-neutral-800 dark:bg-[#111111] dark:text-neutral-400"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Todos
            </button>

            <button
              type="button"
              onClick={() =>
                setFiltroEspecial((prev) =>
                  prev === "Económicos" ? "Todos" : "Económicos"
                )
              }
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                filtroEspecial === "Económicos"
                  ? "bg-emerald-500 text-black"
                  : "border border-neutral-300 bg-white text-neutral-600 hover:border-orange-500/40 dark:border-neutral-800 dark:bg-[#111111] dark:text-neutral-400"
              }`}
            >
              <CircleDollarSign className="h-3.5 w-3.5" />
              Económicos
            </button>

            <button
              type="button"
              onClick={() =>
                setFiltroEspecial((prev) => (prev === "Lujo" ? "Todos" : "Lujo"))
              }
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                filtroEspecial === "Lujo"
                  ? "bg-amber-500 text-black"
                  : "border border-neutral-300 bg-white text-neutral-600 hover:border-orange-500/40 dark:border-neutral-800 dark:bg-[#111111] dark:text-neutral-400"
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              Lujo
            </button>
          </div>

          {/* FILTROS SECUNDARIOS */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-[#0a0a0a]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 px-2 text-xs font-bold text-neutral-500 dark:text-neutral-400">
                <SlidersHorizontal className="h-3.5 w-3.5 text-orange-500" />
                Filtros:
              </span>

              <select
                value={tipoSeleccionado}
                onChange={(e) => setTipoSeleccionado(e.target.value)}
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-bold outline-none focus:border-orange-500 dark:border-neutral-800 dark:bg-[#111111] dark:text-white"
              >
                {tiposDisponibles.map((t) => (
                  <option key={t} value={t}>
                    {t === "Todos" ? "Tipo: Todos" : t}
                  </option>
                ))}
              </select>

              <select
                value={marcaSeleccionada}
                onChange={(e) => setMarcaSeleccionada(e.target.value)}
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-bold outline-none focus:border-orange-500 dark:border-neutral-800 dark:bg-[#111111] dark:text-white"
              >
                {marcasDisponibles.map((m) => (
                  <option key={m} value={m}>
                    {m === "Todas" ? "Marca: Todas" : m}
                  </option>
                ))}
              </select>

              <select
                value={añoSeleccionado}
                onChange={(e) => setAñoSeleccionado(e.target.value)}
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-bold outline-none focus:border-orange-500 dark:border-neutral-800 dark:bg-[#111111] dark:text-white"
              >
                {añosDisponibles.map((a) => (
                  <option key={a} value={a}>
                    {a === "Todos" ? "Año: Todos" : a}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={orden}
                onChange={(e) => setOrden(e.target.value)}
                className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-bold outline-none focus:border-orange-500 dark:border-neutral-800 dark:bg-[#111111] dark:text-white"
              >
                <option value="relevancia">Relevancia</option>
                <option value="precio-asc">Precio: Menor a Mayor</option>
                <option value="precio-desc">Precio: Mayor a Menor</option>
              </select>
            </div>
          </div>

          {/* BANNER HERO PROMOCIONAL */}
          <div className="relative overflow-hidden rounded-3xl border border-neutral-800 bg-gradient-to-r from-black via-neutral-900 to-orange-950 p-8 text-white shadow-2xl">
            <div className="relative z-10 max-w-md space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-[11px] font-extrabold tracking-wider text-orange-400 uppercase backdrop-blur">
                <Sparkles className="h-3 w-3" /> Reserva Inmediata
              </span>
              <h2 className="text-3xl font-black tracking-tight text-white uppercase sm:text-4xl">
                TU VEHÍCULO,{" "}
                <span className="text-orange-500">AL INSTANTE.</span>
              </h2>
              <p className="text-xs leading-relaxed text-neutral-300">
                Elige dónde prefieres recibirlo (local, aeropuerto o punto
                comercial), selecciona tus fechas y agéndalo por WhatsApp.
              </p>
              <div className="pt-2">
                <a
                  href={`https://wa.me/18092533210?text=${encodeURIComponent(
                    `Hola Cabassa Rent Car 👋, quiero consultar disponibilidad de vehículos.${
                      destinoCombinado
                        ? `\n📍 *Detalles:* ${destinoCombinado}`
                        : ""
                    }`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400"
                >
                  Agendar ahora &rarr;
                </a>
              </div>
            </div>

            <div className="pointer-events-none absolute top-0 right-0 bottom-0 hidden w-1/2 bg-gradient-to-l from-orange-500/20 to-transparent md:block" />
          </div>

          {/* TÍTULO Y CONTADOR */}
          <div className="flex items-center justify-between pt-2">
            <h3 className="text-sm font-extrabold tracking-wider text-neutral-700 uppercase dark:text-neutral-300">
              {diasCalculados >= 3
                ? `Flota libre del ${fechaInicio} al ${fechaFin}`
                : "Vehículos Disponibles"}
            </h3>

            {!loading && (
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Mostrando{" "}
                <strong className="text-orange-500">
                  {vehiculosFiltrados.length}
                </strong>{" "}
                {vehiculosFiltrados.length === 1 ? "unidad" : "unidades"}
              </span>
            )}
          </div>

          {/* GRID DE TARJETAS */}
          {loading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 animate-pulse rounded-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#111111]"
                />
              ))}
            </div>
          ) : errorFechas ? (
            <div className="rounded-3xl border border-red-500/30 bg-red-500/5 p-10 text-center">
              <p className="text-sm font-bold text-red-500">{errorFechas}</p>
            </div>
          ) : vehiculosFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-neutral-200 bg-white p-12 text-center dark:border-neutral-800 dark:bg-[#111111]">
              <p className="text-sm font-bold text-neutral-600 dark:text-neutral-300">
                No hay vehículos disponibles con esos filtros o fechas.
              </p>
              <button
                type="button"
                onClick={limpiarFiltros}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-black text-black uppercase transition hover:bg-orange-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {vehiculosFiltrados.map((vehiculo) => (
                <CarCard
                  key={vehiculo.id}
                  vehiculo={vehiculo}
                  fechaInicio={fechaInicio}
                  fechaFin={fechaFin}
                  dias={diasCalculados >= 3 ? diasCalculados : 0}
                  destinoEntrega={textoEntrega}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}