const Category = require('../models/Category');
const Course = require('../models/Course');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');

exports.listCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ name: 1 }).collation({ locale: 'vi' });
  res.json(categories);
});

exports.createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !String(name).trim()) throw httpError(400, 'Vui lòng nhập tên danh mục');
  const category = await Category.create({ name, description });
  res.status(201).json(category);
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw httpError(404, 'Không tìm thấy danh mục');
  const { name, description } = req.body;
  if (name !== undefined) {
    if (!String(name).trim()) throw httpError(400, 'Tên danh mục không được để trống');
    category.name = name;
  }
  if (description !== undefined) category.description = description;
  await category.save();
  res.json(category);
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw httpError(404, 'Không tìm thấy danh mục');
  if (await Course.exists({ category: category._id })) {
    throw httpError(409, 'Danh mục đang có khóa học, không thể xóa');
  }
  await category.deleteOne();
  res.json({ message: 'Đã xóa danh mục' });
});
