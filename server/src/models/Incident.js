import mongoose from 'mongoose';

const incidentNoteSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false },
);

const incidentSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      required: true,
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'resolved'],
      default: 'open',
      required: true,
    },
    source: {
      type: String,
      enum: ['auto', 'manual'],
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    failureReason: {
      type: String,
      maxlength: 120,
      default: null,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: [incidentNoteSchema],
      default: [],
    },
  },
  { timestamps: true, versionKey: false },
);

incidentSchema.index(
  { serviceId: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true },
  },
);
incidentSchema.index({ serviceId: 1, startedAt: -1 });
incidentSchema.index({ isActive: 1, status: 1, startedAt: -1 });

export default mongoose.model('Incident', incidentSchema);
