const router = require('express').Router();
const course = require('../controllers/courseController');
const material = require('../controllers/materialController');
const assignment = require('../controllers/assignmentController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(protect);

// Courses
router.get('/', course.listCourses);
router.get('/mine', authorize('teacher', 'student'), course.myCourses);
router.post('/', authorize('teacher', 'admin'), course.createCourse);
router.get('/:id', course.getCourse);
router.put('/:id', authorize('teacher', 'admin'), course.updateCourse);
router.delete('/:id', authorize('teacher', 'admin'), course.deleteCourse);

// Materials
router.post('/:id/materials', authorize('teacher', 'admin'), upload.single('file'), material.addMaterial);
router.delete('/:id/materials/:mid', authorize('teacher', 'admin'), material.deleteMaterial);
router.get('/:id/materials/:mid/download', material.downloadMaterial);
router.post('/:id/materials/:mid/complete', authorize('student'), material.toggleComplete);

// Enrollment
router.get('/:id/students', authorize('teacher', 'admin'), course.listStudents);
router.post('/:id/enroll', authorize('student'), course.enroll);
router.delete('/:id/enroll', authorize('student'), course.unenroll);

// Assignments của khóa học
router.get('/:courseId/assignments', assignment.listAssignments);
router.post('/:courseId/assignments', authorize('teacher', 'admin'), assignment.createAssignment);

module.exports = router;
