import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

async function clearDb() {
  const querySnapshot = await getDocs(collection(db, "tracks"));
  const deletePromises = [];
  querySnapshot.forEach((doc) => {
    deletePromises.push(deleteDoc(doc.ref));
  });
  await Promise.all(deletePromises);
  console.log(`Deleted ${deletePromises.length} tracks.`);
  process.exit(0);
}

clearDb();
