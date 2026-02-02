/**
 * SAP Commerce OCC API error structure
 */
export interface SapCommerceErrorLike {
  errors?: Array<{
    message: string;
    reason?: string;
    subject?: string;
    subjectType?: string;
    type: string;
  }>;
  status?: number;
  message?: string;
}

export const isObject = (
  object: unknown,
): object is Record<string, unknown> => {
  return (
    typeof object === "object" && object !== null && !Array.isArray(object)
  );
};

/**
 * Check if an error is a SAP Commerce OCC API error
 */
export const isSapCommerceError = (error: unknown): error is SapCommerceErrorLike => {
  if (!isObject(error)) return false;

  // Check for OCC error structure
  if ('errors' in error && Array.isArray(error.errors)) {
    return true;
  }

  // Check for general error with message
  if ('message' in error && typeof error.message === 'string') {
    return true;
  }

  return false;
};

/**
 * Extract error message from SAP Commerce error
 */
export const getSapCommerceErrorMessage = (error: SapCommerceErrorLike): string => {
  if (error.errors && error.errors.length > 0) {
    return error.errors.map(e => e.message).join(', ');
  }
  return error.message || 'Unknown SAP Commerce error';
};
