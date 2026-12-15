"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getVehiculos } from "../src/services/vehiculos";
import CarCard from "../src/components/CarCard";
import {
  MapPin,
  Calendar,
  Search,
  RotateCcw,
  Plane,
  Building2,
  Store,
  Menu,
  X,
  Car,
  Sun,
  Moon,
  Calculator,
} from "lucide-react";

const LOGO_SRC = "/logocabasaadmin.png";
const STORAGE_CATALOGO_THEME_KEY = "cabassa_catalogo_theme";

const AEROPUERTOS_RD = [
  "Aeropuerto Internacional de Las Américas (SDQ)",
  "Aeropuerto Internacional de Punta Cana (PUJ)",
  "Aeropuerto Internacional del Cibao - Santiago (STI)",
  "Aeropuerto Internacional Gregorio Luperón - Puerto Plata (POP)",
  "Aeropuerto Internacional de La Romana (LRM)",
  "Aeropuerto Internacional Presidente Juan Bosch - Samaná (AZS)",
  "Aeropuerto Internacional La Isabela - Higüero (JBQ)",
];

const PLAZAS_SANTO_DOMINGO = [
  "Ágora Mall",
  "BlueMall Santo Domingo",
  "Sambil Santo Domingo",
  "Galería 360",
  "Megacentro",
  "Coral Mall",
  "Downtown Center",
  "Acropolis Business Mall",
  "Bella Vista Mall",
  "Plaza Central",
  "Silver Sun Gallery",
];

const TIPOS_ENTREGA = [
  { id: "Aeropuerto", label: "Aeropuerto", icon: Plane },
  { id: "Plaza", label: "Plaza", icon: Building2 },
  { id: "Local", label: "Local", icon: Store },
];

function sumarDiasISO(fechaISO, dias) {
  if (!fechaISO) return "";
  const [y, m, d] = fechaISO.split("-").map(Number);
  const fecha = new Date(Date.UTC(y, m - 1, d + dias));
  return fecha.toISOString().slice(0, 10);
}

function tieneChoqueReserva(reservas = [], desde, hasta) {
  if (!desde || !hasta || hasta < desde || !Array.isArray(reservas)) {
    return false;
  }

  return reservas.some((r) => {
    if (!r?.desde || !r?.hasta) return false;
    const finBloqueado = r.habilDesde
      ? sumarDiasISO(r.habilDesde, -1)
      : sumarDiasISO(r.hasta, 1);
    return desde <= finBloqueado && hasta >= r.desde;
  });
}

function soportaLugarEntrega(vehiculo, tipoEntrega, puntoEspecifico) {
  if (!tipoEntrega && !puntoEspecifico) return true;

  const coincidencias = [tipoEntrega, puntoEspecifico]
    .filter(Boolean)
    .map((x) => String(x).toLowerCase());

  if (
    Array.isArray(vehiculo?.lugaresEntrega) &&
    vehiculo.lugaresEntrega.length > 0
  ) {
    return vehiculo.lugaresEntrega.some((item) =>
      coincidencias.some((c) => String(item).toLowerCase().includes(c))
    );
  }

  if (vehiculo?.lugarEntrega) {
    return coincidencias.some((c) =>
      String(vehiculo.lugarEntrega).toLowerCase().includes(c)
    );
  }

  return true;
}

export default function HomePage() {
  const [vehiculos, setVehiculos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menuAbierto, setMenuAbierto] = useState(false);

  // Tema claro / oscuro
  const [darkMode, setDarkMode] = useState(true);

  // Calculadora flotante
  const [calculadoraFlotante, setCalculadoraFlotante] = useState(false);
  const [calcDisplay, setCalcDisplay] = useState("0");
  const [calcPrev, setCalcPrev] = useState(null);
  const [calcOp, setCalcOp] = useState(null);
  const [calcNuevoNumero, setCalcNuevoNumero] = useState(true);

  // Tipo de entrega ("Aeropuerto" | "Plaza" | "Local" | "") y punto específico
  const [tipoEntrega, setTipoEntrega] = useState("");
  const [puntoEntrega, setPuntoEntrega] = useState("");
  const [fechaRecogida, setFechaRecogida] = useState("");
  const [fechaLlegada, setFechaLlegada] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState(false);

  const menuRef = useRef(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CATALOGO_THEME_KEY);
      if (saved === "light") setDarkMode(false);
    } catch {
      // Ignorar
    }
  }, []);

  useEffect(() => {
    if (!menuAbierto) return;
    const handleClickFuera = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuAbierto(false);
      }
    };
    document.addEventListener("mousedown", handleClickFuera);
    return () => document.removeEventListener("mousedown", handleClickFuera);
  }, [menuAbierto]);

  const alternarTema = () => {
    const siguiente = !darkMode;
    setDarkMode(siguiente);
    setMenuAbierto(false);
    try {
      localStorage.setItem(
        STORAGE_CATALOGO_THEME_KEY,
        siguiente ? "dark" : "light"
      );
    } catch {
      // Ignorar
    }
  };

  // Lógica de Calculadora
  const handleCalcDigit = (digit) => {
    if (calcNuevoNumero) {
      setCalcDisplay(digit === "." ? "0." : digit);
      setCalcNuevoNumero(false);
    } else {
      if (digit === "." && calcDisplay.includes(".")) return;
      setCalcDisplay(
        calcDisplay === "0" && digit !== "." ? digit : calcDisplay + digit
      );
    }
  };

  const ejecutarOperacion = (a, b, op) => {
    switch (op) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "×":
        return a * b;
      case "÷":
        return b === 0 ? 0 : Number((a / b).toFixed(4));
      default:
        return b;
    }
  };

  const handleCalcOp = (op) => {
    const actual = parseFloat(calcDisplay);
    if (calcPrev !== null && calcOp && !calcNuevoNumero) {
      const res = ejecutarOperacion(calcPrev, actual, calcOp);
      setCalcDisplay(String(res));
      setCalcPrev(res);
    } else {
      setCalcPrev(actual);
    }
    setCalcOp(op);
    setCalcNuevoNumero(true);
  };

  const handleCalcEqual = () => {
    if (calcPrev === null || !calcOp) return;
    const actual = parseFloat(calcDisplay);
    const res = ejecutarOperacion(calcPrev, actual, calcOp);
    setCalcDisplay(String(res));
    setCalcPrev(null);
    setCalcOp(null);
    setCalcNuevoNumero(true);
  };

  const handleCalcClear = () => {
    setCalcDisplay("0");
    setCalcPrev(null);
    setCalcOp(null);
    setCalcNuevoNumero(true);
  };

  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      try {
        setLoading(true);
        const data = await getVehiculos();
        if (activo) {
          setVehiculos(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Error al cargar catálogo:", error);
      } finally {
        if (activo) setLoading(false);
      }
    };
    cargar();
    return () => {
      activo = false;
    };
  }, []);

  const seleccionarTipoEntrega = (nuevoTipo) => {
    if (tipoEntrega === nuevoTipo) {
      setTipoEntrega("");
      setPuntoEntrega("");
      return;
    }
    setTipoEntrega(nuevoTipo);
    if (nuevoTipo === "Local") {
      setPuntoEntrega("Local Cabassa Rent Car");
    } else {
      setPuntoEntrega("");
    }
    setBusquedaAplicada(true);
  };

  const lugarEntregaCompleto = useMemo(() => {
    if (puntoEntrega) return puntoEntrega;
    if (tipoEntrega === "Local") return "Local Cabassa Rent Car";
    return tipoEntrega;
  }, [tipoEntrega, puntoEntrega]);

  const vehiculosFiltrados = useMemo(() => {
    return vehiculos.filter((v) => {
      const estado = String(v?.estado || "Disponible").toLowerCase();
      if (estado === "mantenimiento") return false;

      if (!soportaLugarEntrega(v, tipoEntrega, puntoEntrega)) return false;

      if (
        fechaRecogida &&
        fechaLlegada &&
        fechaLlegada >= fechaRecogida &&
        tieneChoqueReserva(v?.reservas, fechaRecogida, fechaLlegada)
      ) {
        return false;
      }

      return true;
    });
  }, [vehiculos, tipoEntrega, puntoEntrega, fechaRecogida, fechaLlegada]);

  const irASeccion = (id) => {
    setMenuAbierto(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleBuscar = (e) => {
    e.preventDefault();
    setBusquedaAplicada(true);
    irASeccion("vehiculos-disponibles");
  };

  const handleLimpiar = () => {
    setTipoEntrega("");
    setPuntoEntrega("");
    setFechaRecogida("");
    setFechaLlegada("");
    setBusquedaAplicada(false);
  };

  const opcionesSubLugar =
    tipoEntrega === "Aeropuerto"
      ? AEROPUERTOS_RD
      : tipoEntrega === "Plaza"
      ? PLAZAS_SANTO_DOMINGO
      : [];

  const theme = darkMode
    ? {
        page: "bg-[#050505] text-white",
        header: "border-neutral-800/80 bg-[#050505]",
        hero: "border-neutral-800/80 bg-[#080808]",
        card: "border-neutral-800/90 bg-[#0c0c0c]",
        subCard: "border-neutral-800/80 bg-[#141414]",
        input: "border-neutral-800 bg-[#121212] text-white",
        label: "text-neutral-300",
        muted: "text-neutral-400",
        btnSecondary:
          "border-neutral-800 bg-[#121212] text-neutral-200 hover:border-orange-500/60 hover:text-orange-400",
        dropdown: "border-neutral-800 bg-[#111111] text-white",
      }
    : {
        page: "bg-neutral-100 text-neutral-900",
        header: "border-neutral-200 bg-white shadow-xs",
        hero: "border-neutral-200 bg-neutral-50",
        card: "border-neutral-200 bg-white shadow-xs",
        subCard: "border-neutral-200 bg-neutral-50",
        input: "border-neutral-300 bg-white text-neutral-900",
        label: "text-neutral-700",
        muted: "text-neutral-500",
        btnSecondary:
          "border-neutral-300 bg-neutral-100 text-neutral-800 hover:border-orange-500 hover:text-orange-600",
        dropdown: "border-neutral-200 bg-white text-neutral-900 shadow-lg",
      };

  return (
    <main
      className={`min-h-screen overflow-x-hidden transition-colors duration-200 selection:bg-orange-500 selection:text-black ${theme.page}`}
    >
      {/* ENCABEZADO CON LOGO ORIGINAL Y MENÚ DESPLEGABLE (SIN BOTÓN ADMIN) */}
      <header className={`border-b ${theme.header}`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-orange-500/30 bg-[#111111] p-1.5">
              <img
                src={LOGO_SRC}
                alt="Cabassa Rent Car"
                className="h-full w-full object-contain object-center"
              />
            </div>
            <div>
              <span className="block text-sm font-black tracking-wider uppercase sm:text-base">
                Cabassa Rent Car
              </span>
              <span
                className={`block text-[10px] font-bold tracking-widest uppercase ${theme.muted}`}
              >
                Flota y Reservaciones
              </span>
            </div>
          </Link>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuAbierto((prev) => !prev)}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${theme.btnSecondary}`}
              aria-expanded={menuAbierto}
            >
              {menuAbierto ? (
                <X className="h-3.5 w-3.5 text-orange-500" />
              ) : (
                <Menu className="h-3.5 w-3.5 text-orange-500" />
              )}
              <span>Menú</span>
            </button>

            {menuAbierto && (
              <div
                className={`fixed inset-x-4 top-20 z-50 rounded-2xl border p-1.5 shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-56 ${theme.dropdown}`}
              >
                <button
                  type="button"
                  onClick={alternarTema}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                >
                  {darkMode ? (
                    <>
                      <Sun className="h-4 w-4 shrink-0 text-orange-500" />
                      <span>Modo Claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4 shrink-0 text-orange-500" />
                      <span>Modo Oscuro</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCalculadoraFlotante((prev) => !prev);
                    setMenuAbierto(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                >
                  <Calculator className="h-4 w-4 shrink-0 text-orange-500" />
                  <span>Calculadora</span>
                </button>

                <button
                  type="button"
                  onClick={() => irASeccion("paso-entrega")}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-orange-500" />
                  <span>Lugar de Entrega</span>
                </button>

                <button
                  type="button"
                  onClick={() => irASeccion("vehiculos-disponibles")}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                >
                  <Car className="h-4 w-4 shrink-0 text-orange-500" />
                  <span>Vehículos Disponibles</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* CALCULADORA FLOTANTE */}
      {calculadoraFlotante && (
        <div
          className={`fixed right-3 bottom-3 left-3 z-40 rounded-2xl border p-4 shadow-2xl sm:right-5 sm:bottom-5 sm:left-auto sm:w-72 ${theme.card}`}
        >
          <div className="mb-3 flex items-center justify-between border-b border-neutral-800/30 pb-2">
            <span className="flex items-center gap-1.5 text-xs font-black tracking-wider text-orange-500 uppercase">
              <Calculator className="h-3.5 w-3.5" /> Calculadora
            </span>
            <button
              type="button"
              onClick={() => setCalculadoraFlotante(false)}
              className="rounded-lg p-1 text-neutral-400 hover:text-orange-500"
              aria-label="Cerrar calculadora"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className={`mb-3 rounded-xl border p-3 text-right font-mono ${theme.subCard}`}
          >
            <div className="h-3.5 text-[10px] text-orange-500">
              {calcPrev !== null ? `${calcPrev} ${calcOp || ""}` : ""}
            </div>
            <div className="truncate text-xl font-black">{calcDisplay}</div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              "7",
              "8",
              "9",
              "÷",
              "4",
              "5",
              "6",
              "×",
              "1",
              "2",
              "3",
              "-",
              "C",
              "0",
              ".",
              "+",
            ].map((btn) => {
              const esOp = ["÷", "×", "-", "+"].includes(btn);
              const esClear = btn === "C";
              return (
                <button
                  key={btn}
                  type="button"
                  onClick={() => {
                    if (esClear) handleCalcClear();
                    else if (esOp) handleCalcOp(btn);
                    else handleCalcDigit(btn);
                  }}
                  className={`rounded-xl py-2.5 text-xs font-black transition ${
                    esClear
                      ? "bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white"
                      : esOp
                      ? "bg-orange-500/20 text-orange-500 hover:bg-orange-500 hover:text-black"
                      : `${theme.subCard} hover:border-orange-500`
                  }`}
                >
                  {btn}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleCalcEqual}
              className="col-span-4 mt-1 rounded-xl bg-orange-500 py-2.5 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400"
            >
              = Calcular
            </button>
          </div>
        </div>
      )}

      {/* PASO 1: LUGAR DE ENTREGA (AEROPUERTOS RD / PLAZAS SD / LOCAL) Y FECHAS */}
      <section
        id="paso-entrega"
        className={`border-b px-4 py-7 sm:px-6 sm:py-10 ${theme.hero}`}
      >
        <div className="mx-auto max-w-5xl">
          <div className="mb-5 text-center">
            <span className="inline-block rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-[10px] font-extrabold tracking-wider text-orange-400 uppercase">
              Paso 1 · Lugar de entrega
            </span>
            <h1 className="mt-2.5 text-xl font-black tracking-wider uppercase sm:text-3xl">
              Selecciona dónde recibir tu vehículo
            </h1>
            <p className={`mx-auto mt-1.5 max-w-xl text-xs sm:text-sm ${theme.muted}`}>
              Elige Aeropuerto, Plaza o Local y tus fechas para ver las
              unidades disponibles.
            </p>
          </div>

          {/* BOTONES DE TIPO DE ENTREGA */}
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
            {TIPOS_ENTREGA.map(({ id, label, icon: Icon }) => {
              const activo = tipoEntrega === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => seleccionarTipoEntrega(id)}
                  className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition ${
                    activo
                      ? "border-orange-500 bg-orange-500 text-black"
                      : theme.btnSecondary
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* BARRA DE SELECCIÓN */}
          <form
            onSubmit={handleBuscar}
            className={`space-y-3 rounded-2xl border p-4 ${theme.card}`}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.25fr_1fr_1fr_auto] md:items-end">
              <div>
                <label
                  htmlFor="tipo-entrega-select"
                  className={`mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase ${theme.label}`}
                >
                  <MapPin className="h-3.5 w-3.5 text-orange-500" />
                  <span>Tipo de entrega</span>
                </label>
                <select
                  id="tipo-entrega-select"
                  value={tipoEntrega}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTipoEntrega(val);
                    setPuntoEntrega(
                      val === "Local" ? "Local Cabassa Rent Car" : ""
                    );
                    setBusquedaAplicada(true);
                  }}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-bold outline-none transition focus:border-orange-500 ${theme.input}`}
                >
                  <option value="">Selecciona Aeropuerto, Plaza o Local</option>
                  <option value="Aeropuerto">Aeropuerto (República Dominicana)</option>
                  <option value="Plaza">Plaza Comercial (Santo Domingo)</option>
                  <option value="Local">Local</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="fecha-recogida"
                  className={`mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase ${theme.label}`}
                >
                  <Calendar className="h-3.5 w-3.5 text-orange-500" />
                  <span>Fecha de recogida</span>
                </label>
                <input
                  id="fecha-recogida"
                  type="date"
                  value={fechaRecogida}
                  onChange={(e) => {
                    setFechaRecogida(e.target.value);
                    setBusquedaAplicada(true);
                  }}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-semibold outline-none transition focus:border-orange-500 ${theme.input}`}
                />
              </div>

              <div>
                <label
                  htmlFor="fecha-llegada"
                  className={`mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase ${theme.label}`}
                >
                  <Calendar className="h-3.5 w-3.5 text-orange-500" />
                  <span>Fecha de devolución</span>
                </label>
                <input
                  id="fecha-llegada"
                  type="date"
                  min={fechaRecogida || undefined}
                  value={fechaLlegada}
                  onChange={(e) => {
                    setFechaLlegada(e.target.value);
                    setBusquedaAplicada(true);
                  }}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-semibold outline-none transition focus:border-orange-500 ${theme.input}`}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400 md:flex-initial"
                >
                  <Search className="h-4 w-4" />
                  <span>Ver vehículos</span>
                </button>

                {(tipoEntrega || fechaRecogida || fechaLlegada) && (
                  <button
                    type="button"
                    onClick={handleLimpiar}
                    className={`flex items-center justify-center rounded-xl border p-2.5 transition ${theme.btnSecondary}`}
                    title="Limpiar filtros"
                    aria-label="Limpiar filtros"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* DESPLEGABLE CONDICIONAL: AEROPUERTOS DE RD O PLAZAS DE SANTO DOMINGO */}
            {opcionesSubLugar.length > 0 && (
              <div className="border-t border-neutral-800/40 pt-3">
                <label
                  htmlFor="punto-especifico-select"
                  className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-orange-500 uppercase"
                >
                  {tipoEntrega === "Aeropuerto" ? (
                    <>
                      <Plane className="h-3.5 w-3.5" />
                      <span>Selecciona el Aeropuerto en República Dominicana</span>
                    </>
                  ) : (
                    <>
                      <Building2 className="h-3.5 w-3.5" />
                      <span>Selecciona la Plaza Comercial en Santo Domingo</span>
                    </>
                  )}
                </label>

                <select
                  id="punto-especifico-select"
                  value={puntoEntrega}
                  onChange={(e) => {
                    setPuntoEntrega(e.target.value);
                    setBusquedaAplicada(true);
                  }}
                  className={`w-full rounded-xl border border-orange-500/50 px-3.5 py-2.5 text-xs font-bold outline-none transition focus:border-orange-500 ${theme.input}`}
                >
                  <option value="">
                    {tipoEntrega === "Aeropuerto"
                      ? "— Elige un aeropuerto de República Dominicana —"
                      : "— Elige una plaza comercial de Santo Domingo —"}
                  </option>
                  {opcionesSubLugar.map((lugar) => (
                    <option key={lugar} value={lugar}>
                      {lugar}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </form>
        </div>
      </section>

      {/* PASO 2: VEHÍCULOS DISPONIBLES */}
      <section
        id="vehiculos-disponibles"
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-extrabold tracking-widest text-orange-500 uppercase">
              Paso 2 · Vehículos disponibles
            </span>
            <h2 className="mt-0.5 text-lg font-black tracking-wider uppercase sm:text-xl">
              {lugarEntregaCompleto
                ? `Disponibles — Entrega en ${lugarEntregaCompleto}`
                : "Vehículos disponibles"}
            </h2>
          </div>

          <span
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${theme.card}`}
          >
            {loading
              ? "Cargando..."
              : `${vehiculosFiltrados.length} vehículo${
                  vehiculosFiltrados.length === 1 ? "" : "s"
                }`}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`h-96 animate-pulse rounded-3xl border ${theme.card}`}
              />
            ))}
          </div>
        ) : vehiculosFiltrados.length === 0 ? (
          <div
            className={`rounded-3xl border border-dashed px-6 py-14 text-center ${theme.card}`}
          >
            <p className="text-sm font-bold">
              No hay vehículos disponibles para ese lugar o rango de fechas.
            </p>
            <p className={`mt-1 text-xs ${theme.muted}`}>
              Cambia el punto de entrega o las fechas para ver otras opciones.
            </p>
            <button
              type="button"
              onClick={handleLimpiar}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-black text-black uppercase transition hover:bg-orange-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Ver todos</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {vehiculosFiltrados.map((vehiculo) => (
              <CarCard
                key={vehiculo.id}
                vehiculo={vehiculo}
                lugarEntregaInicial={lugarEntregaCompleto}
                fechaDesdeInicial={fechaRecogida}
                fechaHastaInicial={fechaLlegada}
                abrirAgendaPorDefecto={
                  busquedaAplicada &&
                  Boolean(lugarEntregaCompleto || fechaRecogida)
                }
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}