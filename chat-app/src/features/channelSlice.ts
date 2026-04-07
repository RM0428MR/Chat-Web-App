import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ChannelState } from "../Types";

interface ChannelPayload {
    channelId: string;
    channelName: string;
}

const initialState: ChannelState = {
    channelId: null,
    channelName: null,
};

export const channelSlice = createSlice({
    name: "channel", 
    initialState,
    reducers: {
        setChannelInfo: (state, action: PayloadAction<ChannelPayload>) => {
            state.channelId = action.payload.channelId;
            state.channelName = action.payload.channelName;
        },
    },
});

export const { setChannelInfo } = channelSlice.actions;
export default channelSlice.reducer;
