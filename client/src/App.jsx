import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { fetchMe } from './store/authSlice';
import Login from './pages/Login';
import Register from './pages/Register';
import CourseList from './pages/CourseList';
import MyCourses from './pages/MyCourses';
import CourseDetail from './pages/CourseDetail';
import GradeSubmissions from './pages/GradeSubmissions';
import MyGrades from './pages/MyGrades';
import AdminUsers from './pages/admin/AdminUsers';
import AdminCategories from './pages/admin/AdminCategories';
import NotFound from './pages/NotFound';
import Chat from './pages/Chat';
import Calendar from './pages/Calendar';
import MeetingRoom from './pages/MeetingRoom';
import CallRoom from './pages/CallRoom';
import Search from './pages/Search';
import Profile from './pages/Profile';
import JoinClass from './pages/JoinClass';
import Home from './pages/Home';
import Assignments from './pages/Assignments';
import Notifications from './pages/Notifications';
import RealtimeBridge from './realtime/RealtimeBridge';
import Toaster from './components/Toaster';

export default function App() {
  const dispatch = useDispatch();
  const token = useSelector((s) => s.auth.token);
  const user = useSelector((s) => s.auth.user);

  // Đồng bộ lại thông tin người dùng (vai trò, trạng thái khóa) khi mở app
  useEffect(() => {
    if (token) dispatch(fetchMe());
  }, [token, dispatch]);

  const routes = (
        <Routes>
          <Route path="/" element={<Navigate to={token ? '/home' : '/login'} replace />} />
          <Route path="/login" element={token ? <Navigate to="/home" replace /> : <Login />} />
          <Route path="/register" element={token ? <Navigate to="/home" replace /> : <Register />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/home" element={<Home />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/courses" element={<CourseList />} />
            <Route path="/courses/:id" element={<CourseDetail />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/meetings/:id" element={<MeetingRoom />} />
            <Route path="/calls/:id" element={<CallRoom />} />
            <Route path="/search" element={<Search />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/join/:code" element={<JoinClass />} />
          </Route>
          <Route element={<ProtectedRoute roles={['teacher', 'student']} />}>
            <Route path="/my-courses" element={<MyCourses />} />
            <Route path="/assignments" element={<Assignments />} />
          </Route>
          <Route element={<ProtectedRoute roles={['student']} />}>
            <Route path="/grades" element={<MyGrades />} />
          </Route>
          <Route element={<ProtectedRoute roles={['teacher', 'admin']} />}>
            <Route path="/assignments/:id/grade" element={<GradeSubmissions />} />
          </Route>
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/categories" element={<AdminCategories />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
  );

  return (
    <>
      {token && <RealtimeBridge />}
      <Toaster />
      {token && user ? <AppShell user={user}>{routes}</AppShell> : <main className="min-h-screen">{routes}</main>}
    </>
  );
}
