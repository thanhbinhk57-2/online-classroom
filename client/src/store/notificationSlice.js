import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../api/client';
import { logout } from './authSlice';

export const fetchNotifications = createAsyncThunk('notifications/fetch', async ({ before } = {}) => {
  const { data } = await api.get('/notifications', { params: { before, limit: 20 } });
  return { ...data, append: Boolean(before) };
});

export const markNotificationRead = createAsyncThunk('notifications/read', async (id) => {
  await api.patch(`/notifications/${id}/read`);
  return id;
});

export const markAllNotificationsRead = createAsyncThunk('notifications/readAll', async () => {
  await api.post('/notifications/read-all');
});

export const fetchChatUnread = createAsyncThunk('notifications/chatUnread', async () => {
  const { data } = await api.get('/chat/unread');
  return data.unread;
});

const initialState = { items: [], unread: 0, hasMore: false, loaded: false, chatUnread: 0 };

const slice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    notificationReceived(state, { payload }) {
      if (state.items.some((n) => n._id === payload._id)) return;
      state.items.unshift(payload);
      if (!payload.read) state.unread += 1;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchNotifications.fulfilled, (state, { payload }) => {
      state.items = payload.append ? [...state.items, ...payload.items] : payload.items;
      state.unread = payload.unread;
      state.hasMore = payload.hasMore;
      state.loaded = true;
    })
      .addCase(markNotificationRead.fulfilled, (state, { payload }) => {
        const n = state.items.find((x) => x._id === payload);
        if (n && !n.read) {
          n.read = true;
          state.unread = Math.max(0, state.unread - 1);
        }
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        state.items.forEach((n) => { n.read = true; });
        state.unread = 0;
      })
      .addCase(fetchChatUnread.fulfilled, (state, { payload }) => {
        state.chatUnread = payload;
      })
      .addCase(logout, () => initialState);
  },
});

export const { notificationReceived } = slice.actions;
export default slice.reducer;
