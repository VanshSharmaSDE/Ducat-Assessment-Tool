import mongoose from 'mongoose';

const developerSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    updatedBy: {
      type: String,
      default: 'system',
    },
  },
  {
    timestamps: true,
    collection: 'developer_settings',
  }
);

export const DeveloperSetting = mongoose.model('DeveloperSetting', developerSettingSchema);
