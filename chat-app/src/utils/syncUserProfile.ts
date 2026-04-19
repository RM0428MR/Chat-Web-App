import {
    doc,
    getDoc,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";

type SyncUserProfileInput = {
    uid: string;
    displayName: string | null | undefined;
    photoUrl: string | null | undefined;
};

const SYNC_FALLBACK_DISPLAY_NAME = "ユーザー";

export const syncUserProfile = async ({
    uid,
    displayName,
    photoUrl,
}: SyncUserProfileInput): Promise<void> => {
    const trimmedName = displayName?.trim() || SYNC_FALLBACK_DISPLAY_NAME;
    const userRef = doc(db, FIRESTORE_PATHS.USERS, uid);
    const publicProfileRef = doc(db, FIRESTORE_PATHS.PUBLIC_PROFILES, uid);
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
