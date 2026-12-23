import mongoose from 'mongoose';

const healthCheckSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    ok: {
      type: Boolean,
      required: true,
    },
    statusCode: {
      type: Number,
      default: null,
    },
    responseMs: {
      type: Number,
      min: 0,
      required: true,
    },
    error: {
      type: String,
      maxlength: 120,
      default: null,
    },
    checkedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { versionKey: false },
);

healthCheckSchema.index({ serviceId: 1, checkedAt: -1 });
healthCheckSchema.index(
  { checkedAt: 1 },
  { expireAfterSeconds: 7 * 24 * 60 * 60 },
);

export default mongoose.model('HealthCheck', healthCheckSchema);
