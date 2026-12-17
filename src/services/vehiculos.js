import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase/config";

const COLECCION_VEHICULOS = "vehiculos";
const COLECCION_SOLICITUDES = "solicitudes_alquiler";

export async function getVehiculos() {
  const snap = await getDocs(collection(db, COLECCION_VEHICULOS));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function addVehiculo(vehiculo) {
  const docRef = await addDoc(collection(db, COLECCION_VEHICULOS), {
    ...vehiculo,
    creadoEn: new Date().toISOString(),
  });
  return { id: docRef.id, ...vehiculo };
}

export async function updateVehiculo(id, cambios) {
  if (!id) return null;
  const ref = doc(db, COLECCION_VEHICULOS, id);
  await updateDoc(ref, cambios);
  return { id, ...cambios };
}

export async function deleteVehiculo(id) {
  if (!id) return false;
  await deleteDoc(doc(db, COLECCION_VEHICULOS, id));
  return true;
}

export async function crearSolicitudAlquiler(solicitud) {
  const payload = {
    vehiculoId: solicitud?.vehiculoId || null,
    marca: solicitud?.marca || "",
    modelo: solicitud?.modelo || "",
    año: solicitud?.año || "",
    precioDiario: Number(solicitud?.precioDiario) || 0,
    desde: solicitud?.desde || "",
    hasta: solicitud?.hasta || "",
    habilDesde: solicitud?.habilDesde || "",
    dias: Number(solicitud?.dias) || 0,
    monto: Number(solicitud?.monto) || 0,
    lugarEntrega: solicitud?.lugarEntrega || "",
    estado: solicitud?.estado || "Pendiente",
    creadoEn: solicitud?.creadoEn || new Date().toISOString(),
    timestamp: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, COLECCION_SOLICITUDES), payload);
  return { id: docRef.id, ...payload };
}

export async function getSolicitudesAlquiler() {
  try {
    const q = query(
      collection(db, COLECCION_SOLICITUDES),
      orderBy("creadoEn", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    const snap = await getDocs(collection(db, COLECCION_SOLICITUDES));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
}

export async function eliminarSolicitudAlquiler(id) {
  if (!id) return false;
  await deleteDoc(doc(db, COLECCION_SOLICITUDES, id));
  return true;
}