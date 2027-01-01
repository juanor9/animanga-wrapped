import { createAsyncThunk } from '@reduxjs/toolkit';
import authFetch from '../../../../lib/authFetch';

export const getUserProfile = createAsyncThunk('users/getUser', async (_, thunkAPI) => {
  try {
    const res = await authFetch('/api/user/profile');
    const result = await res.json();

    if (!res.ok) {
      return thunkAPI.rejectWithValue({ status: res.status, error: result.error });
    }
    // listUsername is the folder name the story cards upload to
    return { ...result.user, listUsername: result.user.anilistUsername };
  } catch (error) {
    return thunkAPI.rejectWithValue({ error: error.message });
  }
});
