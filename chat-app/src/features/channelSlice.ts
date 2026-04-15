import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ChannelState } from "../Types";

interface ChannelPayload {
    channelId: string;
    channelName: string;
    isDM?: boolean;
}

const initialState: ChannelState = {
    channelId: null,
    channelName: null,
    isDM: false,
};

export const channelSlice = createSlice({
    name: "channel", 
    initialState,
    reducers: {
        setChannelInfo: (state, action: PayloadAction<ChannelPayload>) => {
            state.channelId = action.payload.channelId;
            state.channelName = action.payload.channelName;
            state.isDM = action.payload.isDM ?? false;
        },
    },
});

export const { setChannelInfo } = channelSlice.actions;
export default channelSlice.reducer;
