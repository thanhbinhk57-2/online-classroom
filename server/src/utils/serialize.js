// Chuẩn hóa dữ liệu trả về: ẩn tên file lưu trên đĩa, thay bằng URL tải có kiểm tra quyền

const serializeMaterial = (courseId, m) => {
  const obj = typeof m.toObject === 'function' ? m.toObject() : { ...m };
  const { file, ...rest } = obj;
  if (obj.type === 'pdf') rest.url = `/api/courses/${courseId}/materials/${obj._id}/download`;
  return rest;
};

const serializeSubmission = (s) => {
  if (!s) return null;
  const obj = typeof s.toObject === 'function' ? s.toObject() : { ...s };
  const { file, __v, ...rest } = obj;
  rest.fileUrl = file ? `/api/submissions/${obj._id}/file` : null;
  return rest;
};

module.exports = { serializeMaterial, serializeSubmission };
