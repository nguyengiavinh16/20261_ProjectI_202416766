/**
 * Legacy compatibility: các module frontend cũ có thể import API tại đây.
 * Code mới dùng services/api.ts làm điểm truy cập duy nhất.
 */
import { api } from '../services/api';
export const getModels=api.models;
export const getDatasets=api.datasets;
export const getDataset=api.dataset;
export const getJobs=api.jobs;
export const getJob=api.job;
export const uploadDataset=api.upload;
export const createExperiment=api.start;
export const artifactUrl=api.download;
