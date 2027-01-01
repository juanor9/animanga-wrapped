import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  uploads: [],
};

const UserSlice = createSlice({
  name: 'uploads',
  initialState,
  reducers: {
    newUser: (state, action) => {
      state.uploads = [...state.uploads, action.payload];
    },
  },
  extraReducers: (builder) => {
    // Action type as a string: importing the thunk would close an import cycle with the store
    builder.addCase('uploads/uploadImage/fulfilled', (state, action) => {
      if (action.payload) {
        state.user = action.payload;
      }
    });
  },
});

export const { newUser } = UserSlice.actions;

export default UserSlice.reducer;
