import { z } from 'zod';

export const selectOptionSchema = z.object({
  label: z.string().trim().min(1, 'Option label is required'),
  value: z.string().trim().min(1, 'Option value is required'),
});

export const validationConfigSchema = z.object({
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
  pattern: z.string().optional(),
  patternMessage: z.string().optional(),
  minValue: z.number().optional(),
  maxValue: z.number().optional(),
  maxFileSize: z.number().positive().optional(), // in bytes, default 5242880
  allowedFileTypes: z.array(z.string()).optional(),
});

export const componentSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2, 'Field key must be at least 2 characters')
    .max(50, 'Field key must be at most 50 characters')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Field key must only contain letters, numbers, hyphens, and underscores')
    .toLowerCase(),
  label: z.string().trim().min(1, 'Field label is required').max(100),
  description: z.string().trim().optional(),
  type: z.enum([
    'text',
    'email',
    'tel',
    'number',
    'date',
    'select',
    'radio',
    'checkbox',
    'checkbox-group',
    'textarea',
    'file',
    'hidden',
    'section',
    'info',
    'repeatable',
  ]),
  category: z.enum([
    'Personal Details',
    'Travel & Stay',
    'ID & Verification',
    'Family & Kids',
    'Custom',
  ]).default('Custom'),
  placeholder: z.string().trim().optional(),
  helpText: z.string().trim().optional(),
  defaultValue: z.unknown().optional(),
  defaultRequired: z.boolean().optional().default(false),
  options: z.array(selectOptionSchema).optional(),
  validationConfig: validationConfigSchema.optional(),
  active: z.boolean().optional().default(true),
});

export type ComponentInput = z.input<typeof componentSchema>;

export const updateComponentSchema = componentSchema.partial().omit({ key: true });
export type UpdateComponentInput = z.infer<typeof updateComponentSchema>;

export interface FieldValidationTarget {
  label?: string;
  fieldKey: string;
  required?: boolean;
  type?: string;
  validationConfig?: {
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    patternMessage?: string;
    minValue?: number;
    maxValue?: number;
  };
}

/**
 * Resolves a component from a lookup map, falling back to lowercase key
 * because MongoDB Component.key is stored lowercase.
 */
export function resolveComponentFromLookup<T>(
  lookup: Record<string, T>,
  componentKey: string
): T | undefined {
  return lookup[componentKey] ?? lookup[componentKey.toLowerCase()];
}

/**
 * Validates a single field value against required + DB component validationConfig.
 * Returns an error message string if invalid, or null if valid.
 */
export function validateFieldValue(
  target: FieldValidationTarget,
  value: unknown
): string | null {
  const displayLabel = target.label || target.fieldKey;
  const isEmpty =
    value === undefined ||
    value === null ||
    (Array.isArray(value) ? value.length === 0 : String(value).trim() === '');

  if (target.required && isEmpty) {
    return `${displayLabel} is required`;
  }

  if (isEmpty || !target.validationConfig) {
    return null;
  }

  const cfg = target.validationConfig;

  if (Array.isArray(value)) {
    if (cfg.minValue !== undefined && value.length < cfg.minValue) {
      return `${displayLabel} requires at least ${cfg.minValue} item(s)`;
    }
    if (cfg.maxValue !== undefined && value.length > cfg.maxValue) {
      return `${displayLabel} allows at most ${cfg.maxValue} item(s)`;
    }
    return null;
  }

  const strVal = String(value).trim();

  if (cfg.minLength !== undefined && strVal.length < cfg.minLength) {
    return `${displayLabel} must be at least ${cfg.minLength} characters`;
  }
  if (cfg.maxLength !== undefined && strVal.length > cfg.maxLength) {
    return `${displayLabel} must be at most ${cfg.maxLength} characters`;
  }
  if (cfg.pattern) {
    try {
      const regex = new RegExp(cfg.pattern);
      if (!regex.test(strVal)) {
        return cfg.patternMessage || `${displayLabel} format is invalid`;
      }
    } catch {
      // Ignore invalid regex patterns stored by user
    }
  }
  if (target.type === 'number') {
    const numVal = Number(strVal);
    if (Number.isNaN(numVal)) {
      return `${displayLabel} must be a valid number`;
    }
    if (cfg.minValue !== undefined && numVal < cfg.minValue) {
      return `${displayLabel} must be at least ${cfg.minValue}`;
    }
    if (cfg.maxValue !== undefined && numVal > cfg.maxValue) {
      return `${displayLabel} must be at most ${cfg.maxValue}`;
    }
  }

  return null;
}

