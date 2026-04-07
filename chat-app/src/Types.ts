import { Timestamp } from "firebase/firestore";

export interface AuthUser {
    uid: string;
    photo: string | null;
    email: string | null;
    displayName: string | null;
}

export interface UserState {
    user: AuthUser | null;
}

export interface ChannelState {
    channelId: string | null;
    channelName: string | null;
}

export interface ChannelDocument {
    id: string;
    channelName: string;
}

export interface MessageDocument {
    id: string;
    timestamp: Timestamp | null;
    message: string;
    user: AuthUser | null;
}
