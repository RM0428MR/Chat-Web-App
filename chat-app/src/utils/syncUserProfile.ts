import {
    doc,
    DocumentReference,
    getDoc,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";
import { DISPLAY_NAME_MAX_LENGTH } from "../constants/validation";

type SyncUserProfileInput = {
    uid: string;
    displayName: string | null | undefined;
    photoUrl: string | null | undefined;
};

const SYNC_FALLBACK_DISPLAY_NAME = "ユーザー";

// Firestore ルールは `displayName.size() <= DISPLAY_NAME_MAX_LENGTH`
// (Unicode コードポイント数) を強制する。Google 由来の表示名は上限を
// 超えることがあり、そのままだと permission-denied で弾かれるため
// コードポイント単位で切り詰めてから同期する。
const truncateToCodePoints = (value: string, max: number): string =>
    Array.from(value).slice(0, max).join("");

// `/users` と `/publicProfiles` は rule 上それぞれ hasOnly([...]) と
// createdAt の扱いが厳密なので、片方だけ既存・片方だけ不在のケース
// (publicProfiles 同期導入前から居る旧ユーザーなど) に備えて独立に
// 存在チェックし、存在すれば update、不在なら createdAt 付きで create する。
const upsertProfileDoc = async (
    ref: DocumentReference,
    displayName: string,
    photoUrl: string | null,
): Promise<void> => {
    const snap = await getDoc(ref);
    if (snap.exists()) {
        await updateDoc(ref, {
            displayName,
            photoUrl,
            updatedAt: serverTimestamp(),
        });
        return;
    }
    await setDoc(ref, {
        displayName,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
};

export const syncUserProfile = async ({
    uid,
    displayName,
    photoUrl,
}: SyncUserProfileInput): Promise<void> => {
    const rawName = displayName?.trim() || SYNC_FALLBACK_DISPLAY_NAME;
    const trimmedName = truncateToCodePoints(rawName, DISPLAY_NAME_MAX_LENGTH);
    const normalizedPhotoUrl = photoUrl ?? null;
    const userRef = doc(db, FIRESTORE_PATHS.USERS, uid);
    const publicProfileRef = doc(db, FIRESTORE_PATHS.PUBLIC_PROFILES, uid);

    await upsertProfileDoc(userRef, trimmedName, normalizedPhotoUrl);
    await upsertProfileDoc(publicProfileRef, trimmedName, normalizedPhotoUrl);
};
