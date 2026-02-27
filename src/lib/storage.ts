import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "@/lib/firebase/client";

/**
 * Upload a file to Firebase Storage and return the public download URL.
 *
 * @param file  - The File (or Blob) to upload
 * @param path  - The storage path, e.g. "projects/<id>/logo.png"
 * @returns       The public download URL for the uploaded file
 */
export async function uploadFile(file: File, path: string): Promise<string> {
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  return getDownloadURL(snapshot.ref);
}
