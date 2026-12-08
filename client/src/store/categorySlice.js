import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api, { errorMessage } from '../api/client';

const thunk = (type, fn) =>
  createAsyncThunk(type, async (arg, { rejectWithValue }) => {
    try {
      return await fn(arg);
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  });

export const fetchCategories = thunk('categories/fetch', async () => (await api.get('/categories')).data);
export const createCategory = thunk('categories/create', async (body) => (await api.post('/categories', body)).data);
export const updateCategory = thunk('categories/update', async ({ id, ...body }) => (await api.put(`/categories/${id}`, body)).data);
export const deleteCategory = thunk('categories/delete', async (id) => {
  await api.delete(`/categories/${id}`);
  return id;
});

const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'vi'));

const categorySlice = createSlice({
  name: 'categories',
  initialState: { items: [], loaded: false, loading: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCategories.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCategories.fulfilled, (state, { payload }) => {
        state.items = payload;
        state.loading = false;
        state.loaded = true;
        state.error = null;
      })
      .addCase(fetchCategories.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload;
      })
      .addCase(createCategory.fulfilled, (state, { payload }) => {
        state.items = sortByName([...state.items, payload]);
      })
      .addCase(updateCategory.fulfilled, (state, { payload }) => {
        state.items = sortByName(state.items.map((c) => (c._id === payload._id ? payload : c)));
      })
      .addCase(deleteCategory.fulfilled, (state, { payload }) => {
        state.items = state.items.filter((c) => c._id !== payload);
      });
  },
});

export default categorySlice.reducer;
