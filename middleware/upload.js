const multer = require('multer');
const path = require('path');

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedImages = /jpeg|jpg|png|webp/;
  const allowedVideos = /mp4|mov|avi|webm/;
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');

  if (file.fieldname === 'intro_video') {
    if (allowedVideos.test(ext)) {
      cb(null, true);
    } else {
      cb(new Error('الفيديو يجب أن يكون mp4 أو mov'), false);
    }
  } else {
    if (allowedImages.test(ext)) {
      cb(null, true);
    } else {
      cb(new Error('الصورة يجب أن تكون jpeg أو png'), false);
    }
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }
});

module.exports = upload;