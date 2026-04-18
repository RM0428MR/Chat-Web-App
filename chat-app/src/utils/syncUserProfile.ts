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
    const publicProfileRef = doc(db, "publicProfiles", uid);
    const existingUser = await getDoc(userRef);
    const nextProfileData = {
        displayName: trimmedName,
        photoUrl: photoUrl ?? null,
        updatedAt: serverTimestamp(),
    };

    if (existingUser.exists()) {
        await updateDoc(userRef, nextProfileData);
        await setDoc(publicProfileRef, nextProfileData, { merge: true });
        return;
    }

    const initialProfileData = {
        displayName: trimmedName,
        photoUrl: photoUrl ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, initialProfileData);
    await setDoc(publicProfileRef, initialProfileData);
};
