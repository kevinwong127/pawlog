/**
 * Temporary shared project. Swap this object when Pawlog moves to its own project.
 * apiKey is the Pawlog web client key, not a model key.
 */
/**
 * Public reCAPTCHA Enterprise site key for App Check on Pawlog Web.
 * This is not a secret model key. The key is limited to kevinwong127.github.io.
 */
export const appCheckSiteKey = '6LcpNEEuAAAAAL16GyOdi2ToSqwIrPhj4jY2GtAD'

export const firebaseConfig = {
  apiKey: 'AIzaSyB9u2m70nkWPGipFb9fCI44UkACYkFyC7c',
  authDomain: 'kevin-455a3.firebaseapp.com',
  projectId: 'kevin-455a3',
  storageBucket: 'kevin-455a3.firebasestorage.app',
  messagingSenderId: '187951631168',
  appId: '1:187951631168:web:e6dad02f43e413ce9008a5',
}

export function sharedConfigured() {
  return firebaseConfig.apiKey.trim().length > 10 && firebaseConfig.projectId.length > 0
}
