import { db } from "../lib/firebase";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";

const COLLECTION_NAME = "vehiculos";

export async function getVehiculos() {
  const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
  return querySnapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
}

export async function addVehiculo(vehiculoData) {
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    marca: vehiculoData.marca?.trim() || "",
    modelo: vehiculoData.modelo?.trim() || "",
    año: Number(vehiculoData.año) || new Date().getFullYear(),
    categoría: vehiculoData.categoría || "Sedán",
    transmisión: vehiculoData.transmisión || "Automática",
    combustible: vehiculoData.combustible || "Gasolina",
    pasajeros: Number(vehiculoData.pasajeros) || 5,
    precioDiario: Number(vehiculoData.precioDiario) || 50,
    estado: vehiculoData.estado || "Disponible",
    imagenUrl: vehiculoData.imagenUrl || "",
    imagenes: Array.isArray(vehiculoData.imagenes) ? vehiculoData.imagenes : [],
    reservas: Array.isArray(vehiculoData.reservas) ? vehiculoData.reservas : [],
    createdAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateVehiculo(id, vehiculoData) {
  const docRef = doc(db, COLLECTION_NAME, id);
  const dataToUpdate = { ...vehiculoData };

  if (dataToUpdate.año) dataToUpdate.año = Number(dataToUpdate.año);
  if (dataToUpdate.pasajeros) dataToUpdate.pasajeros = Number(dataToUpdate.pasajeros);
  if (dataToUpdate.precioDiario) dataToUpdate.precioDiario = Number(dataToUpdate.precioDiario);

  await updateDoc(docRef, dataToUpdate);
}

export async function updateEstadoVehiculo(id, nuevoEstado) {
  const docRef = doc(db, COLLECTION_NAME, id);
  await updateDoc(docRef, {
    estado: nuevoEstado,
  });
}

export async function deleteVehiculo(id) {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
}