import { z } from "zod";
import { isValidTimezone } from "@/lib/notifications/timezone";

export const LEARNING_CATEGORY_VALUES = [
  "C++ DSA",
  "Python Programming",
  "Web Development",
  "AI/ML Engineering",
  "Core Computer Science",
  "Projects",
  "Other",
] as const;

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export const createTaskSchema = z.object({
  planDate: dateStringSchema,
  title: z.string().trim().min(1, "Task title is required").max(200),
  category: z.enum(LEARNING_CATEGORY_VALUES),
  description: z.string().trim().max(2000).optional().default(""),
  priority: z.enum(["high", "medium", "low"]).default("medium"),
  estimatedMinutes: z.number().int().min(5).max(720).default(45),
  expectedOutcome: z.string().trim().max(500).optional().default(""),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  category: z.enum(LEARNING_CATEGORY_VALUES).optional(),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
  estimatedMinutes: z.number().int().min(5).max(720).optional(),
  expectedOutcome: z.string().trim().max(500).optional(),
  status: z
    .enum(["planned", "completed", "partially_completed", "not_completed"])
    .optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const reorderTasksSchema = z.object({
  planDate: dateStringSchema,
  orderedIds: z.array(z.string().uuid()).min(1),
});

export const carryOverTasksSchema = z.object({
  fromDate: dateStringSchema,
  toDate: dateStringSchema,
});

export const taskReviewInputSchema = z.object({
  taskId: z.string().uuid(),
  status: z.enum(["completed", "partially_completed", "not_completed"]),
  understoodSummary: z.string().trim().max(1500).default(""),
  codedIndependently: z.boolean().default(false),
  builtSomething: z.boolean().default(false),
  builtDetails: z.string().trim().max(1000).default(""),
  difficulties: z.string().trim().max(1500).default(""),
  remainingIncomplete: z.string().trim().max(1500).default(""),
  tutorialOnly: z.boolean().default(false),
});

export const submitProgressAuditSchema = z.object({
  reportDate: dateStringSchema,
  contentConsumedSummary: z.string().trim().max(2000).default(""),
  conceptsUnderstoodSummary: z.string().trim().max(2000).default(""),
  codeWrittenSummary: z.string().trim().max(2000).default(""),
  projectsBuiltSummary: z.string().trim().max(2000).default(""),
  whatLearned: z.string().trim().max(3000).default(""),
  whatBuilt: z.string().trim().max(3000).default(""),
  problemSolvingImproved: z.string().trim().max(3000).default(""),
  difficultiesFaced: z.string().trim().max(3000).default(""),
  missedCommitmentsReason: z.string().trim().max(3000).default(""),
  tomorrowImprovements: z.string().trim().max(3000).default(""),
  dsaProblemsSolvedCount: z.number().int().min(0).max(200).default(0),
  pythonProgramsCount: z.number().int().min(0).max(200).default(0),
  studyMinutes: z.number().int().min(0).max(1440).default(0),
  taskReviews: z.array(taskReviewInputSchema),
});

export const createTopicSchema = z.object({
  trackName: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional().default(""),
});

export const updateTopicSchema = z.object({
  status: z
    .enum(["not_started", "learning", "practising", "completed", "revised"])
    .optional(),
  notes: z.string().trim().max(3000).optional(),
  description: z.string().trim().max(1000).optional(),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).default(""),
  techStack: z.array(z.string().trim().min(1).max(50)).default([]),
  githubUrl: z.string().trim().max(500).default(""),
  liveUrl: z.string().trim().max(500).default(""),
  startDate: dateStringSchema.nullable().optional(),
  completionDate: dateStringSchema.nullable().optional(),
  status: z
    .enum(["idea", "planning", "in_progress", "deployed", "completed", "paused"])
    .default("idea"),
  featuresImplemented: z.string().trim().max(4000).default(""),
  problemsEncountered: z.string().trim().max(4000).default(""),
  futureImprovements: z.string().trim().max(4000).default(""),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional().default(""),
  dueDate: dateStringSchema.nullable().optional(),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  isCompleted: z.boolean().optional(),
  dueDate: dateStringSchema.nullable().optional(),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  deviceLabel: z.string().trim().max(120).optional().default("Browser Device"),
});

export const notificationPreferencesSchema = z.object({
  pushEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  inAppEnabled: z.boolean(),
  timezone: z.string().refine(isValidTimezone, "Invalid IANA timezone"),
  emailOverride: z.string().email().nullable().optional().or(z.literal("")),
});

export const updateScheduleSchema = z.object({
  id: z.string().uuid(),
  isEnabled: z.boolean(),
  scheduledTime: z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/, "Time must be HH:MM"),
  timezone: z.string().refine(isValidTimezone, "Invalid IANA timezone"),
  channels: z.array(z.enum(["push", "email", "in_app"])).min(1),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  timezone: z.string().refine(isValidTimezone, "Invalid IANA timezone"),
  targetRole: z.string().trim().min(1).max(160),
  targetGraduationYear: z.number().int().min(2024).max(2035).nullable().optional(),
  dailyStudyTargetMinutes: z.number().int().min(15).max(960),
});
