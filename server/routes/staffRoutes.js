const express = require('express');
const router = express.Router();
const {
  getStaffPermissionsCatalog,
  getStaffAccounts,
  createStaffAccount,
  updateStaffAccount,
  deleteStaffAccount
} = require('../controllers/staffController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { validateStaffCreate } = require('../validators/authValidator');

router.use(protect, adminOnly);

router.get('/permissions', getStaffPermissionsCatalog);
router.get('/', getStaffAccounts);
router.post('/', validateStaffCreate, createStaffAccount);
router.put('/:id', updateStaffAccount);
router.delete('/:id', deleteStaffAccount);

module.exports = router;
