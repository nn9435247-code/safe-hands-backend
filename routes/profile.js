const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const authMiddleware = require('../middleware/auth');
const upload = require('../middleware/upload');

// Helper: رفع ملف على Supabase Storage
const uploadToSupabase = async (file, folder) => {
  const fileName = `${folder}/${Date.now()}_${file.originalname.replace(/\s/g, '_')}`;
  const { error } = await supabase.storage
    .from('safe-hands-files')
    .upload(fileName, file.buffer, { contentType: file.mimetype });

  if (error) throw new Error('فشل رفع الملف');

  const { data } = supabase.storage
    .from('safe-hands-files')
    .getPublicUrl(fileName);

  return data.publicUrl;
};

// جلب بياناتي
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const { data: profile } = await supabase
      .from('caregiver_profiles')
      .select('*, qualifications(*), services(*)')
      .eq('user_id', req.user.id)
      .single();

    res.json({
      success: true,
      user: {
        id: req.user.id,
        full_name: req.user.full_name,
        email: req.user.email,
        role: req.user.role,
        profile_picture: req.user.profile_picture
      },
      profile: profile || null
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
});

// تحديث النبذة
router.put('/update', authMiddleware, async (req, res) => {
  try {
    const { bio, specialization, years_experience } = req.body;

    const { data, error } = await supabase
      .from('caregiver_profiles')
      .upsert({
        user_id: req.user.id,
        bio,
        specialization,
        years_experience: years_experience ? parseInt(years_experience) : null,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' })
      .select()
      .single();

    if (error) {
      return res.status(500).json({ success: false, message: 'خطأ في التحديث' });
    }

    res.json({ success: true, message: 'تم حفظ التعديلات', profile: data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
});

// إضافة مؤهل
router.post('/qualifications', authMiddleware, async (req, res) => {
  try {
    const { title } = req.body;
    const { data, error } = await supabase
      .from('qualifications')
      .insert([{ user_id: req.user.id, title }])
      .select()
      .single();

    if (error) return res.status(500).json({ success: false, message: 'خطأ في الإضافة' });
    res.status(201).json({ success: true, message: 'تم إضافة المؤهل', qualification: data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
});

// إضافة خدمة
router.post('/services', authMiddleware, async (req, res) => {
  try {
    const { title } = req.body;
    const { data, error } = await supabase
      .from('services')
      .insert([{ user_id: req.user.id, title }])
      .select()
      .single();

    if (error) return res.status(500).json({ success: false, message: 'خطأ في الإضافة' });
    res.status(201).json({ success: true, message: 'تم إضافة الخدمة', service: data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
});

// رفع المستندات
router.post('/upload-documents', authMiddleware,
  upload.fields([
    { name: 'id_card_front', maxCount: 1 },
    { name: 'id_card_back', maxCount: 1 },
    { name: 'criminal_record', maxCount: 1 },
    { name: 'intro_video', maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const files = req.files;
      const updateData = {};

      if (files.id_card_front) updateData.id_card_front_url = await uploadToSupabase(files.id_card_front[0], 'id-cards');
      if (files.id_card_back) updateData.id_card_back_url = await uploadToSupabase(files.id_card_back[0], 'id-cards');
      if (files.criminal_record) updateData.criminal_record_url = await uploadToSupabase(files.criminal_record[0], 'documents');
      if (files.intro_video) updateData.intro_video_url = await uploadToSupabase(files.intro_video[0], 'videos');

      await supabase
        .from('caregiver_profiles')
        .upsert({ user_id: req.user.id, ...updateData }, { onConflict: 'user_id' });

      res.json({ success: true, message: 'تم رفع المستندات بنجاح' });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

module.exports = router;