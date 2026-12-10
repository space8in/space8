const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required']
    },
    role: {
      type: String,
      enum: ['customer', 'staff', 'admin'],
      default: 'customer'
    },
    permissions: {
      type: [String],
      default: []
    },
    staffPosition: {
      type: String,
      trim: true,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    emailOtpHash: {
      type: String,
      default: null
    },
    emailOtpExpire: {
      type: Date,
      default: null
    },
    emailOtpAttempts: {
      type: Number,
      default: 0
    },
    emailOtpLastSentAt: {
      type: Date,
      default: null
    },
    resetPasswordToken: {
      type: String,
      default: null
    },
    resetPasswordExpire: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

userSchema.index({ role: 1, isActive: 1 });

// Strip sensitive hash & token fields whenever User documents serialize to JSON/Object
const stripSensitiveUserFields = (_doc, ret) => {
  delete ret.passwordHash;
  delete ret.emailOtpHash;
  delete ret.emailOtpExpire;
  delete ret.emailOtpAttempts;
  delete ret.emailOtpLastSentAt;
  delete ret.resetPasswordToken;
  delete ret.resetPasswordExpire;
  delete ret.__v;
  return ret;
};

userSchema.set('toJSON', { transform: stripSensitiveUserFields });
userSchema.set('toObject', { transform: stripSensitiveUserFields });

// Method to compare candidate password with hashed password
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.passwordHash);
};

// Static helper to hash passwords safely with bcryptjs
userSchema.statics.hashPassword = async function (password) {
  const rounds = process.env.NODE_ENV === 'test' ? 10 : 12;
  const salt = await bcrypt.genSalt(rounds);
  return await bcrypt.hash(password, salt);
};

module.exports = mongoose.model('User', userSchema);
