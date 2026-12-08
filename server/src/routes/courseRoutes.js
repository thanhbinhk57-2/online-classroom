const router = require('express').Router();
const course = require('../controllers/courseController');
const material = require('../controllers/materialController');
const assignment = require('../controllers/assignmentController');
const post = require('../controllers/postController');
const meeting = require('../controllers/meetingController');
const channel = require('../controllers/channelController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(protect);

// Courses
router.get('/', course.listCourses);
router.get('/mine', authorize('teacher', 'student'), course.myCourses);
router.get('/mine/requests', authorize('student'), course.myRequests);
router.post('/join', authorize('student'), course.joinByCode);
router.get('/join/:code', course.previewByCode);
router.post('/', authorize('teacher', 'admin'), course.createCourse);
router.get('/:id', course.getCourse);
router.put('/:id', authorize('teacher', 'admin'), course.updateCourse);
router.delete('/:id', authorize('teacher', 'admin'), course.deleteCourse);
router.post('/:id/code', authorize('teacher', 'admin'), course.resetCode);
router.get('/:id/files', course.listFiles);
router.get('/:id/grades/export', authorize('teacher', 'admin'), course.exportGrades);

// Materials
router.post('/:id/materials', authorize('teacher', 'admin'), upload.single('file'), material.addMaterial);
router.delete('/:id/materials/:mid', authorize('teacher', 'admin'), material.deleteMaterial);
router.get('/:id/materials/:mid/download', material.downloadMaterial);
router.post('/:id/materials/:mid/complete', authorize('student'), material.toggleComplete);

// Enrollment
router.get('/:id/students', authorize('teacher', 'admin'), course.listStudents);
router.get('/:id/members', course.listMembers);
router.post('/:id/enroll', authorize('student'), course.enroll);
router.delete('/:id/enroll', authorize('student'), course.unenroll);
router.get('/:id/candidates', authorize('teacher', 'admin'), course.searchCandidates);
router.post('/:id/members', authorize('teacher', 'admin'), course.addMembers);
router.delete('/:id/members/:userId', authorize('teacher', 'admin'), course.removeMember);
router.delete('/:id/request', authorize('student'), course.cancelRequest);
router.get('/:id/requests', authorize('teacher', 'admin'), course.listRequests);
router.post('/:id/requests/:userId', authorize('teacher', 'admin'), course.approveRequest);
router.delete('/:id/requests/:userId', authorize('teacher', 'admin'), course.rejectRequest);

// Assignments của khóa học
router.get('/:courseId/assignments', assignment.listAssignments);
router.post('/:courseId/assignments', authorize('teacher', 'admin'), assignment.createAssignment);

// Kênh của lớp
router.get('/:courseId/channels', channel.listChannels);
router.post('/:courseId/channels', authorize('teacher', 'admin'), channel.createChannel);

// Bảng tin của khóa học
router.get('/:courseId/posts', post.listPosts);
router.post('/:courseId/posts', upload.single('file'), post.createPost);

// Buổi họp trực tuyến
router.get('/:courseId/meetings', meeting.listMeetings);
router.post('/:courseId/meetings', authorize('teacher', 'admin'), meeting.createMeeting);

module.exports = router;
