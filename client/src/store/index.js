import { configureStore } from '@reduxjs/toolkit';
import authReducer, { logout } from './authSlice';
import categoryReducer from './categorySlice';
import courseReducer from './courseSlice';
import { setupInterceptors } from '../api/client';

const store = configureStore({
  reducer: {
    auth: authReducer,
    categories: categoryReducer,
    courses: courseReducer,
  },
});

setupInterceptors(store, logout);

export default store;
