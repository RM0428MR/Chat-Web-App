import {
    doc,
    getDoc,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";

type SyncUserProfileInput = {
    uid: string;
    displayName: string | null | undefined;
    photoUrl: string | null | undefined;
};

const FALLBACK_DISPLAY_NAME = "ユーザー";

export const syncUserProfile = async ({
    uid,
    displayName,
    photoUrl,
}: SyncUserProfileInput): Promise<void> => {
    const trimmedName = displayName?.trim() || FALLBACK_DISPLAY_NAME;
    const userRef = doc(db, "users", uid);
    const existingUser = await getDoc(userRef);

    if (existingUser.exists()) {
        await updateDoc(userRef, {
            displayName: trimmedName,
            photoUrl: photoUrl ?? null,
            updatedAt: serverTimestamp(),
        });
        return;
    }

    await setDoc(userRef, {
        displayName: trimmedName,
        photoUrl: photoUrl ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
};
