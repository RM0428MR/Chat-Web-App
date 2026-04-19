import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ChannelState } from "../Types";

type ChannelPayload = {
    channelId: string | null;
};

const initialState: ChannelState = {
    channelId: null,
};

export const channelSlice = createSlice({
    name: "channel", 
    initialState,
    reducers: {
        setChannelInfo: (state, action: PayloadAction<ChannelPayload>) => {
            state.channelId = action.payload.channelId;
        },
    },
});

export const { setChannelInfo } = channelSlice.actions;
export const channelReducer = channelSlice.reducer;
