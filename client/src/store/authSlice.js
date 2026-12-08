import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api, { errorMessage } from '../api/client';

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user')) || null;
  } catch {
    return null;
  }
};

const persist = ({ token, user }) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
};

export const login = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/auth/login', credentials);
    return data;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

export const register = createAsyncThunk('auth/register', async (payload, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/auth/register', payload);
    return data;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

export const fetchMe = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/auth/me');
    return data.user;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: readUser(),
    token: localStorage.getItem('token'),
    loading: false,
    error: null,
  },
  reducers: {
    logout(state) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      state.user = null;
      state.token = null;
    },
    clearAuthError(state) {
      state.error = null;
    },
    // Cập nhật người dùng hiện tại (sửa hồ sơ, đổi trạng thái; đổi mật khẩu thì kèm token mới)
    userChanged(state, { payload }) {
      if (!state.user) return;
      const { token, ...user } = payload;
      state.user = { ...state.user, ...user };
      localStorage.setItem('user', JSON.stringify(state.user));
      if (token) {
        state.token = token;
        localStorage.setItem('token', token);
      }
    },
  },
  extraReducers: (builder) => {
    const pending = (state) => {
      state.loading = true;
      state.error = null;
    };
    const fulfilled = (state, { payload }) => {
      persist(payload);
      state.loading = false;
      state.token = payload.token;
      state.user = payload.user;
    };
    const rejected = (state, { payload }) => {
      state.loading = false;
      state.error = payload;
    };
    builder
      .addCase(login.pending, pending)
      .addCase(login.fulfilled, fulfilled)
      .addCase(login.rejected, rejected)
      .addCase(register.pending, pending)
      .addCase(register.fulfilled, fulfilled)
      .addCase(register.rejected, rejected)
      .addCase(fetchMe.fulfilled, (state, { payload }) => {
        state.user = payload;
        localStorage.setItem('user', JSON.stringify(payload));
      });
  },
});

export const { logout, clearAuthError, userChanged } = authSlice.actions;
export default authSlice.reducer;
