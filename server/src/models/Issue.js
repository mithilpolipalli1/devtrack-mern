import mongoose from 'mongoose';

export const diagnostics = ['reproductionSteps', 'expectedBehavior', 'actualBehavior'];
export const statuses = ['Open', 'In Progress', 'Resolved'];
const string = (maxlength, required = true) => ({ type: String, trim: true, maxlength, required });
const choice = values => ({ type: String, required: true, enum: values });

const schema = new mongoose.Schema({
  submissionKey: { type: String, select: false, immutable: true, unique: true, sparse: true },
  submissionHash: { type: String, select: false, immutable: true },
  title: string(120),
  description: string(5000),
  type: choice(['Bug', 'Task']),
  priority: choice(['Low', 'Medium', 'High', 'Urgent']),
  severity: choice(['Minor', 'Moderate', 'Major', 'Critical']),
  status: { ...choice(statuses), default: 'Open' },
  statusHistory: [{
    _id: false,
    from: { type: String, enum: statuses, default: null },
    to: choice(statuses),
    changedAt: { type: Date, default: Date.now, required: true }
  }]
}, { timestamps: true, versionKey: 'revision', optimisticConcurrency: true, strict: 'throw' });

for (const field of diagnostics) {
  schema.add({ [field]: {
    ...string(2000, function () { return this.type === 'Bug'; }),
    validate() { return this.type === 'Bug'; }
  } });
}

schema.set('toJSON', { transform(doc, data) {
  delete data.submissionKey;
  delete data.submissionHash;
} });

schema.pre('save', function () {
  if (this.isNew || this.isModified('status')) {
    const from = this.statusHistory.at(-1)?.to ?? null;
    this.statusHistory.push({ from, to: this.status });
  }
});

export default mongoose.model('Issue', schema);
