/**
 * Temporary shared project. Swap this object when Pawlog moves to its own project.
 * apiKey is the Pawlog web client key, not a model key. Leave it empty until that key is pasted here.
 */
export const firebaseConfig = {
  apiKey: '',
  authDomain: 'kevin-455a3.firebaseapp.com',
  projectId: 'kevin-455a3',
  storageBucket: 'kevin-455a3.firebasestorage.app',
  messagingSenderId: '187951631168',
  appId: '1:187951631168:web:e6dad02f43e413ce9008a5',
}

export function sharedConfigured() {
  return firebaseConfig.apiKey.trim().length > 10 && firebaseConfig.projectId.length > 0
}
