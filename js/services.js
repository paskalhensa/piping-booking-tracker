import { db, collection, addDoc, getDocs, updateDoc, doc, deleteDoc } from './firebase.js';
import { state } from './store.js';

export async function loadBookings() {
  const empty = { hotel: [], mobil: [], registrasi: [], tiket: [] };
  const snapshot = await getDocs(collection(db, "bookings"));
  snapshot.forEach(docSnap => {
    const data = docSnap.data();
    data.id = docSnap.id;
    if (empty[data.type]) empty[data.type].push(data);
  });
  state.bookings = empty;
}

export async function createBooking(data) {
  data.createdAt = Date.now(); // used to order cards newest-added first
  const docRef = await addDoc(collection(db, "bookings"), data);
  data.id = docRef.id;
  state.bookings[data.type].push(data);
}

export function updateBooking(id, data) {
  return updateDoc(doc(db, "bookings", id), data);
}

export function removeBooking(id) {
  return deleteDoc(doc(db, "bookings", id));
}

export function findBookingById(id) {
  for (const arr of Object.values(state.bookings)) {
    const b = arr.find(x => x.id === id);
    if (b) return b;
  }
  return null;
}
