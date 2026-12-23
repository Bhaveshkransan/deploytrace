import mongoose from 'mongoose';

const deploymentSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    version: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    commitSha: {
      type: String,
      trim: true,
      maxlength: 40,
      default: null,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    deployedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    deployedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: true, versionKey: false },
);

deploymentSchema.index({ serviceId: 1, deployedAt: -1 });

export default mongoose.model('Deployment', deploymentSchema);
