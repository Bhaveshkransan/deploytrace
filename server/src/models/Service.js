import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    environment: {
      type: String,
      enum: ['development', 'staging', 'production'],
      required: true,
    },
    healthUrl: {
      type: String,
      required: true,
      maxlength: 2048,
    },
    status: {
      type: String,
      enum: ['unknown', 'healthy', 'failing', 'down'],
      default: 'unknown',
      required: true,
    },
    consecutiveFailures: {
      type: Number,
      min: 0,
      default: 0,
      required: true,
    },
    consecutiveSuccesses: {
      type: Number,
      min: 0,
      default: 0,
      required: true,
    },
    firstFailureAt: {
      type: Date,
      default: null,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastResponseMs: {
      type: Number,
      min: 0,
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

serviceSchema.index({ ownerId: 1, name: 1, environment: 1 }, { unique: true });

export default mongoose.model('Service', serviceSchema);
