import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import Document from '../models/Document.js';

const router = express.Router();

const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname)); 
  }
});

const upload = multer({ storage });

// --- API 1: Upload Document (Shared With) ---
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { title, uploadedBy, sharedWith } = req.body; // sharedWith receive kiya
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const newDoc = new Document({
      title: title || req.file.originalname,
      fileName: req.file.filename,
      fileUrl: `/uploads/${req.file.filename}`,
      uploadedBy: uploadedBy,
      sharedWith: sharedWith || null // Agar kisi ko select nahi kiya tou null
    });

    await newDoc.save();
    res.status(201).json({ message: 'Uploaded', document: newDoc });
  } catch (error) {
    res.status(500).json({ error: 'Server error during upload' });
  }
});

// --- API 2: Get Private Documents ---
router.get('/', async (req, res) => {
  try {
    const { userId } = req.query;
    
    // Yahan hum populate mein select kar rahe hain taake sahi fields aayen
    const docs = await Document.find({ 
      $or: [{ uploadedBy: userId }, { sharedWith: userId }] 
    })
    .populate('uploadedBy', 'name') // Sirf naam chahiye
    .populate('sharedWith', 'name') // Sirf naam chahiye
    .sort({ createdAt: -1 });
      
    res.status(200).json(docs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// --- API 3: Sign Document ---
router.post('/:id/sign', async (req, res) => {
  try {
    const { signature } = req.body; 
    
    if (!signature) {
      return res.status(400).json({ error: 'Signature is missing' });
    }

    const updatedDoc = await Document.findByIdAndUpdate(
      req.params.id,
      { status: 'Signed', signatureUrl: signature },
      { new: true }
    );
    
    if (!updatedDoc) return res.status(404).json({ error: 'Document not found' });
    res.status(200).json({ message: 'Document signed', document: updatedDoc });
  } catch (error) {
    res.status(500).json({ error: 'Server error during signing' });
  }
});

export default router;