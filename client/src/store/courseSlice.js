import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api, { errorMessage } from '../api/client';
import { logout } from './authSlice';

export const fetchOpenCourses = createAsyncThunk('courses/fetchOpen', async (params, { rejectWithValue }) => {
  try {
    return (await api.get('/courses', { params })).data;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

export const fetchMyCourses = createAsyncThunk('courses/fetchMine', async (_, { rejectWithValue }) => {
  try {
    return (await api.get('/courses/mine')).data;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

const listState = () => ({ items: [], loading: false, error: null });

const courseSlice = createSlice({
  name: 'courses',
  initialState: { open: listState(), mine: listState() },
  reducers: {},
  extraReducers: (builder) => {
    [
      [fetchOpenCourses, 'open'],
      [fetchMyCourses, 'mine'],
    ].forEach(([thunk, key]) => {
      builder
        .addCase(thunk.pending, (state) => {
          state[key].loading = true;
          state[key].error = null;
        })
        .addCase(thunk.fulfilled, (state, { payload }) => {
          state[key].loading = false;
          state[key].items = payload;
        })
        .addCase(thunk.rejected, (state, { payload }) => {
          state[key].loading = false;
          state[key].error = payload;
        });
    });
    builder.addCase(logout, () => ({ open: listState(), mine: listState() }));
  },
});

export default courseSlice.reducer;
