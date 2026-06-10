import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage, auth } from './firebase.js';
import { updateUserProfile } from './db.js';
import { updateProfile } from 'firebase/auth';

// Upload user profile photo ref and bind to profile
export async function uploadProfilePhoto(file) {
  const user = auth.currentUser;
  if (!user) throw new Error("Credentials missing.");

  // Clean filename path construction
  const extension = file.name.split('.').pop() || 'jpg';
  const fileRef = ref(storage, `avatars/${user.uid}/${Date.now()}.${extension}`);

  try {
    const uploadResult = await uploadBytes(fileRef, file);
    const downloadURL = await getDownloadURL(uploadResult.ref);

    // Update in standard Auth profile session
    await updateProfile(user, { photoURL: downloadURL });

    // Update matching Firestore configuration
    await updateUserProfile(user.uid, { photoURL: downloadURL });

    return downloadURL;
  } catch (error) {
    console.error("Firebase Storage Upload failed:", error);
    throw new Error("Could not save photo. Ensure file is under 5MB.");
  }
}
