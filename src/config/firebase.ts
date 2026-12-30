import type { FirebaseOptions } from 'firebase/app'

/**
 * Web app settings from the Firebase console (docs/SETUP.md, step 5).
 * These values are public by design: firestore.rules protects the data, not this file.
 * Set to null to offer only the demo.
 * Temporary: this project belongs to the developer's account (docs/TASKS.md, D1).
 */
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyCyqJ6h7DU3Ix6AwYfSeNX1tODn45b06w4',
  authDomain: 'madrasa-os.firebaseapp.com',
  projectId: 'madrasa-os',
  messagingSenderId: '52412615759',
  appId: '1:52412615759:web:775aa17158cfcf4b032e3a',
}
