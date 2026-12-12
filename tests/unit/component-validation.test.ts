import { describe, it, expect } from 'vitest';
import {
  resolveComponentFromLookup,
  validateFieldValue,
} from '../../src/lib/validations/component';

describe('Component Validation & Lookup', () => {
  it('resolves camelCase componentKey against lowercase DB keys', () => {
    const lookup = {
      mobilenumber: { key: 'mobilenumber', label: 'Mobile Number' },
    };

    expect(resolveComponentFromLookup(lookup, 'mobileNumber')).toEqual({
      key: 'mobilenumber',
      label: 'Mobile Number',
    });
    expect(resolveComponentFromLookup(lookup, 'mobilenumber')).toEqual({
      key: 'mobilenumber',
      label: 'Mobile Number',
    });
    expect(resolveComponentFromLookup(lookup, 'unknown')).toBeUndefined();
  });

  it('validates required, minLength, maxLength, and pattern rules', () => {
    expect(
      validateFieldValue(
        { fieldKey: 'name', label: 'Name', required: true, validationConfig: { minLength: 2 } },
        ''
      )
    ).toBe('Name is required');

    expect(
      validateFieldValue(
        { fieldKey: 'name', label: 'Name', required: true, validationConfig: { minLength: 2 } },
        'A'
      )
    ).toBe('Name must be at least 2 characters');

    expect(
      validateFieldValue(
        { fieldKey: 'name', label: 'Name', required: true, validationConfig: { maxLength: 5 } },
        'Alexandria'
      )
    ).toBe('Name must be at most 5 characters');

    expect(
      validateFieldValue(
        {
          fieldKey: 'mobileNumber',
          label: 'Mobile Number',
          required: true,
          validationConfig: {
            pattern: '^[6-9]\\d{9}$',
            patternMessage: 'Please enter a valid 10-digit mobile number.',
          },
        },
        '1234567890'
      )
    ).toBe('Please enter a valid 10-digit mobile number.');

    expect(
      validateFieldValue(
        {
          fieldKey: 'mobileNumber',
          label: 'Mobile Number',
          required: true,
          validationConfig: {
            minLength: 10,
            maxLength: 10,
            pattern: '^[6-9]\\d{9}$',
            patternMessage: 'Please enter a valid 10-digit mobile number.',
          },
        },
        '9876543210'
      )
    ).toBeNull();
  });

  it('validates repeatable array minValue and maxValue item counts', () => {
    const target = {
      fieldKey: 'kidsDetails',
      label: 'Kids Details',
      required: false,
      validationConfig: { minValue: 1, maxValue: 3 },
    };

    expect(validateFieldValue(target, [{ name: 'Kid 1' }])).toBeNull();
    expect(
      validateFieldValue(target, [
        { name: 'K1' },
        { name: 'K2' },
        { name: 'K3' },
        { name: 'K4' },
      ])
    ).toBe('Kids Details allows at most 3 item(s)');
  });
});
