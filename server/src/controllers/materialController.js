const Enrollment = require('../models/Enrollment');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { removeFile, sendStoredFile } = require('../utils/files');
const { computeProgress } = require('../utils/progress');
const { serializeMaterial } = require('../utils/serialize');
const { getCourseOr404, assertManage, assertCanView, requireEnrollment } = require('../utils/access');

const getMaterialOr404 = (course, mid) => {
  const material = course.materials.id(mid);
  if (!material) throw httpError(404, 'Không tìm thấy tài liệu');
  return material;
};

// POST /api/courses/:id/materials  (multipart/form-data: title, type, url | content | file)
exports.addMaterial = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);

  const { title, type, url, content } = req.body;
  if (!title || !String(title).trim()) throw httpError(400, 'Vui lòng nhập tiêu đề tài liệu');

  const material = { title, type };
  if (type === 'pdf') {
    if (!req.file) throw httpError(400, 'Vui lòng chọn file tài liệu');
    material.file = req.file.filename;
    material.fileName = req.file.originalname;
    material.fileSize = req.file.size;
  } else if (type === 'video') {
    if (!url || !/^https?:\/\/\S+$/i.test(String(url).trim())) throw httpError(400, 'Link video không hợp lệ (cần bắt đầu bằng http/https)');
    material.url = String(url).trim();
  } else if (type === 'text') {
    if (!content || !String(content).trim()) throw httpError(400, 'Vui lòng nhập nội dung bài đọc');
    material.content = content;
  } else {
    throw httpError(400, 'Loại tài liệu không hợp lệ (pdf, video, text)');
  }
  // file gửi kèm nhưng không dùng tới
  if (type !== 'pdf' && req.file) removeFile(req.file.filename);

  course.materials.push(material);
  await course.save();
  res.status(201).json(serializeMaterial(course._id, course.materials[course.materials.length - 1]));
});

// DELETE /api/courses/:id/materials/:mid
exports.deleteMaterial = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  const material = getMaterialOr404(course, req.params.mid);

  removeFile(material.file);
  material.deleteOne();
  await course.save();
  await Enrollment.updateMany({ course: course._id }, { $pull: { completedMaterials: material._id } });
  res.json({ message: 'Đã xóa tài liệu' });
});

// GET /api/courses/:id/materials/:mid/download — chỉ chủ khóa/admin/SV đã ghi danh
exports.downloadMaterial = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  await assertCanView(course, req.user);
  const material = getMaterialOr404(course, req.params.mid);
  if (material.type !== 'pdf') throw httpError(400, 'Tài liệu này không có file đính kèm');
  sendStoredFile(res, material.file, material.fileName);
});

// POST /api/courses/:id/materials/:mid/complete — đánh dấu / bỏ đánh dấu đã học
exports.toggleComplete = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  const enrollment = await requireEnrollment(course, req.user);
  const material = getMaterialOr404(course, req.params.mid);

  const idx = enrollment.completedMaterials.findIndex((id) => String(id) === String(material._id));
  if (idx >= 0) enrollment.completedMaterials.splice(idx, 1);
  else enrollment.completedMaterials.push(material._id);
  await enrollment.save();

  res.json({
    completed: idx < 0,
    completedMaterials: enrollment.completedMaterials,
    progress: await computeProgress(course, req.user._id, enrollment.completedMaterials),
  });
});
