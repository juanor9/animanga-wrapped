import { createSlice } from '@reduxjs/toolkit';
const initialState = {
  user: {},
  accessToken: null,
  refreshToken: null,
  // False until the stored session has been read on the client.
  isSessionRestored: false,
};

const UserSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    restoreSession: (state, action) => {
      if (!state.accessToken) {
        state.accessToken = action.payload.accessToken;
        state.refreshToken = action.payload.refreshToken;
      }
      state.isSessionRestored = true;
    },
    setTokens: (state, action) => {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
    },
    setAccessToken: (state, action) => {
      state.accessToken = action.payload;
    },
    logout: (state) => {
      state.user = {};
      state.accessToken = null;
      state.refreshToken = null;
    },
    newUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
    },
  },
  extraReducers: (builder) => {
    // builder.addCase(createuser.fulfilled, (state, action) => {
    //   state.user = action.payload;
    // });
    builder.addCase('users/getUser/fulfilled', (state, action) => {
      state.user = action.payload;
    });
    // builder.addCase(getLibrariesByFilter.fulfilled, (state, action) => {
    //   state.user = action.payload;
    // });
  },
});

export const { restoreSession, setTokens, setAccessToken, logout, newUser } = UserSlice.actions;

export default UserSlice.reducer;
